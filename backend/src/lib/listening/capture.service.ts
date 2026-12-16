import axios from "axios";
import prisma from "../../config/prisma";
import { normUrl, extractDomain } from "./urlNormalizer";
import { classifyMentionRelevance } from "./noiseFilter";
import { matchEntityTerms, EntityTermInput } from "./keywordMatcher";
import { monidSearchMentions } from "./monid.service";

/**
 * Extracts a real publication date from raw actor/API metadata without ever falling back to `now()`.
 */
export function extractPublishedAtFromRaw(raw: any): Date | null {
  if (!raw || typeof raw !== "object") return null;
  const candidates = [
    raw.published_at,
    raw.publishedAt,
    raw.createdAt,
    raw.created_at,
    raw.timestamp,
    raw.postedAt,
    raw.date,
    raw.time,
    raw.isoDate,
  ];
  for (const c of candidates) {
    if (!c) continue;
    const d = typeof c === "number" ? new Date(c > 1e12 ? c : c * 1000) : new Date(String(c));
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2000) {
      return d;
    }
  }
  return null;
}

/**
 * Backfills `published_at` and `canonical_url` for mentions where `published_at` is null,
 * reading exclusively from stored `raw_metadata`. Never alters `ingested_at` or `created_at`.
 */
export async function backfillMentionDates(projectId?: string): Promise<{
  processed: number;
  updated: number;
}> {
  const where: any = { published_at: null };
  if (projectId) where.project_id = projectId;

  const mentions = await prisma.mention.findMany({
    where,
    select: { id: true, url: true, canonical_url: true, raw_metadata: true },
    take: 500,
  });

  let updated = 0;
  for (const m of mentions) {
    const pubDate = extractPublishedAtFromRaw(m.raw_metadata);
    const canonical = m.canonical_url || normUrl(m.url);
    if (pubDate || (!m.canonical_url && canonical)) {
      await prisma.mention.update({
        where: { id: m.id },
        data: {
          ...(pubDate ? { published_at: pubDate } : {}),
          ...(canonical && !m.canonical_url ? { canonical_url: canonical } : {}),
        },
      });
      if (pubDate) updated++;
    }
  }

  return { processed: mentions.length, updated };
}

function buildEntityTerms(entity: {
  nombre: string;
  palabras_clave: string[];
  aliases: string[];
  terms?: Array<{ value: string; kind: string; required_brand: boolean }>;
}): EntityTermInput[] {
  if (entity.terms && entity.terms.length > 0) {
    return entity.terms;
  }
  // Legacy fallback: treat entity nombre & aliases as required brand terms, palabras_clave as keywords
  const list: EntityTermInput[] = [
    { value: entity.nombre, kind: "keyword", required_brand: true },
  ];
  for (const a of entity.aliases || []) {
    list.push({ value: a, kind: "alias", required_brand: true });
  }
  for (const kw of entity.palabras_clave || []) {
    if (!list.some((t) => t.value.toLowerCase() === kw.toLowerCase())) {
      list.push({ value: kw, kind: "keyword", required_brand: false });
    }
  }
  return list;
}

/**
 * Runs a unified scheduled search for a project, enforcing:
 * - Canonical URL normalization & noise classification (P5)
 * - Strict keyword & exclusion matching saving only matched terms (P4)
 * - Immutable `ingested_at` and real `published_at` persistence (P2)
 * - Zero-result alerting & daily QualitySnapshot update (P6, E1-7)
 */
