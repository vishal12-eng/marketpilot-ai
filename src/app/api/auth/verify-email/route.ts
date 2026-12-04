import { NextResponse } from "next/server";
import { createAuthTokenForEmail, verifyEmailToken } from "@/lib/db/auth-repo";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { token?: string; resend?: boolean };

    if (body.resend) {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      if (isSupabaseConfigured()) {
        return NextResponse.json({
          ok: true,
          message: "Verification email handled by Supabase Auth.",
        });
      }
      const created = await createAuthTokenForEmail(user.email, "email_verification");
      return NextResponse.json({
        ok: true,
        verificationUrl: created ? `/verify-email?token=${created.token}` : null,
      });
    }

    if (!body.token) {
      return NextResponse.json({ error: "Verification token is required." }, { status: 400 });
    }

    const ok = await verifyEmailToken(body.token);
    if (!ok) {
      return NextResponse.json(
        { error: "Verification token is invalid or expired." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, verified: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed." },
      { status: 400 }
    );
  }
}
