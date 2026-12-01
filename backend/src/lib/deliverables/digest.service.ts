import { randomUUID } from "crypto";
import prisma from "../../config/prisma";
import { normUrl, extractDomain } from "../listening/urlNormalizer";

export interface DigestWindow {
  periodStart: Date;
  periodEnd: Date;
  isWeekendCoverage: boolean;
}

/**
 * Computes the digest window ending at `deadlineHHMM` (default 08:30).
 * On Mondays (getDay() === 1), automatically spans from Friday's deadline to cover the weekend.
 */
export function computeDigestWindow(
  referenceDate: Date = new Date(),
  deadlineHHMM: string = "08:30",
): DigestWindow {
  const [hhStr, mmStr] = (deadlineHHMM || "08:30").split(":");
  const hh = Number(hhStr) || 8;
  const mm = Number(mmStr) || 30;

  const periodEnd = new Date(referenceDate);
  periodEnd.setHours(hh, mm, 0, 0);

  const isMonday = periodEnd.getDay() === 1;
  const daysBack = isMonday ? 3 : 1;
  const periodStart = new Date(periodEnd.getTime() - daysBack * 24 * 60 * 60 * 1000);

  return {
    periodStart,
    periodEnd,
    isWeekendCoverage: isMonday,
  };
}

export interface DigestItem {
  id: string;
  outlet: string;
  outlet_type: string;
  platform: string;
  support: string;
  headline: string;
  excerpt: string;
  canonical_url: string | null;
  published_at: string | null;
  ingested_at: string;
  sentiment: string | null;
  is_replica: boolean;
  wire_id: string | null;
  wire_headline: string | null;
  entity_name: string | null;
}

export interface WireGroup {
  wire_id: string;
  wire_headline: string;
  replicas: DigestItem[];
}

export interface DigestPayload {
  project_id: string;
  project_name: string;
  client_name: string | null;
  timezone: string;
  report_date: string;
  window_start: string;
  window_end: string;
  is_weekend_coverage: boolean;
  total_items: number;
  counts_by_support: Record<string, number>;
  counts_by_platform: Record<string, number>;
  groups_by_entity: Record<string, { items: DigestItem[]; wire_groups: WireGroup[] }>;
  own_content: DigestItem[];
  context_notes: DigestItem[];
}

export function buildDigestPayload(params: {
  project: { id: string; nombre: string; timezone: string; client?: { name: string } | null };
  window: DigestWindow;
  mentions: Array<{
    id: string;
    url: string;
    canonical_url: string | null;
    title: string | null;
    description: string | null;
    source_domain: string | null;
    published_at: Date | null;
    ingested_at: Date;
    sentiment: string | null;
    relevance_status: string | null;
    support: string | null;
    outlet_name: string | null;
    outlet_type: string | null;
    is_replica: boolean;
    wire_id: string | null;
    wire_headline: string | null;
    raw_metadata: any;
    entity?: { nombre: string } | null;
  }>;
}): DigestPayload {
  const { project, window, mentions } = params;
  const countsBySupport: Record<string, number> = {};
  const countsByPlatform: Record<string, number> = {};
  const groupsByEntity: Record<string, { items: DigestItem[]; wire_groups: WireGroup[] }> = {};
  const ownContent: DigestItem[] = [];
  const contextNotes: DigestItem[] = [];

  // Filter out quarantined noise/weak items
  const curated = mentions.filter(
    (m) => m.relevance_status !== "debil" && m.relevance_status !== "ruido",
  );

  for (const m of curated) {
    const meta = (m.raw_metadata && typeof m.raw_metadata === "object" ? m.raw_metadata : {}) as Record<string, any>;
    const support = m.support || "web";
    const platform = m.source_domain || "web";

    const item: DigestItem = {
      id: m.id,
      outlet: m.outlet_name || m.source_domain || "Medio sin especificar",
      outlet_type: m.outlet_type || "otro",
      platform,
      support,
      headline: m.title || "(Sin titular)",
      excerpt: m.description || "",
      canonical_url: m.url.startsWith("clipping://") ? (meta.attachment_url || null) : (m.canonical_url || m.url),
      published_at: m.published_at ? m.published_at.toISOString() : null,
      ingested_at: m.ingested_at.toISOString(),
      sentiment: m.sentiment,
      is_replica: m.is_replica,
      wire_id: m.wire_id,
      wire_headline: m.wire_headline,
      entity_name: m.entity?.nombre || null,
    };

    if (meta.is_own_content) {
      ownContent.push(item);
      continue;
    }
    if (meta.is_context_only) {
      contextNotes.push(item);
      continue;
    }

    countsBySupport[support] = (countsBySupport[support] || 0) + 1;
    countsByPlatform[platform] = (countsByPlatform[platform] || 0) + 1;

    const groupKey = item.entity_name || "General";
    if (!groupsByEntity[groupKey]) {
      groupsByEntity[groupKey] = { items: [], wire_groups: [] };
    }

    if (item.is_replica && item.wire_id) {
      let wg = groupsByEntity[groupKey].wire_groups.find((g) => g.wire_id === item.wire_id);
      if (!wg) {
        wg = {
          wire_id: item.wire_id,
          wire_headline: item.wire_headline || item.headline,
          replicas: [],
        };
        groupsByEntity[groupKey].wire_groups.push(wg);
      }
      wg.replicas.push(item);
    } else {
      groupsByEntity[groupKey].items.push(item);
    }
  }

  const totalItems = Object.values(countsBySupport).reduce((a, b) => a + b, 0);

  return {
    project_id: project.id,
    project_name: project.nombre,
    client_name: project.client?.name || null,
    timezone: project.timezone || "America/Mexico_City",
    report_date: window.periodEnd.toISOString().slice(0, 10),
    window_start: window.periodStart.toISOString(),
    window_end: window.periodEnd.toISOString(),
    is_weekend_coverage: window.isWeekendCoverage,
    total_items: totalItems,
    counts_by_support: countsBySupport,
    counts_by_platform: countsByPlatform,
    groups_by_entity: groupsByEntity,
    own_content: ownContent,
    context_notes: contextNotes,
  };
}

