import { NextResponse } from "next/server";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAuthTokenForEmail, logAuditEvent } from "@/lib/db/auth-repo";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`forgot:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }

    const email = parsed.data.email;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${getSiteUrl()}/reset-password`,
      });
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a reset link has been sent.",
      });
    }

    const created = await createAuthTokenForEmail(email, "password_reset");
    if (created) {
      await logAuditEvent({
        userId: created.userId,
        action: "auth.password_reset_requested",
        ipAddress: ip,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, reset instructions are ready.",
      devResetUrl:
        process.env.NODE_ENV !== "production" && created
          ? `/reset-password?token=${created.token}`
          : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed." },
      { status: 400 }
    );
  }
}
