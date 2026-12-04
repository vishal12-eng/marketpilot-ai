"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Bookmark, Bot, LineChart, Share2 } from "lucide-react";
import type { LiveMarket, MarketHistoryPoint } from "@/types/domain";

export function MarketDetailClient({
  market,
  history,
  isSavedInitial,
  isSignedIn,
}: {
  market: LiveMarket;
  history: MarketHistoryPoint[];
  isSavedInitial: boolean;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(isSavedInitial);
  const [tradeStatus, setTradeStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const chartData = history.map((h) => ({
    time: new Date(h.recordedAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    probability: h.impliedProbability,
  }));

  async function handleSave() {
    if (!isSignedIn) {
      router.push("/login");
      return;
    }
    const res = await fetch("/api/markets/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketId: market.id }),
    });
    const data = await res.json();
    if (res.ok) setSaved(Boolean(data.saved));
  }

  async function handlePaperBuy() {
    if (!isSignedIn) {
      router.push("/login");
      return;
    }
    const entryPrice = market.yesPrice ?? 0.5;
    const res = await fetch("/api/paper-trading", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        marketId: market.id,
        marketTitle: market.title,
        platform: market.platform,
        side: "YES",
        amountUsd: 100,
        entryPrice: Math.min(0.98, Math.max(0.02, entryPrice)),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setTradeStatus("Simulated $100 YES paper position added to your portfolio.");
    } else {
      setTradeStatus(data.error || "Failed to add simulated position.");
    }
  }

  function handleShare() {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[26px] border border-[#DCE5D5] bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D] capitalize">
            {market.platform} • {market.category} • {market.status}
          </span>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold ${
                saved
                  ? "border-[#08482D] bg-[#DAE7C7] text-[#08482D]"
                  : "border-[#DCE5D5] bg-white text-[#101410]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {saved ? "Saved" : "Save Market"}
            </button>

            <Link
              href={`/dashboard/analyzer?marketId=${encodeURIComponent(market.id)}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#08482D] px-4 py-2 text-xs font-semibold text-white"
            >
              <Bot className="h-3.5 w-3.5" />
              Analyze with AI
            </Link>

            <button
              type="button"
              onClick={handlePaperBuy}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D5] bg-[#EDF3E5] px-4 py-2 text-xs font-semibold text-[#08482D]"
            >
              <LineChart className="h-3.5 w-3.5" />
              Add $100 Simulated YES
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D5] bg-white px-4 py-2 text-xs font-semibold text-[#5E5E61]"
            >
              <Share2 className="h-3.5 w-3.5" />
              {copied ? "Link Copied" : "Share"}
            </button>
          </div>
        </div>

        {tradeStatus && (
          <div className="rounded-xl bg-[#EDF3E5] px-4 py-2.5 text-xs font-medium text-[#08482D]">
            {tradeStatus}
          </div>
        )}

        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#101410]">
            {market.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5E5E61]">
            {market.description || market.question}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#EDF3E5] p-4">
            <p className="text-xs text-[#08482D]">YES Price</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
              {market.yesPrice !== null ? `${Math.round(market.yesPrice * 100)}¢` : "N/A"}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
            <p className="text-xs text-[#5E5E61]">NO Price</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
              {market.noPrice !== null ? `${Math.round(market.noPrice * 100)}¢` : "N/A"}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
            <p className="text-xs text-[#5E5E61]">Market Implied Prob</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#08482D]">
              {market.impliedProbability !== null ? `${market.impliedProbability}%` : "N/A"}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
            <p className="text-xs text-[#5E5E61]">Volume (USD)</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
              {market.volumeUsd !== null
                ? `$${Math.round(market.volumeUsd).toLocaleString()}`
                : "Unavailable"}
            </p>
          </div>
        </div>

        {/* Probability History Chart */}
        <div className="rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/60 p-5">
          <h2 className="font-display text-base font-bold text-[#101410] mb-3">
            Recorded Market-Implied Probability History
          </h2>
          {chartData.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">
              Historical snapshots accumulate as this contract is synced over time.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5D5" />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#5E5E61" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#5E5E61" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="probability"
                    stroke="#08482D"
                    fill="#DAE7C7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/40 p-4">
            <h3 className="font-semibold text-[#101410]">Resolution Criteria</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5E5E61]">
              {market.resolutionCriteria || "Not provided by upstream source."}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/40 p-4 space-y-1.5 text-xs text-[#5E5E61]">
            <h3 className="font-semibold text-sm text-[#101410]">Contract Metadata</h3>
            <p suppressHydrationWarning>
              Expiration:{" "}
              {market.expirationDate
                ? `${market.expirationDate.replace("T", " ").slice(0, 16)} UTC`
                : "Unspecified"}
            </p>
            <p suppressHydrationWarning>
              Last synced:{" "}
              {market.fetchedAt
                ? `${market.fetchedAt.replace("T", " ").slice(0, 16)} UTC`
                : "N/A"}
            </p>
            {market.sourceUrl && (
              <a
                href={market.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-[#08482D] hover:underline"
              >
                View on {market.platform} →
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
