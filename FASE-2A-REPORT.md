# Relatório Técnico — Fase 2A: Metas (Goals), Tarefas One-Time e Marcos (Sub-Milestones)

**Data:** 17-08-2026 · **Fase 2A** (implementação P0 do roadmap definido na `AUDITORIA-OUTDO.md`)
**Estado:** `npm test` → **60 testes a passar** (34 Fase 1 + 26 novos 2A) · `npm run build` → OK

---

## 1. Implementado

- **Metas (Goals) com prazo** — criação/edição/remoção, descrição, ícone, cor, deadline (`data_prazo`), estado ativo/pausado.
- **Progresso de meta** com barra animada, % e dias restantes/em atraso.
- **Marcos (Sub-Milestones)** — criação, marcação/desmarcação, remoção, ordem preservada, `data_conclusao`.
- **Tarefas One-Time** — novo tipo de hábito "pontual" com data limite, completável/marcável, visível no Dashboard no dia de vencimento.
- **Relação Meta ⇄ Hábito** — um hábito pode estar ligado a uma meta (`goal_id`); a meta mostra os hábitos ligados.
- **Export/Import v4** — backups passam a incluir `goals` e `milestones`; backups antigos continuam a importar.
- **Navegação** — secção "Metas" no topo do tab Hábitos + secção compacta no Dashboard + overlay de detalhe da meta (cheio).

## 2. Arquitetura

```
src/
├─ db/db.js                 → schema IndexedDB v4, CRUD habits/goals/milestones, export/import
├─ logic/dates.js           → isOneTime, isOneTimeDue; isScheduledDay=false p/ onetime
├─ logic/streaks.js         → guard: onetime → {current:0, best:0}
├─ logic/progressive.js     → guard: onetime → sem ajuste de meta
├─ logic/goals.js           → sortMilestones, goalProgress, goalStatus, daysLeft
├─ store/useStore.js        → estado e ações de goals/milestones; toggleToday/data p/ onetime
├─ components/GoalFormModal.jsx  → formulário de meta (bottom sheet)
├─ components/GoalDetail.jsx    → detalhe da meta (marcos, hábitos ligados, ações)
├─ components/HabitModal.jsx    → tipo "onetime" + data limite + selector de meta
├─ components/HabitRow.jsx      → toggle onetime + rótulo de prazo
├─ pages/Dashboard.jsx      → secção Metas + "Para hoje" (onetime) sem contaminar agregados
├─ pages/Habits.jsx         → secção Metas
└─ pages/HabitDetail.jsx    → onetime (sem slider/streak), meta ligada
```

A lógica pura (`logic/`) não depende de UI/DB — testável isoladamente. A camada de dados mantém o padrão existente (Dexie, `db.version(4)`, migração in-place com guardas em `createHabit`).

## 3. Modelo de dados

### `habits` (tabela existente, estendida)
- `goal_id` (novo, nullable) — meta a que o hábito pertence (**máx. 1**, espelha Task→Core do Outdo; sem many-to-many).
- `tipo: 'onetime'` (novo valor) — tarefa pontual.
- `frequencia: null` + `data_prazo` (novo) — para onetime.

### `goals` (nova tabela)
| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (uuid) | PK |
| `nome` | string | |
| `descricao` | string | opcional |
| `icone` | string | emoji |
| `cor` | string | hex |
| `data_prazo` | string `YYYY-MM-DD` | deadline |
| `ativo` | boolean | pausa/retoma |
| `ordem` | number | |

### `milestones` (nova tabela)
| Campo | Tipo | Notas |
|---|---|---|
| `id` | string (uuid) | PK |
| `goal_id` | string | FK → goals |
| `nome` | string | |
| `completo` | boolean | |
| `data_conclusao` | string \| null | ISO |
| `ordem` | number | |

### Migração
`db.version(4)` adiciona os novos índices e tabelas sem tocar em dados existentes (`Dexie` migra in-place). `exportData` marca `version: 4` e serializa `goals`/`milestones`. `importData` valida apenas `habits/entries/adjustments` (contrato antigo) e aceita backups sem `goals`/`milestones` (arrays default `[]`) — **não há perda de dados** e os backups antigos continuam a funcionar (verificado por teste).

## 4. Fórmulas

