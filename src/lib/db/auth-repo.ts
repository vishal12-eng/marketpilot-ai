import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  execAndPersist,
  getLocalDb,
  hashPassword,
  hashToken,
  persistDb,
  queryOne,
  signSessionToken,
  verifyPassword,
} from "@/lib/db/local-db";
import { getUserById } from "@/lib/auth/session";
import type { AuthUser } from "@/types/domain";

export async function logAuditEvent(params: {
  userId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    try {
      const admin = createSupabaseAdminClient();
      await admin.from("audit_logs").insert({
        user_id: params.userId ?? null,
        action: params.action,
        resource_type: params.resourceType ?? "system",
        resource_id: params.resourceId ?? null,
        ip_address: params.ipAddress ?? null,
        details: params.details ?? {},
        created_at: now,
      });
    } catch {
      // Do not break user flow on telemetry failure
    }
    return;
  }

  const db = await getLocalDb();
  execAndPersist(
    db,
    `INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, ip_address, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      params.userId ?? null,
      params.action,
      params.resourceType ?? "system",
      params.resourceId ?? null,
      params.ipAddress ?? null,
      JSON.stringify(params.details ?? {}),
      now,
    ]
  );
}

export async function createNotification(params: {
  userId: string;
  title: string;
  body: string;
  category?: "system" | "analysis" | "paper" | "billing" | "security";
}) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("notifications").insert({
      user_id: params.userId,
      title: params.title,
      body: params.body,
      category: params.category ?? "system",
      is_read: false,
      created_at: now,
    });
    return;
  }
  const db = await getLocalDb();
  execAndPersist(
    db,
    `INSERT INTO notifications (id, user_id, title, body, category, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [
      crypto.randomUUID(),
      params.userId,
      params.title,
      params.body,
      params.category ?? "system",
      now,
    ]
  );
}

export async function createLocalAccount(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ user: AuthUser; sessionToken: string; verificationToken: string }> {
  const db = await getLocalDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  const existing = queryOne<{ id: string }>(
    db,
    "SELECT id FROM users WHERE email = ?",
    [normalizedEmail]
  );
  if (existing) {
    throw new Error("An account with this email already exists.");
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const verificationToken = crypto.randomBytes(24).toString("hex");

  db.run(
    `INSERT INTO users (id, email, password_hash, email_verified, role, is_suspended, last_login_at, created_at, updated_at)
     VALUES (?, ?, ?, 0, 'user', 0, ?, ?, ?)`,
    [userId, normalizedEmail, hashPassword(params.password), now, now, now]
  );

  db.run(
    `INSERT INTO profiles (id, full_name, country, experience_level, preferred_platforms, interests, research_preferences, onboarding_completed, created_at, updated_at)
     VALUES (?, ?, '', 'Beginner', '[]', '[]', '{}', 0, ?, ?)`,
    [userId, params.fullName.trim(), now, now]
  );

  db.run(
    `INSERT INTO subscriptions (id, user_id, plan, status, created_at, updated_at)
     VALUES (?, ?, 'free', 'active', ?, ?)`,
    [crypto.randomUUID(), userId, now, now]
  );

  db.run(
    `INSERT INTO paper_portfolios (id, user_id, starting_balance, cash_balance, realized_pnl, created_at, updated_at)
     VALUES (?, ?, 10000.0, 10000.0, 0.0, ?, ?)`,
    [crypto.randomUUID(), userId, now, now]
  );

  db.run(
    `INSERT INTO auth_tokens (id, user_id, token_hash, purpose, expires_at, created_at)
     VALUES (?, ?, ?, 'email_verification', ?, ?)`,
    [
      crypto.randomUUID(),
      userId,
      hashToken(verificationToken),
      new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
      now,
    ]
  );

  persistDb(db);

  await createNotification({
    userId,
    title: "Welcome to MarketPilot AI",
    body: "Complete onboarding and verify your email to unlock full research workflows.",
    category: "system",
  });

  const user = await getUserById(userId);
  if (!user) {
    throw new Error("Failed to hydrate newly created account.");
  }

  const sessionToken = signSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });

  return { user, sessionToken, verificationToken };
}

