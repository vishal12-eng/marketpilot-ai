"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, CreditCard } from "lucide-react";
import type { PlanTier } from "@/types/domain";

export function SubscriptionClient({
  currentPlan,
  subscriptionStatus,
  dailyUsed,
  dailyLimit,
  stripeConfigured,
  plans,
}: {
  currentPlan: PlanTier;
  subscriptionStatus: string;
  dailyUsed: number;
  dailyLimit: number;
  stripeConfigured: boolean;
  plans: Array<{
    id: PlanTier;
    name: string;
    priceMonthly: number;
    dailyAnalysesLimit: number;
    historyRetentionDays: number;
    coachDailyMessages: number;
  }>;
}) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(plan: "pro" | "premium") {
    setError(null);
    setLoadingPlan(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to open checkout.");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } finally {
      setLoadingPlan(null);
    }
  }

  async function openPortal() {
    setError(null);
    setLoadingPlan("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to open Stripe billing portal.");
        return;
      }
      if (data.url) window.location.href = data.url;
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div className="space-y-6">
      {!stripeConfigured && (
        <div className="rounded-2xl border border-[#D59B39]/40 bg-[#D59B39]/10 px-5 py-4 flex items-start gap-3 text-xs">
          <AlertTriangle className="h-4 w-4 text-[#D59B39] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#172019]">
              Stripe Billing Not Configured
            </p>
            <p className="mt-0.5 text-[#5E5E61]">
              Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in your server environment
              to enable live Stripe Checkout upgrades. MarketPilot AI never simulates or
              fakes payment confirmations.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-[#C75C55]/10 px-4 py-3 text-xs text-[#C75C55]">
          {error}
        </div>
      )}

      <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5E5E61]">Current Subscription</p>
          <p className="mt-1 font-display text-2xl font-bold capitalize text-[#101410]">
            {currentPlan} Plan{" "}
            <span className="text-xs font-semibold text-[#2D8A57]">
              ({subscriptionStatus})
            </span>
          </p>
          <p className="mt-1 text-xs text-[#5E5E61]">
            Daily AI usage: {dailyUsed} / {dailyLimit} analyses
          </p>
        </div>

        <button
          type="button"
          onClick={openPortal}
          disabled={!stripeConfigured || loadingPlan === "portal"}
          className="inline-flex items-center gap-2 rounded-full border border-[#DCE5D5] bg-[#F5F8EF] px-5 py-2.5 text-xs font-semibold text-[#101410] disabled:opacity-50"
        >
          <CreditCard className="h-4 w-4" />
          Manage in Stripe Portal
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = p.id === currentPlan;
          return (
            <div
              key={p.id}
              className={`rounded-[24px] border p-6 flex flex-col justify-between ${
                p.id === "pro"
                  ? "border-[#08482D] bg-[#08482D] text-[#F5F8EF]"
                  : "border-[#DCE5D5] bg-white text-[#101410]"
              }`}
            >
              <div>
                <h2 className="font-display text-xl font-bold">{p.name}</h2>
                <p className="mt-3 font-display text-3xl font-bold">
                  ${p.priceMonthly}
                  <span className="text-xs font-normal opacity-80"> / month</span>
                </p>
                <ul className="mt-5 space-y-2 text-xs">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.dailyAnalysesLimit} AI analyses / day</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.historyRetentionDays} days history retention</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.coachDailyMessages} AI Coach messages / day</span>
                  </li>
                </ul>
              </div>

              {isCurrent ? (
                <span className="mt-6 inline-flex justify-center rounded-full bg-[#DAE7C7] px-4 py-2.5 text-xs font-semibold text-[#08482D]">
                  Active Plan
                </span>
              ) : p.id === "free" ? (
                <span className="mt-6 inline-flex justify-center rounded-full border border-[#DCE5D5] px-4 py-2.5 text-xs font-semibold text-[#5E5E61]">
                  Base Tier
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!stripeConfigured || loadingPlan === p.id}
                  onClick={() => startCheckout(p.id as "pro" | "premium")}
                  className={`mt-6 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    p.id === "pro"
                      ? "bg-[#DAE7C7] text-[#08482D]"
                      : "bg-[#08482D] text-white"
                  }`}
                >
                  {loadingPlan === p.id ? "Redirecting to Stripe..." : `Upgrade to ${p.name}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
