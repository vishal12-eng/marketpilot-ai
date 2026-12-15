import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";
import { getAuthSecret } from "@/lib/env";

const BUNDLED_DB_FILE = path.join(process.cwd(), "data", "marketpilot.db");
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DB_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "marketpilot-data")
  : path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "marketpilot.db");

interface GlobalDbState {
  dbPromise?: Promise<Database>;
  dbInstance?: Database;
}

const globalState = globalThis as unknown as { __marketpilotDb?: GlobalDbState };
if (!globalState.__marketpilotDb) {
  globalState.__marketpilotDb = {};
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHash] = stored.split(":");
  if (!salt || !originalHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHash, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export interface SessionPayload {
  userId: string;
  email: string;
  role: "user" | "admin";
  fullName?: string;
  onboardingCompleted?: boolean;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const data = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(data)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function createSchema(db: Database) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL DEFAULT 'user',
      is_suspended INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL DEFAULT '',
      username TEXT UNIQUE,
      country TEXT NOT NULL DEFAULT '',
      experience_level TEXT NOT NULL DEFAULT 'Beginner',
      preferred_platforms TEXT NOT NULL DEFAULT '[]',
      interests TEXT NOT NULL DEFAULT '[]',
      research_preferences TEXT NOT NULL DEFAULT '{}',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      avatar_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'active',
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      current_period_start TEXT,
      current_period_end TEXT,
      cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS usage_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      model_used TEXT,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'success',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disconnected',
      config TEXT NOT NULL DEFAULT '{}',
      last_checked_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, provider)
    );

    CREATE TABLE IF NOT EXISTS markets (
      id TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      external_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      question TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Other',
      status TEXT NOT NULL DEFAULT 'open',
      resolution_criteria TEXT NOT NULL DEFAULT '',
      source_url TEXT,
      expiration_date TEXT,
      is_live_synced INTEGER NOT NULL DEFAULT 0,
      fetched_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(platform, external_id)
    );

    CREATE TABLE IF NOT EXISTS market_prices (
      id TEXT PRIMARY KEY,
      market_id TEXT NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
      yes_price REAL,
      no_price REAL,
      implied_probability REAL,
      volume_usd REAL,
      liquidity_usd REAL,
      price_source TEXT NOT NULL DEFAULT 'provider',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS market_history (
      id TEXT PRIMARY KEY,
      market_id TEXT NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
      yes_price REAL NOT NULL,
      no_price REAL NOT NULL,
      implied_probability REAL NOT NULL,
      volume_usd REAL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS market_analyses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      market_id TEXT REFERENCES markets(id) ON DELETE SET NULL,
      input_mode TEXT NOT NULL,
      screenshot_path TEXT,
      market_title TEXT NOT NULL,
      market_question TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'unknown',
      category TEXT NOT NULL DEFAULT 'Other',
      yes_price REAL,
      no_price REAL,
      market_implied_probability REAL,
      ai_estimated_probability REAL,
      recommendation TEXT NOT NULL,
      confidence_score INTEGER NOT NULL,
      executive_summary TEXT NOT NULL DEFAULT '',
      resolution_notes TEXT NOT NULL DEFAULT '',
      risk_factors TEXT NOT NULL DEFAULT '[]',
      missing_information TEXT NOT NULL DEFAULT '[]',
      pipeline_stages TEXT NOT NULL DEFAULT '[]',
      extracted_payload TEXT NOT NULL DEFAULT '{}',
      model_used TEXT NOT NULL DEFAULT '',
      is_starred INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analysis_sources (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL REFERENCES market_analyses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      publisher TEXT NOT NULL DEFAULT '',
      published_at TEXT,
      credibility_tier TEXT NOT NULL DEFAULT 'standard',
      snippet TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analysis_evidence (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL REFERENCES market_analyses(id) ON DELETE CASCADE,
      stance TEXT NOT NULL,
      claim TEXT NOT NULL,
      source_title TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      freshness TEXT NOT NULL DEFAULT 'recent',
      weight INTEGER NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_markets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      market_id TEXT NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, market_id)
    );

    CREATE TABLE IF NOT EXISTS paper_portfolios (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      starting_balance REAL NOT NULL DEFAULT 10000.0,
      cash_balance REAL NOT NULL DEFAULT 10000.0,
      realized_pnl REAL NOT NULL DEFAULT 0.0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS paper_positions (
      id TEXT PRIMARY KEY,
      portfolio_id TEXT NOT NULL REFERENCES paper_portfolios(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      market_id TEXT REFERENCES markets(id) ON DELETE SET NULL,
      market_title TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'polymarket',
      side TEXT NOT NULL,
      shares REAL NOT NULL,
      entry_price REAL NOT NULL,
      current_price REAL NOT NULL,
      cost_basis REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      realized_pnl REAL NOT NULL DEFAULT 0.0,
      opened_at TEXT NOT NULL,
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS paper_transactions (
      id TEXT PRIMARY KEY,
      portfolio_id TEXT NOT NULL REFERENCES paper_portfolios(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      position_id TEXT REFERENCES paper_positions(id) ON DELETE SET NULL,
      market_title TEXT NOT NULL,
      action TEXT NOT NULL,
      side TEXT,
      shares REAL NOT NULL DEFAULT 0,
      price REAL NOT NULL DEFAULT 0,
      amount_usd REAL NOT NULL,
      realized_pnl REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      analysis_id TEXT REFERENCES market_analyses(id) ON DELETE SET NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT 'general',
      model_used TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'system',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL DEFAULT 'system',
      resource_id TEXT,
      ip_address TEXT,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      purpose TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '{}',
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_usage_user_created ON usage_records(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_markets_platform ON markets(platform, status);
    CREATE INDEX IF NOT EXISTS idx_analyses_user ON market_analyses(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_markets(user_id);
    CREATE INDEX IF NOT EXISTS idx_positions_user ON paper_positions(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);
}

function bootstrapSystemDefaults(db: Database) {
  const now = new Date().toISOString();
  const adminEmail = (
    process.env.LOCAL_ADMIN_EMAIL || "admin@marketpilot.ai"
  ).toLowerCase();
  const adminPassword =
    process.env.LOCAL_ADMIN_PASSWORD || "MarketPilotAdmin!2026";

  const existingAdmin = db.exec(
    "SELECT id FROM users WHERE email = ?",
    [adminEmail]
  );
  let adminId = existingAdmin[0]?.values?.[0]?.[0] as string | undefined;

  if (!adminId) {
    adminId = crypto.randomUUID();
    db.run(
      `INSERT INTO users (id, email, password_hash, email_verified, role, is_suspended, created_at, updated_at)
       VALUES (?, ?, ?, 1, 'admin', 0, ?, ?)`,
      [adminId, adminEmail, hashPassword(adminPassword), now, now]
    );
    db.run(
      `INSERT INTO profiles (id, full_name, username, country, experience_level, preferred_platforms, interests, research_preferences, onboarding_completed, created_at, updated_at)
       VALUES (?, 'MarketPilot Admin', 'marketpilot_admin', 'United States', 'Advanced', '["Polymarket","Kalshi"]', '["Economics","Finance","Technology"]', '{"focus":"data-heavy"}', 1, ?, ?)`,
      [adminId, now, now]
    );
    db.run(
      `INSERT INTO subscriptions (id, user_id, plan, status, created_at, updated_at)
       VALUES (?, ?, 'premium', 'active', ?, ?)`,
      [crypto.randomUUID(), adminId, now, now]
    );
    db.run(
      `INSERT INTO paper_portfolios (id, user_id, starting_balance, cash_balance, realized_pnl, created_at, updated_at)
       VALUES (?, ?, 10000.0, 10000.0, 0.0, ?, ?)`,
      [crypto.randomUUID(), adminId, now, now]
    );
  }

  const defaultConfigs: Array<[string, Record<string, unknown>]> = [
    [
      "ai_guardrails",
      {
        requireEvidenceForCall: true,
        minimumSourcesForDirectional: 2,
        defaultPassBelowConfidence: 55,
      },
    ],
    [
      "rate_limits",
      {
        analysesPerMinute: 6,
        uploadsPerMinute: 8,
        coachMessagesPerMinute: 15,
      },
    ],
    [
      "pricing_display",
      {
        proMonthlyUsd: Number(process.env.NEXT_PUBLIC_PLAN_PRO_PRICE || 29),
        premiumMonthlyUsd: Number(process.env.NEXT_PUBLIC_PLAN_PREMIUM_PRICE || 79),
      },
    ],
  ];

  for (const [key, val] of defaultConfigs) {
    db.run(
      `INSERT OR IGNORE INTO system_config (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)`,
      [key, JSON.stringify(val), adminId, now]
    );
  }
}

export function persistDb(db: Database) {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const data = db.export();
    fs.writeFileSync(DB_FILE, Buffer.from(data));
  } catch {
    // Ephemeral serverless directory fallback
  }
}

export async function getLocalDb(): Promise<Database> {
  if (globalState.__marketpilotDb?.dbInstance) {
    return globalState.__marketpilotDb.dbInstance;
  }

  if (!globalState.__marketpilotDb?.dbPromise) {
    globalState.__marketpilotDb!.dbPromise = (async () => {
      const wasmPath = path.join(
        process.cwd(),
        "node_modules",
        "sql.js",
        "dist",
        "sql-wasm.wasm"
      );
      const SQL = await initSqlJs({
        locateFile: () => wasmPath,
      });

      let fileBytes: Uint8Array | null = null;
      if (fs.existsSync(DB_FILE)) {
        fileBytes = new Uint8Array(fs.readFileSync(DB_FILE));
      } else if (IS_SERVERLESS && fs.existsSync(BUNDLED_DB_FILE)) {
        fileBytes = new Uint8Array(fs.readFileSync(BUNDLED_DB_FILE));
      }

      const db = fileBytes ? new SQL.Database(fileBytes) : new SQL.Database();
      createSchema(db);
      bootstrapSystemDefaults(db);
      persistDb(db);
      globalState.__marketpilotDb!.dbInstance = db;
      return db;
    })();
  }

  return globalState.__marketpilotDb!.dbPromise!;
}

export function queryAll<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows[0] ?? null;
}

export function execAndPersist(
  db: Database,
  sql: string,
  params: SqlValue[] = []
) {
  db.run(sql, params);
  persistDb(db);
}
