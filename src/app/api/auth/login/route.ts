import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authenticateLocalAccount, logAuditEvent } from "@/lib/db/auth-repo";
import { getUserById, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Invalid email or password." },
          { status: 401 }
        );
      }

      const user = await getUserById(data.user.id);
      if (user?.isSuspended) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: "This account has been suspended." },
          { status: 403 }
        );
      }

      await logAuditEvent({
        userId: data.user.id,
        action: "auth.login",
        resourceType: "users",
        resourceId: data.user.id,
        ipAddress: ip,
      });

      return NextResponse.json({
        ok: true,
        user,
        redirectTo: user && !user.onboardingCompleted ? "/onboarding" : "/dashboard",
      });
    }

    const { user, sessionToken } = await authenticateLocalAccount({ email, password });
    await setSessionCookie(sessionToken);

    await logAuditEvent({
      userId: user.id,
      action: "auth.login",
      resourceType: "users",
      resourceId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      ok: true,
      user,
      redirectTo: user.onboardingCompleted ? "/dashboard" : "/onboarding",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid email or password.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
