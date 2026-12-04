"use client";

import { useState } from "react";
import { AlertTriangle, Bot, Send } from "lucide-react";
import type { CoachMessage, MarketAnalysisReport } from "@/types/domain";

const STARTER_TOPICS = [
  "How do I read market-implied probability from YES/NO prices?",
  "Why does liquidity matter before taking a position?",
  "What are common resolution criteria traps on prediction markets?",
  "Explain why PASS is often the highest-EV decision.",
];

export function AiCoachClient({
  initialMessages,
  analyses,
  aiConfigured,
}: {
  initialMessages: CoachMessage[];
  analyses: MarketAnalysisReport[];
  aiConfigured: boolean;
}) {
  const [messages, setMessages] = useState<CoachMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [analysisId, setAnalysisId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    aiConfigured
      ? null
      : "Gemini / AI Gateway credentials are not configured on the server. Configure GEMINI_API_KEY or AI_GATEWAY_API_KEY to chat with the live AI Coach."
  );

  async function sendQuestion(text: string) {
    if (!text.trim() || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          analysisId: analysisId || null,
          topic: analysisId ? "report-review" : "education",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to reach AI Coach.");
        return;
      }
      setMessages((prev) => [...prev, data.userMsg, data.assistantMsg]);
      setInput("");
    } catch {
      setError("Network error communicating with AI Coach.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-2xl border border-[#D59B39]/40 bg-[#D59B39]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-[#172019]">
          <AlertTriangle className="h-4 w-4 text-[#D59B39] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#08482D]">
            <Bot className="h-4 w-4" />
            <span>Educational Prediction Market Coach</span>
          </div>

          {analyses.length > 0 && (
            <select
              value={analysisId}
              onChange={(e) => setAnalysisId(e.target.value)}
              className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF] px-3 py-1.5 text-xs"
            >
              <option value="">General Concepts (No report attached)</option>
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  Discuss: {a.marketTitle.slice(0, 50)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {STARTER_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => sendQuestion(topic)}
              className="rounded-full border border-[#DCE5D5] bg-[#F5F8EF] px-3 py-1.5 text-xs text-[#101410] hover:bg-[#EDF3E5]"
            >
              {topic}
            </button>
          ))}
        </div>

        {/* Conversation Log */}
        <div className="min-h-[300px] max-h-[460px] overflow-y-auto rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/50 p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">
              Ask anything about implied probability, YES/NO contracts, liquidity,
              resolution criteria, or one of your analyzed reports.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl px-4 py-3 text-sm max-w-[85%] ${
                  m.role === "user"
                    ? "ml-auto bg-[#08482D] text-white"
                    : "mr-auto bg-white border border-[#DCE5D5] text-[#172019]"
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask MarketPilot AI Coach..."
            className="flex-1 rounded-full border border-[#DCE5D5] bg-[#F5F8EF]/50 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#08482D] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{loading ? "Thinking..." : "Ask"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
