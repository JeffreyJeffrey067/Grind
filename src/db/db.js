import Dexie from 'dexie'

export const db = new Dexie('grind')

db.version(1).stores({
  habits: 'id, nome, ativo, data_criacao',
  entries: 'id, habit_id, data, completo, [habit_id+data]',
  adjustments: 'id, habit_id, data',
})

db.version(2)
  .stores({
    habits: 'id, nome, ativo, data_criacao',
    entries: 'id, habit_id, data, completo, [habit_id+data]',
    adjustments: 'id, habit_id, data',
  })
  .upgrade(async (tx) => {
    await tx.table('habits').toCollection().modify((h) => {
      if (!h.categoria) h.categoria = 'Geral'
    })
  })

db.version(3)
  .stores({
    habits: 'id, nome, ativo, data_criacao, ordem',
    entries: 'id, habit_id, data, completo, [habit_id+data]',
    adjustments: 'id, habit_id, data',
  })
  .upgrade(async (tx) => {
    let i = 0
    await tx.table('habits').orderBy('data_criacao').each((h) => {
      tx.table('habits').update(h.id, { ordem: i++ })
    })
  })

db.version(4).stores({
  habits: 'id, nome, ativo, data_criacao, ordem, goal_id',
  entries: 'id, habit_id, data, completo, [habit_id+data]',
  adjustments: 'id, habit_id, data',
  goals: 'id, ativo, ordem',
  milestones: 'id, goal_id, ordem',
})

db.version(5).stores({
  habits: 'id, nome, ativo, data_criacao, ordem, goal_id',
  entries: 'id, habit_id, data, completo, [habit_id+data]',
  adjustments: 'id, habit_id, data',
  goals: 'id, ativo, ordem',
  milestones: 'id, goal_id, ordem',
  deletions: 'id, table, record_id, deleted_at',
  sync_state: 'key',
})

const nowIso = () => new Date().toISOString()

async function addTombstone(table, recordId) {
  try {
    await db.deletions.put({
      id: `${table}|${recordId}`,
      table,
      record_id: recordId,
      deleted_at: nowIso(),
    })
  } catch {
    /* ignore */
  }
}

export const HABIT_TYPES = [
  { value: 'binario', label: 'Binário', desc: 'Feito / não feito' },
  { value: 'quantidade', label: 'Quantidade', desc: 'Conta algo (reps, páginas…)' },
  { value: 'duracao', label: 'Duração', desc: 'Tempo (minutos)' },
  { value: 'onetime', label: 'One-time', desc: 'Uma única vez, numa data' },
]

export const PALETTE = [
  '#a3e635', // lime
  '#fb923c', // orange
  '#fb7185', // rose
  '#a78bfa', // violet
  '#38bdf8', // sky
  '#34d399', // emerald
  '#facc15', // yellow
  '#22d3ee', // cyan
]

export const ICONS = [
  '💪', '🏃', '📖', '💧', '🧘', '😴', '🍎', '📝', '🥊',
  '🧠', '🎯', '📈', '🚭', '💊', '🦷', '🚿', '🧹', '📵',
  '🌅', '💻', '🎸', '🥗', '🚶', '⏰',
]

export const CATEGORIAS = ['BODY', 'MONEY', 'HEALTH', 'MIND', 'GERAL']

export function newHabitId() {
  return crypto.randomUUID()
}

export async function createHabit({ nome, icone, cor, tipo, meta_atual, unidade, frequencia, passo, dias_sucesso_seguidos, falhas_semana, categoria, goal_id, data_prazo }) {
  const last = await db.habits.orderBy('ordem').last().catch(() => undefined)
  const ordem = last && typeof last.ordem === 'number' ? last.ordem + 1 : 0
  const isOneTime = tipo === 'onetime'
  const habit = {
    id: newHabitId(),
    nome,
    icone,
    cor: cor || '#a78bfa',
    categoria: categoria && categoria.trim() ? categoria.trim() : 'Geral',
    ordem,
    tipo,
    unidade: unidade || '',
    meta_atual: tipo === 'binario' || isOneTime ? 1 : Math.max(1, Number(meta_atual) || 1),
    passo: passo != null && passo !== '' ? Number(passo) : tipo === 'duracao' ? 5 : 1,
    frequencia: isOneTime ? null : frequencia || 'diaria',
    dias_sucesso_seguidos: Number(dias_sucesso_seguidos) || 7,
    falhas_semana: Number(falhas_semana) || 2,
    data_criacao: nowIso(),
    ativo: true,
    goal_id: goal_id || null,
    data_prazo: isOneTime ? data_prazo || null : null,
    updated_at: nowIso(),
  }
  const id = await db.habits.add(habit)
  return { ...habit, id }
}

