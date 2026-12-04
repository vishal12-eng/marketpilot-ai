"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Does MarketPilot AI guarantee prediction market profits?",
    a: "No. MarketPilot AI is an analytical research and education platform. Every report clearly separates actual market prices, market-implied probabilities, and AI-estimated probabilities, and defaults to PASS when evidence is thin or ambiguous.",
  },
  {
    q: "How does screenshot-to-AI analysis work?",
    a: "Upload a PNG, JPG, JPEG, or WEBP screenshot from Polymarket or Kalshi. Gemini Vision extracts visible market details, returns null for anything unreadable instead of guessing, pulls live market records and recent news sources, and builds a 7-stage risk assessment.",
  },
  {
    q: "Is paper trading real money?",
    a: "Never. Paper trading uses a virtual $10,000 simulated balance so you can practice probability calibration, position sizing, and risk management without risking capital or connecting wallets.",
  },
  {
    q: "How are Polymarket and Kalshi integrated?",
    a: "MarketPilot AI connects to official public market data endpoints to sync active questions, YES/NO prices, volume, and resolution criteria. Integration status badges always reflect real-time connectivity.",
  },
  {
    q: "Can I cancel or change my plan anytime?",
    a: "Yes. Subscriptions are processed securely via Stripe when configured, and you can manage or cancel your plan directly from the billing portal in Settings.",
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="rounded-2xl border border-[#DCE5D5] bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
              aria-expanded={isOpen}
            >
              <span className="font-display text-base font-bold text-[#101410]">
                {item.q}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#08482D] transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="px-6 pb-5 text-sm leading-relaxed text-[#5E5E61]">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
