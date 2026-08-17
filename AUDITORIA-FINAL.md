# AUDITORIA FINAL — GRIND

Auditoria completa após Fases 1–2E + AI Coach (Fase A) + Notificações (Fase B).
Identifica problemas reais corrigidos na Fase D (Bug Hunt) e fecha com comparação Outdo (Fase E).

Data: 2026-08-17 · Base de testes: 169 (a crescer na Fase D/G) · Build OK

Legenda:
- ✅ verificada (por código/testes)
- ⚠️ problema real encontrado (corrigido na Fase D)
- 🟡 limitação real de plataforma/browser (documentada, fallback in-app)
- ⛔ não aplicável / deliberadamente fora do âmbito
- 🔴 NOT VERIFIED — requer teste manual em dispositivo/browser real

---

## 1. TRACKING ✅

| Área | Estado | Notas |
|---|---|---|
| Hábitos diários | ✅ | `isScheduledDay` com `frequencia === 'diaria'` → sempre programado |
| Hábitos semanais | ✅ | `frequencia` array de dow; `isScheduledDay` por `getDay`; testado em `dates.test.js`/`stats.test.js` |
| Dias não programados | ✅ | `isDayCompleted` só conta em dias programados; `countDoneInRange`/`scheduledCountInRange` são schedule-aware |
| Rollover da meia-noite | ✅ | `checkDayRollover` a cada 30s + `visibilitychange`; `todayKey()` local |
| Streak | ✅ | `computeStreaks` schedule-aware (pula dias não programados); testado |
| Streak em risco | ✅ | `isStreakAtRisk` (ativo + programado hoje + não feito + streak>0); testado |
| Progressive overload | ✅ | `evaluateAdjustment` (N sucessos→subida, M falhas→descida); teste de regras em `progressive.test.js` |
| Deload | ✅ | `pendingDeload` com aceitar/recusar; `descida_recusada` por dia |
| Notas | ✅ | `setNote`/`upsertEntry` por dia; exibidas em HabitDetail/MonthlyGrid |
| Valores parciais | ✅ | `dayProgress` com `valor/meta`; slider em HabitDetail; slider `accentColor` verde quando completo |
| Entradas completas | ✅ | `completo` explícito + `valor>=meta`; toggleToday completo→apaga (ou mantém nota) |

## 2. GOALS ✅

| Área | Estado | Notas |
|---|---|---|
| Criação/edição | ✅ | GoalFormModal; `createGoal`/`updateGoal` |
| Pausa/retoma | ✅ | `toggleGoalActive`; badge em GoalDetail |
| Prazo / atraso | ✅ | `goalStatus` → active/done/overdue/paused; `daysLeft` |
| Volume | ✅ | `accumulateVolume` para hábitos quantidade/duração ligados |
| Milestones | ✅ | `createMilestone`/`toggleMilestone`/ordem por goal |
| Goal↔Habit | ✅ | `goal_id` no hábito; select no HabitModal |
| Apagar hábitos ligados | ✅ | `removeGoal` desliga `goal_id` nos hábitos e apaga milestones (também `deleteGoal` em db) |
| Backups | ✅ | export/import v4 inclui goals+milestones; import tolera backups antigos (sem goals → `[]`) |

⚠️ **Inconsistência**: `Habits.jsx` lista metas pausadas e ativas; o Dashboard lista apenas ativas. Deliberado: Habits é a superfície de gestão (só ali se reabre uma meta pausada). Documentado, não corrigido.

## 3. ONE-TIME ✅

| Área | Estado | Notas |
|---|---|---|
| Criação | ✅ | tipo onetime; `data_prazo` obrigatório no modal |
| Deadline | ✅ | `isOneTimeDue`; secção "Para hoje" no Dashboard |
| Conclusão | ✅ | toggle binário; green state (2E) |
| Exclusão de streaks | ✅ | `computeStreaks` → `{current:0,best:0}` para onetime |
| Exclusão de progressos recorrentes | ✅ | excluído de `dailyProgress`, categorias, overload, weekly |
| Dashboard | ✅ | agrupado na secção "Para hoje"; `border-dashed` + 📅 (2E) |

## 4. CATEGORIES ✅

