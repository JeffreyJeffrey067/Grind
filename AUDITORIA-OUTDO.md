# Auditoria Técnica — Grind vs Outdo

**Data:** 17-08-2026 · **Fase 2** (investigação + relatório — sem alterações de código)
**Fontes (Outdo):** site de marketing (`outdomode.com`), pricing, affiliate, Privacy Policy e Terms (`app.outdomode.com/privacy`, `/terms`), app (`/dashboard`, `/cores`, `/chat`, `/progress`, `/settings`), CSS e 24 JS chunks do bundle, formulário de registo. Sem criação de conta.
**Fontes (Grind):** código atual pós-Fase 1 (`src/**`), 34 testes unitários a passar, `npm run build` a passar.

Legenda de confiança: **[confirmado]** = observado diretamente no código/HTML/CSS/políticas · **[marketing]** = copy do site · **[inferido]** = dedução com risco baixo · **[❓]** = não confirmado.

---

## 1. Executive Summary

O **Outdo** (`outdomode.com`) é um app SaaS pago de "grind/hustle" com uma estética deliberadamente agressiva e um motor conceptual **muito próximo do Grind**: rastreio diário de hábitos, percentagens por tarefa, progressive overload, deload, streaks, cores/categorias e um partner de accountability alimentado por IA (Claude). O valor diferenciador do Outdo está na **camada de IA** (chat, logs diários automáticos, sugestões de overload, "streak at risk") e no **modelo de Metas (Goals) com prazos** — que o Grind não tem.

Conclusões principais:

1. **O motor de tracking do Grind é superior em rigor** ao do Outdo: o Grind calcula tudo localmente de forma *schedule-aware* (sessões programadas por semana/mês, streaks por hábito, sem depender de servidor), enquanto o Outdo delega a pontuação e sugestões ao servidor/AI.
2. **As fórmulas de percentagem são essencialmente idênticas** — o Grind já implementa `valor/meta ×100` (clamp 100), exatamente o que o Outdo usa para `volume/target`. A diferença é de **apresentação**: o Outdo mostra a % do dia por tarefa na lista; o Grind mostra a % semanal.
3. **As lacunas reais do Grind** face ao Outdo são funcionais, não de lógica: (a) **Metas/Objetivos com prazo** (term, deadline, target acumulado), (b) **tarefas one-time**, (c) **% do dia por hábito + "Daily Progress"**, (d) **streak em risco / nudge de motivação**, (e) **prompt de overload no dashboard**, (f) **score por core/categoria**.
4. **Não copiar**: a camada de IA paga (chat + logs automáticos), o "manipulative design", o "essentialism" agressivo e o paywall. Violam os requisitos do Grind (pessoal, local, gratuito, offline, privado) ou a ética de produto.
5. **Recomendação final**: manter o Grind local/offline/gratuito; adotar a Fase 2A (Metas) e 2B (one-time) como P0, a Fase 2C (% do dia) e 2D (streak at risk) como P1. Equivalência funcional estimada hoje: **~65%**; após P0+P1: **~88%**.

---

## 2. Outdo — funcionalidades confirmadas

### 2.1 Modelo de dados [confirmado]
Cadeia **Cores → Goals → Tasks** (confirmada na Privacy Policy e nos bundles do app).

| Entidade | Campos confirmados |
|---|---|
| **Core** | `id`, `label`, `description`, `color`, `score`, `tasks[]`, `goals[]`. Cores de exemplo: `#9E9AE5` (violeta), `#ED8B8D` (salmão), `#F0E78D` (amarelo), `#68DB9B` (verde). |
| **Goal** | `id`, `title`, `term` (`short`/`long`/`vision`), `unit`, `target_volume`, `current_volume`, `deadline`, `core_id`. Página `/dashboard/goals/{id}`. |
| **Task** | `id`, `name`, `description`, `unit`, `core_id`, `time`, `priority`, `repeat_days` (bitmask), `scheduled_for`, `target_volume`, `volume`, `completed`, `milestones[]`, `milestone_logs[]`, `active/deactivated`, `core_label`. |
| **Daily log** | `score` (0..1+, renderizado como %), `overload` (flag). |

