"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Star, Trash2 } from "lucide-react";
import type { MarketAnalysisReport } from "@/types/domain";

export function HistoryClient({
  initialAnalyses,
}: {
  initialAnalyses: MarketAnalysisReport[];
}) {
  const [analyses, setAnalyses] = useState<MarketAnalysisReport[]>(initialAnalyses);
  const [search, setSearch] = useState("");
  const [recFilter, setRecFilter] = useState("all");
  const [starredOnly, setStarredOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<MarketAnalysisReport | null>(
    initialAnalyses[0] ?? null
  );

  const filtered = analyses.filter((a) => {
    if (recFilter !== "all" && a.recommendation !== recFilter) return false;
    if (starredOnly && !a.isStarred) return false;
    if (
      search &&
      !a.marketTitle.toLowerCase().includes(search.toLowerCase()) &&
      !a.marketQuestion.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  async function toggleStar(id: string) {
    const res = await fetch(`/api/analyses/${id}`, { method: "PATCH" });
    const data = await res.json();
    if (res.ok) {
      setAnalyses((prev) =>
        prev.map((a) => (a.id === id ? { ...a, isStarred: data.isStarred } : a))
      );
      if (selected?.id === id) {
        setSelected((s) => (s ? { ...s, isStarred: data.isStarred } : s));
      }
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/analyses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setAnalyses((prev) => prev.filter((a) => a.id !== id));
      setCompareIds((prev) => prev.filter((cid) => cid !== id));
      if (selected?.id === id) setSelected(null);
    }
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const compareReports = compareIds
    .map((id) => analyses.find((a) => a.id === id))
    .filter((x): x is MarketAnalysisReport => Boolean(x));

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="rounded-[22px] border border-[#DCE5D5] bg-white p-4 grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-[#5E5E61] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter saved analyses..."
            className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <select
          value={recFilter}
          onChange={(e) => setRecFilter(e.target.value)}
          className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
        >
          <option value="all">All Recommendations</option>
          <option value="YES">YES</option>
          <option value="NO">NO</option>
          <option value="PASS">PASS</option>
        </select>

        <button
          type="button"
          onClick={() => setStarredOnly((v) => !v)}
          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
            starredOnly
              ? "border-[#08482D] bg-[#DAE7C7] text-[#08482D]"
              : "border-[#DCE5D5] bg-[#F5F8EF] text-[#5E5E61]"
          }`}
        >
          {starredOnly ? "Showing Starred Only" : "Show Starred Only"}
        </button>
      </div>

      {/* Side-by-side Compare */}
      {compareReports.length === 2 && (
        <div className="rounded-[24px] border border-[#08482D]/40 bg-[#EDF3E5] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#08482D]">
              Comparison View
            </h2>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-[#5E5E61] hover:underline"
            >
              Clear comparison
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {compareReports.map((r) => (
              <div key={r.id} className="rounded-2xl bg-white p-4 border border-[#DCE5D5] text-xs space-y-2">
                <p className="font-display text-sm font-bold text-[#101410]">{r.marketTitle}</p>
                <p>
                  Rec: <strong>{r.recommendation}</strong> • Confidence:{" "}
                  <strong>{r.confidenceScore}/100</strong>
                </p>
                <p>
                  Market Implied: {r.marketImpliedProbability ?? "N/A"}% | AI Estimate:{" "}
                  {r.aiEstimatedProbability ?? "N/A"}%
                </p>
                <p className="text-[#5E5E61]">{r.executiveSummary}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[#101410]">
            No analysis reports found
          </p>
          <p className="text-xs text-[#5E5E61]">
            Run your first assessment in the AI Analyzer to build your research archive.
          </p>
          <Link
            href="/dashboard/analyzer"
            className="inline-flex rounded-full bg-[#08482D] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Open AI Analyzer
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                  selected?.id === item.id
                    ? "border-[#08482D] bg-white"
                    : "border-[#DCE5D5] bg-white/80 hover:bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      item.recommendation === "YES"
                        ? "bg-[#2D8A57]/15 text-[#2D8A57]"
                        : item.recommendation === "NO"
                          ? "bg-[#C75C55]/15 text-[#C75C55]"
                          : "bg-[#D59B39]/15 text-[#D59B39]"
                    }`}
                  >
                    {item.recommendation} ({item.confidenceScore}/100)
                  </span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.id)}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                        compareIds.includes(item.id)
                          ? "border-[#08482D] bg-[#DAE7C7] text-[#08482D]"
                          : "border-[#DCE5D5] text-[#5E5E61]"
                      }`}
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStar(item.id)}
                      aria-label="Toggle star"
                      className={`p-1 rounded-lg ${
                        item.isStarred ? "text-[#D59B39]" : "text-[#5E5E61]"
                      }`}
                    >
                      <Star className="h-4 w-4 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete report"
                      className="p-1 rounded-lg text-[#C75C55]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-display text-sm font-bold text-[#101410]">
                  {item.marketTitle}
                </p>
                <p className="mt-1 text-[11px] text-[#5E5E61]" suppressHydrationWarning>
                  {item.platform} • {item.createdAt.replace("T", " ").slice(0, 16)} UTC
                </p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selected && (
              <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-5 sticky top-6">
                <div>
                  <span className="rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
                    {selected.platform} • {selected.category}
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-bold text-[#101410]">
                    {selected.marketTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[#5E5E61]">{selected.marketQuestion}</p>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-[#F5F8EF] p-3">
                    <p className="text-[11px] text-[#5E5E61]">Market Implied</p>
                    <p className="font-display text-lg font-bold">
                      {selected.marketImpliedProbability ?? "N/A"}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#EDF3E5] p-3">
                    <p className="text-[11px] text-[#08482D]">AI Estimate</p>
                    <p className="font-display text-lg font-bold text-[#08482D]">
                      {selected.aiEstimatedProbability ?? "N/A"}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F5F8EF] p-3">
                    <p className="text-[11px] text-[#5E5E61]">Confidence</p>
                    <p className="font-display text-lg font-bold">
                      {selected.confidenceScore}/100
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F5F8EF] p-4 text-sm text-[#172019]">
                  {selected.executiveSummary}
                </div>

                <div>
                  <h3 className="font-semibold text-xs uppercase tracking-wider text-[#5E5E61] mb-2">
                    Risk Factors
                  </h3>
                  <ul className="space-y-1 text-xs text-[#5E5E61]">
                    {selected.riskFactors.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
