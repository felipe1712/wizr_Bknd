import { describe, it, expect } from "vitest";
import {
  isMentionInPublicationRange,
  compareByPublicationDate,
  getMentionExportDates,
} from "@/lib/utils/mentionDates";

describe("mentionDates (P1: published_at vs ingested_at)", () => {
  const now = new Date("2026-11-25T16:17:00-06:00");
  const thirtyDaysAgo = new Date("2026-10-26T00:00:00-06:00");

  it("excludes reimported mentions whose published_at is 90 days ago even if created_at is today", () => {
    const reimportedOldMention = {
      published_at: "2026-08-15T10:00:00Z",
      created_at: now.toISOString(),
    };
    expect(isMentionInPublicationRange(reimportedOldMention, thirtyDaysAgo, now)).toBe(false);
  });

  it("excludes mentions without published_at when a publication date range is active", () => {
    const missingPubDate = {
      published_at: null,
      created_at: now.toISOString(),
    };
    expect(isMentionInPublicationRange(missingPubDate, thirtyDaysAgo, now)).toBe(false);
    expect(isMentionInPublicationRange(missingPubDate, undefined, undefined)).toBe(true);
  });

  it("includes mentions whose published_at falls within the range", () => {
    const recentMention = {
      published_at: "2026-11-10T12:00:00Z",
      created_at: now.toISOString(),
    };
    expect(isMentionInPublicationRange(recentMention, thirtyDaysAgo, now)).toBe(true);
  });

  it("sorts mentions without published_at to the end", () => {
    const a = { published_at: null };
    const b = { published_at: "2026-11-10T12:00:00Z" };
    const c = { published_at: "2026-11-20T12:00:00Z" };
    const sortedDesc = [a, b, c].sort((x, y) => compareByPublicationDate(x, y, "desc"));
    expect(sortedDesc).toEqual([c, b, a]);
  });

  it("separates publishedAt and ingestedAt for CSV export without falling back to created_at", () => {
    expect(
      getMentionExportDates({ published_at: null, created_at: "2026-11-24T22:17:00Z" }),
    ).toEqual({
      publishedAt: "",
      ingestedAt: "2026-11-24T22:17:00Z",
    });
  });
});
