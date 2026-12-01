import { describe, it, expect } from "vitest";
import {
  computeDigestWindow,
  buildDigestPayload,
} from "../../backend/src/lib/deliverables/digest.service";

describe("Digest Service (E2-2 / P7)", () => {
  it("computes 24h window on weekdays and 72h weekend window on Mondays", () => {
    // Tuesday Nov 24, 2026
    const tuesday = new Date(2026, 10, 24, 10, 0, 0);
    const tueWin = computeDigestWindow(tuesday, "08:30");
    expect(tueWin.isWeekendCoverage).toBe(false);
    expect(tueWin.periodEnd.getTime() - tueWin.periodStart.getTime()).toBe(24 * 60 * 60 * 1000);

    // Monday Nov 23, 2026
    const monday = new Date(2026, 10, 23, 10, 0, 0);
    const monWin = computeDigestWindow(monday, "08:30");
    expect(monWin.isWeekendCoverage).toBe(true);
    expect(monWin.periodEnd.getTime() - monWin.periodStart.getTime()).toBe(3 * 24 * 60 * 60 * 1000);
  });

  it("filters out debil/ruido, groups wire replicas, and separates own content & context notes", () => {
    const window = computeDigestWindow(new Date(2026, 10, 24, 8, 30, 0), "08:30");
    const payload = buildDigestPayload({
      project: { id: "p1", nombre: "Monitoreo", timezone: "America/Mexico_City", client: { name: "Cliente A" } },
      window,
      mentions: [
        {
          id: "m1",
          url: "https://www.occ.com.mx/empleo/1",
          canonical_url: "https://occ.com.mx/empleo/1",
          title: "Vacante",
          description: "desc",
          source_domain: "occ.com.mx",
          published_at: new Date(),
          ingested_at: new Date(),
          sentiment: "neutral",
          relevance_status: "debil",
          support: "web",
          outlet_name: "OCC",
          outlet_type: "otro",
          is_replica: false,
          wire_id: null,
          wire_headline: null,
          raw_metadata: {},
          entity: { nombre: "Marca" },
        },
        {
          id: "m2",
          url: "https://informador.mx/nota-1",
          canonical_url: "https://informador.mx/nota-1",
          title: "Cierre BMV",
          description: "Texto cable",
          source_domain: "informador.mx",
          published_at: new Date(),
          ingested_at: new Date(),
          sentiment: "positivo",
          relevance_status: "relevante",
          support: "web",
          outlet_name: "El Informador",
          outlet_type: "regional",
          is_replica: true,
          wire_id: "wire-efe-1",
          wire_headline: "BMV cierra al alza (EFE)",
          raw_metadata: {},
          entity: { nombre: "Marca" },
        },
        {
          id: "m3",
          url: "clipping://p1/abc",
          canonical_url: null,
          title: "Entrevista en radio",
          description: "Audio matutino",
          source_domain: "radio",
          published_at: new Date(),
          ingested_at: new Date(),
          sentiment: "positivo",
          relevance_status: "relevante",
          support: "radio",
          outlet_name: "Imagen Radio",
          outlet_type: "nacional",
          is_replica: false,
          wire_id: null,
          wire_headline: null,
          raw_metadata: {},
          entity: { nombre: "Marca" },
        },
        {
          id: "m4",
          url: "https://blog.cliente.mx/analisis",
          canonical_url: "https://blog.cliente.mx/analisis",
          title: "Reporte propio",
          description: "Blog propio",
          source_domain: "blog.cliente.mx",
          published_at: new Date(),
          ingested_at: new Date(),
          sentiment: "positivo",
          relevance_status: "relevante",
          support: "web",
          outlet_name: "Blog Propio",
          outlet_type: "otro",
          is_replica: false,
          wire_id: null,
          wire_headline: null,
          raw_metadata: { is_own_content: true },
          entity: { nombre: "Marca" },
        },
      ],
    });

    expect(payload.total_items).toBe(2); // m1 filtered out, m4 in own_content
    expect(payload.counts_by_support).toEqual({ web: 1, radio: 1 });
    expect(payload.groups_by_entity["Marca"].wire_groups).toHaveLength(1);
    expect(payload.groups_by_entity["Marca"].wire_groups[0].replicas).toHaveLength(1);
    expect(payload.own_content).toHaveLength(1);
    expect(payload.context_notes).toHaveLength(0);
  });
});
