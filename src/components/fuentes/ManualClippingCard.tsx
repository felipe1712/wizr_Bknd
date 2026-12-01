import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Radio, Loader2, PlusCircle } from "lucide-react";

export function ManualClippingCard({ projectId }: { projectId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [support, setSupport] = useState<"impreso" | "radio" | "tv" | "impreso_y_web" | "podcast">("impreso");
  const [outletName, setOutletName] = useState("");
  const [headline, setHeadline] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [publishedAt, setPublishedAt] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/functions/ingest-manual-clipping", {
        projectId,
        support,
        outletName,
        headline,
        excerpt: excerpt || undefined,
        attachmentUrl: attachmentUrl || undefined,
        publishedAt: publishedAt || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mentions", projectId] });
      qc.invalidateQueries({ queryKey: ["project-quality", projectId] });
      setOutletName("");
      setHeadline("");
      setExcerpt("");
      setAttachmentUrl("");
      setPublishedAt("");
      toast({
        title: "Recorte registrado",
        description: `La mención en ${support} ya está disponible para el digest.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Error al registrar recorte",
        description: err?.response?.data?.error || err?.message || "No se pudo guardar",
        variant: "destructive",
      });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Radio className="h-4 w-4 text-primary" />
          Alta Manual de Impreso, Radio y TV (P8)
        </CardTitle>
        <CardDescription>
          Registra recortes sin URL web para proyectos que reportan prensa impresa, radio o televisión.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>Soporte</Label>
            <Select value={support} onValueChange={(v: any) => setSupport(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="impreso">Impreso</SelectItem>
                <SelectItem value="impreso_y_web">Impreso y Web</SelectItem>
                <SelectItem value="radio">Radio</SelectItem>
                <SelectItem value="tv">TV</SelectItem>
                <SelectItem value="podcast">Podcast</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Medio *</Label>
            <Input
              placeholder="Ej. Reforma / Imagen Radio"
              value={outletName}
              onChange={(e) => setOutletName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Fecha de publicación</Label>
            <Input
              type="datetime-local"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label>Titular *</Label>
          <Input
            placeholder="Titular o tema del corte"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label>Extracto / Cita</Label>
          <Textarea
            rows={2}
            placeholder="Cita relevante de la marca o vocero..."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label>Liga de audio / PDF (opcional)</Label>
          <Input
            placeholder="https://..."
            value={attachmentUrl}
            onChange={(e) => setAttachmentUrl(e.target.value)}
          />
        </div>

        <Button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || !outletName.trim() || !headline.trim()}
        >
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4 mr-2" />
          )}
          Guardar recorte
        </Button>
      </CardContent>
    </Card>
  );
}
