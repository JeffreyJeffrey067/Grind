-- ============================================================================
-- Migration 002 — Web Push delivery
--
-- Stores Web Push subscriptions so the send-push Edge Function can deliver
-- reminders when the app is closed (required on iOS, where the browser never
-- wakes a closed web app on its own). Every row is owned by exactly one user;
-- RLS keeps users isolated exactly like migration 001.
-- ============================================================================

create table if not exists public.push_subscriptions (
  -- base64url of the subscription endpoint — idempotent upserts per device.
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null, -- subscription.keys.p256dh
  auth text not null, -- subscription.keys.auth
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- push_log — one row per delivered push per day/kind, so the scheduled sender
-- can guarantee fire-once semantics even across cron restarts.
-- ---------------------------------------------------------------------------
create table if not exists public.push_log (
  id text primary key, -- '<user_id>|<YYYY-MM-DD>|<kind>'
  user_id uuid not null references public.profiles (id) on delete cascade,
  data text not null,
  kind text not null,
  created_at timestamptz not null default now(),
  unique (user_id, data, kind)
);

create index if not exists push_log_user_idx on public.push_log (user_id);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

alter table public.push_subscriptions enable row level security;
alter table public.push_log enable row level security;

-- push_subscriptions: a user manages only their own device registrations.
drop policy if exists "push_subs_select_own" on public.push_subscriptions;
create policy "push_subs_select_own" on public.push_subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "push_subs_insert_own" on public.push_subscriptions;
create policy "push_subs_insert_own" on public.push_subscriptions
  for insert with check (auth.uid() = user_id);

drop policy if exists "push_subs_update_own" on public.push_subscriptions;
create policy "push_subs_update_own" on public.push_subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "push_subs_delete_own" on public.push_subscriptions;
create policy "push_subs_delete_own" on public.push_subscriptions
  for delete using (auth.uid() = user_id);

-- push_log: written by the service role (Edge Function) only; users may read
-- their own history for debugging/diagnostics.
drop policy if exists "push_log_select_own" on public.push_log;
create policy "push_log_select_own" on public.push_log
  for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
drop trigger if exists push_subscriptions_updated_at on public.push_subscriptions;
create trigger push_subscriptions_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();
