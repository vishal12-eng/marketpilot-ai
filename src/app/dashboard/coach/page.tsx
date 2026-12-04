import { getCurrentUser } from "@/lib/auth/session";
import { listUserAnalyses } from "@/lib/db/analysis-repo";
import { listCoachMessages } from "@/lib/db/coach-repo";
import { getAiProviderConfig } from "@/lib/env";
import { AiCoachClient } from "@/components/coach/ai-coach-client";

export const dynamic = "force-dynamic";

export default async function AiCoachPage() {
  const user = (await getCurrentUser())!;
  const [messages, analyses] = await Promise.all([
    listCoachMessages(user.id),
    listUserAnalyses(user.id, { limit: 20 }),
  ]);
  const ai = getAiProviderConfig();

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Educational Assistant
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          AI Coach
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Learn probability reasoning, resolution analysis, and risk management with
          Gemini.
        </p>
      </div>

      <AiCoachClient
        initialMessages={messages}
        analyses={analyses}
        aiConfigured={Boolean(ai.mode)}
      />
    </div>
  );
}