export async function authenticateLocalAccount(params: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; sessionToken: string }> {
  const db = await getLocalDb();
  const normalizedEmail = params.email.trim().toLowerCase();

  const row = queryOne<{
    id: string;
    email: string;
    password_hash: string | null;
    role: "user" | "admin";
    is_suspended: number;
  }>(
    db,
    "SELECT id, email, password_hash, role, is_suspended FROM users WHERE email = ?",
    [normalizedEmail]
  );

  if (!row || !row.password_hash || !verifyPassword(params.password, row.password_hash)) {
    throw new Error("Invalid email or password.");
  }

  if (row.is_suspended) {
    throw new Error("This account has been suspended. Contact support.");
  }

  execAndPersist(db, "UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?", [
    new Date().toISOString(),
    new Date().toISOString(),
    row.id,
  ]);

  const user = await getUserById(row.id);
  if (!user) throw new Error("User record not found.");

  const sessionToken = signSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });

  return { user, sessionToken };
}

export async function upsertGoogleLocalAccount(params: {
  email: string;
  fullName: string;
  avatarUrl?: string | null;
}): Promise<{ user: AuthUser; sessionToken: string; isNewUser: boolean }> {
  const db = await getLocalDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  const now = new Date().toISOString();

  const existing = queryOne<{ id: string; is_suspended: number }>(
    db,
    "SELECT id, is_suspended FROM users WHERE email = ?",
    [normalizedEmail]
  );

  if (existing?.is_suspended) {
    throw new Error("This account has been suspended.");
  }

  let userId = existing?.id;
  const isNewUser = !existing;

  if (!userId) {
    userId = crypto.randomUUID();
    db.run(
      `INSERT INTO users (id, email, password_hash, email_verified, role, is_suspended, last_login_at, created_at, updated_at)
       VALUES (?, ?, NULL, 1, 'user', 0, ?, ?, ?)`,
      [userId, normalizedEmail, now, now, now]
    );
    db.run(
      `INSERT INTO profiles (id, full_name, country, experience_level, preferred_platforms, interests, research_preferences, onboarding_completed, avatar_url, created_at, updated_at)
       VALUES (?, ?, '', 'Beginner', '[]', '[]', '{}', 0, ?, ?, ?)`,
      [userId, params.fullName.trim() || normalizedEmail.split("@")[0], params.avatarUrl ?? null, now, now]
    );
    db.run(
      `INSERT INTO subscriptions (id, user_id, plan, status, created_at, updated_at)
       VALUES (?, ?, 'free', 'active', ?, ?)`,
      [crypto.randomUUID(), userId, now, now]
    );
    db.run(
      `INSERT INTO paper_portfolios (id, user_id, starting_balance, cash_balance, realized_pnl, created_at, updated_at)
       VALUES (?, ?, 10000.0, 10000.0, 0.0, ?, ?)`,
      [crypto.randomUUID(), userId, now, now]
    );
    persistDb(db);
  } else {
    execAndPersist(
      db,
      "UPDATE users SET email_verified = 1, last_login_at = ?, updated_at = ? WHERE id = ?",
      [now, now, userId]
    );
  }

  const user = await getUserById(userId);
  if (!user) throw new Error("Failed to hydrate Google user.");

  const sessionToken = signSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });

  return { user, sessionToken, isNewUser };
}

export async function ensureLocalUserFromSession(payload: {
  userId: string;
  email: string;
  role: "user" | "admin";
  fullName?: string;
  onboardingCompleted?: boolean;
}): Promise<void> {
  const db = await getLocalDb();
  const existing = queryOne<{ id: string }>(
    db,
    "SELECT id FROM users WHERE id = ?",
    [payload.userId]
  );
  if (existing) return;

  const now = new Date().toISOString();
  const email = payload.email.trim().toLowerCase();
  const byEmail = queryOne<{ id: string }>(
    db,
    "SELECT id FROM users WHERE email = ?",
    [email]
  );
  if (byEmail) return;

  db.run(
    `INSERT INTO users (id, email, password_hash, email_verified, role, is_suspended, last_login_at, created_at, updated_at)
     VALUES (?, ?, NULL, 0, ?, 0, ?, ?, ?)`,
    [payload.userId, email, payload.role, now, now, now]
  );
  db.run(
    `INSERT OR IGNORE INTO profiles (id, full_name, country, experience_level, preferred_platforms, interests, research_preferences, onboarding_completed, created_at, updated_at)
     VALUES (?, ?, '', 'Beginner', '[]', '[]', '{}', ?, ?, ?)`,
    [
      payload.userId,
      payload.fullName || email.split("@")[0],
      payload.onboardingCompleted ? 1 : 0,
      now,
      now,
    ]
  );
  db.run(
    `INSERT OR IGNORE INTO subscriptions (id, user_id, plan, status, created_at, updated_at)
     VALUES (?, ?, 'free', 'active', ?, ?)`,
    [crypto.randomUUID(), payload.userId, now, now]
  );
  db.run(
    `INSERT OR IGNORE INTO paper_portfolios (id, user_id, starting_balance, cash_balance, realized_pnl, created_at, updated_at)
     VALUES (?, ?, 10000.0, 10000.0, 0.0, ?, ?)`,
    [crypto.randomUUID(), payload.userId, now, now]
  );
  persistDb(db);
}