export async function updateHabit(id, patch) {
  await db.habits.update(id, { ...patch, updated_at: nowIso() })
}

export async function deleteHabit(id) {
  // Entries and adjustments are deleted with the habit AND recorded as
  // tombstones — without them, cloud sync pulls the rows right back (local
  // deletion followed by a cloud row that is "newer" than nothing) and deleted
  // habits resurrect themselves on the next sync.
  await db.transaction('rw', db.habits, db.entries, db.adjustments, db.deletions, async () => {
    const entryIds = await db.entries.where('habit_id').equals(id).primaryKeys()
    await db.habits.delete(id)
    await db.entries.where('habit_id').equals(id).delete()
    await db.adjustments.where('habit_id').equals(id).delete()
    await addTombstone('habits', id)
    for (const entryId of entryIds) {
      // eslint-disable-next-line no-await-in-loop
      await addTombstone('entries', entryId)
    }
  })
}

export async function setHabitActive(id, ativo) {
  await db.habits.update(id, { ativo, updated_at: nowIso() })
}

export function entryKey(habitId, date) {
  return `${habitId}|${date}`
}

export async function getAllHabits() {
  return db.habits.orderBy('data_criacao').toArray()
}

export async function getAllEntries() {
  return db.entries.toArray()
}

export async function getAllAdjustments() {
  return db.adjustments.orderBy('data').reverse().toArray()
}

export async function upsertEntry(habit, date, { valor, completo, nota }) {
  const key = entryKey(habit.id, date)
  const existing = await db.entries.where('habit_id').equals(habit.id).and((e) => e.data === date).first()
  if (existing) {
    const patch = {}
    if (valor !== undefined) patch.valor = valor
    if (completo !== undefined) patch.completo = completo
    if (nota !== undefined) patch.nota = nota
    patch.updated_at = nowIso()
    await db.entries.update(existing.id, patch)
    return { ...existing, ...patch }
  }
  const entry = {
    id: key,
    habit_id: habit.id,
    data: date,
    valor: valor !== undefined ? valor : null,
    completo: completo ?? false,
    nota: nota !== undefined ? nota : null,
    criado_em: nowIso(),
    updated_at: nowIso(),
  }
  await db.entries.add(entry)
  return entry
}

export async function deleteEntry(habitId, date) {
  const existing = await db.entries.where('habit_id').equals(habitId).and((e) => e.data === date).first()
  if (existing) {
    await db.entries.delete(existing.id)
    await addTombstone('entries', existing.id)
  }
}

export async function addAdjustment({ habit_id, data, meta_anterior, meta_nova, motivo }) {
  const id = `${habit_id}|${data}|${Date.now()}`
  const adj = {
    id,
    habit_id,
    data,
    meta_anterior,
    meta_nova,
    motivo,
    automatico: true,
    criado_em: nowIso(),
    updated_at: nowIso(),
  }
  await db.adjustments.add(adj)
  return adj
}

export async function getAllGoals() {
  return db.goals.orderBy('ordem').toArray()
}

export async function createGoal({ nome, descricao, icone, cor, data_prazo, ativo = true, meta_volume }) {
  const last = await db.goals.orderBy('ordem').last().catch(() => undefined)
  const ordem = last && typeof last.ordem === 'number' ? last.ordem + 1 : 0
  const goal = {
    id: newHabitId(),
    nome,
    descricao: descricao || '',
    icone: icone || '🎯',
    cor: cor || '#a78bfa',
    data_criacao: new Date().toISOString(),
    data_prazo: data_prazo || '',
    meta_volume: meta_volume != null && Number(meta_volume) > 0 ? Number(meta_volume) : null,
    ativo,
    ordem,
    updated_at: nowIso(),
  }
  await db.goals.add(goal)
  return goal
}

