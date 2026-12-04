import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { toggleSavedMarket } from "@/lib/db/markets-repo";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = (await request.json()) as { marketId?: string };
  if (!body.marketId) {
    return NextResponse.json({ error: "marketId is required." }, { status: 400 });
  }

  const saved = await toggleSavedMarket(user.id, body.marketId);
  return NextResponse.json({ ok: true, saved });
}
