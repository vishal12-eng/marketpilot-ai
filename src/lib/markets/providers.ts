import crypto from "crypto";
import { recordIntegrationStatus, upsertSyncedMarkets } from "@/lib/db/markets-repo";
import type { LiveMarket } from "@/types/domain";

export interface ProviderFetchResult {
  provider: "polymarket" | "kalshi";
  connected: boolean;
  markets: LiveMarket[];
  fetchedAt: string;
  error?: string;
}

function normalizeCategory(raw: string | null | undefined): string {
  const s = (raw || "").toLowerCase();
  if (s.includes("politic") || s.includes("election") || s.includes("gov")) return "Politics";
  if (s.includes("econ") || s.includes("fed") || s.includes("cpi") || s.includes("gdp") || s.includes("inflation")) return "Economics";
  if (s.includes("tech") || s.includes("ai") || s.includes("crypto") || s.includes("software")) return "Technology";
  if (s.includes("sport") || s.includes("nba") || s.includes("nfl") || s.includes("soccer")) return "Sports";
  if (s.includes("finan") || s.includes("stock") || s.includes("rate") || s.includes("market")) return "Finance";
  if (s.includes("scien") || s.includes("climate") || s.includes("space") || s.includes("health")) return "Science";
  return "Other";
}

function clampProb(val: number | null): number | null {
  if (val === null || !Number.isFinite(val)) return null;
  return Math.max(0, Math.min(1, Number(val.toFixed(4))));
}

export async function fetchPolymarketMarkets(
  limit = 20,
  search?: string
): Promise<ProviderFetchResult> {
  const fetchedAt = new Date().toISOString();
  const baseUrl =
    process.env.POLYMARKET_API_URL?.replace(/\/+$/, "") ||
    "https://gamma-api.polymarket.com";

  try {
    const params = new URLSearchParams({
      active: "true",
      closed: "false",
      limit: String(limit),
    });
    if (search) params.set("slug", search);

    const res = await fetch(`${baseUrl}/markets?${params.toString()}`, {
      headers: { Accept: "application/json", "User-Agent": "MarketPilotAI/1.0" },
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = `Polymarket API returned HTTP ${res.status}`;
      await recordIntegrationStatus({
        provider: "polymarket",
        status: "error",
        lastError: msg,
      });
      return { provider: "polymarket", connected: false, markets: [], fetchedAt, error: msg };
    }

    const rawList = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rawList)) {
      throw new Error("Unexpected Polymarket response shape.");
    }

    const markets: LiveMarket[] = rawList
      .filter((item) => item && (item.question || item.title))
      .map((item) => {
        let yesPrice: number | null = null;
        let noPrice: number | null = null;
        try {
          const parsedPrices =
            typeof item.outcomePrices === "string"
              ? JSON.parse(item.outcomePrices)
              : item.outcomePrices;
          if (Array.isArray(parsedPrices) && parsedPrices.length >= 2) {
            yesPrice = clampProb(Number(parsedPrices[0]));
            noPrice = clampProb(Number(parsedPrices[1]));
          }
        } catch {
          yesPrice = null;
          noPrice = null;
        }

        const slug = String(item.slug || item.id || crypto.randomUUID());
        const question = String(item.question || item.title || "Untitled Market");

        return {
          id: `pm-${String(item.id || slug)}`,
          platform: "polymarket",
          externalId: String(item.id || slug),
          slug: `polymarket-${slug}`,
          title: question,
          question,
          description: String(item.description || ""),
          category: normalizeCategory(String(item.category || question)),
          status: item.closed ? "closed" : "open",
          resolutionCriteria: String(item.resolutionSource || item.description || "See Polymarket market rules."),
          sourceUrl: `https://polymarket.com/event/${slug}`,
          expirationDate: item.endDate ? String(item.endDate) : null,
          isLiveSynced: true,
          fetchedAt,
          yesPrice,
          noPrice,
          impliedProbability:
            yesPrice !== null ? Math.round(yesPrice * 1000) / 10 : null,
          volumeUsd: item.volumeNum ? Number(item.volumeNum) : item.volume ? Number(item.volume) : null,
          liquidityUsd: item.liquidityNum ? Number(item.liquidityNum) : item.liquidity ? Number(item.liquidity) : null,
        };
      });

    await recordIntegrationStatus({
      provider: "polymarket",
      status: "connected",
      lastError: null,
      config: { count: markets.length },
    });

    return { provider: "polymarket", connected: true, markets, fetchedAt };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to reach Polymarket API";
    await recordIntegrationStatus({
      provider: "polymarket",
      status: "disconnected",
      lastError: msg,
    });
    return {
      provider: "polymarket",
      connected: false,
      markets: [],
      fetchedAt,
      error: msg,
    };
  }
}

