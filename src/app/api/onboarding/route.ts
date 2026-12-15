import { NextResponse } from "next/server";
import { getCurrentUser, setSessionCookie } from "@/lib/auth/session";
import { logAuditEvent, saveOnboarding } from "@/lib/db/auth-repo";
import { signSessionToken } from "@/lib/db/local-db";
import { isSupabaseConfigured } from "@/lib/env";
import { onboardingSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid onboarding fields." },
        { status: 400 }
      );
    }

    const updated = await saveOnboarding(user.id, parsed.data);
    if (!isSupabaseConfigured()) {
      const refreshedToken = signSessionToken({
        userId: updated.id,
        email: updated.email,
        role: updated.role,
        fullName: updated.fullName,
        onboardingCompleted: true,
      });
      await setSessionCookie(refreshedToken);
    }
    await logAuditEvent({
      userId: user.id,
      action: "profile.onboarding_completed",
      resourceType: "profiles",
      resourceId: user.id,
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save onboarding." },
      { status: 400 }
    );
  }
}
