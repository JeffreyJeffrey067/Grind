# Grind: plano

## Objetivo
Habit tracker minimalista e focado em produtividade, com vibe lifemaxxing sóbria. Open-source. PWA e IPA (sideload por PC).

## Regras para a ferramenta de coding
- Lê este ficheiro antes de começar.
- Uma fase de cada vez. Para no fim e espera pela minha aprovação.
- Um commit por alteração que funcione.
- Não mudes o esquema da base de dados (Dexie) sem migração: não posso perder dados.
- Testa criar, editar, marcar e apagar hábitos no fim de cada fase.

## Fase 0: segurança
- Commit do estado atual e tag `v0-funcional`.
- Exportar o JSON dos dados e guardar fora da pasta.

## Fase 1: auditoria (sem alterar código)
Criar AUDIT.md com:
1. Mapa de funcionalidades e ficheiros
2. O que é redundante ou pouco útil, e porquê
3. Bugs
4. IA: system prompt, dados que recebe, onde está a API key
5. Chaves ou segredos no código e no histórico do git
6. Elementos decorativos a remover

## Fase 2: cortes
Remover só o que eu aprovar a partir do AUDIT.md.

## Fase 3: redesign minimalista
- Ecrã principal "Hoje": lista, um toque para marcar, progresso do dia.
- Fundo #080808, um único acento, muito espaço, poucas animações.
- Identidade própria, sem copiar o outdo.

## Fase 4: produtividade (uma a uma)
1. Versão mínima de cada hábito para dias maus
2. Temporizador de foco ligado ao hábito
3. Revisão semanal: o que falhou, em que dias, o que ajustar

## Fase 5: IA
- System prompt curto e direto, sem frases motivacionais.
- Enviar dados reais: últimas semanas, falhas por dia, streaks, tendências.
- Resposta com uma observação e uma ação concreta.
- Nenhuma chave no frontend.

## Fase 6: open-source
- README, licença (MIT), .gitignore.
- Só tornar o repo público depois das fases 1 e 3.

## Fase 7: IPA
- Capacitor por cima da app atual.
- GitHub Actions (macOS) a gerar o IPA sem assinatura.
- Importar o JSON na app nova.
- Nativo: notificações locais e haptics. Widgets só mais tarde.
- Instalar com Sideloadly.