export async function fetchKalshiMarkets(
  limit = 20
): Promise<ProviderFetchResult> {
  const fetchedAt = new Date().toISOString();
  const baseUrl =
    process.env.KALSHI_API_URL?.replace(/\/+$/, "") ||
    "https://api.elections.kalshi.com/trade-api/v2";

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "MarketPilotAI/1.0",
    };
    if (process.env.KALSHI_API_KEY) {
      headers["Authorization"] = `Bearer ${process.env.KALSHI_API_KEY}`;
    }

    const res = await fetch(`${baseUrl}/markets?status=open&limit=${limit}`, {
      headers,
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = `Kalshi API returned HTTP ${res.status}`;
      await recordIntegrationStatus({
        provider: "kalshi",
        status: "error",
        lastError: msg,
      });
      return { provider: "kalshi", connected: false, markets: [], fetchedAt, error: msg };
    }

    const payload = (await res.json()) as { markets?: Array<Record<string, unknown>> };
    const rawList = Array.isArray(payload.markets) ? payload.markets : [];

    const markets: LiveMarket[] = rawList.map((item) => {
      const ticker = String(item.ticker || crypto.randomUUID());
      const rawYesCents =
        typeof item.yes_bid === "number" && item.yes_bid > 0
          ? item.yes_bid
          : typeof item.last_price === "number"
            ? item.last_price
            : null;

      const yesPrice = rawYesCents !== null ? clampProb(rawYesCents / 100) : null;
      const noPrice = yesPrice !== null ? clampProb(1 - yesPrice) : null;
      const title = String(item.title || item.subtitle || ticker);

      return {
        id: `kl-${ticker}`,
        platform: "kalshi",
        externalId: ticker,
        slug: `kalshi-${ticker.toLowerCase()}`,
        title,
        question: String(item.subtitle ? `${title} (${item.subtitle})` : title),
        description: String(item.rules_primary || ""),
        category: normalizeCategory(String(item.category || title)),
        status: item.status === "open" || item.status === "active" ? "open" : "closed",
        resolutionCriteria: String(item.rules_primary || "See Kalshi contract specification."),
        sourceUrl: `https://kalshi.com/markets/${ticker.toLowerCase()}`,
        expirationDate: item.close_time ? String(item.close_time) : null,
        isLiveSynced: true,
        fetchedAt,
        yesPrice,
        noPrice,
        impliedProbability:
          yesPrice !== null ? Math.round(yesPrice * 1000) / 10 : null,
        volumeUsd: typeof item.volume === "number" ? item.volume : null,
        liquidityUsd: typeof item.open_interest === "number" ? item.open_interest : null,
      };
    });

    await recordIntegrationStatus({
      provider: "kalshi",
      status: "connected",
      lastError: null,
      config: { count: markets.length },
    });

    return { provider: "kalshi", connected: true, markets, fetchedAt };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to reach Kalshi API";
    await recordIntegrationStatus({
      provider: "kalshi",
      status: "disconnected",
      lastError: msg,
    });
    return {
      provider: "kalshi",
      connected: false,
      markets: [],
      fetchedAt,
      error: msg,
    };
  }
}

export async function syncAllProviders(limit = 20): Promise<{
  polymarket: ProviderFetchResult;
  kalshi: ProviderFetchResult;
  syncedCount: number;
}> {
  const [polymarket, kalshi] = await Promise.all([
    fetchPolymarketMarkets(limit),
    fetchKalshiMarkets(limit),
  ]);

  const combined = [...polymarket.markets, ...kalshi.markets];
  if (combined.length > 0) {
    await upsertSyncedMarkets(combined);
  }

  return {
    polymarket,
    kalshi,
    syncedCount: combined.length,
  };
}

export function parseMarketUrl(rawUrl: string): {
  platform: "polymarket" | "kalshi" | "unknown";
  slugOrTicker: string | null;
} {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const parts = u.pathname.split("/").filter(Boolean);
    if (host.includes("polymarket")) {
      const slug = parts[parts.length - 1] || null;
      return { platform: "polymarket", slugOrTicker: slug };
    }
    if (host.includes("kalshi")) {
      const ticker = parts[parts.length - 1] || null;
      return { platform: "kalshi", slugOrTicker: ticker };
    }
    return { platform: "unknown", slugOrTicker: parts[parts.length - 1] || null };
  } catch {
    return { platform: "unknown", slugOrTicker: null };
  }
}