### Progresso da meta
1. **Com marcos:** `pct = min(100, round(done/total×100))` — os marcos têm prioridade sobre os hábitos.
2. **Sem marcos:** `pct = min(100, média(periodCompletion(h) para h ativos, recorrentes, ligados))` no intervalo `[data_inicio, hoje]`.
3. **Sem nada:** `pct = 0`.

### Status da meta
- `pct >= 100` → `done`
- `hoje > data_prazo` (e não done) → `overdue`
- `!ativo` → `paused`
- senão → `active`

### Dias restantes
`daysBetween(hoje, data_prazo)`; negativo = dias em atraso.

### Tarefas one-time
- `isScheduledDay` → `false` sempre (não entra em streaks, weeks, months, completion charts, "100% days" nem overall).
- `isOneTimeDue(h, d)` → `d === h.data_prazo` (aparece no Dashboard só no dia do prazo).
- `computeStreaks` → `{current:0, best:0}`.
- `evaluateAdjustment` → `null` (progressive overload **não** atua em one-time).
- Conclusão no Dashboard/Hábitos usa `toggleToday` com `date = data_prazo`.

## 5. One-Time Tasks (detalhe)

- Criadas no modal de hábito com o tipo "Pontual"; escondem meta, unidade, passo, frequência e ajuste automático; mostram **data limite**.
- Representadas como um toggle binário no Dashboard ("Para hoje") e no detalhe do hábito (sem slider de valor, sem stats de streak/semana).
- **Isolamento total**: não contam para streaks, progresso semanal/mensal, completion chart, falhas, deload/overload, nem para o overall do dia. O dia seguinte não as mostra como pendentes.
- Podem ser ligadas a uma meta (contam apenas como tarefa do dia; **não** entram na média de progresso da meta).

## 6. Testes

`npm test` → **7 ficheiros, 60 testes, todos a passar** (Fase 1: 34 inalterados).

Novos (26):
- `tests/goals.test.js` (puro): `isOneTime`/`isOneTimeDue`/`isScheduledDay`, streaks=0 p/ onetime, `evaluateAdjustment=null`, progresso por marcos (cap 100), média de hábitos (ignora pausados/onetime), status (done/overdue/paused/active), `daysLeft`, `sortMilestones`.
- `tests/goals-store.test.js` (com `fake-indexeddb`): CRUD goals, `removeGoal` desliga hábitos e remove marcos, pausar/retomar, milestones (ordem, marcar/desmarcar, progresso 50%, remover), one-time (persistência, completar na data, sem streak, invisível no dia seguinte, não conta no progresso da meta), export/import v4 e **backup antigo continua a importar**.

## 7. Build

`npm run build` → OK (Vite, 1037 módulos; aviso pré-existente de tamanho de chunk, não introduzido nesta fase).

## 8. Decisões

- **Um hábito ⇄ no máximo uma meta** (`goal_id`): evita duplicação de hábitos e espelha o modelo Outdo (Task → um Core). Re-atribuir é editar o hábito.
- **Marcos com prioridade** sobre a média dos hábitos: são mais deterministas e o Outdo usa o mesmo conceito (milestones completam o goal).
- **One-time como tipo de hábito**, não tabela separada: reutiliza todo o motor (entries, notas, toggles) com isolamento explícito — é o padrão "schedule mode: onetime" do Outdo.
- **Navegação sem 5.ª tab**: metas dentro de Hábitos + Dashboard para não fragmentar a app.
- **Sem mensagem de "streak em risco" nem nudges de IA** — fora do âmbito P0.

## 9. Limitações

- O progresso por hábitos usa `periodCompletion` (média de %), não volume acumulado — adequado ao modelo actual do Grind (sem targets acumulados); metas de volume acumulado ficam para a 2B.
- One-time vencida e não feita **não** gera falha/penalização (apenas aparece "em atraso" se ligada a meta via `daysLeft` do dia seguinte não mostra; a meta mostra estado) — decisão consciente para não contaminar streaks.
- Marcos não têm sub-ordenação manual além da ordem de criação.
- Sem core/score por categoria (fora de âmbito).

## 10. Próxima fase

- **Fase 2B (P0):** metas com volume acumulado (target/current) e % do dia por tarefa — estende `goals` com `meta_acumulada`/`valor_acumulado`.
- **Fase 2C (P1):** "Daily Progress" (score do dia) e prompt de overload no Dashboard.
- **Fase 2D (P1):** streak em risco / nudge motivacional.
- **Fora de roadmap:** IA/chat, accountability, contas/servidor, cloud sync, notificações nativas.