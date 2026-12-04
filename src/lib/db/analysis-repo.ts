import crypto from "crypto";
import { getPlanLimits, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  execAndPersist,
  getLocalDb,
  persistDb,
  queryAll,
  queryOne,
} from "@/lib/db/local-db";
import type {
  AnalysisEvidence,
  AnalysisSource,
  MarketAnalysisReport,
  PipelineStageResult,
  PlanTier,
  Recommendation,
} from "@/types/domain";

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw && typeof raw === "object") return raw as T;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function recordUsage(params: {
  userId: string;
  actionType:
    | "vision_extract"
    | "market_analysis"
    | "coach_message"
    | "news_research"
    | "paper_trade";
  modelUsed?: string | null;
  tokensUsed?: number;
  latencyMs?: number;
  status?: "success" | "error" | "unconfigured";
  metadata?: Record<string, unknown>;
}) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("usage_records").insert({
      user_id: params.userId,
      action_type: params.actionType,
      model_used: params.modelUsed ?? null,
      tokens_used: params.tokensUsed ?? 0,
      latency_ms: params.latencyMs ?? 0,
      status: params.status ?? "success",
      metadata: params.metadata ?? {},
      created_at: now,
    });
    return;
  }

  const db = await getLocalDb();
  execAndPersist(
    db,
    `INSERT INTO usage_records (id, user_id, action_type, model_used, tokens_used, latency_ms, status, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      params.userId,
      params.actionType,
      params.modelUsed ?? null,
      params.tokensUsed ?? 0,
      params.latencyMs ?? 0,
      params.status ?? "success",
      JSON.stringify(params.metadata ?? {}),
      now,
    ]
  );
}

export async function getUserDailyUsageCount(
  userId: string,
  actionType: "market_analysis" | "coach_message"
): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { count } = await admin
      .from("usage_records")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("action_type", actionType)
      .eq("status", "success")
      .gte("created_at", since);
    return count ?? 0;
  }

  const db = await getLocalDb();
  const row = queryOne<{ cnt: number }>(
    db,
    `SELECT COUNT(*) AS cnt FROM usage_records
     WHERE user_id = ? AND action_type = ? AND status = 'success' AND created_at >= ?`,
    [userId, actionType, since]
  );
  return Number(row?.cnt ?? 0);
}

export async function checkUserQuota(
  userId: string,
  plan: PlanTier,
  actionType: "market_analysis" | "coach_message"
): Promise<{ allowed: boolean; used: number; limit: number }> {
  const limits = getPlanLimits(plan);
  const limit =
    actionType === "market_analysis"
      ? limits.dailyAnalysesLimit
      : limits.coachDailyMessages;
  const used = await getUserDailyUsageCount(userId, actionType);
  return { allowed: used < limit, used, limit };
}

export async function saveMarketAnalysisReport(
  input: Omit<MarketAnalysisReport, "id" | "createdAt" | "isStarred"> & {
    extractedPayload?: Record<string, unknown>;
  }
): Promise<MarketAnalysisReport> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("market_analyses")
      .insert({
        id,
        user_id: input.userId,
        market_id: input.marketId,
        input_mode: input.inputMode,
        screenshot_path: input.screenshotPath,
        market_title: input.marketTitle,
        market_question: input.marketQuestion,
        platform: input.platform,
        category: input.category,
        yes_price: input.yesPrice,
        no_price: input.noPrice,
        market_implied_probability: input.marketImpliedProbability,
        ai_estimated_probability: input.aiEstimatedProbability,
        recommendation: input.recommendation,
        confidence_score: input.confidenceScore,
        executive_summary: input.executiveSummary,
        resolution_notes: input.resolutionNotes,
        risk_factors: input.riskFactors,
        missing_information: input.missingInformation,
        pipeline_stages: input.pipelineStages,
        extracted_payload: input.extractedPayload ?? {},
        model_used: input.modelUsed,
        is_starred: false,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to persist analysis report.");
    }

    if (input.sources.length > 0) {
      await admin.from("analysis_sources").insert(
        input.sources.map((s) => ({
          analysis_id: id,
          title: s.title,
          url: s.url,
          publisher: s.publisher,
          published_at: s.publishedAt,
          credibility_tier: s.credibilityTier,
          snippet: s.snippet,
          created_at: now,
        }))
      );
    }

    if (input.evidence.length > 0) {
      await admin.from("analysis_evidence").insert(
        input.evidence.map((e) => ({
          analysis_id: id,
          stance: e.stance,
          claim: e.claim,
          source_title: e.sourceTitle,
          source_url: e.sourceUrl,
          freshness: e.freshness,
          weight: e.weight,
          created_at: now,
        }))
      );
    }

    return {
      ...input,
      id,
      isStarred: false,
      createdAt: now,
    };
  }

  const db = await getLocalDb();
  db.run(
    `INSERT INTO market_analyses (
      id, user_id, market_id, input_mode, screenshot_path, market_title, market_question,
      platform, category, yes_price, no_price, market_implied_probability,
      ai_estimated_probability, recommendation, confidence_score, executive_summary,
      resolution_notes, risk_factors, missing_information, pipeline_stages,
      extracted_payload, model_used, is_starred, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.userId,
      input.marketId,
      input.inputMode,
      input.screenshotPath,
      input.marketTitle,
      input.marketQuestion,
      input.platform,
      input.category,
      input.yesPrice,
      input.noPrice,
      input.marketImpliedProbability,
      input.aiEstimatedProbability,
      input.recommendation,
      input.confidenceScore,
      input.executiveSummary,
      input.resolutionNotes,
      JSON.stringify(input.riskFactors),
      JSON.stringify(input.missingInformation),
      JSON.stringify(input.pipelineStages),
      JSON.stringify(input.extractedPayload ?? {}),
      input.modelUsed,
      now,
      now,
    ]
  );

  for (const s of input.sources) {
    db.run(
      `INSERT INTO analysis_sources (id, analysis_id, title, url, publisher, published_at, credibility_tier, snippet, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        id,
        s.title,
        s.url,
        s.publisher,
        s.publishedAt,
        s.credibilityTier,
        s.snippet,
        now,
      ]
    );
  }

  for (const e of input.evidence) {
    db.run(
      `INSERT INTO analysis_evidence (id, analysis_id, stance, claim, source_title, source_url, freshness, weight, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        id,
        e.stance,
        e.claim,
        e.sourceTitle,
        e.sourceUrl,
        e.freshness,
        e.weight,
        now,
      ]
    );
  }

  persistDb(db);

  return {
    ...input,
    id,
    isStarred: false,
    createdAt: now,
  };
}

