import { AnalyzerWorkspace } from "@/components/analyzer/analyzer-workspace";
import { getMarketByIdOrSlug, listStoredMarkets } from "@/lib/db/markets-repo";
import { getAiProviderConfig } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AnalyzerPage(props: {
  searchParams: Promise<{ marketId?: string }>;
}) {
  const sp = await props.searchParams;
  const [syncedMarkets, preselected] = await Promise.all([
    listStoredMarkets({ limit: 50 }),
    sp.marketId ? getMarketByIdOrSlug(sp.marketId) : Promise.resolve(null),
  ]);

  const ai = getAiProviderConfig();

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Gemini Vision + 7-Stage Pipeline
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          AI Market Analyzer
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Upload a screenshot, paste a market link, or pick a synced contract to
          generate a transparent probability and risk assessment.
        </p>
      </div>

      <AnalyzerWorkspace
        syncedMarkets={syncedMarkets}
        initialMarket={preselected?.market ?? null}
        aiConfigured={Boolean(ai.mode)}
      />
    </div>
  );
}
