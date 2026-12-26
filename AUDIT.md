# AUDIT.md — Grind

Auditoria da Fase 1, feita sobre o commit `78edddd` (tag `v0-funcional`).
Nenhum código da app foi alterado.

Legenda: **Bug** = comportamento errado verificado no código; **Risco** = problema potencial; **Nota** = observação.

---

## 1. Mapa de funcionalidades e ficheiros

| Funcionalidade | Ficheiros principais |
|---|---|
| Entrada da app, rotas, guards, PWA | `src/main.jsx`, `src/components/guards.jsx`, `src/components/AuthBootstrap.jsx`, `public/sw.js`, `public/manifest.json` |
| Shell da app: tabs, sidebar, nav móvel, modais | `src/App.jsx` |
| Estado global (hábitos, entries, goals, ajustes) | `src/store/useStore.js` |
| Persistência local (Dexie, schema v5) e import/export | `src/db/db.js` |
| Hábitos (criar/editar/pausar/apagar/reordenar) | `src/pages/Habits.jsx`, `src/components/HabitModal.jsx` |
| Ecrã Hoje | `src/pages/Dashboard.jsx`, `src/components/HabitRow.jsx`, `src/components/EmptyState.jsx`, `src/components/CompletionChart.jsx` |
| Detalhe do hábito (slider, nota, calendário, histórico) | `src/pages/HabitDetail.jsx`, `src/components/MonthlyGrid.jsx` |
| Metas e milestones | `src/components/GoalDetail.jsx`, `src/components/GoalFormModal.jsx`, `src/logic/goals.js` |
| Estatísticas e categorias | `src/pages/Stats.jsx`, `src/logic/stats.js`, `src/logic/categories.js` |
| Motor: datas, streaks, overload/deload, estados | `src/logic/dates.js`, `src/logic/streaks.js`, `src/logic/progressive.js`, `src/logic/state.js` |
| Definições, exportar/importar, notificações, push | `src/pages/Settings.jsx`, `src/store/settings.js`, `src/services/notifications.js`, `src/services/push.js`, `src/services/pushKeys.js`, `src/logic/notifications.js` |
| Contas e sync cloud (Supabase) | `src/store/auth.js`, `src/lib/supabase.js`, `src/services/sync.js`, `supabase/migrations/*.sql` |
| Coach IA | `src/pages/Coach.jsx`, `src/services/coach.js`, `src/logic/coach.js`, `src/logic/aiContext.js`, `api/coach.js` |
| Push no servidor | `supabase/functions/send-push/index.ts` |
| Landing pública | `src/pages/Landing.jsx`, `src/pages/landing/*` (9 secções + `anim.jsx`, `HeroVisual.jsx`, `ProductMock.jsx`) |
| Auth e onboarding | `src/pages/auth/*`, `src/pages/Onboarding.jsx`, `src/logic/onboarding.js`, `src/logic/nav.js` |
| Legal | `src/pages/legal/*` |
| i18n pt/en | `src/i18n/pt.js`, `src/i18n/en.js`, `src/i18n/index.js` |
| Estilo e animação | `src/index.css`, `tailwind.config.js`, `src/components/ui/*`, `src/components/icons.jsx` |
| Testes | `tests/*.test.js` (33 ficheiros) |
| Docs/reports antigos | `README.md`, `AUDITORIA-FINAL.md`, `AUDITORIA-OUTDO.md`, `RELATORIO.md`, `FASE-*-REPORT.md` |

**Estado dos dados na Fase 0:** o IndexedDB local no Chrome tinha 7 hábitos, 18 entries, 2 goals, 0 milestones e 0 adjustments (último acesso em 27-08-2026). O backup foi guardado em `C:\Users\afons\Documents\grind-data-backup-2026-12-26.json`. Não há acesso ao cloud sem sessão do utilizador.

---

## 2. O que é redundante ou pouco útil, e porquê

