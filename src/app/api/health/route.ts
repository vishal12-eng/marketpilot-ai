import { NextResponse } from "next/server";
import {
  getAiProviderConfig,
  isGoogleOAuthConfigured,
  isStripeConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { getLocalDb } from "@/lib/db/local-db";

export async function GET() {
  const ai = getAiProviderConfig();
  let dbMode: "supabase" | "sqlite" = "sqlite";
  let dbOk = true;

  try {
    if (isSupabaseConfigured()) {
      dbMode = "supabase";
    } else {
      await getLocalDb();
    }
  } catch {
    dbOk = false;
  }

  return NextResponse.json({
    ok: dbOk,
    service: "marketpilot-ai",
    timestamp: new Date().toISOString(),
    capabilities: {
      database: dbMode,
      aiConfigured: Boolean(ai.mode),
      aiMode: ai.mode,
      stripeConfigured: isStripeConfigured(),
      googleOAuthConfigured: isGoogleOAuthConfigured(),
    },
  });
}