export async function createAuthTokenForEmail(
  email: string,
  purpose: "email_verification" | "password_reset"
): Promise<{ token: string; userId: string } | null> {
  const db = await getLocalDb();
  const user = queryOne<{ id: string }>(
    db,
    "SELECT id FROM users WHERE email = ?",
    [email.trim().toLowerCase()]
  );
  if (!user) return null;

  const token = crypto.randomBytes(24).toString("hex");
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60).toISOString();

  execAndPersist(
    db,
    `INSERT INTO auth_tokens (id, user_id, token_hash, purpose, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), user.id, hashToken(token), purpose, expiresAt, now]
  );

  return { token, userId: user.id };
}

export async function verifyEmailToken(rawToken: string): Promise<boolean> {
  const db = await getLocalDb();
  const row = queryOne<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
    db,
    `SELECT id, user_id, expires_at, used_at FROM auth_tokens
     WHERE token_hash = ? AND purpose = 'email_verification'`,
    [hashToken(rawToken)]
  );
  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
    return false;
  }

  const now = new Date().toISOString();
  db.run("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?", [
    now,
    row.user_id,
  ]);
  db.run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", [now, row.id]);
  persistDb(db);
  return true;
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string
): Promise<boolean> {
  const db = await getLocalDb();
  const row = queryOne<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
    db,
    `SELECT id, user_id, expires_at, used_at FROM auth_tokens
     WHERE token_hash = ? AND purpose = 'password_reset'`,
    [hashToken(rawToken)]
  );
  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
    return false;
  }

  const now = new Date().toISOString();
  db.run("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
    hashPassword(newPassword),
    now,
    row.user_id,
  ]);
  db.run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", [now, row.id]);
  persistDb(db);
  return true;
}

export async function saveOnboarding(
  userId: string,
  input: {
    fullName: string;
    username: string;
    country: string;
    experienceLevel: "Beginner" | "Intermediate" | "Advanced";
    preferredPlatforms: string[];
    interests: string[];
    researchPreferences?: Record<string, unknown>;
  }
): Promise<AuthUser> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("profiles").upsert({
      id: userId,
      full_name: input.fullName,
      username: input.username,
      country: input.country,
      experience_level: input.experienceLevel,
      preferred_platforms: input.preferredPlatforms,
      interests: input.interests,
      research_preferences: input.researchPreferences ?? {},
      onboarding_completed: true,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    const updated = await getUserById(userId);
    if (!updated) throw new Error("Profile update failed.");
    return updated;
  }

  const db = await getLocalDb();
  const conflict = queryOne<{ id: string }>(
    db,
    "SELECT id FROM profiles WHERE username = ? AND id != ?",
    [input.username, userId]
  );
  if (conflict) {
    throw new Error("That username is already taken.");
  }

  execAndPersist(
    db,
    `UPDATE profiles
     SET full_name = ?, username = ?, country = ?, experience_level = ?,
         preferred_platforms = ?, interests = ?, research_preferences = ?,
         onboarding_completed = 1, updated_at = ?
     WHERE id = ?`,
    [
      input.fullName,
      input.username,
      input.country,
      input.experienceLevel,
      JSON.stringify(input.preferredPlatforms),
      JSON.stringify(input.interests),
      JSON.stringify(input.researchPreferences ?? {}),
      now,
      userId,
    ]
  );

  const updated = await getUserById(userId);
  if (!updated) throw new Error("Failed to load updated profile.");
  return updated;
}

export async function updateUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  if (isSupabaseConfigured()) {
    throw new Error("Use Supabase password reset flow when Supabase Auth is active.");
  }
  const db = await getLocalDb();
  const row = queryOne<{ password_hash: string | null }>(
    db,
    "SELECT password_hash FROM users WHERE id = ?",
    [userId]
  );
  if (!row?.password_hash || !verifyPassword(currentPassword, row.password_hash)) {
    throw new Error("Current password is incorrect.");
  }
  execAndPersist(
    db,
    "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
    [hashPassword(newPassword), new Date().toISOString(), userId]
  );
}

export async function deleteUserAccount(userId: string) {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.auth.admin.deleteUser(userId);
    await admin.from("users").delete().eq("id", userId);
    return;
  }
  const db = await getLocalDb();
  execAndPersist(db, "DELETE FROM users WHERE id = ?", [userId]);
}
