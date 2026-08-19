-- ============================================================================
-- Grind Cloud schema — migration 001
-- Users own every row they create. Row Level Security is mandatory and every
-- policy is scoped to auth.uid().
--
-- NOTE: never run this with the service role key from a client. Only the anon
-- key is exposed to the frontend, and it can only read/write the user's own rows.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- profiles
-- One row per authenticated user. Created automatically on signup by the
-- handle_new_user trigger.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- user_preferences
-- One row per user. Holds the daily mantra, timezone and reminder settings.
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  mantra text,
  timezone text,
  reminder_time text,
  notifications_enabled boolean not null default false,
  daily_reminder boolean not null default true,
  streak_warnings boolean not null default true,
  overload_reminders boolean not null default true,
  lang text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- goals
-- ---------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  nome text not null,
  descricao text not null default '',
  icone text not null default '🎯',
  cor text not null default '#a78bfa',
  data_prazo text,
  meta_volume numeric,
  ativo boolean not null default true,
  ordem integer not null default 0,
  data_criacao text not null default to_char(now(), 'YYYY-MM-DD'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goals_user_idx on public.goals (user_id);

-- ---------------------------------------------------------------------------
-- habits
-- ---------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  nome text not null,
  icone text not null default '💪',
  cor text not null default '#a78bfa',
  categoria text not null default 'Geral',
  tipo text not null default 'binario'
    check (tipo in ('binario', 'quantidade', 'duracao', 'onetime')),
  unidade text not null default '',
  meta_atual numeric not null default 1,
  passo numeric not null default 1,
  frequencia jsonb not null default '"diaria"'::jsonb,
  dias_sucesso_seguidos integer not null default 7,
  falhas_semana integer not null default 2,
  data_prazo text,
  descida_recusada text,
  ativo boolean not null default true,
  ordem integer not null default 0,
  data_criacao text not null default to_char(now(), 'YYYY-MM-DD'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_idx on public.habits (user_id);
create index if not exists habits_goal_idx on public.habits (goal_id);

-- ---------------------------------------------------------------------------
-- entries — the historical progress data (source of truth for streaks,
-- volume and trends). Derived values are NOT stored; they are computed from
-- these rows in the app.
-- id is deterministic: '<habit_id>|<date>' so uploads are idempotent.
-- ---------------------------------------------------------------------------
create table if not exists public.entries (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  data text not null,
  valor numeric,
  completo boolean not null default false,
  nota text,
  criado_em text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, data)
);

create index if not exists entries_user_idx on public.entries (user_id);
create index if not exists entries_habit_idx on public.entries (habit_id);

-- ---------------------------------------------------------------------------
-- adjustments — progressive overload history
-- ---------------------------------------------------------------------------
create table if not exists public.adjustments (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  data text not null,
  meta_anterior numeric,
  meta_nova numeric,
  motivo text,
  automatico boolean not null default true,
  criado_em text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists adjustments_user_idx on public.adjustments (user_id);
create index if not exists adjustments_habit_idx on public.adjustments (habit_id);

-- ---------------------------------------------------------------------------
-- milestones — goal checkpoints
-- ---------------------------------------------------------------------------
create table if not exists public.milestones (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  nome text not null,
  ordem integer not null default 0,
  completo boolean not null default false,
  data_conclusao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists milestones_user_idx on public.milestones (user_id);
create index if not exists milestones_goal_idx on public.milestones (goal_id);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.goals enable row level security;
alter table public.habits enable row level security;
alter table public.entries enable row level security;
alter table public.adjustments enable row level security;
alter table public.milestones enable row level security;

-- profiles: a user can select/update their own profile only.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- A user may self-heal a missing profile row, but only for their own id.
-- Normal creation happens via the handle_new_user trigger (security definer).
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- user_preferences
drop policy if exists "prefs_select_own" on public.user_preferences;
create policy "prefs_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);

drop policy if exists "prefs_insert_own" on public.user_preferences;
create policy "prefs_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);

drop policy if exists "prefs_update_own" on public.user_preferences;
create policy "prefs_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "prefs_delete_own" on public.user_preferences;
create policy "prefs_delete_own" on public.user_preferences
  for delete using (auth.uid() = user_id);

-- goals
drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals
  for select using (auth.uid() = user_id);

drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals
  for insert with check (auth.uid() = user_id);

drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals
  for delete using (auth.uid() = user_id);

-- habits
drop policy if exists "habits_select_own" on public.habits;
create policy "habits_select_own" on public.habits
  for select using (auth.uid() = user_id);

drop policy if exists "habits_insert_own" on public.habits;
create policy "habits_insert_own" on public.habits
  for insert with check (auth.uid() = user_id);

drop policy if exists "habits_update_own" on public.habits;
create policy "habits_update_own" on public.habits
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "habits_delete_own" on public.habits;
create policy "habits_delete_own" on public.habits
  for delete using (auth.uid() = user_id);

-- entries
drop policy if exists "entries_select_own" on public.entries;
create policy "entries_select_own" on public.entries
  for select using (auth.uid() = user_id);

drop policy if exists "entries_insert_own" on public.entries;
create policy "entries_insert_own" on public.entries
  for insert with check (auth.uid() = user_id);

drop policy if exists "entries_update_own" on public.entries;
create policy "entries_update_own" on public.entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "entries_delete_own" on public.entries;
create policy "entries_delete_own" on public.entries
  for delete using (auth.uid() = user_id);

-- adjustments
drop policy if exists "adjustments_select_own" on public.adjustments;
create policy "adjustments_select_own" on public.adjustments
  for select using (auth.uid() = user_id);

drop policy if exists "adjustments_insert_own" on public.adjustments;
create policy "adjustments_insert_own" on public.adjustments
  for insert with check (auth.uid() = user_id);

drop policy if exists "adjustments_update_own" on public.adjustments;
create policy "adjustments_update_own" on public.adjustments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "adjustments_delete_own" on public.adjustments;
create policy "adjustments_delete_own" on public.adjustments
  for delete using (auth.uid() = user_id);

-- milestones
drop policy if exists "milestones_select_own" on public.milestones;
create policy "milestones_select_own" on public.milestones
  for select using (auth.uid() = user_id);

drop policy if exists "milestones_insert_own" on public.milestones;
create policy "milestones_insert_own" on public.milestones
  for insert with check (auth.uid() = user_id);

drop policy if exists "milestones_update_own" on public.milestones;
create policy "milestones_update_own" on public.milestones
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "milestones_delete_own" on public.milestones;
create policy "milestones_delete_own" on public.milestones
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Keep updated_at in sync on every change.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists prefs_updated_at on public.user_preferences;
create trigger prefs_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists goals_updated_at on public.goals;
create trigger goals_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

drop trigger if exists habits_updated_at on public.habits;
create trigger habits_updated_at before update on public.habits
  for each row execute function public.set_updated_at();

drop trigger if exists entries_updated_at on public.entries;
create trigger entries_updated_at before update on public.entries
  for each row execute function public.set_updated_at();

drop trigger if exists adjustments_updated_at on public.adjustments;
create trigger adjustments_updated_at before update on public.adjustments
  for each row execute function public.set_updated_at();

drop trigger if exists milestones_updated_at on public.milestones;
create trigger milestones_updated_at before update on public.milestones
  for each row execute function public.set_updated_at();

-- Create a profile automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, onboarding_completed)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();