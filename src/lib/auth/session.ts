import { cookies, headers } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getLocalDb,
  queryOne,
  verifySessionToken,
} from "@/lib/db/local-db";
import { ensureLocalUserFromSession } from "@/lib/db/auth-repo";
import type { AuthUser, ExperienceLevel, PlanTier, UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "mp_session";

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export async function getUserById(userId: string): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: userRow } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (!userRow) return null;

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    const { data: subRow } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    return {
      id: userRow.id,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      role: (userRow.role as UserRole) || "user",
      isSuspended: Boolean(userRow.is_suspended),
      fullName: profileRow?.full_name || "",
      username: profileRow?.username || null,
      country: profileRow?.country || "",
      experienceLevel: (profileRow?.experience_level as ExperienceLevel) || "Beginner",
      preferredPlatforms: parseJsonArray(profileRow?.preferred_platforms),
      interests: parseJsonArray(profileRow?.interests),
      researchPreferences: parseJsonObject(profileRow?.research_preferences),
      onboardingCompleted: Boolean(profileRow?.onboarding_completed),
      avatarUrl: profileRow?.avatar_url || null,
      plan: (subRow?.plan as PlanTier) || "free",
      subscriptionStatus: subRow?.status || "active",
      createdAt: userRow.created_at,
    };
  }

  const db = await getLocalDb();
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT
      u.id, u.email, u.email_verified, u.role, u.is_suspended, u.created_at,
      p.full_name, p.username, p.country, p.experience_level,
      p.preferred_platforms, p.interests, p.research_preferences,
      p.onboarding_completed, p.avatar_url,
      s.plan, s.status AS subscription_status
     FROM users u
     LEFT JOIN profiles p ON p.id = u.id
     LEFT JOIN subscriptions s ON s.user_id = u.id
     WHERE u.id = ?`,
    [userId]
  );

  if (!row) return null;

  return {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified),
    role: (row.role as UserRole) || "user",
    isSuspended: Boolean(row.is_suspended),
    fullName: String(row.full_name || ""),
    username: row.username ? String(row.username) : null,
    country: String(row.country || ""),
    experienceLevel: (row.experience_level as ExperienceLevel) || "Beginner",
    preferredPlatforms: parseJsonArray(row.preferred_platforms),
    interests: parseJsonArray(row.interests),
    researchPreferences: parseJsonObject(row.research_preferences),
    onboardingCompleted: Boolean(row.onboarding_completed),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    plan: (row.plan as PlanTier) || "free",
    subscriptionStatus: String(row.subscription_status || "active"),
    createdAt: String(row.created_at),
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const hydrated = await getUserById(user.id);
      if (hydrated && !hydrated.isSuspended) return hydrated;
      return null;
    } catch {
      return null;
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  let user = await getUserById(payload.userId);
  if (!user && (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)) {
    await ensureLocalUserFromSession({
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      fullName: payload.fullName,
      onboardingCompleted: payload.onboardingCompleted,
    });
    user = await getUserById(payload.userId);
  }
  if (!user || user.isSuspended) return null;
  return user;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto") || "";
  const host = hdrs.get("host") || "";
  const isLocalHost = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const secure = proto === "https" || (!isLocalHost && process.env.NODE_ENV === "production");

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
