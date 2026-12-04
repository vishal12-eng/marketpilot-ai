import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listUserAnalyses } from "@/lib/db/analysis-repo";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const url = new URL(request.url);
  const search = url.searchParams.get("search") || undefined;
  const recommendation = url.searchParams.get("recommendation") || undefined;
  const platform = url.searchParams.get("platform") || undefined;
  const starredOnly = url.searchParams.get("starred") === "true";

  const analyses = await listUserAnalyses(user.id, {
    search,
    recommendation,
    platform,
    starredOnly,
  });

  return NextResponse.json({ analyses });
}