| Área | Estado | Notas |
|---|---|---|
| Predefinidas | ✅ | `CATEGORIAS` ['BODY','MONEY','HEALTH','MIND','GERAL']; ordenadas primeiro |
| Custom | ✅ | texto livre (max 16 chars); ordenadas por nome depois das predefinidas |
| Daily score | ✅ | `categoryDailyProgress` (média de dayProgress; null se nenhum elegível programado hoje) |
| Weekly/Monthly | ✅ | `categoryPeriodProgress` = Σdone/Σreq (peso por sessão); null quando req=0 |
| Trend | ✅ | `categoryWeeklyTrend` → delta em pp; null quando prev não existe |
| Null vs 0 | ✅ | null = "sem dados", 0 = "0%"; UI distingue (`—` vs `0%`) |

## 5. PWA ✅ / 🔴

| Área | Estado | Notas |
|---|---|---|
| Instalação | ✅ | manifest completo + icons 192/512/maskable; display standalone |
| Offline | ✅ | `sw.js`: precache raiz + runtime cache; navigations network-first com fallback cache |
| Reload | ✅ | `skipWaiting` + `clients.claim` |
| Service worker | ✅ | register em PROD; handler `notificationclick` adicionado na Fase B |
| Cache | ✅ | `grind-v1`; assets hasheados em runtime |
| Atualização | ✅ | navigation network-first revalida index.html |
| Manifest/icons | ✅ | presentes em `public/` |
| Instalação/offline em dispositivo real | 🔴 | NOT VERIFIED — requer PWA instalada em Chrome Android / Safari iOS |

🟡 **Limitação iOS**: notificações só aparecem com a app instalada como web app; background delivery não é garantido sem push. Documentado em Settings e no report final; fallback in-app (banner do Dashboard) mantido.

## 6. MOBILE 🔴 (revisão estática ✅, validação em dispositivo 🔴)

| Área | Estado | Notas |
|---|---|---|
| 320/375/390/430px | 🔴 | NOT VERIFIED em ecrãs reais; revisão estática feita |
| Bottom navigation | ✅ | `grid-cols-5`; `max-w-md`; safe-area inferior |
| Modais | ✅ | bottom sheets `max-h-[90dvh]`, scroll interno |
| Sliders | ✅ | range custom (thumb 22px); largura flex |
| Drag/reorder | ✅ | `Reorder` com `touchAction: none` |
| Safe areas | ✅ | `env(safe-area-inset-*)` em body, nav, modais |
| Teclado | ✅ | inputs 16px (evita zoom iOS) |
| Scroll | ✅ | `overscroll-contain` em modais; `no-scrollbar` |
| Truncamento | ✅ | `truncate` + `min-w-0` nas linhas |
| Overflow horizontal | ✅ | `overflow-x: clip` no body |
| PWA fullscreen | 🔴 | NOT VERIFIED em dispositivo |

## 7. UI/UX ✅

| Área | Estado | Notas |
|---|---|---|
| Estados vazios | ✅ | EmptyState (Dashboard), "Nothing here" (Habits/Stats), avisos de milestone/goal vazios |
| Loading | ✅ | splash 💪 até `init()`; Coach "Thinking…" |
| Erros | ✅ | import inválido, coach errors tipados, import confirm modal |
| Sucesso | ✅ | green state 2E (row/toggle/anel/calendário) + celebration + toasts |
| Goals | ✅ | badges status, barra de cor própria, milestones |
| Categories | ✅ | Dashboard compacto + Stats detalhado, tendência em pp |
| Stats | ✅ | StatCards + por-hábito + por-categoria |
| Dashboard | ✅ | resumo diário (2E), atenção (2C), chart, categorias, metas |
| PT/EN | ✅ | dicionários completos; pt corrigido na 2E |
| Cores/espaçamentos | ✅ | tokens Tailwind consistentes |
| Acessibilidade básica | ✅ | `role="switch"`, `aria-label` nos botões de ícone; faltam focus-visible por toda a parte (melhoria futura) |

⚠️ ~~**Stats "Today"**: denominador usa **todos** os hábitos ativos, incluindo os não programados hoje; o Dashboard usa apenas programados.~~ → **CORRIGIDO na Fase D** (passa a contar só hábitos programados hoje; `isScheduledDay`).

⚠️ ~~**Habits detail de duração**: sem fallback de unidade "min" para hábitos de duração sem unidade~~ → **CORRIGIDO na Fase D** (fallback ` min` alinhado com HabitRow/HabitDetail).

## 8. DATA INTEGRITY ✅