### 2.2 Unidades das tarefas [confirmado]
- `bool` → etiqueta "Toggle" (feito/não feito).
- `percent` → "Percent".
- Medida/contagem → `count`, `minutes`, `hours`, `km`, `kg`, `dollars`, `euros`, `pages`, `books`, `days` (etiquetas `min`, `h`, `%`, `$`, `€`, etc.).
- Tarefas do tipo milestone podem ter **sub-milestones** (`milestones[]` com `id`+`label`) registados em `milestone_logs[]`.

### 2.3 Agendamento [confirmado]
Três modos por tarefa:
- **`progressive`** → "Everyday" (todos os dias) + progressive overload.
- **`weekdays`** → "Specific Days" (bitmask `repeat_days`; Mon=1 … Sun=64; 127 = todos os dias). Label: "Everyday" / "Nx a week" / lista de dias.
- **`onetime`** → "One-time", data específica em `scheduled_for`.

### 2.4 Percentagem por tarefa [confirmado — fórmula exata]
```js
z = target_volume > 0
  ? Math.min(Math.floor(volume / target_volume * 100), 100)
  : 100 * !!completed
```
Percentagem de objetivo: `Math.min(100, current_volume / (target_volume || 1) * 100)`.
O mock do hero confirma: "Gym 6 exercises 86%" (6/7), "Deep Work 4h 67%" (4/6h), "Meditation 10 minutes 45%" (10/22), "Marketing 3/4 75%" (3/4).

### 2.5 Dashboard e "Daily Progress" [confirmado]
- Lista do dia com etiqueta de tipo por tarefa ("Toggle", "X/Y milestones", "10 minutes") e % ao lado.
- Cabeçalho **"Daily Progress"** = `Math.floor(100 * daily_log.score)` — valor do servidor (ver §5).
- Barras de progresso animadas, drag-and-drop para reordenar tarefas (dnd-kit).
- Estado: `tasksByDate`, `dailyLogsByDate`, `overloadPromptData`, `streakPopupData`, `isFinalizingOnboarding`.

### 2.6 Streaks [confirmado]
- Streak **global** do utilizador (`user.streak`) no auth store.
- Popup de streak ao subir (`isAtRisk:false`) e popup **"streak at risk"** quando o servidor sinaliza risco (`streak_at_risk`) com o dia completo.

### 2.7 Progressive Overload [confirmado]
- Após um dia perfeito (`daily_log.score >= 1`), o app chama `overload/eligible-tasks`; se `is_available`, mostra um **prompt de overload** (sugere subir um alvo). Guarda flag `overload` no daily log para não repetir no mesmo dia.
- O modo de agendamento `progressive` = todos os dias + este auto-aumento.

### 2.8 IA (accountability / audits) [confirmado + marketing]
- Chat em `/dashboard/chat`: **AI Chat** (Claude/Anthropic), histórico, renomear/apagar ("We value your privacy…"), **limite diário de mensagens** ("X/Y messages left today"), prompts sugeridos: *"My weak spots", "What to do?", "Weekly reality check", "Analyze my mental traps", "What to change?"*.
- Marketing: *"Forget manual logging. AI does everyday logs for you"* → o "automatic audit" é o **log diário automático** (daily_log + score) gerado com ajuda da IA, não um módulo separado (rota `/audit` → 404; nenhuma string "audit" no bundle do app).
- Marketing: *"Productive redirection — With AI algorithms, outdo tells you what to do."*

### 2.9 Pricing [confirmado]
- $7/mês; **early: $3.50/mês** (50% off); trial 3 dias. Planos annual/monthly (`billing/checkout?plan=`), checkout Lemon Squeezy. Paywall: `paywall_viewed`, `has_had_trial`, limites de mensagens do chat.

### 2.10 Rotas e API [confirmado]
Rotas: `/dashboard`, `/dashboard/chat`, `/dashboard/cores`, `/dashboard/progress`, `/dashboard/settings`, `/dashboard/goals/{id}`.
API (observada no bundle): `auth/request-code`, `core/summary`, `progress/cores`, `overload/eligible-tasks`, `ai/chats`, `task/log/{id}`, `task/log/deleted`, `billing/checkout`.

