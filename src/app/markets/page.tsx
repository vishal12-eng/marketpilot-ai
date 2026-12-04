import { LandingNav } from "@/components/landing/landing-nav";
import { MarketExplorerClient } from "@/components/markets/market-explorer-client";
import { getCurrentUser } from "@/lib/auth/session";
import { listStoredMarkets, listUserSavedMarkets } from "@/lib/db/markets-repo";
import { getLocalDb, queryAll } from "@/lib/db/local-db";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function MarketsExplorerPage() {
  const [user, markets] = await Promise.all([
    getCurrentUser(),
    listStoredMarkets({ limit: 80 }),
  ]);

  const savedIds = user
    ? (await listUserSavedMarkets(user.id)).map((m) => m.id)
    : [];

  const integrations: Record<string, { status: string; lastError?: string | null }> = {
    polymarket: { status: "disconnected" },
    kalshi: { status: "disconnected" },
  };

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.from("integrations").select("provider, status, last_error");
    for (const r of data ?? []) {
      integrations[r.provider] = { status: r.status, lastError: r.last_error };
    }
  } else {
    const db = await getLocalDb();
    const rows = queryAll<{ provider: string; status: string; last_error: string | null }>(
      db,
      "SELECT provider, status, last_error FROM integrations"
    );
    for (const r of rows) {
      integrations[r.provider] = { status: r.status, lastError: r.last_error };
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8EF] text-[#101410]">
      <LandingNav user={user} />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div>
          <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
            Live Market Discovery
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Market Explorer
          </h1>
          <p className="mt-1.5 text-sm text-[#5E5E61]">
            Discover synced Polymarket and Kalshi contracts with real prices, implied
            probabilities, and data freshness indicators.
          </p>
        </div>

        <MarketExplorerClient
          initialMarkets={markets}
          initialSavedIds={savedIds}
          initialIntegrations={integrations}
          isSignedIn={Boolean(user)}
        />
      </main>
    </div>
  );
}
