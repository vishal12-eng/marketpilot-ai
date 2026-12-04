import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { checkUserQuota } from "@/lib/db/analysis-repo";
import { AiUnconfiguredError } from "@/lib/ai/gemini-client";
import { runMarketAnalysisPipeline } from "@/lib/ai/analyzer";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { analyzeInputSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`analyze:${user.id}:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Analysis rate limit reached. Please wait a minute." },
      { status: 429 }
    );
  }

  const quota = await checkUserQuota(user.id, user.plan, "market_analysis");
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Daily analysis limit reached (${quota.used}/${quota.limit}) on the ${user.plan} plan.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = analyzeInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid analysis request." },
        { status: 400 }
      );
    }

    const report = await runMarketAnalysisPipeline({
      userId: user.id,
      ...parsed.data,
    });

    return NextResponse.json({ ok: true, report });
  } catch (err) {
    if (err instanceof AiUnconfiguredError) {
      return NextResponse.json(
        {
          error: err.message,
          code: "AI_PROVIDER_UNCONFIGURED",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Analysis failed." },
      { status: 500 }
    );
  }
}
