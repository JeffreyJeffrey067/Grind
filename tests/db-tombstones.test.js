import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import {
  db,
  createHabit,
  deleteHabit,
  upsertEntry,
  createGoal,
  createMilestone,
  deleteGoal,
  importData,
} from '../src/db/db.js'

// Regression: deleting a habit locally must tombstone its entries too.
// Without those tombstones, cloud sync pulled the just-deleted rows straight
// back (a cloud row is always "newer" than nothing) and deleted habits
// resurrected their entries forever.

beforeEach(async () => {
  await db.transaction('rw', db.habits, db.entries, db.adjustments, db.goals, db.milestones, db.deletions, async () => {
    await db.habits.clear()
    await db.entries.clear()
    await db.adjustments.clear()
    await db.goals.clear()
    await db.milestones.clear()
    await db.deletions.clear()
  })
})

describe('deleteHabit tombstones', () => {
  it('records tombstones for the habit AND its entries', async () => {
    const habit = await createHabit({ nome: 'Push-ups', tipo: 'quantidade', meta_atual: 20 })
    await upsertEntry(habit, '2026-10-01', { valor: 20, completo: true })
    await upsertEntry(habit, '2026-10-02', { valor: 10, completo: false })

    await deleteHabit(habit.id)

    const tombstones = await db.deletions.toArray()
    const tables = tombstones.map((t) => t.table)
    expect(tombstones.length).toBe(3) // 1 habit + 2 entries
    expect(tables.filter((t) => t === 'habits').length).toBe(1)
    expect(tables.filter((t) => t === 'entries').length).toBe(2)

    const entryKeys = tombstones.filter((t) => t.table === 'entries').map((t) => t.record_id)
    expect(entryKeys).toContain(`${habit.id}|2026-10-01`)
    expect(entryKeys).toContain(`${habit.id}|2026-10-02`)

    expect(await db.entries.count()).toBe(0)
    expect(await db.habits.count()).toBe(0)
  })

  it('works when the habit has no entries at all', async () => {
    const habit = await createHabit({ nome: 'Empty', tipo: 'binario', meta_atual: 1 })
    await deleteHabit(habit.id)
    const tombstones = await db.deletions.toArray()
    expect(tombstones.length).toBe(1)
    expect(tombstones[0].table).toBe('habits')
  })
})

describe('deleteGoal tombstones', () => {
  it('records tombstones for the goal AND its milestones', async () => {
    const goal = await createGoal({ nome: 'Marathon' })
    await createMilestone(goal.id, 'Run 10k')
    await createMilestone(goal.id, 'Run 21k')

    await deleteGoal(goal.id)

    const tombstones = await db.deletions.toArray()
    const tables = tombstones.map((t) => t.table)
    expect(tombstones.length).toBe(3) // 1 goal + 2 milestones
    expect(tables.filter((t) => t === 'goals').length).toBe(1)
    expect(tables.filter((t) => t === 'milestones').length).toBe(2)
    expect(await db.milestones.count()).toBe(0)
  })
})

describe('importData tombstone hygiene', () => {
  it('clears stale tombstones so restored rows are not re-deleted by sync', async () => {
    const habit = await createHabit({ nome: 'To delete', tipo: 'binario', meta_atual: 1 })
    await deleteHabit(habit.id)
    expect((await db.deletions.toArray()).length).toBeGreaterThan(0)

    await importData({
      app: 'grind',
      version: 4,
      habits: [habit],
      entries: [],
      adjustments: [],
      goals: [],
      milestones: [],
    })

    expect(await db.deletions.count()).toBe(0)
    expect(await db.habits.count()).toBe(1)
  })
})