### 2.11 Design tokens [confirmado — CSS do app]
`--bg-app:#030303`; gradiente `radial(circle at 80% 0%,#161625,#050505)`; `--primary:#9e9ae5`; `--primary-600:#8277db`; `--card-bg:#ffffff12` (glass 7%); `--border:#ffffff1a`; `--text-primary:#f2f2f2`; `--text-secondary:#999`; `--text-muted:#666`; `--success:#00ff8c` (verde vivo); `--warning:#eee586`; `--error:#dc5b5d`; `--glass-blur:blur(24px) saturate(180%)`. Tailwind: amber-400 `#fcbb00`, emerald-400 `#00d294`, rose-400 `#ff667f`, rose-500 `#ff2357`. PWA manifest (maskable). Site de marketing usa JetBrains Mono (módulo `jetbrains_mono`) e grid de fundo.

### 2.12 Stack [inferido]
Next.js (App Router, Turbopack), Vercel, Tailwind v4, framer-motion, lucide-react, recharts (página progress), dnd-kit, PostHog, Lemon Squeezy, Resend, Next-Auth, Railway (referido nas políticas).

---

## 3. Grind — estado atual

### 3.1 Modelo de dados (`src/db/db.js`)
- **habits**: `{id, nome, icone, cor, categoria, ordem, tipo (binario|quantidade|duracao), unidade, meta_atual, passo, frequencia ('diaria' | [weekdays]), dias_sucesso_seguidos (default 7), falhas_semana (default 2), data_criacao, ativo, descida_recusada}`.
- **entries**: `{id, habit_id, data, valor, completo, nota, criado_em}` (notas por dia).
- **adjustments**: `{id, habit_id, data, meta_anterior, meta_nova, motivo (subida|descida), automatico}`.
- Categorias predefinidas: BODY, MONEY, HEALTH, MIND, GERAL (+ custom). Paleta de 8 cores, 24 ícones emoji.
- Dexie/IndexedDB com 3 versões de schema e migração; export/import JSON.

### 3.2 Lógica (pós-Fase 1)
- `dates.js`: `isScheduledDay`, `nextScheduledDay`, `prevScheduledDay`, `todayKey`, `addDays`, `startOfWeek` — frequência semanal respeitada em toda a lógica.
- `streaks.js`: `computeStreaks` por hábito, **schedule-aware** (conta sessões programadas consecutivas, respeita `data_criacao`); `last7DaysFailureCount` na janela `[hoje-7, hoje-1]` só em dias programados.
- `stats.js`: `weekProgress`/`monthProgress`/`periodCompletion` com denominador = **sessões programadas até hoje** (sem futuros); `trendPct` compara 7 dias vs 7 dias anteriores.
- `progressive.js`: `evaluateAdjustment` (subida após `dias_sucesso_seguidos` consecutivos; descida após `falhas_semana` em 7 dias); `deloadMetrics` (média 7 dias + delta); `STREAK_MILESTONES`; proteção `alreadyAdjustedToday` e `descida_recusada`.
- `useStore.js`: `toggleToday` preserva nota ao desmarcar; `maybeDownAdjust` → modal de **deload pendente**; `postCompleteChecks` → celebração de streak + subida automática + toast; day watcher (30s + `visibilitychange`) para rollover à meia-noite; reordenação; export/import.

### 3.3 UI (`Dashboard`, `Stats`, `Habits`, `HabitDetail`, `Settings`)
- **Dashboard**: saudação rotativa, streak 🔥 (melhor atual), anel `overall` (média das % do dia), `fullDays`, "restantes hoje", banner de lembrete (hora configurável), grupos por categoria com `done/scheduled`, `HabitRow` (toggle para binário; anel com **% semanal** para quantidade/duração), `CompletionChart` (7/30 dias, recharts, só dias programados).
- **Stats**: cartões semana/mês/melhor, linha por hábito com anel % semanal + % mensal + tendência (▲/▼).
- **Habits**: criar/editar/pausar/apagar com confirmação, reordenação drag (framer-motion Reorder).
- **HabitDetail**: anel semanal, streak atual/best, slider de valor do dia (+/−), nota do dia (200 chars), grelha mensal, histórico de ajustes (progressive overload).
- **Settings**: idioma (pt/en), lembrete, exportar/importar backup.
- Design: dark `#080808`, violeta `#a78bfa`, dourado `#facc15`, Inter/Sora, glassmorphism suave, glows, motion reduzido respeitado.