1. **Landing page inteira** (`src/pages/landing/*`, `Landing.jsx`): 9 secções, animações de scroll, cursor custom, rail de capítulos. É marketing e não serve o hábito de registar no dia a dia. Custo grande em código e bundle.
2. **Contas, Supabase e sync cloud** (`auth.js`, `supabase/`, `sync.js`, páginas auth): o produto é local-first e funciona sem isto. Hoje exige 2 migrações SQL, RLS, sync LWW e tombstones. Pode ficar opcional/removido na versão minimalista.
3. **Push no servidor** (`supabase/functions/send-push`, `push.js`, `pushKeys.js`, `002_push.sql`): muita complexidade para lembretes que as notificações locais já cobrem.
4. **Onboarding e “mantras”** (`Onboarding.jsx`, `logic/onboarding.js`): fluxo de 3 passos com metas, foco e frases motivacionais; pouco útil e contra a vibe sóbria.
5. **Categorias com score e tendência** (`logic/categories.js`, parte de `Stats.jsx` e `Dashboard.jsx`): métricas derivadas que adicionam ruído.
6. **Metas, milestones e one-time** (`GoalDetail.jsx`, `GoalFormModal.jsx`, `logic/goals.js`): úteis para alguns casos, mas são um segundo produto dentro do tracker. Candidatos a corte ou fase posterior.
7. **Gráfico de conclusão (Recharts)** (`CompletionChart.jsx`): 395 kB em chunk lazy só para um gráfico.
8. **Analytics e Speed Insights** (`@vercel/analytics`, `@vercel/speed-insights` em `main.jsx`): telemetria que contradiz “local/privado”.
9. **Coach IA** (`Coach.jsx`, `coach.js`, `aiContext.js`, `api/coach.js`): funcionalidade à parte, com custo de rede e API; o plano diz para a refazer na Fase 5.
10. **Landing/a11y e docs duplicados**: `AUDITORIA-FINAL.md`, `AUDITORIA-OUTDO.md`, `RELATORIO.md`, 6 ficheiros `FASE-*-REPORT.md` repetem o mesmo estado; `README.md` está desatualizado.
11. **Ficheiros ignorados no repo**: `.env`, `.env.local`, `.freebuff/` (perfis e logs de teste), `dist/`, `dev-audit.log`. O `.env.example` tem um bloco “Archil” que não é usado pela app.
12. **`src/pages/landing/anim.jsx`**: `Ghost` é decorativo e aparece em 6 secções; `Magnetic`, `SplitLetters`, `Cursor` só existem para a landing.
13. **`src/components/ui/Reveal.jsx`**: só usado na landing.

---

## 3. Bugs

1. **Nota do dia é apagada do campo ao guardar** — `src/pages/HabitDetail.jsx` (`saveNote`): depois de `setNote(...)`, faz `setNoteDraft('')`. A nota fica gravada, mas o textarea aparece vazio até o ecrã ser reaberto.
2. **Celebração de streak repete-se no slider** — `src/store/useStore.js` (`_setValue`): chama `postCompleteChecks(habitId, {}, adjustments)` com `entriesBefore = {}`. O streak anterior lido é 0, logo a condição `current > prevCurrent && (current > prevBest || milestone)` volta a disparar em cada valor que atinja a meta. Em hábitos de quantidade/duração a celebração pode aparecer várias vezes.
3. **Ajustes (adjustments) de hábitos apagados não têm tombstone** — `src/db/db.js` (`deleteHabit`): apaga entries e adjustments e cria tombstones para hábitos e entries, mas não para adjustments. No sync seguinte, `pullTable('adjustments')` pode voltar a trazer ajustes órfãos do cloud.
4. **Notificações de streak e overload não respeitam a hora do lembrete** — `src/logic/notifications.js` (`computeDueNotifications`): só o `daily` é comparado com `reminderTime`. `streak` e `overload` ficam devidos a qualquer hora do dia.
5. **`user_id` do cloud entra no IndexedDB local e no export** — `src/services/sync.js` (`pullTable` / `stripLocalOnly`): só remove `_sync`, por isso as linhas puxadas guardam `user_id`. O JSON exportado (e o backup da Fase 0) pode conter esse campo.
6. **Preferências locais não entram no backup** — `exportData` em `src/db/db.js` só exporta as 5 tabelas de dados. Idioma, notificações e hora do lembrete (`localStorage`) perdem-se ao importar noutro dispositivo.
7. **Docs desatualizadas (não é bug de código)** — `README.md`, `AUDITORIA-FINAL.md` e `FASE-FINAL-REPORT.md` dizem Coach com **Gemini**; o código usa **Groq** (`openai/gpt-oss-20b` em `api/coach.js`). `README.md` diz “sem contas”, mas a app tem auth e sync. `FASE-FINAL-REPORT.md` diz que não existe `.env`; existe localmente.
8. **Risco de segurança no endpoint do Coach** — `api/coach.js`: `Access-Control-Allow-Origin` reflete qualquer `origin` e o endpoint não tem autenticação nem rate limit; qualquer site pode gastar a quota do `GROQ_API_KEY`.
9. **`auth.js` escreve dados de login em `console.error`** — `logAuthEvent` emite comprimento de password, domínio do email, código e mensagem de erro. Não é a password, mas é ruído/privacidade desnecessário.
10. **Nota:** a exportação usa `version: 4` mesmo com schema Dexie v5 (`deletions` e `sync_state` ficam de fora). É coerente com o import, mas o número devia ser revisto.

---