export async function runScheduledProjectSearch(projectId: string): Promise<{
  savedCount: number;
  relevantCount: number;
  withPublishedAtCount: number;
  error: string | null;
}> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      entities: { where: { activo: true }, include: { terms: true } },
      sources: { include: { source: true } },
      components: true,
      projectSearchSchedules: true,
    },
  });

  if (!project) {
    throw new Error(`Proyecto ${projectId} no encontrado`);
  }

  const schedule = project.projectSearchSchedules;
  const platforms = schedule?.platforms || ["news", "twitter"];
  const maxResults = schedule?.max_results_per_platform || 25;

  let savedCount = 0;
  let relevantCount = 0;
  let withPublishedAtCount = 0;
  let runError: string | null = null;
  let computedCoveragePct: number | null = null;

  const rawCandidates: Array<{
    url: string;
    title: string;
    description: string;
    publishedAt: Date | null;
    support?: string;
    raw: any;
  }> = [];

  try {
    const tbs = schedule?.frequency === "weekly" ? "qdr:w" : "qdr:d";
    const mediaDomains = (project.sources || [])
      .map((ps) => ps.source?.domain)
      .filter((d): d is string => Boolean(d));

    // 1. News via Firecrawl (strict temporal filter, no fallback; targeted to priority media sources if configured)
    if (platforms.includes("news") && process.env.FIRECRAWL_API_KEY) {
      for (const entity of project.entities) {
        const baseQuery = [entity.nombre, ...(entity.aliases || [])]
          .filter(Boolean)
          .map((t) => `"${t}"`)
          .join(" OR ");
        if (!baseQuery) continue;

        const queries = [baseQuery];
        if (mediaDomains.length > 0) {
          const siteFilter = mediaDomains.slice(0, 8).map((d) => `site:${d}`).join(" OR ");
          queries.unshift(`(${baseQuery}) (${siteFilter})`);
        }

        for (const query of queries) {
          const fcRes = await axios.post(
            "https://api.firecrawl.dev/v1/search",
            {
              query,
              limit: maxResults,
              lang: "es",
              country: "MX",
              tbs,
            },
            {
              headers: { Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}` },
              timeout: 40000,
            },
          );
          for (const item of fcRes.data?.data || []) {
            rawCandidates.push({
              url: item.url || "",
              title: item.title || "",
              description: item.description || item.markdown?.slice(0, 400) || "",
              publishedAt: extractPublishedAtFromRaw(item),
              support: "web",
              raw: item,
            });
          }
        }
      }
    }

    // 2. X / Twitter via Apify (unified actor apidojo~tweet-scraper, sort: Latest)
    if (platforms.includes("twitter") && process.env.APIFY_API_TOKEN) {
      const searchTerms: string[] = [];
      for (const entity of project.entities) {
        if (entity.nombre) searchTerms.push(entity.nombre);
        for (const t of entity.terms || []) {
          if (t.kind === "handle" || t.kind === "hashtag" || t.kind === "alias") {
            searchTerms.push(t.value);
          }
        }
      }
      const uniqueTerms = Array.from(new Set(searchTerms)).slice(0, 10);
      if (uniqueTerms.length > 0) {
        const actorRes = await axios.post(
          `https://api.apify.com/v2/acts/apidojo~tweet-scraper/run-sync-get-dataset-items?token=${process.env.APIFY_API_TOKEN}`,
          {
            searchTerms: uniqueTerms,
            maxItems: maxResults,
            sort: "Latest",
          },
          { timeout: 60000 },
        );
        for (const tweet of Array.isArray(actorRes.data) ? actorRes.data : []) {
          const tweetUrl = tweet.url || tweet.twitterUrl || (tweet.id ? `https://x.com/i/status/${tweet.id}` : "");
          if (!tweetUrl) continue;
          rawCandidates.push({
            url: tweetUrl,
            title: tweet.author?.userName ? `@${tweet.author.userName}` : "Post en X",
            description: tweet.text || tweet.fullText || "",
            publishedAt: extractPublishedAtFromRaw(tweet),
            support: "web",
            raw: tweet,
          });
        }
      }
    }

    // 2b. Monid unified fallback/collection arm (runs when MONID_API_KEY is set and primary sources returned 0, or if "monid" platform is enabled)
    if (
      process.env.MONID_API_KEY &&
      (platforms.includes("monid") || rawCandidates.length === 0)
    ) {
      const listeningComp = (project.components || []).find((c) => c.component === "listening");
      const monidEndpoints = ((listeningComp?.config as any)?.monidEndpoints || {}) as {
        news?: string;
        twitter?: string;
      };

      for (const entity of project.entities) {
        const monidQuery = [entity.nombre, ...(entity.aliases || [])].filter(Boolean).join(" OR ");
        if (!monidQuery) continue;

        if (platforms.includes("news") || platforms.includes("monid")) {
          const newsHits = await monidSearchMentions({
            query: monidQuery,
            platform: "news",
            maxResults,
            endpointOverride: monidEndpoints.news,
          });
          rawCandidates.push(...newsHits);
        }
        if (platforms.includes("twitter") || platforms.includes("monid")) {
          const xHits = await monidSearchMentions({
            query: monidQuery,
            platform: "twitter",
            maxResults,
            endpointOverride: monidEndpoints.twitter,
          });
          rawCandidates.push(...xHits);
        }
      }
    }

    // 3. Persist matched & classified candidates (rejecting unresolved Google redirects)
    const coveredDomains = new Set<string>();
    for (const candidate of rawCandidates) {
      const canonical = normUrl(candidate.url);
      if (!canonical) continue;

      const domain = extractDomain(canonical);
      if (domain === "google.com" || domain === "google.com.mx") {
        continue;
      }

      const textToMatch = `${candidate.title} ${candidate.description}`;
      let matchedEntityId: string | null = null;
      let matchedKeywords: string[] = [];
      let hasBrandMatch = false;

      for (const entity of project.entities) {
        const terms = buildEntityTerms(entity);
        const res = matchEntityTerms(textToMatch, terms);
        if (res.matched) {
          matchedEntityId = entity.id;
          matchedKeywords = res.matchedTerms;
          hasBrandMatch = res.hasBrandMatch;
          break;
        }
      }

      if (!matchedEntityId) continue;

      const relevance = classifyMentionRelevance({
        url: canonical,
        title: candidate.title,
        description: candidate.description,
        hasBrandMatch,
      });

      coveredDomains.add(domain);

      const existing = await prisma.mention.findUnique({
        where: { project_id_url: { project_id: projectId, url: canonical } },
        select: { id: true },
      });
      if (existing) continue;

      await prisma.mention.create({
        data: {
          project_id: projectId,
          entity_id: matchedEntityId,
          url: canonical,
          canonical_url: canonical,
          title: candidate.title || null,
          description: candidate.description || null,
          source_domain: domain,
          support: candidate.support || "web",
          published_at: candidate.publishedAt,
          matched_keywords: matchedKeywords,
          relevance_status: relevance.status,
          relevance_reason: relevance.reason,
          raw_metadata: candidate.raw || {},
        },
      });

      savedCount++;
      if (relevance.status === "relevante") relevantCount++;
      if (candidate.publishedAt) withPublishedAtCount++;
    }

    // Compute coverage_pct against project's configured priority media domains (if any)
    if (mediaDomains.length > 0) {
      const hits = mediaDomains.filter((d) =>
        coveredDomains.has(d.toLowerCase().replace(/^www\./, "")),
      ).length;
      computedCoveragePct = Math.round((hits / mediaDomains.length) * 100);
    }
  } catch (err: any) {
    runError = err?.message || "Error desconocido en captura programada";
  }

  // Update schedule run counters
  if (schedule) {
    await prisma.projectSearchSchedule.update({
      where: { id: schedule.id },
      data: {
        last_run_at: new Date(),
        run_count: { increment: 1 },
        last_run_saved_count: savedCount,
        last_error:
          runError ||
          (savedCount === 0 ? "Corrida completada con 0 menciones nuevas" : null),
      },
    });
  }

  // P6: Trigger zero_results alert if 0 new mentions were saved
  if (savedCount === 0) {
    const zeroAlert = await prisma.alertConfig.findFirst({
      where: { project_id: projectId, alert_type: "zero_results", is_active: true },
    });
    if (zeroAlert) {
      await prisma.alertNotification.create({
        data: {
          alert_config_id: zeroAlert.id,
          project_id: projectId,
          title: `Corrida sin menciones nuevas en ${project.nombre}`,
          message:
            runError ||
            "La búsqueda programada finalizó con 0 menciones nuevas guardadas.",
          severity: "warning",
          metadata: { savedCount: 0, platforms },
        },
      });
      await prisma.alertConfig.update({
        where: { id: zeroAlert.id },
        data: { last_triggered_at: new Date(), trigger_count: { increment: 1 } },
      });
    }
  }

  // E1-7: Upsert daily QualitySnapshot
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const relevantPct = savedCount > 0 ? (relevantCount / savedCount) * 100 : null;
  const pubPct = savedCount > 0 ? (withPublishedAtCount / savedCount) * 100 : null;

  await prisma.qualitySnapshot.upsert({
    where: { project_id_day: { project_id: projectId, day: today } },
    create: {
      project_id: projectId,
      day: today,
      runs: 1,
      runs_zero: savedCount === 0 ? 1 : 0,
      new_mentions: savedCount,
      relevant_pct: relevantPct,
      published_at_pct: pubPct,
      ...(computedCoveragePct !== null ? { coverage_pct: computedCoveragePct } : {}),
    },
    update: {
      runs: { increment: 1 },
      runs_zero: { increment: savedCount === 0 ? 1 : 0 },
      new_mentions: { increment: savedCount },
      ...(relevantPct !== null ? { relevant_pct: relevantPct } : {}),
      ...(pubPct !== null ? { published_at_pct: pubPct } : {}),
      ...(computedCoveragePct !== null ? { coverage_pct: computedCoveragePct } : {}),
    },
  });

  return { savedCount, relevantCount, withPublishedAtCount, error: runError };
}
