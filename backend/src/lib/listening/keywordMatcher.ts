export interface EntityTermInput {
  value: string;
  kind: "keyword" | "alias" | "exclusion" | "handle" | "hashtag" | string;
  required_brand?: boolean;
}

export interface KeywordMatchResult {
  matched: boolean;
  hasBrandMatch: boolean;
  matchedTerms: string[];
  excludedBy?: string;
}

function normalizeText(text: string): string {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholeTerm(normalizedText: string, term: string): boolean {
  const clean = normalizeText(term).trim();
  if (!clean) return false;
  const rx = new RegExp(`(^|[^a-z0-9_@#])${escapeRegex(clean)}($|[^a-z0-9_])`, "i");
  return rx.test(normalizedText);
}

/**
 * Matches an entity's structured terms against mention text.
 * - Rejects if any `exclusion` term appears.
 * - Returns ONLY the terms that actually appeared in the text (never the full entity bag).
 * - Enforces `required_brand`: if any term is marked `required_brand` (or brand/alias terms exist),
 *   a spokesperson-only match does not count unless a brand term also matched.
 */
export function matchEntityTerms(
  text: string,
  terms: EntityTermInput[],
): KeywordMatchResult {
  const norm = normalizeText(text);
  if (!norm) {
    return { matched: false, hasBrandMatch: false, matchedTerms: [] };
  }

  for (const t of terms) {
    if (t.kind === "exclusion" && containsWholeTerm(norm, t.value)) {
      return {
        matched: false,
        hasBrandMatch: false,
        matchedTerms: [],
        excludedBy: t.value,
      };
    }
  }

  const matchedTerms: string[] = [];
  const brandTerms = terms.filter((t) => t.kind !== "exclusion" && t.required_brand);
  let hasBrandMatch = brandTerms.length === 0;

  for (const t of terms) {
    if (t.kind === "exclusion") continue;
    if (containsWholeTerm(norm, t.value)) {
      if (!matchedTerms.includes(t.value)) {
        matchedTerms.push(t.value);
      }
      if (t.required_brand) {
        hasBrandMatch = true;
      }
    }
  }

  const matched = matchedTerms.length > 0 && hasBrandMatch;
  return { matched, hasBrandMatch, matchedTerms };
}