export async function generateProjectDigest(
  projectId: string,
  options?: { referenceDate?: Date; periodStart?: Date; periodEnd?: Date },
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { client: { select: { name: true } } },
  });
  if (!project) throw new Error(`Proyecto ${projectId} no encontrado`);

  const window =
    options?.periodStart && options?.periodEnd
      ? {
          periodStart: options.periodStart,
          periodEnd: options.periodEnd,
          isWeekendCoverage: options.periodEnd.getDay() === 1,
        }
      : computeDigestWindow(options?.referenceDate || new Date(), project.digest_deadline);

  let deliverable = await prisma.deliverable.findFirst({
    where: { project_id: projectId, kind: "digest", is_active: true },
  });
  if (!deliverable) {
    deliverable = await prisma.deliverable.create({
      data: {
        project_id: projectId,
        kind: "digest",
        name: `Digest diario - ${project.nombre}`,
        schedule: `${project.digest_deadline} L-V`,
        window_start: project.digest_deadline,
        window_end: project.digest_deadline,
        channel: "portal",
      },
    });
  }

  const mentions = await prisma.mention.findMany({
    where: {
      project_id: projectId,
      is_archived: false,
      published_at: {
        gte: window.periodStart,
        lte: window.periodEnd,
      },
    },
    include: { entity: { select: { nombre: true } } },
    orderBy: { published_at: "desc" },
  });

  const payload = buildDigestPayload({ project, window, mentions });

  const run = await prisma.deliverableRun.create({
    data: {
      deliverable_id: deliverable.id,
      period_start: window.periodStart,
      period_end: window.periodEnd,
      status: "ready",
      ready_at: new Date(),
      content: payload as any,
    },
  });

  return { deliverable, run, payload };
}

/**
 * P8: Ingests print, radio, TV, or podcast clippings even without a web URL.
 */
export async function ingestManualClipping(params: {
  projectId: string;
  entityId?: string | null;
  support: "impreso" | "impreso_y_web" | "radio" | "tv" | "podcast" | "web";
  outletName: string;
  outletType?: string;
  headline: string;
  excerpt?: string;
  url?: string;
  attachmentUrl?: string;
  publishedAt?: string | null;
  isReplica?: boolean;
  wireId?: string;
  wireHeadline?: string;
  isOwnContent?: boolean;
  isContextOnly?: boolean;
}) {
  const canonical = params.url ? normUrl(params.url) : `clipping://${params.projectId}/${randomUUID()}`;
  const pubDate = params.publishedAt ? new Date(params.publishedAt) : null;

  return prisma.mention.create({
    data: {
      project_id: params.projectId,
      entity_id: params.entityId || null,
      url: canonical,
      canonical_url: params.attachmentUrl ? normUrl(params.attachmentUrl) : (params.url ? canonical : null),
      title: params.headline,
      description: params.excerpt || null,
      source_domain: params.url ? extractDomain(canonical) : params.support,
      support: params.support,
      outlet_name: params.outletName,
      outlet_type: params.outletType || "otro",
      published_at: pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate : null,
      relevance_status: "relevante",
      relevance_reason: "manual_clipping",
      is_replica: Boolean(params.isReplica),
      wire_id: params.wireId || null,
      wire_headline: params.wireHeadline || null,
      raw_metadata: {
        attachment_url: params.attachmentUrl || null,
        is_own_content: Boolean(params.isOwnContent),
        is_context_only: Boolean(params.isContextOnly),
      },
    },
  });
}
