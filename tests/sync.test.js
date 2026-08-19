import { describe, it, expect, beforeEach, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { db } from '../src/db/db.js'

let configured = true
const cloud = { habits: {}, entries: {}, adjustments: {}, goals: {}, milestones: {} }

const mockSupabase = {
  from(table) {
    const rows = cloud[table]
    return {
      select() {
        return {
          eq: async (col, val) => {
            const list = Object.values(rows).filter((r) => (col === 'user_id' ? r.user_id === val : true))
            return { data: list, error: null }
          },
        }
      },
      upsert: async (items) => {
        for (const item of items) {
          rows[item.id] = { ...item, updated_at: new Date().toISOString() }
        }
        return { error: null }
      },
      delete() {
        const apply = (col, val) => {
          if (col === 'id') delete rows[val]
        }
        return {
          eq: (col, val) => {
            apply(col, val)
            return { eq: (c2, v2) => { apply(c2, v2); return { error: null } }, error: null }
          },
        }
      },
    }
  },
}

vi.mock('../src/lib/supabase.js', () => ({
  supabase: mockSupabase,
  isConfigured: () => configured,
}))

const { syncWithCloud, getLastSyncAt } = await import('../src/services/sync.js')

const habit = (id, updated = '2026-08-01T00:00:00.000Z', over = {}) => ({
  id,
  user_id: 'u1',
  nome: 'Training',
  icone: '💪',
  cor: '#a78bfa',
  categoria: 'BODY',
  tipo: 'binario',
  meta_atual: 1,
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  data_criacao: '2026-08-01T00:00:00.000Z',
  updated_at: updated,
  ...over,
})

const entry = (habitId, date, over = {}) => ({
  id: `${habitId}|${date}`,
  habit_id: habitId,
  data: date,
  valor: 1,
  completo: true,
  nota: null,
  criado_em: '2026-08-01T00:00:00.000Z',
  updated_at: '2026-08-01T00:00:00.000Z',
  ...over,
})

async function reset() {
  configured = true
  for (const key of Object.keys(cloud)) cloud[key] = {}
  await db.transaction('rw', db.habits, db.entries, db.adjustments, db.goals, db.milestones, db.deletions, db.sync_state, async () => {
    await Promise.all([
      db.habits.clear(),
      db.entries.clear(),
      db.adjustments.clear(),
      db.goals.clear(),
      db.milestones.clear(),
      db.deletions.clear(),
      db.sync_state.clear(),
    ])
  })
}

describe('sync push — migration and duplicate prevention', () => {
  beforeEach(reset)

  it('uploads local data to the cloud on first login', async () => {
    await db.habits.add(habit('h1'))
    const res = await syncWithCloud('u1', { pull: false })
    expect(res.ok).toBe(true)
    expect(Object.values(cloud.habits)).toHaveLength(1)
    expect(cloud.habits.h1.nome).toBe('Training')
    expect(cloud.habits.h1.user_id).toBe('u1')
  })

  it('is idempotent — running twice does not duplicate', async () => {
    await db.habits.add(habit('h1'))
    await syncWithCloud('u1', { pull: false })
    await syncWithCloud('u1', { pull: false })
    expect(Object.values(cloud.habits)).toHaveLength(1)
  })

  it('does not duplicate entries with deterministic keys', async () => {
    await db.habits.add(habit('h1'))
    await db.entries.add(entry('h1', '2026-08-10'))
    await syncWithCloud('u1', { pull: false })
    await syncWithCloud('u1', { pull: false })
    expect(Object.values(cloud.entries)).toHaveLength(1)
  })

  it('local changes newer than cloud are pushed (last-write-wins)', async () => {
    await db.habits.add(habit('h1', '2026-08-20T10:00:00.000Z'))
    cloud.habits.h1 = habit('h1', '2026-08-10T10:00:00.000Z', { nome: 'Old name' })
    await syncWithCloud('u1', { pull: false })
    expect(cloud.habits.h1.nome).toBe('Training')
  })

  it('cloud changes newer than local are left alone on push', async () => {
    cloud.habits.h1 = habit('h1', '2026-08-30T10:00:00.000Z', { nome: 'Cloud edit' })
    await db.habits.add(habit('h1', '2026-08-20T10:00:00.000Z'))
    await syncWithCloud('u1', { pull: false })
    expect(cloud.habits.h1.nome).toBe('Cloud edit')
  })
})

describe('sync pull — restore and conflict resolution', () => {
  beforeEach(reset)

  it('restores cloud data into the local store', async () => {
    cloud.habits.h1 = habit('h1', '2026-08-30T10:00:00.000Z')
    await syncWithCloud('u1', { push: false })
    const local = await db.habits.get('h1')
    expect(local).toBeTruthy()
    expect(local.nome).toBe('Training')
  })

  it('keeps the local copy when it is newer than the cloud', async () => {
    await db.habits.add(habit('h1', '2026-08-30T10:00:00.000Z', { nome: 'Local edit' }))
    cloud.habits.h1 = habit('h1', '2026-08-10T10:00:00.000Z', { nome: 'Old' })
    await syncWithCloud('u1', { push: false })
    const local = await db.habits.get('h1')
    expect(local.nome).toBe('Local edit')
  })

  it('does not resurrect records deleted locally (tombstones win)', async () => {
    cloud.habits.h1 = habit('h1')
    await db.deletions.put({ id: 'habits|h1', table: 'habits', record_id: 'h1', deleted_at: new Date().toISOString() })
    await syncWithCloud('u1', { push: false })
    expect(await db.habits.get('h1')).toBeUndefined()
  })
})

describe('sync tombstones — deletions propagate', () => {
  beforeEach(reset)

  it('removes deleted records from the cloud', async () => {
    cloud.habits.h1 = habit('h1')
    await db.deletions.put({ id: 'habits|h1', table: 'habits', record_id: 'h1', deleted_at: new Date().toISOString() })
    await syncWithCloud('u1', { pull: false })
    expect(cloud.habits.h1).toBeUndefined()
  })

  it('clears the tombstone after applying it', async () => {
    cloud.habits.h1 = habit('h1')
    await db.deletions.put({ id: 'habits|h1', table: 'habits', record_id: 'h1', deleted_at: new Date().toISOString() })
    await syncWithCloud('u1', { pull: false })
    expect(await db.deletions.toArray()).toHaveLength(0)
  })
})

describe('sync offline / not configured', () => {
  beforeEach(reset)

  it('skips silently when cloud is not configured', async () => {
    configured = false
    const res = await syncWithCloud('u1')
    expect(res.skipped).toBe(true)
    expect(Object.values(cloud.habits)).toHaveLength(0)
  })

  it('records the last sync time after a successful run', async () => {
    await db.habits.add(habit('h1'))
    await syncWithCloud('u1')
    const last = await getLastSyncAt()
    expect(last).toBeTruthy()
  })
})