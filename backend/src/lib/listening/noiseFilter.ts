import { extractDomain } from "./urlNormalizer";

export type RelevanceStatus = "relevante" | "debil" | "ruido";

export interface RelevanceClassification {
  status: RelevanceStatus;
  reason: string;
}

const WEAK_DOMAIN_RULES: Array<{ test: (domain: string, path: string) => boolean; reason: string }> = [
  {
    test: (d) => d === "google.com" || d === "google.com.mx",
    reason: "google_redirect",
  },
  {
    test: (d) => d.includes("occ.com.mx") || d.includes("indeed.com") || d.includes("glassdoor."),
    reason: "job_listing",
  },
  {
    test: (d, p) => d.includes("tradingview.com") && p.includes("/symbols"),
    reason: "ticker_card",
  },
  {
    test: (d, p) => d.includes("bloomberg.com") && p.includes("/quote"),
    reason: "ticker_card",
  },
  {
    test: (d) => d.includes("marketscreener.com"),
    reason: "ticker_card",
  },
  {
    test: (d) => d === "apps.apple.com" || d === "play.google.com",
    reason: "app_store",
  },
];

const LIVESTREAM_TITLE_PATTERNS = [
  /sigue la se[ñn]al/i,
  /en vivo:\s*noticiero/i,
  /transmisi[óo]n en vivo/i,
];

/**
 * Classifies a captured mention as `relevante`, `debil`, or `ruido`
 * so weak/noisy items (redirects, job listings, ticker pages, app stores, livestreams)
 * can be quarantined instead of polluting digests.
 */
export function classifyMentionRelevance(params: {
  url: string;
  title?: string | null;
  description?: string | null;
  hasBrandMatch: boolean;
}): RelevanceClassification {
  if (!params.hasBrandMatch) {
    return { status: "ruido", reason: "no_brand_match" };
  }

  let parsedPath = "";
  try {
    parsedPath = new URL(params.url).pathname.toLowerCase();
  } catch {
    parsedPath = "";
  }
  const domain = extractDomain(params.url);

  for (const rule of WEAK_DOMAIN_RULES) {
    if (rule.test(domain, parsedPath)) {
      return { status: "debil", reason: rule.reason };
    }
  }

  const title = params.title || "";
  if (LIVESTREAM_TITLE_PATTERNS.some((rx) => rx.test(title))) {
    return { status: "debil", reason: "livestream" };
  }

  return { status: "relevante", reason: "brand_match" };
}
