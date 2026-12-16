import axios from "axios";
import { extractPublishedAtFromRaw } from "./capture.service";

const DEFAULT_MONID_BASE_URL = "https://api.monid.ai";

function getMonidConfig() {
  return {
    apiKey: process.env.MONID_API_KEY?.trim() || "",
    baseUrl: (process.env.MONID_API_URL?.trim() || DEFAULT_MONID_BASE_URL).replace(/\/+$/, ""),
  };
}

export async function monidDiscover(query: string, limit: number = 5): Promise<any[]> {
  const { apiKey, baseUrl } = getMonidConfig();
  if (!apiKey) return [];

  const res = await axios.post(
    `${baseUrl}/v1/monid/discover`,
    { query, limit },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 25000,
    },
  );
  return res.data?.endpoints || res.data?.results || res.data?.data || [];
}

export async function monidInspect(endpoint: string): Promise<any> {
  const { apiKey, baseUrl } = getMonidConfig();
  if (!apiKey) return null;

  const res = await axios.post(
    `${baseUrl}/v1/monid/inspect`,
    { endpoint },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 20000,
    },
  );
  return res.data;
}

export async function monidRun(endpoint: string, params: Record<string, any>): Promise<any> {
  const { apiKey, baseUrl } = getMonidConfig();
  if (!apiKey) {
    throw new Error("MONID_API_KEY no configurada en el backend.");
  }

  const res = await axios.post(
    `${baseUrl}/v1/monid/run`,
    { endpoint, params },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 60000,
    },
  );
  return res.data;
}

export interface MonidCandidate {
  url: string;
  title: string;
  description: string;
  publishedAt: Date | null;
  support: string;
  raw: any;
}

/**
 * Searches mentions via Monid (`monid.ai`) using either configured endpoint overrides
 * (`MONID_NEWS_ENDPOINT` / `MONID_TWITTER_ENDPOINT`) or dynamic `discover` + `run`.
 */
export async function monidSearchMentions(opts: {
  query: string;
  platform: "news" | "twitter" | "social";
  maxResults?: number;
  endpointOverride?: string;
}): Promise<MonidCandidate[]> {
  const { apiKey } = getMonidConfig();
  if (!apiKey || !opts.query.trim()) return [];

  let endpoint =
    opts.endpointOverride?.trim() ||
    (opts.platform === "twitter"
      ? process.env.MONID_TWITTER_ENDPOINT?.trim()
      : process.env.MONID_NEWS_ENDPOINT?.trim());

  if (!endpoint) {
    const discoverQuery =
      opts.platform === "twitter"
        ? "twitter x search latest tweets posts"
        : "news web search articles mexico";
    const discovered = await monidDiscover(discoverQuery, 3);
    endpoint = discovered?.[0]?.endpoint || discovered?.[0]?.path || discovered?.[0]?.id;
  }

  if (!endpoint) return [];

  const limit = opts.maxResults || 20;
  const result = await monidRun(endpoint, {
    query: opts.query,
    q: opts.query,
    limit,
    maxResults: limit,
  });

  const rows: any[] = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
    ? result.data
    : Array.isArray(result?.items)
    ? result.items
    : Array.isArray(result?.results)
    ? result.results
    : [];

  return rows
    .map((item) => {
      const url = item.url || item.link || item.twitterUrl || "";
      if (!url) return null;
      return {
        url,
        title: item.title || item.headline || (item.author?.userName ? `@${item.author.userName}` : ""),
        description: item.description || item.snippet || item.text || item.fullText || "",
        publishedAt: extractPublishedAtFromRaw(item),
        support: "web",
        raw: { ...item, _provider: "monid", _endpoint: endpoint },
      } as MonidCandidate;
    })
    .filter((x): x is MonidCandidate => x !== null);
}