| Área | Estado | Notas |
|---|---|---|
| IndexedDB | ✅ | Dexie, versões 1→4 com upgrades; transações rw em delete/import |
| Export | ✅ | `exportData` v4 (habits/entries/adjustments/goals/milestones + versão + data) |
| Import | ✅ | valida arrays; backup antigo tolerado; transação atómica (clear+bulkAdd) |
| Backups antigos | ✅ | v1–v3 sem goals/milestones → defaults |
| IDs | ✅ | `crypto.randomUUID()` (habits/goals/milestones); entries `habit_id|date` |
| Dados duplicados | ✅ | upsert por `[habit_id+data]`; import substitui tudo (bulkAdd com IDs únicos do backup) |
| Import inválido | ✅ | JSON malformado → erro; arrays em falta → erro; modal de confirmação |
| Operações assíncronas | ✅ | store `await` antes de `set`; `postCompleteChecks` usa snapshot antes/aplicação |
| Reload durante operações | ⚠️ | races possíveis em toggles rápidos (duplo-tap) e em `reorderHabits` durante reload → mitigado na Fase D (guardas) |

⚠️ ~~**Race no toggle duplo**: `toggleToday` não tem guarda anti-reentrância; duplo-tap rápido pode duplicar efeitos (ex.: celebração).~~ → **CORRIGIDO na Fase D** (serialização `withLock` por `habitId|data` em `toggleToday` e `setValue`).

## 9. PERFORMANCE ✅

- Bundle inicial (antes da Fase D): **879 kB min (262 kB gzip)** — acima do aviso de 500 kB; principal responsável: **Recharts** (apenas usado em `CompletionChart`).
- ⚠️~~Decisão: code-split~~ → **CORRIGIDO na Fase D**: `CompletionChart` carregado com `React.lazy` + `Suspense` → Recharts sai do chunk inicial.
- **Resultado (build Fase D)**: `index-*.js` **483.83 kB (152.88 kB gzip)** — abaixo do limite de 500 kB, **sem warning de chunk**; `CompletionChart-*.js` (Recharts) 395.53 kB lazy em chunk separado.
- Sem outras otimizações (lista de hábitos é pequena; loops de range por dia são O(30)).

## 10. SECURITY ✅

| Área | Estado | Notas |
|---|---|---|
| Gemini API key | ✅ | **nunca** no frontend; `GEMINI_API_KEY` server-side em `api/coach.js`; `.env.example` documenta o aviso |
| Endpoint | ✅ | `POST /api/coach` valida tipo/contexto/pergunta; `readBody` limita 1 MB |
| Input do utilizador | ✅ | pergunta max 500 chars; contexto serializado compacto (não envia IndexedDB bruta) |
| Erros | ✅ | códigos tipados (no-key, rate-limit, timeout, upstream, invalid, bad-request) |
| CORS | ✅ | reflect do origin (app estática de origem única; dev localhost funciona) |
| Exposição de dados | ✅ | apenas o `buildAiContext` resumido sai para a API |
| Rate limiting | 🟡 | sem autenticação/rate-limit no endpoint (Vercel serverless stateless); `429` do Gemini é propagado; nota: aceitável para app pessoal local-first, documentado no report final |

---

## CONCLUSÃO DA AUDITORIA

- Motor de tracking, goals, one-time, categorias e integridade de dados: **✅ sólidos**, cobertos por 169 testes (12 ficheiros).
- Problemas reais encontrados e **corrigidos na Fase D**: Stats "Today" (denominador), Habits detail duração (unidade), race no toggle/slider (serialização `withLock`), bundle Recharts (lazy-load → abaixo do limite de 500 kB).
- Limitações de plataforma documentadas: notificações iOS/background, PWA em dispositivo real, focus-visible.
- Validações em dispositivo real: **NOT VERIFIED** (lista em §5/§6) — ver FASE-FINAL-REPORT.md.

---

## 11. COMPARAÇÃO COM OUTDO (Fase E)

Contexto: relatório técnico original em `AUDITORIA-OUTDO.md` (Fase 2, 34 testes). Comparação **atualizada ao estado v1.0** (pós Goals, One-time, Streak-at-risk, Overload nudge, Categories, AI Coach, Notifications, 2E polish).

Legenda (Fase E): ✅ implementado (igual ou superior) · 🟡 parcial/diferença deliberada · 🔴 lacuna real · ❌ deliberadamente não copiado (com motivo).

