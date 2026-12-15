"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  ExternalLink,
  Link2,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type {
  LiveMarket,
  MarketAnalysisReport,
  VisionExtractionResult,
} from "@/types/domain";

type InputMode = "screenshot" | "url" | "search" | "provider";

const ALLOWED_EXTENSIONS = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function AnalyzerWorkspace({
  syncedMarkets,
  initialMarket,
  aiConfigured,
}: {
  syncedMarkets: LiveMarket[];
  initialMarket: LiveMarket | null;
  aiConfigured: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>(
    initialMarket ? "provider" : "screenshot"
  );

  // Screenshot upload state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [screenshotPath, setScreenshotPath] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [extraction, setExtraction] = useState<VisionExtractionResult | null>(null);

  // Market fields
  const [selectedMarketId, setSelectedMarketId] = useState<string>(
    initialMarket?.id || ""
  );
  const [marketUrl, setMarketUrl] = useState("");
  const [marketTitle, setMarketTitle] = useState(initialMarket?.title || "");
  const [marketQuestion, setMarketQuestion] = useState(initialMarket?.question || "");
  const [platform, setPlatform] = useState<string>(
    initialMarket?.platform || "polymarket"
  );
  const [category, setCategory] = useState(initialMarket?.category || "Economics");
  const [yesPrice, setYesPrice] = useState<string>(
    initialMarket?.yesPrice !== null && initialMarket?.yesPrice !== undefined
      ? String(initialMarket.yesPrice)
      : ""
  );
  const [noPrice, setNoPrice] = useState<string>(
    initialMarket?.noPrice !== null && initialMarket?.noPrice !== undefined
      ? String(initialMarket.noPrice)
      : ""
  );
  const [expirationDate, setExpirationDate] = useState(
    initialMarket?.expirationDate || ""
  );
  const [resolutionCriteria, setResolutionCriteria] = useState(
    initialMarket?.resolutionCriteria || ""
  );
  const [clarificationNotes, setClarificationNotes] = useState("");

  // Execution state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(
    aiConfigured
      ? null
      : "Gemini / AI Gateway credentials are not configured on the server yet. Screenshot upload and validation work, while live AI extraction and report generation require GEMINI_API_KEY or AI_GATEWAY_API_KEY."
  );
  const [report, setReport] = useState<MarketAnalysisReport | null>(null);

  function selectSyncedMarket(id: string) {
    setSelectedMarketId(id);
    const found = syncedMarkets.find((m) => m.id === id);
    if (!found) return;
    setMarketTitle(found.title);
    setMarketQuestion(found.question);
    setPlatform(found.platform);
    setCategory(found.category);
    setYesPrice(found.yesPrice !== null ? String(found.yesPrice) : "");
    setNoPrice(found.noPrice !== null ? String(found.noPrice) : "");
    setExpirationDate(found.expirationDate || "");
    setResolutionCriteria(found.resolutionCriteria || "");
  }

  function handleUrlParse(raw: string) {
    setMarketUrl(raw);
    try {
      const u = new URL(raw);
      const slug = u.pathname.split("/").filter(Boolean).pop() || "";
      if (u.hostname.includes("polymarket")) setPlatform("polymarket");
      else if (u.hostname.includes("kalshi")) setPlatform("kalshi");
      if (slug && !marketTitle) {
        const readable = slug.replace(/[-_]+/g, " ");
        setMarketTitle(readable);
        setMarketQuestion(readable);
      }
    } catch {
      // Partial URL while typing
    }
  }

  async function processScreenshotFile(file: File) {
    setError(null);
    if (!ALLOWED_EXTENSIONS.includes(file.type)) {
      setError("Unsupported file format. Please upload PNG, JPG, JPEG, or WEBP.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("File exceeds 5 MB maximum size limit.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setUploading(true);
    setUploadProgress(25);

    try {
      const formData = new FormData();
      formData.append("file", file);
      setUploadProgress(60);

      const res = await fetch("/api/analyze/upload", {
        method: "POST",
        body: formData,
      });
      setUploadProgress(100);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to upload screenshot.");
        return;
      }

      setScreenshotPath(data.screenshotPath);

      if (!data.aiConfigured) {
        setAiNotice(data.message);
        setExtraction(null);
        return;
      }

      if (data.extraction) {
        const ext = data.extraction as VisionExtractionResult;
        setExtraction(ext);
        if (ext.marketTitle) setMarketTitle(ext.marketTitle);
        if (ext.marketQuestion) setMarketQuestion(ext.marketQuestion);
        if (ext.platform) setPlatform(ext.platform.toLowerCase());
        if (ext.category) setCategory(ext.category);
        if (ext.yesPrice !== null) setYesPrice(String(ext.yesPrice));
        if (ext.noPrice !== null) setNoPrice(String(ext.noPrice));
        if (ext.expirationDate) setExpirationDate(ext.expirationDate);
      }
    } catch {
      setError("Upload failed due to a network error.");
    } finally {
      setUploading(false);
    }
  }

  function removeScreenshot() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setScreenshotPath(null);
    setExtraction(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleRunAnalysis(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRunning(true);

    try {
      const parsedYes = yesPrice.trim() !== "" ? Number(yesPrice) : null;
      const parsedNo = noPrice.trim() !== "" ? Number(noPrice) : null;

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputMode,
          marketId: selectedMarketId || null,
          marketUrl: marketUrl.trim() || null,
          marketTitle,
          marketQuestion: marketQuestion || marketTitle,
          platform,
          category,
          yesPrice: parsedYes !== null && !Number.isNaN(parsedYes) ? parsedYes : null,
          noPrice: parsedNo !== null && !Number.isNaN(parsedNo) ? parsedNo : null,
          expirationDate: expirationDate || null,
          resolutionCriteria,
          screenshotPath,
          clarificationNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === "AI_PROVIDER_UNCONFIGURED") {
          setAiNotice(data.error);
          setError(data.error);
        } else {
          setError(data.error || "Analysis failed.");
        }
        return;
      }

      setReport(data.report);
    } catch {
      setError("Network error while running analysis.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {aiNotice && (
        <div className="rounded-2xl border border-[#D59B39]/40 bg-[#D59B39]/10 px-5 py-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#D59B39] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-[#172019]">
            <p className="font-semibold">AI Provider Status</p>
            <p className="mt-0.5 text-[#5E5E61]">{aiNotice}</p>
          </div>
        </div>
      )}

      {/* Input Mode Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            { id: "screenshot", label: "Upload Screenshot", icon: Camera },
            { id: "url", label: "Paste Market URL", icon: Link2 },
            { id: "search", label: "Search / Custom", icon: Search },
            { id: "provider", label: "Connected Markets", icon: Bot },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = inputMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInputMode(tab.id)}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition-colors ${
                active
                  ? "border-[#08482D] bg-[#08482D] text-white"
                  : "border-[#DCE5D5] bg-white text-[#101410] hover:bg-[#EDF3E5]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleRunAnalysis}
        className="rounded-[26px] border border-[#DCE5D5] bg-white p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="rounded-xl border border-[#C75C55]/30 bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
            {error}
          </div>
        )}

        {/* Screenshot Upload Zone */}
        {inputMode === "screenshot" && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) processScreenshotFile(dropped);
              }}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                dragActive
                  ? "border-[#08482D] bg-[#DAE7C7]/40"
                  : "border-[#DCE5D5] bg-[#F5F8EF]/70"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processScreenshotFile(file);
                }}
              />

              {!previewUrl ? (
                <div className="space-y-3">
                  <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DAE7C7] text-[#08482D]">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-display text-base font-bold text-[#101410]">
                      Drag & drop a Polymarket or Kalshi screenshot
                    </p>
                    <p className="mt-1 text-xs text-[#5E5E61]">
                      Supports PNG, JPG, JPEG, WEBP up to 5 MB.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full bg-[#08482D] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Choose Screenshot
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative mx-auto max-w-md overflow-hidden rounded-xl border border-[#DCE5D5] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Uploaded market screenshot preview"
                      className="max-h-64 w-full object-contain"
                    />
                  </div>
                  {uploading && (
                    <div className="mx-auto max-w-xs">
                      <div className="h-2 rounded-full bg-[#EDF3E5] overflow-hidden">
                        <div
                          className="h-full bg-[#08482D] transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-[#5E5E61]">
                        Validating & extracting via Gemini Vision ({uploadProgress}%)...
                      </p>
                    </div>
                  )}
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={removeScreenshot}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C75C55]/40 px-4 py-1.5 text-xs font-semibold text-[#C75C55]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Image
                    </button>
                  </div>
                </div>
              )}
            </div>

            {extraction?.needsClarification && (
              <div className="rounded-xl border border-[#D59B39]/40 bg-[#D59B39]/10 p-4 text-xs text-[#172019]">
                <p className="font-semibold">
                  Clarification requested — Gemini Vision marked unclear fields as null:
                </p>
                <p className="mt-1 text-[#5E5E61]">
                  Missing/unclear: {extraction.unclearFields.join(", ")}. Please confirm or
                  fill in the fields below before running the full pipeline.
                </p>
              </div>
            )}
          </div>
        )}

        {/* URL Mode */}
        {inputMode === "url" && (
          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Polymarket or Kalshi Market URL
            </label>
            <input
              type="url"
              value={marketUrl}
              onChange={(e) => handleUrlParse(e.target.value)}
              placeholder="https://polymarket.com/event/..."
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
        )}

        {/* Provider Select Mode */}
        {inputMode === "provider" && (
          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Select a Synced Market
            </label>
            {syncedMarkets.length === 0 ? (
              <div className="rounded-xl bg-[#F5F8EF] border border-[#DCE5D5] p-4 text-xs text-[#5E5E61]">
                No synced markets in database yet.{" "}
                <Link href="/markets" className="font-semibold text-[#08482D] underline">
                  Sync Polymarket &amp; Kalshi in Market Explorer
                </Link>{" "}
                or enter market details below.
              </div>
            ) : (
              <select
                value={selectedMarketId}
                onChange={(e) => selectSyncedMarket(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
              >
                <option value="">-- Choose synced contract --</option>
                {syncedMarkets.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{m.platform}] {m.title}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Editable Market Details */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Market Title
            </label>
            <input
              type="text"
              required
              value={marketTitle}
              onChange={(e) => setMarketTitle(e.target.value)}
              placeholder="e.g., Will the Federal Reserve cut rates at the next meeting?"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Exact Market Question / Resolution Prompt
            </label>
            <input
              type="text"
              required
              value={marketQuestion}
              onChange={(e) => setMarketQuestion(e.target.value)}
              placeholder="Exact wording of the YES/NO outcome..."
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Platform
            </label>
            <input
              type="text"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            >
              {[
                "Politics",
                "Economics",
                "Technology",
                "Sports",
                "Finance",
                "Science",
                "Other",
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              YES Price (0.00 - 1.00, leave blank if unknown)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={yesPrice}
              onChange={(e) => setYesPrice(e.target.value)}
              placeholder="0.62"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              NO Price (0.00 - 1.00, leave blank if unknown)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={noPrice}
              onChange={(e) => setNoPrice(e.target.value)}
              placeholder="0.38"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Resolution Criteria / Clarification Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={clarificationNotes || resolutionCriteria}
              onChange={(e) => {
                setClarificationNotes(e.target.value);
                setResolutionCriteria(e.target.value);
              }}
              placeholder="Any specific resolution source, deadline, or context..."
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#C75C55]/30 bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={running || !marketTitle.trim()}
            className="w-full sm:w-auto rounded-full bg-[#08482D] px-8 py-3.5 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60 transition-colors"
          >
            {running ? "Running 7-Stage AI Research Pipeline..." : "Generate Explainable Assessment"}
          </button>
          {!marketTitle.trim() && (
            <span className="text-xs text-[#5E5E61]">
              Enter a Market Title (or extract one via Gemini Vision) to enable analysis.
            </span>
          )}
        </div>
      </form>

      {/* Rendered 7-Stage Report */}
      {report && (
        <section className="rounded-[26px] border border-[#DCE5D5] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
                7-Stage Assessment • {report.modelUsed}
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#101410]">
                {report.marketTitle}
              </h2>
            </div>

            <span
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                report.recommendation === "YES"
                  ? "bg-[#2D8A57]/15 text-[#2D8A57]"
                  : report.recommendation === "NO"
                    ? "bg-[#C75C55]/15 text-[#C75C55]"
                    : "bg-[#D59B39]/15 text-[#D59B39]"
              }`}
            >
              Recommendation: {report.recommendation}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
              <p className="text-xs text-[#5E5E61]">Market-Implied Prob</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
                {report.marketImpliedProbability !== null
                  ? `${report.marketImpliedProbability}%`
                  : "N/A"}
              </p>
            </div>
            <div className="rounded-2xl bg-[#EDF3E5] p-4 border border-[#DCE5D5]">
              <p className="text-xs text-[#08482D]">AI-Estimated Prob</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#08482D]">
                {report.aiEstimatedProbability !== null
                  ? `${report.aiEstimatedProbability}%`
                  : "Insufficient Data"}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
              <p className="text-xs text-[#5E5E61]">Analytical Confidence</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#101410]">
                {report.confidenceScore}/100
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
              <p className="text-xs text-[#5E5E61]">Timestamp</p>
              <p className="mt-1 text-xs font-semibold text-[#101410]">
                {new Date(report.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          <p className="text-xs italic text-[#5E5E61]">
            Note: Confidence measures analytical evidence quality, not guaranteed outcome
            probability. MarketPilot AI does not offer financial advice.
          </p>

          <div className="rounded-2xl bg-[#F5F8EF] p-5 border border-[#DCE5D5]">
            <h3 className="font-display text-base font-bold text-[#101410]">
              Executive Summary
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#172019]">
              {report.executiveSummary}
            </p>
          </div>

          {/* Evidence & Risks */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#DCE5D5] p-5 space-y-2.5">
              <h3 className="font-display text-base font-bold text-[#2D8A57]">
                Evidence Breakdown
              </h3>
              {report.evidence.map((ev, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-[#F5F8EF] p-3 text-xs space-y-1 border border-[#DCE5D5]"
                >
                  <span className="font-semibold uppercase text-[10px] text-[#08482D]">
                    {ev.stance} • weight {ev.weight}
                  </span>
                  <p className="text-[#101410]">{ev.claim}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#DCE5D5] p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#C75C55]">
                  Risk Factors
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-[#5E5E61]">
                  {report.riskFactors.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-[#D59B39]">
                  Missing Information
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-[#5E5E61]">
                  {report.missingInformation.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Sources */}
          <div className="rounded-2xl border border-[#DCE5D5] p-5 space-y-2">
            <h3 className="font-display text-base font-bold text-[#101410]">
              Retrieved Sources ({report.sources.length})
            </h3>
            {report.sources.length === 0 ? (
              <p className="text-xs text-[#5E5E61]">No external sources retrieved.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {report.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 p-3 text-xs hover:bg-[#EDF3E5] flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#101410] line-clamp-2">
                        {src.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5E5E61]">
                        {src.publisher} • {src.credibilityTier} credibility
                      </p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#08482D]" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Pipeline Audit */}
          <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {report.pipelineStages.map((st) => (
              <div
                key={st.stage}
                className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF] p-2.5 text-[11px]"
              >
                <div className="flex items-center gap-1 font-semibold text-[#08482D]">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Stage {st.stage}</span>
                </div>
                <p className="mt-1 font-medium text-[#101410]">{st.name}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
