# Grind

Habit tracker local-first. Offline, sem contas, sem nuvem. PWA instalável.

## Stack

- React 18 + Vite 6
- Zustand
- Dexie / IndexedDB (schema: habits, entries, adjustments)
- Tailwind CSS 3 + framer-motion
- Vitest + fake-indexeddb

## Dev

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
npm run preview
npm test
```

## Dados

Tudo fica no IndexedDB do browser. Exporta e importa JSON em Definições.

## Docs

- `docs/PLAN.md` — plano por fases
- `docs/AUDIT.md` — auditoria da Fase 1
