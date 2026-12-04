import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { askAiCoach } from "@/lib/ai/analyzer";
import { AiUnconfiguredError } from "@/lib/ai/gemini-client";
import { checkUserQuota, listUserAnalyses } from "@/lib/db/analysis-repo";
import { appendCoachMessage, listCoachMessages } from "@/lib/db/coach-repo";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { coachMessageSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const messages = await listCoachMessages(user.id);
  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`coach:${user.id}:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Coach rate limit reached." }, { status: 429 });
  }

  const quota = await checkUserQuota(user.id, user.plan, "coach_message");
  if (!quota.allowed) {
    return NextResponse.json(
      { error: `Daily AI Coach limit reached (${quota.used}/${quota.limit}).` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = coachMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message." },
        { status: 400 }
      );
    }

    const history = await listCoachMessages(user.id, 12);
    let analysisContext = null;
    if (parsed.data.analysisId) {
      const analyses = await listUserAnalyses(user.id, { limit: 30 });
      analysisContext = analyses.find((a) => a.id === parsed.data.analysisId) ?? null;
    }

    const userMsg = await appendCoachMessage({
      userId: user.id,
      role: "user",
      content: parsed.data.message,
      analysisId: parsed.data.analysisId ?? null,
      topic: parsed.data.topic,
    });

    try {
      const { reply, modelUsed } = await askAiCoach({
        userId: user.id,
        message: parsed.data.message,
        history: history.map((m) => ({ role: m.role, content: m.content })),
        analysisContext,
      });

      const assistantMsg = await appendCoachMessage({
        userId: user.id,
        role: "assistant",
        content: reply,
        analysisId: parsed.data.analysisId ?? null,
        topic: parsed.data.topic,
        modelUsed,
      });

      return NextResponse.json({ ok: true, userMsg, assistantMsg });
    } catch (err) {
      if (err instanceof AiUnconfiguredError) {
        return NextResponse.json(
          { error: err.message, code: "AI_PROVIDER_UNCONFIGURED" },
          { status: 503 }
        );
      }
      throw err;
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Coach request failed." },
      { status: 500 }
    );
  }
}
