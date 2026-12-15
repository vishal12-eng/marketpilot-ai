import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getRequestOrigin,
  isDirectGoogleOAuthConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const origin = getRequestOrigin(request);
  const source = reqUrl.searchParams.get("source") === "signup" ? "/signup" : "/login";

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/api/auth/callback`,
      },
    });

    if (error || !data.url) {
      return NextResponse.redirect(new URL(`${source}?error=oauth_failed`, origin));
    }

    return NextResponse.redirect(data.url);
  }

  if (isDirectGoogleOAuthConfigured()) {
    const state = crypto.randomBytes(20).toString("hex");
    const cookieStore = await cookies();
    cookieStore.set("mp_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 600,
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
    authUrl.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("prompt", "select_account");

    return NextResponse.redirect(authUrl);
  }

  return NextResponse.redirect(
    new URL(`${source}?error=google_oauth_unconfigured`, origin)
  );
}