### 3.4 Qualidade
- **34 testes** (vitest + fake-indexeddb) a passar; `npm run build` a passar.

---

## 4. Outdo vs Grind — tabela comparativa

| Área | Outdo | Grind atual | Estado | Prioridade |
|---|---|---|---|---|
| Rastreio diário de hábitos | Tasks agendadas (everyday/weekdays/onetime) | `frequencia` diária ou weekdays | ✅ | P2 |
| % por hábito/tarefa (volume/target) | Na lista do dia (formato `volume/target×100`) | Ring na row mostra **% semanal** (`week.pct`) | 🟡 | P1 |
| "Daily Progress" global do dia | `daily_log.score×100` (servidor) | Anel `overall` (média local das % do dia) | 🟡 | P2 |
| Streaks | Global do utilizador + popup | Por hábito, schedule-aware + celebração | ✅ | P2 |
| **Streak at risk** | Popup "streak at risk" (servidor) | **Não tem** | 🔴 | P1 |
| Progressive overload (subida) | `overload/eligible-tasks` + prompt | `evaluateAdjustment` automático + toast | ✅ | P2 |
| Deload (descida) | UI "deload" / calibrated friction | Modal `pendingDeload` com aceitar/recusar | ✅ | P2 |
| **Metas/Objetivos com prazo** | Goals (term, deadline, target acumulado) | **Não tem** | 🔴 | **P0** |
| **Sub-milestones** | `milestones[]` + `milestone_logs[]` | **Não tem** | 🔴 | P0 |
| **Tarefas one-time** | Modo `onetime` | **Não tem** | 🔴 | **P0** |
| Cores/Categorias | Cores com cor+label+score | Categorias textuais (BODY/MONEY/…) | 🟡 | P2 |
| Score por core/categoria | `core.score` (servidor) | **Não tem** | 🔴 | P2 |
| Notas por dia | ❓ (não confirmado) | `entries.nota` + textarea | ✅ | P2 |
| Gráficos de progresso | recharts (página progress) | recharts (CompletionChart 7/30 + Stats) | 🟡 | P2 |
| Reordenação drag | dnd-kit | framer-motion Reorder | ✅ | P2 |
| **Chat/accountability IA** | AI Chat (Claude, limite diário) | **Não tem** | 🔴 | ❌ não copiar |
| **Logs diários automáticos (audits)** | AI gera daily log + score | **Não tem** (notas manuais) | 🔴 | ❌ não copiar |
| Redirecionamento produtivo (IA) | "outdo tells you what to do" | **Não tem** | 🔴 | ❌ não copiar |
| Manipulative design / essentialism | Marketing central | **Não tem** | 🔴 | ❌ não copiar |
| Lembrete | ❓ | Banner configurável no dashboard | 🟡 | P3 |
| Export/import de dados | ❌ (nuvem) | ✅ JSON local | ✅ | P2 |
| Local/offline/privado | ❌ (SaaS, Claude) | ✅ 100% local | ✅ | P2 |
| Preço | $7/mês (early $3.50) | Grátis | ✅ | P2 |
| i18n | EN apenas | pt/en | ✅ | P2 |
| Onboarding | Fluxo (`isFinalizingOnboarding`, paywall) | EmptyState motivacional | 🟡 | P3 |

---

## 5. Sistema de percentagens

**No Outdo** há três níveis distintos:

1. **Por tarefa** [confirmado, fórmula exata]: `min(floor(volume/target_volume×100), 100)`; `bool` → 0 ou 100. Mostrada na lista do dia.
2. **Por dia ("Daily Progress")**: `daily_log.score × 100` — o `score` é calculado no servidor (com possível intervenção de IA). Fórmula **não confirmada**. Hipóteses plausíveis:
   - **H1** — média das % das tarefas do dia (análoga ao `overall` do Grind);
   - **H2** — fração de tarefas concluídas no dia (ponderada ou não por prioridade);
   - **H3** — % ponderada por prioridade/unidade;
   - **H4** — avaliação gerada por IA do log diário.
   Sem acesso ao servidor não é possível distinguir; o mock do hero mostra % por tarefa (nível 1), não o score diário.
3. **Por core**: `core.score` (de `core/summary` e `progress/cores`) — também servidor, fórmula não confirmada.

