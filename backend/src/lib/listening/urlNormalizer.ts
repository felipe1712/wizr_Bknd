const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "ocid",
  "outputtype",
  "ref",
  "source",
  "smid",
  "cmpid",
  "ncid",
  "sr_share",
]);

/**
 * Normalizes a URL into a canonical form for deduplication and gold-standard matching.
 * - Resolves Google redirect wrappers (`google.com/url`, `google.com/goto`)
 * - Forces https, lowercases host, strips `www.`
 * - Strips trailing slash and `/amp` suffix
 * - Drops tracking query params (`utm_*`, `fbclid`, `gclid`, `ocid`, `outputType`) while preserving ID params (`p`, `id`)
 */
export function normUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim().replace(/[),.;]+$/, "");
  if (!trimmed) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    return trimmed;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // Follow Google redirect wrappers
  if (
    (host === "google.com" || host === "google.com.mx") &&
    (parsed.pathname === "/url" || parsed.pathname === "/goto")
  ) {
    const dest =
      parsed.searchParams.get("q") ||
      parsed.searchParams.get("url") ||
      parsed.searchParams.get("u");
    if (dest && /^https?:\/\//i.test(dest)) {
      return normUrl(dest);
    }
  }

  let path = parsed.pathname.replace(/\/+$/, "");
  if (path.toLowerCase().endsWith("/amp")) {
    path = path.slice(0, -4);
  }

  const keptParams = new URLSearchParams();
  parsed.searchParams.forEach((value, key) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith("utm_") || TRACKING_PARAMS.has(lowerKey)) {
      return;
    }
    keptParams.append(key, value);
  });

  const queryStr = keptParams.toString();
  return `https://${host}${path}${queryStr ? `?${queryStr}` : ""}`;
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}
