import Dexie from 'dexie'
import { normalizeMinimumVersion, normalizeHabitRecord, normalizeEntryRecord } from '../logic/minimum.js'

export const db = new Dexie('grind')

// Simplified schema: habits, entries and adjustments only. Older local data
// (goals, milestones, tombstones, sync state) is discarded — it can be deleted.
db.version(6).stores({
  habits: 'id, nome, ativo, data_criacao, ordem',
  entries: 'id, habit_id, data, completo, [habit_id+data]',
  adjustments: 'id, habit_id, data',
})

const nowIso = () => new Date().toISOString()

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

export function newHabitId() {
  return crypto.randomUUID()
}

export async function createHabit({ nome, icone, cor, tipo, meta_atual, unidade, frequencia, passo, dias_sucesso_seguidos, falhas_semana, data_prazo, versao_minima }) {
  const last = await db.habits.orderBy('ordem').last().catch(() => undefined)
  const ordem = last && typeof last.ordem === 'number' ? last.ordem + 1 : 0
  const isOneTime = tipo === 'onetime'
  const habit = {
    id: newHabitId(),
    nome,
    icone,
    cor: cor || '#EDEDED',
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
    data_prazo: isOneTime ? data_prazo || null : null,
    versao_minima: normalizeMinimumVersion(versao_minima),
    updated_at: nowIso(),
  }
  const id = await db.habits.add(habit)
  return { ...habit, id }
}

export async function updateHabit(id, patch) {
  await db.habits.update(id, { ...patch, updated_at: nowIso() })
}

export async function setHabitActive(id, ativo) {
  await db.habits.update(id, { ativo, updated_at: nowIso() })
}

export async function deleteHabit(id) {
  await db.transaction('rw', db.habits, db.entries, db.adjustments, async () => {
    await db.habits.delete(id)
    await db.entries.where('habit_id').equals(id).delete()
    await db.adjustments.where('habit_id').equals(id).delete()
  })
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

export async function upsertEntry(habit, date, { valor, completo, nota, minimo }) {
  const key = entryKey(habit.id, date)
  const existing = await db.entries.where('habit_id').equals(habit.id).and((e) => e.data === date).first()
  if (existing) {
    const patch = {}
    if (valor !== undefined) patch.valor = valor
    if (completo !== undefined) patch.completo = completo
    if (minimo !== undefined) patch.minimo = minimo === true
    else if (completo === false) patch.minimo = false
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
    completo: completo !== undefined ? completo : minimo === true,
    minimo: minimo === true,
    nota: nota !== undefined ? nota : null,
    criado_em: nowIso(),
    updated_at: nowIso(),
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
    criado_em: nowIso(),
    updated_at: nowIso(),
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
    version: 2,
    exportedAt: new Date().toISOString(),
    habits: habits.map(normalizeHabitRecord),
    entries: entries.map(normalizeEntryRecord),
    adjustments,
  }
}

export async function importData(payload) {
  if (!payload || !Array.isArray(payload.habits) || !Array.isArray(payload.entries) || !Array.isArray(payload.adjustments)) {
    throw new Error('Formato inválido: falta habits/entries/adjustments')
  }
  const habits = payload.habits.map((h) => ({
    ...normalizeHabitRecord(h),
    ativo: h?.ativo !== false,
    ordem: typeof h?.ordem === 'number' ? h.ordem : 0,
  }))
  const entries = payload.entries.map(normalizeEntryRecord)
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
