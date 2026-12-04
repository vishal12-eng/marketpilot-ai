"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, RefreshCw, Search, Wifi, WifiOff } from "lucide-react";
import type { LiveMarket } from "@/types/domain";

const CATEGORIES = [
  "all",
  "Politics",
  "Economics",
  "Technology",
  "Sports",
  "Finance",
  "Science",
  "Other",
];

export function MarketExplorerClient({
  initialMarkets,
  initialSavedIds,
  initialIntegrations,
  isSignedIn,
}: {
  initialMarkets: LiveMarket[];
  initialSavedIds: string[];
  initialIntegrations: Record<string, { status: string; lastError?: string | null }>;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [markets, setMarkets] = useState<LiveMarket[]>(initialMarkets);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set(initialSavedIds));
  const [platform, setPlatform] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState(initialIntegrations);

  async function fetchMarkets(withSync: boolean) {
    if (withSync) setSyncing(true);
    setSyncMessage(null);
    try {
      const params = new URLSearchParams({
        platform,
        category,
        status,
        search,
        ...(withSync ? { sync: "true" } : {}),
      });
      const res = await fetch(`/api/markets?${params.toString()}`);
      const data = await res.json();
      setMarkets(data.markets || []);
      if (data.savedIds) setSavedIds(new Set(data.savedIds));

      if (data.providerStatus) {
        const pm = data.providerStatus.polymarket;
        const kl = data.providerStatus.kalshi;
        setIntegrations({
          polymarket: {
            status: pm.connected ? "connected" : "disconnected",
            lastError: pm.error,
          },
          kalshi: {
            status: kl.connected ? "connected" : "disconnected",
            lastError: kl.error,
          },
        });
        setSyncMessage(
          `Polymarket: ${pm.connected ? `Connected (${pm.count} markets)` : `Disconnected (${pm.error || "unreachable"})`} | Kalshi: ${kl.connected ? `Connected (${kl.count} markets)` : `Disconnected (${kl.error || "unreachable"})`}`
        );
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleSave(marketId: string) {
    if (!isSignedIn) {
      router.push("/login");
      return;
    }
    const res = await fetch("/api/markets/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketId }),
    });
    const data = await res.json();
    if (res.ok) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (data.saved) next.add(marketId);
        else next.delete(marketId);
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Live Integration Status Banner */}
      <div className="rounded-[22px] border border-[#DCE5D5] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {(["polymarket", "kalshi"] as const).map((prov) => {
            const st = integrations[prov]?.status || "disconnected";
            const connected = st === "connected";
            return (
              <div
                key={prov}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  connected
                    ? "bg-[#DAE7C7] text-[#08482D]"
                    : "bg-[#F5F8EF] border border-[#DCE5D5] text-[#5E5E61]"
                }`}
              >
                {connected ? (
                  <Wifi className="h-3.5 w-3.5 text-[#2D8A57]" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-[#C75C55]" />
                )}
                <span className="capitalize">{prov}:</span>
                <span>{connected ? "Connected" : "Disconnected"}</span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => fetchMarkets(true)}
          disabled={syncing}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#08482D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#063822] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing Live Providers..." : "Sync Live Polymarket & Kalshi"}
        </button>
      </div>

      {syncMessage && (
        <div className="rounded-xl border border-[#DCE5D5] bg-[#EDF3E5] px-4 py-3 text-xs text-[#172019]">
          {syncMessage}
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-[22px] border border-[#DCE5D5] bg-white p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2 relative">
          <Search className="h-4 w-4 text-[#5E5E61] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") fetchMarkets(false);
            }}
            placeholder="Search prediction markets..."
            className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
        >
          <option value="all">All Platforms</option>
          <option value="polymarket">Polymarket</option>
          <option value="kalshi">Kalshi</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "All Categories" : c}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>

        <button
          type="button"
          onClick={() => fetchMarkets(false)}
          className="rounded-xl bg-[#08482D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#063822]"
        >
          Apply Filters
        </button>
      </div>

      {/* Market Grid */}
      {markets.length === 0 ? (
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[#101410]">
            No live synced markets stored yet
          </p>
          <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#5E5E61]">
            MarketPilot AI never mixes demonstration cards with live market feeds. Click
            &ldquo;Sync Live Polymarket &amp; Kalshi&rdquo; above to retrieve active
            contracts directly from the provider APIs, or use the{" "}
            <Link href="/dashboard/analyzer" className="font-semibold text-[#08482D] underline">
              Screenshot AI Analyzer
            </Link>{" "}
            to analyze any market image.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {markets.map((m) => {
            const isSaved = savedIds.has(m.id);
            return (
              <div
                key={m.id}
                className="rounded-[22px] border border-[#DCE5D5] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#EDF3E5] px-2.5 py-0.5 text-[11px] font-semibold text-[#08482D] capitalize">
                      {m.platform} • {m.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleSave(m.id)}
                      aria-label={isSaved ? "Remove bookmark" : "Bookmark market"}
                      className={`p-1.5 rounded-lg border ${
                        isSaved
                          ? "bg-[#DAE7C7] border-[#08482D] text-[#08482D]"
                          : "border-[#DCE5D5] text-[#5E5E61]"
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <Link href={`/markets/${m.id}`}>
                    <h3 className="mt-3 font-display text-base font-bold text-[#101410] hover:text-[#08482D] line-clamp-2">
                      {m.title}
                    </h3>
                  </Link>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[#EDF3E5] p-2">
                      <p className="text-[10px] text-[#08482D]">YES</p>
                      <p className="font-bold text-[#101410]">
                        {m.yesPrice !== null ? `${Math.round(m.yesPrice * 100)}¢` : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#F5F8EF] p-2">
                      <p className="text-[10px] text-[#5E5E61]">NO</p>
                      <p className="font-bold text-[#101410]">
                        {m.noPrice !== null ? `${Math.round(m.noPrice * 100)}¢` : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#F5F8EF] p-2">
                      <p className="text-[10px] text-[#5E5E61]">Implied</p>
                      <p className="font-bold text-[#08482D]">
                        {m.impliedProbability !== null ? `${m.impliedProbability}%` : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#5E5E61]">
                    <span suppressHydrationWarning>
                      Synced:{" "}
                      {m.fetchedAt
                        ? `${m.fetchedAt.replace("T", " ").slice(11, 16)} UTC`
                        : "Stored"}
                    </span>
                    <Link
                      href={`/markets/${m.id}`}
                      className="font-semibold text-[#08482D] hover:underline"
                    >
                      Inspect &amp; Analyze →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
