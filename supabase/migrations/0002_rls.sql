-- MarketPilot AI — Row-Level Security Policies

alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_records enable row level security;
alter table public.integrations enable row level security;
alter table public.markets enable row level security;
alter table public.market_prices enable row level security;
alter table public.market_history enable row level security;
alter table public.market_analyses enable row level security;
alter table public.analysis_sources enable row level security;
alter table public.analysis_evidence enable row level security;
alter table public.saved_markets enable row level security;
alter table public.paper_portfolios enable row level security;
alter table public.paper_positions enable row level security;
alter table public.paper_transactions enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.auth_tokens enable row level security;
alter table public.system_config enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

-- Users & Profiles
create policy "Users view own record" on public.users for select using (auth.uid() = id or public.is_admin());
create policy "Profiles self access" on public.profiles for all using (auth.uid() = id or public.is_admin());

-- Subscriptions & Usage
create policy "Subscriptions self select" on public.subscriptions for select using (auth.uid() = user_id or public.is_admin());
create policy "Usage self select" on public.usage_records for select using (auth.uid() = user_id or public.is_admin());

-- Integrations
create policy "Integrations self manage" on public.integrations for all using (auth.uid() = user_id or public.is_admin());

-- Public Markets (read-only for authenticated/anon)
create policy "Markets public read" on public.markets for select using (true);
create policy "Market prices public read" on public.market_prices for select using (true);
create policy "Market history public read" on public.market_history for select using (true);

-- Analyses, Sources, Evidence
create policy "Analyses self manage" on public.market_analyses for all using (auth.uid() = user_id or public.is_admin());
create policy "Sources via analysis owner" on public.analysis_sources for select using (
  exists (select 1 from public.market_analyses ma where ma.id = analysis_id and (ma.user_id = auth.uid() or public.is_admin()))
);
create policy "Evidence via analysis owner" on public.analysis_evidence for select using (
  exists (select 1 from public.market_analyses ma where ma.id = analysis_id and (ma.user_id = auth.uid() or public.is_admin()))
);

-- Saved Markets
create policy "Saved markets self manage" on public.saved_markets for all using (auth.uid() = user_id);

-- Paper Trading
create policy "Paper portfolio self manage" on public.paper_portfolios for all using (auth.uid() = user_id);
create policy "Paper positions self manage" on public.paper_positions for all using (auth.uid() = user_id);
create policy "Paper transactions self select" on public.paper_transactions for select using (auth.uid() = user_id);

-- AI Coach & Notifications
create policy "AI conversations self manage" on public.ai_conversations for all using (auth.uid() = user_id);
create policy "Notifications self manage" on public.notifications for all using (auth.uid() = user_id);

-- Admin only
create policy "Audit logs admin read" on public.audit_logs for select using (public.is_admin());
create policy "System config admin manage" on public.system_config for all using (public.is_admin());
