import { getCurrentUser } from "@/lib/auth/session";
import { getLocalDb, queryAll } from "@/lib/db/local-db";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = (await getCurrentUser())!;
  let notifications: Array<Record<string, unknown>> = [];
  let integrations: Array<Record<string, unknown>> = [];

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data: n } = await admin
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    const { data: i } = await admin.from("integrations").select("*");
    notifications = n ?? [];
    integrations = i ?? [];
  } else {
    const db = await getLocalDb();
    notifications = queryAll(
      db,
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
      [user.id]
    );
    integrations = queryAll(db, "SELECT * FROM integrations");
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Account Controls
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101410]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#5E5E61]">
          Manage your profile, security credentials, notifications, and data.
        </p>
      </div>

      <SettingsClient
        user={user}
        initialNotifications={notifications}
        initialIntegrations={integrations}
      />
    </div>
  );
}
