import { NextResponse } from "next/server";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=google_oauth_requires_supabase", getSiteUrl())
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${getSiteUrl()}/api/auth/callback`,
    },
  });

  if (error || !data.url) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_failed", getSiteUrl())
    );
  }

  return NextResponse.redirect(data.url);
}
