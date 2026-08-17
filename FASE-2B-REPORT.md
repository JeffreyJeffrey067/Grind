# Relatório Técnico — Fase 2B: Daily Progress + Volume Accumulation

**Data:** 17-08-2026 · **Fase 2B** (implementação P1 do roadmap — % do dia + volume acumulado de Goals)
**Estado:** `npm test` → **88 testes a passar** (60 Fase 1+2A inalterados + 28 novos 2B) · `npm run build` → OK

---

## 1. Implementado

- **Daily Progress por hábito** — `dayProgress(habit, entry)` com a fórmula do Outdo `min(floor(volume/target×100), 100)` como fonte de verdade (era `round` local; agora `floor`, alinhada com o Outdo). Binário → 0% pendente / 100% feito.
- **HabitRow com progresso do dia** — para quantidade/duração mostra `atual / meta` + unidade na linha e a **% do dia** no anel (antes mostrava a % semanal); o toggle de binário mantém-se. Informação compacta, mobile-first.
- **Daily Progress global no Dashboard** — o anel central passou a estar rotulado **"HOJE"/"TODAY"** e usa `dailyProgress(active, entries, today)`, que considera **apenas hábitos ativos recorrentes programados para hoje** (exclui dias não programados, one-time, Goals, Marcos).
- **Volume acumulado em Goals** — campo `meta_volume` (meta acumulada opcional) no formulário de meta; progresso `acumulado / target` (ex.: `640 / 1000 → 64%`), somando `entry.valor` de hábitos de quantidade/duração ligados, apenas em dias programados, desde o início da meta até hoje.
- **UI coerente** — GoalDetail, Dashboard e Hábitos mostram a fração `X / Y unidade` quando a meta é de volume; `FASE-2A` e marcos mantêm-se intactos.

## 2. Daily Progress

- **Por hábito** (`dayProgress`): `entry.completo → 100`; senão `min(floor(valor/meta_atual×100), 100)`; sem entry → 0; `meta_atual <= 0` → 0 (sem divisão por zero). O mesmo `dayProgress` alimenta o CompletionChart (consistência).
- **Global** (`dailyProgress`): média aritmética dos `dayProgress` dos hábitos **ativos, não one-time, programados para hoje**. `scheduledCount/doneToday/remaining`, `fullDays` e o próprio anel continuam schedule-aware (Fase 1 inalterada).
- One-Time Tasks, Goals e Marcos **não entram** neste cálculo.

## 3. Habit Row

- Quantidade/duração: subtitle `atual / meta unidade · frequência` (ex.: `15 / 20 páginas · diário`); anel direito com a **% do dia**. Ao ficar feito: "Feito hoje" + anel 100%.
- Binário: toggle mantido; 100% quando feito, 0% pendente (estado visual claro).
- One-time: sem anel (toggle), rótulo com prazo. A % semanal continua no detalhe (`HabitDetail`) e no Stats — não foi removida, apenas deixou de ser o número principal da row.

## 4. Goal Volume

- **Volume-capable**: hábitos `quantidade` e `duracao` (unidade `min`), ativos, recorrentes (one-time **não** é convertido automaticamente).
- **Binário**: **não** assume volume; metas com hábitos binários usam o progresso por sessões/marcos (`periodCompletion`), sem alteração. *(Decisão do Grind — documentada.)*
- **Ativação**: só é volume quando o Goal tem `meta_volume > 0` **e** pelo menos um hábito volume-capable ligado. Sem isso, mantém o sistema da Fase 2A (marcos primeiro; senão média de conclusão dos hábitos).
- **Acumulação**: `accumulateVolume` soma `entry.valor` dia a dia desde `max(data_inicio|data_criacao do goal, data_criacao do hábito)` até hoje, **apenas em `isScheduledDay`**. Nunca excede 100%.
- **Híbrido não implementado** *(decisão nossa)*: o Outdo liga 1 task→1 goal (volume/unit); no Grind, quando há marcos estes têm prioridade sobre o volume, evitando ambiguidade sem inventar comportamento não confirmado.

## 5. Fórmulas

```js
// por dia (Outdo nível 1 — fonte de verdade)
dayProgress = entry.completo ? 100 : min(100, floor(valor / meta_atual * 100))   // meta>0; senão 0

// global do dia (média dos dayProgress dos programados hoje) — decisão Grind (hipótese H1)
dailyProgress = round( Σ dayProgress(h) / nScheduled )

// goal volume (Outdo: min(100, current_volume/target_volume*100))
pct = min(100, floor(acumulado / meta_volume * 100))
acumulado = Σ valor(entry) sobre dias programados em [max(goalStart, createdHabit), hoje]
```

