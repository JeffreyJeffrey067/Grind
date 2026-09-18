import HabitRow from '../../components/HabitRow.jsx'
import MonthlyGrid from '../../components/MonthlyGrid.jsx'
import ProgressRing from '../../components/ProgressRing.jsx'
import { ForceLang } from '../../i18n/index.js'
import { dayProgress, dailyProgress } from '../../logic/stats.js'
import { addDays } from '../../logic/dates.js'

const TODAY = '2026-08-17'

const HABITS = [
  { id: 'mock-train', nome: 'Training', icone: '💪', cor: '#a78bfa', tipo: 'duracao', meta_atual: 45, unidade: 'min', passo: 5, frequencia: 'diaria', categoria: 'BODY', data_criacao: '2026-07-01T00:00:00.000Z' },
  { id: 'mock-study', nome: 'Study', icone: '📖', cor: '#38bdf8', tipo: 'duracao', meta_atual: 30, unidade: 'min', passo: 10, frequencia: 'diaria', categoria: 'MIND', data_criacao: '2026-07-01T00:00:00.000Z' },
  { id: 'mock-read', nome: 'Reading', icone: '📚', cor: '#a78bfa', tipo: 'duracao', meta_atual: 20, unidade: 'min', passo: 5, frequencia: [0, 1, 2, 3, 4, 5, 6], categoria: 'MIND', data_criacao: '2026-07-01T00:00:00.000Z' },
]

function makeEntries(habitId, meta, n, skipEvery) {
  const map = {}
  for (let i = n; i >= 1; i--) {
    const d = addDays(TODAY, -i)
    if (i % skipEvery !== 0) {
      map[d] = { id: `${habitId}-${d}`, habit_id: habitId, data: d, valor: meta, completo: true, nota: null, updated_at: `${d}T20:00:00.000Z` }
    }
  }
  return map
}

const TRAIN_ENTRIES = makeEntries('mock-train', 45, 20, 5)
const ALL_ENTRIES = {
  'mock-train': {
    ...TRAIN_ENTRIES,
    [TODAY]: { id: `mock-train-${TODAY}`, habit_id: 'mock-train', data: TODAY, valor: 45, completo: true, nota: null, updated_at: `${TODAY}T08:00:00.000Z` },
  },
  'mock-study': {
    ...makeEntries('mock-study', 30, 16, 3),
    [TODAY]: { id: `mock-study-${TODAY}`, habit_id: 'mock-study', data: TODAY, valor: 12, completo: false, nota: null, updated_at: `${TODAY}T14:00:00.000Z` },
  },
  'mock-read': {
    ...makeEntries('mock-read', 20, 18, 6),
    [TODAY]: { id: `mock-read-${TODAY}`, habit_id: 'mock-read', data: TODAY, valor: 20, completo: true, nota: null, updated_at: `${TODAY}T22:00:00.000Z` },
  },
}

const noop = () => {}

export default function ProductMock() {
  const overall = dailyProgress(HABITS, ALL_ENTRIES, TODAY)

  // The landing copy is hardcoded English, but the mock reuses app components
  // (HabitRow, MonthlyGrid) that follow the app language — pin it to EN so it
  // never renders mixed-language output.
  return (
    <ForceLang lang="en">
    <div className="relative mx-auto w-full max-w-[340px]">
      <div
        className="pointer-events-none absolute -inset-6 rounded-[40px] opacity-60"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.10), transparent 75%)' }}
      />
      <div className="relative overflow-hidden rounded-[32px] border border-line bg-panel/80 p-5 shadow-2xl shadow-black/60 backdrop-blur">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-extrabold tracking-[0.2em] text-zinc-100">GRIND</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">● Synced</span>
        </div>

        <div className="mt-5">
          <p className="font-display text-lg font-extrabold tracking-tight text-zinc-50">Your orders.</p>
          <p className="mt-0.5 text-xs text-zinc-500">Monday, 17 Aug</p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 rounded-2xl border border-line bg-panel2/60 px-4 py-4">
          <div className="w-16 text-right">
            <p className="font-display text-2xl font-extrabold tabular-nums leading-none text-zinc-100">12</p>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-zinc-500">streak</p>
          </div>
          <ProgressRing pct={overall} color="#a78bfa" size={104} stroke={9}>
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold leading-none tabular-nums text-zinc-50">{overall}%</p>
              <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-zinc-500">today</p>
            </div>
          </ProgressRing>
          <div className="w-16">
            <p className="font-display text-2xl font-extrabold tabular-nums leading-none text-zinc-100">9</p>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-zinc-500">full days</p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {HABITS.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              entry={ALL_ENTRIES[h.id][TODAY]}
              pct={dayProgress(h, ALL_ENTRIES[h.id][TODAY])}
              onOpen={noop}
              onToggle={noop}
            />
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-panel2/40 p-3">
          <MonthlyGrid habit={HABITS[0]} entries={TRAIN_ENTRIES} today={TODAY} year={2026} month={7} selected={TODAY} onSelect={noop} />
        </div>
      </div>
    </div>
    </ForceLang>
  )
}