| Área | Outdo | Grind v1.0 | Estado |
|---|---|---|---|
| Rastreio diário de hábitos (diário/semana) | everyday/weekdays | `frequencia` diária/weekdays | ✅ |
| Tarefas one-time | modo `onetime` | tipo `onetime` + deadline + secção "Para hoje" | ✅ |
| % por hábito (volume/target) | fórmula `min(floor(vol/target×100),100)` | mesma fórmula local (`round`); ring semanal na row | ✅ |
| Daily Progress global | `daily_log.score` (servidor) | anel `overall` local (média das % do dia) | ✅ |
| Streaks | global do utilizador | por hábito, schedule-aware | ✅ |
| Streak em risco | popup (servidor/AI) | local `isStreakAtRisk` + banner Dashboard | ✅ |
| Progressive overload | prompt servidor após dia perfeito | automático local após N consecutivos + toast | ✅ |
| Deload | UI "calibrated friction" | modal aceitar/recusar + métricas + histórico | ✅ |
| Metas (Goals) com prazo | term/deadline/target | goals + prazos + atraso + volume + milestones | ✅ |
| Sub-milestones | `milestones[]` + logs | milestones por goal, checkable | ✅ |
| Cores/Categorias com score | `core.score` (servidor) | categories daily/weekly/monthly/trend (pp) local | ✅ |
| Notas por dia | ❓ | `entries.nota` (200 chars) | ✅ |
| Gráficos de progresso | recharts | recharts (7/30 dias, lazy-load) | ✅ |
| Reordenação drag | dnd-kit | framer-motion Reorder | ✅ |
| Notificações | não tem | PWA local (permissão, daily/streak/overload, SW) | ✅ (superior) |
| Offline/PWA | parcial (SaaS) | total (SW, precache, runtime cache) | ✅ |
| Export/import | ❌ (nuvem) | JSON local | ✅ |
| i18n | EN | pt/en | ✅ |
| Lembrete | ❓ | banner configurável + notificação diária | ✅ |
| Chat/accountability IA | Claude, pago, limite diário, cloud | Coach Gemini **opcional**, grátis, key server-side | 🟡 ver diferença deliberada 1 |
| Logs diários automáticos (audits) | IA gera daily log | não (notas manuais + resumo diário local) | ❌ ver diferença deliberada 2 |
| "Redirecionamento produtivo" (IA) | "AI tells you what to do" | nudge local determinístico (streak at risk + overload) | ✅ (local, sem IA) |
| Manipulative design / essentialism | central no marketing | ausente | ❌ ver diferença deliberada 3 |
| Paywall / metering | $7/mês, limites | grátis, sem limites | ❌ ver diferença deliberada 4 |
| Conta/cloud obrigatória | sim | não, 100% local | ❌ ver diferença deliberada 5 |
| Percentagens "caixa negra" | servidor/AI decide | fórmulas locais transparentes e testadas | ✅ (superior) |

### Diferenças deliberadas (explicadas)

1. **AI Coach vs AI Chat pago**: o Outdo faz do chat o produto central (pago, limites diários, cloud, histórico no servidor). O Grind implementa o mesmo valor de **forma opcional e local-first**: o Coach (Gemini `gemini-2.0-flash`) é opcional, grátis, sem limites/merering, a API key vive **apenas no servidor** (`api/coach.js`), e o contexto enviado é um resumo compacto (nunca a IndexedDB bruta). O app funciona perfeitamente sem IA. → 🟡 (diferença deliberada de arquitectura: privacy + cost + no lock-in).
2. **Logs automáticos por IA (audits)**: não copiados — gerar logs/score por IA introduz dependência de rede/API e custo contínuo; o Grind oferece equivalente local e determinístico (notas por dia + resumo diário + histórico de ajustes). → ❌ (fora dos requisitos de privacidade/custo).
3. **Manipulative design / essentialism agressivo**: não copiado por princípio — motivar, nunca manipular (sem guilt, sem dark patterns, sem apagar dados do utilizador). → ❌ (ética de produto).
4. **Paywall / metering**: o Grind é gratuito; nenhuma funcionalidade é limitada. → ❌ (requisito do projeto).
5. **Conta/cloud obrigatória**: o Grind é 100% local (IndexedDB), sem contas, sem nuvem; se houver futuro sync, será opt-in. → ❌ (requisito do projeto).

### Lacunas reais (🔴) vs Outdo

- Nenhuma lacuna funcional estrutural identificada na versão v1.0. Únicas áreas de "menos" são deliberadas (acima) ou de polimento futuro: onboarding guiado multi-passo, sub-milestones por *tarefa* (o Outdo permite milestones dentro de tasks; o Grind tem milestones por meta), e temas/cores por categoria mais rica.