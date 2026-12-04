import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  execAndPersist,
  getLocalDb,
  persistDb,
  queryAll,
  queryOne,
} from "@/lib/db/local-db";
import type { LiveMarket, MarketHistoryPoint, MarketPlatform } from "@/types/domain";

export async function upsertSyncedMarkets(markets: LiveMarket[]): Promise<void> {
  if (markets.length === 0) return;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    for (const m of markets) {
      const { data: upserted } = await admin
        .from("markets")
        .upsert(
          {
            platform: m.platform,
            external_id: m.externalId,
            slug: m.slug,
            title: m.title,
            question: m.question,
            description: m.description,
            category: m.category,
            status: m.status,
            resolution_criteria: m.resolutionCriteria,
            source_url: m.sourceUrl,
            expiration_date: m.expirationDate,
            is_live_synced: m.isLiveSynced,
            fetched_at: m.fetchedAt ?? now,
            updated_at: now,
          },
          { onConflict: "platform,external_id" }
        )
        .select("id")
        .single();

      if (upserted?.id && m.yesPrice !== null && m.noPrice !== null) {
        await admin.from("market_prices").insert({
          market_id: upserted.id,
          yes_price: m.yesPrice,
          no_price: m.noPrice,
          implied_probability: m.impliedProbability,
          volume_usd: m.volumeUsd,
          liquidity_usd: m.liquidityUsd,
          price_source: m.platform,
          recorded_at: now,
        });
        await admin.from("market_history").insert({
          market_id: upserted.id,
          yes_price: m.yesPrice,
          no_price: m.noPrice,
          implied_probability: m.impliedProbability ?? Math.round(m.yesPrice * 1000) / 10,
          volume_usd: m.volumeUsd,
          recorded_at: now,
        });
      }
    }
    return;
  }

  const db = await getLocalDb();
  for (const m of markets) {
    const existing = queryOne<{ id: string }>(
      db,
      "SELECT id FROM markets WHERE platform = ? AND external_id = ?",
      [m.platform, m.externalId]
    );
    const id = existing?.id ?? m.id ?? crypto.randomUUID();

    if (existing) {
      db.run(
        `UPDATE markets
         SET slug = ?, title = ?, question = ?, description = ?, category = ?, status = ?,
             resolution_criteria = ?, source_url = ?, expiration_date = ?, is_live_synced = ?,
             fetched_at = ?, updated_at = ?
         WHERE id = ?`,
        [
          m.slug,
          m.title,
          m.question,
          m.description,
          m.category,
          m.status,
          m.resolutionCriteria,
          m.sourceUrl,
          m.expirationDate,
          m.isLiveSynced ? 1 : 0,
          m.fetchedAt ?? now,
          now,
          id,
        ]
      );
    } else {
      db.run(
        `INSERT INTO markets (id, platform, external_id, slug, title, question, description, category, status, resolution_criteria, source_url, expiration_date, is_live_synced, fetched_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          m.platform,
          m.externalId,
          m.slug,
          m.title,
          m.question,
          m.description,
          m.category,
          m.status,
          m.resolutionCriteria,
          m.sourceUrl,
          m.expirationDate,
          m.isLiveSynced ? 1 : 0,
          m.fetchedAt ?? now,
          now,
          now,
        ]
      );
    }

    if (m.yesPrice !== null && m.noPrice !== null) {
      db.run(
        `INSERT INTO market_prices (id, market_id, yes_price, no_price, implied_probability, volume_usd, liquidity_usd, price_source, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          id,
          m.yesPrice,
          m.noPrice,
          m.impliedProbability ?? Math.round(m.yesPrice * 1000) / 10,
          m.volumeUsd,
          m.liquidityUsd,
          m.platform,
          now,
        ]
      );
      db.run(
        `INSERT INTO market_history (id, market_id, yes_price, no_price, implied_probability, volume_usd, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          id,
          m.yesPrice,
          m.noPrice,
          m.impliedProbability ?? Math.round(m.yesPrice * 1000) / 10,
          m.volumeUsd,
          now,
        ]
      );
    }
  }
  persistDb(db);
}

export async function listStoredMarkets(filters?: {
  platform?: string;
  category?: string;
  status?: string;
  search?: string;
  limit?: number;
}): Promise<LiveMarket[]> {
  const limit = filters?.limit ?? 60;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("markets")
      .select("*, market_prices(yes_price, no_price, implied_probability, volume_usd, liquidity_usd, recorded_at)")
      .order("fetched_at", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (filters?.platform && filters.platform !== "all") {
      query = query.eq("platform", filters.platform);
    }
    if (filters?.category && filters.category !== "all") {
      query = query.eq("category", filters.category);
    }
    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }
    if (filters?.search) {
      query = query.ilike("title", `%${filters.search}%`);
    }

    const { data } = await query;
    return (data ?? []).map((row) => {
      const prices = Array.isArray(row.market_prices)
        ? row.market_prices[row.market_prices.length - 1]
        : null;
      return {
        id: row.id,
        platform: row.platform as MarketPlatform,
        externalId: row.external_id,
        slug: row.slug,
        title: row.title,
        question: row.question,
        description: row.description,
        category: row.category,
        status: row.status,
        resolutionCriteria: row.resolution_criteria,
        sourceUrl: row.source_url,
        expirationDate: row.expiration_date,
        isLiveSynced: Boolean(row.is_live_synced),
        fetchedAt: row.fetched_at,
        yesPrice: prices?.yes_price ?? null,
        noPrice: prices?.no_price ?? null,
        impliedProbability: prices?.implied_probability ?? null,
        volumeUsd: prices?.volume_usd ?? null,
        liquidityUsd: prices?.liquidity_usd ?? null,
      };
    });
  }

  const db = await getLocalDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.platform && filters.platform !== "all") {
    clauses.push("m.platform = ?");
    params.push(filters.platform);
  }
  if (filters?.category && filters.category !== "all") {
    clauses.push("m.category = ?");
    params.push(filters.category);
  }
  if (filters?.status && filters.status !== "all") {
    clauses.push("m.status = ?");
    params.push(filters.status);
  }
  if (filters?.search) {
    clauses.push("(LOWER(m.title) LIKE ? OR LOWER(m.question) LIKE ?)");
    const q = `%${filters.search.toLowerCase()}%`;
    params.push(q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  params.push(limit);

  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT m.*,
      (SELECT mp.yes_price FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS yes_price,
      (SELECT mp.no_price FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS no_price,
      (SELECT mp.implied_probability FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS implied_probability,
      (SELECT mp.volume_usd FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS volume_usd,
      (SELECT mp.liquidity_usd FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS liquidity_usd
     FROM markets m
     ${where}
     ORDER BY COALESCE(m.fetched_at, m.updated_at) DESC
     LIMIT ?`,
    params
  );

  return rows.map((r) => ({
    id: String(r.id),
    platform: String(r.platform) as MarketPlatform,
    externalId: String(r.external_id),
    slug: String(r.slug),
    title: String(r.title),
    question: String(r.question),
    description: String(r.description || ""),
    category: String(r.category || "Other"),
    status: (r.status as LiveMarket["status"]) || "open",
    resolutionCriteria: String(r.resolution_criteria || ""),
    sourceUrl: r.source_url ? String(r.source_url) : null,
    expirationDate: r.expiration_date ? String(r.expiration_date) : null,
    isLiveSynced: Boolean(r.is_live_synced),
    fetchedAt: r.fetched_at ? String(r.fetched_at) : null,
    yesPrice: r.yes_price !== null && r.yes_price !== undefined ? Number(r.yes_price) : null,
    noPrice: r.no_price !== null && r.no_price !== undefined ? Number(r.no_price) : null,
    impliedProbability:
      r.implied_probability !== null && r.implied_probability !== undefined
        ? Number(r.implied_probability)
        : null,
    volumeUsd:
      r.volume_usd !== null && r.volume_usd !== undefined ? Number(r.volume_usd) : null,
    liquidityUsd:
      r.liquidity_usd !== null && r.liquidity_usd !== undefined
        ? Number(r.liquidity_usd)
        : null,
  }));
}

export async function getMarketByIdOrSlug(idOrSlug: string): Promise<{
  market: LiveMarket;
  history: MarketHistoryPoint[];
} | null> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data: m } = await admin
      .from("markets")
      .select("*")
      .or(`id.eq.${idOrSlug},slug.eq.${idOrSlug}`)
      .maybeSingle();
    if (!m) return null;

    const { data: price } = await admin
      .from("market_prices")
      .select("*")
      .eq("market_id", m.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: hist } = await admin
      .from("market_history")
      .select("*")
      .eq("market_id", m.id)
      .order("recorded_at", { ascending: true })
      .limit(100);

    return {
      market: {
        id: m.id,
        platform: m.platform,
        externalId: m.external_id,
        slug: m.slug,
        title: m.title,
        question: m.question,
        description: m.description,
        category: m.category,
        status: m.status,
        resolutionCriteria: m.resolution_criteria,
        sourceUrl: m.source_url,
        expirationDate: m.expiration_date,
        isLiveSynced: Boolean(m.is_live_synced),
        fetchedAt: m.fetched_at,
        yesPrice: price?.yes_price ?? null,
        noPrice: price?.no_price ?? null,
        impliedProbability: price?.implied_probability ?? null,
        volumeUsd: price?.volume_usd ?? null,
        liquidityUsd: price?.liquidity_usd ?? null,
      },
      history: (hist ?? []).map((h) => ({
        recordedAt: h.recorded_at,
        yesPrice: Number(h.yes_price),
        noPrice: Number(h.no_price),
        impliedProbability: Number(h.implied_probability),
        volumeUsd: h.volume_usd !== null ? Number(h.volume_usd) : null,
      })),
    };
  }

  const db = await getLocalDb();
  const r = queryOne<Record<string, unknown>>(
    db,
    `SELECT m.*,
      (SELECT mp.yes_price FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS yes_price,
      (SELECT mp.no_price FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS no_price,
      (SELECT mp.implied_probability FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS implied_probability,
      (SELECT mp.volume_usd FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS volume_usd,
      (SELECT mp.liquidity_usd FROM market_prices mp WHERE mp.market_id = m.id ORDER BY mp.recorded_at DESC LIMIT 1) AS liquidity_usd
     FROM markets m
     WHERE m.id = ? OR m.slug = ?
     LIMIT 1`,
    [idOrSlug, idOrSlug]
  );

  if (!r) return null;

  const historyRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT recorded_at, yes_price, no_price, implied_probability, volume_usd
     FROM market_history
     WHERE market_id = ?
     ORDER BY recorded_at ASC
     LIMIT 100`,
    [String(r.id)]
  );

  return {
    market: {
      id: String(r.id),
      platform: String(r.platform) as MarketPlatform,
      externalId: String(r.external_id),
      slug: String(r.slug),
      title: String(r.title),
      question: String(r.question),
      description: String(r.description || ""),
      category: String(r.category || "Other"),
      status: (r.status as LiveMarket["status"]) || "open",
      resolutionCriteria: String(r.resolution_criteria || ""),
      sourceUrl: r.source_url ? String(r.source_url) : null,
      expirationDate: r.expiration_date ? String(r.expiration_date) : null,
      isLiveSynced: Boolean(r.is_live_synced),
      fetchedAt: r.fetched_at ? String(r.fetched_at) : null,
      yesPrice: r.yes_price !== null && r.yes_price !== undefined ? Number(r.yes_price) : null,
      noPrice: r.no_price !== null && r.no_price !== undefined ? Number(r.no_price) : null,
      impliedProbability:
        r.implied_probability !== null && r.implied_probability !== undefined
          ? Number(r.implied_probability)
          : null,
      volumeUsd:
        r.volume_usd !== null && r.volume_usd !== undefined ? Number(r.volume_usd) : null,
      liquidityUsd:
        r.liquidity_usd !== null && r.liquidity_usd !== undefined
          ? Number(r.liquidity_usd)
          : null,
    },
    history: historyRows.map((h) => ({
      recordedAt: String(h.recorded_at),
      yesPrice: Number(h.yes_price),
      noPrice: Number(h.no_price),
      impliedProbability: Number(h.implied_probability),
      volumeUsd: h.volume_usd !== null && h.volume_usd !== undefined ? Number(h.volume_usd) : null,
    })),
  };
}

export async function toggleSavedMarket(userId: string, marketId: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data: existing } = await admin
      .from("saved_markets")
      .select("id")
      .eq("user_id", userId)
      .eq("market_id", marketId)
      .maybeSingle();

    if (existing) {
      await admin.from("saved_markets").delete().eq("id", existing.id);
      return false;
    }
    await admin.from("saved_markets").insert({
      user_id: userId,
      market_id: marketId,
      created_at: new Date().toISOString(),
    });
    return true;
  }

  const db = await getLocalDb();
  const existing = queryOne<{ id: string }>(
    db,
    "SELECT id FROM saved_markets WHERE user_id = ? AND market_id = ?",
    [userId, marketId]
  );

  if (existing) {
    execAndPersist(db, "DELETE FROM saved_markets WHERE id = ?", [existing.id]);
    return false;
  }

  execAndPersist(
    db,
    "INSERT INTO saved_markets (id, user_id, market_id, notes, created_at) VALUES (?, ?, ?, '', ?)",
    [crypto.randomUUID(), userId, marketId, new Date().toISOString()]
  );
  return true;
}

export async function listUserSavedMarkets(userId: string): Promise<LiveMarket[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("saved_markets")
      .select("market_id")
      .eq("user_id", userId);
    const ids = new Set((data ?? []).map((d) => d.market_id));
    const all = await listStoredMarkets({ limit: 100 });
    return all.filter((m) => ids.has(m.id));
  }

  const db = await getLocalDb();
  const rows = queryAll<{ market_id: string }>(
    db,
    "SELECT market_id FROM saved_markets WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );
  const ids = new Set(rows.map((r) => r.market_id));
  if (ids.size === 0) return [];
  const all = await listStoredMarkets({ limit: 200 });
  return all.filter((m) => ids.has(m.id));
}

export async function recordIntegrationStatus(params: {
  userId?: string | null;
  provider: "polymarket" | "kalshi" | "gemini" | "news" | "stripe";
  status: "connected" | "disconnected" | "error";
  lastError?: string | null;
  config?: Record<string, unknown>;
}) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("integrations").upsert(
      {
        user_id: params.userId ?? null,
        provider: params.provider,
        status: params.status,
        last_checked_at: now,
        last_error: params.lastError ?? null,
        config: params.config ?? {},
        updated_at: now,
      },
      { onConflict: "user_id,provider" }
    );
    return;
  }

  const db = await getLocalDb();
  const existing = queryOne<{ id: string }>(
    db,
    params.userId
      ? "SELECT id FROM integrations WHERE user_id = ? AND provider = ?"
      : "SELECT id FROM integrations WHERE user_id IS NULL AND provider = ?",
    params.userId ? [params.userId, params.provider] : [params.provider]
  );

  if (existing) {
    execAndPersist(
      db,
      `UPDATE integrations SET status = ?, last_checked_at = ?, last_error = ?, config = ?, updated_at = ? WHERE id = ?`,
      [
        params.status,
        now,
        params.lastError ?? null,
        JSON.stringify(params.config ?? {}),
        now,
        existing.id,
      ]
    );
  } else {
    execAndPersist(
      db,
      `INSERT INTO integrations (id, user_id, provider, status, config, last_checked_at, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        params.userId ?? null,
        params.provider,
        params.status,
        JSON.stringify(params.config ?? {}),
        now,
        params.lastError ?? null,
        now,
        now,
      ]
    );
  }
}
