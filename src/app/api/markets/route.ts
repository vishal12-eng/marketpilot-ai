import { NextResponse } from "next/server";
import { listStoredMarkets, listUserSavedMarkets } from "@/lib/db/markets-repo";
import { syncAllProviders } from "@/lib/markets/providers";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const platform = url.searchParams.get("platform") || "all";
  const category = url.searchParams.get("category") || "all";
  const status = url.searchParams.get("status") || "all";
  const search = url.searchParams.get("search") || "";
  const shouldSync = url.searchParams.get("sync") === "true";

  let providerStatus: {
    polymarket: { connected: boolean; error?: string; count: number; fetchedAt: string };
    kalshi: { connected: boolean; error?: string; count: number; fetchedAt: string };
  } | null = null;

  if (shouldSync) {
    const syncRes = await syncAllProviders(25);
    providerStatus = {
      polymarket: {
        connected: syncRes.polymarket.connected,
        error: syncRes.polymarket.error,
        count: syncRes.polymarket.markets.length,
        fetchedAt: syncRes.polymarket.fetchedAt,
      },
      kalshi: {
        connected: syncRes.kalshi.connected,
        error: syncRes.kalshi.error,
        count: syncRes.kalshi.markets.length,
        fetchedAt: syncRes.kalshi.fetchedAt,
      },
    };
  }

  const markets = await listStoredMarkets({ platform, category, status, search, limit: 80 });
  const user = await getCurrentUser();
  const savedIds = user
    ? (await listUserSavedMarkets(user.id)).map((m) => m.id)
    : [];

  return NextResponse.json({
    markets,
    savedIds,
    providerStatus,
  });
}
