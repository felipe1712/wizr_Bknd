import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { SearchResult } from "@/lib/api/firecrawl";
import type { Json } from "@/integrations/supabase/types";

export type SentimentType = "positivo" | "neutral" | "negativo";

export interface Mention {
  id: string;
  project_id: string;
  entity_id: string | null;
  url: string;
  title: string | null;
  description: string | null;
  source_domain: string | null;
  published_at: string | null;
  ingested_at?: string | null;
  canonical_url?: string | null;
  relevance_status?: string | null;
  support?: string | null;
  matched_keywords: string[];
  sentiment: SentimentType | null;
  relevance_score: number | null;
  raw_metadata: Json;
  is_read: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  entity?: {
    id: string;
    nombre: string;
    tipo: string;
  } | null;
}

interface CreateMentionData {
  project_id: string;
  entity_id?: string | null;
  url: string;
  title?: string | null;
  description?: string | null;
  source_domain?: string | null;
  published_at?: string | null;
  matched_keywords?: string[];
  sentiment?: SentimentType | null;
  relevance_score?: number | null;
  raw_metadata?: Json;
}

interface MentionFilters {
  entityId?: string;
  sentiment?: SentimentType;
  isRead?: boolean;
  isArchived?: boolean;
  sourceDomain?: string;
  startDate?: Date;
  endDate?: Date;
}

function getMentionEffectiveDate(mention: Pick<Mention, "published_at" | "created_at">) {
  return new Date(mention.published_at ?? mention.created_at);
}

function buildEffectiveDateFilter(startDate?: Date, endDate?: Date) {
  if (!startDate && !endDate) return null;

  const publishedConditions: string[] = [];
  const createdFallbackConditions = ["published_at.is.null"];

  if (startDate) {
    const startIso = startDate.toISOString();
    publishedConditions.push(`published_at.gte.${startIso}`);
    createdFallbackConditions.push(`created_at.gte.${startIso}`);
  }

  if (endDate) {
    const endIso = endDate.toISOString();
    publishedConditions.push(`published_at.lte.${endIso}`);
    createdFallbackConditions.push(`created_at.lte.${endIso}`);
  }

  return `and(${publishedConditions.join(",")}),and(${createdFallbackConditions.join(",")})`;
}

