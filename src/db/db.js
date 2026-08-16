import Dexie from 'dexie'

export const db = new Dexie('grind')

db.version(1).stores({
  habits: 'id, nome, ativo, data_criacao',
  entries: 'id, habit_id, data, completo, [habit_id+data]',
  adjustments: 'id, habit_id, data',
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
  '💪', '🏃', '📖', '💧', '🧘', '😴', '🍎', '✍️', '🏋️',
  '🧠', '🎯', '📈', '🚭', '💊', '🦷', '🚿', '🧹', '📵',
  '🌅', '💻', '🎸', '🥗', '🚶', '⏰',
]

export function newHabitId() {
  return crypto.randomUUID()
}

export async function createHabit({ nome, icone, cor, tipo, meta_atual, unidade, frequencia, passo, dias_sucesso_seguidos, falhas_semana }) {
  const habit = {
    id: newHabitId(),
    nome,
    icone,
    cor,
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

export async function upsertEntry(habit, date, { valor, completo }) {
  const key = entryKey(habit.id, date)
  const existing = await db.entries.where('habit_id').equals(habit.id).and((e) => e.data === date).first()
  if (existing) {
    const patch = {}
    if (valor !== undefined) patch.valor = valor
    if (completo !== undefined) patch.completo = completo
    await db.entries.update(existing.id, patch)
    return { ...existing, ...patch }
  }
  const entry = {
    id: key,
    habit_id: habit.id,
    data: date,
    valor: valor !== undefined ? valor : null,
    completo: completo ?? false,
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