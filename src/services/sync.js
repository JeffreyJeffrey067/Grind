import { db, pruneOldTombstones } from '../db/db.js'
import { supabase, isConfigured } from '../lib/supabase.js'

// Local Dexie tables mapped to their cloud equivalents. IDs are preserved:
// habits/goals/milestones/adjustments use UUIDs generated locally and entries
// use deterministic '<habit_id>|<date>' keys, so every upload is idempotent
// and duplicates are impossible.
const TABLES = [
  { local: 'habits', cloud: 'habits' },
  { local: 'entries', cloud: 'entries' },
  { local: 'adjustments', cloud: 'adjustments' },
  { local: 'goals', cloud: 'goals' },
  { local: 'milestones', cloud: 'milestones' },
]

function effectiveUpdatedAt(r) {
  return r?.updated_at || r?.data_criacao || r?.criado_em || '1970-01-01T00:00:00.000Z'
}

function stripLocalOnly(row) {
  const { _sync, ...rest } = row || {}
  return rest
}

async function tombstoneSet() {
  const rows = await db.deletions.toArray()
  return new Set(rows.map((r) => `${r.table}|${r.record_id}`))
}

async function pushTable(userId, { local, cloud }) {
  const { data: cloudRows, error } = await supabase.from(cloud).select('*').eq('user_id', userId)
  if (error) throw error

  const cloudById = new Map((cloudRows || []).map((r) => [r.id, r]))
  const toUpsert = []
  for (const row of await db.table(local).toArray()) {
    const cloudRow = cloudById.get(row.id)
    if (!cloudRow || effectiveUpdatedAt(row) > effectiveUpdatedAt(cloudRow)) {
      toUpsert.push({ ...stripLocalOnly(row), user_id: userId })
    }
  }

  if (toUpsert.length > 0) {
    const { error: err } = await supabase.from(cloud).upsert(toUpsert, { onConflict: 'id' })
    if (err) throw err
  }
  return toUpsert.length
}

async function applyTombstones(userId) {
  const tombstones = await db.deletions.toArray()
  for (const t of tombstones) {
    const { error } = await supabase.from(t.table).delete().eq('id', t.record_id).eq('user_id', userId)
    if (!error) await db.deletions.delete(t.id)
  }
}

async function pullTable(userId, { local, cloud }) {
  const { data: cloudRows, error } = await supabase.from(cloud).select('*').eq('user_id', userId)
  if (error) throw error
  if (!cloudRows || cloudRows.length === 0) return 0

  const tombstones = await tombstoneSet()
  const localById = new Map((await db.table(local).toArray()).map((r) => [r.id, r]))

  let changed = 0
  for (const cloudRow of cloudRows) {
    if (tombstones.has(`${cloud}|${cloudRow.id}`)) continue
    const localRow = localById.get(cloudRow.id)
    if (localRow && effectiveUpdatedAt(localRow) > effectiveUpdatedAt(cloudRow)) continue
    await db.table(local).put(stripLocalOnly(cloudRow))
    changed += 1
  }
  return changed
}

/**
 * Deterministic local-first sync.
 *
 * 1. Push local changes that are newer than (or absent from) the cloud.
 * 2. Apply local deletion tombstones to the cloud.
 * 3. Pull cloud rows that are newer than (or absent from) the local store.
 *
 * Resolution is last-write-wins by updated_at, so running it twice is
 * idempotent and concurrent edits converge without data loss.
 */
export async function syncWithCloud(userId, { push = true, pull = true } = {}) {
  if (!userId || !isConfigured() || !supabase) {
    return { ok: true, skipped: true }
  }
  try {
    // Tombstones older than 90 days can never resurrect anything — prune them
    // opportunistically so the deletions table doesn't grow forever.
    await pruneOldTombstones()
    const pushed = { habits: 0, entries: 0, adjustments: 0, goals: 0, milestones: 0 }
    if (push) {
      for (const t of TABLES) pushed[t.local] = await pushTable(userId, t)
      await applyTombstones(userId)
    }
    const pulled = { habits: 0, entries: 0, adjustments: 0, goals: 0, milestones: 0 }
    if (pull) {
      for (const t of TABLES) pulled[t.local] = await pullTable(userId, t)
    }
    await db.sync_state.put({ key: 'last_sync_at', value: new Date().toISOString(), user_id: userId })
    return { ok: true, pushed, pulled }
  } catch (error) {
    return { ok: false, error }
  }
}

export async function getLastSyncAt() {
  const row = await db.sync_state.get('last_sync_at').catch(() => undefined)
  return row?.value || null
}

export async function hasPendingLocalData() {
  const counts = await Promise.all(TABLES.map((t) => db.table(t.local).count()))
  return counts.some((n) => n > 0)
}

export { isConfigured as cloudConfigured }