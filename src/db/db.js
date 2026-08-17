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

export const HABIT_TYPES = [
  { value: 'binario', label: 'Binário', desc: 'Feito / não feito' },
  { value: 'quantidade', label: 'Quantidade', desc: 'Conta algo (reps, páginas…)' },
  { value: 'duracao', label: 'Duração', desc: 'Tempo (minutos)' },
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

export async function createHabit({ nome, icone, cor, tipo, meta_atual, unidade, frequencia, passo, dias_sucesso_seguidos, falhas_semana, categoria }) {
  const last = await db.habits.orderBy('ordem').last().catch(() => undefined)
  const ordem = last && typeof last.ordem === 'number' ? last.ordem + 1 : 0
  const habit = {
    id: newHabitId(),
    nome,
    icone,
    cor: cor || '#a78bfa',
    categoria: categoria && categoria.trim() ? categoria.trim() : 'Geral',
    ordem,
    tipo,
    unidade: unidade || '',
    meta_atual: tipo === 'binario' ? 1 : Math.max(1, Number(meta_atual) || 1),
    passo: passo != null && passo !== '' ? Number(passo) : tipo === 'duracao' ? 5 : 1,
    frequencia: frequencia || 'diaria',
    dias_sucesso_seguidos: Number(dias_sucesso_seguidos) || 7,
    falhas_semana: Number(falhas_semana) || 2,
    data_criacao: new Date().toISOString(),
    ativo: true,
  }
  const id = await db.habits.add(habit)
  return { ...habit, id }
}

export async function updateHabit(id, patch) {
  await db.habits.update(id, patch)
}

export async function deleteHabit(id) {
  await db.transaction('rw', db.habits, db.entries, db.adjustments, async () => {
    await db.habits.delete(id)
    await db.entries.where('habit_id').equals(id).delete()
    await db.adjustments.where('habit_id').equals(id).delete()
  })
}

export async function setHabitActive(id, ativo) {
  await db.habits.update(id, { ativo })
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
    criado_em: new Date().toISOString(),
  }
  await db.entries.add(entry)
  return entry
}

export async function deleteEntry(habitId, date) {
  const existing = await db.entries.where('habit_id').equals(habitId).and((e) => e.data === date).first()
  if (existing) await db.entries.delete(existing.id)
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
    criado_em: new Date().toISOString(),
  }
  await db.adjustments.add(adj)
  return adj
}

export async function exportData() {
  const [habits, entries, adjustments] = await Promise.all([
    db.habits.toArray(),
    db.entries.toArray(),
    db.adjustments.toArray(),
  ])
  return {
    app: 'grind',
    version: 3,
    exportedAt: new Date().toISOString(),
    habits,
    entries,
    adjustments,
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
  await db.transaction('rw', db.habits, db.entries, db.adjustments, async () => {
    await db.habits.clear()
    await db.entries.clear()
    await db.adjustments.clear()
    await db.habits.bulkAdd(habits)
    await db.entries.bulkAdd(entries)
    await db.adjustments.bulkAdd(adjustments)
  })
  return { habits, entries, adjustments }
}