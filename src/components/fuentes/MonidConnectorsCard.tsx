import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Loader2, Play, Plug, Save, Search } from "lucide-react";

interface MonidEndpointItem {
  endpoint?: string;
  path?: string;
  id?: string;
  name?: string;
  title?: string;
  description?: string;
  price?: string | number;
}

export function MonidConnectorsCard({ projectId }: { projectId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [newsEndpoint, setNewsEndpoint] = useState("");
  const [twitterEndpoint, setTwitterEndpoint] = useState("");
  const [socialEndpoint, setSocialEndpoint] = useState("");

  const [discoverQuery, setDiscoverQuery] = useState("twitter x search latest");
  const [discovered, setDiscovered] = useState<MonidEndpointItem[]>([]);
  const [testQuery, setTestQuery] = useState("Actinver");
  const [testPreview, setTestPreview] = useState<string | null>(null);

  const { data: configData } = useQuery<{
    monidEndpoints: { news?: string; twitter?: string; social?: string };
    hasServerKey: boolean;
  }>({
    queryKey: ["project-monid-config", projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/monid-config`);
      return res.data;
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    if (configData?.monidEndpoints) {
      setNewsEndpoint(configData.monidEndpoints.news || "");
      setTwitterEndpoint(configData.monidEndpoints.twitter || "");
      setSocialEndpoint(configData.monidEndpoints.social || "");
    }
  }, [configData]);

  const discoverMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/functions/monid-discover", {
        query: discoverQuery,
        limit: 8,
      });
      return res.data;
    },
    onSuccess: (res) => {
      const list = Array.isArray(res?.endpoints) ? res.endpoints : [];
      setDiscovered(list);
      if (list.length === 0) {
        toast({
          title: "Sin resultados",
          description: "Prueba con otros términos o verifica MONID_API_KEY en backend/.env.",
        });
      }
    },
    onError: (err: any) => {
      toast({
        title: "Error al consultar catálogo",
        description: err?.response?.data?.error || err?.message || "No se pudo consultar",
        variant: "destructive",
      });
    },
  });

  const testRunMutation = useMutation({
    mutationFn: async (endpoint: string) => {
      const res = await api.post("/functions/monid-run", {
        endpoint,
        params: { query: testQuery, q: testQuery, limit: 5, maxResults: 5 },
      });
      return res.data;
    },
    onSuccess: (res) => {
      setTestPreview(JSON.stringify(res?.data ?? res, null, 2).slice(0, 1500));
      toast({ title: "Prueba ejecutada", description: "Revisa la vista previa de respuesta." });
    },
    onError: (err: any) => {
      toast({
        title: "Error al probar conector",
        description: err?.response?.data?.error || err?.message || "Fallo de ejecución",
        variant: "destructive",
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.put(`/projects/${projectId}/monid-config`, {
        news: newsEndpoint,
        twitter: twitterEndpoint,
        social: socialEndpoint,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project-monid-config", projectId] });
      toast({
        title: "Conectores guardados",
        description: "Las próximas corridas programadas usarán estos endpoints para el proyecto.",
      });
    },
    onError: (err: any) => {
      toast({
        title: "Error al guardar",
        description: err?.response?.data?.error || err?.message || "No se pudo guardar",
        variant: "destructive",
      });
    },
  });

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Plug className="h-4 w-4 text-primary" />
            Catálogo de Conectores de Recolección
          </CardTitle>
          <CardDescription>
            Descubre, prueba y asigna endpoints de recolección externos para noticias, X y redes de este proyecto.
          </CardDescription>
        </div>
        <Badge variant={configData?.hasServerKey ? "secondary" : "destructive"} className="w-fit gap-1">
          <CheckCircle2 className="h-3 w-3" />
          {configData?.hasServerKey ? "MONID_API_KEY activa" : "Falta MONID_API_KEY en backend/.env"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Endpoints asignados al proyecto */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Endpoint Noticias / Prensa</Label>
            <Input
              className="h-8 text-xs font-mono"
              placeholder="/provider/news-search"
              value={newsEndpoint}
              onChange={(e) => setNewsEndpoint(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Endpoint X (Twitter)</Label>
            <Input
              className="h-8 text-xs font-mono"
              placeholder="/provider/twitter-search"
              value={twitterEndpoint}
              onChange={(e) => setTwitterEndpoint(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Endpoint Otras Redes</Label>
            <Input
              className="h-8 text-xs font-mono"
              placeholder="/provider/social-search"
              value={socialEndpoint}
              onChange={(e) => setSocialEndpoint(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-2" />}
            Guardar conectores del proyecto
          </Button>
        </div>

        {/* Buscador en catálogo */}
        <div className="border-t pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              className="h-8 text-xs"
              placeholder="Buscar conector (ej. twitter latest, news mexico, linkedin, tiktok)..."
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && discoverQuery.trim()) discoverMutation.mutate();
              }}
            />
            <Input
              className="h-8 text-xs sm:w-44"
              placeholder="Query de prueba"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              className="h-8 text-xs gap-1.5"
              onClick={() => discoverMutation.mutate()}
              disabled={discoverMutation.isPending || !discoverQuery.trim()}
            >
              {discoverMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Buscar catálogo
            </Button>
          </div>

          {discovered.length > 0 && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {discovered.map((item, idx) => {
                const ep = item.endpoint || item.path || item.id || "";
                return (
                  <div key={ep || idx} className="rounded-md border p-2.5 text-xs flex flex-col gap-2 bg-muted/20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold">{item.name || item.title || ep}</span>
                        {ep && <span className="ml-2 font-mono text-[11px] text-muted-foreground">{ep}</span>}
                      </div>
                      {item.price !== undefined && <Badge variant="outline">{String(item.price)}</Badge>}
                    </div>
                    {item.description && <p className="text-muted-foreground line-clamp-2">{item.description}</p>}
                    {ep && (
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => setNewsEndpoint(ep)}>
                          Usar en Noticias
                        </Button>
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => setTwitterEndpoint(ep)}>
                          Usar en X
                        </Button>
                        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => setSocialEndpoint(ep)}>
                          Usar en Redes
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-6 px-2 text-[11px] gap-1 ml-auto"
                          disabled={testRunMutation.isPending}
                          onClick={() => testRunMutation.mutate(ep)}
                        >
                          <Play className="h-3 w-3" /> Probar
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {testPreview && (
            <pre className="rounded-md border bg-muted/40 p-2.5 text-[11px] overflow-x-auto max-h-48">
              {testPreview}
            </pre>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
