-- MarketPilot AI — Relational PostgreSQL Schema (Supabase-compatible)
-- Covers all 18 core tables plus auth tokens & system config.

create extension if not exists "pgcrypto";

-- 1. users (mirrors auth.users or local auth users)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text,
  email_verified boolean not null default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_suspended boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. profiles
create table if not exists public.profiles (
  id uuid primary key references public.users(id) on delete cascade,
  full_name text not null default '',
  username text unique,
  country text not null default '',
  experience_level text not null default 'Beginner' check (experience_level in ('Beginner', 'Intermediate', 'Advanced')),
  preferred_platforms jsonb not null default '[]'::jsonb,
  interests jsonb not null default '[]'::jsonb,
  research_preferences jsonb not null default '{}'::jsonb,
  onboarding_completed boolean not null default false,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'premium')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled', 'incomplete')),
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. usage_records
create table if not exists public.usage_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  action_type text not null check (action_type in ('vision_extract', 'market_analysis', 'coach_message', 'news_research', 'paper_trade')),
  model_used text,
  tokens_used integer not null default 0,
  latency_ms integer not null default 0,
  status text not null default 'success' check (status in ('success', 'error', 'unconfigured')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. integrations
create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  provider text not null check (provider in ('polymarket', 'kalshi', 'gemini', 'news', 'stripe')),
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'error')),
  config jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);

-- 6. markets
create table if not exists public.markets (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('polymarket', 'kalshi', 'uploaded')),
  external_id text not null,
  slug text not null,
  title text not null,
  question text not null,
  description text not null default '',
  category text not null default 'Other',
  status text not null default 'open' check (status in ('open', 'closed', 'resolved', 'unknown')),
  resolution_criteria text not null default '',
  source_url text,
  expiration_date timestamptz,
  is_live_synced boolean not null default false,
  fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(platform, external_id)
);

-- 7. market_prices
create table if not exists public.market_prices (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.markets(id) on delete cascade,
  yes_price numeric(6,4) check (yes_price >= 0 and yes_price <= 1),
  no_price numeric(6,4) check (no_price >= 0 and no_price <= 1),
  implied_probability numeric(5,2) check (implied_probability >= 0 and implied_probability <= 100),
  volume_usd numeric(16,2),
  liquidity_usd numeric(16,2),
  price_source text not null default 'provider',
  recorded_at timestamptz not null default now()
);

-- 8. market_history
create table if not exists public.market_history (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.markets(id) on delete cascade,
  yes_price numeric(6,4) not null,
  no_price numeric(6,4) not null,
  implied_probability numeric(5,2) not null,
  volume_usd numeric(16,2),
  recorded_at timestamptz not null default now()
);

-- 9. market_analyses
create table if not exists public.market_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  market_id uuid references public.markets(id) on delete set null,
  input_mode text not null check (input_mode in ('screenshot', 'url', 'search', 'provider')),
  screenshot_path text,
  market_title text not null,
  market_question text not null,
  platform text not null default 'unknown',
  category text not null default 'Other',
  yes_price numeric(6,4),
  no_price numeric(6,4),
  market_implied_probability numeric(5,2),
  ai_estimated_probability numeric(5,2),
  recommendation text not null check (recommendation in ('YES', 'NO', 'PASS')),
  confidence_score integer not null check (confidence_score >= 0 and confidence_score <= 100),
  executive_summary text not null default '',
  resolution_notes text not null default '',
  risk_factors jsonb not null default '[]'::jsonb,
  missing_information jsonb not null default '[]'::jsonb,
  pipeline_stages jsonb not null default '[]'::jsonb,
  extracted_payload jsonb not null default '{}'::jsonb,
  model_used text not null default '',
  is_starred boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. analysis_sources
create table if not exists public.analysis_sources (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.market_analyses(id) on delete cascade,
  title text not null,
  url text not null,
  publisher text not null default '',
  published_at text,
  credibility_tier text not null default 'standard' check (credibility_tier in ('high', 'standard', 'unverified')),
  snippet text not null default '',
  created_at timestamptz not null default now()
);

-- 11. analysis_evidence
create table if not exists public.analysis_evidence (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.market_analyses(id) on delete cascade,
  stance text not null check (stance in ('supporting', 'contradicting', 'neutral')),
  claim text not null,
  source_title text not null default '',
  source_url text not null default '',
  freshness text not null default 'recent',
  weight integer not null default 50 check (weight >= 0 and weight <= 100),
  created_at timestamptz not null default now()
);

-- 12. saved_markets
create table if not exists public.saved_markets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  market_id uuid not null references public.markets(id) on delete cascade,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique(user_id, market_id)
);

-- 13. paper_portfolios
create table if not exists public.paper_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  starting_balance numeric(14,2) not null default 10000.00,
  cash_balance numeric(14,2) not null default 10000.00,
  realized_pnl numeric(14,2) not null default 0.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. paper_positions
create table if not exists public.paper_positions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.paper_portfolios(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  market_id uuid references public.markets(id) on delete set null,
  market_title text not null,
  platform text not null default 'polymarket',
  side text not null check (side in ('YES', 'NO')),
  shares numeric(14,4) not null check (shares > 0),
  entry_price numeric(6,4) not null check (entry_price > 0 and entry_price < 1),
  current_price numeric(6,4) not null check (current_price >= 0 and current_price <= 1),
  cost_basis numeric(14,2) not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  realized_pnl numeric(14,2) not null default 0.00,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 15. paper_transactions
create table if not exists public.paper_transactions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.paper_portfolios(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  position_id uuid references public.paper_positions(id) on delete set null,
  market_title text not null,
  action text not null check (action in ('BUY', 'SELL', 'RESET')),
  side text check (side in ('YES', 'NO')),
  shares numeric(14,4) not null default 0,
  price numeric(6,4) not null default 0,
  amount_usd numeric(14,2) not null,
  realized_pnl numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 16. ai_conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  analysis_id uuid references public.market_analyses(id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  topic text not null default 'general',
  model_used text,
  created_at timestamptz not null default now()
);

-- 17. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'system' check (category in ('system', 'analysis', 'paper', 'billing', 'security')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 18. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  action text not null,
  resource_type text not null default 'system',
  resource_id text,
  ip_address text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Auth verification & password reset tokens
create table if not exists public.auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  purpose text not null check (purpose in ('email_verification', 'password_reset')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- System config (Admin configurable settings)
create table if not exists public.system_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_usage_user_created on public.usage_records(user_id, created_at desc);
create index if not exists idx_markets_platform_status on public.markets(platform, status);
create index if not exists idx_market_prices_market on public.market_prices(market_id, recorded_at desc);
create index if not exists idx_market_history_market on public.market_history(market_id, recorded_at asc);
create index if not exists idx_analyses_user_created on public.market_analyses(user_id, created_at desc);
create index if not exists idx_sources_analysis on public.analysis_sources(analysis_id);
create index if not exists idx_evidence_analysis on public.analysis_evidence(analysis_id);
create index if not exists idx_saved_markets_user on public.saved_markets(user_id, created_at desc);
create index if not exists idx_positions_user_status on public.paper_positions(user_id, status);
create index if not exists idx_transactions_user_created on public.paper_transactions(user_id, created_at desc);
create index if not exists idx_conversations_user_created on public.ai_conversations(user_id, created_at asc);
create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
