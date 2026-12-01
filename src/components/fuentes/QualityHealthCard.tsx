import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, AlertTriangle, CalendarCheck, ShieldCheck } from "lucide-react";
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

export function QualityHealthCard({ projectId }: { projectId: string }) {
  const { data, isLoading } = useQuery<QualityResponse>({
    queryKey: ["project-quality", projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/quality`);
      return res.data;
    },
    enabled: !!projectId,
    staleTime: 60_000,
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
        {zeroAlert && (
          <Badge variant="destructive" className="text-xs gap-1">
            <AlertTriangle className="h-3 w-3" />
            Última corrida en 0
          </Badge>
        )}
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-1">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground flex items-center gap-1 mb-0.5">
              <CalendarCheck className="h-3.5 w-3.5" />
              Fecha fiable (pub.)
            </div>
            <div className="text-base font-bold">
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
            <div className="text-base font-bold">
              {summary.relevantPct !== null ? `${summary.relevantPct}%` : "—"}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                ({summary.weakCount + summary.noiseCount} débil/ruido)
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground mb-0.5">Sin analizar</div>
            <div className="text-base font-bold">{summary.unanalyzed}</div>
          </div>

          <div className="rounded-md border border-border/50 p-2.5 bg-background/50">
            <div className="text-muted-foreground mb-0.5">Última corrida</div>
            <div className="text-sm font-semibold truncate">
              {schedule?.last_run_at
                ? `${format(new Date(schedule.last_run_at), "d MMM HH:mm", { locale: es })} (+${schedule.last_run_saved_count})`
                : "Sin corridas"}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