**No Grind** (tudo local):
- `dayPct(habit, entry)` = `entry.completo ? 100 : min(100, round(valor/meta_atual×100))` — **a mesma fórmula do nível 1 do Outdo** (única diferença: `round` vs `floor`).
- Anel `overall` do Dashboard = **média aritmética dos `dayPct`** dos hábitos programados hoje → corresponde à hipótese **H1**.
- `weekProgress`/`monthProgress` = `done/required×100` sobre **sessões programadas** até hoje → conceito que o Outdo não expõe da mesma forma.

**Conclusão**: a matemática do Grind já é equivalente ou superior; falta apenas **apresentar a % do dia por hábito na lista** (em vez de/para além da % semanal) e, opcionalmente, um "Daily Progress" explícito. Fórmulas locais > fórmulas "caixa negra" do servidor.

---

## 6. Progressive Overload

**Outdo** [confirmado]: o trigger do prompt de overload é **um dia perfeito** (`daily_log.score >= 1`) → chama `overload/eligible-tasks` → UI "subir um alvo", uma vez por dia (`!l.overload`). O agendamento `progressive` = todos os dias + este auto-aumento. Também há "deload" (imagem `deload.png` associada a "Calibrated friction") e "goldilocks zone".

**Grind**: `evaluateAdjustment` — subida após `dias_sucesso_seguidos` (default 7) sessões programadas consecutivas (+`passo`); descida após `falhas_semana` (default 2) falhas em 7 dias (−`passo`, min 1), com modal de confirmação (`pendingDeload`), recusa (memorizada no dia), toasts e histórico de ajustes no detalhe. `deloadMetrics` (média 7 dias + delta) alimenta o modal.

**Comparação**:
- O Grind é **determinístico e transparente** (o utilizador vê os thresholds e o histórico); o Outdo é **caixa negra** (servidor/AI decide "eligible tasks").
- O Outdo recompensa **perfeição diária**; o Grind recompensa **consistência** (N consecutivos). O modelo do Grind é mais robusto para hábitos com frequência semanal (não penaliza dias não programados — corrigido na Fase 1).
- **Adaptações recomendadas** (P2): mostrar um *nudge* "🎯 pronto para subir?" quando `nextAdjustmentGuess === 'up'` e a meta atual está atingida — equivalente local e determinístico ao prompt do Outdo.

---

## 7. Audits

O termo "audit" no Outdo, segundo o marketing (*"Automatic audits — Forget manual logging. AI does everyday logs for you"*), refere-se a **logs diários automáticos gerados pela IA** + conversa com o assistente. No bundle do app **não existe** módulo, rota ou string "audit" (rota `/audit` → 404). Não é uma "auditoria" no sentido de análise periódica do Grind.

**Grind** já oferece o equivalente *manual e local*: nota do dia (200 chars) em cada hábito, histórico de ajustes e grelha mensal. A recomendação é **não** reproduzir logs gerados por IA (custo, privacidade, dependência de rede). Uma alternativa local de baixo custo (P2/P3) seria um **"Resumo do dia"** auto-gerado localmente a partir dos dados (ex.: "✓ 3/5 hábitos; 🔥 streak 12 em Meditação; meta de Corrida subiu para 5km") — determinístico, sem IA.

---

## 8. Accountability / IA

**Outdo** [confirmado]: AI Chat (Claude) em `/dashboard/chat` com limite diário de mensagens (funcionalidade paga), histórico, renomear/apagar, prompts sugeridos ("My weak spots", "Weekly reality check", "Analyze my mental traps") e "productive redirection" ("o AI diz-te o que fazer"). Ajuda a explicar o *streak at risk* e o *overload prompt*.

**Grind**: nada de IA — por design (local/offline/grátis). O accountability no Grind pode ser replicado de forma **determinística e local**:
- **Streak at risk** (P1): se um hábito programado hoje ainda não foi completado e o streak atual termina hoje, mostrar "⚠️ streak de N em risco". Fórmula local simples com os dados existentes.
- **"Próximo melhor passo"** (P2): sugerir o hábito programado mais em risco/mais perto da meta — redirecionamento "produtivo" sem IA.
- **Lembrete** já existe (banner); pode evoluir para notificação (requer PWA notification, decisão separada).

