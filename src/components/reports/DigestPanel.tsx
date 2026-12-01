import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CalendarClock, ExternalLink, Loader2, Newspaper, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface DigestItem {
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
}

interface WireGroup {
  wire_id: string;
  wire_headline: string;
  replicas: DigestItem[];
}

interface DigestPayload {
  project_name: string;
  client_name: string | null;
  report_date: string;
  window_start: string;
  window_end: string;
  is_weekend_coverage: boolean;
  total_items: number;
  counts_by_support: Record<string, number>;
  groups_by_entity: Record<string, { items: DigestItem[]; wire_groups: WireGroup[] }>;
  own_content: DigestItem[];
  context_notes: DigestItem[];
}

export function DigestPanel({ projectId }: { projectId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [selectedPayload, setSelectedPayload] = useState<DigestPayload | null>(null);

  const { data: deliverablesData, isLoading } = useQuery<{
    deliverables: Array<{
      id: string;
      name: string;
      runs: Array<{ id: string; period_start: string; period_end: string; ready_at: string | null; content: DigestPayload }>;
    }>;
  }>({
    queryKey: ["project-deliverables", projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/deliverables`);
      return res.data;
    },
    enabled: !!projectId,
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/projects/${projectId}/digest`, {});
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.payload) {
        setSelectedPayload(data.payload);
      }
      qc.invalidateQueries({ queryKey: ["project-deliverables", projectId] });
      toast({
        title: "Digest generado",
        description: `${data?.payload?.total_items ?? 0} menciones incluidas en la ventana actual.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Error al generar digest",
        description: err?.response?.data?.error || err?.message || "Error inesperado",
        variant: "destructive",
      });
    },
  });

  const latestRun = deliverablesData?.deliverables?.[0]?.runs?.[0];
  const activeDigest = selectedPayload || latestRun?.content || null;

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Newspaper className="h-5 w-5 text-primary" />
            Digest Diario (Entregable)
          </CardTitle>
          <CardDescription>
            Brief agrupado por tema y réplicas de cable, excluyendo ruido y con URL canónica.
          </CardDescription>
        </div>
        <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
          {generateMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4 mr-2" />
          )}
          Generar Digest de Hoy
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando historial de entregables...</p>
        ) : !activeDigest ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Aún no hay un digest generado para este proyecto. Pulsa «Generar Digest de Hoy» para armar el corte.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3 text-xs">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-primary" />
                <span>
                  Ventana: {format(new Date(activeDigest.window_start), "d MMM HH:mm", { locale: es })} –{" "}
                  {format(new Date(activeDigest.window_end), "d MMM HH:mm", { locale: es })}
                </span>
                {activeDigest.is_weekend_coverage && (
                  <Badge variant="secondary">Cobertura fin de semana</Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{activeDigest.total_items} notas</Badge>
                {Object.entries(activeDigest.counts_by_support || {}).map(([sup, count]) => (
                  <Badge key={sup} variant="secondary">
                    {sup}: {count}
                  </Badge>
                ))}
              </div>
            </div>

            {Object.entries(activeDigest.groups_by_entity || {}).map(([entityName, group]) => (
              <div key={entityName} className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground border-b pb-1">{entityName}</h4>

                {group.items.map((item) => (
                  <div key={item.id} className="rounded-md border p-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{item.outlet}</span>
                      <Badge variant="outline" className="text-[10px]">{item.support}</Badge>
                      {item.published_at && (
                        <span>{format(new Date(item.published_at), "d MMM HH:mm", { locale: es })}</span>
                      )}
                    </div>
                    <p className="font-medium">{item.headline}</p>
                    {item.excerpt && <p className="text-xs text-muted-foreground line-clamp-2">{item.excerpt}</p>}
                    {item.canonical_url && (
                      <a
                        href={item.canonical_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        Ver fuente <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}

                {group.wire_groups.map((wg) => (
                  <div key={wg.wire_id} className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm space-y-1.5">
                    <p className="font-medium">
                      <Badge variant="secondary" className="mr-2 text-[10px]">Diversos medios ({wg.replicas.length})</Badge>
                      {wg.wire_headline}
                    </p>
                    <ul className="space-y-1 pl-2 text-xs">
                      {wg.replicas.map((r) => (
                        <li key={r.id} className="flex items-center gap-2">
                          <span className="font-medium">{r.outlet}</span>
                          {r.canonical_url && (
                            <a href={r.canonical_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                              enlace
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}

            {activeDigest.own_content?.length > 0 && (
              <div className="pt-2 border-t text-xs text-muted-foreground">
                Material propio (aparte): {activeDigest.own_content.length} piezas
              </div>
            )}
            {activeDigest.context_notes?.length > 0 && (
              <div className="text-xs text-muted-foreground">
                Notas de contexto (sin mención directa): {activeDigest.context_notes.length} piezas
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
