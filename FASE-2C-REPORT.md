# Relatório Técnico — Fase 2C: Streak em Risco + Nudge de Progressive Overload

**Data:** 17-08-2026 · **Fase 2C** (implementação P1 do roadmap — engagement determinístico, local, sem IA)
**Estado:** `npm test` → **105 testes a passar** (88 Fase 1+2A+2B inalterados + 17 novos 2C) · `npm run build` → OK

---

## 1. Implementado

- **Streak em risco** — `isStreakAtRisk(habit, entries, today)` em `src/logic/streaks.js`: função pura, schedule-aware, que deteta quando o streak atual está em perigo de se perder hoje.
- **Nudge de Progressive Overload** — `getOverloadNudge(habit, entries, today)` em `src/logic/progressive.js`: função pura que indica quão perto está a subida automática (sessões restantes), **sem alterar nada** no motor automático.
- **Área de atenção no Dashboard** — secção compacta (só aparece se houver algo): `🔥 N streaks em risco` e `↑ N hábitos prontos para subir`; tocar abre o detalhe do primeiro hábito relevante.
- **Indicadores na HabitRow** — badge discreto em cada linha em risco (`🔥 Streak em risco · Faz hoje`) e/ou perto de subir (`↑ N sessões p/ subir`).
- **Aviso no HabitDetail** — cartão informativo sob as stats: streak em risco e/ou nudge de subida.
- **i18n** completo (pt/en).

O motor automático (subida/descida automática, deload, streaks, entries) **não foi tocado**.

## 2. Streak em risco

Condições (todas necessárias):
1. hábito ativo e recorrente (one-time fora);
2. `isScheduledDay(habit, today)` — **respeita frequência semanal**;
3. sessão de hoje **ainda não completada** (`!isDayCompleted`); hoje completo → nunca mostra risco;
4. `computeStreaks(...).current > 0` — streak 0 ou sem entries → sem risco.

Exemplo diário: streak 12, hoje pendente → em risco; ao completar → streak 13, sem risco. Exemplo semanal (seg/qua/sex): terça não é sessão → sem risco; quarta pendente → em risco.

## 3. Progressive Overload Nudge

`getOverloadNudge` calcula:
- `current` = sessões programadas consecutivas completas (`consecutiveSuccessDays`, schedule-aware);
- `target` = `dias_sucesso_seguidos` (N);
- `remaining` = `target - current`.

Mostra apenas quando `0 < remaining <= OVERLOAD_NUDGE_WINDOW`. **Threshold escolhido (decisão Grind, documentada): `OVERLOAD_NUDGE_WINDOW = 2`** — mostra quando faltam **1 ou 2 sessões**, evitando spam. Fora disso (longe, já atingiu o threshold, `remaining <= 0`) → `null`.

Exclui: binário e one-time (não elegíveis para progressive overload no Grind, igual ao `evaluateAdjustment`) e hábitos pausados. Nunca altera `meta_atual`, entries, adjustments nem streaks — é só leitura derivada dos dados durante o render (sem timers, polling ou estado persistente).

## 4. Fórmulas / lógica

```js
isStreakAtRisk(h, entries, today) =
  !oneTime(h) && h.ativo !== false
  && isScheduledDay(h, today)
  && !isDayCompleted(h, entries[today])
  && computeStreaks(h, entries, today).current > 0

getOverloadNudge(h, entries, today) =
  (h.tipo ∈ {quantidade, duracao}) && h.ativo
  ? { current, target: dias_sucesso_seguidos, remaining: target - current }
    quando 0 < remaining <= 2
  : null
```

## 5. Decisões de UX

- **Sem popups agressivos**: badges discretos (dourado para risco, violeta para subida), texto curto e informativo, tom neutro (sem linguagem manipulativa). *(Decisão Grind — o Outdo usa popup "streak at risk" via servidor; mantemos equivalente local e não intrusivo.)*
- **Dashboard = resumo, Row = contexto**: o Dashboard mostra contagens agregadas numa secção compacta (que só aparece quando há algo); a row mostra o indicador no hábito específico; o detalhe aprofunda. Sem duplicação excessiva.
- **Tap para detalhe**: as linhas da secção de atenção abrem o detalhe do primeiro hábito relevante.
- **Estado derivado**: nada é guardado; tudo é recalculado no render a partir dos dados existentes.
- **Risco mostra-se só no dia da sessão**: um dia não programado nunca sinaliza risco (obrigatório).

## 6. Testes

`npm test` → **7 ficheiros, 105 testes, todos a passar** (88 pré-existentes intactos).

Novos (17):
- `tests/streaks.test.js` — `isStreakAtRisk`: diário streak>0 + hoje pendente → risco; hoje completo → sem; streak 0 → sem; dia não programado → sem; semanal em dia programado pendente → risco; semanal em dia não programado → sem; pausado → sem; one-time → sem.
- `tests/progressive.test.js` — `getOverloadNudge`: 1 sessão restante → nudge `{6,7,1}`; 2 restantes → nudge (threshold = 2); longe do threshold → null; já atingiu threshold → null (não duplica); binário → null; one-time → null; pausado → null; frequência semanal schedule-aware (`seg+qua`, sex pendente → `{2,3,1}`); **não altera os dados de entrada** (teste de não-mutação).

## 7. Build

`npm run build` → OK (Vite, 1037 módulos; aviso pré-existente de tamanho de chunk, não introduzido nesta fase).

## 8. Regressões

- ✅ Streaks (`computeStreaks`) — inalterado; `isStreakAtRisk` apenas lê.
- ✅ Progressive overload (`evaluateAdjustment`, `alreadyAdjustedToday`, `deloadMetrics`) — inalterado; `getOverloadNudge` é read-only.
- ✅ Frequência semanal (Fase 1) — preservada e usada por ambas as funções novas.
- ✅ One-time, metas/volume (2A/2B), Daily Progress, stats, backup — intactos.
- ✅ 88 testes anteriores continuam a passar.

## 9. Limitações

- **Risco só no dia da sessão** — se o utilizador não abrir a app nesse dia, não vê o aviso (sem notificações por design).
- **Nudge não diferencia "quase a subir" de "vai descer"** — um hábito com falhas altas também pode estar a 1 falha do deload; o nudge apenas foca a subida (a proposta de descida já tem o modal próprio).
- **`OVERLOAD_NUDGE_WINDOW = 2`** é um valor fixo em código, não configurável.
- **Sem mecanismo "one-shot"** — o nudge repete em todos os renders enquanto a condição se mantiver; ao completar a sessão desaparece (estado derivado, sem spam persistente).

## 10. Próxima fase

- **Fase 2D (P2):** score por categoria + gráficos de tendência por meta/categoria.
- **Fase 2E (P2):** polimentos (verde de sucesso, resumo local do dia, ícone de tipo na row).
- **Fora de roadmap:** Category scoring P1, IA, chat, accountability, audits automáticas, notificações/Web Push, backend, contas, cloud sync, redesign geral.