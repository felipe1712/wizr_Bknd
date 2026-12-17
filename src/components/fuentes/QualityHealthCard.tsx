import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Activity, AlertTriangle, Bot, CalendarCheck, ExternalLink, Loader2, Send, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface QualityResponse {
  projectId: string;
  summary: {
    totalMentions: number;
    withPublishedAt: number;
    publishedAtPct: number;
    unanalyzed: number;
    relevantCount: number;
    weakCount: number;
    noiseCount: number;
    relevantPct: number | null;
  };
  schedule: {
    is_enabled: boolean;
    frequency: string;
    last_run_at: string | null;
    last_run_saved_count: number;
    last_error: string | null;
  } | null;
}

export function QualityHealthCard({ projectId, projectName }: { projectId: string; projectName?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [instruction, setInstruction] = useState("");
  const [copilotReply, setCopilotReply] = useState<string | null>(null);

  const { data, isLoading } = useQuery<QualityResponse>({
    queryKey: ["project-quality", projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/quality`);
      return res.data;
    },
    enabled: !!projectId,
    staleTime: 60_000,
  });

  const dispatchMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await api.post("/functions/hermes-dispatch", {
        projectId,
        projectName,
        instruction: text,
      });
      return res.data;
    },
    onSuccess: (res) => {
      setCopilotReply(res?.reply || "Instrucción ejecutada.");
      setInstruction("");
      qc.invalidateQueries({ queryKey: ["project-quality", projectId] });
      qc.invalidateQueries({ queryKey: ["mentions", projectId] });
      toast({
        title: "Copiloto ejecutó la instrucción",
        description: "Revisa el resumen debajo de la tarjeta.",
      });
    },
    onError: (err: any) => {
      toast({
        title: "No se pudo contactar al Copiloto",
        description: err?.response?.data?.error || err?.message || "Verifica que el Gateway API (8642) esté activo.",
        variant: "destructive",
      });
    },
  });

  if (isLoading || !data) return null;

  const { summary, schedule } = data;
  const zeroAlert = schedule && schedule.last_run_at && schedule.last_run_saved_count === 0;

  return (
    <Card className="border-border/60 bg-card/60">
      <CardHeader className="pb-2 pt-3 px-4 flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Salud y Calidad del Listening
        </CardTitle>
        <div className="flex items-center gap-2">
          {zeroAlert && (
            <Badge variant="destructive" className="text-xs gap-1">
              <AlertTriangle className="h-3 w-3" />
              Última corrida en 0
            </Badge>
          )}
          <a
            href="https://ag.wizr.mx"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
          >
            Consola <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-1 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground flex items-center gap-1 mb-0.5">
              <CalendarCheck className="h-3.5 w-3.5" />
              Fecha fiable (pub.)
            </div>
            <div className="text-base font-medium font-mono-tabular">
              {summary.publishedAtPct}%
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                ({summary.withPublishedAt}/{summary.totalMentions})
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground flex items-center gap-1 mb-0.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Relevancia
            </div>
            <div className="text-base font-medium font-mono-tabular">
              {summary.relevantPct !== null ? `${summary.relevantPct}%` : "—"}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                ({summary.weakCount + summary.noiseCount} débil/ruido)
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground mb-0.5">Sin analizar</div>
            <div className="text-base font-medium font-mono-tabular">{summary.unanalyzed}</div>
          </div>

          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground mb-0.5">Última corrida</div>
            <div className="text-sm font-medium font-mono-tabular truncate">
              {schedule?.last_run_at
                ? `${format(new Date(schedule.last_run_at), "d MMM HH:mm", { locale: es })} (+${schedule.last_run_saved_count})`
                : "Sin corridas"}
            </div>
          </div>
        </div>

        {/* Enviar instrucción rápida al Copiloto (Hermes + Monid) */}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <div className="relative flex-1">
            <Bot className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              className="h-8 pl-8 text-xs"
              placeholder="Instrucción al copiloto (ej. Rescata menciones de hoy con Monid o audita cobertura)..."
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && instruction.trim() && !dispatchMutation.isPending) {
                  dispatchMutation.mutate(instruction.trim());
                }
              }}
            />
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 text-xs gap-1.5"
            disabled={dispatchMutation.isPending || !instruction.trim()}
            onClick={() => dispatchMutation.mutate(instruction.trim())}
          >
            {dispatchMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Enviar
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs"
            disabled={dispatchMutation.isPending}
            onClick={() =>
              dispatchMutation.mutate(
                "Audita la salud de este proyecto, recupera fechas faltantes y si hay hueco en X o prensa rescata menciones recientes usando Monid.",
              )
            }
          >
            Rescate rápido
          </Button>
        </div>

        {copilotReply && (
          <div className="rounded-md border bg-muted/40 p-2.5 text-xs whitespace-pre-wrap">
            {copilotReply}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
