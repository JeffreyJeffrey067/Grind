import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const migration = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations', '001_init.sql'),
  'utf8',
)

const TABLES = ['profiles', 'user_preferences', 'goals', 'habits', 'entries', 'adjustments', 'milestones']

describe('RLS migration — schema & security', () => {
  it('defines every required table', () => {
    for (const table of TABLES) {
      expect(migration).toContain(`create table if not exists public.${table}`)
    }
  })

  it('enables row level security on every table', () => {
    for (const table of TABLES) {
      expect(migration).toContain(`alter table public.${table} enable row level security`)
    }
  })

  it('creates owner-scoped policies for every table', () => {
    for (const table of TABLES) {
      expect(migration).toMatch(new RegExp(`create policy "[^"]*_select_own" on public\\.${table}`))
      expect(migration).toMatch(new RegExp(`create policy "[^"]*_insert_own" on public\\.${table}`))
      expect(migration).toMatch(new RegExp(`create policy "[^"]*_update_own" on public\\.${table}`))
      expect(migration).toMatch(new RegExp(`create policy "[^"]*_delete_own" on public\\.${table}`))
    }
  })

  it('scopes every policy to the authenticated user (auth.uid)', () => {
    for (const table of TABLES) {
      const section = migration.slice(
        migration.indexOf(`-- ${table === 'user_preferences' ? 'user_preferences' : table}`),
      )
      const policyLines = section.split('\n').filter((l) => /auth\.uid\(\)/.test(l))
      expect(policyLines.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('never references the service role key', () => {
    expect(migration.toLowerCase()).not.toContain('service_role')
  })

  it('auto-creates a profile on signup', () => {
    expect(migration).toContain('handle_new_user')
    expect(migration).toContain('on_auth_user_created')
  })

  it('maintains updated_at on every table via triggers', () => {
    for (const table of TABLES) {
      expect(migration).toContain(`create trigger ${table === 'user_preferences' ? 'prefs' : table}_updated_at`)
    }
  })
})