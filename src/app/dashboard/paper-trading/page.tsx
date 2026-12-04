import { getCurrentUser } from "@/lib/auth/session";
import { listStoredMarkets } from "@/lib/db/markets-repo";
import { getOrCreatePaperPortfolio } from "@/lib/db/paper-repo";
import { PaperTradingClient } from "@/components/paper/paper-trading-client";

export const dynamic = "force-dynamic";

export default async function PaperTradingPage() {
  const user = (await getCurrentUser())!;
  const [paper, syncedMarkets] = await Promise.all([
    getOrCreatePaperPortfolio(user.id),
    listStoredMarkets({ limit: 30 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Simulated Practice Environment
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          Paper Trading Simulator
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Practice probability sizing and risk management using virtual paper funds.
        </p>
      </div>

      <PaperTradingClient
        initialPortfolio={paper.portfolio}
        initialPositions={paper.positions}
        initialTransactions={paper.transactions}
        syncedMarkets={syncedMarkets}
      />
    </div>
  );
}
