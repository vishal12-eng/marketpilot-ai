import { NextResponse } from "next/server";
import { getMarketByIdOrSlug } from "@/lib/db/markets-repo";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await getMarketByIdOrSlug(id);
  if (!result) {
    return NextResponse.json({ error: "Market not found." }, { status: 404 });
  }
  return NextResponse.json(result);
}
