# 🔍 Relatório da Audit — app Grind

**Resumo em 3 linhas:**
A app está saudável. Encontrei **1 bug grave** (hábitos apagados voltavam sozinhos) e **6 correções pequenas + 1 limpeza** — tudo arranjado. Verificado: **368 testes a passar** e o build de produção funciona.

---

## 🐛 O que estava torto (e já está arranjado)

### 1. Os hábitos apagados voltavam sozinhos 👻 — **o bug grave**
**O que se passava:** apagavas um hábito, ele desaparecia… e no sync seguinte as marcações dele vinham outra vez da nuvem, como um fantasma.

**Porquê:** a nuvem é como um carteiro teimoso. Quando apagavas o hábito, só dizias "apaguei o hábito" — mas não dizias "apaguei TAMBÉM os dias em que o fizeste". O carteiro via os dias na nuvem e entregava-os outra vez.

**A correção:** agora, ao apagar um hábito, também marcamos os dias dele como apagados. É como deixar um bilhete na porta: "isto já não vale, não voltes a entregar". O mesmo foi feito para os objetivos e os passos deles.

### 2. Os bilhetes de "apagado" juntavam-se para sempre 🗑️
Cada apagão deixava um bilhete guardado para sempre. Depois de anos, seriam milhares. Agora são limpos automaticamente depois de 90 dias (ninguém consegue ressuscitar algo apagado há 3 meses).

### 3. Importar um backup apagava tudo outra vez 😱
Se importasses um backup, os bilhetes velhos de "apagado" continuavam na app e podiam apagar os teus dados restaurados no sync seguinte. Agora, importar = recomeço limpo.

### 4. O Coach ficou mais leve e mais esperto 🤖
- Removi uma biblioteca inteira (groq-sdk) e passo a falar diretamente com o serviço → a app descarrega menos coisas.
- Quando o serviço está sobrecarregado, agora recebes a mensagem certa ("muitos pedidos") em vez de um erro genérico.

### 5. Notificações sem permissão 📵
O serviço de notificações tentava mostrar avisos mesmo sem permissão, o que rebenta ou força um aviso feio. Agora sai limpo se não houver permissão.

### 6. "Passo 1 / 4"… mas só há 3 passos 🧭
O ecrã de configuração inicial dizia "Passo X de 4" mas só mostra 3. Corrigido.

### 7. "1 dias de streak" 📅
Agora diz "1 dia de streak" e "2 dias de streak". (Em inglês ainda diz sempre "day streak" — funciona, mas merece o mesmo tratamento. Fica na lista de melhorias.)

### 8. Limpeza da casa 🧹
Apaguei ficheiros de lixo (logs antigos, um ficheiro temporário) e ensinei o git a ignorar logs, para não voltarem a aparecer.

---

## ✅ O que foi verificado

| Verificação | Resultado |
|---|---|
| Testes automáticos | **368/368 a passar** (30 ficheiros) |
| Build de produção | **Passa** sem erros |
| Novo teste de regressão | Criado: prova que apagar hábito/objetivo marca tudo como apagado |

---

## 💡 Melhorias sugeridas (ainda NÃO feitas — só ideias)

1. **A app anda com uma mochila pesada 🎒** — o ficheiro principal de JavaScript tem 653 kB. Podia ser dividido em partes mais leves, e a app abriria mais rápido no telemóvel, sobretudo com rede fraca.
2. **Botão de "sincronizar agora"** — hoje o sync acontece sozinho; um botão em Definições daria paz de espírito ("já ficou guardado na nuvem?").
3. **Singular/plural em inglês** — "1 day streak" vs "2 days streak".
4. **Lembrete de backup** — um aviso amigável de X em X semanas: "já exportaste os teus dados?".

---

## 📦 Estado do trabalho

- **Tudo está feito mas POR COMMITTAR.** Ou seja: as mudanças estão no teu projeto, mas ainda não foram guardadas na história do git.
- 26 ficheiros tocados: +110 linhas novas, −460 linhas removidas (maior parte era lixo apagado).

## 📱 Como testar no telemóvel

1. Faz commit e push (posso fazê-lo eu — só diz).
2. Espera o deploy acabar.
3. Abre a app no telemóvel, **e força um reload da PWA** (fecha e reabre, ou atualiza duas vezes) para o service worker novo chegar.
4. Testa: apaga um hábito → força um sync (abre a app noutro momento/dispositivo) → confirma que ele **não volta**.
