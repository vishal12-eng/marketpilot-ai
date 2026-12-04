import { NextResponse } from "next/server";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const siteUrl = getSiteUrl();

  if (!code || !isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/login?error=callback_invalid", siteUrl));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(new URL("/login?error=oauth_exchange_failed", siteUrl));
  }

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin.from("users").upsert(
    {
      id: data.user.id,
      email: (data.user.email || "").toLowerCase(),
      email_verified: true,
      last_login_at: now,
      updated_at: now,
    },
    { onConflict: "id" }
  );

  const { data: profile } = await admin
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile) {
    await admin.from("profiles").insert({
      id: data.user.id,
      full_name: String(data.user.user_metadata?.full_name || ""),
      avatar_url: data.user.user_metadata?.avatar_url || null,
      onboarding_completed: false,
      created_at: now,
      updated_at: now,
    });
    await admin.from("subscriptions").upsert({
      user_id: data.user.id,
      plan: "free",
      status: "active",
      created_at: now,
      updated_at: now,
    });
  }

  const nextPath = profile?.onboarding_completed ? "/dashboard" : "/onboarding";
  return NextResponse.redirect(new URL(nextPath, siteUrl));
}
