# FASE 2E — Polish / UX

## Implementado
Polimento visual e de consistência do Grind, sem alterar o motor de tracking. Estado de sucesso verde, resumo diário no Dashboard, indicador de tipo de hábito, diferenciação de One-Time Tasks, correção de labels em pt e consistência visual entre Goals/Categories. **Zero alterações** em `dayProgress`, `isDayCompleted`, streaks, progressive overload, scoring de categorias ou Goals.

## Estado visual de sucesso
Novo tom de sucesso verde `#34d399` (emerald-400), já usado nas tendências em Stats, aplicado de forma consistente:
- **HabitRow**: card em verde (bg/borda/glow) quando feito hoje; toggle ligado em verde com glow; `ProgressRing` e texto do `%` em verde quando `pct >= 100`; subtítulo "Done today" em `text-emerald-400`.
- **HabitDetail**: botão principal de concluir em verde com glow quando feito (onetime e quantidade/duração); texto "Feito hoje" em verde; slider `accentColor` verde quando concluído.
- **Dashboard**: anel central "Hoje" em verde com `text-glow-success` quando `overall >= 100` (novo utilitário CSS em `index.css`).
- **MonthlyGrid**: células concluídas em verde; legenda simplificada para 2 estados reais (vazio/concluído) — antes mostrava 4 tons de roxo para células binárias.

## Labels / i18n
- **pt.js corrigido**: `fullDays` "Dias 100%", `chartTitle` "Conclusão diária", `chart7` "7 dias", `chart30` "30 dias" (estavam em inglês).
- Removidas chaves mortas `dashboard.allDone` e `dashboard.remaining`; adicionadas `dashboard.completed/progress/remainingLabel` (pt: Feitos/Progresso/Por fazer).
- Verificada consistência pt/en: Hoje/Today, Semana/Week, Mês/Month, Progresso/Progress, Feito/Done, Meta/Goal, Hábito/Habit, Tarefa/Task, Categoria/Category — consistentes entre Dashboard, Stats, Habits, Detail e Goals.

## Daily Summary
Substituída a linha única de "faltam N hábitos" por um resumo compacto de 3 células (grid-cols-3, mobile-first) reutilizando apenas métricas existentes — **sem nova fórmula**:
- `Feitos` — `doneToday / scheduledCount`
- `Progresso` — `overall%` (dailyProgress)
- `Por fazer` — `remaining`

Cada célula acende em verde quando o estado correspondente está completo (tudo feito / 100% / 0 restantes). Não é renderizado quando `scheduledCount === 0`.

## Habit Type Indicators
Cada HabitRow mostra um glifo de tipo no início do subtítulo (sempre visível, mesmo quando concluído): `✓` binário, `#` quantidade, `⏱` duração, `📅` one-time. Leve (10px, opacidade reduzida) — o `truncate` absorve a largura extra em ecrãs estreitos.

## One-Time Tasks
- **HabitRow** e **Habits**: `border-dashed` no card de tarefas pontuais + glifo `📅` no subtítulo (que já mostra "Prazo {data}").
- O Dashboard já agrupa em secção própria "Para hoje". Nenhuma regra de lógica alterada.

## Goals / Categories
- **Goals**: estado "done" já usava emerald; badge de pausa muted; barra/checkbox com `cor` própria do goal — consistente, sem alterações de modelo.
- **Category Progress**: secção do Dashboard (score semanal + `▲/▼ pp`/`—`) e cards do Stats já consistentes entre si; **nenhuma fórmula de scoring alterada**.

## Mobile UX
- Resumo diário em `grid-cols-3` adapta-se a larguras estreitas; células compactas (`!p-2.5`).
- Glifos e badges novos não quebram layout: todos os textos usam `truncate`/`min-w-0`.
- Sem novos elementos que excedam 320px de largura útil.

## Testes
`npm test` → **8 ficheiros, 128 testes, 0 falhas** (nenhuma função pura alterada; sem necessidade de testes novos).

## Build
`npm run build` → OK, 1038 módulos (aviso de chunk size >500 kB pré-existente, sem nova dependência).

## Regressões
- Nenhuma alteração ao motor de tracking nem ao backup.
- Remoção de chaves i18n confirmada: sem referências remanescentes (`dashboard.allDone/remaining` não usados).
- Todos os estados (atRisk, nudge, streaks, overload) intactos.

## Limitações
- Verde é aplicado apenas onde representa "feito/concluído"; o CompletionChart mantém a cor de marca violeta (tendência, não estado de conclusão).
- Legenda do MonthlyGrid simplificada para 2 estados; não foi adicionada escala de intensidade (fora de âmbito).
- Sem gráfico temporal por categoria (opcional, reservado para a fase final).

## Próxima fase
FASE FINAL — AUDITORIA E COMPLETION (revisão geral, decisões de produto/IA e fecho do projeto).