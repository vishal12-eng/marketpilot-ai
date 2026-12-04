import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { execAndPersist, getLocalDb, queryAll } from "@/lib/db/local-db";
import type { CoachMessage } from "@/types/domain";

export async function listCoachMessages(
  userId: string,
  limit = 60
): Promise<CoachMessage[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("ai_conversations")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(limit);

    return (data ?? []).map((r) => ({
      id: r.id,
      role: r.role,
      content: r.content,
      analysisId: r.analysis_id,
      topic: r.topic,
      modelUsed: r.model_used,
      createdAt: r.created_at,
    }));
  }

  const db = await getLocalDb();
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY created_at ASC LIMIT ?`,
    [userId, limit]
  );

  return rows.map((r) => ({
    id: String(r.id),
    role: String(r.role) as "user" | "assistant",
    content: String(r.content),
    analysisId: r.analysis_id ? String(r.analysis_id) : null,
    topic: String(r.topic || "general"),
    modelUsed: r.model_used ? String(r.model_used) : null,
    createdAt: String(r.created_at),
  }));
}

export async function appendCoachMessage(params: {
  userId: string;
  role: "user" | "assistant";
  content: string;
  analysisId?: string | null;
  topic?: string;
  modelUsed?: string | null;
}): Promise<CoachMessage> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("ai_conversations").insert({
      id,
      user_id: params.userId,
      analysis_id: params.analysisId ?? null,
      role: params.role,
      content: params.content,
      topic: params.topic ?? "general",
      model_used: params.modelUsed ?? null,
      created_at: now,
    });
  } else {
    const db = await getLocalDb();
    execAndPersist(
      db,
      `INSERT INTO ai_conversations (id, user_id, analysis_id, role, content, topic, model_used, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        params.userId,
        params.analysisId ?? null,
        params.role,
        params.content,
        params.topic ?? "general",
        params.modelUsed ?? null,
        now,
      ]
    );
  }

  return {
    id,
    role: params.role,
    content: params.content,
    analysisId: params.analysisId ?? null,
    topic: params.topic ?? "general",
    modelUsed: params.modelUsed ?? null,
    createdAt: now,
  };
}
