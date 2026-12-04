import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  adminUpdateUser,
  adminUpsertSystemConfig,
  getAdminOverview,
} from "@/lib/db/admin-repo";
import { logAuditEvent } from "@/lib/db/auth-repo";
import { syncAllProviders } from "@/lib/markets/providers";
import { getAiProviderConfig, isStripeConfigured, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const overview = await getAdminOverview();
  const ai = getAiProviderConfig();

  return NextResponse.json({
    ...overview,
    health: {
      database: isSupabaseConfigured() ? "supabase" : "sqlite",
      aiConfigured: Boolean(ai.mode),
      aiMode: ai.mode,
      aiModel: ai.model,
      stripeConfigured: isStripeConfigured(),
    },
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      targetUserId?: string;
      isSuspended?: boolean;
      role?: "user" | "admin";
      plan?: "free" | "pro" | "premium";
      configKey?: string;
      configValue?: Record<string, unknown>;
    };

    if (body.action === "sync_providers") {
      const syncResult = await syncAllProviders(25);
      await logAuditEvent({
        userId: user.id,
        action: "admin.providers_synced",
        details: { syncedCount: syncResult.syncedCount },
      });
      return NextResponse.json({ ok: true, syncResult });
    }

    if (body.action === "update_user" && body.targetUserId) {
      await adminUpdateUser({
        targetUserId: body.targetUserId,
        isSuspended: body.isSuspended,
        role: body.role,
        plan: body.plan,
      });
      await logAuditEvent({
        userId: user.id,
        action: "admin.user_updated",
        resourceType: "users",
        resourceId: body.targetUserId,
        details: {
          isSuspended: body.isSuspended,
          role: body.role,
          plan: body.plan,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_config" && body.configKey && body.configValue) {
      await adminUpsertSystemConfig(body.configKey, body.configValue, user.id);
      await logAuditEvent({
        userId: user.id,
        action: "admin.config_updated",
        resourceType: "system_config",
        resourceId: body.configKey,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed." },
      { status: 400 }
    );
  }
}
