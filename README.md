# Grind 💪

Habit tracker sem desculpas — **local, offline, sem contas, gratuito.**

Dark, mobile-first PWA que rastreia hábitos diários/semanais/one-time com streaks,
progressive overload, deload, metas (goals) com prazos e milestones, categorias com
scores, notificações PWA locais e um Coach opcional de IA (Gemini).

## Stack

- **React 18 + Vite 6** (JSX, `src/`)
- **Zustand** — store global
- **Dexie / IndexedDB** — persistência local (esquema v4)
- **Tailwind CSS 3** + framer-motion + recharts (lazy-loaded)
- **Vitest + fake-indexeddb** — testes unitários
- **PWA** — service worker (`public/sw.js`), manifest, offline
- **Vercel serverless** — endpoint do Coach (`api/coach.js`)

## Instalação e dev

```bash
npm install
npm run dev        # http://localhost:5173
```

Sem API key, o app funciona na totalidade (excepto o Coach, que mostra um erro tratado).

## Build e preview

```bash
npm run build      # dist/ (PWA instalável, offline)
npm run preview    # serve dist/
```

## Testes

```bash
npm test           # vitest run — regressão completa
npm run test:watch
```

## Gemini (Coach — opcional)

1. Cria uma API key em https://aistudio.google.com/apikey (Gemini).
2. **Nunca** a coloques no frontend nem em `.env` local com prefixo `VITE_`.
   A key vive apenas **server-side** na variável `GEMINI_API_KEY`.
3. Para desenvolvimento local com o endpoint:
   - Instala a Vercel CLI: `npm i -g vercel`
   - Corre `vercel dev` e define `GEMINI_API_KEY` (ou usa `vercel env add`).
   - O endpoint `POST /api/coach` fica em `http://localhost:3000/api/coach`.
4. Para produção (Vercel): Settings → Environment Variables → `GEMINI_API_KEY`
   (e opcionalmente `GEMINI_MODEL`, default `gemini-2.0-flash`).

Frontend apenas: `VITE_COACH_URL` (opcional) sobrepõe o endpoint do Coach
(default `/api/coach`).

## PWA e notificações

- Instala pelo browser (Android/Chrome) ou iOS (Share → "Adicionar ao Ecrã Início").
- Offline completo: service worker com precache + runtime cache.
- **Notificações** são sempre opcionais e pedem permissão só após ativação nas
  Configurações. Lembretes: diário (hora configurável), aviso de streak em risco e
  sugestão de overload. Mecanismo 100% local via Service Worker (sem push/backend).
- Limitação iOS: só funcionam com a app instalada e o app aberto em primeiro plano;
  o fallback in-app (banner no Dashboard) mantém-se.

## Backup / importação

- Configurações → Exportar: gera um JSON local (dados v4: habits, entries,
  adjustments, goals, milestones).
- Configurações → Importar: restaura a partir do JSON (substitui tudo; backups
  antigos v1–v3 são tolerados).
- Todos os dados ficam **apenas neste dispositivo**.

## Variáveis de ambiente

Ver `.env.example`. Regras: a key do Gemini **nunca** com prefixo `VITE_`; nunca
commit `.env` com chaves reais.

## Documentação

- `AUDITORIA-FINAL.md` — auditoria técnica + comparação com o Outdo
- `AUDITORIA-OUTDO.md` — relatório de investigação do Outdo (Fase 2)
- `FASE-*-REPORT.md` — relatórios por fase