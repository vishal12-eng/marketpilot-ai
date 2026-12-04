"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type {
  LiveMarket,
  PaperPortfolioSummary,
  PaperPosition,
  PaperTransaction,
} from "@/types/domain";

export function PaperTradingClient({
  initialPortfolio,
  initialPositions,
  initialTransactions,
  syncedMarkets,
}: {
  initialPortfolio: PaperPortfolioSummary;
  initialPositions: PaperPosition[];
  initialTransactions: PaperTransaction[];
  syncedMarkets: LiveMarket[];
}) {
  const [portfolio, setPortfolio] = useState(initialPortfolio);
  const [positions, setPositions] = useState(initialPositions);
  const [transactions, setTransactions] = useState(initialTransactions);

  const [marketTitle, setMarketTitle] = useState(
    syncedMarkets[0]?.title || ""
  );
  const [platform, setPlatform] = useState(
    syncedMarkets[0]?.platform || "polymarket"
  );
  const [side, setSide] = useState<"YES" | "NO">("YES");
  const [entryPrice, setEntryPrice] = useState("0.55");
  const [amountUsd, setAmountUsd] = useState("250");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleTrade(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/paper-trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketTitle,
          platform,
          side,
          entryPrice: Number(entryPrice),
          amountUsd: Number(amountUsd),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Simulated trade failed.");
        return;
      }
      setPortfolio(data.portfolio);
      setPositions(data.positions);
      setTransactions(data.transactions);
    } finally {
      setBusy(false);
    }
  }

  async function handleClose(positionId: string, defaultPrice: number) {
    setBusy(true);
    try {
      const res = await fetch("/api/paper-trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "close",
          positionId,
          exitPrice: defaultPrice,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPortfolio(data.portfolio);
        setPositions(data.positions);
        setTransactions(data.transactions);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setBusy(true);
    try {
      const res = await fetch("/api/paper-trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const data = await res.json();
      if (res.ok) {
        setPortfolio(data.portfolio);
        setPositions(data.positions);
        setTransactions(data.transactions);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#08482D]/30 bg-[#DAE7C7]/60 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[#08482D]">
          SIMULATED PAPER PORTFOLIO ONLY — All balances, positions, and P&amp;L are
          virtual ($10,000 practice funds). No real-money trades are ever executed.
        </p>
        <button
          type="button"
          onClick={handleReset}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#08482D] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#08482D]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Virtual Balance
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Simulated Cash Balance</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
            ${portfolio.cashBalance.toFixed(2)}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Hypothetical Total Equity</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#08482D]">
            ${portfolio.totalEquity.toFixed(2)}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Simulated Unrealized P&amp;L</p>
          <p
            className={`mt-1 font-display text-2xl font-bold ${
              portfolio.unrealizedPnl >= 0 ? "text-[#2D8A57]" : "text-[#C75C55]"
            }`}
          >
            {portfolio.unrealizedPnl >= 0 ? "+" : ""}${portfolio.unrealizedPnl.toFixed(2)}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Simulated Realized P&amp;L</p>
          <p
            className={`mt-1 font-display text-2xl font-bold ${
              portfolio.realizedPnl >= 0 ? "text-[#2D8A57]" : "text-[#C75C55]"
            }`}
          >
            {portfolio.realizedPnl >= 0 ? "+" : ""}${portfolio.realizedPnl.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Open Simulated Position Form */}
      <form
        onSubmit={handleTrade}
        className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-xl font-bold text-[#101410]">
          Open Simulated Position
        </h2>

        {error && (
          <div className="rounded-xl bg-[#C75C55]/10 px-4 py-2.5 text-xs text-[#C75C55]">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold mb-1">Market Title</label>
            <input
              type="text"
              required
              value={marketTitle}
              onChange={(e) => setMarketTitle(e.target.value)}
              placeholder="Contract question..."
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Side</label>
            <select
              value={side}
              onChange={(e) => setSide(e.target.value as "YES" | "NO")}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            >
              <option value="YES">YES (Simulated)</option>
              <option value="NO">NO (Simulated)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Entry Price (0.02-0.98)</label>
            <input
              type="number"
              step="0.01"
              min="0.02"
              max="0.98"
              required
              value={entryPrice}
              onChange={(e) => setEntryPrice(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Virtual Amount ($)</label>
            <input
              type="number"
              step="1"
              min="1"
              required
              value={amountUsd}
              onChange={(e) => setAmountUsd(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {syncedMarkets.length > 0 && (
            <select
              onChange={(e) => {
                const m = syncedMarkets.find((x) => x.id === e.target.value);
                if (m) {
                  setMarketTitle(m.title);
                  setPlatform(m.platform);
                  if (m.yesPrice) setEntryPrice(String(Math.min(0.98, Math.max(0.02, m.yesPrice))));
                }
              }}
              className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF] px-3 py-2 text-xs text-[#5E5E61]"
            >
              <option value="">Prefill from synced live market...</option>
              {syncedMarkets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-[#08482D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60"
          >
            Place Simulated Trade
          </button>
        </div>
      </form>

      {/* Positions & Transactions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#101410]">
            Virtual Positions ({positions.length})
          </h2>
          {positions.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">No simulated positions yet.</p>
          ) : (
            <div className="space-y-3">
              {positions.map((pos) => (
                <div
                  key={pos.id}
                  className="rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/60 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#101410] truncate">
                      {pos.marketTitle}
                    </p>
                    <p className="mt-1 text-[11px] text-[#5E5E61]">
                      {pos.side} • {pos.shares.toFixed(2)} shares @ {(pos.entryPrice * 100).toFixed(0)}¢ • Cost ${pos.costBasis.toFixed(2)}
                    </p>
                  </div>

                  {pos.status === "open" ? (
                    <button
                      type="button"
                      onClick={() => handleClose(pos.id, pos.currentPrice)}
                      disabled={busy}
                      className="shrink-0 rounded-full border border-[#08482D] px-3 py-1 text-xs font-semibold text-[#08482D] hover:bg-[#DAE7C7]"
                    >
                      Close
                    </button>
                  ) : (
                    <span className="shrink-0 text-xs font-semibold text-[#5E5E61]">
                      Closed ({pos.realizedPnl >= 0 ? "+" : ""}${pos.realizedPnl.toFixed(2)})
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#101410]">
            Transaction Log (Simulated)
          </h2>
          {transactions.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">No transactions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between border-b border-[#DCE5D5]/70 pb-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#08482D] mr-1.5">{tx.action}</span>
                    <span className="text-[#101410] truncate">{tx.marketTitle}</span>
                  </div>
                  <span className="shrink-0 font-medium text-[#5E5E61]">
                    ${tx.amountUsd.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
