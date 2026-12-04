import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth/session";
import {
  deleteUserAccount,
  logAuditEvent,
  saveOnboarding,
  updateUserPassword,
} from "@/lib/db/auth-repo";
import { execAndPersist, getLocalDb, queryAll } from "@/lib/db/local-db";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { passwordChangeSchema, profileUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let notifications: Array<Record<string, unknown>> = [];
  let integrations: Array<Record<string, unknown>> = [];

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data: n } = await admin
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);
    const { data: i } = await admin.from("integrations").select("*");
    notifications = n ?? [];
    integrations = i ?? [];
  } else {
    const db = await getLocalDb();
    notifications = queryAll(
      db,
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25",
      [user.id]
    );
    integrations = queryAll(db, "SELECT * FROM integrations");
  }

  return NextResponse.json({ user, notifications, integrations });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      [key: string]: unknown;
    };

    if (body.action === "mark_notifications_read") {
      if (isSupabaseConfigured()) {
        const admin = createSupabaseAdminClient();
        await admin
          .from("notifications")
          .update({ is_read: true })
          .eq("user_id", user.id);
      } else {
        const db = await getLocalDb();
        execAndPersist(
          db,
          "UPDATE notifications SET is_read = 1 WHERE user_id = ?",
          [user.id]
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === "password") {
      const parsed = passwordChangeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid password input." },
          { status: 400 }
        );
      }
      await updateUserPassword(
        user.id,
        parsed.data.currentPassword,
        parsed.data.newPassword
      );
      await logAuditEvent({
        userId: user.id,
        action: "security.password_changed",
      });
      return NextResponse.json({ ok: true });
    }

    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile input." },
        { status: 400 }
      );
    }

    const updated = await saveOnboarding(user.id, {
      fullName: parsed.data.fullName,
      username: parsed.data.username || user.username || `user_${user.id.slice(0, 8)}`,
      country: parsed.data.country,
      experienceLevel: parsed.data.experienceLevel,
      preferredPlatforms: parsed.data.preferredPlatforms,
      interests: parsed.data.interests,
      researchPreferences: parsed.data.researchPreferences,
    });

    await logAuditEvent({
      userId: user.id,
      action: "profile.updated",
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  await logAuditEvent({
    userId: user.id,
    action: "account.deleted",
    resourceType: "users",
    resourceId: user.id,
  });
  await deleteUserAccount(user.id);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
