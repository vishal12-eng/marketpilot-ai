import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getRequestOrigin,
  isDirectGoogleOAuthConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { setSessionCookie } from "@/lib/auth/session";
import { logAuditEvent, upsertGoogleLocalAccount } from "@/lib/db/auth-repo";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(oauthError)}`, origin)
    );
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=callback_invalid", origin));
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_exchange_failed", origin)
      );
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
    return NextResponse.redirect(new URL(nextPath, origin));
  }

  if (isDirectGoogleOAuthConfigured()) {
    const cookieStore = await cookies();
    const savedState = cookieStore.get("mp_oauth_state")?.value;
    cookieStore.delete("mp_oauth_state");

    if (!state || !savedState || state !== savedState) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_state_mismatch", origin)
      );
    }

    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: `${origin}/api/auth/callback`,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        return NextResponse.redirect(
          new URL("/login?error=oauth_exchange_failed", origin)
        );
      }

      const tokens = (await tokenRes.json()) as { access_token?: string };
      if (!tokens.access_token) {
        return NextResponse.redirect(
          new URL("/login?error=oauth_exchange_failed", origin)
        );
      }

      const userInfoRes = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        }
      );

      if (!userInfoRes.ok) {
        return NextResponse.redirect(
          new URL("/login?error=oauth_profile_failed", origin)
        );
      }

      const info = (await userInfoRes.json()) as {
        email?: string;
        name?: string;
        picture?: string;
      };

      if (!info.email) {
        return NextResponse.redirect(
          new URL("/login?error=oauth_email_missing", origin)
        );
      }

      const { user, sessionToken } = await upsertGoogleLocalAccount({
        email: info.email,
        fullName: info.name || info.email.split("@")[0],
        avatarUrl: info.picture ?? null,
      });

      await setSessionCookie(sessionToken);
      await logAuditEvent({
        userId: user.id,
        action: "auth.google_login",
        resourceType: "users",
        resourceId: user.id,
      });

      const nextPath = user.onboardingCompleted ? "/dashboard" : "/onboarding";
      return NextResponse.redirect(new URL(nextPath, origin));
    } catch {
      return NextResponse.redirect(
        new URL("/login?error=oauth_exchange_failed", origin)
      );
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=google_oauth_unconfigured", origin)
  );
}
