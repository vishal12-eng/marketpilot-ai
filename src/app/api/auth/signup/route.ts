import { NextResponse } from "next/server";
import { isSupabaseConfigured, getSiteUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createLocalAccount, logAuditEvent } from "@/lib/db/auth-repo";
import { setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { signupSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`signup:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid signup payload." },
        { status: 400 }
      );
    }

    const { email, password, fullName } = parsed.data;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${getSiteUrl()}/api/auth/callback`,
          data: { full_name: fullName },
        },
      });

      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Failed to create account." },
          { status: 400 }
        );
      }

      const admin = createSupabaseAdminClient();
      const now = new Date().toISOString();
      await admin.from("users").upsert({
        id: data.user.id,
        email: email.toLowerCase(),
        email_verified: Boolean(data.user.email_confirmed_at),
        role: "user",
        created_at: now,
        updated_at: now,
      });
      await admin.from("profiles").upsert({
        id: data.user.id,
        full_name: fullName,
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

      await logAuditEvent({
        userId: data.user.id,
        action: "auth.signup",
        resourceType: "users",
        resourceId: data.user.id,
        ipAddress: ip,
      });

      return NextResponse.json({
        ok: true,
        redirectTo: "/onboarding",
        requiresEmailConfirmation: !data.session,
      });
    }

    const { user, sessionToken, verificationToken } = await createLocalAccount({
      email,
      password,
      fullName,
    });

    await setSessionCookie(sessionToken);
    await logAuditEvent({
      userId: user.id,
      action: "auth.signup",
      resourceType: "users",
      resourceId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      ok: true,
      user,
      redirectTo: "/onboarding",
      verificationUrl: `/verify-email?token=${verificationToken}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Signup failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