Marcos: `min(100, round(done/total×100))` (2A inalterado). Status (done/overdue/paused/active) e `daysLeft` inalterados.

## 6. Testes

`npm test` → **7 ficheiros, 88 testes, todos a passar** (60 pré-existentes intactos).

Novos (28):
- `tests/stats.test.js` — `dayProgress`: binário completo/pendente, quantidade parcial (`15/20→75`, `7/20→35`), completa, acima da meta (clamp 100), duração parcial (`20/30→66`), meta 0 (sem divisão por zero), sem valor→0. `dailyProgress`: só programados contam (segunda com hábito de ter/sex excluído), one-time excluída, dia sem programados→0, lista vazia→0, pausados excluídos.
- `tests/goals.test.js` — volume: 0/target, parcial 640/1000→64%, completo 100%, clamp acima de 100%, múltiplos entries acumulados, dias não programados ignorados, entries anteriores à criação do hábito ignorados, sem `meta_volume` mantém task-based, sem hábitos→none, marcos com prioridade sobre volume, goal expirado mostra progresso real + `overdue`, binário/one-time não volume-capable, duração volume-capable com unidade `min`, `accumulateVolume` soma só valores programados.
- `tests/goals-store.test.js` — `meta_volume` persiste, edita e sai no export.

## 7. Build

`npm run build` → OK (Vite, 1037 módulos; aviso pré-existente de tamanho de chunk, não introduzido nesta fase).

## 8. Decisões de arquitetura

- **Fórmula única** `dayProgress` partilhada por HabitRow, CompletionChart e Daily Progress — um único "source of truth".
- **Volume explícito**: `meta_volume` é definido no Goal pelo utilizador; não é inferido automaticamente de hábitos (evita somar unidades incompatíveis e metas ambíguas).
- **Marcos > Volume > Média** como ordem de progresso de meta. O Grind escolhe esta ordem porque permite que uma meta de volume tenha também passos, sem "híbrido" (soma+passos) que o Outdo não confirma.
- **Daily Progress global = média simples (H1)** dos `dayProgress` programados — mesma fórmula local, transparente; o Outdo usa score do servidor (fórmula não confirmada), por isso documentamos como **decisão nossa**.
- **Nenhuma alteração a streaks/overload/completion** — o volume acumulado é apresentação de meta; `evaluateAdjustment`, `computeStreaks` e `fullDays` intactos.

## 9. Limitações

- Acumulação soma unidades dos hábitos ligados; com múltiplos hábitos de unidades diferentes a soma pode ser semanticamente ambígua — é escolha do utilizador ligá-los (UI mostra a fração e o rótulo do primeiro hábito volume-capable). *(Decisão Grind.)*
- A unidade exibida no Goal vem do primeiro hábito de quantidade/duração ligado.
- `data_inicio` do Goal é opcional; sem ele usa `data_criacao`.
- Duração soma minutos (`min`), sem conversão para horas no Goal.
- Percentagem semanal continua no detalhe/Stats, não na row (decisão de hierarquia).

## 10. Regressões verificadas

- ✅ Streaks (`computeStreaks`) — inalterados; one-time continua fora.
- ✅ Weekly/monthly progress e `periodCompletion` — inalterados.
- ✅ Failure count e progressive overload (`evaluateAdjustment`) — inalterados; volume não interage.
- ✅ CompletionChart, `fullDays`, `overall`/Daily Progress — todos schedule-aware; one-time fora.
- ✅ Goals/marcos da Fase 2A — intactos (marcos mantêm prioridade).
- ✅ One-Time Tasks — fora do Daily Progress e do volume.
- ✅ Hábito sem Goal — funciona exatamente como antes.
- ✅ Backup v4 (com `meta_volume`) e importação de backups antigos — testados.

## 11. Próxima fase

- **Fase 2C (P1):** streak em risco + nudge de overload ("pronto para subir?") — equivalente local e determinístico dos prompts do Outdo.
- **Fase 2D (P2):** score por categoria + gráficos de tendência por meta/categoria.
- **Fase 2E (P2):** polimentos (verde de sucesso, resumo local do dia, ícone de tipo na row).
- **Fora de roadmap:** IA, chat, accountability, audits automáticas, backend, contas, cloud sync, notificações nativas.