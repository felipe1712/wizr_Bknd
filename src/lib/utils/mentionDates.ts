import { startOfDay, endOfDay } from "date-fns";

export interface MentionDateFields {
  published_at?: string | null;
  ingested_at?: string | null;
  created_at: string;
}

/**
 * Checks whether a mention falls inside a publication date range.
 * Never falls back to `created_at` (ingestion timestamp) when `published_at` is missing.
 */
export function isMentionInPublicationRange(
  mention: Pick<MentionDateFields, "published_at">,
  dateFrom?: Date,
  dateTo?: Date,
): boolean {
  if (!dateFrom && !dateTo) return true;
  if (!mention.published_at) return false;

  const pubDate = new Date(mention.published_at);
  if (Number.isNaN(pubDate.getTime())) return false;

  if (dateFrom && pubDate < startOfDay(dateFrom)) return false;
  if (dateTo && pubDate > endOfDay(dateTo)) return false;
  return true;
}

/**
 * Returns the publication timestamp in ms, or null if `published_at` is absent/invalid.
 */
export function getPublicationTimestamp(
  mention: Pick<MentionDateFields, "published_at">,
): number | null {
  if (!mention.published_at) return null;
  const ts = new Date(mention.published_at).getTime();
  return Number.isNaN(ts) ? null : ts;
}

/**
 * Compares two mentions by publication date, placing mentions without `published_at` at the end.
 */
export function compareByPublicationDate(
  a: Pick<MentionDateFields, "published_at">,
  b: Pick<MentionDateFields, "published_at">,
  direction: "asc" | "desc",
): number {
  const tsA = getPublicationTimestamp(a);
  const tsB = getPublicationTimestamp(b);
  if (tsA === null && tsB === null) return 0;
  if (tsA === null) return 1;
  if (tsB === null) return -1;
  return direction === "desc" ? tsB - tsA : tsA - tsB;
}

/**
 * Separates publication and ingestion timestamps for CSV/report exports.
 */
export function getMentionExportDates(mention: MentionDateFields): {
  publishedAt: string;
  ingestedAt: string;
} {
  return {
    publishedAt: mention.published_at || "",
    ingestedAt: mention.ingested_at || mention.created_at,
  };
}