## 4. IA

- **System prompt:** `COACH_SYSTEM_PROMPT` em `src/logic/coach.js`. É longo (~70 linhas): define voz (“direct, intense, minimal”), regras de usar só os dados fornecidos, limite de 40–80 palavras (máx. 90) para o daily, estrutura em 3 blocos (o que aconteceu / o que significa / o que fazer), uso explícito de palavrões e proibição de frases motivacionais genéricas. `buildCoachPrompt` acrescenta idioma, data, JSON do contexto e o tipo (`daily`/`weekly`/`ask`).
- **Dados que envia:** `buildAiContext` em `src/logic/aiContext.js` constrói um resumo com:
  - `date`, `daily` (progresso, programados, feitos, restantes, hábitos em risco de streak, overload),
  - `week` e `last7` (feitos/necessários/%),
  - `categories` (nome, daily, weekly, monthly, delta),
  - `habits` (nome, ícone, tipo, categoria, goal_id, meta, unidade, streak, melhor, % da semana, em risco, overload),
  - `goals` (nome, ícone, estado, %, tipo, dias restantes),
  - `onetime` (nome, ícone, prazo, atrasado).
  
  Não envia entries em bruto nem notas. `Coach.jsx` envia isto para `POST /api/coach` (endpoint configurável por `VITE_COACH_URL`).
- **Onde está a API key:** só no servidor. `api/coach.js` lê `process.env.GROQ_API_KEY` e chama `https://api.groq.com/openai/v1/chat/completions` (modelo `openai/gpt-oss-20b`). Não há nenhuma variável `VITE_*` com a key nem referência a Gemini no código. A key deve ser definida nas variáveis de ambiente da Vercel.
- **Modelo:** Groq, não Gemini (contrasta com o README).

---

## 5. Chaves ou segredos no código e no histórico do git

- **Código versionado:** nenhuma chave ou segredo real. Só aparecem nomes de variáveis (`GROQ_API_KEY`, `VITE_SUPABASE_*`, `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` em `send-push`) e placeholders em `.env.example` e `README.md`.
- **Histórico do git (todas as branches):** não encontrei chaves (`sk-…`, `gsk_…`, `AIza…`, JWT `eyJ…`, chave privada, service role) em commits. O único ficheiro de ambiente que já existiu no histórico é `.env.example`.
- **Ficheiros locais ignorados (não estão no git):**
  - `.env` tem `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY` e **`VAPID_PRIVATE_KEY` em texto simples**. A anon key é pública por design; a `VAPID_PRIVATE_KEY` é secreta e não deve sair desta máquina.
  - `.env.local` tem `VITE_DEV_MODE` (não encontrei uso no código).
  - O backup dos dados em `Documents` contém dados pessoais dos hábitos; não está no repo.

---

## 6. Elementos decorativos a remover

**App:**
- `AmbientOrbs` e orbes de fundo (`src/App.jsx`, `LoadingScreen.jsx`, `AuthLayout.jsx`, `DeluxeModal`, `CelebrationModal`).
- Glows e gradientes: `.text-glow-brand`, `.text-glow-success`, `.btn-brand` com gradiente e `box-shadow`, `shadow-glow`/`shadow-glow-brand` (`tailwind.config.js`), `drop-shadow` no `ProgressRing`, brilhos verdes em `HabitRow`/`HabitDetail`.
- `ConfettiBurst` e toasts animados (`ToastContainer.jsx`).
- `CelebrationModal` com emoji ⚡ a pulsar e contador animado.
- `CountUp` (contadores animados) em Dashboard, HabitDetail, CelebrationModal.
- Animações de entrada/saída de páginas e pills (`framer-motion` em `App.jsx`, `Dashboard.jsx`, `Stats.jsx`, `Habits.jsx`, `HabitDetail.jsx`, `Coach.jsx`, `HabitRow.jsx`).
- `animate-float-slow` e emoji gigante a flutuar no `EmptyState`.
- Splash com 💪 a pulsar (`App.jsx`, `LoadingScreen.jsx`).
- Emojis usados como ícones de UI (🔥, ↑, 🗑, ⠿, 📈, 📉, 🏆, ☕, ⚡).

**Landing (a landing inteira é decorativa para o objetivo do plano):**
- `GridSubstrate` (grelha animada), `Cursor` (cursor custom), `ScrollProgress` (barra de progresso), `Ghost` (palavras gigantes), `MaskLines`, `SplitLetters`, `Magnetic`, `Count`, `ScrollNumber`, `SectionRail`, secções com scroll “pinado” (`usePin`), animações de hero e de CTA.
- `public/robots.txt`, `public/sitemap.xml` e meta tags SEO em `index.html` se a landing sair.
