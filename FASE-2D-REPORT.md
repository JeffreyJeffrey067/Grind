# Relatório Técnico — Fase 2D: Category Scoring + Tendências

**Data:** 17-08-2026 · **Fase 2D** (implementação P2 do roadmap — score por categoria, determinístico e local, sem IA)
**Estado:** `npm test` → **128 testes a passar** (105 Fase 1+2A+2B+2C inalterados + 23 novos 2D) · `npm run build` → OK

---

## 1. Implementado

- **Score por categoria** — módulo puro novo `src/logic/categories.js` com scores diário/semanal/mensal e tendência, **apenas com hábitos recorrentes ativos programados para o período**.
- **Tendência por categoria** — comparação semana atual vs semana anterior em **pontos percentuais (pp)**.
- **Dashboard** — secção compacta "Category progress" (só aparece se houver categorias com score), mobile-first, com score da semana + tendência.
- **Stats** — área detalhada por categoria: score Hoje/Semana/Mês, tendência e **nº de hábitos elegíveis**, com anel de semana.
- **i18n** completo (pt/en) — nada hardcoded.

Categorias **predefinidas e customizadas** funcionam da mesma forma (agrupamento pelo campo `categoria` do hábito, na mesma ordem usada no Dashboard: conhecidas primeiro, depois as restantes ordenadas).

One-Time Tasks, Goals e Milestones **não entram** em nenhum score. O `overall`, `dailyProgress`, streaks, weekly/monthly progress dos hábitos, progressive overload e goal progress **não foram alterados**.

## 2. Category Scoring

- **Elegibilidade**: `ativo !== false` + `!isOneTime(h)` + `categoria` correspondente.
- **Diário** (`categoryDailyProgress`): média dos `dayProgress` dos hábitos da categoria **programados nesse dia**; sem nenhum programado → `null`.
- **Semanal** (`categoryWeeklyProgress`): `startOfWeek(today)` → `today`, agregando `Σ done / Σ required` (só sessões programadas que já deviam ter acontecido).
- **Mensal** (`categoryMonthlyProgress`): `01 do mês` → `today`, mesmas regras schedule-aware.
- **Tendência** (`categoryWeeklyTrend`): `{ current, previous, delta }`; `delta = current − previous` em **pontos percentuais**; `previous = null` se a semana anterior não tem sessões elegíveis.

A agregação semanal/mensal reutiliza `countDoneInRange` e `scheduledCountInRange` da Fase 1 — **zero lógica paralela**.

## 3. Daily / Weekly / Monthly

```
daily   = mean( dayProgress(h, entries[h.id][date]) )  sobre os programados nesse dia
weekly  = round( Σ countDoneInRange(h, semInicio→hoje) / Σ scheduledCountInRange(h, semInicio→hoje) × 100 )  (cap 100)
monthly = round( Σ countDoneInRange(h, dia1→hoje)      / Σ scheduledCountInRange(h, dia1→hoje)      × 100 )  (cap 100)
```

Exemplo BODY (diário): Push-ups 100% · Running 50% · Squats 100% → **83%** (testado).

## 4. Tendências

- **Definição fixada no código (documentada): diferença em pontos percentuais (pp)** — `60% → 72%` é `▲ +12 pp`, nunca `+20%`. *(Confirmado pelo requisito da fase.)*
- Compara a **semana atual** (desde `startOfWeek`) com a **semana anterior equivalente** (mesma janela, −7 dias).
- `delta = null` quando a semana anterior não tem dados (mostra `—`); `0` quando igual.

## 5. Dashboard

Secção compacta, após o anel/gráfico e antes de Metas — apenas se houver categorias com score da semana (`trend.current !== null`):

```
CATEGORY PROGRESS
BODY      82%  ▲ +8 pp
MIND      71%  ▼ 4 pp
HEALTH    94%  ▲ +2 pp
MONEY     56%  —
```

- Cada linha: nome da categoria + `%` + badge de tendência (verde ↑ / vermelho ↓ / cinzento —).
- Reutiliza o visual do Grind (card dividido, tabs em minúsculas como nas secções existentes), mobile-first, sem novo dashboard gigante.

## 6. Stats

Área detalhada entre os StatCards e a lista de hábitos, com **todas as categorias elegíveis** (mesmo sem dados na semana, mostram `—`):

- nome da categoria + **nº de hábitos elegíveis**;
- tendência da semana (pp);
- anel com o score semanal;
- grelha 3 colunas: **Hoje · Semana · Mês** (pequenos cartões, sem novos gráficos).

## 7. Fórmulas

```js
// elegibilidade (usada em tudo)
eligible = h.ativo !== false && !isOneTime(h) && (h.categoria || 'Geral').trim() === categoria

daily(cat)   = eligible && isScheduledDay(h, date)  → mean(dayProgress) ; 0 elegíveis → null
period(cat)  = Σ done(required? countDoneInRange) / Σ required(scheduledCountInRange) ; required 0 → null
weekly(cat)  = period(cat, startOfWeek(today), today)
monthly(cat) = period(cat, today[0..7]+'01', today)
trend(cat)   = { current: weekly(cat), previous: weeklyPrev, delta: current − previous (pp) } ; current null → null
```