export async function updateGoal(id, patch) {
  await db.goals.update(id, { ...patch, updated_at: nowIso() })
}

export async function deleteGoal(id) {
  // Same tombstone logic as deleteHabit: milestones must not resurrect from
  // the cloud after a local deletion.
  await db.transaction('rw', db.goals, db.milestones, db.habits, db.deletions, async () => {
    const milestoneIds = await db.milestones.where('goal_id').equals(id).primaryKeys()
    await db.goals.delete(id)
    await db.milestones.where('goal_id').equals(id).delete()
    await db.habits.where('goal_id').equals(id).modify((h) => {
      h.goal_id = null
      h.updated_at = nowIso()
    })
    await addTombstone('goals', id)
    for (const milestoneId of milestoneIds) {
      // eslint-disable-next-line no-await-in-loop
      await addTombstone('milestones', milestoneId)
    }
  })
}

export async function getAllMilestones() {
  return db.milestones.toArray()
}

export async function createMilestone(goalId, nome) {
  const siblings = await db.milestones.where('goal_id').equals(goalId).toArray()
  const m = {
    id: newHabitId(),
    goal_id: goalId,
    nome,
    ordem: siblings.length,
    completo: false,
    data_conclusao: null,
    updated_at: nowIso(),
  }
  await db.milestones.add(m)
  return m
}

export async function updateMilestone(id, patch) {
  await db.milestones.update(id, { ...patch, updated_at: nowIso() })
}

export async function deleteMilestone(id) {
  await db.milestones.delete(id)
  await addTombstone('milestones', id)
}

/**
 * Tombstones pile up forever unless pruned. Cloud rows that are older than
 * CUT (and were already deleted) can never legitimately return: a resurrection
 * requires the cloud row to be newer than the deletion, and that window is
 * measured in minutes (the next sync), not months.
 */
export async function pruneOldTombstones() {
  const CUT = 90 * 24 * 60 * 60 * 1000 // 90 days
  const cutoff = new Date(Date.now() - CUT).toISOString()
  try {
    await db.deletions.where('deleted_at').below(cutoff).delete()
  } catch {
    /* best effort — worst case tombstones accumulate */
  }
}

export async function exportData() {
  const [habits, entries, adjustments, goals, milestones] = await Promise.all([
    db.habits.toArray(),
    db.entries.toArray(),
    db.adjustments.toArray(),
    db.goals.toArray(),
    db.milestones.toArray(),
  ])
  return {
    app: 'grind',
    version: 4,
    exportedAt: new Date().toISOString(),
    habits,
    entries,
    adjustments,
    goals,
    milestones,
  }
}

export async function importData(payload) {
  if (!payload || !Array.isArray(payload.habits) || !Array.isArray(payload.entries) || !Array.isArray(payload.adjustments)) {
    throw new Error('Formato inválido: falta habits/entries/adjustments')
  }
  const habits = payload.habits.map((h) => ({ ...h, ativo: h.ativo !== false, ordem: typeof h.ordem === 'number' ? h.ordem : 0 }))
  const entries = payload.entries.map((e) => ({
    ...e,
    nota: e.nota !== undefined ? e.nota : null,
  }))
  const adjustments = payload.adjustments.map((a) => ({ ...a }))
  const goals = Array.isArray(payload.goals) ? payload.goals.map((g) => ({ ...g })) : []
  const milestones = Array.isArray(payload.milestones) ? payload.milestones.map((m) => ({ ...m })) : []
  await db.transaction('rw', db.habits, db.entries, db.adjustments, db.goals, db.milestones, db.deletions, async () => {
    await db.habits.clear()
    await db.entries.clear()
    await db.adjustments.clear()
    await db.goals.clear()
    await db.milestones.clear()
    await db.habits.bulkAdd(habits)
    await db.entries.bulkAdd(entries)
    await db.adjustments.bulkAdd(adjustments)
    if (goals.length) await db.goals.bulkAdd(goals)
    if (milestones.length) await db.milestones.bulkAdd(milestones)
    // The imported state IS the truth now. Old tombstones would silently
    // delete restored rows from the cloud on the next sync.
    await db.deletions.clear()
  })
  return { habits, entries, adjustments, goals, milestones }
}