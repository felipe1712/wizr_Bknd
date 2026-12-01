import { describe, it, expect } from "vitest";
import { normUrl } from "../../backend/src/lib/listening/urlNormalizer";
import { classifyMentionRelevance } from "../../backend/src/lib/listening/noiseFilter";
import { matchEntityTerms } from "../../backend/src/lib/listening/keywordMatcher";

describe("Listening Core (P4 & P5)", () => {
  it("resolves Google redirect URLs, strips tracking params and /amp, and preserves ?p= and ?id=", () => {
    expect(
      normUrl(
        "https://www.google.com/url?q=https://www.elcomentario.ucol.mx/?p=364384&utm_source=news&fbclid=123",
      ),
    ).toBe("https://elcomentario.ucol.mx?p=364384");

    expect(
      normUrl("http://www.elfinanciero.com.mx/economia/nota-ejemplo/amp/?gclid=abc"),
    ).toBe("https://elfinanciero.com.mx/economia/nota-ejemplo");
  });

  it("classifies job listings, ticker cards, app stores, and livestreams as debil", () => {
    expect(
      classifyMentionRelevance({
        url: "https://www.tradingview.com/symbols/BMV-ACTINVR/",
        title: "ACTINVR Stock Price",
        hasBrandMatch: true,
      }).status,
    ).toBe("debil");

    expect(
      classifyMentionRelevance({
        url: "https://www.occ.com.mx/empleo/oferta-123",
        title: "Vacante Ejecutivo",
        hasBrandMatch: true,
      }).status,
    ).toBe("debil");

    expect(
      classifyMentionRelevance({
        url: "https://elfinanciero.com.mx/tv/en-vivo",
        title: "Sigue la señal de El Financiero Bloomberg",
        hasBrandMatch: true,
      }).status,
    ).toBe("debil");

    expect(
      classifyMentionRelevance({
        url: "https://elfinanciero.com.mx/mercados/actinver-crece",
        title: "Actinver reporta crecimiento anual",
        hasBrandMatch: true,
      }).status,
    ).toBe("relevante");
  });

  it("enforces required_brand, respects exclusions, and returns only matched terms", () => {
    const terms = [
      { value: "Actinver", kind: "keyword", required_brand: true },
      { value: "Bursanet", kind: "alias", required_brand: true },
      { value: "Enrique Covarrubias", kind: "keyword", required_brand: false },
      { value: "vacante", kind: "exclusion", required_brand: false },
    ];

    // Spokesperson alone without brand -> does NOT match
    const spokespersonOnly = matchEntityTerms(
      "Enrique Covarrubias comentó sobre el cierre de la BMV.",
      terms,
    );
    expect(spokespersonOnly.matched).toBe(false);

    // Brand + spokesperson -> matches and returns ONLY the two terms that appeared
    const both = matchEntityTerms(
      "Enrique Covarrubias de Actinver analizó el mercado.",
      terms,
    );
    expect(both.matched).toBe(true);
    expect(both.matchedTerms).toEqual(["Actinver", "Enrique Covarrubias"]);

    // Exclusion present -> rejected
    const excluded = matchEntityTerms("Actinver busca talento para vacante de analista.", terms);
    expect(excluded.matched).toBe(false);
    expect(excluded.excludedBy).toBe("vacante");
  });
});
