import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  closeSimulatedPosition,
  getOrCreatePaperPortfolio,
  openSimulatedPosition,
  resetSimulatedPortfolio,
} from "@/lib/db/paper-repo";
import { recordUsage } from "@/lib/db/analysis-repo";
import { closePositionSchema, paperTradeSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const data = await getOrCreatePaperPortfolio(user.id);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { action?: string };

    if (body.action === "reset") {
      const data = await resetSimulatedPortfolio(user.id);
      return NextResponse.json({ ok: true, ...data });
    }

    if (body.action === "close") {
      const parsed = closePositionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid close request." },
          { status: 400 }
        );
      }
      const data = await closeSimulatedPosition({
        userId: user.id,
        positionId: parsed.data.positionId,
        exitPrice: parsed.data.exitPrice,
      });
      await recordUsage({
        userId: user.id,
        actionType: "paper_trade",
        metadata: { action: "close", positionId: parsed.data.positionId },
      });
      return NextResponse.json({ ok: true, ...data });
    }

    const parsed = paperTradeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid simulated trade." },
        { status: 400 }
      );
    }

    const data = await openSimulatedPosition({
      userId: user.id,
      marketId: parsed.data.marketId ?? null,
      marketTitle: parsed.data.marketTitle,
      platform: parsed.data.platform,
      side: parsed.data.side,
      amountUsd: parsed.data.amountUsd,
      entryPrice: parsed.data.entryPrice,
    });

    await recordUsage({
      userId: user.id,
      actionType: "paper_trade",
      metadata: { action: "open", side: parsed.data.side, amountUsd: parsed.data.amountUsd },
    });

    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Simulated trade failed." },
      { status: 400 }
    );
  }
}
