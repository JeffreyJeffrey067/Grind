# Grind 💪

**→ Live app: [grindhabits.vercel.app](https://grindhabits.vercel.app)**

Habit tracker **local-first, offline-first** — com landing page pública, contas,
onboarding e sync cloud opcional.

Dark, mobile-first PWA que rastreia hábitos diários/semanais/one-time com streaks,
progressive overload, deload, metas (goals) com prazos e milestones, categorias com
scores, notificações PWA locais e um Coach opcional de IA (Gemini).

## Stack

- **React 18 + Vite 6** (JSX, `src/`) + react-router-dom (rotas públicas/privadas)
- **Zustand** — store global
- **Dexie / IndexedDB** — persistência local (esquema v5)
- **Supabase** — Auth + Postgres (RLS), com sync local-first
- **Tailwind CSS 3** + framer-motion + recharts (lazy-loaded)
- **Vitest + fake-indexeddb** — testes unitários
- **PWA** — service worker (`public/sw.js`), manifest, offline
- **Vercel serverless** — endpoint do Coach (`api/coach.js`) + SPA fallback (`vercel.json`)

## Instalação e dev

```bash
npm install
npm run dev        # http://localhost:5173
```

Sem credenciais Supabase, o app corre em **local mode** (dev); as páginas de auth
mostram um aviso claro de configuração. Sem API key do Gemini, o Coach mostra um
erro tratado.

## Build e preview

```bash
npm run build      # dist/ (PWA instalável, offline)
npm run preview    # serve dist/
```

## Testes

```bash
npm test           # vitest run — regressão completa (inclui auth, onboarding, sync, RLS)
npm run test:watch
```

## Supabase (contas + sync)

1. Cria um projeto em https://supabase.com.
2. No SQL Editor, corre `supabase/migrations/001_init.sql` — cria profiles,
   user_preferences, goals, habits, entries, adjustments e milestones com
   **Row Level Security** (cada utilizador só vê os seus dados) e o trigger que
   cria o profile no signup.
3. Copia o URL e a anon key para `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   A anon key é pública por design — a RLS garante o isolamento. **Nunca** uses a
   service role key no frontend.
4. (Opcional) Configura o redirect de password reset para `https://site/update-password`.

### Arquitetura local-first

```
UI → Zustand → IndexedDB/Dexie → Sync layer → Supabase
```

O IndexedDB continua a ser a fonte rápida usada pela UI. Ao iniciar sessão, o
sync faz push das alterações locais, aplica eliminações (tombstones) e faz pull
do cloud — resolução determinística por *last-write-wins* (`updated_at`),
idempotente (os IDs locais são UUIDs/chaves determinísticas). A migração de dados
locais existentes acontece automaticamente no primeiro login, sem duplicar.

## PWA e notificações

- Instala pelo browser (Android/Chrome) ou iOS (Share → "Adicionar ao Ecrã Início").
- Offline completo: service worker com precache + runtime cache.
- **Notificações** são sempre opcionais e pedem permissão só após ativação nas
  Configurações. Lembretes: diário (hora configurável), aviso de streak em risco e
  sugestão de overload.
- **Server push (app fechada, incl. iOS)**: a Edge Function `send-push`
  (supabase/functions) envia Web Push no `reminder_time` de cada utilizador, no
  fuso horário dele — ver "Web Push (servidor)" abaixo.
- Sem push configurado, mantém-se o mecanismo local: Service Worker + snapshot
  IndexedDB + Periodic Background Sync (Chromium) quando instalado, e fallback
  in-app (banner no Dashboard).
- iOS exige iOS 16.4+ **e** app instalada no ecrã principal; no Safari tab não há
  API de notificações.

### Web Push (servidor) — ativação

1. Gera chaves VAPID e define os segredos:
   ```bash
   supabase secrets set VAPID_PUBLIC_KEY=<raw P-256 base64url — igual a VITE_VAPID_PUBLIC_KEY> \
     VAPID_PRIVATE_KEY=<priv base64url> CRON_SECRET=<segredo do cron>
   ```
2. Corre `supabase/migrations/002_push.sql` no SQL Editor (tabela
   `push_subscriptions` + `push_log`, com RLS).
3. Faz deploy da função: `supabase functions deploy send-push --no-verify-jwt`.
4. Agenda a execução horária (pg_cron + pg_net, ou agendador externo) com o
   header `x-push-cron-secret: <CRON_SECRET>`.
5. O cliente subscreve automaticamente quando o utilizador ativa notificações
   (Settings) e faz re-subscribe silencioso no arranque da app.

## Backup / importação

- Configurações → Exportar: gera um JSON local (dados v5: habits, entries,
  adjustments, goals, milestones).
- Configurações → Importar: restaura a partir do JSON (substitui tudo; backups
  antigos v1–v4 são tolerados).
- Com conta, os dados também vivem no cloud e são restaurados noutros dispositivos.

## Variáveis de ambiente

Ver `.env.example`. Regras: a key do Gemini **nunca** com prefixo `VITE_`; nunca
commit `.env` com chaves reais.

## Documentação

- `AUDITORIA-FINAL.md` — auditoria técnica + comparação com o Outdo
- `AUDITORIA-OUTDO.md` — relatório de investigação do Outdo (Fase 2)
- `FASE-*-REPORT.md` — relatórios por fase