export function useMentions(projectId: string | undefined, filters?: MentionFilters) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mentionsQuery = useQuery({
    queryKey: ["mentions", projectId, filters],
    queryFn: async () => {
      if (!projectId) return [];

      let query = supabase
        .from("mentions")
        .select(`
          *,
          entity:entities(id, nombre, tipo)
        `)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });

      // Apply filters
      if (filters?.entityId) {
        query = query.eq("entity_id", filters.entityId);
      }
      if (filters?.sentiment) {
        query = query.eq("sentiment", filters.sentiment);
      }
      if (filters?.isRead !== undefined) {
        query = query.eq("is_read", filters.isRead);
      }
      if (filters?.isArchived !== undefined) {
        query = query.eq("is_archived", filters.isArchived);
      }
      if (filters?.sourceDomain) {
        query = query.eq("source_domain", filters.sourceDomain);
      }
      const dateFilter = buildEffectiveDateFilter(filters?.startDate, filters?.endDate);
      if (dateFilter) {
        query = query.or(dateFilter);
      }

      // Paginate to bypass Supabase's 1000-row default cap
      const PAGE_SIZE = 1000;
      const all: Mention[] = [];
      for (let page = 0; ; page += 1) {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;
        const { data, error } = await query.range(from, to);
        if (error) throw error;
        if (!data || data.length === 0) break;
        all.push(...(data as Mention[]));
        if (data.length < PAGE_SIZE) break;
      }
      if (!filters?.startDate && !filters?.endDate) return all;

      return all.filter((mention) => {
        const effectiveDate = getMentionEffectiveDate(mention);
        if (filters?.startDate && effectiveDate < filters.startDate) return false;
        if (filters?.endDate && effectiveDate > filters.endDate) return false;
        return true;
      });
    },
    enabled: !!projectId,
  });

  const saveMentionMutation = useMutation({
    mutationFn: async (data: CreateMentionData) => {
      const { data: mention, error } = await supabase
        .from("mentions")
        .upsert(data, { onConflict: "project_id,url" })
        .select()
        .single();

      if (error) throw error;
      return mention as Mention;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
    },
    onError: (error) => {
      console.error("Error saving mention:", error);
    },
  });

  const saveManyMentionsMutation = useMutation({
    mutationFn: async (params: { mentions: CreateMentionData[]; analyzeSentiment?: boolean }) => {
      const { mentions, analyzeSentiment = true } = params;
      if (mentions.length === 0) return [];

      const { data, error } = await supabase
        .from("mentions")
        .upsert(mentions, { onConflict: "project_id,url", ignoreDuplicates: true })
        .select();

      if (error) throw error;
      const saved = data as Mention[];

      // Auto-analyze sentiment for new mentions from Firecrawl (news)
      if (analyzeSentiment && saved.length > 0) {
        try {
          // Trigger sentiment analysis in background
          const mentionsForAnalysis = saved
            .filter((m) => !m.sentiment) // Only analyze those without sentiment
            .map((m) => ({
              id: m.id,
              title: m.title,
              description: m.description,
            }));

          if (mentionsForAnalysis.length > 0) {
            // Fire and forget - don't block save
            supabase.functions
              .invoke("analyze-sentiment", {
                body: { mentions: mentionsForAnalysis },
              })
              .then(async (response) => {
                if (response.data?.success && response.data.results) {
                  // Update sentiments in DB
                  const updates = (response.data.results as Array<{ id: string; sentiment: string }>).map((r) =>
                    supabase
                      .from("mentions")
                      .update({ sentiment: r.sentiment })
                      .eq("id", r.id)
                  );
                  await Promise.all(updates);
                  // Invalidate to refresh UI
                  queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
                  queryClient.invalidateQueries({ queryKey: ["mention-stats", projectId] });
                }
              })
              .catch((err) => {
                console.error("Background sentiment analysis failed:", err);
              });
          }
        } catch (sentimentError) {
          console.error("Sentiment analysis error:", sentimentError);
          // Don't fail the save operation
        }
      }

      return saved;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
      toast({
        title: "Menciones guardadas",
        description: `Se guardaron ${data.length} menciones nuevas. Analizando sentimiento...`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `No se pudieron guardar las menciones: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const updateMentionMutation = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; is_read?: boolean; is_archived?: boolean; sentiment?: SentimentType | null }) => {
      const { data, error } = await supabase
        .from("mentions")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Mention;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
    },
  });

  const deleteMentionMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("mentions")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
      toast({
        title: "Mención eliminada",
        description: "La mención se ha eliminado correctamente",
      });
    },
  });

  // Helper to convert search results to mention data
  const searchResultsToMentions = (
    results: SearchResult[],
    projectId: string
  ): CreateMentionData[] => {
    return results.map((result) => ({
      project_id: projectId,
      entity_id: result.matchedEntityId || null,
      url: result.url,
      title: result.title || null,
      description: result.description || result.metadata?.description || null,
      source_domain: extractDomain(result.url),
      published_at: result.metadata?.publishedDate || null,
      matched_keywords: result.matchedKeywords || [],
      raw_metadata: (result.metadata || {}) as Json,
    }));
  };

  // Helper to wrap the mutation with the new signature
  const saveManyMentions = (mentions: CreateMentionData[], analyzeSentiment = true) => {
    saveManyMentionsMutation.mutate({ mentions, analyzeSentiment });
  };

  // Mutation to analyze unanalyzed mentions on demand
  const analyzeUnanalyzedMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) return { analyzed: 0, errors: 0 };

      // Get unanalyzed mentions
      const unanalyzedMentions = (mentionsQuery.data || [])
        .filter((m) => !m.sentiment)
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
        }));

      if (unanalyzedMentions.length === 0) {
        return { analyzed: 0, errors: 0 };
      }

      let totalAnalyzed = 0;
      let totalErrors = 0;
      const BATCH_SIZE = 25;

      // Process in batches
      for (let i = 0; i < unanalyzedMentions.length; i += BATCH_SIZE) {
        const batch = unanalyzedMentions.slice(i, i + BATCH_SIZE);
        
        try {
          const response = await supabase.functions.invoke("analyze-sentiment", {
            body: { mentions: batch },
          });

          if (response.data?.success && response.data.results) {
            const updates = (response.data.results as Array<{ id: string; sentiment: string }>).map((r) =>
              supabase
                .from("mentions")
                .update({ sentiment: r.sentiment })
                .eq("id", r.id)
            );
            const results = await Promise.allSettled(updates);
            totalAnalyzed += results.filter((r) => r.status === "fulfilled").length;
            totalErrors += results.filter((r) => r.status === "rejected").length;
          } else {
            totalErrors += batch.length;
          }
        } catch (err) {
          console.error("Batch sentiment analysis error:", err);
          totalErrors += batch.length;
        }

        // Small delay between batches to avoid rate limiting
        if (i + BATCH_SIZE < unanalyzedMentions.length) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      return { analyzed: totalAnalyzed, errors: totalErrors };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["mentions", projectId] });
      queryClient.invalidateQueries({ queryKey: ["mention-stats", projectId] });
      toast({
        title: "Análisis completado",
        description: `Se analizaron ${result.analyzed} menciones${result.errors > 0 ? ` (${result.errors} errores)` : ""}`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error en análisis",
        description: `No se pudo completar el análisis: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  return {
    mentions: mentionsQuery.data || [],
    isLoading: mentionsQuery.isLoading,
    error: mentionsQuery.error,
    saveMention: saveMentionMutation.mutate,
    saveManyMentions,
    updateMention: updateMentionMutation.mutate,
    deleteMention: deleteMentionMutation.mutate,
    isSaving: saveMentionMutation.isPending || saveManyMentionsMutation.isPending,
    searchResultsToMentions,
    analyzeUnanalyzed: analyzeUnanalyzedMutation.mutate,
    isAnalyzing: analyzeUnanalyzedMutation.isPending,
  };
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return "";
  }
}

// Stats hook for dashboard
export function useMentionStats(projectId: string | undefined) {
  return useQuery({
    queryKey: ["mention-stats", projectId],
    queryFn: async () => {
      if (!projectId) return null;

      const PAGE_SIZE = 1000;
      const mentions: Array<{
        id: string;
        sentiment: string | null;
        source_domain: string | null;
        created_at: string;
        is_read: boolean;
      }> = [];
      for (let page = 0; ; page += 1) {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;
        const { data, error } = await supabase
          .from("mentions")
          .select("id, sentiment, source_domain, created_at, is_read")
          .eq("project_id", projectId)
          .eq("is_archived", false)
          .range(from, to);
        if (error) throw error;
        if (!data || data.length === 0) break;
        mentions.push(...data);
        if (data.length < PAGE_SIZE) break;
      }

      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      return {
        total: mentions.length,
        unread: mentions.filter((m) => !m.is_read).length,
        last24h: mentions.filter((m) => new Date(m.created_at) > oneDayAgo).length,
        lastWeek: mentions.filter((m) => new Date(m.created_at) > oneWeekAgo).length,
        bySentiment: {
          positivo: mentions.filter((m) => m.sentiment === "positivo").length,
          neutral: mentions.filter((m) => m.sentiment === "neutral").length,
          negativo: mentions.filter((m) => m.sentiment === "negativo").length,
          unknown: mentions.filter((m) => !m.sentiment).length,
        },
        topDomains: Object.entries(
          mentions.reduce((acc, m) => {
            if (m.source_domain) {
              acc[m.source_domain] = (acc[m.source_domain] || 0) + 1;
            }
            return acc;
          }, {} as Record<string, number>)
        )
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
      };
    },
    enabled: !!projectId,
  });
}