**Recomendação**: não integrar IA paga; capturar o **valor emocional** (nudges, celebrações, risco de streak) com regras locais. Já existem celebrações (confetti + toasts) na Fase 1 — o Grind está mais próximo do necessário do que parece.

---

## 9. UX/UI

**Outdo** [confirmado]: dark quase-preto `#030303` com gradiente violeta, cartões *glass* 7% branco, bordas 10% branco, violeta primário `#8277DB`/`#9E9AE5`, **verde de sucesso `#00ff8c`**, tipografia mono (JetBrains Mono) para display, grid de fundo, PWA, navegação *pill* móvel. Estética "premium dark grind".

**Grind**: dark `#080808`, painéis `#101012`/`#161618`, violeta `#a78bfa` (mesma família), **dourado `#facc15`** como acento de streak, Inter+Sora, glows e orbes ambiente, toggles animados, anéis de progresso, animações com `prefers-reduced-motion` respeitado.

**Comparação**: mesma família visual; o Outdo usa mais transparência/glass e um verde de sucesso; o Grind usa violeta+dourado. Detalhes de polimento a considerar (P2, opcional):
- Verde de sucesso para estado "feito" (hoje Grind usa violeta);
- Consistência do label de % (dia vs semana);
- Mostrar a etiqueta de tipo/unit na row (ex.: "6 min", "4h") — já existe no `detail` do Grind mas a row mostra "meta · frequência".
- **Não copiar** o tom agressivo do marketing ("cuts off your bullshit", "manipulative design").

---

## 10. Features que não vale a pena copiar

1. **AI Chat / accountability partner** — custo contínuo, cloud, privacidade violada, paywall. O Grind é offline por requisito.
2. **Logs diários automáticos por IA ("audits")** — dependência de rede e de API; o valor é replicável com resumo local determinístico.
3. **"Productive redirection" via IA** — substituível por "próximo melhor passo" local.
4. **Manipulative design** — forçar o utilizador a concluir via guilt/dark patterns é antiético e desnecessário; o Grind deve motivar, não manipular.
5. **Essentialism agressivo** — apagar automaticamente o que não é prioridade é destrutivo para dados do utilizador.
6. **Paywall/limites de mensagens** — o Grind é gratuito; não fazer *metering* de funcionalidades.
7. **Conta/cloud obrigatória** — o Grind é local; a nuvem (se alguma vez) deve ser opt-in de sincronização, nunca requisito.
8. **Score/percentagens "caixa negra" do servidor** — preferir fórmulas locais transparentes.

---

## 11. Bugs ou inconsistências restantes

Nenhum bug funcional conhecido nas áreas auditadas na Fase 1 (34 testes a passar). Observações de design/consistência (não são bugs):

1. **% na row é semanal, não do dia** — `HabitRow pct = week.pct`. Para utilizadores que esperam "quanto já fiz hoje" (como o Outdo mostra), pode confundir. Decisão de produto (P1): mostrar % do dia e/ou etiqueta de unidade.
2. **Dois agregados com escalas diferentes** — Dashboard `overall` = média das % do dia; Stats `avgWeek` = média das % semanais. Ambos são legítimos mas não são o mesmo número; convém não os colocar lado a lado sem rótulo.
3. **`descida_recusada` memorizada só por dia** — se o utilizador recusar e falhar de novo no dia seguinte, volta a propor. Por design, mas pode parecer repetitivo.
4. **Reminder é só banner in-app** — não é notificação; o hábito diário pode ser esquecido se o app não estiver aberto.
5. **Sem one-time / sem metas / sem score por categoria** — lacunas funcionais (vão para o roadmap), não bugs.
6. **`overall` dilui com muitos hábitos** — média simples; um dia com 1 de 10 feitos marca 10%, o que é honesto mas rígido. Ponderar por categoria (P2) é uma melhoria opcional.

---

## 12. Roadmap recomendado

**Fase 2A (P0) — Metas/Objetivos (Goals)**
- Novo conceito: uma **Meta** com `titulo`, `term` (curto/médio/visão), `unidade`, `target`, `deadline` opcional, `categoria`/`core`.
- Cada hábito associado contribui com `current_volume` (acumulação do que é registado).
- UI: criação de metas, página/lista com progresso `current/target×100` e contagem decrescente até `deadline`.
- Modelo local (tabela Dexie nova + migração v4), zero servidor.