export async function listUserAnalyses(
  userId: string,
  filters?: {
    search?: string;
    recommendation?: string;
    platform?: string;
    starredOnly?: boolean;
    limit?: number;
  }
): Promise<MarketAnalysisReport[]> {
  const limit = filters?.limit ?? 50;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("market_analyses")
      .select("*, analysis_sources(*), analysis_evidence(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (filters?.recommendation && filters.recommendation !== "all") {
      query = query.eq("recommendation", filters.recommendation);
    }
    if (filters?.platform && filters.platform !== "all") {
      query = query.eq("platform", filters.platform);
    }
    if (filters?.starredOnly) {
      query = query.eq("is_starred", true);
    }
    if (filters?.search) {
      query = query.ilike("market_title", `%${filters.search}%`);
    }

    const { data } = await query;
    return (data ?? []).map((r) => ({
      id: r.id,
      userId: r.user_id,
      marketId: r.market_id,
      inputMode: r.input_mode,
      screenshotPath: r.screenshot_path,
      marketTitle: r.market_title,
      marketQuestion: r.market_question,
      platform: r.platform,
      category: r.category,
      yesPrice: r.yes_price,
      noPrice: r.no_price,
      marketImpliedProbability: r.market_implied_probability,
      aiEstimatedProbability: r.ai_estimated_probability,
      recommendation: r.recommendation as Recommendation,
      confidenceScore: r.confidence_score,
      executiveSummary: r.executive_summary,
      resolutionNotes: r.resolution_notes,
      riskFactors: parseJson<string[]>(r.risk_factors, []),
      missingInformation: parseJson<string[]>(r.missing_information, []),
      pipelineStages: parseJson<PipelineStageResult[]>(r.pipeline_stages, []),
      sources: (r.analysis_sources ?? []) as AnalysisSource[],
      evidence: (r.analysis_evidence ?? []) as AnalysisEvidence[],
      modelUsed: r.model_used,
      isStarred: Boolean(r.is_starred),
      createdAt: r.created_at,
    }));
  }

  const db = await getLocalDb();
  const clauses = ["user_id = ?"];
  const params: (string | number)[] = [userId];

  if (filters?.recommendation && filters.recommendation !== "all") {
    clauses.push("recommendation = ?");
    params.push(filters.recommendation);
  }
  if (filters?.platform && filters.platform !== "all") {
    clauses.push("platform = ?");
    params.push(filters.platform);
  }
  if (filters?.starredOnly) {
    clauses.push("is_starred = 1");
  }
  if (filters?.search) {
    clauses.push("(LOWER(market_title) LIKE ? OR LOWER(market_question) LIKE ?)");
    const q = `%${filters.search.toLowerCase()}%`;
    params.push(q, q);
  }

  params.push(limit);
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM market_analyses WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT ?`,
    params
  );

  return rows.map((r) => {
    const analysisId = String(r.id);
    const sources = queryAll<Record<string, unknown>>(
      db,
      "SELECT * FROM analysis_sources WHERE analysis_id = ?",
      [analysisId]
    ).map((s) => ({
      id: String(s.id),
      title: String(s.title),
      url: String(s.url),
      publisher: String(s.publisher || ""),
      publishedAt: s.published_at ? String(s.published_at) : null,
      credibilityTier: (s.credibility_tier as AnalysisSource["credibilityTier"]) || "standard",
      snippet: String(s.snippet || ""),
    }));

    const evidence = queryAll<Record<string, unknown>>(
      db,
      "SELECT * FROM analysis_evidence WHERE analysis_id = ?",
      [analysisId]
    ).map((e) => ({
      id: String(e.id),
      stance: (e.stance as AnalysisEvidence["stance"]) || "neutral",
      claim: String(e.claim),
      sourceTitle: String(e.source_title || ""),
      sourceUrl: String(e.source_url || ""),
      freshness: String(e.freshness || "recent"),
      weight: Number(e.weight ?? 50),
    }));

    return {
      id: analysisId,
      userId: String(r.user_id),
      marketId: r.market_id ? String(r.market_id) : null,
      inputMode: String(r.input_mode) as MarketAnalysisReport["inputMode"],
      screenshotPath: r.screenshot_path ? String(r.screenshot_path) : null,
      marketTitle: String(r.market_title),
      marketQuestion: String(r.market_question),
      platform: String(r.platform),
      category: String(r.category),
      yesPrice: r.yes_price !== null && r.yes_price !== undefined ? Number(r.yes_price) : null,
      noPrice: r.no_price !== null && r.no_price !== undefined ? Number(r.no_price) : null,
      marketImpliedProbability:
        r.market_implied_probability !== null && r.market_implied_probability !== undefined
          ? Number(r.market_implied_probability)
          : null,
      aiEstimatedProbability:
        r.ai_estimated_probability !== null && r.ai_estimated_probability !== undefined
          ? Number(r.ai_estimated_probability)
          : null,
      recommendation: String(r.recommendation) as Recommendation,
      confidenceScore: Number(r.confidence_score),
      executiveSummary: String(r.executive_summary || ""),
      resolutionNotes: String(r.resolution_notes || ""),
      riskFactors: parseJson<string[]>(r.risk_factors, []),
      missingInformation: parseJson<string[]>(r.missing_information, []),
      pipelineStages: parseJson<PipelineStageResult[]>(r.pipeline_stages, []),
      sources,
      evidence,
      modelUsed: String(r.model_used || ""),
      isStarred: Boolean(r.is_starred),
      createdAt: String(r.created_at),
    };
  });
}

export async function toggleStarAnalysis(userId: string, analysisId: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data: row } = await admin
      .from("market_analyses")
      .select("is_starred")
      .eq("id", analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!row) throw new Error("Analysis not found.");
    const next = !row.is_starred;
    await admin
      .from("market_analyses")
      .update({ is_starred: next, updated_at: new Date().toISOString() })
      .eq("id", analysisId)
      .eq("user_id", userId);
    return next;
  }

  const db = await getLocalDb();
  const row = queryOne<{ is_starred: number }>(
    db,
    "SELECT is_starred FROM market_analyses WHERE id = ? AND user_id = ?",
    [analysisId, userId]
  );
  if (!row) throw new Error("Analysis not found.");
  const next = row.is_starred ? 0 : 1;
  execAndPersist(
    db,
    "UPDATE market_analyses SET is_starred = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    [next, new Date().toISOString(), analysisId, userId]
  );
  return Boolean(next);
}

export async function deleteUserAnalysis(userId: string, analysisId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin
      .from("market_analyses")
      .delete()
      .eq("id", analysisId)
      .eq("user_id", userId);
    return;
  }

  const db = await getLocalDb();
  execAndPersist(
    db,
    "DELETE FROM market_analyses WHERE id = ? AND user_id = ?",
    [analysisId, userId]
  );
}
