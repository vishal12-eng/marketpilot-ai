import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Compass,
  Newspaper,
  Scale,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { MarketPilotLogo } from "@/components/brand/logo";
import { CurvedMarketCarousel } from "@/components/landing/curved-market-carousel";
import { FaqSection } from "@/components/landing/faq-section";
import { HandwrittenAnnotations } from "@/components/landing/handwritten-annotations";
import { LandingNav } from "@/components/landing/landing-nav";
import { getCurrentUser } from "@/lib/auth/session";
import { DEMO_CAROUSEL_CARDS } from "@/lib/demo-data";
import { getPlanLimits } from "@/lib/env";
import { getLocalDb, queryAll } from "@/lib/db/local-db";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function getIntegrationStatuses(): Promise<Record<string, string>> {
  const map: Record<string, string> = {
    polymarket: "disconnected",
    kalshi: "disconnected",
  };
  try {
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      const { data } = await admin.from("integrations").select("provider, status");
      for (const row of data ?? []) {
        map[row.provider] = row.status;
      }
      return map;
    }
    const db = await getLocalDb();
    const rows = queryAll<{ provider: string; status: string }>(
      db,
      "SELECT provider, status FROM integrations"
    );
    for (const r of rows) {
      map[r.provider] = r.status;
    }
  } catch {
    // Default disconnected
  }
  return map;
}