`dayProgress`, `countDoneInRange` e `scheduledCountInRange` são os mesmos das Fases 1/2B (fonte de verdade única).

## 8. Decisões de arquitetura

- **Agregação por contagens (`Σdone/Σreq`), não média das % por hábito** *(decisão Grind)*: cada sessão programada pesa o mesmo, por isso um hábito semanal (1–3 sessões) não tem o mesmo peso de um diário (7 sessões) — "hábitos semanais não distorcem". A média diária usa `dayProgress` por ser um score do dia (todos os elegíveis têm a mesma janela).
- **`null` ≠ `0`**: `null` = sem sessões elegíveis no período (categoria não aparece no Dashboard / mostra `—`); `0` = há sessões programadas mas nada foi feito (score real). Documentado e testado.
- **Tendência só semanal**: o requisito compara "período atual vs anterior equivalente"; a semana é o período onde há sempre um período anterior com a mesma duração. Tendências diária/mensal não implementadas (decisão para manter simples).
- **Reutilização total**: sem nova lógica de datas/streaks — `startOfWeek`, `addDays`, `isScheduledDay`, `scheduledCountInRange`, `countDoneInRange`, `dayProgress`.
- **Nada persistido**: score e tendência são estado derivado no render; memoizados (`useMemo`) por página; sem timers, polling ou backend.

## 9. Edge Cases

| Caso | Comportamento | Testado |
|---|---|---|
| Categoria sem hábitos | não aparece (`null`) | ✅ |
| Só hábitos pausados | não aparece | ✅ |
| Hábitos não programados hoje | não entram no score diário | ✅ |
| Hábito criado a meio do mês | `scheduledCountInRange` salta dias anteriores à criação | ✅ |
| Hábito semanal | só sessões programadas no denominador | ✅ |
| One-Time Task | excluída em todos os scores | ✅ |
| Goal/Milestone | excluídos (não são hábitos) | ✅ |
| Sem dados no período | `null` → não mostra / `—` | ✅ |
| Categoria com um único hábito | score = score do hábito | ✅ |
| Categoria customizada (STUDY) | funciona como as predefinidas | ✅ |
| Tendência sem período anterior válido | `delta = null` → `—` | ✅ |
| Não-mutação dos inputs | verificado | ✅ |

## 10. Testes

`npm test` → **8 ficheiros, 128 testes, todos a passar** (105 pré-existentes intactos).

Novos (23) em `tests/categories.test.js`:
- **Daily**: média correta (83%), só programados hoje, não-programado→null, one-time excluído, pausado excluído, categoria customizada (50%), sem hábitos→null.
- **Weekly**: agregação diária+semanal (100%), sessão falhada no denominador (50%), dias não programados fora, intervalo só até hoje (sem futuros), data de criação, sem sessões ainda→null.
- **Monthly**: schedule-aware (29%), criação a meio do mês (50%), sem dados→null.
- **Trends**: aumento (+71 pp), diminuição (−50 pp), igualdade (0), peso por sessões (semanais não distorcem), período anterior sem dados→`delta null`, sem dados atuais→null.
- **Pureza**: `categoryPeriodProgress` não muta os dados de entrada.

## 11. Build

`npm run build` → OK (Vite, 1038 módulos; aviso pré-existente de tamanho de chunk, não introduzido nesta fase).

## 12. Regressões

- ✅ `overall` / `dailyProgress` / `dayProgress` — intactos (categoria é métrica adicional, separada).
- ✅ Streaks (`computeStreaks`, `isStreakAtRisk`) — intactos.
- ✅ Weekly/monthly progress e `periodCompletion` por hábito — intactos.
- ✅ Progressive overload (`evaluateAdjustment`, `getOverloadNudge`) — intactos.
- ✅ Goal progress / volume / milestones — intactos.
- ✅ One-Time Tasks — fora de tudo o que é novo (verificado por teste).
- ✅ 105 testes anteriores continuam a passar.

## 13. Limitações

- **Score semanal é de "conclusão de sessões"**, não de intensidade/volume: um hábito cumprido a 50% da meta conta como não concluído nesse dia (igual ao motor de streaks da Fase 1 — decisão por consistência). *(Decisão Grind.)*
- **Tendência apenas semanal** — sem comparação diária/mensal.
- **Agregação por contagens**: um hábito diário falhado pesa mais que um semanal falhado no score da categoria (consequência da decisão §8).
- **Sem cor por categoria** nas secções novas — as categorias são textuais no Grind (alinhado com o modelo atual; cores são por hábito).
- **Sem gráfico temporal por categoria** — apenas score atual + tendência; o chart temporal fica para as fases de polimento (2E).

## 14. Próxima fase

- **Fase 2E (P2):** polimentos — verde de sucesso como estado "feito", consistência de labels, resumo local do dia, ícone de tipo na row, (opcional) gráfico de tendência temporal por categoria.
- **Fora de roadmap:** IA, chat, accountability, audits automáticas, notificações/Web Push, backend, contas, cloud sync, redesign geral.