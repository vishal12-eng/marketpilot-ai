import Link from "next/link";
import { ArrowRight, Bookmark, Camera, Compass, LineChart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getUserDailyUsageCount,
  listUserAnalyses,
} from "@/lib/db/analysis-repo";
import {
  listStoredMarkets,
  listUserSavedMarkets,
} from "@/lib/db/markets-repo";
import { getOrCreatePaperPortfolio } from "@/lib/db/paper-repo";
import { getPlanLimits } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const user = (await getCurrentUser())!;
  const [analyses, savedMarkets, paper, dailyUsed, syncedMarkets] =
    await Promise.all([
      listUserAnalyses(user.id, { limit: 6 }),
      listUserSavedMarkets(user.id),
      getOrCreatePaperPortfolio(user.id),
      getUserDailyUsageCount(user.id, "market_analysis"),
      listStoredMarkets({ limit: 4 }),
    ]);

  const planLimits = getPlanLimits(user.plan);
  const activePositions = paper.positions.filter((p) => p.status === "open");

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
            Research Workspace
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
            Welcome back, {user.fullName || user.email.split("@")[0]}
          </h1>
          <p className="mt-1 text-sm text-[#5E5E61]">
            All summary metrics below reflect your persisted database records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/dashboard/analyzer"
            className="inline-flex items-center gap-2 rounded-full bg-[#08482D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#063822]"
          >
            <Camera className="h-4 w-4" />
            Analyze Screenshot / Market
          </Link>
          <Link
            href="/markets"
            className="inline-flex items-center gap-2 rounded-full border border-[#DCE5D5] bg-white px-5 py-2.5 text-sm font-semibold text-[#101410] hover:bg-[#EDF3E5]"
          >
            <Compass className="h-4 w-4" />
            Explore Markets
          </Link>
        </div>
      </div>

      {/* Summary Cards (Real DB counts) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs font-medium text-[#5E5E61]">Total Analyses</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#101410]">
            {analyses.length}
          </p>
          <Link
            href="/dashboard/history"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#08482D] hover:underline"
          >
            View history <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs font-medium text-[#5E5E61]">Saved Markets</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#101410]">
            {savedMarkets.length}
          </p>
          <Link
            href="/dashboard/saved"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#08482D] hover:underline"
          >
            Open saved <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs font-medium text-[#5E5E61]">Active Paper Positions</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#101410]">
            {activePositions.length}
          </p>
          <p className="mt-1 text-[11px] text-[#5E5E61]">
            Virtual cash: ${paper.portfolio.cashBalance.toFixed(2)} (Simulated)
          </p>
        </div>

        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs font-medium text-[#5E5E61]">AI Usage (24h)</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#101410]">
            {dailyUsed} / {planLimits.dailyAnalysesLimit}
          </p>
          <p className="mt-1 text-[11px] text-[#5E5E61] capitalize">
            {user.plan} plan quota
          </p>
        </div>
      </div>

      {/* Main Dashboard Sections */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Analyses */}
        <section className="lg:col-span-7 rounded-[24px] border border-[#DCE5D5] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[#101410]">
              Recent Market Analyses
            </h2>
            <Link
              href="/dashboard/history"
              className="text-xs font-semibold text-[#08482D] hover:underline"
            >
              All reports
            </Link>
          </div>

          {analyses.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F8EF] border border-[#DCE5D5] p-6 text-center">
              <p className="text-sm font-medium text-[#101410]">
                No analyses recorded yet.
              </p>
              <p className="mt-1 text-xs text-[#5E5E61]">
                Upload a prediction market screenshot or paste a Polymarket/Kalshi URL to
                generate your first evidence-backed report.
              </p>
              <Link
                href="/dashboard/analyzer"
                className="mt-4 inline-flex rounded-full bg-[#08482D] px-5 py-2 text-xs font-semibold text-white"
              >
                Run First Analysis
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {analyses.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/50 p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#101410] truncate">
                      {a.marketTitle}
                    </p>
                    <p className="text-xs text-[#5E5E61] mt-0.5">
                      {a.platform} • Confidence {a.confidenceScore}/100 •{" "}
                      {new Date(a.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                      a.recommendation === "YES"
                        ? "bg-[#2D8A57]/15 text-[#2D8A57]"
                        : a.recommendation === "NO"
                          ? "bg-[#C75C55]/15 text-[#C75C55]"
                          : "bg-[#D59B39]/15 text-[#D59B39]"
                    }`}
                  >
                    {a.recommendation}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Synced Markets & Saved */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-bold text-[#101410]">
                Synced Markets
              </h2>
              <Link
                href="/markets"
                className="text-xs font-semibold text-[#08482D] hover:underline"
              >
                Sync live
              </Link>
            </div>

            {syncedMarkets.length === 0 ? (
              <div className="rounded-2xl bg-[#F5F8EF] border border-[#DCE5D5] p-5 text-xs text-[#5E5E61]">
                No live provider markets synced into the database yet. Open{" "}
                <Link href="/markets" className="font-semibold text-[#08482D] underline">
                  Market Explorer
                </Link>{" "}
                to sync Polymarket & Kalshi feeds.
              </div>
            ) : (
              <div className="space-y-2.5">
                {syncedMarkets.map((m) => (
                  <Link
                    key={m.id}
                    href={`/markets/${m.id}`}
                    className="block rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 p-3 hover:bg-[#EDF3E5] transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#101410] line-clamp-1">
                      {m.title}
                    </p>
                    <p className="mt-1 text-[11px] text-[#5E5E61]">
                      {m.platform} • Implied{" "}
                      {m.impliedProbability !== null ? `${m.impliedProbability}%` : "N/A"}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#101410] mb-3">
              Recent Activity
            </h2>
            <div className="space-y-2 text-xs text-[#5E5E61]">
              <div className="flex items-center gap-2">
                <Bookmark className="h-3.5 w-3.5 text-[#08482D]" />
                <span>{savedMarkets.length} market(s) bookmarked</span>
              </div>
              <div className="flex items-center gap-2">
                <LineChart className="h-3.5 w-3.5 text-[#08482D]" />
                <span>
                  {paper.transactions.length} simulated paper transaction(s)
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
