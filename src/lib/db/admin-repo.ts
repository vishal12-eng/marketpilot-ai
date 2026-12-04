import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  execAndPersist,
  getLocalDb,
  queryAll,
  queryOne,
} from "@/lib/db/local-db";

export async function getAdminOverview() {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const [{ count: usersCount }, { count: analysesCount }, { count: marketsCount }] =
      await Promise.all([
        admin.from("users").select("id", { count: "exact", head: true }),
        admin.from("market_analyses").select("id", { count: "exact", head: true }),
        admin.from("markets").select("id", { count: "exact", head: true }),
      ]);

    const { data: users } = await admin
      .from("users")
      .select("id, email, role, is_suspended, email_verified, created_at, profiles(full_name, username), subscriptions(plan, status)")
      .order("created_at", { ascending: false })
      .limit(100);

    const { data: logs } = await admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    const { data: usage } = await admin
      .from("usage_records")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    const { data: configs } = await admin.from("system_config").select("*");

    return {
      totals: {
        users: usersCount ?? 0,
        analyses: analysesCount ?? 0,
        markets: marketsCount ?? 0,
        aiRequests24h: (usage ?? []).length,
      },
      users: (users ?? []).map((u) => {
        const prof = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles;
        const sub = Array.isArray(u.subscriptions) ? u.subscriptions[0] : u.subscriptions;
        return {
          id: u.id,
          email: u.email,
          role: u.role,
          isSuspended: Boolean(u.is_suspended),
          emailVerified: Boolean(u.email_verified),
          fullName: prof?.full_name || "",
          plan: sub?.plan || "free",
          subscriptionStatus: sub?.status || "active",
          createdAt: u.created_at,
        };
      }),
      auditLogs: logs ?? [],
      usageRecords: usage ?? [],
      systemConfig: configs ?? [],
    };
  }

  const db = await getLocalDb();
  const userCount = Number(
    queryOne<{ cnt: number }>(db, "SELECT COUNT(*) AS cnt FROM users")?.cnt ?? 0
  );
  const analysesCount = Number(
    queryOne<{ cnt: number }>(db, "SELECT COUNT(*) AS cnt FROM market_analyses")?.cnt ?? 0
  );
  const marketsCount = Number(
    queryOne<{ cnt: number }>(db, "SELECT COUNT(*) AS cnt FROM markets")?.cnt ?? 0
  );
  const since = new Date(Date.now() - 86400_000).toISOString();
  const aiRequests24h = Number(
    queryOne<{ cnt: number }>(
      db,
      "SELECT COUNT(*) AS cnt FROM usage_records WHERE created_at >= ?",
      [since]
    )?.cnt ?? 0
  );

  const users = queryAll<Record<string, unknown>>(
    db,
    `SELECT u.id, u.email, u.role, u.is_suspended, u.email_verified, u.created_at,
            p.full_name, s.plan, s.status AS subscription_status
     FROM users u
     LEFT JOIN profiles p ON p.id = u.id
     LEFT JOIN subscriptions s ON s.user_id = u.id
     ORDER BY u.created_at DESC
     LIMIT 100`
  ).map((u) => ({
    id: String(u.id),
    email: String(u.email),
    role: String(u.role),
    isSuspended: Boolean(u.is_suspended),
    emailVerified: Boolean(u.email_verified),
    fullName: String(u.full_name || ""),
    plan: String(u.plan || "free"),
    subscriptionStatus: String(u.subscription_status || "active"),
    createdAt: String(u.created_at),
  }));

  const auditLogs = queryAll<Record<string, unknown>>(
    db,
    "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50"
  );
  const usageRecords = queryAll<Record<string, unknown>>(
    db,
    "SELECT * FROM usage_records ORDER BY created_at DESC LIMIT 50"
  );
  const systemConfig = queryAll<Record<string, unknown>>(
    db,
    "SELECT * FROM system_config"
  );

  return {
    totals: {
      users: userCount,
      analyses: analysesCount,
      markets: marketsCount,
      aiRequests24h,
    },
    users,
    auditLogs,
    usageRecords,
    systemConfig,
  };
}

export async function adminUpdateUser(params: {
  targetUserId: string;
  isSuspended?: boolean;
  role?: "user" | "admin";
  plan?: "free" | "pro" | "premium";
}) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (params.isSuspended !== undefined || params.role !== undefined) {
      await admin
        .from("users")
        .update({
          ...(params.isSuspended !== undefined ? { is_suspended: params.isSuspended } : {}),
          ...(params.role !== undefined ? { role: params.role } : {}),
          updated_at: now,
        })
        .eq("id", params.targetUserId);
    }
    if (params.plan !== undefined) {
      await admin
        .from("subscriptions")
        .update({ plan: params.plan, updated_at: now })
        .eq("user_id", params.targetUserId);
    }
    return;
  }

  const db = await getLocalDb();
  if (params.isSuspended !== undefined) {
    execAndPersist(
      db,
      "UPDATE users SET is_suspended = ?, updated_at = ? WHERE id = ?",
      [params.isSuspended ? 1 : 0, now, params.targetUserId]
    );
  }
  if (params.role !== undefined) {
    execAndPersist(db, "UPDATE users SET role = ?, updated_at = ? WHERE id = ?", [
      params.role,
      now,
      params.targetUserId,
    ]);
  }
  if (params.plan !== undefined) {
    execAndPersist(
      db,
      "UPDATE subscriptions SET plan = ?, updated_at = ? WHERE user_id = ?",
      [params.plan, now, params.targetUserId]
    );
  }
}

export async function adminUpsertSystemConfig(
  key: string,
  value: Record<string, unknown>,
  updatedBy: string
) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("system_config").upsert({
      key,
      value,
      updated_by: updatedBy,
      updated_at: now,
    });
    return;
  }
  const db = await getLocalDb();
  execAndPersist(
    db,
    `INSERT OR REPLACE INTO system_config (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)`,
    [key, JSON.stringify(value), updatedBy, now]
  );
}
