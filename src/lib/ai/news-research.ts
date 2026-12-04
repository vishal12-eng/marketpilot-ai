import { recordIntegrationStatus } from "@/lib/db/markets-repo";
import type { AnalysisSource } from "@/types/domain";

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyCredibility(publisher: string): "high" | "standard" | "unverified" {
  const p = publisher.toLowerCase();
  const highTier = [
    "reuters",
    "associated press",
    "ap news",
    "bloomberg",
    "wall street journal",
    "financial times",
    "federal reserve",
    "sec.gov",
    "bls.gov",
    "nature",
    "science",
    "bbc",
    "cnbc",
    "economist",
    "nytimes",
    "washington post",
  ];
  if (highTier.some((k) => p.includes(k))) return "high";
  if (publisher.trim().length > 2) return "standard";
  return "unverified";
}

function extractTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeEntities(match[1]) : "";
}

export async function searchNewsEvidence(
  query: string,
  limit = 8
): Promise<{
  connected: boolean;
  sources: AnalysisSource[];
  error?: string;
}> {
  const cleanedQuery = query
    .replace(/[?!.,:;"'()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

  if (!cleanedQuery) {
    return { connected: true, sources: [] };
  }

  try {
    // Optional NewsAPI if user configured NEWS_API_KEY
    if (process.env.NEWS_API_KEY && !process.env.NEWS_API_KEY.startsWith("your-")) {
      const apiRes = await fetch(
        `https://newsapi.org/v2/everything?q=${encodeURIComponent(cleanedQuery)}&sortBy=publishedAt&pageSize=${limit}&language=en`,
        {
          headers: { "X-Api-Key": process.env.NEWS_API_KEY },
          signal: AbortSignal.timeout(6000),
          cache: "no-store",
        }
      );
      if (apiRes.ok) {
        const data = (await apiRes.json()) as {
          articles?: Array<{
            title?: string;
            url?: string;
            source?: { name?: string };
            publishedAt?: string;
            description?: string;
          }>;
        };
        const sources: AnalysisSource[] = (data.articles ?? [])
          .filter((a) => a.title && a.url)
          .slice(0, limit)
          .map((a) => {
            const pub = a.source?.name || "News Source";
            return {
              title: a.title!,
              url: a.url!,
              publisher: pub,
              publishedAt: a.publishedAt ?? null,
              credibilityTier: classifyCredibility(pub),
              snippet: a.description || "",
            };
          });
        await recordIntegrationStatus({
          provider: "news",
          status: "connected",
          config: { engine: "newsapi", count: sources.length },
        });
        return { connected: true, sources };
      }
    }

    // Live Google News RSS (public, zero-key)
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(cleanedQuery)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(rssUrl, {
      headers: { "User-Agent": "MarketPilotAI/1.0" },
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = `News RSS returned HTTP ${res.status}`;
      await recordIntegrationStatus({
        provider: "news",
        status: "error",
        lastError: msg,
      });
      return { connected: false, sources: [], error: msg };
    }

    const xml = await res.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const sources: AnalysisSource[] = [];

    for (const itemXml of itemMatches.slice(0, limit)) {
      const title = extractTag(itemXml, "title");
      const link = extractTag(itemXml, "link");
      const pubDate = extractTag(itemXml, "pubDate");
      const sourcePub = extractTag(itemXml, "source") || "News Wire";
      const description = extractTag(itemXml, "description");
      if (!title || !link) continue;

      sources.push({
        title,
        url: link,
        publisher: sourcePub,
        publishedAt: pubDate || null,
        credibilityTier: classifyCredibility(sourcePub),
        snippet: description.slice(0, 260),
      });
    }

    await recordIntegrationStatus({
      provider: "news",
      status: "connected",
      config: { engine: "google-news-rss", count: sources.length },
    });

    return { connected: true, sources };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch live news";
    await recordIntegrationStatus({
      provider: "news",
      status: "disconnected",
      lastError: msg,
    });
    return { connected: false, sources: [], error: msg };
  }
}