**Fase 2B (P0) — Sub-milestones e tarefas one-time**
- Sub-milestones por hábito (opcionais) com `milestone_logs` (como no Outdo).
- Modo de agendamento `one-time`: hábito numa data específica (conceito "evento único"), respeitando `isScheduledDay`/streaks/stats já existentes.

**Fase 2C (P1) — Percentagens do dia no dashboard**
- Row mostra **% do dia** (`valor/meta×100`, já calculada em `dayPct`) + etiqueta de unidade (ex.: "6 min", "4h"); manter a % semanal disponível no detalhe.
- Explicitar "Daily Progress" como anel/título (o `overall` já o é).

**Fase 2D (P1) — Streak em risco + nudge de overload**
- **Streak em risco**: quando o streak atual termina hoje e o hábito ainda não está feito, mostrar aviso local.
- **Nudge de overload**: quando `nextAdjustmentGuess==='up'` e a meta está atingida, sugerir "pronto para subir?" (equivalente local do prompt do Outdo).

**Fase 2E (P2) — Score por categoria + gráficos**
- Score por categoria (média ponderada das % semanais dos hábitos ativos da categoria).
- Gráfico de tendência por categoria e por meta (recharts, já usado).

**Fase 2F (P2) — Polimentos**
- Verde de sucesso como estado "feito"; consistência de labels; resumo local do dia; ícone de tipo na row.

---

## 13. Prioridades P0 / P1 / P2

| Prioridade | Item | Motivo |
|---|---|---|
| **P0** | Metas/Objetivos com prazo (2A) | Única diferença estrutural grande; grande valor percebido |
| **P0** | Sub-milestones (2B) | Desbloqueia "metas com passos" |
| **P0** | Tarefas one-time (2B) | Cobre eventos pontuais; fecha lacuna de agendamento |
| **P1** | % do dia por hábito no dashboard (2C) | Alinhamento imediato com o expectável (Outdo); custo baixo |
| **P1** | Streak em risco + nudge overload (2D) | Accountability determinístico, sem IA; alto impacto motivacional |
| **P2** | Score por categoria (2E) | Enriquecimento; depende de 2A |
| **P2** | Gráficos/polimentos (2E/2F) | Incremental |
| **P3** | Onboarding, notificações reais | Acessórios |
| **❌** | IA, paywall, manipulative design | Fora dos requisitos/ética |

---

## 14. Estimativa de equivalência Outdo vs Grind

Estimativa subjetiva por área (0–100%), baseada na capacidade funcional, não no aspeto:

| Área | Equiv. atual | Após P0+P1 |
|---|---|---|
| Motor de tracking (diário/semana/mês) | 95% | 98% |
| Streaks | 90% | 95% |
| Progressive overload / deload | 90% | 98% |
| Sistema de percentagens | 70% | 95% |
| Cores/Categorias | 80% | 90% |
| Goals / milestones | 0% | 90% |
| Tarefas one-time | 0% | 100% |
| Dashboard / info-visual | 65% | 90% |
| Gráficos de progresso | 70% | 85% |
| Accountability / nudges (sem IA) | 40% | 85% |
| IA / audits automáticos | 0% | 0% (fora de âmbito) |
| **Média ponderada (funcional)** | **~65%** | **~88%** |

---

## 15. Recomendação final

1. **Não migrar para SaaS, não integrar IA paga.** O Grind é superior onde importa: local, offline, privado, gratuito, com lógica *schedule-aware* transparente e testada (34 testes). O Outdo usa "caixa negra" do servidor para percentagens, streaks e sugestões — o Grind não deve depender de ninguém para o seu motor.
2. **Prioridade máxima (P0): Metas + sub-milestones + one-time.** É a única diferença estrutural que o Outdo tem e que vale a pena; tudo o resto é apresentação ou IA.
3. **P1: % do dia no dashboard e streak em risco/nudge de overload.** Captura o "feeling" de accountability do Outdo de forma local e determinística.
4. **Não copiar** a camada de IA, o manipulative design, o essentialism agressivo nem o paywall.
5. **Ciclo seguinte**: implementar Fase 2A → 2B → 2C → 2D, mantendo os 34 testes verdes e adicionando testes para metas e one-time; depois reavaliar (Fase 2E/2F opcionais).