export default async function HomePage() {
  const [user, integrationStatuses] = await Promise.all([
    getCurrentUser(),
    getIntegrationStatuses(),
  ]);

  const freePlan = getPlanLimits("free");
  const proPlan = getPlanLimits("pro");
  const premiumPlan = getPlanLimits("premium");

  return (
    <div className="min-h-screen bg-[#F5F8EF] text-[#101410] overflow-x-hidden">
      <LandingNav user={user} />

      {/* A. HERO SECTION + CURVED CAROUSEL + ANNOTATIONS */}
      <section className="relative pt-10 pb-14 md:pt-14 md:pb-20 overflow-hidden">
        <HandwrittenAnnotations />

        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
          <div className="anim-badge-pop inline-flex items-center gap-2 rounded-full bg-[#DAE7C7] px-4 py-1.5 text-xs font-semibold tracking-wide text-[#08482D]">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Market Intelligence
          </div>

          <h1 className="anim-headline-rise mt-6 font-display text-[42px] leading-[1.03] sm:text-[56px] lg:text-[74px] font-bold tracking-[-0.035em] text-[#101410]">
            Understand Markets.
            <br />
            Discover the Signals.
          </h1>

          <p className="anim-subline-fade mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-[#5E5E61]">
            Analyze prediction markets with AI-powered intelligence, real market data and
            evidence-based probability insights.
          </p>
        </div>

        {/* Curved Market Carousel */}
        <div className="anim-carousel-rise relative z-10 mt-6 md:mt-8">
          <CurvedMarketCarousel cards={DEMO_CAROUSEL_CARDS} />
        </div>

        {/* Primary & Secondary CTAs */}
        <div className="anim-cta-scale relative z-10 mt-7 flex flex-col items-center justify-center gap-3 px-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={user ? "/dashboard/analyzer" : "/signup"}
              className="inline-flex items-center gap-2 rounded-full bg-[#08482D] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#063822] transition-colors"
            >
              Analyze a Market
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/markets"
              className="inline-flex items-center gap-2 rounded-full border border-[#DCE5D5] bg-white px-7 py-3.5 text-sm font-semibold text-[#101410] hover:bg-[#EDF3E5] transition-colors"
            >
              Explore Markets
            </Link>
          </div>
          <p className="text-xs font-medium text-[#5E5E61]">
            Built for smarter market research.
          </p>
        </div>
      </section>

      {/* B. MARKET INTELLIGENCE PREVIEW */}
      <section className="border-t border-[#DCE5D5] bg-[#EDF3E5]/65 py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
                Intelligence Preview (Example Layout)
              </span>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
                Separate price from probability—and signal from noise.
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#5E5E61]">
              Every MarketPilot report distinguishes market-implied odds from AI-estimated
              probabilities and defaults to PASS when evidence is weak.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-[24px] border border-[#DCE5D5] bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#EDF3E5] px-3 py-1 text-xs font-medium text-[#08482D]">
                  Sample Report Preview • Economics
                </span>
                <span className="rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
                  Recommendation: PASS (Confidence 52/100)
                </span>
              </div>

              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#101410]">
                  Fed cuts policy rate by ≥25 bps at next FOMC meeting?
                </h3>
                <p className="mt-2 text-sm text-[#5E5E61]">
                  Illustration of how MarketPilot pairs live pricing, recent macro sources,
                  counterarguments, and data-gap warnings in a single structured memo.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#F5F8EF] p-3.5 border border-[#DCE5D5]">
                  <p className="text-[11px] text-[#5E5E61]">YES Price</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#101410]">62¢</p>
                </div>
                <div className="rounded-2xl bg-[#F5F8EF] p-3.5 border border-[#DCE5D5]">
                  <p className="text-[11px] text-[#5E5E61]">Market Implied</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#101410]">62.0%</p>
                </div>
                <div className="rounded-2xl bg-[#EDF3E5] p-3.5 border border-[#DCE5D5]">
                  <p className="text-[11px] text-[#08482D]">AI Estimate</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#08482D]">57.0%</p>
                </div>
                <div className="rounded-2xl bg-[#F5F8EF] p-3.5 border border-[#DCE5D5]">
                  <p className="text-[11px] text-[#5E5E61]">Confidence</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#D59B39]">52/100</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
                  <p className="font-semibold text-[#2D8A57]">Supporting Evidence</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#5E5E61]">
                    <li>• Cooling labor payroll revisions cited across primary releases</li>
                    <li>• Forward OIS curve pricing modest easing bias</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-[#F5F8EF] p-4 border border-[#DCE5D5]">
                  <p className="font-semibold text-[#C75C55]">Risks & Missing Data</p>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#5E5E61]">
                    <li>• Upcoming CPI print releases before FOMC decision window</li>
                    <li>• Conflicting commentary from voting committee members</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-[24px] border border-[#DCE5D5] bg-[#08482D] p-6 sm:p-8 text-[#F5F8EF]">
              <div className="space-y-4">
                <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-[#DAE7C7]">
                  Strict Epistemic Guardrails
                </span>
                <h3 className="font-display text-2xl font-bold leading-tight">
                  Built to resist false certainty.
                </h3>
                <p className="text-sm text-[#DAE7C7]/90 leading-relaxed">
                  Unlike hype dashboards that force a bullish call, MarketPilot AI enforces
                  explicit uncertainty tracking:
                </p>
                <ul className="space-y-2.5 text-sm">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#DAE7C7] shrink-0" />
                    <span>Returns null instead of fabricating unreadable screenshot values</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#DAE7C7] shrink-0" />
                    <span>Recommends PASS when sources or liquidity are thin</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#DAE7C7] shrink-0" />
                    <span>Attributes every claim to verifiable news & market sources</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/dashboard/analyzer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#DAE7C7] px-5 py-3 text-sm font-semibold text-[#08482D] hover:bg-white transition-colors"
              >
                Launch AI Analyzer
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* C. HOW IT WORKS */}
      <section id="how-it-works" className="py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
              Workflow
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
              From raw screenshot to explainable research in four steps.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Choose a market or upload a screenshot",
                desc: "Drop a Polymarket or Kalshi screenshot, paste a market link, or pick from synced markets.",
              },
              {
                step: "02",
                title: "AI extracts relevant information",
                desc: "Gemini Vision reads visible title, YES/NO prices, platform, and expiration—never inventing missing fields.",
              },
              {
                step: "03",
                title: "AI researches available evidence",
                desc: "Pulls live provider data and recent news sources, weighing credibility and recency.",
              },
              {
                step: "04",
                title: "Receive an explainable market assessment",
                desc: "Review YES/NO/PASS guidance, confidence score, counterarguments, and resolution risks.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-[22px] border border-[#DCE5D5] bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="font-hand text-3xl font-semibold text-[#08482D]">
                    {item.step}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold text-[#101410]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5E5E61]">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* D. AI CAPABILITIES */}
      <section id="capabilities" className="border-t border-[#DCE5D5] bg-[#EDF3E5]/55 py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
              AI Capabilities
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
              Precision tools designed for prediction market analysts.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Camera,
                title: "Screenshot analysis",
                desc: "Drag-and-drop PNG, JPG, or WEBP market captures with Gemini Vision structured extraction.",
              },
              {
                icon: Compass,
                title: "Market intelligence",
                desc: "Unified view of active contracts, resolution rules, expiration dates, and liquidity context.",
              },
              {
                icon: Scale,
                title: "Probability comparison",
                desc: "Side-by-side comparison between market-implied probability and evidence-based AI estimates.",
              },
              {
                icon: Newspaper,
                title: "News research",
                desc: "Real-time news retrieval classifying publisher credibility and publication freshness.",
              },
              {
                icon: ShieldAlert,
                title: "Risk identification",
                desc: "Surfaces resolution ambiguity, conflicting evidence, thin liquidity, and data gaps.",
              },
              {
                icon: BarChart3,
                title: "Evidence summarization",
                desc: "Balances supporting claims against counterarguments with full source attribution.",
              },
            ].map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-[22px] border border-[#DCE5D5] bg-white p-6"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF3E5] text-[#08482D]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-[#101410]">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5E5E61]">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* E. PLATFORM COMPATIBILITY */}
      <section id="about" className="py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {[
              {
                name: "Polymarket",
                key: "polymarket",
                desc: "Syncs active event questions, YES/NO outcome pricing, volume, and resolution criteria via official public Gamma endpoints.",
              },
              {
                name: "Kalshi",
                key: "kalshi",
                desc: "Retrieves open event contracts, yes-bid implied probabilities, close times, and contract rules via Kalshi Trade API v2.",
              },
            ].map((p) => {
              const isConnected = integrationStatuses[p.key] === "connected";
              return (
                <div
                  key={p.name}
                  className="rounded-[24px] border border-[#DCE5D5] bg-white p-7 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-2xl font-bold text-[#101410]">
                        {p.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          isConnected
                            ? "bg-[#DAE7C7] text-[#08482D]"
                            : "bg-[#F5F8EF] text-[#5E5E61] border border-[#DCE5D5]"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isConnected ? "bg-[#2D8A57]" : "bg-[#5E5E61]"
                          }`}
                        />
                        {isConnected ? "Connected" : "Sync in Market Explorer"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#5E5E61]">
                      {p.desc}
                    </p>
                  </div>
                  <Link
                    href={`/markets?platform=${p.key}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#08482D] hover:underline"
                  >
                    Browse {p.name} markets
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* F. PAPER TRADING PREVIEW */}
      <section className="border-t border-[#DCE5D5] bg-[#EDF3E5]/65 py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-2 items-center">
          <div>
            <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
              Simulated Practice Mode
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
              Practice conviction sizing with $10,000 virtual capital.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#5E5E61]">
              Test your probability thesis before risking a cent. Track virtual entry prices,
              unrealized P&L, realized outcomes, and full transaction logs—clearly labeled as
              simulation only, with zero wallet or real-money execution.
            </p>
            <div className="mt-6">
              <Link
                href={user ? "/dashboard/paper-trading" : "/signup"}
                className="inline-flex items-center gap-2 rounded-full bg-[#08482D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#063822] transition-colors"
              >
                Try Paper Portfolio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5E5E61]">
                Simulated Portfolio Preview
              </span>
              <span className="rounded-full bg-[#EDF3E5] px-2.5 py-0.5 text-[11px] font-semibold text-[#08482D]">
                Virtual Only
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#F5F8EF] p-3 border border-[#DCE5D5]">
                <p className="text-[11px] text-[#5E5E61]">Virtual Balance</p>
                <p className="mt-1 font-display text-lg font-bold text-[#101410]">$10,000.00</p>
              </div>
              <div className="rounded-xl bg-[#F5F8EF] p-3 border border-[#DCE5D5]">
                <p className="text-[11px] text-[#5E5E61]">Hypothetical P&L</p>
                <p className="mt-1 font-display text-lg font-bold text-[#2D8A57]">+$240.00</p>
              </div>
              <div className="rounded-xl bg-[#F5F8EF] p-3 border border-[#DCE5D5]">
                <p className="text-[11px] text-[#5E5E61]">Mode</p>
                <p className="mt-1 font-display text-lg font-bold text-[#08482D]">Simulated</p>
              </div>
            </div>
            <p className="text-xs text-[#5E5E61]">
              Illustrative preview. Your live dashboard displays only your real database
              positions and virtual balance.
            </p>
          </div>
        </div>
      </section>

      {/* G. PRICING */}
      <section id="pricing" className="py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
              Pricing
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
              Transparent plans for independent market researchers.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                tier: freePlan.name,
                price: "$0",
                period: "forever",
                features: [
                  `${freePlan.dailyAnalysesLimit} AI market analyses / day`,
                  "Screenshot Vision extraction",
                  `${freePlan.historyRetentionDays}-day analysis history`,
                  "Simulated Paper Trading",
                ],
                featured: false,
                cta: "Start Free",
              },
              {
                tier: proPlan.name,
                price: `$${proPlan.priceMonthly}`,
                period: "/ month",
                features: [
                  `${proPlan.dailyAnalysesLimit} AI market analyses / day`,
                  "Expanded news & risk research",
                  `${proPlan.historyRetentionDays}-day full report archive`,
                  `${proPlan.coachDailyMessages} AI Coach messages / day`,
                ],
                featured: true,
                cta: "Choose Pro",
              },
              {
                tier: premiumPlan.name,
                price: `$${premiumPlan.priceMonthly}`,
                period: "/ month",
                features: [
                  `${premiumPlan.dailyAnalysesLimit} AI market analyses / day`,
                  "Priority Gemini research pipeline",
                  "Unlimited report comparison & archive",
                  "Extended portfolio analytics",
                ],
                featured: false,
                cta: "Choose Premium",
              },
            ].map((plan) => (
              <div
                key={plan.tier}
                className={`rounded-[24px] p-7 flex flex-col justify-between ${
                  plan.featured
                    ? "bg-[#08482D] text-[#F5F8EF] border border-[#08482D]"
                    : "bg-white text-[#101410] border border-[#DCE5D5]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold">{plan.tier}</h3>
                    {plan.featured && (
                      <span className="rounded-full bg-[#DAE7C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#08482D]">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-bold">{plan.price}</span>
                    <span
                      className={`text-sm ${
                        plan.featured ? "text-[#DAE7C7]" : "text-[#5E5E61]"
                      }`}
                    >
                      {plan.period}
                    </span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            plan.featured ? "text-[#DAE7C7]" : "text-[#2D8A57]"
                          }`}
                        />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={user ? "/dashboard/subscription" : "/signup"}
                  className={`mt-8 inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition-colors ${
                    plan.featured
                      ? "bg-[#DAE7C7] text-[#08482D] hover:bg-white"
                      : "bg-[#F5F8EF] text-[#101410] border border-[#DCE5D5] hover:bg-[#EDF3E5]"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* H. FAQ */}
      <section className="border-t border-[#DCE5D5] bg-[#EDF3E5]/55 py-16 md:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
              FAQ
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#101410]">
              Common questions, clear answers.
            </h2>
          </div>
          <FaqSection />
        </div>
      </section>

      {/* I. FINAL CTA */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[28px] bg-[#08482D] px-6 py-12 sm:px-12 sm:py-16 text-center text-[#F5F8EF]">
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
              Research with clarity before the market moves.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[#DAE7C7]">
              Upload a screenshot, verify live market prices, examine supporting and
              contradicting evidence, and practice safely with simulated capital.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user ? "/dashboard/analyzer" : "/signup"}
                className="inline-flex items-center gap-2 rounded-full bg-[#DAE7C7] px-7 py-3.5 text-sm font-semibold text-[#08482D] hover:bg-white transition-colors"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/markets"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Explore Live Markets
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* J. FOOTER */}
      <footer className="border-t border-[#DCE5D5] bg-[#F5F8EF] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <MarketPilotLogo />
            <p className="mt-2 text-xs text-[#5E5E61] max-w-md">
              MarketPilot AI is a research and educational platform. It does not offer
              financial advice, guarantee outcomes, or execute real-money trades.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-[#5E5E61]">
            <Link href="/markets" className="hover:text-[#08482D]">
              Markets
            </Link>
            <Link href="/dashboard/analyzer" className="hover:text-[#08482D]">
              AI Analyzer
            </Link>
            <Link href="/#pricing" className="hover:text-[#08482D]">
              Pricing
            </Link>
            <Link href="/login" className="hover:text-[#08482D]">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-[#08482D]">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
