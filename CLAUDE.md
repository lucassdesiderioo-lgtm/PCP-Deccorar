# CLAUDE.md — Contexto do Projeto PCP Deccorar

> Leia este arquivo **inteiro** antes de qualquer alteração no código.
> Ele contém regras de negócio que **parecem bugs mas são intencionais**.
> Alterar código sem ler esta seção já causou perda de dados de estoque em produção.

> 🗣️ **Idioma:** responda ao usuário **sempre em português** — todas as
> mensagens de chat, resumos e explicações. Vale para todo o projeto.

---

## 0. PROTOCOLO — toda tarefa tem começo, meio e fim

> Vale para **toda** sessão (Mac ou nuvem), de qualquer tamanho. O dono decide as
> regras e acompanha pelo relatório — e se perde quando regra e código mudam sem
> ele ver. **Este protocolo não é opcional, nem "só dessa vez".**

### O dono fala em dois momentos, e só neles

```
  ① COMEÇO ──▶ ✋ "pode seguir" ──▶ ② MEIO ──▶ ③ REVISÃO ──▶ ④ FIM ──▶ ✋ "pode subir"
  entender e    (aprova o plano)    construir   outros olhos   deixar      (aprova merge/deploy)
  planejar                          e testar    procuram furo  em ordem
```

Entre um ✋ e outro, trabalhe sozinho — **inclusive na ③ REVISÃO: o achado
confirmado se conserta sem pedir aprovação**, a não ser que o conserto mude regra. **Fora deles, só interrompa por um motivo:
apareceu uma regra de negócio que precisa mudar.**

### Como o dono abre uma tarefa

Ele pode começar a mensagem com uma palavra. Se não começar, **você classifica e diz qual é**.

| Palavra | Significa | Precisa de spec? |
|---|---|---|
| `CONSERTO:` | o sistema deveria fazer e não faz | não |
| `AJUSTE:` | mudar algo pequeno sem mudar regra | não |
| `REGRA:` | mudar como a fábrica trabalha | **sim** |
| `NOVIDADE:` | algo que não existe | **sim** |
| `FASE:` | construir a próxima fase de uma spec de `docs/specs/` | já tem |

**`REGRA` ou `NOVIDADE` sem spec aprovada: não construa.** Explique que precisa ser
desenhado no Projeto do Claude primeiro e ofereça um rascunho de spec.

**Um `CONSERTO` que exige mudar regra vira `REGRA`.** Pare e avise — é exatamente
assim que a bagunça começa.

### O semáforo de risco — define o cuidado

| | Mexe em | Cuidado exigido |
|---|---|---|
| 🟢 | texto, cor, posição, tamanho, tela de escritório | plano curto (3 linhas) |
| 🟡 | comportamento de tela, bipe, cálculo exibido, relatório | plano completo + teste |
| 🔴 | **estoque, acesso/permissão, etiqueta/NF, dados de produção, schema** | plano completo + **teste escrito antes do conserto** + backup + deploy fora do horário de expedição |

Na dúvida entre duas cores, use a mais alta.

---

### ① COMEÇO — entender antes de mexer

1. Leia a seção deste arquivo sobre o assunto e, se houver, a spec em `docs/specs/`.
2. Investigue no código real (nunca de memória).
3. Apresente o **PLANO**, neste formato, em português de fábrica:

```
📋 PLANO
Tipo: CONSERTO | AJUSTE | FASE N da spec X        Risco: 🟢 | 🟡 | 🔴
O que está acontecendo: (a causa, ou o que vai ser feito)
O que vou mudar: (arquivos, em 1 linha cada)
Regra de negócio muda? NÃO  |  SIM → antes: … / depois: …
Como vou testar: …
Fica de fora: …

📍 LUGAR
Telas novas: nº · nome · módulo · bloco · liga-se a      (ou "nenhuma")
Abas novas: tela · aba · mesmo assunto da tela? sim      (ou "nenhuma")
Módulo novo ou inaugurado: nome                          (ou "nenhum")

🔐 ALÇADA
Telas novas: nº · nome · módulo · nível        (ou "nenhuma")
Ações novas: chave · nível · tela · sensível?   (ou "nenhuma")
Setores novos: nome · nível                     (ou "nenhum")
Quem recebe: só o Admin Geral, até o dono marcar
```

> ⚠️ **O BLOCO 🔐 ALÇADA NUNCA SOME** (R-ALC-07, spec `ACESSO-POR-TELA-E-NIVEL`,
> decisão do dono em 04/11/2026: *"tudo que for novo no sistema, a partir de
> hoje, tem que ser revisado e entrar no controle de alçadas"*). Tarefa sem nada
> novo escreve "nenhuma / nenhum" — o bloco vazio é a prova de que alguém olhou.

> ⚠️ **O BLOCO 📍 LUGAR TAMBÉM NUNCA SOME** (R-ORG-13, spec
> `ORGANIZACAO-DO-SISTEMA`, decisão do dono em 10/11/2026: *"a spec não pode criar
> uma tela nova do nada"*). Toda tela, aba ou função nova diz o **módulo do
> assunto** dela (um dos 18 da §22), o **bloco** e a que se liga. Aba de outro
> assunto é tela. Módulo que não está na lista: **pare e proponha ao dono** —
> nada se desenha antes da aprovação (R-ORG-03).

4. **✋ Espere o "pode seguir".**

### ② MEIO — construir só o combinado

5. Faça **só** o que está no plano. Siga a §13 (backup, `node --check`, teste de segurança).
6. **Achou outro problema?** Anote para o relatório. Não conserte junto.
7. **Precisa mudar uma regra que não estava no plano?** Pare e pergunte. Nunca decida sozinho,
   mesmo que pareça bug óbvio — metade das regras deste arquivo *parecem* bug.

### ③ REVISÃO — outros olhos procuram o furo que os seus testes não pegaram

> Decisão do dono, 07/11/2026 (linha em `docs/DECISOES.md`): *"depois da
> construção e validação com os seus testes deveríamos ter uma nova etapa onde
> fazemos uma revisão do que foi feito para encontrar algum furo"*. Os testes de
> quem construiu provam que o código faz o que **ele entendeu**; a revisão
> procura o que ele não entendeu.

Os agentes moram em **`.claude/agents/`** (o README de lá diz quando usar cada
um). Nenhum deles sabe regra de cor: leem este arquivo e `docs/regras/` a cada
uso. Nenhum edita, faz commit ou deploy.

**O tamanho da revisão segue o risco do semáforo:**

| | Revisão |
|---|---|
| 🟢 | não precisa (texto, cor, papel) |
| 🟡 | `revisor-fabrica` + `verificador` em cada achado; `testador-tela` se mexeu em tela |
| 🔴 | o mesmo, com o revisor dividido por área quando o diff é grande (estoque, acesso, dados), e o `testador-tela` sempre que houver tela, rota de tela ou permissão |

**O ciclo, sem parar para o dono:**

R1. Testes passando (os seus, os do diff e a suíte da área).
R2. **`revisor-fabrica` recebe só o que mudou — nunca a sua explicação** do que
    foi feito. Quem lê a explicação tende a concordar com ela.
R3. **`verificador` em cada achado.** Só o CONFIRMADO vira trabalho. O NÃO
    CONFIRMADO vai ao FECHAMENTO com o motivo; o PLAUSÍVEL vai ao FECHAMENTO
    como dúvida, dizendo o que faltou para confirmar.
R4. **Achado confirmado no que você construiu: conserte sozinho, sem perguntar**,
    do jeito do risco — teste escrito antes, que reprova o defeito, depois o
    conserto. **Exceções, e só estas:** o conserto muda regra de negócio → pare e
    pergunte (item 7); o achado está **fora** do que você construiu → é "achei no
    caminho" (item 6), não se conserta junto.
R5. Rode os testes de novo e **passe o revisor outra vez só no que consertou**.
    No máximo **3 rodadas**; o que não fechar vai escrito no FECHAMENTO, com o
    porquê. Ciclo que não termina esconde o problema em vez de resolver.
R6. `escrivao-papel` antes do commit final.

### ④ FIM — só termina com tudo em ordem

8. Testes rodando e passando.
9. Papel em dia, **no mesmo commit do código**:

| Se… | Então atualize |
|---|---|
| mudou regra | este `CLAUDE.md` **e** uma linha em `docs/DECISOES.md` |
| descobriu armadilha | este `CLAUDE.md` |
| resolveu dívida | risque na §14, com data |
| trabalhou numa spec | STATUS da spec + índice em `docs/specs/README.md` |
| terminou a spec inteira | spec vai para `docs/arquivo/` |
| mexeu em tela, botão, número mostrado ou regra que a tela aplica | a ficha da tela em `docs/manual/`, com a linha datada em "Mudanças", e `node manual_retrato.js` regravado (§26) |

10. Commit com mensagem clara. Em branch: **abra o PR**.
11. Entregue o **FECHAMENTO** e **✋ espere o "pode subir"** antes de merge ou deploy:

```
✅ FECHAMENTO
Tipo e risco: …
O que mudou: (2-3 linhas, sem jargão)
Regra de negócio mudou? NÃO  |  SIM → antes / depois (registrado em DECISOES.md)
Testes: quais rodaram · resultado
Papel em dia: CLAUDE.md §… · DECISOES.md · spec … · README das specs
Commit/PR: …   Falta mesclar? …
Deploy: não precisa  |  precisa → comandos · melhor horário
Alçada conferida: telas, ações e setores novos com nível e lugar · só o Admin Geral recebe  |  nada novo
Lugar conferido: cada tela e aba nova no módulo do assunto, com bloco e a que se liga · módulo inaugurado  |  nada novo
Revisão: quem revisou · N achados → N confirmados (consertados, com o teste) · N descartados (por quê) · N em dúvida  |  🟢, não precisa
Achei no caminho (não mexi): …
```

Item do FIM que não foi possível cumprir: **diga qual e por quê.** Nunca declare pronto com item faltando.

---

## 1. O que é este sistema

PCP (Planejamento e Controle da Produção) de uma fábrica de persianas que vende
pelo Mercado Livre. Controla o caminho completo de uma peça: da ordem de produção
até o carregamento no veículo, passando por revisão, embalagem e emissão da
etiqueta de venda.

**Não é um e-commerce.** As vendas vêm prontas do Mercado Livre em PDF. O sistema
cuida do que acontece *depois* da venda, dentro da fábrica.

**Usuários reais:** operadores de chão de fábrica usando tablets e leitores de
código de barras. Isso condiciona todas as decisões de interface: botões grandes,
campos que aceitam bipe, mínimo de digitação, feedback sonoro.

---

## 2. O FLUXO — a regra mais importante

```
Ordem de produção → REVISÃO → FILA → EMBALAGEM → ESTOQUE → ETIQUETA DE VENDA → CONFERÊNCIA → CARREGAMENTO
```

### Onde o estoque entra e sai (LEIA COM ATENÇÃO)

| Evento | Efeito no estoque | Linha no livro (desde 21/09/2026) |
|---|---|---|
| Peça **revisada** | **NENHUM.** Entra na tabela `fila` com `situacao='aguardando'` | nenhuma |
| Peça **embalada** (com kit conferido) | **+1** — é aqui que vira estoque | `embalagem` · `montagem:<id>` |
| **Etiqueta de venda** impressa | **NENHUM** desde 22/10/2026 — a peça fica **reservada** (até ali era o −1) | nenhuma |
| Caixa **conferida** (bipe da área ou do canto), ou que saiu sem conferência no "foi no caminhão" ou no passivo das nunca conferidas (`fechar_saida_passivo.js --nao-bipadas`, desde 19/11/2026) | **−1 por peça** — é aqui que sai, uma vez só | `conferencia` · `lote:<id>`, **uma por SKU** da caixa |
| Caixa **separada como venda cancelada** na Conferência (etiqueta + SKU de cada persiana) | **NENHUM** desde 03/11/2026 — a caixa só fica separada | nenhuma |
| Venda cancelada **confirmada** por outra pessoa (`cancelamento.confirmar`) | **+1 por peça**, se a caixa já tinha baixado; senão só solta a reserva | `sobra` · `lote:<id>`, **uma por SKU** |
| Etiqueta de venda **reimpressa** | **NENHUM** — mesmo volume, mesmo cliente | nenhuma |
| Peça **sob medida** | **NENHUM** nos dois lados (§7) | nenhuma |

> **As regras do saldo estão em [`docs/regras/estoque.md`](docs/regras/estoque.md)**
> (cartões R-EST-01 a R-EST-11), cada uma com o teste que a trava. O porquê
> longo — armadilhas **#1**, **#1-B** e **#2**, o livro de movimentos, a fase 1
> que subiu sem tela — está em [`docs/historia/estoque.md`](docs/historia/estoque.md).

| Cartão | Regra em uma linha |
|---|---|
| R-EST-01 | Revisar não mexe no estoque — **está correto, não "conserte"** (#1) |
| R-EST-02 | A embalagem é onde a peça vira estoque (+1) |
| R-EST-03 | A etiqueta RESERVA; a conferência baixa uma por PEÇA, uma vez só (`baixa_dominio.js`) |
| R-EST-04 | Reimprimir não baixa (#1-B) |
| R-EST-05 | Sob medida não soma nem baixa |
| R-EST-06 | O saldo só anda pelo livro: `estoque_dominio.js` é o dono único, e `SUM(delta) = skus.estoque` |
| R-EST-07 | O domínio não abre transação; quem chama abre |
| R-EST-08 | Saldo negativo fica negativo (sem `MAX(0, …)`) e tem chip próprio |
| R-EST-09 | O cadastro de SKU não mexe em saldo, e diz que ignorou |
| R-EST-10 | A abertura do livro aconteceu uma vez só (`config.livro_abertura`) |
| R-EST-11 | O extrato mostra tudo que moveu o saldo e diz se o livro bate |

> ⚠️ **Regra nova que depende de tela não está pronta quando a rota existe e o
> teste passa** — está pronta quando alguém clica e vê. A fase 1 do livro subiu
> com a rota do extrato e sem botão nenhum que chegasse nela.

**Ao mexer no `estoque_dominio.js` ou em qualquer coisa que mova saldo:**
`node teste_livro.js` — ele exige `SUM(delta) = skus.estoque` depois de cada
passo e recusa `UPDATE skus SET estoque` fora do domínio. **No `baixa_dominio.js`,
na impressão, no bipe da conferência ou no fechamento da saída:** `node
teste_baixa_conferencia.js` também. **Na venda cancelada da Conferência ou na
devolução:** `node teste_sobra.js` e `node teste_conferencia_expedicao.js`.

> ⚠️ **A BAIXA É NA CONFERÊNCIA DESDE 22/10/2026** (fase 2-A da spec
> `CONFERENCIA-E-BAIXA`, decisão do dono). A etiqueta só **reserva**; o −1 sai
> quando a conferência bate com a etiqueta. `baixa_dominio.js` é o **dono único**
> da baixa, da reserva e do **livre** (saldo − peça em caixa impressa).
>
> - **O livre manda onde a pergunta é "tem peça livre?"**: a trava da impressão,
>   a urgência, o inventário (compara a contagem com o que deve estar na
>   **prateleira**), o número que a Etiqueta de Venda mostra e a coluna **Livre**
>   da TV (`/painel`, desde 22/10/2026, com "+N em caixa" embaixo).
>   ~~O `precisa` da tela azul NÃO usa o livre~~ — **desde 09/11/2026 USA**, e
>   junto a venda com etiqueta impressa SAI do comprometido (decisão do dono,
>   bloco "A VENDA COM ETIQUETA SAI DO PLANEJAMENTO" no §3). As duas coisas vão
>   juntas: uma sem a outra contaria a mesma peça duas vezes.
> - ⚠️ **A VIRADA RODOU UMA VEZ SÓ** (`config.virada_baixa_conferencia`): toda
>   caixa com etiqueta no dia do deploy ganhou `baixado_em = embalado_em`, porque
>   já tinha baixado na impressão. Rodá-la de novo marcaria como baixada uma caixa
>   que nunca baixou.
> - ⚠️ **A MESA NUNCA DÁ A BAIXA** (D7). "Dar saída" e "fechar conferências
>   antigas" não movem saldo; a caixa que nunca baixou fica de fora do bloco, e a
>   prévia avisa que o saldo fica alto.
> - ⚠️ **E A MESA TAMBÉM NUNCA DEVOLVE** (fase 2-B, 22/10/2026). A caixa que
>   sobrou na fábrica volta pelo **✕ Venda cancelada** da Conferência (até
>   03/11/2026, "↩ Sobrou"): bipa a etiqueta e o SKU de **cada** persiana,
>   escolhe o motivo, e a caixa fica **separada**. **Desde 03/11/2026 são duas
>   pessoas** (CONFERENCIA-EXPEDICAO fase 4): o saldo só volta +1 por peça
>   **quando outra pessoa, com `cancelamento.confirmar`, confirma no ML** — e só
>   **se já tinha baixado** (`baixa_dominio.devolver`, dono único). Quem conferiu a
>   caixa não a separa (D8); quem separou não confirma nem recusa. Cartões R-REC-01 a R-REC-07 em
>   [`docs/regras/carregamento.md`](docs/regras/carregamento.md); `node
>   teste_sobra.js` ao mexer nisso.

> ⚠️ **ARMADILHA #2:** `POST /api/revisao` ainda **retorna** os campos `estoque`,
> `pedido` e `feito`. São resquício da versão antiga; não use como fonte de verdade.

---

## 3. A tela de Revisão (até 23/11/2026, "os três modos")

> ~~**Os três modos** (🔴 pedidos de hoje · 🔵 produção pra estoque · 🟡
> devoluções) e por que a cor é a trava~~ — **desde 23/11/2026 a 101 é uma tela
> só** (spec `REVISAO-TELA-UNICA`, cartões R-REV-01 a R-REV-03 em
> [`docs/regras/estoque.md`](docs/regras/estoque.md)). O resto desta seção é a
> planilha do ML, a média e a venda cancelada, que ainda moram aqui. Onde abaixo
> se lê "tela azul", leia a parte **Próximos dias / Completar o alvo** da tela
> única: ela lê as mesmas contas (`demanda_dominio`).

### ⚠️ A 101 REVISÃO É UMA TELA SÓ, E O SERVIDOR DECIDE PARA QUE A PEÇA SERVE (23/11/2026)

Spec `docs/specs/REVISAO-TELA-UNICA.md`, duas linhas em `docs/DECISOES.md`. O
dono: *"quero questionar se precisamos ter a tela azul e vermelha"*. O que parece
bug e não é:

- **Ninguém escolhe cor ao abrir.** A lista tem **Hoje** (as vendas da 201 sem
  peça — o `a_produzir` do `ordem_dia.js`), **Próximos dias** (a falta por dia do
  `demanda_dominio.porDia`, de amanhã até sexta; na sexta e no sábado, só a
  segunda) e **Completar o alvo** (o `precisa` menos a falta até o fim da
  janela). `revisao_lista.js` é o dono da lista, **sem conta de quantidade
  própria** (#12): sem peça esperando a embalagem, Hoje + Próximos + Alvo de um
  SKU é o `precisa` da 401.
- ⚠️ **A MESMA VENDA NÃO CONTA EM HOJE E NOS PRÓXIMOS DIAS** (③ REVISÃO): Hoje
  vem do PDF e os próximos dias da planilha, e a planilha pode pôr a venda de
  hoje noutra data ("próxima coleta", NF a emitir). A venda do PDF de hoje *(desde
  26/11/2026, toda a prioridade até a próxima saída, quando a urgência de hoje foi
  aplicada — §5)* é
  **ligada à planilha pela venda ou pelo pack** (a régua do `demanda_dominio`)
  e sai do dia dela na planilha; todo o PDF de hoje entra como o primeiro a usar
  o livre, como na urgência. ⚠️ **Descontar "do dia mais cedo", sem ligar venda
  a venda, apagava a falta de OUTRO cliente** quando a venda do PDF ainda não
  estava na planilha (achado na rodada 2) — não volte a isso. **A ligação usa
  os mesmos filtros da 401** (a futura, sem a venda que já tem etiqueta), e **o
  alvo é a mesma conta acumulada até o fim** (a venda depois da janela e o alvo
  do SKU somados contra o mesmo livre): a venda do PDF que a planilha ainda não
  traz usa o livre nos próximos dias **e** no alvo (rodada 4, 23/11/2026).
- ⚠️ **O `modo` que a tela manda no `POST /api/revisao` é IGNORADO**: o servidor
  grava `hoje` se a peça cobre uma venda de hoje sem peça (o mesmo `a_produzir`),
  e `estoque` nos outros casos. A revisão `hoje` abate a ordem do dia na
  embalagem (R-EMB-03), como sempre. A conta que falhar não derruba o bipe (vai
  como estoque, e o log diz).
- **A peça revisada e ainda não embalada** (fila `aguardando` de qualquer modo,
  inclusive a de `hoje` revisada hoje, desde 23/12/2026) ~~sai primeiro dos próximos dias e depois do alvo~~ — **desde
  24/11/2026 sai primeiro de Hoje** (item logo abaixo): o livre só sobe na
  embalagem, e sem isso a bancada revisaria a mesma falta duas vezes.
- ⚠️ **Enquanto a peça com problema vai para o servidor, a revisão fica
  travada** (`RJ_ENVIANDO`): o bipe, o toque no cartão e o "Cancelar" esperam.
  Um bipe nessa espera mandava a mesma peça para a fila e para a rejeição. Com a
  rede pendurada a tela desiste em 20 s e diz que a peça **pode ter sido
  gravada** (confira na 104 antes de registrar de novo).
- **Venda nova é a falta de hoje que subiu JUNTO com o pedido da 201**
  (`pendentes_hoje`, ou `ultima_venda`, da lista, desde 23/12/2026): o "Desfazer", a peça devolvida
  pela embalagem e o saldo corrigido sobem só a falta, e não disparam a faixa; a
  venda nova de um SKU que tinha saído de Hoje pelo estoque dispara.
- **Com a revisão aberta, o toque no cartão de outro SKU não faz nada** (diz
  para terminar antes); o bipe com "Ver a semana" aberta fecha a semana; o
  bipe no campo da observação da peça com problema não vira texto: sai o que
  chegou em rajada (menos de 50 ms entre teclas) antes do Enter, **e** o SKU
  cadastrado que termina o campo, colado ou não ao texto — o leitor lento
  também não escreve ali (rodada 4). Confira no iPad da bancada. A lista que não
  carrega diz que não carregou.
- ⚠️ **A venda de hoje da planilha que ainda não está na 201 não aparece em
  Hoje**: Hoje é a 201 (o dono). Ela aparece quando o PDF sobe.
- ⚠️ **A peça já revisada e esperando a embalagem sai PRIMEIRO de Hoje**
  (decisão do dono, 24/11/2026: *"tem 29 na embalagem, já tem 9 … deveria
  aparecer 20"*), de qualquer modo, e só o que sobra sai dos próximos dias e do
  alvo. O cartão diz *"6 sem peça na Etiqueta de Venda · 3 na embalagem"* e as conta na
  barra (até 23/12/2026, *"N de M para hoje já revisadas"*); a peça revisada com o Hoje do SKU coberto vai como reposição (o
  `modoPara` usa a mesma fila). ✅ **No ar desde 24/11/2026** (PR #368): o
  dono conferiu na bancada o cartão com o "(K na embalagem)".
- ⚠️ **HOJE É A FALTA DE AGORA, E NÃO A ORDEM GRAVADA** (CONSERTO de 23/12/2026;
  o dono: *"o que de fato manda é a tela de etiqueta de venda e o saldo em
  estoque"*). `a_produzir` = `sem_peca` (a urgência ao vivo, o número da tarja da
  201) − `na_embalagem` (toda a fila `aguardando`). Até ali era a ordem menos as
  revisadas do dia inteiro; a ordem se refaz do zero a cada PDF, e as revisadas
  de antes dele, já entregues, saíam outra vez das vendas novas: a 201 pedia 6 e
  a Revisão, 2. Três coisas parecem bug e não são: a Revisão pode pedir **menos**
  que a 201, só pelo que está na embalagem, e **mais** só pelo saldo negativo (a tarja da
  201 não o conta; o cartão escreve as duas partes); o SKU
  **sem ordem** que passou a faltar aparece em Hoje; e o **sob medida** continua
  pelas revisadas do dia (não soma estoque ao embalar) — num dia de dois PDFs
  a falta dele ainda pode sair a menos. O **irmão da caixa de SKUs diferentes**
  sai dos Próximos dias pela data da venda da caixa na planilha. A urgência conta **peça**
  (a caixa de 3 vale 3, `prioridade_dia.pedido`), e por isso a falta de estoque da
  904 também, daqui em diante. A TV e o aviso de status leem a mesma conta.
  ⚠️ **Limite conhecido:** na caixa de SKUs diferentes que só tem o Pack ID, a
  planilha não diz que itens são daquele pack, e cada item conta em Hoje **e**
  nos Próximos dias — uma peça a mais, nunca a menos; resolver pede guardar o
  pack do cabeçalho no import.
  ✅ **No ar** (PR #414; o dono confirmou o código no servidor em 28/12/2026). ⚠️ Ainda não provado
  com dado real: a 101 e a 201 batendo num dia de dois PDFs.
- **O dia de hoje fica em destaque**; terminado (nada faltando para as vendas de
  hoje), faixa verde e os Próximos dias sobem. Venda nova de hoje traz faixa
  vermelha e um som, uma vez, sem travar. O SKU que não falta em lugar nenhum
  avisa e deixa passar.
- **"↩ Devoluções"** leva à 251 (`?de=revisao`), que mostra "← Voltar para a
  Revisão"; com a revisão aberta, não sai. **"Ver a semana"** abre por cima o
  quadro SKU × dia, só leitura.
- **As rotas antigas da tela** (`/api/revisao/dia`, `/producao`, `/adiantar`,
  `/status`) continuam no ar para o tablet com a página velha em cache. **Depois
  do deploy, recarregue os tablets da Revisão.** A chave `ordem_por_falta` não
  manda mais na 101 (a parte Próximos dias ordena pela data da falta sempre).

**Rode `node teste_revisao_tela_unica.js` (75) e `node
teste_revisao_tela_unica_tela.js` (38, num Chromium; sem navegador diz PULADO) ao
mexer no `revisao_lista.js`, no modo do `POST /api/revisao`, no `operador.html`
ou no botão de volta da 251** — e `node teste_revisao.js`, `node
teste_ordem_dia.js` e `node teste_vendas_futuras.js`.

✅ **No ar desde 24/11/2026** (PR #366): o dono fez o backup, o deploy e o teste
de segurança e disse *"deu tudo certo no deploy"*. ⚠️ **Ainda não provado com
dado real:** a lista batendo com a 401 SKU a SKU num dia de fábrica, a primeira
venda nova de hoje trazendo a faixa vermelha na bancada, o "Peça com problema"
num iPad de verdade e o leitor lento sem escrever na observação. Prova que não
foi feita se escreve como não feita.

### ⚠️ ARMADILHA #11 — a planilha do ML é ESPELHO, e um recorte apaga a média

A tela azul não sai de lançamento nenhum: ela é calculada ao vivo a partir da
planilha do Mercado Livre, importada em **Admin → Planejamento**. Dessa planilha
saem **dois** números, de lugares diferentes:

| Coluna | Alimenta | Olha para |
|---|---|---|
| **Data da venda** | a média diária | os últimos 30 dias (`janela_media`) |
| **Estado** (`"Para enviar no dia 17 de agosto"`) | o comprometido | os envios futuros |

```
alvo    = max(alvo_minimo, ritmo × dias_cobertura)
ritmo   = max(média da janela, média da janela curta)      ← desde 07/11/2026
precisa = comprometido + alvo − livre                     ← desde 09/11/2026 (era − estoque)
```

> Desde 07/11/2026 (PLANEJAMENTO-VENDAS-FUTURAS) a média e o comprometido contam
> **peça** (Unidades) e cada linha segue a tabela do dono (`planilha_estado.js`) —
> bloco "A PLANILHA SE LÊ PELA TABELA DO DONO", mais abaixo.

> ⚠️ **ATÉ 26/09/2026 O IMPORT APAGAVA o que não veio no arquivo**, e um
> recorte só com os próximos dias apagava os 30 dias de histórico: a média de
> todo SKU caía a zero, o alvo despencava para o `alvo_minimo`, e a tela azul
> parava de pedir produção. Sem erro e sem aviso — o número só encolhia.
>
> **Desde a fase 2 de VENDAS-E-MEDIA o espelho vale só entre as FUTURAS**
> (bloco "A PLANILHA SÓ ESPELHA AS FUTURAS", logo abaixo): a venda passada
> nunca é apagada por ausência, e o recorte deixou de estragar a média. A tarja
> âmbar do recorte saiu junto. O que continua valendo: **a venda passada ainda
> é gravada**, porque até a fase 3 é dela que sai a média da planilha.

A janela não é fixa em 30 dias — é o campo "Janela da média" na própria tela. Se
ela virar 60, a planilha precisa cobrir 60.

### ⚠️ A SEGUNDA MÉDIA, CONTADA PELO SISTEMA — só ao lado, por enquanto (26/09/2026)

**Fase 1 da spec `VENDAS-E-MEDIA.md`.** Toda venda do ML passa pelo PDF que a
expedição sobe todo dia, então **a história de vendas já está em `lote`**, e ela
não depende de ninguém subir planilha inteira. `media_dominio.js` é o **dono
único** dessa conta, e Admin → Planejamento mostra embaixo da tabela a
**"Média: planilha × sistema"**, SKU a SKU, com os maiores desvios em cima
(`GET /api/planejamento/media/comparar`, `@admin`).

> ⚠️ **NÃO MUDOU A PRODUÇÃO.** A tabela de cima, a tela azul, a aba Estoque, a
> TV e a compra continuam lendo a **planilha**, pelo `demanda_dominio`. Não
> existe ainda `config.media_fonte`: a troca é a fase 3, e espera o ok do dono
> depois de conferir esta tabela por alguns dias. Há caso travando.

| Regra da conta | Por quê |
|---|---|
| conta **peça**: `lote_item` soma o `qtd` de cada SKU; sem `lote_item`, 1 do `lote.codigo` | a caixa de várias persianas (#23) e *uma venda = uma etiqueta = uma persiana* (§5) |
| **bloqueado conta** | é venda; o bloqueio é dúvida de leitura, não de existência |
| teste e cancelada ficam fora | a cancelada só nasce na fase 2 — até lá a conta roda sem a coluna |
| a data é `lote.data`, o dia em que o PDF entrou | não depende de nada que alguém precise subir |
| a janela é a **mesma** da planilha (`data >= hoje − N`, ÷ N) | com borda diferente, a diferença da tabela seria só a borda |
| janela maior que a história é **cortada** no primeiro volume, e a tela diz em âmbar | 12 dias de venda ÷ 30 dá um número 2,5× menor com cara de fato (a #16 do sob medida) |

> ⚠️ **A COLUNA "PLANILHA" É O NÚMERO DO `demanda_dominio`, e não uma consulta
> da comparação.** O `comparar()` recebe as linhas do domínio por parâmetro:
> conferir contra um número que a produção não lê confirmaria com autoridade o
> que ninguém usa (#12). E é por parâmetro, e não por `require`, porque na fase
> 3 é o `demanda_dominio` que vai ler do `media_dominio` — a volta fecharia um
> ciclo.

> ⚠️ **PDF REPETIDO NÃO DOBRA, e a conta tem a sua própria guarda.** Na entrada
> quem garante é a dedup do upload (#5), mas até 25/08/2026 ela olhava só o dia,
> e sobraram volumes repetidos no banco. A conta agrupa pela identidade do volume
> (pack, ou venda, ou o próprio id) e fica com o **mais antigo**, a regra do
> `limpar_fantasmas.js` — **olhando antes da janela também**: a cópia de dentro
> cujo original entrou no dia 31 não é venda nova. A tela diz quantos descartou.

> ⚠️ **AS DUAS COLUNAS NÃO MEDEM A MESMA COISA, e a diferença não é defeito por
> si.** A planilha conta pela data da venda; o sistema conta **peça** pela data
> do PDF. ~~A caixa de 2 persianas é 1 na planilha e 2 aqui~~ — **desde
> 07/11/2026 a planilha também conta peça** (coluna Unidades, R-PLN-02), e o
> pós-venda entra na média dela. É exatamente isso que o dono vai conferir antes da troca.

> **O render achou duas coisas:** o resumo escrevia "últimos 18 dias" na frente
> dos dois números com a janela do sistema cortada — a planilha parecia contada
> em 18 —, e a 400 px o código do SKU quebrava no meio (`CINZ` / `A`). Hoje cada
> número diz a sua janela, e no celular a letra do código diminui.

**Rode `node teste_media.js` (25 casos) ao mexer no `media_dominio.js` ou na
rota.** Sete defeitos foram reintroduzidos um a um: a caixa contando 1 (reprova
9), sem a dedup (6), a dedup só dentro da janela (4), a janela sem corte (2), a
cancelada contando (1), o teste contando (2) e o bloqueado ficando fora (4).

> ✅ **NO AR EM 26/09/2026** (PR #144): o dono fez o deploy e disse *"ficou
> certo"*.
>
> ⚠️ **ISSO PROVA QUE A TABELA APARECE, E NÃO QUE A MÉDIA DO SISTEMA ESTÁ
> CERTA.** A prova que libera a fase 3 é o dono conferir a tabela com o dado
> real por alguns dias — e dizer se os desvios têm explicação (caixa de várias,
> borda da data, venda cancelada). Prova que não foi feita se escreve como não
> feita (§4).

### ⚠️ A PLANILHA SÓ ESPELHA AS FUTURAS, E A VENDA CANCELADA SAI DAS LISTAS (26/09/2026)

**Fase 2 da spec `VENDAS-E-MEDIA.md`.** O import de Admin → Planejamento
(`POST /api/planejamento/importar`) mudou em duas coisas:

| | Antes | Depois |
|---|---|---|
| venda que não veio no arquivo | apagada, passada ou futura | só a **futura** sai; a passada fica |
| arquivo sem nenhuma venda futura | aceito — apagava o comprometido | **recusado** (400, `sem_futura`) |
| arquivo que tira mais da metade das futuras | aceito | pede `confirmar` (409), **nada gravado** antes |
| venda cancelada no ML | ficava `pendente` para sempre | o volume sai das listas |

> ⚠️ **A VENDA PASSADA CONTINUA SENDO GRAVADA, e isso diverge da spec (§5.1).**
> Até a fase 3 a produção lê a média da **planilha**, e ela sai dessas linhas.
> Tirá-las agora faria a tela azul perder média antes da troca — a armadilha
> #11 por outra porta. "Não entra" e a limpeza das vencidas são da fase 3.

**`cancelada_dominio.js` é o dono único do cancelamento.** Ele lê as linhas do
relatório (`daPlanilha`) e marca os volumes (`marcar`); o import e o
`conferir_canceladas.js` usam os dois.

**O relatório real (4.867 linhas, 26/09/2026) respondeu como achar o volume:**

- a coluna "N.º de venda" traz a **venda** (`2000018…`) na venda comum e o
  **pack** (`2000015…`) na venda em pacote — o cruzamento olha `lote.venda`
  **e** `lote.packId`;
- o pacote de vários produtos vem com uma **linha de cabeçalho** (*"Pacote de
  2 produtos"*, o pack, sem SKU) e um item por linha embaixo, cada um com a
  venda e o **Estado** dele. O item herda o pack do cabeçalho.

| Onde o volume estava | O que acontece |
|---|---|
| `pendente`, `bloqueado` | `estagio='cancelado'` — sai de "Faltam imprimir", da fila, da urgência, dos Bloqueados e da média. **Estoque não mexe** |
| `embalado` (etiqueta impressa) | `cancelado` e vai para o card **Canceladas depois da etiqueta** (Admin → Pendências). **O estoque não volta sozinho** |
| no canto da coleta (`carregado`, sem caminhão) | idem — a caixa ainda está na fábrica |
| no carro de uma viagem aberta | idem, e sai da viagem (`saida_id` limpo) |
| `carregado` que já saiu | ignorado — se voltar, é devolução (§9) |
| **caixa de várias persianas** | **nunca é cancelada sozinha**: `cancelada_varias=1`, e vai para o card |

> ⚠️ **ESTÁGIO PRÓPRIO, E NÃO `cancelada_em IS NULL` ESPALHADO** — decisão D1 A
> do dono. Doze arquivos perguntam `estagio='pendente'`; um estágio novo sai de
> todos de uma vez. O estágio de antes fica em `cancelada_estagio` (história,
> como `bloqueio_resolvido`), e `cancelada_em` é a régua da média do sistema.
>
> ⚠️ **SÓ "CANCEL" CANCELA VOLUME.** As três frases do relatório (*"Cancelada
> pelo comprador"*, *"Venda cancelada. Não envie."*, *"Pacote cancelado pelo
> Mercado Livre"*) dizem "cancel". Devolução e reembolso (~260 linhas) são
> **depois de entregue**: não cancelam volume. ~~Continuam só fora da média da
> planilha~~ — **desde 07/11/2026 entram na média** (decisão do dono, §3-B da
> PLANEJAMENTO-VENDAS-FUTURAS).
>
> ⚠️ **A CAIXA DE VÁRIAS NUNCA É CANCELADA SOZINHA**, porque cada item do
> pacote tem o seu Estado: cancelar a caixa inteira tiraria da fila as
> persianas que o cliente ainda quer. O item que veio debaixo de um cabeçalho
> de pacote conta como caixa de várias **mesmo sem `lote_item`** — o volume
> anterior a 15/09/2026 só conhece uma peça, e o arquivo diz que são várias.
>
> ⚠️ ~~**O CARD SÓ MOSTRA** (D3)~~ — **ELE DECIDE DESDE 02/10/2026**, pela
> **Mesa de correções** (§5), e o volume decidido **sai do card**. ~~*"a
> persiana voltou"* gera movimento `cancelamento` **por peça**~~ — **desde
> 22/10/2026 a volta é o ↩ Sobrou da Conferência**, com o bipe do SKU (§2), e a
> Mesa só registra a que *não voltou*. Ele continua fora do número da aba Bloqueados — nada
> ali está retido —, e agora ele **zera**, que é o que faz alguém voltar a ler.
> A caixa de várias persianas é a exceção: lá o sistema não sabe qual peça o ML
> cancelou, então só o "registrar" existe.
>
> ⚠️ **O BIPE RECUSA A CAIXA CANCELADA** (D2) — no Carregamento
> (`motivo:'cancelada'`, com auditoria), na viagem à agência e nas sobras do
> caminhão, e a reimpressão e o `GET /api/print/:id` também recusam — e diz o que fazer: *"Não carregar: separe a caixa e avise o
> admin"*. A venda cancelada **continua** sendo saída no gráfico de estoque
> (§18) **se já tinha baixado** — até 22/10/2026 o −1 era na impressão; desde
> então é na conferência (§2), e a cancelada antes de conferir nunca saiu.
>
> ⚠️ **E A VENDA TAMBÉM SE CANCELA PELA RECUSA DO MOTORISTA, desde 02/10/2026**
> (bloco "O MOTORISTA RECUSOU" no §8-B). Só o relatório não bastava: quando o
> motorista recusa no bipe dele, o relatório ainda não chegou. ~~Esse volume
> chega ao card e à Mesa com `cancelada_origem='motorista'`~~ — **desde
> 22/10/2026 o motorista é um dos motivos do ↩ Sobrou** (origem `sobra`), e a
> caixa já volta resolvida, sem passar pelo card.

**Antes do primeiro import depois do deploy, rode
`node conferir_canceladas.js <relatório.xlsx>`** — ele roda a mesma conta numa
transação desfeita e lista volume a volume o que o import faria. O relatório
de 26/09 cobre 14 meses, e o primeiro import acha todos os cancelamentos
antigos de uma vez.

**Rode `node teste_cancelada.js` (38 casos) ao mexer no `cancelada_dominio.js`,
no import do `plan_route.js` ou nas recusas do bipe.** Onze defeitos foram
reintroduzidos um a um: devolução cancelando volume (reprova 3), sem olhar o
pack (3), caixa de várias cancelada (5), sem o cabeçalho do pacote (4),
cancelar o que já saiu (2), o espelho apagando a passada (4), sem pedir
confirmação (3), aceitar arquivo sem futura (2), o bipe aceitando a cancelada
(2), a cancelada ficando na viagem (1) e a reimpressão aceitando a cancelada (1). `teste_carga`, `teste_ordem_dia` e
`teste_estoque` ganharam um caso de cancelada cada.

> ✅ **NO AR EM 26/09/2026** (PR #148). O dono fez o deploy e importou o
> relatório das 09:18 pela tela: *84 futuras · 0 novas · 131 atualizadas · 0
> futuras saíram*, e a base **continuou com 4.777 vendas**.
>
> ✅ **A METADE DO RECORTE ESTÁ PROVADA COM DADO REAL.** Aquele arquivo tinha
> ~130 vendas, e não os 14 meses do relatório de antes. Pela regra antiga ele
> teria apagado ~4.650 vendas passadas e zerado a média da tela azul — a
> armadilha #11 acontecendo no primeiro dia. Pela nova, a história ficou, e a
> comparação planilha × sistema continuou cheia (1.312 vendas × 1.422 peças).
>
> ⚠️ **A METADE DA CANCELADA NÃO ESTÁ PROVADA, e prova que não foi feita se
> escreve como não feita (§4).** O primeiro import não cancelou volume nenhum:
> sem tarja, sem card. As 12 linhas canceladas ou devolvidas daquele arquivo
> ou nunca viraram volume (canceladas antes do PDF), ou já tinham saído, ou
> eram devolução — a spec já dizia que o cancelamento entre o PDF e o envio é
> raro. A prova é o **primeiro cliente que cancelar depois de o PDF subir**:
> a venda tem que sair de "Faltam imprimir", ou aparecer no card se a
> etiqueta já saiu. Se nesse dia ela continuar pendente, é defeito, não
> silêncio normal.
>
> O `conferir_canceladas.js` **não rodou** antes do import (o relatório não
> chegou ao servidor), e o primeiro import foi um arquivo curto. Nenhum dos
> 14 meses de cancelamentos antigos foi varrido ainda: isso acontece no dia em
> que alguém importar um relatório de período longo, e aí o resumo diz quantos.

### ⚠️ A PLANILHA SE LÊ PELA TABELA DO DONO, CONTA PEÇA, E O PLANEJAMENTO MOSTRA A FALTA POR DIA (07/11/2026)

Spec `docs/specs/PLANEJAMENTO-VENDAS-FUTURAS.md` (as quatro fases), as linhas de 07 a 09/11/2026 em
`docs/DECISOES.md`, cartões **R-PLN-01 a R-PLN-06** e **R-REV-03** em
[`docs/regras/estoque.md`](docs/regras/estoque.md). O que parece bug e não é:

- **`planilha_estado.js` é o dono único de "que linha é o quê"** (a tabela §3-B,
  decisão do dono): ainda na fábrica · já saiu · entregue · pós-venda · cancelada
  · não é venda · estado novo. **Só a venda ainda na fábrica recebe data de
  envio.** As colunas saem do **cabeçalho** do relatório (a primeira "Estado" —
  a segunda é a do endereço — e a primeira "Unidades"), e a data do relatório
  sai do título (*"…em 7 de novembro de 2026, às 09:59 hs."*).
- **O pós-venda ENTRA na média** (antes `devolu|reembols` saía). A coluna
  `venda_futura.cancelada` continua sendo "fora da média", agora só para a
  cancelada e a linha que não é venda. **Só "cancel" cancela VOLUME**
  (`cancelada_dominio.js`), como sempre.
- **"NF a emitir" cai no dia seguinte, mesmo num domingo**, com
  `data_confirmar=1`: a próxima planilha traz a data. **"Pronto para coleta"**
  pega o dia da semana da Descrição a partir da data do **relatório**.
- ⚠️ **A PLANILHA DA TARDE DIZ "AMANHÃ", E NÃO A DATA** (CONSERTO de
  08/11/2026, decisão do dono, linha em `docs/DECISOES.md`). Na véspera o ML
  troca *"coleta do dia 9 de novembro"* por **"Para entregar na coleta de
  amanhã"**, e traz **"Etiqueta pronta para impressão"** (*"…coleta que
  passará amanhã"* na Descrição). Os dois são **ainda na fábrica**: o primeiro
  vai para o dia seguinte ao do **relatório**; o segundo lê o dia na Descrição
  (sem dia, o seguinte, a confirmar). Até aqui eles caíam em "estado novo",
  sem data — o relatório das 17:34 de 08/11 tirava **102 vendas** do
  comprometido de segunda, e um arquivo só com elas era recusado como "sem
  futura".
  ✅ **No ar e provado com dado real em 08/11/2026** (PR #317): o dono fez o
  deploy e importou o relatório das 17:34 — o aviso ficou só com os 3 estados
  de uma linha (devolvido em 11 de setembro, Venda não entregue, Cancelada), e
  a segunda 09/11 apareceu cheia na aba Vendas por dia. **E os três de uma
  linha foram classificados pelo dono no mesmo dia:** *"Seu pacote foi
  devolvido em…"* e *"Venda não entregue"* são pós-venda; *"Cancelada"* é
  cancelada.
- ⚠️ **"ENTREGUE O PACOTE NA PRÓXIMA COLETA" VAI PARA A PRÓXIMA COLETA LANÇADA
  NA 206** (CONSERTO de 09/11/2026, decisão do dono, opção (a); linha em
  `docs/DECISOES.md`). O relatório das 10:53 de 09/11 trouxe **60** "Pronto para
  coleta" com a Descrição *"O pacote não estava pronto quando a coleta de 10:15
  às 12:15 passou. Por favor, entregue o pacote na próxima coleta."* — sem dia
  da semana, e elas caíam em **amanhã "a confirmar"**, sendo da coleta das 15h
  de hoje. Agora o import pergunta ao `coleta_horario.proximaColeta` (dono dos
  horários): a coleta **lançada** do mesmo dia que ainda vai **começar**
  depois da **hora do relatório**; a que está com a **janela aberta** vale, mas
  **"a confirmar"** (o caminhão pode não ter passado, e pode ser a que o ML diz
  que passou — ③ REVISÃO); senão o próximo
  dia com coleta lançada (o "sem coleta" é pulado); o próximo dia sem nada
  lançado fica **"a confirmar"** (domingo é pulado, inclusive o do próprio
  relatório); **sem nada lançado no dia do relatório, o dia do relatório "a
  confirmar"**; e **sem hora lida, a coleta do dia vale, "a confirmar"** — na
  dúvida, mais cedo, nunca depois. ⚠️ **O rascunho da semana copiada não vale**
  (R-HCO-13): com a semana não confirmada, a frase cai no "a confirmar". ⚠️
  **Com "próxima coleta" na frase, o dia da semana que ela cita é o da coleta
  que PASSOU**, e não manda; a regra vale só para "Pronto para coleta" e
  "Etiqueta pronta" (a "NF a emitir" continua no dia seguinte).
- **Estado novo não trava:** conta como venda (e como futura se trouxer "dia N
  de mês"), e o resumo do import lista o texto. Nunca vira zero calado.
- **A Atrasada conta no comprometido**, e empurra para "despacha até amanhã".
  ~~O comprometido fica alto entre a Conferência baixar a caixa e a próxima
  planilha (o A3 da spec)~~ — **consertado em 09/11/2026**, bloco logo abaixo.
- ⚠️ **A VENDA COM ETIQUETA SAI DO PLANEJAMENTO** (REGRA de 09/11/2026, decisão
  do dono, linha em `docs/DECISOES.md`, cartão R-PLN-06; o dono: *"assim que
  der saída com a embalagem feita já deve sair do planejamento da produção"*).
  A planilha só troca o Estado quando o caminhão bipa; até lá a venda ficava no
  comprometido **e** a peça já tinha saído do saldo na Conferência. A consulta
  de 09/11 achou **84 peças** assim: a 401 mostrava **269** de falta, e a real
  era **199**. Agora:
  - **o comprometido** (a 401, a tela azul, a TV, a compra — o
    `demanda_dominio`, uma conta só) **não conta a venda que já tem etiqueta
    impressa no PCP** (`lote.embalado_em`), achada pela venda **ou** pelo pack,
    como no cancelamento; a caixa do modo teste não conta;
  - **e a conta usa o LIVRE** (saldo − peça em caixa com etiqueta, o
    `baixa_dominio.reservados`): `precisa = comprometido + alvo − livre`, e a
    falta por dia também. Uma sem a outra contaria a mesma peça duas vezes;
  - **a falta só se mexe quando a venda chega e quando a peça é embalada** — a
    etiqueta e a Conferência não mexem nela;
  - ⚠️ **a venda que o PCP não acha continua contando** (na dúvida, produz-se):
    a venda nova que ainda não veio no PDF, e o item de um pacote de vários
    produtos cuja venda não é a da caixa (a `venda_futura` não guarda o pack do
    item) — esse fica contado e com a peça reservada, a falta sai **a mais**;
  - ⚠️ **o `estoque` que o `calcular` devolve continua sendo o SALDO** (o que a
    aba Estoque mostra e soma, e o custo); o livre vai em `livre`, e a peça em
    caixa em `em_caixa`. **Tudo o que decide conta pelo livre** (③ REVISÃO): o
    `precisa`, a cobertura, o degrau "sem estoque", e na aba Estoque a sobra
    ("excesso") e o "zerado" — pelo saldo, a peça em caixa virava sobra. A
    caixa impressa de venda que a planilha ainda não trouxe reserva a peça e
    sobe o `precisa` em 1 — certo. ⚠️ **A "Cobertura média" do topo da aba
    Estoque e a do fechamento continuam pelo SALDO** (`fluxo_estoque`), e é de
    propósito: mudar o fechamento partiria a série "produzi × vendi" já
    gravada. O "zerado" da aba se lê "sem peça livre";
  - **o `lote` ganhou índice pela venda e pelo pack** (`exp_route.js`): a conta
    roda a cada 3 s na tela azul de cada tablet, e sem índice era uma varredura
    do lote por venda futura;
  - **a 401 mostra Estoque na empresa, Em caixa com etiqueta e Estoque livre**
    em colunas separadas (no ar desde 28/12/2026, PR #417; antes "Livre" com *"+N em caixa"*), a linha *"N vendas
    … já têm etiqueta de venda impressa — saíram da lista"*, e **se atualiza
    sozinha a cada minuto**, sem redesenhar com alguém digitando num campo
    (§12) nem com a aba do navegador escondida — e o campo da configuração
    mexido e ainda não salvo **não é reescrito**, mesmo sem o foco (`cfgCampo`;
    o testador de tela achou o "recalcular" gravando o valor antigo).
  ✅ **NO AR DESDE 09/11/2026** (PR #323): o dono fez o backup, o deploy e
  disse *"deu tudo certo no deploy"*; a consulta rodada depois deu falta real
  **188** (a conta antiga dava 258), e a 401 mostrou a coluna Livre, o "+N em
  caixa" e a linha verde. ⚠️ **AINDA NÃO PROVADO:** a falta da 401 batendo SKU
  a SKU com a consulta, e a falta que não sobe quando a Conferência baixa uma
  caixa ao longo de um dia. Prova que não foi feita se escreve como não feita.
- **A linha de antes desta fase (sem `grupo`) conta como antes**: 1 peça, e só
  de hoje em diante. Ela não sai por ausência se tiver data passada (#11).
- **O ritmo (fase 3) é `max(média da janela, média de config.janela_curta=14)`**
  e muda o alvo **a partir do deploy**, sem chave. ⚠️ As duas médias usam a
  mesma régua da janela de sempre (`data_venda >= hoje − N`, ÷ N), que conta N+1
  dias: numa venda reta a de 14 sai ~4% acima da de 30 e a tela diz
  "subindo". A `simular_ritmo.js` mede as duas réguas (a da produção e N dias
  cheios), e a regra nova falta menos nas duas.
- **A atrasada que não veio no arquivo NÃO é apagada** (③ REVISÃO): ela perde a
  data de envio e passa a `grupo='saiu'` — continua na média. Só a futura de
  data de hoje em diante sai por ausência, como sempre (#11). O Estado dela
  passa a dizer *"(não veio no arquivo — estava …)"*, e **o guarda dos 50%
  conta a atrasada junto** (o recorte que tira as atrasadas pede `confirmar`).
- **Antes da primeira venda do SKU não há falta**: o saldo negativo (R-EST-08)
  entra na falta da primeira venda, e não numa coluna "Atrasada" vazia.
- **A ordem pela data da falta (fase 4) nasce DESLIGADA**
  (`config.ordem_por_falta = 0`) **e só o Admin Geral liga** (quem está no
  setor Admin Geral, pelo `ehAdminGeral` — a régua do §10), pelo botão
  da 401 (o `POST /api/planejamento/config` recusa os outros com 403 antes de
  gravar qualquer campo). Desligada, o `/api/revisao/producao` responde
  exatamente como antes. A reposição usa **dia corrido**, inclusive domingo.
- **A cobertura do fechamento (`fluxo_estoque.cobertura`) lê a média do
  `demanda_dominio`** (R1): era uma segunda conta, por linha.
- **Os botões 7 · 14 · 30 · 45 da 401 não gravam nada** (R9).
- **Duas rotas novas de leitura**, `GET /api/planejamento/futuras` e
  `/janelas`, caem na linha `pre('/api/planejamento')` → `@admin`, a mesma da
  401. Nenhuma tela, ação ou setor novo.
- **A 401 é em abas desde 08/11/2026** (AJUSTE, pedido do dono: *"é a tela da
  gestão da fábrica, onde ele toma as decisões durante o dia"*), no estilo das
  Devoluções em andamento: **Vendas por dia · O que produzir · Médias por
  janela · Planilha × sistema**. O topo — a hora da planilha (verde se é de
  hoje, âmbar se não) e o Importar — fica fixo em todas. Cada aba carrega quando
  abre; sem nada, abre em **Vendas por dia**; a tela lembra a última aba **neste
  computador** (`localStorage`, só conveniência) e o endereço aceita `#dia`,
  `#produzir`, `#janelas` e `#comparar`. Nenhum número, rota ou permissão mudou.
- ⚠️ **A ABA "CORTE E SEPARAÇÃO" (10/11/2026, spec `PLANEJAMENTO-CORTE-E-SEPARACAO`,
  hash `#corte`) LÊ A FICHA TÉCNICA, E NÃO TEM CONTA DE QUANTIDADE PRÓPRIA.** A
  falta é o `precisa` do `demanda_dominio.aProduzir` (#12); o que cada persiana
  usa são as linhas da ficha marcadas **"vai para o planejamento da produção"**
  (`ficha_formula.planejamento`, caixinha da 404, nasce desmarcada).
  `corte_dominio.js` é o dono da lista, e **agrupa por uma regra só: o material e
  a medida de corte** — por isso o tecido sai por cor (a família resolve um
  material por cor), e tubo, base e corrente saem com as cores juntas. Linha sem
  medida de corte soma o consumo da ficha (o kit de instalação, 1 por
  persiana). O nome é o do **cadastro de material** (decisão do dono): para
  aparecer "Kit de comando", renomeia-se a corrente na 501. ⚠️ **O tecido sem
  preço de fornecedor continua na lista** (as candidatas daquela cor, com
  aviso): a falta de preço não apaga a medida de corte — o `ficha_dominio`
  passou a cumprir isso também no tecido, sem mudar centavo. Sob medida, kit,
  acessório e SKU sem ficha ou sem linha marcada aparecem em "ficou fora", com
  o motivo. Nenhum número em reais. A rota (`GET /api/planejamento/corte`) cai
  em `@admin`, como a 401; a caixinha grava pela rota da fórmula
  (`modelo.cadastrar`), e campo **ausente não apaga** a marca. O bloco junta
  pelo material, e a ordem dos blocos é a da ficha (a menor `ordem` das linhas
  que o trouxeram), não a da falta.
  ✅ **NO AR DESDE 10/11/2026** (PR #326): o dono fez o deploy e abriu a aba —
  "0 persianas", a tarja de nenhuma linha marcada e 25 SKUs em "ficou fora",
  cada um com o motivo, como devia antes da ficha ser preenchida.
  ✅ **PROVADO COM DADO REAL EM 11/11/2026, NO ROLO BK ML:** o dono lançou na
  404 as medidas de corte e as caixinhas (tubo e base `largura - 3`, corrente
  `2 * altura - 20`, tecido `largura - 3` × `altura + 15 - 5 * piso(largura /
  180)`, comando sem corte) e conferiu a aba com o que a bancada corta — *"ficha
  técnica ficou perfeita"*, *"validado"*. ⚠️ **Os outros modelos (Screen, sob
  medida, acessório) ainda não têm ficha lançada**, e continuam em "ficou fora".
  **Rode `node teste_corte_separacao.js` (32) e `node teste_ficha.js` ao mexer no
  `corte_dominio.js`, na caixinha da ficha ou na aba.** ⚠️ Três coisas que parecem
  bug e não são: o tecido sem preço e sem medida de corte sai **"—"** (indefinido,
  nunca 0); o SKU com uma linha marcada em erro sai **inteiro** em "ficou fora"
  (nunca dentro e fora); e o **Ctrl+P** de outra aba imprime a aba aberta — a
  folha da bancada só sai pelo botão "Imprimir" da aba (classe
  `body.imprimirCorte`).
- **O fechamento do dia mora na 904 Relatórios desde 08/11/2026** (AJUSTE, o
  dono: *"relatório fica concentrado num lugar só"*), com a mesma conta e a
  mesma rota (`GET /api/fechamento`, `@admin`: quem não alcança não vê o
  cartão). ⚠️ **A 401 CONTINUA PEDINDO A ROTA, CALADA, e não é sobra:** o GET
  **grava** o retrato do dia na tabela `fechamento`, de onde sai o histórico
  "produzi × vendi" da 904 — sem a chamada, o histórico só andaria no dia em que
  alguém abrisse a 904. **E a tarja "SKUs na planilha e fora do cadastro" saiu**
  (o dono: *"não traz dado nenhum"*): listava 14 meses de código velho e de
  anúncio. A venda nova com SKU fora do cadastro continua retida no upload do
  PDF (§6) e aparece em Pendências; o `desconhecidos` continua na resposta do
  `GET /api/planejamento`.
  ✅ **No ar desde 08/11/2026** (PRs #315 e #316): o dono fez o deploy e disse
  *"deu tudo certo no deploy"*.

**Rode `node teste_vendas_futuras.js` (134) ao mexer no `planilha_estado.js`, no
import do `plan_route.js`, no `demanda_dominio.js` ou na 401** — ele importa o
relatório real de 07/11/2026 (`casos/planilha-ml-2026-11-07.csv`, só as sete
colunas que a conta usa: sem nome, CPF ou endereço). **E `node simular_ritmo.js
<relatório>`** (só lê) diz, SKU a SKU, quantas peças faltariam pela média de 30 e
pelo ritmo.

> ✅ **NO AR DESDE 07/11/2026** (PR #313): o dono fez o backup, o deploy e o
> teste de segurança e disse *"deu tudo certo no deploy"*. A fase 4 está
> **desligada** (`config.ordem_por_falta = 0`), como nasceu.
>
> ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** o primeiro import depois do deploy
> classificando as linhas pela §3-B (o resumo por grupo); a falta da aba batendo
> com o que a bancada vê por alguns dias (é a prova que libera ligar a fase 4);
> o ritmo mudando o alvo da tela azul; e o primeiro estado novo aparecendo no
> aviso do import. Prova que não foi feita se escreve como não feita.

> **A ordem da tela azul e a regra da exceção** (SKU fora da lista no vermelho:
> avisa e deixa passar) estão em [`docs/regras/estoque.md`](docs/regras/estoque.md),
> cartões R-REV-02 a R-REV-04, e a história em
> [`docs/historia/estoque.md`](docs/historia/estoque.md).

---

## 4. Como uma peça é revisada e embalada

> **As regras desta seção estão em [`docs/regras/estoque.md`](docs/regras/estoque.md)**
> (cartões R-REV, R-EMB e R-KIT). O porquê longo — armadilhas **#20**, **#26** e
> **#31**, a etiqueta do kit, o QR que não lia — está em
> [`docs/historia/estoque.md`](docs/historia/estoque.md).

**Revisão — dois bipes:** SKU inicia o cronômetro; SKU de novo encerra, grava
`segundos` em `revisao` e põe a peça na `fila`.
**Embalagem — três bipes:** SKU inicia; o **kit** confirma que ele entrou; SKU
encerra, consome a `fila`, soma **+1** e abate a ordem do dia.

| Cartão | Regra em uma linha |
|---|---|
| R-REV-05 | A ordem urgente atendida pelo estoque não cobra produção (`ordem_dia.js`, #20) |
| R-REV-06 | Peça com problema volta para a produção e não entra na fila |
| R-REV-01 | A revisão é uma tela só (Hoje · Próximos dias · Alvo), e o servidor decide para que a peça serve (23/11/2026) |
| R-REV-07 | Bipe de fim abaixo de 15 s (`config.rev_minimo_seg`) é recusado, e a revisão continua |
| R-REV-08 | "Cancelar revisão" zera a revisão em andamento — não é "Peça com problema" |
| R-REV-09 | "Desfazer última": só a própria, só do dia, só antes de embalar, uma vez |
| R-EMB-01 | Sem o bipe do kit a embalagem não fecha — a trava é do servidor (#26) |
| R-EMB-02 | A persiana só embala se veio da Revisão (linha na fila) ou entrou por contagem da mesa aprovada (R-BAN-04); kit, acessório e sob medida não (21/11/2026); a numerada só pela etiqueta dela, e só se ela mesma foi revisada (29/12/2026) |
| R-EMB-03 | Só a embalagem de fila "hoje" abate a ordem do dia |
| R-EMB-04 | SKU sem cadastro não embala; as quatro escritas são uma transação |
| R-EMB-05 | A conferência da peça é no bipe 1 da embalagem (`pecaTexto`) |
| R-EMB-06 | Em modo teste a embalagem consome fila de teste |
| R-EMB-07 | Limpar a fila apaga só o que espera |
| R-EMB-08 | A revisão e a embalagem gravam quem fez (`usuario_id`, `usuario_nome`) |
| R-EMB-09 | Bipe que fecha a embalagem abaixo de 45 s (`config.emb_minimo_seg`) é recusado pelo servidor, e a embalagem continua (21/11/2026) |
| R-EMB-10 | "Cancelar embalagem" zera a embalagem em andamento; nada grava e a peça continua na fila (21/11/2026) |
| R-EMB-11 | A persiana com defeito volta da Embalagem para a Revisão: quem embala marca com motivo, nada soma; o revisor manda ao setor ou revisa de novo (21/11/2026) |
| R-EMB-12 | A 102 embala primeiro o que destrava a venda do dia — hoje e, desde 26/11/2026, a próxima saída (R-PRI-02): três blocos (do dia · pedido de hoje · reposição, com a devolução somada desde 30/12/2026); o bipe fora da prioridade avisa e o próximo bipe decide (23/11/2026); desde 18/12/2026 o vermelho vem em grupos na ordem das coletas da 201 |
| R-EMB-13 | A peça fica reservada para quem está embalando, do 1º bipe ao fim; é da pessoa, e solta em 5 min sem bipe; o bipe final consome `hoje` → `estoque` → `devolucao` (23/11/2026), e a numerada, a linha dela (29/12/2026) |
| R-BAN-01 | Conferir o carrinho da 101: bipa-se o que existe, e o Supervisor tira da lista o que não foi achado; não mexe em saldo (29/12/2026) |
| R-BAN-04 | Contar a mesa da Embalagem (102): todos os SKUs, quantidade digitada às cegas; outra pessoa aprova na 401, e a peça a menos sai e a peça a mais entra; não mexe em saldo (30/12/2026) |
| R-BAN-02 | A montagem ou o corte largado aberto, o Supervisor cancela na 401, com motivo (29/12/2026) |
| R-BAN-03 | O Hoje da 101, 107, 108 e 110 na ordem das coletas da 201, e a 101 diz as montadas no carrinho (29/12/2026) |
| R-TEM-01 | Ao terminar a peça, duas barras ("Agora" e a mediana da própria pessoa no SKU, 30 dias) e "Parabéns!" ou "Você pode melhorar"; vale para toda tela nova que medir tempo do operador (21/11/2026) |
| R-KIT-01 | Trocar o código do kit exige `confirmar` (servidor) |
| R-KIT-02 | O código do kit não pode ser SKU de persiana |
| R-KIT-03 | O código do kit é conferido quando vem, e não exigido |
| R-KIT-04 | O que vai escrito na etiqueta do kit: campo ausente não apaga; texto encolhe, nunca vaza |
| R-KIT-05 | A etiqueta do kit tem uma porta de impressão só (o upload não volta) |
| R-KIT-06 | `kit.imprimir` é separada de `kit.editar` |
| R-KIT-07 | O QR do kit: caixa de 26 mm, módulo em ponto cheio, silêncio de 4 módulos (#31) |

**Ao mexer em** `mont_route.js` ou `montagem.html`: `node teste_montagem.js`. Em
`ordem_dia.js`, `modo_route.js` ou `st_route.js`: `node teste_ordem_dia.js`. No
`kit_pdf.js`, no card do kit, no `kit_etiqueta.js`, no `qr.js` ou no
`barras.js`: `node teste_kit.js` e `node teste_qr.js` (e, no `barras.js`, também
`cd tecido && npm test`). Na revisão: `node teste_revisao.js`, e na tela da 101 (o botão "Peça com problema", o foco que volta ao bipe) `node teste_revisao_problema_tela.js` (29, num Chromium com toque de iPad; sem navegador diz PULADO). No tempo da bancada (`tempo_operador.js`, `public/tempo_bancada.js`, o `tempo` da resposta da Revisão e da Embalagem): `node teste_tempo_operador.js`. Na peça com defeito que volta da Embalagem (`defeito_dominio.js`, `rejeicao_dominio.js`, o botão da 102, o bloco da 101, a 104): `node teste_defeito_volta.js`. Na prioridade ou na reserva da Embalagem (`embalagem_prioridade.js`, `embalagem_reserva.js`, a linha que o bipe final consome, a lista da 102): `node teste_embalagem_prioridade.js` — e, nos grupos por coleta do vermelho (`prioridade_dia.pedidoPorGrupo`), `node teste_embalagem_coletas.js`. No campo do bipe da 102: `node teste_embalagem_bipe_tela.js` (187, num Chromium com o iPad; sem navegador, só a parte do arquivo).

> ⚠️ **O CAMPO DO BIPE DA 102 É VISÍVEL (CONSERTO de 18/12/2026)**, como na 101
> e na 201. Até 18/12/2026 ele ficava escondido fora da tela (`left:-9999px`,
> `opacity:0`) — desde quando, o histórico desta cópia do git não diz. Nesse dia
> o dono relatou que a 102 não começava a embalagem no tablet, e no computador
> sim; o campo escondido é a armadilha "campo invisível no iPad" do §12.
> ✅ **No ar desde 18/12/2026** (PR #402), e **o bipe no tablet foi provado no
> mesmo dia — mas a causa daquele dia era o LEITOR, e não o campo**: depois do
> deploy o código nem chegava ao campo, nem tocando nele; o leitor estava com
> problema, e com ele funcionando a 102 bipou no tablet. O campo visível fica
> assim mesmo: escondido, ele é risco conhecido no iPad. **Não esconda campo de
> bipe para "limpar a tela"**. O fim do código aceita Enter **ou Tab**. ~~Ele
> mora no cabeçalho~~ — **desde 28/12/2026 mora no alto do lado esquerdo**
> (bloco logo abaixo). **Quando o
> bipe não chega a uma tela de tablet, antes de mexer no código:** toque no
> campo do bipe e bipe — se nem assim o código aparece, é o leitor (bipe no app
> Notas; confira o pareamento em Ajustes → Bluetooth, e que ele não está ligado
> a outro aparelho). Se aparece e para, o leitor não manda o fim do código.

> ⚠️ **A 102 TEM DOIS LADOS, COMO A 101 (AJUSTE de 28/12/2026)**: à esquerda o
> bipe, a peça, os botões e o aviso "fora da prioridade"; à direita a lista, que
> começa no alto, em cartões iguais aos da Revisão (um desenho só para todos os
> blocos, a função `cartao`). Só o desenho mudou: nenhuma rota, regra ou número.
> O que parece bug e não é: **o cartão não é botão** (a embalagem só começa pelo
> bipe); **o lado do bipe fica parado** enquanto a lista rola, e tem rolagem
> própria quando não cabe (o campo do bipe não rola nem aí) — a altura vem do `--alt` (a janela dividida pelo zoom
> do A+), porque `100vh` dentro do zoom passa do fim da tela; **a letra do quadro
> aberto é menor de propósito**: no iPad deitado (1024 × 768) o aviso, o "Cancelar"
> e a "Peça com defeito" têm que caber sem rolar, e o `teste_embalagem_bipe_tela.js`
> mede isso. Abaixo de 900 px (tablet em pé) a lista vai para baixo do bipe, como
> na 101. **Depois do deploy, recarregue os tablets da Embalagem.** ✅ **No
> ar** (PR #420): o dono fez o deploy e disse, em 29/12/2026, *"deu tudo certo no
> deploy"*. ✅ **Provado na bancada**: o dono testou no iPad com o leitor e
> mandou marcar como provado (29/12/2026).

> ⚠️ **A REVISÃO RECUSA O BIPE RÁPIDO, CANCELA E DESFAZ (04/11/2026)** — fase 1
> da spec `QUEM-FEZ-E-REVISAO`, cartões R-REV-07 a R-REV-09. O bipe duplo
> acidental gravava revisão de 1 s e mandava para a embalagem peça que ninguém
> revisou. Três coisas parecem bug e não são:
>
> - **A revisão desfeita é APAGADA**, junto com a linha da `fila` dela
>   (`fila.revisao_id`). Não há coluna `desfeita`: a revisão é contada em cinco
>   lugares, e o que esquecesse o filtro voltaria a contar. O rastro inteiro está
>   em `revisao_evento` (`rapido_demais`, `cancelada`, `desfeita`), com quem fez.
> - **Depois de desfazer, o botão some** até a próxima revisão fechar. A anterior
>   não se desfaz: uma pilha de desfazer vira jeito de apagar o dia.
> - **Revisão sem login é 401.** Quem fez vem do `quem.js` (`quem(req)`), dono
>   único de "quem está fazendo isto": sempre do servidor, nunca da tela. As
>   outras rotas passam a usá-lo fase a fase (spec, fases 2 a 7).
>
> As três rotas novas (`/api/revisao/cancelar`, `/desfazer`, `/ultima`) têm linha
> própria no `permDaRota()` (`revisao.executar`); sem ela cairiam no
> `pre('/api/revisao')` das leituras, que aceita o admin. O `GET
> /api/revisao/hoje` saiu do `server.js` para o `revisao_route.js`, sem mudar o
> SQL. **A embalagem entrou na mesma regra (fase 2):** `POST /api/montagem` lê
> quem fez pelo `quem.js` e, sem login, é 401 antes de olhar SKU e kit — nada
> grava, nem o +1 do livro (`teste_montagem.js`, 6-C; sem o 401, reprova 7).
> **A Etiqueta de Venda também (fase 3, 05/11/2026):** imprimir, reimprimir e
> bipar a persiana da caixa são 401 sem login; o id entra ao lado do nome, e cada
> reimpressão é uma linha em `lote_reimpressao` (cartão R-QUEM-01).
> **A Conferência, a saída do caminhão e a viagem também (fase 4):** toda
> escrita é 401 sem login, o id entra ao lado de cada nome, e "a mesma pessoa"
> (R-SEG-01, D8, "sem segunda pessoa") é o `quem.js → mesmaPessoa`: pelo id
> quando os dois lados o têm, pelo nome só na caixa de antes (linha em
> `docs/DECISOES.md`). `node teste_quem_carregamento.js` (56).
> **A Devolução, a contagem de material e o Inventário também (fase 5):** toda
> escrita é 401 sem login, e o id entra ao lado do nome — quem recebeu a peça,
> quem lançou e quem encerrou o caso, **todo** evento do caso, a coleta, o
> anexo, quem contou e quem aprovou o material (§9, §9-B, §18). `node
> teste_quem_devolucao_contagem.js` (89).
> **`node teste_revisao.js` (122)**: dez defeitos foram reintroduzidos um a
> um — a barreira desligada (reprova 13), sem "só a própria" (1), a pilha de
> desfazer (4), sem "só do dia" (1), desfazer embalada (2), desfazer em modo
> teste a de verdade (1), `revisao_evento` fora de `TABELAS` (3), sem a linha no
> `permDaRota` (3), sem login gravando (9) e a fila sem `revisao_id` (17).

> ⚠️ **A EMBALAGEM RECUSA O BIPE DE FIM ABAIXO DE 45 s (21/11/2026)** — spec
> `EMBALAGEM-TEMPO-MINIMO`, cartão R-EMB-09, linha em `docs/DECISOES.md`. O 3º
> bipe com menos de `config.emb_minimo_seg` (45) desde o 1º é 409
> (`rapido_demais`) e nada grava — nem o +1. A recusa vira linha em
> `montagem_evento`, e a tela reabre a embalagem com o kit conferido. ⚠️ **Ao
> contrário da Revisão, a tela da Embalagem NÃO recusa sozinha**: com um número
> próprio, no dia em que o `config` baixasse o mínimo ela diria "continua" de
> uma embalagem já gravada, e o segundo bipe somaria +2. **Teste ou script que
> embala tem que mandar `segundos` ≥ o mínimo** (o `teste_montagem.js` zera o
> mínimo nas seções que não são sobre tempo). ⚠️ **A frase do 409 diz
> "NÃO foi gravada e o tempo recomeça: bipe o SKU agora e espere 45 s antes de
> bipar o kit e o SKU"** (③ REVISÃO): ela é o que o tablet com a página
> ANTIGA em cache mostra, e lá a embalagem já foi descartada e o cronômetro
> recomeça no SKU — "a embalagem continua" fazia ensacar a peça sem o +1. **Depois do
> deploy, recarregue os tablets da Embalagem.** E na tela nova a embalagem fica
> de pé enquanto o servidor responde (`emb.enviando`): o bipe nesse meio é
> ignorado, e o envio desiste em 20 s (cai no "Falha de conexão") para a rede
> pendurada não travar a bancada — e a falha de conexão avisa que a peça **pode
> ter sido gravada** (confira o contador antes de embalar de novo). ✅ **No ar
> desde 21/11/2026** (PR #359): o dono fez o deploy e disse *"deu tudo certo no
> deploy"*. ⚠️ **Ainda não provado com dado real:** o primeiro bipe de fim
> recusado na bancada, com a embalagem reaberta e o contador sem subir.
>
> ⚠️ **OS DOIS TEMPOS MÍNIMOS SE MUDAM NA 906 PARÂMETROS (24/11/2026, AJUSTE)**,
> card "Tempo mínimo na bancada", por quem é nível Admin (`/api/config/tempos-minimos`,
> `@admin`, como o segundo bipe; a rota mora no `mont_route.js` e lê o da revisão
> pelo `revisao_route.minimoSeg`). Inteiro, **no mínimo 1** — zero desligaria a
> trava, e a tela recusa (o SQL ainda aceita, e aí a trava some); **sem teto**:
> acima de 600 s a tela só avisa. Campo ausente fica; número impossível é 400
> dizendo qual, e nada grava; a troca vai para a auditoria (`tempo_minimo`) com o
> antes e o depois. Vale no próximo bipe — ⚠️ **menos na Revisão quando o número
> DESCE**: a 101 recusa sozinha com o número que leu ao abrir, e só o relê depois
> de uma revisão gravada; ao baixar, recarregue os tablets da Revisão (a tela diz).
> ⚠️ **O número que não se guarda é recusado** (③ REVISÃO: `Number.isSafeInteger`
> — o enorme virava "1e+21" e a trava lia 1), e só número ou texto vale (a lista
> não). ⚠️ **A tela avisa, sem travar, quando o mínimo da embalagem passa do
> tempo da reserva** (`emb_reserva_min`, 5 min, R-EMB-13; a leitura manda
> `reserva_seg`): a reserva só se renova no bipe, e soltaria no meio de toda
> embalagem. ⚠️ **O alerta da embalagem demorada**
> (acima de 600 s, avisando quem supervisiona a pessoa) **não existe**: o dono
> pediu, e é NOVIDADE que espera spec — o sistema não tem "quem supervisiona esta
> pessoa". `node teste_tempos_minimos.js` (35). ✅ **No ar desde 24/11/2026** (PR #371):
> o dono fez o deploy e disse *"deu certo o deploy"*. ⚠️ **Ainda não provado com
> dado real:** a primeira troca do mínimo pela 906 valendo no bipe da bancada.
>
> ⚠️ **A PERSIANA SÓ EMBALA SE VEIO DA REVISÃO (21/11/2026)** — spec
> `EMBALAGEM-SO-DA-REVISAO`, cartão R-EMB-02 (mudou), linha em
> `docs/DECISOES.md`. Até aqui embalar sem linha na `fila` somava +1 com
> `modo='estoque'`, e uma persiana que ninguém revisou entrou no estoque. Agora
> a persiana (modelo com medida; SKU sem modelo conta como persiana) sem linha
> `aguardando` na fila é **409 `sem_revisao`** e nada grava; a recusa vira linha
> em `montagem_evento`. Ordem: login → SKU → **revisão** → kit → tempo. A tela
> avisa no 1º bipe (*"Não passou pela Revisão"*), perguntando a fila de novo
> antes de recusar. O que parece bug e não é: **kit, acessório e sob medida**
> (modelo sem medida) embalam sem fila, como antes; **desde 30/12/2026 a peça sem número também entra por uma contagem da mesa aprovada (R-BAN-04, §25), a única exceção**; **não há liberação** (o
> dono: *"sem exceção"*) — a peça que sumiu da fila é revisada de novo; e
> ⚠️ **tirar da fila uma peça que existe passou a ter consequência**: o "Tirar
> da fila" da Mesa, o `limpar_fila.js` e o `ajustar_fila_embalagem.js` são para
> a peça que não existe (tirada por engano, volta revisando de novo ou
> desfazendo na Mesa). **Teste ou script que embala persiana põe a peça na fila
> antes.** ✅ **No ar desde 21/11/2026** (PR #360): o dono fez o deploy e disse
> *"deu tudo certo no deploy"*. ⚠️ **Ainda não provado com dado real:** a
> primeira persiana recusada na bancada por não ter vindo da Revisão.
>
> ⚠️ **"CANCELAR EMBALAGEM" (21/11/2026, AJUSTE, cartão R-EMB-10)**: o espelho do
> "Cancelar revisão". Com a embalagem aberta, um toque zera tudo; **nada grava**
> e a peça continua em "Aguardando embalagem". Fica só a linha `cancelada` em
> `montagem_evento`, com quem cancelou (`POST /api/montagem/cancelar`, com linha
> própria no `permDaRota`). ✅ **No ar desde 21/11/2026** (PR #360). ⚠️ **Ainda
> não provado com dado real:** o primeiro cancelamento de verdade na bancada.
>
> ⚠️ **O RESULTADO DO BIPE FINAL FICA NA TELA ATÉ O PRÓXIMO BIPE** (AJUSTE de
> 21/11/2026): o redesenho de 4 s trocava o "Embalada ✓" por "Pronto" em menos
> de 1 s, e quem não lia a tempo podia embalar a peça de novo. O "Embalada ✓",
> o "Não deu pra embalar" e o "Falha de conexão" usam o mesmo `avisoFixo` dos
> outros avisos. `teste_montagem.js` (seção 12). ✅ No ar desde 21/11/2026 (PR #361): o
> dono fez o deploy e disse *"deu tudo certo no deploy"*.
>
> ⚠️ **AO TERMINAR A PEÇA, A PESSOA VÊ O TEMPO DELA AO LADO DA PRÓPRIA MEDIANA
> (21/11/2026)** — spec `TEMPO-NA-BANCADA`, cartão R-TEM-01, linha em
> `docs/DECISOES.md`. Na Revisão e na Embalagem, duas barras ("Agora" e "Sua
> média") e "Parabéns!" ou "Você pode melhorar". O que parece bug e não é: **"Sua
> média" é a MEDIANA** (decisão do dono), da própria pessoa naquele SKU nos 30
> dias, sem a peça que acabou de gravar — e, sem peça do SKU, a de todos os SKUs;
> **no tempo exato da mediana é "Parabéns!"**; **quem calcula e decide o aviso é o
> servidor** (`tempo_operador.js`, dono único; a tela só desenha com o
> `public/tempo_bancada.js`); a linha sem id do login não conta para ninguém; e a
> conta que falhar não derruba o bipe (`tempo:null`). **Tela nova que mede tempo
> do operador entra no `ATIVIDADES` do `tempo_operador.js` e usa o
> `tempoBancada`.** ✅ **No ar desde 21/11/2026** (PR #361): o dono fez o deploy e disse
> *"deu tudo certo no deploy"*. ⚠️ **Ainda não provado com dado real:** as barras
> e o aviso aparecendo para alguém da bancada com as peças dela dos últimos 30 dias.

> ⚠️ **A PERSIANA COM DEFEITO VOLTA DA EMBALAGEM PARA A REVISÃO (21/11/2026)** —
> spec `EMBALAGEM-DEFEITO-VOLTA`, cartão R-EMB-11, linha em `docs/DECISOES.md`.
> Com a embalagem aberta, **"Peça com defeito"** (só persiana): quem embala decide
> sozinho, com motivo obrigatório da mesma lista da Revisão. O que parece bug e não é:
> - **nada embala e nada soma**, e a linha da fila **não é apagada**: passa à
>   situação `defeito` (rastro de onde a peça estava). Sem linha `aguardando`, a
>   persiana não embala de novo (R-EMB-02);
> - **"não tem defeito" NÃO devolve a peça à fila**: a volta fecha e a peça é
>   **revisada de novo** pelos dois bipes — uma porta só para a fila. ⚠️ **A
>   exceção é a peça de DEVOLUÇÃO** (fila modo `devolucao`, que nunca teve revisão):
>   sem defeito, a mesma linha volta a `aguardando`, com o modo, e embala como
>   devolução (decisão do dono, 22/11/2026). **"Tem
>   defeito"** escolhe o setor de uma lista fixa (`defeito_dominio.SETORES`) e grava
>   a peça com problema de sempre (`rejeicao`, `origem='embalagem'`, com o setor),
>   que vira material extra na 106;
> - **quem achou pode conferir** a própria volta (decisão do dono); a volta parada
>   fica só no bloco da 101, não na 204;
> - **a peça com problema tem um dono só desde aqui** (`rejeicao_dominio.js`): o
>   `POST /api/rejeicao` da Revisão e a volta confirmada passam por ele; a linha de
>   antes, sem `origem`, conta como achada na revisão na 104;
> - ⚠️ **a revisão da peça devolvida É APAGADA ao marcar** (decisão do dono,
>   22/11/2026), como no "Desfazer última": sem isso a tela vermelha dava a ordem
>   por cumprida com a peça com defeito, e o "sem defeito" contava duas vezes. O
>   rastro fica em `revisao_evento` (`devolvida_embalagem`) e na volta
>   (`revisao_id`, `revisado_por`, `revisao_segundos`); o revisor perde aquela
>   peça na produtividade e na mediana. A revisão de antes dele **não** vira a
>   "última" para desfazer, e o desfazer diz que a peça voltou por defeito.
> - ⚠️ **a peça que volta é a linha RESERVADA por quem embala** (R-EMB-13,
>   23/11/2026); sem reserva, a **mais antiga** da fila do SKU (decisão do dono,
>   22/11/2026): com duas iguais na fila, a revisão apagada pode ser a de outra
>   pessoa. **Desde 29/12/2026, com a etiqueta numerada, volta exatamente a bipada**
>   (§25); a regra de cima vale só para a peça sem número — não a "conserte".
> `defeito_dominio.js` é o dono único da volta (tabela `embalagem_defeito`, no modo
> teste). Construído, falta subir.

> ⚠️ **A 102 EMBALA PRIMEIRO O QUE DESTRAVA A VENDA DE HOJE, E A PEÇA FICA
> RESERVADA PARA QUEM EMBALA (23/11/2026)** — spec `EMBALAGEM-PRIORIDADE`, cartões
> R-EMB-12 e R-EMB-13, seis linhas em `docs/DECISOES.md`. O que parece bug e não é:
> - ⚠️ **a lista são três blocos desde 30/12/2026** (o roxo, Devolução, saiu: AJUSTE, linha em
>   `docs/DECISOES.md`; no ar desde 30/12/2026, PR #430): a peça de devolução soma no cartão da
>   **Reposição** do SKU, que diz *"1 de devolução"*. Por dentro o modo `devolucao` continua,
>   e não é sobra: ela não baixa material (§24), volta do defeito direto à fila e é a última
>   que o bipe final consome. A resposta manda `devolucao:[]` só para a página antiga em cache;
>   ⚠️ **As faixas do topo apontam o primeiro bloco com peça livre** (pedido de hoje → Reposição
>   → kit e acessório; o cartão "0 aqui" não conta), e o **"EMBALANDO AGORA" acende só no cartão
>   de cima** do SKU que está em dois blocos — entre o pedido de hoje e a Reposição, no da peça
>   reservada (o `modo` do `/reservar`; a numerada pode ser a da Reposição) (CONSERTO de 30/12/2026; construído, falta subir);
> - o vermelho é o SKU com venda de hoje sem peça
>   livre na Etiqueta de Venda — a `falta` do `tarja_estoque.js`, a mesma conta da
>   tarja "sem estoque". `embalagem_prioridade.js` não tem conta própria (#12).
>   **A peça de reposição ou de devolução de um SKU vermelho conta no vermelho**:
>   embalada, ela destrava a venda do mesmo jeito. ~~Venda futura nunca é vermelha~~ —
>   **desde 26/11/2026 a venda da próxima saída é vermelha, atrás da de hoje**
>   (bloco "A VENDA DA PRÓXIMA SAÍDA É PRIORIDADE", §5); a de mais adiante, nunca;
> - ⚠️ **o cartão do vermelho mostra só o trabalho da embalagem** (24/11/2026,
>   decisão do dono): o número é **"para embalar"** (o menor entre peça aqui e
>   venda parada); não há "com peça" nem "na produção"; o SKU do dia sem peça
>   aqui não aparece; a peça a mais desce para a Reposição; o topo diz *"faltam
>   embalar N peças do dia"*. ⚠️ O SKU do dia com **todas** as peças com outra
>   pessoa não aparece, mas vem em `so_reservadas`, e a tela o conta na trava da
>   Revisão: o bipe dele diz quem está com a peça (409 `reservada`), e não "não
>   passou pela Revisão" (③ REVISÃO). Construído, falta subir;
> - **o bipe fora da prioridade nunca trava**: o aviso pergunta uma vez, e o
>   próximo bipe decide (o kit segue e fica `fora_prioridade` em `montagem_evento`;
>   o SKU do dia troca). A pessoa pode embalar outra coisa para não ficar parada;
> - ⚠️ **na troca, a peça do dia é reservada ANTES de cancelar a de agora** (pelo
>   bipe e pelo botão; o `cancelar` vai com `trocou` e `manter`, e não solta a
>   reserva nova). Se a do dia não está aqui ou está com outra pessoa, **a troca
>   não acontece** e a embalagem de agora continua, com o motivo no aviso — e o
>   aviso não oferece de novo a peça recusada. Enquanto o servidor responde, o
>   bipe não vale e o Cancelar e a Peça com defeito somem; sem resposta, a tela
>   segue com a de agora e pede de volta a reserva dela. O `/reservar` desiste em
>   8 s, e a embalagem abre sem reserva;
> - ⚠️ **o bipe final passou a consumir a linha `hoje` primeiro**, depois
>   `estoque`, depois `devolucao` (a reservada, quando há). A R-EMB-03 não mudou,
>   mas a ordem do dia é abatida mais vezes que antes — decisão do dono;
> - **a reserva é da pessoa, não do tablet**, e solta em `config.emb_reserva_min`
>   (5) minutos sem bipe dela; sem cron, quem pergunta descarta as vencidas;
> - ⚠️ **a peça reservada por outra pessoa nunca se consome no fim** (③ REVISÃO):
>   quem não reservou (a página antiga em cache, a reserva vencida) leva 409
>   `reservada` antes de gravar (linha `reservada` em `montagem_evento`, com quem
>   está com a peça em `detalhe`), e não quem reservou. Se a prioridade não carregar,
>   a lista cai no `GET /api/fila` (a bancada não para);
> - **o `GET /api/fila` continua respondendo igual**: é o que o tablet com a página
>   antiga lê. A tela nova lê `GET /api/montagem/prioridade`.
> - ⚠️ **o vermelho vem em grupos, na ordem em que a 201 imprime** (spec
>   `EMBALAGEM-ORDEM-DAS-COLETAS`, 18/12/2026, linha em `docs/DECISOES.md`; o
>   dono: *"a mesma sequência da falta da tela de etiqueta de venda"*): atrasada
>   → cada coleta de hoje pelo horário de início (a que passou fica no lugar, com o selo; a da vez vem marcada) → coleta sem horário →
>   agência → a próxima saída. O livre e as peças aqui cobrem o grupo de cima
>   primeiro, e o SKU aparece no grupo onde há o que embalar para ele (pode
>   aparecer em dois; a `dia.linhas` por SKU continua, na ordem do primeiro
>   grupo, para o aviso do bipe e a página antiga). **O total não muda**: a
>   divisão é o `prioridade_dia.pedidoPorGrupo`, pela régua da tela da 201 (a
>   venda sem data vai para a porta dela, como lá, mas pega o livre antes de
>   todas, como no bipe). A coleta cuja janela passou
>   fica no lugar, com o selo; dentro do grupo, mais vendas paradas primeiro; e
>   o bipe de outra coleta **não** avisa (decisão do dono: ver a bancada antes).
>   ⚠️ **A ATRASADA DA 102 É A MESMA DA 201** (CONSERTO de 29/12/2026, R-SEQ-05):
>   o `pedidoPorGrupo` pergunta ao `fila_dia.ATRASADA` — a venda de coleta de dia
>   anterior ou subida antes do último dia de coleta, sem data, vai para o grupo
>   atrasada (até ali caía em "coleta sem horário"), e a venda marcada numa
>   coleta de hoje fica nessa coleta mesmo de prazo vencido. A agência continua
>   atrasada só pela data. O total não muda; a 101 lê os mesmos grupos. O título
>   do grupo diz "a saída já passou" (era "o prazo do ML"). ✅ No ar desde 29/12/2026
>   (PR #426): o dono disse *"deploy feito"*. ⚠️ Ainda não provado com dado real.
>   ✅ **No ar desde 18/12/2026** (PR #401): o dono fez o deploy e disse *"deu
>   tudo certo no deploy"*. ⚠️ Ainda não provado com dado real: um dia com duas
>   coletas, a 102 e a 201 lado a lado na bancada.
> **Depois do deploy, recarregue os tablets da Embalagem.** ✅ **No ar desde
> 24/11/2026** (PR #365): o dono fez o deploy e disse que a tela da Embalagem deu
> certo. A spec foi para `docs/arquivo/`. ⚠️ **Ainda não provado com dado real:**
> o bloco vermelho num dia de vendas de hoje sem peça, o aviso respondido pelo
> bipe e duas pessoas no mesmo SKU com a reserva. Prova que não foi feita se
> escreve como não feita.

> ⚠️ **A FILA DA EMBALAGEM FOI ACERTADA PELA MESA DO FIM DO DIA 04/11/2026**
> (linha em `docs/DECISOES.md`). `node ajustar_fila_embalagem.js` simula, e
> `--aplicar` grava com backup: cada SKU da mesa fica com o contado em
> `aguardando` — a sobra sai pela linha **mais antiga** (a recente é a que está
> na mesa), pela ação "Tirar da fila" da Mesa de correções, com desfazer; a
> falta entra como linha nova de modo `estoque` (não abate a ordem do dia,
> R-EMB-03) —, e **todo o resto da fila sai**. A linha `embalado` e a de teste
> não se tocam (R-EMB-07). **Não mexe em saldo.** `node
> teste_ajustar_fila_embalagem.js` (26).

---

## 5. O cruzamento com o PDF do Mercado Livre

> **As regras desta seção estão em [`docs/regras/expedicao.md`](docs/regras/expedicao.md)**
> (cartões R-PDF, R-VOL, R-CONF, R-URG, R-CAR, R-COR e R-INV), cada uma com o teste que
> a trava. O porquê longo — armadilhas **#4, #5, #8, #9, #10, #22, #23, #24 e
> #27**, a caixa de várias persianas, as conferências e a Mesa de correções —
> está em [`docs/historia/expedicao.md`](docs/historia/expedicao.md).

```
PDF do ML → parse (folha + etiqueta + nota) → um volume por ETIQUETA em `lote`
   → conferências (pode reter em Bloqueados) → cruzamento (urgência)
   → Etiqueta de Venda (reserva) → Conferência (−1 por peça) → Carregamento
```

| Cartão | Regra em uma linha |
|---|---|
| R-PDF-01 | A folha é lida por bloco e não olha para trás (`folha.js`, o caso Abraão, #4) |
| R-PDF-02 | A venda (ou o pack) que subiu de linha só é aproveitada se ninguém mais a pegou — o pack também quando o item já tem a venda (29/10/2026, NF 8827/8828) |
| R-PDF-03 | O título do anúncio sai da estrutura da folha, não de uma palavra (#24) |
| R-PDF-04 | A nota impressa é a PRIMEIRA folha da NF (#22) |
| R-PDF-05 | NF repetida não é duplicidade: a nota é do pedido |
| R-PDF-06 | O upload recusa Pack ID, Venda ou o número do envio que já existe no histórico inteiro (#5; o envio desde 12/11/2026) |
| R-PDF-07 | A venda repetida cujo PDF sumiu volta a ter PDF — e só isso (27/10/2026) |
| R-PDF-08 | A busca do "Já impressos" olha o histórico inteiro; a lista não corta calada (27/10/2026) |
| R-PDF-09 | A venda da folha sem etiqueta fica em Admin → Pendências até o PDF dela chegar ou alguém resolver (NF 8301) |
| R-PDF-10 | O PDF cuja conta não fecha sem explicação fica em Admin → Pendências até uma pessoa resolver, com motivo |
| R-PDF-11 | A etiqueta só com "Envio:" (sem pack e sem venda) é etiqueta, e o número do envio (`lote.envio`) é a chave dela (12/11/2026) |
| R-VOL-01 | Uma venda = uma etiqueta = uma persiana; o volume nunca se multiplica (#8) |
| R-VOL-02 | O que vai na caixa é `lote_item`, e conta-se PERSIANA — no servidor e na tela (#23) |
| R-VOL-03 | O irmão do pacote se lê por ausência; sem o PDF fechar, ele RETÉM a caixa em vez de sumir (NF 8196) |
| R-VOL-04 | Só o pacote de vários SKUs fica retido; a caixa de N unidades não |
| R-VOL-05 | Sem o bipe de cada persiana, a caixa de várias não imprime; baixa por peça |
| R-VOL-06 | A caixa de várias aparece antes do bipe, e uma vez só |
| R-VOL-07 | A frase da caixa é uma só (`fita(n)`) |
| R-VOL-08 | O backfill do pacote relê o PDF, e só tem 7 dias |
| R-VOL-09 | A quantidade é lida por três caminhos (quatro na etiqueta nova, pelo número do código de barras no MEL da folha) e a conta do PDF é conferida; qualquer leitura dizendo mais retém |
| R-CONF-01 | Seis conferências; qualquer uma retém — e só com os dois lados lidos |
| R-CONF-02 | A trava não acusa o inocente; nome se compara pelo `nome.js` (#10) |
| R-CONF-03 | Retém o volume com dúvida, nunca o PDF inteiro |
| R-CONF-04 | A ordem das travas: divergência > pacote > folha > modalidade > SKU |
| R-CONF-05 | Quem retém sabe liberar (Admin → Pendências) |
| R-CONF-06 | A cobertura das conferências é medida na auditoria |
| R-CONF-07 | A nota da etiqueta sem "NF:" (página seguinte) é conferida pelo número e pela UF; o nome não retém (12/11/2026) |
| R-URG-01 | O PDF gera só urgência |
| R-URG-02 | O recálculo é idempotente e não apaga o manual |
| R-PRD-01 | A urgência do PDF entra sozinha na ordem do dia no fim de cada upload; não há lançamento à mão (05/11/2026) |
| R-PRI-01 | A próxima saída é o próximo dia de coleta: seg a sex, sem sábado, pulando o "sem coleta" da 206 (26/11/2026) |
| R-PRI-02 | A venda até a próxima saída é prioridade assim que o PDF sobe — urgência, vermelho da 102 e tarja da 201; o "Faltam imprimir" não muda (26/11/2026) |
| R-PRI-03 | A urgência se refaz sozinha na primeira leitura do dia (26/11/2026) |
| R-CAR-01 | O carregamento não filtra por dia (#9) |
| R-CAR-02 | Só carrega o que passou pela Etiqueta de Venda (#27) |
| R-CAR-03 | O segundo bipe do carregamento, quando ligado, é cego |
| R-COR-01 | A Mesa de correções corrige pela ação, nunca pela linha |
| R-COR-02 | Fantasma é o `pendente` cujo irmão MAIS ANTIGO já andou |
| R-COR-03 | A cancelada depois da etiqueta: a Mesa só registra a que não voltou; a volta é o ↩ Sobrou |
| R-COR-04 | Saída de passivo na data do volume; venda futura **e a que vence hoje** não se fecham (corte no máximo ontem, 28/10/2026) |
| R-COR-05 | O terminal e o botão usam a mesma régua (`correcoes.js`) |
| R-COR-06 | A Mesa nunca mexe em saldo |
| R-COR-07 | Conferências antigas fecham em bloco, até uma data que nunca é hoje, sem mexer em saldo, e só a caixa que já baixou |
| R-INV-01 | Problema de expedição chega com três coisas (o que houve, NF ou cliente, o pedaço da folha) e vira caso gravado |

**Ao mexer em** `parse.js`, `folha.js` ou `nome.js`: `node teste_parse.js`. No
upload (`exp_route.js`): `node teste_upload.js`. Na lista "Já impressos"
(`GET /api/impressos`, a busca e a reimpressão): `node teste_impressos.js`. No
`religar_sem_etiqueta.js` (fecha o card de venda sem etiqueta cuja etiqueta
estava no PDF): `node teste_religar_sem_etiqueta.js`. Na
quantidade (`parse.js`, `folha.js`, a retenção do pacote): `node teste_quantidade.js`,
`node teste_etiqueta_envios.js` e `node teste_casos_reais.js` — o caderno de casos reais, que **todo** problema
de expedição alimenta (R-INV-01, `registrar_caso.js`). Na venda da folha sem
etiqueta (`venda_sem_etiqueta`, o card de Bloqueados): `node teste_sem_etiqueta.js`. No PDF cuja conta não fecha (`pdf_conta_aberta`): `node teste_conta_aberta.js`. Nos textos de conflito, no
destravamento ou nas listas da caixa de várias: `node teste_divergencia.js`. Na
Etiqueta de Venda (`etq_route.js`, `embalagem.html`): `node teste_etiqueta.js`.
No cruzamento: `node teste_cruzamento.js`. No `carreg_route.js`: `node
teste_carga.js`. Na Mesa de correções ou nos scripts de passivo: `node
teste_correcao.js`, `teste_correcao2.js`, `teste_correcao3.js` e
`teste_conferencia_antiga.js` — e, no clique da 204 que leva à 205, `node
teste_mesa_ir_tela.js` (num Chromium). Em permissão:
`node teste_acesso.js` e `node teste_cobertura.js`. E **abra a tela**: a caixa
de várias, o painel "depois" e a Mesa são texto montado.

### ⚠️ O PACK ACIMA DO SKU — a venda com etiqueta que caía em "sem etiqueta" (29/10/2026)

O título longo *"…Tóquio 004 - Cinza **Com Acabamento Branco**"* deixa o
**Pack ID** numa linha acima do `SKU:` e a **Venda** embaixo. A folha lia só
a venda, a etiqueta traz só o pack, e as NF 8827 e 8828 (vendas
2000019201782254 e 2000019201782272) viraram card de "venda na folha sem
etiqueta" com as duas etiquetas dentro do PDF. Regra em R-PDF-02, história em
`docs/historia/expedicao.md`, e o PDF real no caderno
(`casos/2026-10-29-nf-8828.json`), com a conta exigindo **zero** vendas sem
etiqueta — é ele que impede o defeito de voltar.

> ✅ **NO AR EM 29/10/2026** (PR #248). O dono fez o deploy (`/login` 200) e
> rodou `node religar_sem_etiqueta.js`: a simulação e o `--aplicar` acharam os
> **mesmos 2 cards** — #1 → caixa #3815 (NF 8828) e #2 → caixa #3816 (NF 8827)
> —, nenhum ficou aberto, e o backup saiu antes
> (`backups/dados-antes-religar-2026-10-29T11-51-58-639Z.db`).
>
> ⚠️ **ISSO PROVA QUE OS DOIS CARDS ANTIGOS FECHARAM, E NÃO QUE A LEITURA NOVA
> PEGOU COM DADO REAL.** A prova é o **próximo PDF** com um anúncio de título
> longo assim: ele não pode abrir card de venda sem etiqueta. Se abrir, é
> defeito, não silêncio normal — e o PDF vira caso no caderno (R-INV-01).
> Prova que não foi feita se escreve como não feita (§4).

### ⚠️ A ETIQUETA SÓ COM "Envio:" — sem Pack ID e sem Venda (CONSERTO de 12/11/2026)

O ML mandou 27 de 46 etiquetas de um PDF com `Envio: 485023 18254` no lugar do
Pack ID e da Venda, e a folha com `Envio: 48502318254` no item. Elas não
viravam volume (NFs 9718 a 9744), e a **folha inteira** (L3) contava os itens
delas dentro da caixa de cima: a NF 9700 entrou com 7 persianas, retida no card
do pacote. Cartão R-PDF-11, história em `docs/historia/expedicao.md`, e o PDF no
caderno (`casos/2026-11-12-nf-9738.json`). O que parece bug e não é:

- **O número do envio é a identidade do item só quando vem com rótulo**
  (`envioLinha`). O número no MEL (o formato da NF 9124, abaixo) continua só
  achando e conferindo, sem abrir venda na folha inteira.
- **`lote.envio` é chave de duplicidade de TODA etiqueta, nos dois sentidos**
  (③ REVISÃO): o número é o do código de barras, e a etiqueta de sempre também
  o traz. A venda que sobe só com "Envio:" e volta com Pack ID (ou o contrário)
  não vira dois volumes, e o volume de antes do deploy (`envio` vazio) é
  reconhecido pelo número de 10 a 12 dígitos dos `codes` dele. ⚠️ **Mas envio
  igual com pack ou venda DIFERENTES não é repetida** (a régua do religar,
  R-PDF-07): recusar faria a venda nova sumir calada.
- **A linha `Envio:` sobe acima do `SKU:` no título longo**, e volta pela mesma
  regra do `reivindicarAcima` (R-PDF-02): só o número livre, e só se for um.
- ⚠️ **Essa venda não tem venda nem pack em lugar nenhum do PDF**: o relatório
  do ML não a cancela, o planejamento não a tira do comprometido depois da
  etiqueta (a falta sai a mais, o lado seguro) e a devolução a acha pela NF.

**As caixas gravadas inchadas antes do conserto** se corrigem no card do pacote
(Admin → Pendências), assinando as peças certas: a rota de sempre, que não mexe
em saldo. **As vendas que não entraram** entram subindo o mesmo PDF de novo pela
103: as que já estão no sistema voltam como repetidas.

> ✅ **NO AR DESDE 12/11/2026** (PRs #342 e #343), e **provado com dado real no
> mesmo dia**: o PDF de 12/11 subido de novo deu "0 novas, 85 repetidas", e o
> banco tem as 27 vendas (24 com NF; as 3 JADLOG ficaram sem NF por terem
> entrado antes do #343 — o `gravar_nf_da_nota.js` as completa). ⚠️ **Ainda não
> provado:** o próximo PDF neste formato fechando a conta sozinho, no primeiro
> upload. Prova que não foi feita se escreve como não feita.

> ⚠️ **O NÚMERO DO ENVIO APARECE NA TELA DESDE 16/11/2026** (AJUSTE, NF 9927):
> os cards de Pendências diziam "pack — · venda —", e a pessoa não tinha número
> para achar o pedido no ML. Os três cards (dúvida na leitura, caixa de várias,
> modalidade), o "Confira esta venda" e o "Já impressos" escrevem **"envio
> 48462356937"**, sem espaço, e um toque seleciona o número inteiro; a busca do
> "Já impressos" acha pelo envio. ⚠️ **O card "venda na folha sem etiqueta"
> NÃO ganhou o envio, e não é esquecimento:** o item da folha só com "Envio:" e
> sem etiqueta nunca vira esse card (o `parse.js` só o abre com pack ou venda) —
> cai na conta do PDF que não fecha. Mudar isso é coluna nova e muda o que vira
> pendência (REGRA). E o volume de antes de 12/11/2026 continua sem o envio na
> tela (o número só está nos `codes`). ⚠️ **Na Etiqueta de Venda o bipe espera
> a cópia** (③ REVISÃO): tocar o número (`data-copiar`) segura o "foco volta ao
> bipe" enquanto ele está selecionado, e no máximo 6 s — sem isso o foco apagava a
> seleção e o número não se copiava. O toque também agenda a volta: vindo da
> busca, o campo do bipe nunca perde o foco, e o bipe seguinte se perdia calado. `node teste_divergencia.js`, `node
> teste_impressos.js` e `node teste_etiqueta.js`.
> ⚠️ **Construído, falta subir.** Ainda não provado com dado real: o card de
> uma etiqueta só com "Envio:" mostrando o número, e a cópia na 201 num iPad.

**Rode `node teste_casos_reais.js` e `node teste_parse.js`** ao mexer na leitura
do envio ou na folha inteira, **e `node teste_upload.js`** na duplicidade do
upload.

> ⚠️ **A NOTA DA ETIQUETA SEM "NF:" É CONFERIDA (REGRA de 12/11/2026, decisão
> do dono, linha em `docs/DECISOES.md`, cartão R-CONF-07).** A etiqueta de rota
> JADLOG não traz "NF:", e a nota dela é a página seguinte do PDF. Agora o
> número dessa nota não pode ser o de outra etiqueta, a página tem que ser a
> **primeira folha** daquele número (a continuação e a via repetida retêm), e a
> UF do destinatário tem que bater com o estado da etiqueta; senão a caixa fica
> retida em Bloqueados
> (divergência), **sem** a nota ligada. Passando, o volume grava a NF.
> ⚠️ **O NOME DO DESTINATÁRIO NÃO RETÉM, e é de propósito:** 27 de 85 notas
> reais estavam em nome de parente, empresa ou condomínio. A troca de nota no
> mesmo estado continua sem trava. ✅ No ar desde 12/11/2026 (PR #343).
>
> ⚠️ **A CAIXA QUE ENTROU ANTES FICOU SEM NF, E O SCRIPT GRAVA** (12/11/2026, a
> pedido do dono). `node gravar_nf_da_nota.js` simula, e `--aplicar` grava com
> backup: só a NF **vazia**, só com o PDF ainda em `lotes/` (7 dias), só se o
> leitor de hoje acha a mesma etiqueta (chave, página e SKU) e a nota passou na
> R-CONF-07 — e só a coluna `nf` muda. Rodar de novo não grava nada. Com os dois
> PDFs reais de 12/11 ele propõe as 6: 9690, 9694, 9664, 9719, 9744 e 9732.
> ⚠️ **No servidor a lista pode ter mais**: toda caixa sem NF cujo PDF ainda
> está em `lotes/` entra, inclusive JADLOG de outros dias da semana, pela mesma
> conferência; e a de PDF já apagado aparece em "ficam sem NF". **Leia a
> simulação antes do `--aplicar`.** Pasta errada é recusada (não cria banco
> vazio). `node teste_gravar_nf_da_nota.js` (28).
>
> ✅ **APLICADO NO SERVIDOR EM 12/11/2026**: a simulação propôs **35** caixas (as
> 6 de cima e 29 dos últimos 7 dias, todas `carregado`, cada uma com a nota
> conferida — a #4066 é a NF 9124 do formato "Etiqueta válida para envíos"), e
> o dono gravou as 35 com backup. Nenhuma ficou de fora por nota que não
> confere. A rodada seguinte deu **"O QUE VOU GRAVAR (0)"**; as **216** que
> sobram são de PDF já apagado de `lotes/`, e ficam sem NF de propósito.

### ⚠️ A ETIQUETA "Etiqueta válida para envíos" — sem "Despachar:", sem rota, sem endereço (04/11/2026)

O ML mandou (NF 9124, venda 2000019290872456) uma etiqueta que traz só o
Pack ID, a frase *"Etiqueta válida para envíos"*, o código de barras, a NF
escrita **"Nota fiscal #9124"** (o pdf.js lê **"fiiscal"**) e o comprador
**debaixo de "Destinatario:"**. A tabela lado a lado está em
`docs/historia/carregamento.md`, e o PDF no caderno
(`casos/2026-11-04-nf-9124.json`).

- **É coleta sozinha** (decisão do dono, R-MOD-01). A marca é a **frase**: sem
  ela, a etiqueta sem "Despachar:" continua retida.
- **A NF e o comprador são lidos do jeito novo** (`nfDaEtiqueta`,
  `nomeDoDestinatario` no `parse.js`). Antes ela entrava sem NF e "(sem
  nome)", e a conferência do comprador parava calada.
- **A forma 6 de ligar etiqueta e folha:** o número do código de barras
  (`484058 80346`) está no MEL da identificação da folha
  (`MEL48405880346FMXDF01`). `folha.js` grava `item.envio`; o `parse.js` usa
  para **achar** o item quando pack e venda não acham, **reter** quando ele
  aponta outro item e **contar as peças** (leitura L5 do R-VOL-09). Nunca solta
  caixa que outra leitura reteve. Na folha antiga ela não vota.

> ✅ **NO AR EM 04/11/2026** (PR #273): o dono fez o deploy e disse *"deu
> tudo certo"*. ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** a próxima etiqueta
> deste formato entrando sozinha como 🟣 Coleta, com NF e comprador, e saindo
> no bipe do SKU. A caixa da NF 9124 subiu antes do conserto e se resolve como
> Coleta em Pendências. Prova que não foi feita se escreve como não feita.
>
> ⚠️ **A FORMA 6 COM DOIS SKUs SÓ FOI PROVADA COM PDF MONTADO À MÃO.** Não
> houve ainda pacote de vários produtos neste formato. A prova é o primeiro:
> ele tem que sair com as N persianas, ou retido dizendo o número. Se sair com
> uma, é defeito — e o PDF vai para o caderno (R-INV-01).

**Rode `node teste_etiqueta_envios.js` (46 casos)** ao mexer na modalidade, na
NF ou no comprador da etiqueta, no MEL da folha ou nas leituras da quantidade.
Sete defeitos foram reintroduzidos um a um: sem a coleta do formato novo
(reprova 5), coleta só pela falta da linha (3), NF só pelo "NF:" (3), sem o
"Destinatario:" (5), o MEL sem achar o item (2), sem reter o conflito (2) e a
L5 sem contar (4).

### ⚠️ A ABA BLOQUEADOS VIROU "PENDÊNCIAS" — a central, fase 1 (27/10/2026)

Spec `docs/arquivo/CENTRAL-DE-PENDENCIAS.md`. O dono: *"essas pendências devemos
concentrar em apenas uma única tela, para não ficar o problema espalhado"*. No
topo da aba (antiga Bloqueados) fica o **número** de cada lugar onde uma pessoa
tem algo a decidir — Bloqueados, Correções, ajuste de saldo, inventário
(aprovar e recontar), contagem de material, SKU incompleto, sobras da
Conferência e devoluções —, há quantos dias espera e quem resolve, com o
caminho para a tela dona. A aba "Pendências de SKU" passou a se chamar **"SKU
incompleto"**, para não haver duas "Pendências".

> ⚠️ **A CENTRAL NÃO TEM CONTA PRÓPRIA.** `pendencias_dominio.js` pergunta à
> função da tela dona (`correcoes.contadores`, `ajuste_dominio.contarPendentes`,
> `inventario_dominio.pendencias`, `cont_route.pendentes`,
> `sku_route.pendencias`, `carreg_route.sobrasEsperando`, `dev_route.pendentes`),
> a mesma que a tela usa. Uma conta copiada diverge no primeiro ajuste (#12), e
> o teste recusa SQL no domínio da central.
>
> ⚠️ **SÓ NÚMERO, PARA TODO MUNDO QUE ABRE A ABA.** Quem não pode resolver uma
> linha vê o número e o nome da permissão de quem pode; nenhum SKU, cliente ou
> saldo viaja (`GET /api/pendencias/resumo`, `@admin`). Linha zerada fica à
> vista, em cinza. Linha que não conseguiu contar diz isso, e não vira zero.
>
> ⚠️ **A CANCELADA NA FÁBRICA ESTÁ EM DUAS LINHAS, e é certo**: volta pelo ↩
> Sobrou da Conferência, ou a Mesa registra a que não voltou. O total a conta
> uma vez, e a tela diz quantas estão nas duas.
>
> ⚠️ **O PRIMEIRO PAINEL NASCEU COM UM ID QUE JÁ ERA DA ABA DE SKU**
> (`pendResumo`): a central escrevia por cima do resumo de lá e ficava em
> "carregando…". Só apareceu abrindo a tela; o teste agora recusa id repetido
> na marcação do admin.

**Rode `node teste_pendencias.js` (67 casos) ao mexer no `pendencias_dominio.js`
ou em qualquer função de tela dona que ele chama.** Cinco defeitos foram
reintroduzidos um a um: a conta copiada (reprova 6), sem descontar a repetida
(1), o ponteiro interno viajando (1), o erro virando zero (3) e a recontagem de
ciclo fechado contando (2).

> ✅ **A FASE 1 ESTÁ NO AR E CONFERIDA COM DADO REAL EM 27/10/2026** (PR #238):
> o dono fez o deploy, abriu a aba e disse que os números batem com os de cada
> tela.

**Fase 2 (27/10/2026) — duas coisas:**

- **O PDF cuja conta não fecha vira pendência gravada** (R-PDF-10,
  `pdf_conta_aberta`). O aviso do upload sumia quando a tela fechava. Agora o
  card fica em Pendências até uma pessoa resolver: *conferi, o sistema está
  certo* ou *corrigi o que faltava*, com motivo. O sistema não julga.
- **O passivo da Mesa de correções é desenhado na aba Pendências** (card
  "Correções da operação"). A **decisão continua na aba Correções** — prévia,
  motivo, desfazer —, e clicar num volume ou num "em bloco" leva até lá
  (`corIrMesa`). A aba Correções ficou com a busca, o painel e o histórico. Uma
  porta só para decidir.

> ⚠️ **O CLIQUE DA 204 LEVA O PEDIDO NO ENDEREÇO DA 205** (CONSERTO de
> 25/11/2026). Desde que o Admin virou telas (04/11/2026), ir à aba Correções
> TROCA DE PÁGINA, e o segundo passo do clique (`corIrMesa();corVencidos()`)
> rodava na página deixada e se perdia: o "Fechar vencidos em bloco…", o
> "Fechar conferências antigas em bloco…" e o clique num volume abriam a 205
> vazia, e o bloco só se fazia pelo terminal. Hoje o clique é `corIr(pedido)`:
> vai para `/admin/correcoes#abrir=vencidos` (ou `conferencias`, `lote-N`,
> `fila-N`), e a 205 executa o pedido ao abrir e limpa o endereço. **Não volte
> a encadear duas chamadas num clique que troca de tela.** A regra do bloco não
> mudou (data vazia, nunca hoje, motivo, desfazer). `node
> teste_mesa_ir_tela.js` (8, num Chromium; sem navegador diz PULADO).

> ⚠️ **AS SOBRAS NÃO VIERAM PARA A CENTRAL, e a spec dizia que viriam.** O ↩
> Sobrou exige bipar a etiqueta e o SKU de cada persiana, com a caixa na mão,
> na Conferência. Decidir pelo Admin quebraria a conferência física; fica a
> linha com o caminho, da fase 1.
>
> ⚠️ **O PDF SE RECONHECE PELAS VENDAS, E NÃO PELOS BYTES.** O mesmo PDF
> montado de novo traz outra data de criação dentro, e a impressão digital do
> arquivo abria uma segunda linha. O teste espera um segundo e sobe de novo.
>
> ⚠️ **O CARD DE CONTA NÃO SE REDESENHA COM MOTIVO DIGITADO.** A aba se
> atualiza a cada 30 s, e o redesenho apagava o campo (§12). **O card da venda
> sem etiqueta tinha esse defeito desde a fase 1-B, e foi consertado em
> 27/10/2026** com a mesma guarda (`teste_sem_etiqueta.js`, caso 33).
>
> ✅ **A FASE 2 ESTÁ NO AR E CONFERIDA EM 27/10/2026** (PR #239): o dono fez o
> deploy e conferiu a Mesa dentro da aba e o clique levando à aba Correções.
> ⚠️ O card do PDF cuja conta não fecha **ainda não apareceu com dado real**:
> a prova é o primeiro PDF assim.

**Fase 3 (27/10/2026) — a bancada e a TV veem o número.** Quem opera a
Etiqueta de Venda e a Conferência não abre o admin. Agora:

- ~~**Uma linha nas duas telas da bancada**~~ — **desde 03/11/2026 só na
  Etiqueta de Venda**: a linha saiu da Conferência (CONFERENCIA-EXPEDICAO fase
  1, decisão do dono — ela é do Admin, não de quem confere). A permissão
  `carregamento.executar` no `GET /api/pendencias/total` ficou, sem uso. Sem botão: quantas pendências
  esperam decisão em Admin → Pendências, há quantos dias a mais antiga, e
  quantas vendas da folha estão sem etiqueta (podem atrasar no ML). A frase é
  uma só, no `public/pendencias_aviso.js`. Na Etiqueta de Venda ela substituiu
  a linha da venda sem etiqueta — uma linha, e não duas.
- **Na TV**, o quadro **Pendências**, vermelho quando alguma espera há mais de
  um dia.
- `GET /api/pendencias/total` devolve **três números** (`total`, `dias`,
  `sem_etiqueta`) a quem tem `etiqueta.emitir`, `carregamento.executar`,
  `painel.ver` ou `@admin`. Nenhum SKU, cliente ou detalhe.

> ⚠️ **A LINHA "BLOQUEADOS" SAIU DA TELA E FOI PARA O SERVIDOR**
> (`exp_route.bloqueados`): os volumes retidos, a venda sem etiqueta e o PDF
> cuja conta não fecha. Até a fase 2 a aba somava os seis cards sozinha; com a
> bancada e a TV lendo o total, uma soma na tela seria a segunda régua (#12). O
> teste confere que o servidor dá o mesmo número que os seis cards.
>
> ⚠️ **A LINHA DA CONFERÊNCIA FICA FORA DO REDESENHO DE 4 s.** Ela se atualiza
> sozinha a cada 60 s; dentro do `carregar()` ela pediria a central inteira 15
> vezes por minuto por tablet, e o redesenho é o que apaga campo digitado (§12).
>
> ✅ **A FASE 3 ESTÁ NO AR E CONFERIDA EM 27/10/2026** (PR #240): o dono
> conferiu a linha nas duas telas da bancada, o quadro da TV com o mesmo número
> da aba, a linha num tablet de quem **não** é admin (a permissão nova pegando)
> e o motivo que não some do card da venda sem etiqueta. A spec foi para
> `docs/arquivo/`; o sob medida e o aviso por WhatsApp ou e-mail ficaram para
> depois, por decisão do dono.

**Rode `node teste_pendencias.js` (67) ao mexer na fase 3.** Quatro defeitos
reintroduzidos: Bloqueados sem a venda sem etiqueta (reprova 2), sem o PDF
aberto (2), a bancada recebendo o resumo inteiro (1) e o total só para o admin
(1).

**Rode `node teste_conta_aberta.js` (42 casos) ao mexer na conta aberta, no card
ou na Mesa dentro da aba.** Cinco defeitos foram reintroduzidos: a impressão
digital pelos bytes (reprova 8), gravar a diferença já explicada (5), resolver
sem motivo (4), o resolvido reabrindo (2) e a tabela fora do modo teste (1).

### ⚠️ A TARJA "SEM ESTOQUE" DA ETIQUETA DE VENDA CONTA A FILA INTEIRA DO SKU (CONSERTO de 06/11/2026)

O dono: *"tem outras persianas que também estão sem estoque que não está
mostrando"*. A tela comparava o **livre** (saldo − caixa impressa esperando a
Conferência) com um pedaço da fila de cada vez: a linha por SKU só acusava
**livre ≤ 0**, e a peça da caixa de várias, livre menor que a quantidade dela.
O SKU com **alguma** peça, mas não para todas, ficava sem tarja, e a venda era
recusada só no bipe — com mais vendas que peças na mesma lista, com o SKU na
Agência **e** na Coleta, e com o SKU também dentro de caixa de várias.

- **`tarja_estoque.js` é o dono único** de "a fila de hoje tem peça para todas?":
  soma o que a fila de **hoje** pede de cada SKU *(desde 26/11/2026, a próxima saída também: bloco "A VENDA DA PRÓXIMA SAÍDA É PRIORIDADE", §5)* (a régua do `filaDoDia`, com as
  peças da caixa de várias pelo `qtd` do `lote_item`), e cada linha do
  `GET /api/pendentes` e cada peça do `GET /api/pendentes/varias` levam
  `pedido_hoje`, `falta` e `sob_medida`. A tela só desenha (`tarjaEstoque`, no
  `embalagem.html`, a mesma função para a linha e para a peça): livre ≤ 0 é
  *"sem estoque — precisa produzir"*; livre que não basta é *"só N livres para
  M de hoje — faltam K: precisa produzir"*, em **todo** lugar onde o SKU aparece.
- ⚠️ **ISTO SÓ AVISA: A TRAVA DA IMPRESSÃO NÃO MUDOU.** O `/api/embalar` continua
  recusando caixa a caixa (livre < o que esta caixa pede). O `etq_route.js` não
  usa o `tarja_estoque.js`, e há teste conferindo.
- ⚠️ **O LIVRE NÃO SE CALCULA NO `tarja_estoque.js`**: chega pronto do `livre()`
  do `exp_route.js` (`baixa_dominio.reservados`). Uma segunda conta de livre
  seria a #12.
- ⚠️ **SOB MEDIDA NUNCA TEM TARJA** (não usa estoque, §7), e o SKU sem número do
  cadastro também não — a trava do SKU não cadastrado (§6) cuida dele.
- ⚠️ **O JOIN DA LINHA POR SKU É EM MAIÚSCULA** (`s.codigo=UPPER(l.codigo)`),
  como o da caixa de várias: o código escrito em minúscula no `lote` deixava a
  linha sem número, e sem tarja nunca.
- ⚠️ **O PAINEL "PRA DESPACHAR DEPOIS" FICOU COM A REGRA DE ANTES** (livre ≤ 0)
  — **menos a venda da próxima saída, que desde 26/11/2026 ganha a tarja nova** (§5):
  ele não recebe `falta`, e a tela, sem `falta`, volta à regra antiga — que é
  também o que vale para a página antiga num tablet com cache. Contar o que sobra
  depois de hoje, data a data, é outra conta, e ficou de fora.
- E o caso que a tela **não** erra: o sistema diz que há peça livre e a
  prateleira está vazia — aí é o saldo, e o caminho é o Inventário.

**`node diagnosticar_tarja_estoque.js` (só lê, copia o banco com `db.backup()`)**
lista SKU a SKU da fila de hoje: saldo, em caixa impressa, livre, o que a fila
pede (agência · coleta · caixa de várias), onde a tarja aparece, quantas vão ser
recusadas no bipe e por quê — **pela mesma conta da tela** (`tarja_estoque.js`).
Depois do conserto, os grupos "tarja faltando" e "tarja em parte" têm que sair
vazios; se não saírem, é defeito. `--sku CODIGO`, `--todos`, `--json`.

**Rode `node teste_tarja_estoque.js` (23) e `node teste_diagnosticar_tarja_estoque.js`
(13) ao mexer no `tarja_estoque.js`, no `linhasDeSku`/`caixasDeVarias` do
`exp_route.js` ou no `tarjaEstoque` do `embalagem.html`.** E **abra a tela**: a
frase é texto montado.

> ✅ **NO AR EM 07/11/2026** (PR #302): o dono fez o backup, o deploy (o `node
> --check` do `tarja_estoque.js` passou) e o teste de segurança (telas 302, API
> 401, `/login` 200). O primeiro deploy rodou antes do merge e subiu o `main` sem
> o arquivo — o `node --check` acusou, e o segundo, depois do merge, pegou.
>
> ⚠️ **AINDA NÃO PROVADO COM DADO REAL.** O `diagnosticar_tarja_estoque.js`
> rodou depois do deploy num **sábado, sem fila: 0 SKUs**. Zero ali não é "tudo
> certo", é "nada para conferir". A prova é o primeiro dia útil com fila: o
> diagnóstico com "tarja faltando" e "tarja em parte" vazios **e com SKUs na
> conta**, e a tela da bancada mostrando a tarja antes do bipe num SKU que tem
> alguma peça, mas não para todas. Prova que não foi feita se escreve como não
> feita.

### ⚠️ A VENDA DA PRÓXIMA SAÍDA É PRIORIDADE ASSIM QUE O PDF SOBE (REGRA de 26/11/2026)

Spec `docs/specs/PRIORIDADE-PROXIMA-SAIDA.md`, linha em `docs/DECISOES.md`,
cartões **R-PRI-01 a 03** em [`docs/regras/expedicao.md`](docs/regras/expedicao.md).
O dono, 25/11/2026, às 18h, com as etiquetas do dia seguinte lançadas e várias
sem estoque: *"essas peças já precisam passar a ser prioridades"*. Havia duas
réguas de "venda de hoje": a urgência contava o PDF subido **hoje** (de manhã o
da véspera sumia dela), e a 102 e a tarja da 201 só a venda que **vence** hoje.
O que parece bug e não é:

- **`prioridade_dia.js` é o dono único**: a **próxima saída** é o próximo dia de
  segunda a sexta (sem sábado, decisão do dono), pulando o "sem coleta" da 206;
  a **prioridade** é toda venda `pendente` com SKU que vence até ela — e a
  atrasada e a sem data —, **qualquer que seja o dia do upload**, separada em
  **hoje** (em cima, usa o livre primeiro) e **próxima saída**.
- **O `diagnosticar_tarja_estoque.js` usa a mesma conta da tela** (a tarja
  conta a próxima saída; a recusa no bipe continua sendo só a de hoje), e o
  `rastrear.js` compara as ordens de hoje com a régua nova.
- **Quem lê a régua nova:** a urgência (`urgencia.calcular`, e por ela a 101, a
  TV e o aviso de status), o vermelho da 102 (`embalagem_prioridade.js`, com
  `paradas_hoje`, `paradas_proxima` e `faltam_embalar_proxima`), a tarja "sem
  estoque" da 201 (`tarja_estoque.pedidoPrioridade`; a linha diz *"só 2 livres
  para 3 de hoje e 4 de amanhã"*) e a ligação PDF × planilha da 101
  (`revisao_lista.js`: a mesma venda não conta em Hoje e nos Próximos dias).
- ⚠️ **O `fila_dia.js` NÃO MUDOU**: a lista "Faltam imprimir" da 201, a trava da
  201, o fechar vencidos e as barras da 202 continuam só com a venda de hoje. A
  venda que vence **depois** da próxima saída não é prioridade; no painel "Pra
  despachar depois" ela fica com a tarja de antes, e a da próxima saída ganha a nova.
- ⚠️ **A URGÊNCIA SE REFAZ NA PRIMEIRA LEITURA DO DIA** (`urgencia.garantirDia`,
  chamada pelo `ordem_dia.linhas`, sem cron; `config.urgencia_dia`). Só quando
  ninguém aplicou hoje, não há ordem do PDF de hoje gravada **e hoje é dia de
  coleta** (no sábado, no domingo e no "sem coleta" só o upload lança, ③
  REVISÃO): uma leitura nunca refaz o que o upload gravou. Falhar vai ao log e
  não derruba a leitura.
- ⚠️ **NO FIM DE SEMANA E NO "SEM COLETA", SEM UPLOAD, A 101 DEIXA A VENDA DA
  PRÓXIMA SAÍDA NOS PRÓXIMOS DIAS** (`urgencia.aplicadaHoje`, ③ REVISÃO rodada
  2): sem a ordem do dia, ligá-la a Hoje a faria sumir das duas partes. A 102
  continua a pintando de vermelho nesses dias, e é de propósito: embalar a peça
  dela primeiro continua certo.
- ⚠️ **`urgencia.calcular(db, data)` com a data explícita fica pela régua antiga**
  (o dia do upload): é a pergunta do `rastrear.js` — "o que UM PDF gerou".
- ⚠️ **A FALTA DE ESTOQUE DA 904 NÃO MUDOU DE CONTA** (decisão do dono, opção
  "a"): ela é o retrato da urgência de cada dia, e a venda de amanhã subida hoje
  entra hoje e de novo em cada dia de coleta até sair, se continuar sem peça. A
  tela diz isso. (Desde 23/12/2026 ela conta peça: a caixa de 3 vale 3.)
- A TV chama a coluna de **"Falta do dia"**.
- **Nada mexe em saldo**: a trava da impressão, a baixa e o livre não mudaram.

**Rode `node teste_prioridade_dia.js` (47) ao mexer no `prioridade_dia.js`, na
urgência, no `ordem_dia.js`, na ligação do `revisao_lista.js`, no
`tarja_estoque.js` ou no vermelho da 102** — e `node teste_cruzamento.js`,
`node teste_tarja_estoque.js`, `node teste_embalagem_prioridade.js` e `node
teste_revisao_tela_unica.js`. **Depois do deploy, recarregue os tablets da
Embalagem e da Etiqueta de Venda.** ⚠️ Construído, falta subir. Ainda não
provado com dado real: o PDF de amanhã subido às 18h pondo as peças sem estoque
no vermelho da 102, e a manhã seguinte sem PDF novo com a urgência de pé.

### ⚠️ A AÇÃO QUE CRIA PENDÊNCIA MOSTRA A CAIXINHA "ABRIR EM PENDÊNCIAS" (12/11/2026)

Spec `docs/arquivo/PENDENCIAS-NO-MENU.md` (concluída em 12/11/2026), fase 1; linha em `docs/DECISOES.md`. O
dono: *"quando fizer alguma coisa em uma tela e gerar pendências, colocar uma
caixinha para clicar e ir para a tela de pendência — em todas as telas"*.

- **Quem sabe é o servidor** (`pendencias_vigia.js`): para as ações da lista
  `VIGIA` (o upload da 103, a venda cancelada da 202, o pedido de ajuste da 301,
  o terminar do Inventário, a caixa não encontrada e a reimpressão de caixa que trava a 201, o salvar SKU, o pedido acima da alçada e a compra
  rápida, o recebimento e o "fechar com falta", o terminar da 504 e o salvar
  material), ele conta as linhas da central **antes** e
  **depois**; se uma subiu, a resposta de sucesso ganha `pendencias` (frase,
  tela dona, caminho). **Nenhuma conta mora ali** (#12): é o `contar` da linha
  da central, que já pergunta à tela dona. Ação nova que cria pendência entra
  na `VIGIA`.
- ⚠️ **O VIGIA TEM QUE FICAR ANTES DAS ROTAS VIGIADAS NO `server.js`** — hoje
  logo depois do `admin_telas` e antes do static: middleware registrado depois
  de uma rota não roda para ela.
- ⚠️ **O UPLOAD CHAMA `req.recontarPendencias()` LOGO DEPOIS DO `parsePdf`**
  (`exp_route.js`), e não é sobra: a leitura do PDF leva segundos, e sem o
  recomeço a caixinha somaria o que outra pessoa reteve ou resolveu nesse meio.
  Rota vigiada nova com `await` faz o mesmo depois da última espera.
- **A caixinha nova se soma à que está na tela** (a 103 sobe vários PDFs
  seguidos); o ✕ fecha todas. E ele **só acrescenta** `pendencias` — a resposta da rota fica a
  mesma, e a recusa não ganha nada.
- **Toda linha da central diz a tela dona** (`tela`, número do mapa), e a linha
  que alguma ação da `VIGIA` mexe diz também a `frase` da caixinha, no
  `pendencias_dominio.js`. É dali que sai, na fase 2, a
  etiqueta do ☰ Menu.
- **Quem desenha é o `public/pendencias_aviso.js`, que o `nav.js` carrega em
  toda tela**: ele embrulha o `fetch` da página e, num POST que responde
  `pendencias`, mostra a caixa vermelha no canto de baixo, que **só fecha no
  ✕**. O botão vai só para quem abre a tela dona (pelo `decidir` do portão);
  quem não abre lê quem resolve. Na própria tela dona, ela diz "está nesta
  tela". A resposta que a tela recebe é a mesma (lê-se uma cópia).
- ⚠️ **A 251 RECEBER PEÇA NÃO MOSTRA A CAIXINHA, e é de propósito** (decisão
  do dono, 12/11/2026, linha em `docs/DECISOES.md`): toda peça recebida nasce
  esperando a baixa, e a caixa vermelha apareceria em toda devolução bipada, sem
  botão — quem recebe aprenderia a fechar sem ler. Quem dá a baixa a vê pela 253
  (e, na fase 2, pela etiqueta do ☰ Menu). Não "conserte" pondo a rota na `VIGIA`.
- ⚠️ **Editar o que já era pendência não repete a caixinha**: ela só aparece
  quando o número SOBE (o SKU incompleto salvo de novo, ainda incompleto, não).

✅ **NO AR DESDE 12/11/2026** (PR #346): o dono fez o deploy e disse *"deu tudo
certo no deploy"*. ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** o primeiro PDF que
retém uma caixa mostrando a caixinha na 103, com o botão levando à 204. Prova que não foi feita se escreve como não feita.

**Fase 2 (12/11/2026) — a etiqueta vermelha no ☰ Menu.** Ao lado de cada tela,
a bolinha com o número do que **a pessoa** resolve ali, e no botão ☰ Menu o
total. Some quando zera; o título diz há quantos dias espera a mais antiga.

- ⚠️ **SÓ O QUE ELA RESOLVE** (D1): entra a linha da central em que a pessoa tem
  uma das chaves de quem resolve (`perm`) **e** abre a tela dona (o `decidir` do
  portão) — o portão vem ANTES da conta. A linha sem chave própria (Bloqueados, D13: decisão do dono)
  vale para quem abre a 204. ⚠️ **E A RÉGUA É A DO DONO, PESSOA A PESSOA**
  (③ REVISÃO): a linha que tem `minha(db, pessoa)` pergunta ao dono — quem pediu
  o ajuste não o aprova, quem contou não decide nem faz a 2ª contagem, quem
  marcou a venda cancelada não a confirma (`cancel_conf.podeDecidir`), e quem só
  confere não vê a que espera confirmação. Sem isso a etiqueta nunca zeraria
  para essa pessoa. ⚠️ **"Inventário — sem acordo" mora na 302** (a decisão é da
  aba Contagem, e `contagem.resolver` pendura lá), não na 303. A
  204 continua mostrando tudo a quem a abre. `pendencias_dominio.minhas` é o
  mesmo `contar` da central (#12), e a cancelada nas duas linhas conta uma vez
  no total — só se a pessoa vê as duas.
- **`GET /api/pendencias/minhas`** (`@logado`): quem é vem do login, nunca de
  parâmetro; só números por tela. A linha que não deu para contar volta como
  erro, e a bolinha mostra **"?"**, nunca zero.
- **O desenho mora no `public/menu_telas.js`** (`etiquetas`, `pendencias`), e os
  dois `nav.js` o chamam depois de desenhar o menu: pergunta a cada 60 s e ao
  tocar no ☰ Menu e ao voltar para a aba (no máximo a cada 15 s), nunca com a
  aba escondida e nunca dentro do redesenho da tela (§12).
- ⚠️ **A ETIQUETA NÃO É LEITURA PURA**: a do Inventário pergunta a lista do dia
  (`inventario_dominio.hoje`), que pode **criar** a lista e a escala e carimbar
  as 10h — como a tarja do Inventário já faz a cada minuto (§18, R-EST-24). É
  idempotente, e agora pode nascer também de quem abre o menu no sob medida.
- ⚠️ **O "QUEM CONFERIU NÃO SEPARA" E O "QUEM MARCOU NÃO CONFIRMA" SÃO PELO ID**,
  como nas rotas (`QUEM.mesmaPessoa` e `cancel_conf.podeDecidir` sobre o pedido
  inteiro): pelo nome, o homônimo sumia e o nome trocado enganava.
  ✅ **No ar desde 12/11/2026** (PR #348): o dono fez o deploy e disse *"deu tudo certo no deploy"*. ⚠️ **Ainda não provado com dado real:** a bolinha aparecendo e sumindo com pendência de verdade. A TV e a linha da bancada não mudaram (D6).

**Fase 3 (12/11/2026) — o sob medida na central.** Cinco filas de lá entram na
204, na bolinha do ☰ Menu e na caixinha: **baixa de boleto** esperando aprovação
(616), **descarte de sobra** (603), **correção de corte** (602), **pedido da
revenda** esperando aprovação (611) e **cadastro a conferir** — largura, endereço
ou fornecedor criado na bancada (606).

- ⚠️ **A CONTA É DE LÁ, PELA PORTA** (#12): `tecido/dominio/pendencias_pcp.js`
  conta a MESMA lista que a tela dona desenha (`aprovacao.pendentes`,
  `corte.correcoes`, `pedido.listar`/`fila`, `conferir.listar`), e o
  `montar()` a entrega ao PCP (`pendenciasParaPcp`), que a liga no
  `sobmedida_pendencias.js`. A central não faz `require` do domínio de lá (o sob
  medida sobe num try/catch, §19). **Sem a porta, a linha diz "não consegui
  contar" e a bolinha "?"**, nunca zero.
- ⚠️ **A RÉGUA DE PESSOA É A DO DONO DE LÁ**: quem pediu a baixa ou o descarte
  não aprova (`aprovacao.mesmaPessoa`, pelo id), e **a baixa só conta dentro da
  carteira da pessoa** (`boleto.carteira`) **e com o boleto ainda em aberto**,
  porque é só assim que a 616 a mostra (③ REVISÃO: quem aprova baixa sem carteira
  não via a baixa na tela, e a baixa de boleto cancelado sumia da tela — nos dois
  casos a bolinha nunca zeraria); quem pediu a correção não
  aprova (`corte.pediuACorrecao`, **pelo NOME** — a `plano_correcao` não guarda o
  id; decisão do dono, linha em `docs/DECISOES.md`); o vendedor vê só a carteira
  dele (`pedido.fila`), e quem aprova qualquer pedido vê todos. O cadastro a
  conferir não tem régua de pessoa.
- ⚠️ **"ABRE A TELA" DO SOB MEDIDA É O PORTÃO DE LÁ** (`abre_tela.js`, dono único):
  o `decidir` do PCP não conhece `/sobmedida`. As chaves do PCP viram o usuário
  de lá (`daSessaoDoPcp`) e a tela vale pelo `pode` de lá — **a mesma conta do ☰
  Menu**, que passou a chamá-la. A etiqueta passa esse usuário à porta.
- ⚠️ **O VIGIA VÊ AS ROTAS DE LÁ PELO CAMINHO INTEIRO** (`/sobmedida/api/...`: o
  sob medida registra no MESMO app) e **guarda o usuário do PCP no começo do
  pedido**: o portão de lá troca o `req.usuario` pelo dele.
- ⚠️ **ENVIAR PEDIDO (611) NÃO MOSTRA A CAIXINHA** (③ REVISÃO): todo envio cria
  um pedido esperando aprovação, e ela apareceria em todo envio — o motivo da
  251. O pedido fica na central e na bolinha. **Criar haste, andar, nível ou
  fornecedor no sob medida também não**: só cria cadastro "a conferir" quem não
  tem `cadastro.editar` — a bancada, que não abre a 606 —, e a caixinha sairia
  sem botão em toda criação. A caixinha do sob medida sai em pedir baixa, propor
  descarte e pedir correção (a tabela §3.2 da spec), e na **502 do PCP**, quando
  o rolo do sob medida cria uma largura nova (a frase diz "do sob medida").
- ⚠️ **A "PENDÊNCIA DE PRODUÇÃO ABERTA" FICOU DE FORA** (decisão do dono, D7 da
  spec): não existe como lista — a `sm_pendencia` só guarda o que foi fechado, e
  nenhuma tela chama a rota de fechar. Bolinha sem tela onde resolver nunca zera.
- ⚠️ **A TV E A LINHA DA ETIQUETA DE VENDA CONTAM SÓ A MEDIDA PADRÃO** (D14,
  decisão do dono, linha em `docs/DECISOES.md`): o `total()` é o mesmo resumo
  da 204 **sem as linhas do sob medida** (marcadas `sobmedida:true` pelo
  `smLinha`), no número e na idade da mais antiga. O pedido da revenda esperando
  aprovação é fluxo de todo dia, e o vermelho da TV viraria paisagem para quem
  não tem o que fazer com ele. ⚠️ **Por isso a 204 pode dizer mais que a TV**, e
  não é defeito: a diferença é o sob medida, que chega a quem resolve pela
  bolinha do ☰ Menu. O retrato diário (`pendencias_dia`) grava o total da 204.
- **O `pendencias_aviso.js` passou a ser carregado também pelo `tecido/public/nav.js`.**

✅ **No ar desde 12/11/2026** (PR #350): o dono fez o deploy e disse *"tudo certo"*. ⚠️ **Ainda não provado com dado real:** as filas do sob medida aparecendo e sumindo com pendência de verdade, e a TV parada no número da medida padrão. Prova que não foi feita se escreve como não feita.

**Rode `node teste_pendencias_sobmedida.js` (67) e `cd tecido && npm test`
(`pendencias_pcp.test.js`) ao mexer no `pendencias_pcp.js`, na porta, nas linhas
`sm_*`, no `abre_tela.js` ou nas rotas de lá vigiadas.**

**Rode `node teste_pendencias_caminho.js` (90) ao mexer no `pendencias_vigia.js`, no
`tela`/`frase` das linhas da central, na caixinha do `pendencias_aviso.js` ou na
ordem do `server.js`** — e `node teste_pendencias.js`. **E `node teste_pendencias_menu.js` (53)** ao mexer no `minhas`, na rota `/minhas`, na bolinha do `menu_telas.js` ou na chamada dela nos dois `nav.js`.

Ferramentas que só leem: `node rastrear.js --lote` (os sete degraus do PDF até a
tela), `node rastrear.js --auditar [dias]`, `node conferir_nf.js --pdf` e `node
conferir_carregados.js`. **E `node diagnosticar_diferenca_telas.js`** (21/11/2026,
copia o banco com `db.backup()`): quando a Etiqueta de Venda e a Conferência
parecem não bater, ele relê os PDFs dos dois últimos dias (novas · recusadas como
repetidas · não achadas), procura venda repetida no histórico inteiro, conta o dia
em caixas **e** persianas por situação e prazo, faz a ponte entre as duas telas
caixa a caixa e lista o que sobrou de antigo — pelas réguas das telas
(`fila_dia.js`, `carga.js`, `parse.js`). ⚠️ **As duas telas contam CAIXAS, e o
ML conta UNIDADES**; e a caixa que saiu sem o bipe da Conferência (ou com o "a
coleta não passou" tocado por engano) continua na lista até a limpeza das nunca
conferidas. `--dias`, `--sem-pdf`. `node teste_diagnosticar_diferenca_telas.js` (27).

---

## 6. A trava de SKU não cadastrado

**Regra inegociável, definida pelo dono:**
> *"Tudo que estiver na folha de controle e não tiver no cadastro de SKU deve ser
> bloqueado. Não posso ter erros daqui para frente."*

Volume cujo SKU não existe em `skus` entra com `estagio='bloqueado'` e:

- `GET /api/print/:id` recusa (HTTP 409)
- `POST /api/carregar` recusa com motivo `bloqueado`
- `POST /api/embalar` recusa

**A trava é por volume, não por lote.** 40 vendas com 3 SKUs desconhecidos → 37
seguem normalmente, 3 ficam retidas.

**Destravamento:** cadastrar o SKU em `POST /api/skus` libera automaticamente
todos os volumes bloqueados daquele código (`sku_cad_route.js`), e a resposta
diz **quantos** soltou (`destravados`).

> ⚠️ **ARMADILHA #25 — O CADASTRO DE SKU APAGAVA O SALDO, E A TELA ESCONDIA
> ISSO.** Corrigido em 17/09/2026 (era a dívida 15 do §14). O `POST /api/skus`
> tinha `estoque=0` e `alvo=0` como **padrão do corpo**, e o upsert gravava
> `excluded.estoque`: uma chamada só com código e descrição **zerava o estoque
> do SKU**. Sem erro, sem log, sem motivo e sem linha em `ajuste_estoque` — que
> é o único lugar onde saldo mexido à mão deixa rastro (§18). A tela do admin
> reenvia os valores e por isso nunca caiu nisso; qualquer outro chamador caía.
> São três regras, e cada uma fecha uma porta diferente:
>
> - **Campo ausente não é campo vazio**, e vale para os **quatro** campos soltos
>   (`descricao`, `cor`, `estoque`, `alvo`) — a mesma regra que já valia para as
>   medidas na mesma rota. Ausente preserva o que está gravado; SKU novo nasce
>   com texto vazio e zero.
> - **Número impossível é recusado, nunca clampado.** Negativo, fração, texto e
>   campo vazio levam **400** com o nome do campo, e o saldo gravado não se
>   mexe. Clampar em zero seria a primeira regra outra vez por outra porta: o
>   saldo sumiria em silêncio, que é o defeito que se está consertando. Para
>   **manter** o saldo, o jeito é não mandar o campo.
> - **As duas escritas são uma transação só.** O destravamento ficava fora de
>   transação e dentro de um `catch(e){}` **vazio**: falhou, a API respondia
>   `{ok:true}` e os volumes seguiam bloqueados sem nenhum sinal — o volume some
>   da lista de quem cadastrou e ninguém vai procurá-lo. Hoje falha é **500**
>   com nada gravado, e o erro vai para o log.
>
> **A rota saiu do `server.js` para o `sku_cad_route.js` por isso**: o
> `server.js` abre porta e banco real, e nenhum teste do projeto consegue
> carregá-lo. Rota que mexe em estoque e não dá para testar é dívida que só
> fecha no susto. O `require` ficou exatamente onde as rotas estavam — mudar o
> lugar mudaria a ordem de registro no Express.
>
> **Rode `node teste_skus.js` ao mexer no `sku_cad_route.js`** — os 60 casos
> travam os quatro campos, a recusa do número impossível, o rollback e as três
> guardas do destravamento (divergência, modalidade e pacote continuam presas).
> Mexeu na ordem do `server.js`? O teste de segurança da §10 também.
>
> **O que NÃO entrou, e continua aberto:** a rota muda saldo com
> `sku.cadastrar`, sem motivo e sem auditoria, enquanto o `POST /api/estoque`
> exige motivo, é `sensivel` e grava em `ajuste_estoque` (§18). Fechar essa
> porta muda como a fábrica trabalha — é `REGRA`, não conserto.

**Sem tabela de equivalências, por decisão explícita.** Se o anúncio do ML manda
`BK140140BEGEML` e o cadastro tem `BK140140BEGE`, o volume fica bloqueado até o
anúncio ser corrigido na origem. Isso força a padronização em vez de mascará-la.

---

## 7. O SKU — **não há formato obrigatório**

> ⚠️ Isto mudou em 23/08/2026 (Compras, Fase 0). Se você lembra da regra
> `BK + largura(3) + altura(3) + COR`, ela **não existe mais**.

**O código do SKU é uma etiqueta livre.** Pode ter espaços, hífens, números no
meio — `ROLO SOB MEDIDA 137x212` é um SKU válido. O sistema não interpreta o
código para descobrir nada. ⚠️ **A única forma proibida, desde 25/11/2026, é a
das etiquetas da produção** (PS + 8 números, TC ou TB + 6): o SKU novo assim é
recusado no cadastro, porque o leitor o confundiria com a etiqueta (§25).

O que a peça É vive em **colunas** de `skus`:

| Coluna | O que é | Exemplo |
|---|---|---|
| `largura_cm`, `altura_cm` | Medida, centímetros inteiros | 160, 140 |
| `cor_codigo` | Cor, da lista fechada `cor` | `BEGE` |
| `tecido_codigo` | **Material**, da lista `tecido` | `BLACKOUT` |
| `modelo_id` | **Mecanismo**, da tabela `modelo` | Rolô, Acessório |

> ⚠️ **Tecido não é modelo.** O `BK` dos códigos antigos é *blackout* — o
> tecido. O modelo é o mecanismo: Rolô, Romana. A primeira migração da Fase 0
> confundiu os dois e gravou modelo `BK` em 24 SKUs; foi corrigido. Nunca deduza
> modelo do prefixo do código.

**Produto sem medida existe.** `KIT32` e `ACESSORIOSPERSIANAS` não são persianas.
O modelo deles tem `exige_medida = 0`, e por isso não são cobrados por largura e
altura na tela de pendências. Sem essa flag, o contador nunca zeraria — e um
contador que nunca zera é um contador que a equipe aprende a ignorar.

> A **etiqueta impressa** segue a mesma flag. Ela cobrava medida de todo mundo, e
> o acessório caía num beco sem saída: não havia o que preencher em Pendências de
> SKU e a etiqueta nunca saía. Hoje, sem medida, o lugar de destaque vira a
> **descrição** (`Kit 32 mm completo`) e o M² não é impresso — área de acessório
> não existe, e `M² 0.00` seria um número falso colado no produto. Persiana sem
> medida cadastrada continua recusada: ali a medida falta mesmo.

**Produto sem estoque existe, e não é falta.** `modelo.sob_medida = 1` marca a
peça feita contra o pedido do cliente: ela não existe antes da venda e não sobra
depois, então o saldo dela é sempre zero. Esses SKUs não passam pela trava de
estoque da Etiqueta de Venda **nem pela baixa** — sem `+1` na embalagem não pode
haver `−1` na conferência (até 22/10/2026, na impressão), senão cada venda sob
medida abriria um buraco de uma peça no SKU.

> ⚠️ **ARMADILHA #6 — a trava que a operação contorna não protege, só cega.**
> Até 25/08/2026 o `POST /api/embalar` recusava todo SKU com estoque zero. Como
> sob medida **nunca** tem estoque, isso recusava 100% dessas vendas. O que
> acontecia então não era a peça ficar retida: a bancada imprimia a etiqueta
> direto do PDF do Mercado Livre e despachava por fora — sem registro, sem a
> conferência do carregamento, e com o volume preso em `pendente` para sempre,
> reimportado a cada PDF novo. Foi assim que 1 SCREEN3 e 2 SOBMEDIDA de 24/08
> viraram fantasmas depois de terem sido entregues.
>
> Quando uma trava dispara todo dia no caso normal, ela para de ser proteção e
> vira um desvio que a equipe aprende a fazer — e o desvio acontece fora da
> vista do sistema, que é o pior lugar possível.

> ⚠️ **ARMADILHA #30 — E ESSE CONSERTO FICOU TRÊS SEMANAS SEM FUNCIONAR, PORQUE
> NINGUÉM MARCOU A CAIXINHA.** Descoberto em 17/09/2026, por acaso, enquanto se
> levantava outro passivo. O conserto da #6 lê `modelo.sob_medida`. Em produção
> **nenhum modelo tinha a flag**: havia dois, `ROLO` e `ACESSORIO`, os dois com
> `sob_medida = 0` — e o SKU `SOBMEDIDA` estava cadastrado como **Rolô**. A
> regra estava escrita aqui, codificada em quatro arquivos, e **inerte**.
>
> **É a armadilha #13 (§19) pela terceira ponta.** Lá são chave, rota e alguém
> que a tenha; aqui são a coluna, o código que a lê e **o dado preenchido**. A
> que some em silêncio é sempre a última: nada no boot, no log ou em tela
> nenhuma diz *"esta regra não está pegando em ninguém"*.
>
> E o modo de falhar é o da própria #6, o que torna a coisa circular: com a flag
> em zero a trava de estoque voltava a disparar em **100%** das vendas sob
> medida, a bancada despachava por fora, e o sistema não registrava nada. Os
> volumes 484 e 485 (Geison Sobrinho, 25/08) saíram assim — foram lidos como
> passivo da dívida 13 e eram, na verdade, o sintoma desta.
>
> **Os dois sinais que denunciaram, e servem para a próxima vez:**
> - `SOBMEDIDA` aparecendo na conta de saldo do `conferir_carregados.js`. Aquele
>   script só põe na tabela quem tem a flag **falsa** — foi ele que gritou, sem
>   ter sido escrito para isso.
> - `14 × 4 cm` no cadastro. O bipe 1 da embalagem mostra a medida em letra
>   grande para o operador comparar com a peça na bancada (§4); número absurdo
>   ali é conferência que ensina a equipe a ignorar a linha.
>
> **O reparo foi cadastro, não código** (17/09/2026): modelo `SOBMEDIDA` / *Sob
> medida* com `sob_medida = 1` e `exige_medida = 0`, e o SKU apontado para ele,
> com largura e altura **vazias** — vazio ali é resposta, não pendência. Custo
> do `SOBMEDIDA` passou a sair como **pendência** na lista de compras, e isso
> está certo: antes era um número tirado da ficha do Rolô aplicada a `14 × 4`
> (§7-B, regra 4 — custo indefinido nunca vira zero).
>
> ⚠️ **NÃO MARQUE `sob_medida` NO MODELO `ROLO` "para resolver".** São 29 dos 30
> SKUs: a fábrica inteira sairia da trava de estoque e da baixa de uma vez, e o
> saldo pararia de andar sem um único aviso.
>
> ⚠️ **E O REPARO A CLIQUE FALHOU NO MEIO — por isso ele virou script
> (18/09/2026).** São quatro passos em duas telas, com caixinhas que salvam
> sozinhas e um campo de código que é chave de upsert. O que sobrou da primeira
> tentativa: o modelo **não criado**, o texto `"Sob medida "` parado no campo
> livre `cor` (que é o que a embalagem mostra em letra grande, §4), um SKU vazio
> `BKSOBMEDIDA` nascido de uma edição no campo do código, e **quatro cadastros
> desativados por engano** (`SCREEN3`, `BEGE`, `BRANCO`, `CINZA`).
>
> `node arrumar_sobmedida.js` (simula) e `--aplicar` fazem as cinco coisas numa
> transação, com backup por `db.backup()` antes. `teste_arrumar_sobmedida.js`
> (63 casos) trava as duas guardas que importam: **o ROLO nunca recebe a flag**
> (são 29 dos 30 SKUs — a fábrica inteira sairia da trava de uma vez) e o SKU
> vazio **só é apagado** se não houver saldo nem referência em nenhuma das dez
> tabelas que citam um código. Apagar cadastro com volume atrás devolve o volume
> para `bloqueado` (§6): SKU a mais é ruído, SKU a menos é caixa parada.
>
> ⚠️ **E HÁ MAIS DE UM SKU SOB MEDIDA — `--sku CODIGO` aponta os outros**
> (18/09/2026). O `BKSOBMEDIDA` **não** nasceu de deslize: é um SKU real da
> folha do ML, cadastrado em 16/09 para destravar a venda do Anderson (volume
> 1628). Sem modelo, a Etiqueta de Venda lia `sob_medida = 0`, via saldo zero e
> recusava — a #30 com um cliente esperando. Ele mexe **só no modelo**: cor,
> medida e saldo ficam como estão, porque limpar campo de um SKU qualquer seria
> o script inventando estrago onde não há.
>
> ⚠️ **SKU COM SALDO É RECUSADO, e essa é a #30 ao contrário.** Sob medida não
> baixa estoque (§7): apontar para lá um SKU que tem peça na prateleira
> **congela aquele saldo para sempre** — ele nunca mais desce e nada avisa. O
> script recusa dizendo o número, e manda zerar por Admin → Estoque (com
> motivo) antes. E **nomear um SKU no `--sku` é dizer que ele é legítimo**:
> ele nunca é apagado na mesma rodada, senão o script o apontaria para o modelo
> e o apagaria na mesma transação.
>
> ⚠️ **AVISO NÃO É AÇÃO.** O "NÃO apaguei o BKSOBMEDIDA" descreve o que o
> script **deixou** de fazer, e entrava na lista de ações: toda rodada
> anunciava "O QUE VOU FAZER" com uma linha que não faz nada. Lista que repete
> o mesmo texto toda vez ensina a ignorá-la, e aí a rodada com algo de verdade
> passa batida. Hoje os avisos saem num bloco **ATENÇÃO** próprio, antes.
>
> ⚠️ **DUAS ARMADILHAS DE TELA APARECERAM AÍ, e as duas continuam de pé:**
> - **O campo do código no Cadastro de SKU é chave de upsert.** Editá-lo **cria
>   um SKU novo** em silêncio, em vez de renomear o antigo — e na tela ele
>   parece um campo editável como os outros.
> - **"Desativar" não tem botão de voltar.** A linha inativa mostra só o texto
>   "inativo". O caminho de volta existe e não é óbvio: **Adicionar** com o
>   mesmo código reativa (a rota grava `ativo=1` no conflito). Desativar não
>   apaga nada, e SKU que já aponta continua apontando — o único efeito é sumir
>   da lista de opções de cadastro novo.
>
> **Regra que fica:** regra nova que dependa de flag de cadastro não está pronta
> quando o código a lê — está pronta quando **existe linha marcada no banco**.
> Enquanto não houver, ela é texto. Ainda **não há nada que acuse isso sozinho**
> (a cobertura do §18 faz exatamente esse trabalho para as conferências do
> parse; aqui não existe equivalente) — é dívida aberta.

> ⚠️ **`SOBMEDIDA` é um balde, e isso ainda é dívida aberta.** Um código só para
> peças que são todas diferentes: a folha de controle traz apenas `SOBMEDIDA`,
> enquanto na bancada as peças vêm etiquetadas por pedido (`1027/01`, `1027/02`)
> e com **medidas quase sempre diferentes**. Nada liga o volume do ML à peça
> física — a fila pega "a mais antiga de `SOBMEDIDA`", que não diz *qual peça*.
> Hoje quem resolve é a memória de quem embala, e nenhuma das seis conferências
> do §5 pega uma troca, porque as duas peças têm o mesmo código. Falta o cadastro
> do item sob medida (pedido, item, medida, cor, cliente) e o bipe que fecha esse
> vínculo contra **o cliente** — que é onde o erro caro mora: item trocado dentro
> do mesmo pedido chega no mesmo endereço; peça trocada entre clientes é
> reclamação.

### Quem lê o quê

- Etiqueta, revisão (`/operador`) e devolução leem **as colunas**. Um SKU sem
  medida cadastrada não imprime etiqueta e aparece só pelo código na revisão.
- `public/sku.js` (`medidaDe`) é o **único** lugar que ainda olha o texto do
  código, e serve a **um** propósito: no cadastro, quando alguém digita um
  código no formato antigo, adiantar largura, altura e cor. Os campos seguem
  editáveis e vale o que está no campo. Ela **nunca** devolve modelo.
- O que falta preencher aparece em **Admin → Pendências de SKU**.

**A trava do §6 continua valendo.** "Sem formato" não é "sem cadastro": o SKU
tem que existir em `skus`, senão o volume fica bloqueado. São coisas diferentes.

**A etiqueta impressa (Zebra ZD220, 100×35 mm, 203 dpi)** sai em **PDF do
servidor** desde 20/10/2026 (`sku_etq_pdf.js`, `POST /api/skus/etiqueta`, botão
"etiqueta" da aba Cadastro de SKU), com a página **já** no tamanho do rolo — uma
página por etiqueta. Até ali era uma página HTML impressa pelo navegador, com
JsBarcode baixado da internet: só encaixava com margens "Nenhuma" e escala 100%
acertadas a cada vez, saía sem barras sem internet e podia soltar uma em branco
no fim. É a mesma porta do kit (`kit_pdf.js`) e do sob medida.
- **O que vai escrito não mudou:** título, medida em metros, M², cor, barras
  CODE128-B (do `public/barras.js`, o mesmo do kit e do sob medida) e o código.
  Persiana sem medida é recusada (409, mandando à Pendências de SKU); acessório
  sai com a descrição em destaque e sem M². A regra mora **só no servidor**.
- O módulo da barra cai em **ponto inteiro** da ZD220 (múltiplo de 0,125 mm), de
  0,25 a 0,5 mm, com 10 módulos de silêncio; código que só caberia abaixo de
  0,25 mm é **recusado**, não impresso ilegível. Texto que não cabe encolhe e,
  no limite, termina em "…"; caractere que a fonte não tem (seta, emoji) sai.
- A rota é `@logado`: é leitura, a mesma do `GET /api/skus` de onde a página
  antiga tirava tudo. Não mexe em saldo.
- `teste_etiqueta_sku.js` (54) trava o tamanho da página, o conteúdo, as bordas e
  **lê as barras de volta do PDF**. Conferido também com um leitor de código
  independente (zxing) na imagem renderizada a 203 dpi.

> ✅ **NO AR E CONFERIDA NA FÁBRICA EM 20/10/2026** (PR #198): o dono fez o
> deploy, imprimiu na ZD220 e conferiu que a etiqueta encaixa no rolo de 100 × 35
> e bipa.

---

## 7-B. Compras — o módulo novo

> Especificação completa: `docs/specs/COMPRAS.md` — o topo dela lista o que mudou na construção.
> Fases 1 a 6 implementadas (1–5 em 23/08/2026, 6 em 24/08). Fase 7 (relatórios)
> pendente — espera haver história para mostrar.
> Histórico de custo (`custo_dominio.js`) e contagem de material entraram
> **antes** da Fase 6, e de propósito: os dois são relógios de história. Enquanto
> não existem, o período não fica atrasado — fica perdido, porque história não se
> reconstrói depois. A perda de corte só aparece comparando o que a ficha diz que
> foi consumido com o que sobrou na prateleira, e isso precisa de meses.

Responde três perguntas que o sistema não respondia: **o que comprar**,
**de quem comprar** e **quanto o produto custa**.

### A peça que quase todo sistema de compras erra

```
UNIDADE DE CONSUMO   como a ficha gasta        metro · unidade
UNIDADE DE COMPRA    como o fornecedor vende   barra 6 m · caixa 500 un
FATOR                quantas de consumo cabem numa de compra
```

**A embalagem mora na OFERTA, não no componente.** O mesmo tubo é barra de 6 m
num fornecedor e de 3 m no outro — se morasse no item, os dois não caberiam no
cadastro. E ninguém compra fração de embalagem: precisa de 7 m, leva 12.

Por isso a comparação mostra **sempre três números** — preço por unidade,
desembolso e sobra. Ordenar por um só, escondendo os outros, é como o comprador
é enganado.

### A ficha é fórmula, não lista

Componentes se lançam **uma vez, no modelo** — nunca SKU a SKU. Com 200 SKUs e 3
modelos são 18 linhas em vez de 1.200, e o SKU novo de amanhã custa zero.

`formula.js` é a **única porta** por onde uma expressão do banco é executada, e
**não usa `eval()`**. Uma string do banco rodando como JavaScript daria a quem
edita fórmula acesso ao `.session_secret` e aos PINs. Fórmula não salva sem
passar no teste de três medidas.

> ⚠️ **Tecido resolve por família + cor + largura de bobina**, e a quantidade
> pode depender da bobina (corte invertido). A escolha é por **custo total da
> peça**, não por menor preço por metro linear — com corte invertido a bobina
> mais cara por metro sai mais barata por peça.

### Donos únicos — não replicar

| O quê | Dono | Por quê |
|---|---|---|
| `componente.estoque` e `movimento_componente` | `componente_dominio.js` | `skus.estoque` tem nove donos e por isso não se reconstrói história |
| Custo médio | `componente_dominio.js` | Só se move no recebimento |
| Ficha e custo de um SKU | `ficha_dominio.js` | O histórico de custo precisa da MESMA conta da tela |
| Demanda por SKU (`precisa`) | `demanda_dominio.js` | O número que a fábrica produz é o que manda na compra |
| Explosão da ficha → material | `necessidade_dominio.js` | Gatilho 2 da lista de compras |
| Necessidade → desembolso | `compras_calc.js` | Custo nunca se calcula em dois lugares |
| Avaliação de fórmula | `formula.js` | Segunda porta = buraco de segurança |

> **Por que a demanda saiu do `plan_route.js`:** o `precisa` de cada SKU já
> decidia o que a fábrica produz (tela AZUL do operador). Quando ele passou a
> decidir também **o que comprar**, uma segunda cópia significaria comprar
> material para uma fábrica diferente da que existe.

### ⚠️ ARMADILHA #18 — a ficha tem DOIS números por linha, e eles nunca fecham

Desde 04/09/2026 a linha da ficha responde duas perguntas diferentes, em
colunas diferentes de `ficha_formula`:

| Coluna | Responde | Quem lê |
|---|---|---|
| `expressao` | quanto a peça **consome** | custo, compra, necessidade de material |
| `corte_largura` / `corte_altura` | a quanto a bancada **corta** | a ficha de produção |

```
tubo de uma persiana de 1,60   CONSOME 1,60 m da barra de 6 m
                               é CORTADO a 1,57 (o resto entra nas ponteiras)
```

Os 3 cm vão pro lixo. **Precificar pela medida de corte faz a fábrica parar de
pagar por eles; cortar pela medida de consumo faz a peça não entrar.** São duas
verdades, e quem um dia "unificar" está cortando ou o custo ou a peça. No
tecido a medida de corte é um **retângulo** (largura × altura + folga), no tubo
é um número só; onde não há o que cortar as duas ficam vazias, e isso é
resposta, não pendência.

O `ficha_dominio.js` soma **só** a `expressao`. Há caso travando isso: dobrar a
medida de corte não pode mexer em um centavo (`teste_ficha.js`). E falta de
preço **não apaga** a medida de corte — a bancada corta o tubo do mesmo jeito
sem fornecedor cadastrado, e ficha que some manda cortar de memória.

> Até aqui esse segundo número morava na cabeça de quem corta, que é a mesma
> doença do `SOBMEDIDA` (§7): o vínculo existe na memória e não no sistema.

### ⚠️ ARMADILHA #19 — o `/200` do tecido é um DOIS escrito dentro da fórmula

A linha de tecido do modelo Rolô é `(altura + 20) / 200`. O `/200` afirma que
cabem **duas peças por faixa** em qualquer bobina, de qualquer largura.

> ⚠️ **A CONTA SÓ FECHA COM A MEDIDA DE CORTE E A ORIENTAÇÃO NA MÃO, e nenhuma
> das duas estava no sistema.** A primeira versão desta seção acusou a peça de
> 1,80 de custar **metade** do que a ficha dizia. Estava errado: aquela conta
> supunha a peça **de pé**, e a fábrica corta essa — e só essa — **invertida**.
> O corte real dela é `1,77 × 1,60` (largura − 3, altura + **10**), e invertida
> cabem **duas por faixa** na bobina de 3,20, porque `1,60 + 1,60 = 3,20`
> exato. O consumo verdadeiro é **0,885 m**, contra os 0,850 que o `/200` cobra
> — 4% a menos, não metade.
>
> A lição não é sobre o número: é que **medida de corte e orientação são dados
> de produção, e enquanto moram na cabeça de quem corta qualquer conta feita
> por fora inventa uma fábrica que não existe** — inclusive a minha.

O corte real é `largura − 3` de largura por `altura + folga` de altura, e a
folga muda com a orientação: ~~**+20 de pé, +10 invertida**~~ — **desde
10/11/2026 é +15, e +10 na 1,80** (bloco logo abaixo; a fórmula "honesta" mais
adiante usa a folga de antes). Os 10 cm não são economia de tecido — são o que
faz `1,60 + 1,60` fechar em 3,20.

> ⚠️ **DESDE 10/11/2026 A MEDIDA DE CORTE DO TECIDO É ALTURA + 15, E + 10 NA
> 1,80** (decisão do dono, linha em `docs/DECISOES.md`, spec
> `PLANEJAMENTO-CORTE-E-SEPARACAO`; ele primeiro disse "+15 em todas" e, avisado
> de que duas peças de 165 não cabem na bobina de 3,20, manteve o +10 da 1,80).
> A folga mora na **ficha** (a `corte_altura` da linha do tecido, tela 404), e
> não no código — numa expressão só: `altura + 15 - 5 * piso(largura / 180)`
> (travada no `teste_corte_separacao.js`). A `expressao` do consumo (`/200`) não
> mudou.

Contra o corte de pé, que é o que a fábrica faz em seis das sete larguras:

| Largura | SKUs | melhor de pé | o `/200` cobra |
|---|---|---|---|
| 1,00 | 3 | 3 por faixa na 3,20 → 0,567 m | 0,850 → **50% a mais** |
| 1,20 a 1,60 | 16 | 2 por faixa → 0,850 m | 0,850 ✔ |
| 1,80 | 3 | **invertida**, 2 por faixa na 3,20 → 0,885 m | 0,850 → 4% a menos |

**Pior que o número: ele curto-circuita a máquina que já existe.** O
`ficha_dominio.js` avalia a fórmula **uma vez por bobina candidata** e fica com
a de menor custo por peça — desenhado exatamente para o corte invertido. Com um
`2` fixo as duas bobinas dão o mesmo consumo, e a escolha desempata por **preço
por metro linear**, que é o critério errado quando as bobinas têm larguras
diferentes: o que se compra é m², e um metro de 3,20 traz 14% mais tecido que
um metro de 2,80.

> ⚠️ **E A FÓRMULA POR ÁREA NÃO É O CONSERTO.** `(altura+20) * largura /
> largura_bobina / 100` parece honesta e reparte a faixa proporcionalmente, mas
> abrindo a conta do custo o que sobra variando entre as bobinas é só o **preço
> por m²** — então ela escolhe sempre a mesma bobina, para todo SKU, e a
> comparação lado a lado vira enfeite. Pior: ela supõe que o resto da largura
> **sempre** é aproveitado por alguém, o que só vale onde o par fecha exato.

A fórmula que descreve as duas orientações, e deixa a bobina decidir de verdade:

```
min( (altura + 20) / piso(largura_bobina / (largura - 3)),     ← de pé
     (largura - 3) / piso(largura_bobina / (altura + 10)) )    ← invertida
   / 100
```

> ⚠️ **Ela diz o que É POSSÍVEL, não o que a fábrica FAZ** — e por isso ainda
> não está no sistema. Pelo `min`, a 1,20 sairia invertida a 0,585 m; a fábrica
> corta de pé a 0,850. A ficha subfaturaria 31%. **Orientação é decisão de quem
> produz, não resultado de fórmula**, e o mesmo vale para a folga. Enquanto a
> decisão não for um dado lançado, a fórmula honesta é a de pé.

**Pareamento: as sete larguras fecham exato na 2,80; na 3,20, cinco das sete.**
`1,80+1,00`, `1,60+1,20`, `1,50+1,30` e `1,40+1,40` fecham na 2,80;
`1,80+1,40`, `1,60+1,60` e `1,20+1,00+1,00` fecham na 3,20. A 1,30 e a 1,50
**nunca** fecham na 3,20 — o lugar delas é a 2,80, uma com a outra. Por isso as
duas bobinas são necessárias **pelo par, não pelo preço**.

> **Sinal na tela:** linha de tecido cuja fórmula não menciona
> `largura_bobina` aparece com tarja âmbar "não olha a bobina", e o teste ao
> vivo mostra o resultado em **cada** bobina lado a lado. Duas colunas com o
> mesmo número são a assinatura do problema.

> ⚠️ **As medidas de teste vêm do CATÁLOGO, não de uma lista fixa.** O
> `formula.js` trazia 1,00×1,00 / 1,80×1,50 / **3,00×2,50** escritas no código,
> e a última não existe: a persiana mais larga tem 1,80 e a bobina mais estreita
> tem 2,80 — 3,00 não cabe em bobina nenhuma, e não há emenda. A fórmula honesta
> do `piso` dava **divisão por zero** ali e era recusada na tela; para conseguir
> salvar, alguém escrevia o `2` fixo. É a armadilha #6 outra vez — trava que
> dispara no caso normal vira desvio. Hoje `ficha_route.js` monta as medidas a
> partir dos SKUs do modelo (a mais estreita, a mais comum, a mais larga) e o
> `formula.js` **ignora** a medida que não cabe na bobina, dizendo qual e por quê.
> Ignorar todas não aprova: um ok sem evidência mente pior que a recusa.

**Rode `node teste_ficha.js` após qualquer mudança no `formula.js`, no
`ficha_dominio.js` ou no `ficha_route.js`** — os 40 casos travam a separação
entre consumo e corte, a conta das duas bobinas SKU a SKU, as medidas de teste
e a porta única do avaliador.

### ⚠️ ARMADILHA #33 — NÃO HAVIA ONDE CADASTRAR MATERIAL, e a rota que existia apagava o tecido

**24/09/2026.** A fase 4-C (§19) mandou o tubo do sob medida para a lista de
compras, e o passo seguinte era óbvio: cadastrar `Tubo 38`, `Tubo 41` e
`Tubo 56`, que a escada usa e o PCP não tinha. **Eu mandei o dono a uma tela
que não existe** — "Admin → Compras → Ponto de pedido". Aquele card só editava
mínimo e ideal de componente **já cadastrado**; em oito meses de Compras
**nunca houve, em tela nenhuma, um lugar de criar material**. Os que existem
nasceram por `INSERT` à mão.

> ⚠️ **É A DÍVIDA 18 (§14) COM A CARA MAIS CARA: a rota estava lá, e a porta
> não.** `POST /api/componentes` cria desde a fase 0 — responde 200 no `curl`,
> tem permissão declarada, entra na cobertura do §10. O que faltava era alguém
> conseguir chegar nela, que é o mesmo buraco do extrato do livro (§2) e do
> chip "Negativo". A diferença é que aqui **ninguém foi procurar por um ano**:
> não dá erro, não some da tela, simplesmente não existe — e o que se faz no
> lugar é `INSERT` no banco, que é o desvio da armadilha #6 pela porta do
> cadastro.

**E abrir a tela em cima da rota teria estragado o tecido.** O `POST` lia
`estoque=0`, `alvo`, `familia`, `cor` e `largura_bobina_cm` **do corpo, sempre**
— campo ausente valia como vazio, que é a dívida 15 (§6, armadilha #25) viva
numa segunda rota:

```
POST /api/componentes {id:3, estoque_minimo:45}     ← editar o mínimo do tecido
                       familia, cor e largura_bobina_cm NÃO vieram
ANTES:  familia := NULL, cor := NULL, largura_bobina_cm := NULL
        o componente de tecido deixa de ser tecido, e a ficha para de resolver
        por família + cor + largura de bobina (§7-B) — sem erro e sem aviso
```

O card antigo **reenviava os nove campos a cada tecla**, e era só isso que
segurava o estrago — por acaso, como a tela do admin segurava o `POST /api/skus`
da #25. A tela nova manda **só o campo editado**, que é o certo, e teria sido a
primeira a cair nele. **O conserto foi achado escrevendo o teste antes do
código**, que é o que a §0 pede no risco 🔴, e é a única razão de isto estar
escrito como armadilha e não como incidente.

As três regras da #25 valem aqui inteiras, e agora com teste:

- **Campo ausente não é campo vazio** — preserva. **Vazio de propósito apaga**,
  que é decisão de quem editou. São coisas diferentes e a rota separa as duas.
- **Número impossível é recusado (400) dizendo QUAL campo, nunca clampado.**
  `Math.max(0, parseFloat(x)||0)` transformava `"abc"` e `-5` em zero em
  silêncio — o clamp que a #25 proíbe, porque apagar saldo caladinho é o mesmo
  defeito por outra porta. O rótulo da recusa é o da **tela** ("o estoque
  mínimo"), não o da coluna: `estoque_minimo` não diz nada a quem cadastra.
- **`nome` é obrigatório só para NASCER.** Exigi-lo na edição era a confusão
  entre ausente e vazio pela outra ponta: um POST parcial morria com "nome
  obrigatório" em vez de gravar o campo citado.

> ⚠️ **A RECUSA APARECE NA PRÓPRIA LINHA, E O DIGITADO FICA.** A primeira
> versão da tela escrevia o motivo no rodapé do card, ao lado do botão
> Adicionar, e repintava o valor velho por cima. Com quinze materiais na lista,
> quem edita a primeira linha vê o número **voltar sozinho** e a explicação
> fora da tela — ou colada num formulário de criar que ele nem abriu. É a regra
> da ficha (*"recusar uma fórmula não pode repintar a antiga"*, logo abaixo)
> pela porta do cadastro: o campo fica vermelho, com o motivo embaixo dele e o
> que a pessoa digitou ainda lá, visivelmente **não salvo** e corrigível.
> **Só apareceu abrindo a tela.**

> ⚠️ **"DESATIVAR" GANHOU O CAMINHO DE VOLTA, e é o contrário do cadastro de
> SKU.** Lá a linha inativa mostra só a palavra "inativo" e o caminho de volta
> é **Adicionar com o mesmo código** — que ninguém adivinha (§7). Aqui o mesmo
> botão troca de nome para **Reativar**, e a lista devolve os inativos
> justamente para ele existir. Desativar não apaga: há oferta, ficha e pedido
> apontando para a linha.

> ⚠️ **O ESTOQUE NÃO SE EDITA AQUI, e está escrito na tela.** Ele entra pelo
> Recebimento e se corrige pela Contagem, que grava em `movimento_componente`
> com quem e por quê (§7-B, donos únicos). Um campo de saldo neste card seria
> o oitavo dono da coluna que o §2 passou uma fase inteira reduzindo a um.

> ⚠️ **A LINHA DE CRIAR FICA EMBAIXO DA LISTA.** Quem chega aqui quase sempre
> vem ajustar mínimo; um formulário em cima empurraria a lista para fora da
> tela todo dia por causa do uso raro.

> **Rode `node teste_componentes.js` ao mexer no `POST /api/componentes` ou no
> card Materiais** — os 38 casos travam os três pontos acima, e o que importa
> mais é este: editar o mínimo de um componente de **tecido** e exigir que
> família, cor e largura de bobina continuem lá. Foi conferido reintroduzindo
> cada defeito, um a um — o wipe reprova 4 casos, o clamp reprova 9, ignorar o
> `ativo` reprova 1.
>
> ⚠️ E o Express de mentira do teste **transforma rota que estoura em 500** em
> vez de deixar a rodada morrer: com o wipe reintroduzido, um POST parcial bate
> no `NOT NULL` do `nome` e a suíte inteira parava no caso 9 — o defeito
> aparecia como *"travou"*, não como vermelho, e os 29 casos de baixo nunca
> rodavam.

### Regras que parecem bug e não são

- **Custo indefinido nunca vira zero.** Falta preço numa linha → o total é
  `null`, não a soma parcial. Zero é um custo válido e mentiroso.
- ⚠️ **O HISTÓRICO DE CUSTO (`custo_sku_historico`) GUARDA O INDEFINIDO VAZIO**
  (CONSERTO de 11/11/2026). A tabela nasceu com `custo_material` e `custo_total`
  NOT NULL, e o `custo_dominio.registrar` grava a passagem para indefinido com o
  custo vazio, de propósito. Desde 07/11 (a Fita crepe perdeu a oferta) todo
  salvar da 404 estourava ali **depois** de gravar a linha: a tela dizia "não
  salvou" sobre o que salvou, e o histórico parou de andar. O boot refaz a tabela
  uma vez, a partir do SQL dela mesma, sem os dois NOT NULL (mesmas colunas, mesma
  ordem, todas as linhas, o mesmo contador de id — `historicoAceitaIndefinido`,
  `compras_schema.js`). E o histórico que falhar por outro motivo **não desfaz o
  salvar**: vai para o log e para a auditoria (`historico_custo_falhou`,
  `ficha_route.js`). ⚠️ **A migração que falhar não derruba o servidor**: ela
  roda no `require('./db')`; a transação desfaz, o log diz que NÃO migrou, e o
  boot segue. `node teste_custo_historico.js` (15). ✅ **No ar desde 11/11/2026**
  (PR #335): o dono fez o backup e o deploy, e a 404 voltou a salvar sem o "não
  salvou" — *"agora sim deu certo"*. ⚠️ **O que se perdeu de 07/11 até o deploy
  não volta**: o SKU que ficou indefinido só ganha a linha no próximo salvar ou
  troca de preço, com a data desse dia. E o lançamento de nota de compra
  (`receb_route.js`) ainda engole o erro do histórico num `catch` vazio — fora
  deste conserto.
- **Não há coluna `tipo` na `ficha_formula`, e é de propósito.** A tela oferece
  tipos de linha (quantidade fixa, pela largura, pela altura, pelo tecido) que
  **geram** a expressão; o que se grava continua sendo a expressão, e a tela
  reconhece a forma de volta lendo o texto. Uma coluna `tipo` seria uma segunda
  fonte de verdade sobre a mesma linha, e as duas divergiriam no dia em que
  alguém editasse a expressão à mão — que é justamente o que a tela permite.
- **Recusar uma fórmula não pode repintar a antiga.** A tela fazia
  `alert(...)` seguido de redesenho: o texto digitado sumia e voltava a fórmula
  velha, e quem editava via a recusa e uma fórmula que não era a sua. Hoje o
  erro fica na própria linha, com o que foi digitado ainda no campo.
- **A 404 abre SEM medida, mostrando as fórmulas** (AJUSTE de 11/11/2026, o
  dono: *"parece que eu estou editando uma medida específica"*). A ficha é do
  **modelo** e vale para todos os SKUs dele; o campo "Conferir numa medida" só
  mostra os números e o R$ de um SKU, e não muda nada do que se grava. Sem
  medida, o teste da linha mostra a fórmula nas medidas do catálogo (o tecido,
  em cada bobina), e o âmbar das pendências junta o que o `/api/ficha/:sku` de
  **cada** SKU do modelo diz — uma chamada por SKU, sem conta própria na tela.
  O "Gravar na ficha da montagem" continua sendo por SKU: sem medida, ele avisa.
  ✅ **No ar desde 11/11/2026** (PR #333): o dono fez o deploy e lançou a ficha
  do ROLO BK ML pela tela.
- **A tabela da ficha é só leitura, e editar abre UM material de cada vez.**
  A primeira versão punha dez campos em duas linhas de tabela por material:
  dava para editar e não dava para ler — não se enxergava onde um material
  acabava e o outro começava. Não é preferência estética: quem não consegue
  ler a ficha não confere a ficha, e ficha que ninguém confere é a armadilha
  #6 de novo, a régua que a equipe contorna. Cada coluna carrega só o que
  explica ela — a bobina escolhida fica sob a **quantidade**, que é o que ela
  explica, e não empilhada sob o nome do material.
- **Componente de família não entra na lista de "acrescentar material".**
  Apontar `Blackout bege 3,20` direto **congela a bobina na ficha**: o
  `ficha_dominio` deixa de avaliar as candidatas e a escolha por menor custo
  por peça — a máquina inteira do corte invertido — não roda. Tecido se aponta
  pela **família**, sempre.
- **Quem recebe não vê preço.** A rota do Recebimento monta o JSON **sem** os
  campos de preço — não adianta esconder na tela e mandar pelo fio.
- **Recebimento parcial mantém o pedido aberto**, e o saldo continua contando
  como *a caminho*. Só fecha com um dos dois motivos.
- **Material devolvido não entra no estoque** e segue como *a caminho* — o
  fornecedor ainda deve.
- **Bipar código de material não conta 1.** A unidade de consumo do tubo é o
  metro; `+1` ali seria 1 metro, não 1 barra. A tela avisa e manda para o campo
  de material, onde a quantidade é digitada.
- **Zero é lançamento válido na contagem de material.** É a única forma de um
  material que acabou entrar na contagem em vez de ficar de fora dela — e ficar
  de fora é o que mantém o saldo errado no sistema.
- **Saldo de material é arredondado em 3 casas** dentro do
  `componente_dominio.js`. `3,5 + 0,2 = 3,7000000000000006` não é precisão, é
  ruído, e ele compõe: cada contagem grava o lixo da anterior. Custo médio é
  outra escala (R$ 0,0825 por parafuso é preço de verdade) e corta em 6 casas.
- **O pedido congela embalagem, fator e preço.** Mudar o preço do cadastro não
  mexe em pedido já feito.
- **Escolher fora do melhor preço exige motivo**, e vai para a auditoria.
- **A necessidade é o MAIOR dos dois gatilhos, nunca a soma**, e sempre desconta
  o que está a caminho. O mínimo existe para cobrir a venda que ainda não
  apareceu; quando ela aparece, **substitui** o mínimo em vez de somar a ele.
- **A perda de corte pertence ao gatilho 2, não ao 1.** Perda é fenômeno de
  consumo. Aplicá-la ao ponto de pedido compra *acima* do ideal — contradiz o
  nome do campo. (Estava errado até a fase 6; como `perda_pct` nasce zero em
  todos, a correção não mudou nenhum número.)
- **Venda sem ficha calculável é um buraco na lista de compras, não um zero.**
  Ela sai em `pendencias`, com o motivo, porque o total sem ela está incompleto
  e o comprador precisa saber disso. Mesma regra 4 do custo.
- **Acessório não tem medida e isso não é pendência.** `modelo.exige_medida = 0`
  dispensa largura/altura; a fórmula que precisar delas reclama sozinha, uma
  linha por vez. Antes da fase 6 o bloqueio era do SKU inteiro, e por isso todo
  acessório ficava sem ficha e sem custo para sempre.
- **Enquanto a mão de obra for zero, o número se chama "custo de material"** —
  nunca "custo do produto".

### Dívidas abertas nesta entrega

| Dívida | Detalhe |
|---|---|
| `componente` é **provisória** | O dono é `PRODUCAO-MONTAGEM.md` §6, não implementado. O que faltar entra por `ALTER`, nunca recriando |
| Não segue a forma do `ARQUITETURA-ALVO.md` | O `COMPRAS.md` §11 manda `dominio/ dados/ rotas/`. Foi construído no padrão atual do projeto — o documento não estava no repositório (hoje está em `docs/specs/ARQUITETURA-ALVO.md`) |
| Fórmula do tecido | ~~As oito medidas da planilha fecham em 6 de 8~~ — a fórmula passou a usar `largura_bobina` em 04/09/2026 (armadilha #19). O que sobra: **quando** o corte é encaixado e quando é sozinho ainda é decisão de quem produz, e a ficha guarda uma das duas |
| Medida de corte sem valor lançado | A `ficha_formula` já tem `corte_largura`/`corte_altura` (armadilha #18), mas as folgas reais — tubo, base redonda, tecido — ainda não foram preenchidas. Enquanto forem vazias a coluna "corta a" mostra traço, que é resposta e não erro. **Desde 10/11/2026 o dono deu as medidas** (tecido largura − 3 × altura + 15, e + 10 na 1,80; tubo e base largura − 3; corrente altura − 10) **e elas são lançadas pela 404**, junto com a caixinha "vai para o planejamento da produção" — enquanto não forem, a aba Corte e separação da 401 lista os SKUs em "ficou fora". **Lançadas no ROLO BK ML em 11/11/2026**, e conferidas pelo dono; faltam os outros modelos |
| Mínimos são placeholder | Foram semeados com um valor padrão ("depois eu edito"). Enquanto forem, o gatilho 1 vence quase sempre e a demanda quase não aparece na lista — não é bug da fase 6, é dado a revisar |
| Modelo ACESSORIO sem ficha | Os dois kits têm venda e nenhuma linha de ficha. Ou lançam ficha, ou viram `tem_ficha=0` (revenda) com custo direto |


## 7-C. Compras e Recebimento — a spec nova (desde 07/11/2026)

> Spec `docs/specs/COMPRAS-E-RECEBIMENTO.md` (fases 1 a 11). **As regras estão em
> [`docs/regras/compras.md`](docs/regras/compras.md)** (cartões R-CMP), e o porquê
> em [`docs/historia/compras.md`](docs/historia/compras.md). A §2 da spec substitui
> parte das decisões do `COMPRAS.md` (§7-B acima); o resto do §7-B continua.

| Dono único | O quê |
|---|---|
| `material_dominio.js` | as regras das colunas novas do material e o almoxarifado (fase 1) |
| `compra_dominio.js` | o caminho do pedido depois do rascunho, a alçada, as parcelas e a compra rápida (fase 2) |
| `nota_dominio.js` | a nota de compra, o rateio, o regime e a tabela de crédito, o custo pago e líquido (fase 4) |
| `almox_dominio.js` | o endereço (haste → andar → nível), o volume etiquetado, guardar, mover e abrir (fase 5) |
| `contagem_material_dominio.js` | a contagem de material por almoxarifado (504), a tolerância, a aprovação, o consumo pela contagem e a média de compra (fase 6) |
| `programada_dominio.js` | a compra programada: lista do mês e aviso pela data, o maior e nunca a soma (fase 7) |
| `almox_dominio.js` (fase 10) | também a árvore para o espelho do sob medida, o endereço criado pela bancada de lá e o saldo numa lista só |
| `nota_xml.js` | o leitor do XML da NF-e e o casamento sem adivinhar (fase 8; e a porta da nota baixada da Receita, fase 11) |
| `certificado_dominio.js` | o certificado A1: receber, conferir CNPJ e validade, a senha cifrada, a chave só em memória (fase 11) |
| `dfe_dominio.js` | a busca na distribuição de DF-e da Receita, o último NSU, o limite de consultas, a ciência automática e a nota baixada entrando pela fase 8 (fase 11) |
| `recebimento_dominio.js` | a fila sem preço, a contagem cega, a pesagem, as réguas e as faixas, o retido, o custo por recebido, o fator real e o prazo medido (fase 3) |

> ⚠️ **MATERIAL NOVO NÃO NASCE SEM O MODO DE SALDO** (R-CMP-03, armadilha #30):
> o `POST /api/componentes` sem `modo_saldo` é 400. Os de antes receberam o modo
> num backfill de uma vez só (`config.cmp_material_backfill_1`) — rodá-lo de novo
> desfaria o que alguém mudou depois.
>
> ⚠️ ~~**`como_sai = 'ficha'` É RECUSADO DE PROPÓSITO** até a montagem existir~~
> — **desde 11/11/2026 a saída pela ficha existe** (R-CMP-09, §24): só material
> por quantidade, com uma contagem resolvida na 504, e a baixa é na embalagem.
>
> ⚠️ **A FICHA RECUSA NO SERVIDOR o material com `vai_ficha = 0`** — esconder da
> lista da 404 não basta (R-CMP-02).
>
> ⚠️ **O STATUS `enviado` NÃO EXISTE MAIS: É `comprado`** (R-CMP-15), migrado uma
> vez só (`config.cmp_status_comprado_1`). "Comprado" exige canal, nº do pedido no
> fornecedor e data; acima da alçada de quem criou, espera o aprovador. O `POST
> /api/pedidos/:id/enviar` só responde 400 dizendo o caminho novo.
>
> ⚠️ **PARCELAS E DADOS DE PAGAMENTO DO FORNECEDOR SÃO PODADOS NO JSON** (R-CMP-12,
> R-CMP-27): parcelas só a `custo.ver`, `nota.lancar` ou `pedido.pagar`; Pix, banco e
> conta só a `pedido.pagar`.
>
> ⚠️ **A 502 É CONTAGEM CEGA** (R-CMP-29): a fila não traz o pedido, o declarado
> nem o peso esperado do item por quantidade — e não é esquecimento. O retido
> (peso acima da tolerância, ou contagem ≠ declarado) **não entra no saldo** até
> alguém com `recebimento.liberar` decidir, com motivo (1201 Recebimento retido; até 11/11/2026, aba da 501).
>
> ⚠️ **O CRÉDITO DE IMPOSTO VEM DA TABELA `regra_credito`, NÃO DO CÓDIGO** (R-CMP-25),
> e cada nota grava o regime da data dela: mudar o regime não dá crédito para trás.
> O custo médio anda pelo LÍQUIDO ÷ o recebido, pelo `componente_dominio` (R-CMP-26).
>
> ⚠️ **O SALDO DO MATERIAL POR VOLUME É A SOMA DOS VOLUMES NÃO ENCERRADOS**
> (R-CMP-39): o volume nasce no recebimento e o "Abri" da 503 é a saída pelo livro
> (motivo `abertura`), na mesma transação. Nada move esse saldo por fora.
>
> ⚠️ **TELA NOVA FORA DO `/admin/` TEM QUE ENTRAR NA LISTA `TELAS` DO `auth.js`**
> (armadilha #3 por outra porta, 07/11/2026). O mapa (`telas.js`) e o `permDaRota`
> não bastam: sem a linha no `auth.js`, o pedido SEM sessão cai no `next()` e a
> tela é servida — a 503 `/almoxarifado` respondeu **200** sem login no teste de
> segurança da fase 5. As telas `/admin/...` entram sozinhas, a partir do mapa; as
> outras, não. Rode o teste da §10 com a tela nova na lista.

> ⚠️ **O TECIDO DO SOB MEDIDA NÃO ENTRA NO ESTOQUE DO PCP** (R-CMP-49, fase 9): o
> material com `sm_tecido_id` recebido por volume cria o ROLO lá, pela porta
> (`sobmedida_rolo.js`), e sem a porta o recebimento recusa. A entrada de rolo do
> sob medida está aposentada. O fornecedor é um só, o do PCP (o de lá é espelho).
>
> ⚠️ **O ENDEREÇO É DO PCP; O ROLO, A SOBRA E O CORTE CONTINUAM NO `tecido.db`**
> (R-CMP-50, fase 10). Depois da migração, armazem/haste/andar/nivel do sob medida
> são ESPELHO (só a porta `tecido/nucleo/enderecos_pcp.js` escreve), e o rolo e a
> sobra guardam o nível do PCP ao lado do `nivel_id` de sempre. **Não troque o
> `nivel_id` pelo id do PCP**: o corte grava rolo, sobra e plano numa transação só.
>
> ⚠️ **O CERTIFICADO DIGITAL SÓ ENTRA PELA TELA, E NUNCA SAI** (R-CMP-51, fase 11):
> 1302 Certificado digital (até 11/11/2026, aba da 501), só o Admin Geral. O `.pfx` mora em `caminhos.CERTIFICADO`
> (0600, no `.gitignore`), a senha fica **cifrada** com a chave do arquivo `.chave` da
> mesma pasta, e não há rota que entregue o arquivo. **Nunca commite certificado,
> senha ou essa chave.** Perdida a pasta (servidor novo), o certificado é enviado de
> novo pela tela — ela não entra no `backup.js`, de propósito.
>
> ⚠️ **SÓ A CIÊNCIA DA OPERAÇÃO É AUTOMÁTICA** (R-CMP-54); as manifestações
> conclusivas não existem no sistema. A assinatura sai pelo `openssl` do servidor: sem
> ele, a ciência fica pendente dizendo por quê. Depois de um `137`/`656` a Receita só é
> consultada de novo depois de uma hora (R-CMP-53), e a nota baixada só se lança sozinha
> com UM pedido do emitente e todo item casando (R-CMP-55).

> ⚠️ **A REVISÃO DO PR #305 MUDOU QUATRO COISAS, POR DECISÃO DO DONO** (07/11/2026,
> quatro linhas em `docs/DECISOES.md`):
>
> - **Chave nova da Compras nasce só para o Admin Geral, sem backfill** (R-ALC-06
>   vale sobre a spec §7). Depois do deploy, o dono marca quem recebe na tela de
>   Acessos — até lá só ele abre a 503, libera retido, lança nota e aprova pedido.
> - **Compra por kg em partes: a entrega abaixo do declarado ENTRA.** A que passa do
>   declarado retém na hora; a diferença abaixo é cobrada no "fechar pedido parcial"
>   (uma linha "fechamento" na 1201 Recebimento retido, que **não mexe no saldo**). A
>   régua do peso da nota é o kg que falta ÷ as unidades declaradas que faltam.
> - **O tecido com saldo de antes fica "por quantidade"** até alguém com
>   `contagem.aprovar` etiquetar os rolos na 504; com saldo, o modo do material não
>   muda pelo cadastro (400).
> - **A contagem de material antiga da 302 saiu**: lançar, ajustar, somar e aprovar
>   material pelas rotas `/api/contagem/*` é 410 apontando a 504.
>
> ⚠️ **O PEDIDO SE PODA PARA QUEM SÓ RECEBE** (R-CMP-28): sem chave de compra, nota ou
> custo, o `GET /api/pedidos` sai sem `valor*`, `preco*`, `custo*`, `qtd_*`, `frete*`,
> `desconto*`, `desembolso*` e `alcada*`, e o texto de WhatsApp é 403. **Desde
> 11/11/2026 (§23) quem tem `compras.ver` sem `compras.valores` também recebe o
> pedido sem o dinheiro** (as quantidades ficam), e o WhatsApp é 403 para ele. **Campo de
> dinheiro novo no pedido segue esse prefixo**, senão viaja.
>
> ⚠️ **O ROLO DO SOB MEDIDA NASCE NUMA CHAMADA SÓ, NO FIM DA TRANSAÇÃO DO PCP**
> (`criarRolos` aceita a lista): chamada a chamada, o segundo tecido recusado deixava o
> primeiro rolo lá com o PCP desfeito. **O retido guarda os volumes**
> (`recebimento_item.volumes_json`) e eles nascem quando quem libera aceita.
>
> ⚠️ **A NOTA BAIXADA DA RECEITA (`dfe_documento`) FICA FORA DO MODO TESTE**: a
> consulta avança o último NSU, e a nota apagada não se baixa de novo.

> ✅ **NO AR DESDE 07/11/2026** (PR #305, junto com o #309): o dono fez o backup,
> o deploy e o teste de segurança (telas 302, inclusive `/admin/compras`,
> `/almoxarifado`, `/contagem-material` e `/recebimento`; API 401; `/login` 200).
>
> ✅ **AS DUAS MIGRAÇÕES RODARAM E FORAM CONFERIDAS COM DADO REAL:**
> - **endereços (fase 10):** 16 rolos em "Tecidos novos" (2 hastes, 61 níveis) e
>   139 sobras em "Sobras de tecido" (3 hastes, 17 níveis) — **159 conferidos, 0
>   divergência**, e a segunda rodada diz "(já migrado)" e "Tudo bate";
> - **fornecedores (fase 9):** 7 do sob medida — o JP ligado ao JP do PCP (#1) e
>   seis criados no PCP (#6 a #11: Ação, CKS Brasil, J Serrano, Mova, Sosten,
>   Wiler K); a segunda rodada diz "já ligado" em todos.
>
> ⚠️ **"AÇÃO" (#6) ERA O "AC" (#2), E "ML" (#3) E "SHOPI" (#5) SÃO CANAL** (o dono,
> 07/11/2026, linha em `docs/DECISOES.md`). `node arrumar_fornecedores_cmp.js`
> simula e `--aplicar` grava, com backup dos dois bancos: o #6 é juntado ao #2
> (toda linha que o cita, nos dois bancos, passa ao #2; o #2 fica com o nome
> "Ação" e é completado com o que só o #6 tinha; o #6 é **desativado, não
> apagado**); os pedidos antigos do ML e da SHOPI sem canal ganham o canal (e a
> loja escrita), e os dois cadastros são desativados. Oferta repetida nos dois
> recusa tudo. `node teste_arrumar_fornecedores.js` (19).
>
> ✅ **APLICADO EM 07/11/2026**, e a segunda rodada diz "já feito" nos três: os 10
> rolos e o espelho do sob medida passaram ao #2 ("Ação"); ML e SHOPI desativados,
> e 9 ofertas deles deixaram de valer (fita crepe, parafuso, bucha, as etiquetas,
> fita durex, filme stretch, grampo) — esses itens se compram pela compra rápida,
> com o canal. A lista de compras não sugere mais fornecedor para eles, e é assim.
>
> Nada disto está provado com dado real ainda:
> - quem recebe as cinco chaves novas, marcado na tela de Acessos;
> - a primeira compra por kg recebida em partes, e o "fechar com falta" dela;
> - o primeiro tecido de antes etiquetado na 504;
> - o primeiro rolo do sob medida nascendo pela 502;
> - a primeira nota baixada da Receita — que só começa depois de o certificado
>   ser enviado pela 501.
>
> Prova que não foi feita se escreve como não feita.

**Rode `node teste_revisao_compras.js` e `node teste_migrar_simula.js` (a simulação
das duas migrações não toca os bancos de verdade), além de `node teste_material.js`,
`node teste_pedido_compra.js`, `node
teste_recebimento.js`, `node teste_nota_compra.js`, `node teste_almoxarifado.js`, `node teste_contagem_material.js`, `node teste_compra_programada.js`, `node teste_nota_xml.js`, `node teste_porta_sobmedida.js`, `node teste_porta_almox.js` (e `cd tecido && npm test`), `node teste_certificado.js`, `node teste_dfe.js` e `node teste_acesso_compras.js` ao mexer no cadastro de material, no almoxarifado, no
pedido, no fornecedor ou nas chaves de Compras.**

---

## 8. Horário de corte e despacho

Configuráveis **por dia da semana** (`config`, chaves `corte_seg`, `despacho_seg`, etc.),
porque o Mercado Livre altera o corte sem aviso — já houve quarta-feira com corte
ao meio-dia em vez de 10:30. **Editam-se na 206 Horários de coleta**, no bloco
**"Horário padrão da semana"** (AJUSTE de 11/11/2026, decisão do dono; de manhã
eles tinham ido para a 906 Parâmetros, ARRUMAR-O-LUGAR fase 3 — até ali a rota
existia sem tela), com `horarios.editar`. É o padrão: vale quando o dia não
tem horário lançado na própria 206. O horário impossível é recusado sem gravar
nada. **(AJUSTE D12 construído, falta subir.)**

> ⚠️ **A 206 ABRE TAMBÉM COM `horarios.editar` E PARA TODO NÍVEL ADMIN, E QUEM
> NÃO TEM `coleta.horario` NÃO VÊ AS SEMANAS** (as rotas delas continuam pedindo
> `coleta.horario`): a tela não as pede, esconde a instrução de lançar a semana e
> diz por quê. Todo nível Admin lia o padrão na 906, e por isso abre a 206 só para
> ler (decisão do dono, ③ REVISÃO: ninguém perde a leitura). Quem só tem
> `coleta.horario` vê o padrão sem mudar; muda só quem tem `horarios.editar`. A
> leitura que falha diz que falhou, e sem a resposta do `/api/telas/minhas` a tela
> tenta as semanas em vez de dizer que a pessoa não tem acesso.
> ⚠️ **O CORTE QUE A REVISÃO MOSTRA AINDA É O DO PADRÃO, E NÃO O DA COLETA
> LANÇADA** — ler o da 206 muda o que o operador vê e é REGRA, que espera spec.

| Padrão | Significado |
|---|---|
| Corte 10:30 | Vendas até esse horário são entregues no mesmo dia |
| Despacho 15:00 | Limite para levar os volumes à agência |

> ⚠️ **ARMADILHA #7 — nem todo volume de um lote sai no mesmo dia, e a etiqueta
> diz qual é qual.** Cada etiqueta traz `Despachar: qua 26/ago, antes das 15:00 h`.
> No PDF de 25/08 as **14 etiquetas tinham cinco datas diferentes** — só 6 para
> o dia seguinte, as outras 8 espalhadas por três semanas.
>
> Enquanto o `parse.js` ignorava essa linha, todo volume entrava como se fosse
> de hoje e a fila "Faltam imprimir" cobrava etiqueta de venda que só vencia
> semanas depois. Mesma doença dos volumes fantasmas por outra porta: fila que
> mostra o que não é pra agora é fila que a equipe aprende a ignorar.
>
> `fila_dia.js` é o **dono único** da pergunta "isto é trabalho de hoje?", e por
> um motivo prático: a tela faz essa pergunta duas vezes por caminhos
> diferentes — a lista de pendentes e o bipe do SKU (`/api/proximo/:sku`). Com
> réguas diferentes, a lista cobraria um volume que o leitor não acha.
>
> Entram na fila: o que vence hoje, **o que já venceu** (atraso tem que gritar,
> não sumir) e **o que não tem data lida** (volume invisível é pior que volume
> cedo demais). O que vence depois aparece no painel "Pra despachar depois", que
> existe para o planejamento enxergar sem poluir o dia. O filtro por `data` (dia
> da importação) saiu: volume que entrou ontem e vence hoje é trabalho de hoje.

> **Venda futura é trabalho adiantável, não arquivo morto.** O bipe do SKU
> (`/api/proximo/:sku`) **não** filtra por prazo — quem decide é a ordem
> (`ORDEM_URGENCIA`): sem data e vencido primeiro, depois hoje, e só então o
> futuro. Assim o operador nunca adianta uma venda de setembro enquanto existe
> uma atrasada do mesmo SKU esperando, e, esgotadas as do dia, o bipe segue
> trabalhando em vez de dizer que não há nada.
>
> O que impede adiantar o que não pode é a **trava de estoque que já existia**:
> sem peça na prateleira, nada é impresso. É exatamente a regra do dono — *"só
> se tiver estoque disponível"* — sem precisar de trava nova.
>
> Quando o volume escolhido é futuro, a resposta traz `adiantado:true` e a tela
> abre um aviso azul com a data por extenso. Ele é obrigatório: uma venda de
> setembro que passe por urgente faz o operador gastar peça que amanhã pode
> faltar para quem tem prazo curto.
>
> **O ano não vem na linha** e é inferido dos dois lados da virada: `05/jan`
> lido em dezembro é do ano seguinte, `20/dez` lido em janeiro é do ano anterior.
> A janela é assimétrica (−60 / +180 dias) porque atraso de despacho é curto e
> envio programado legítimo chega a semanas.

> ⚠️ **O MÊS VEM EM PORTUGUÊS OU EM INGLÊS (CONSERTO de 21/12/2026).** Desde
> 01/12/2026 a etiqueta escreve `Despachar: segunda 21/dec`. O `parse.js` só
> conhecia `dez`, e **a data de toda venda de dezembro entrou vazia por 20 dias**
> (1.796 vendas), calada: a coleta e a agência continuaram certas, e a venda sem
> data é "trabalho de hoje" de propósito. Só se viu investigando a diferença de 17
> no topo da 201. Hoje os dois idiomas valem (`fev/feb`, `abr/apr`, `mai/may`,
> `ago/aug`, `set/sep`, `out/oct`, `dez/dec`); mês que não existe em nenhum
> continua sem data. **As vendas que entraram sem a data se preenchem pelo `node
> backfill_despacho.js`** (simula; `--aplicar` grava com backup, só a data vazia):
> ele relê os PDFs de `lotes/` (7 dias), acha a etiqueta pela página gravada,
> conferindo que é a mesma venda (pack, venda ou envio), e recusa banco que não
> existe. A venda mais antiga que o PDF fica sem data, e a 201 a trata como sempre.
> ⚠️ **A `labelPage` gravada começa em ZERO** (`parse.js`, `p-1`), e o pdf.js conta
> de 1: o script lia a etiqueta ANTERIOR, e com duas vendas no mesmo pack gravava a
> data da outra (③ REVISÃO). Na busca pela chave vem a venda primeiro, e chave que
> acha mais de uma etiqueta não adivinha.
> ⚠️ **COM A DATA DE VOLTA, QUATRO TRAVAS QUE ESTAVAM QUIETAS VOLTAM A VALER**: a
> venda do dia seguinte só imprime com o dia entregue (R-SEQ-03), o "Vendas do dia
> seguinte" com venda de hoje é recusado no upload, a venda de prazo futuro sai da
> fila de hoje, e a de prazo vencido vai para ATRASADAS. Rode `node
> diagnosticar_trava.js` antes e depois do `--aplicar`. O script grava a data também
> nas caixas que já saíram (é a data verdadeira): o despacho no prazo e o adiantado
> desses dias, na 904, mudam.
> ✅ **No ar e aplicado desde 21/12/2026** (PR #411): o dono fez o deploy e rodou o
> `--aplicar`, que gravou a data de **872 vendas** (11 a 21/12) com backup; as **986**
> de PDF já apagado ficam sem data, de propósito, e a rodada seguinte deu "COM DATA
> LIDA: 0". O `diagnosticar_trava.js` antes e depois: a 201 sem trava nenhuma. ⚠️
> Ainda não provado com dado real: o próximo PDF com "dec" entrando já com a data. O
> PDF real com "21/dec" ainda não entrou no caderno de casos reais (está só no servidor).
> ⚠️ **Nada acusou isto na época; desde 21/12/2026 o aviso de etiqueta diferente
> acusa** (bloco logo abaixo). `node teste_parse.js` (caso 15-B) e `node
> teste_backfill_despacho.js`.

> ⚠️ **O UPLOAD AVISA QUANDO A ETIQUETA DO ML TRAZ UM CAMPO QUE NÃO SE LÊ
> (21/12/2026)** — spec `docs/specs/AVISO-ETIQUETA-DIFERENTE.md`, fase 1, linha em
> `docs/DECISOES.md`. O `parse.js` confere, etiqueta a etiqueta, seis campos:
> **data de despacho** (a linha "Despachar:" existe e a data não saiu), **modalidade**,
> **NF**, **comprador**, **cidade** e **Pack/Venda/Envio**. `etiqueta_campos.js` é o
> dono único de "que campo desta etiqueta não se leu"; `etiqueta_falha_dominio.js`,
> da pendência (tabela `etiqueta_falha`, uma linha aberta por campo). O que parece
> bug e não é:
> - **basta UMA etiqueta para avisar** (D4): a 103 mostra o aviso vermelho no
>   resultado do envio, com o texto que o ML escreveu, e a **204** abre o card
>   "Etiqueta do ML com campo que não se lê", que entra na central e na bolinha do
>   ☰ Menu de quem abre a 204;
> - **NADA TRAVA** (D6): as vendas entram como sempre, com o campo vazio, e a
>   trava que já existia (a modalidade desconhecida retém, §8-B) continua a mesma;
> - **a etiqueta "Etiqueta válida para envíos" sem cidade não conta** — ela não
>   tem endereço por formato, e avisar todo dia seria a #6;
> - **o exemplo guardado é só a linha do despacho ou uma frase fixa**: nome e
>   cidade de cliente nunca entram na pendência;
> - **o mesmo PDF subido de novo nunca soma nem reabre, em qualquer ordem** (a
>   troca de coleta sobe o mesmo PDF de novo, R-SEQ-01): o PDF se reconhece pelas
>   vendas, como na conta que não fecha, e cada PDF que já contou num campo fica
>   em `etiqueta_falha_pdf`; outro PDF soma na linha aberta;
> - ⚠️ **depois de "corrigido", a falha num PDF novo REABRE; depois de "avisei o
>   suporte", NÃO** (spec §2 item 2, ③ REVISÃO): soma na linha resolvida, calada —
>   o conserto já foi pedido, e reabrir a cada PDF até ele subir seria o número que
>   não zera. Quem marca "suporte" e o conserto não vem tem que olhar de novo;
> - ⚠️ **a etiqueta sem "NF:" cuja nota da página seguinte a R-CONF-07 recusou NÃO
>   é falha de NF** (③ REVISÃO): a nota está lá, a caixa já fica retida em
>   Bloqueados com o motivo certo, e o ML não mudou nada;
> - **o upload está na `VIGIA`** (`pendencias_vigia.js`): a caixinha "Abrir em
>   Pendências" aparece quando a linha abre. O aviso da 103 só diz "ficou uma
>   pendência" quando ficou: com o campo já tratado diz isso, e se gravar falhou
>   manda avisar quem é nível Admin (`etiqueta_falha_aberta`, null na falha);
> - **resolve quem é nível Admin** (D3, sem chave nova, `@admin` no `permDaRota`):
>   "avisei o suporte do sistema" ou "corrigido", com motivo obrigatório, e o card
>   não se redesenha com motivo digitado (§12);
> - **a pendência é da medida padrão**: conta também no quadro Pendências da TV
>   (vermelho depois de um dia) e na linha da 201, pela régua D14 de sempre;
> - **a etiqueta sem chave nem código de barras lido reconhece o PDF pelo
>   arquivo** (③ REVISÃO rodada 2): senão dois PDFs diferentes dariam a mesma
>   impressão e a falha que voltou ficaria calada; o preço é o mesmo PDF subido
>   de novo assim somar outra vez;
> - **sem WhatsApp nem e-mail** (D5); a "linha nova nunca vista" é a fase 2.
> **Rode `node teste_aviso_etiqueta.js` (50) ao mexer no `etiqueta_campos.js`, no
> `etiqueta_falha_dominio.js`, na leitura das etiquetas do `parse.js`, no upload ou
> no card da 204** — ele sobe os 7 PDFs do caderno de casos e exige **zero**
> falhas. ✅ **No ar desde 29/12/2026** (PR #413): o dono fez o deploy e disse
> *"deploy feito"*. ⚠️ Ainda não provado com dado real: os PDFs do
> servidor sem alarme falso, e o primeiro campo novo do ML acusado no mesmo dia.

A tela de revisão mostra o corte no aviso de status. A tela de Etiqueta de Venda
mostra contagem regressiva para o despacho, ficando **amarela** abaixo de 2 h e
**vermelha** abaixo de 1 h quando ainda há volumes pendentes.

### ⚠️ OS HORÁRIOS DE SAÍDA SÃO DA DATA, E O PDF DIZ A SAÍDA (05/11/2026)

> ⚠️ **Desde 12/12/2026 o corte de cada coleta é calculado** (início da janela
> menos o tempo de preparação da 206) **e a saída no upload é obrigatória** —
> bloco "A 201 TRABALHA UMA COLETA DE CADA VEZ" no §8-B. O que este bloco diz
> do corte "a conferir" e do upload sem escolha (D1) vale só como história.

Spec `docs/specs/HORARIOS-DE-COLETA.md` (fases 1 e 2), linha em
`docs/DECISOES.md`, cartões **R-HCO-01 a R-HCO-10** em
[`docs/regras/carregamento.md`](docs/regras/carregamento.md). O ML muda o horário
**durante a semana**, e 99% das vendas são de coleta — que não tinha hora.

- `coleta_horario.js` é o **dono único**: `saida_horario` (até 3 coletas por
  data, com janela e corte, e a agência), `saida_dia` ("hoje não tem coleta") e
  `saida_horario_evento` (o antes, o depois, quem e por onde).
- **Tela 206 Horários de coleta** (`/coleta-horarios`): a semana atual e a
  próxima, de segunda a sábado; o dia passado é só registro.
- **No upload** — que desde 05/11/2026 é **só na 103 Subir PDF de vendas** (antes "Lançar produção") (bloco
  abaixo) —, o quadro *"Para qual saída são estas
  vendas?"* grava o horário mudado (origem `upload`)
  e manda a saída (~~o quadro~~ — **desde 15/12/2026 a 103 é uma caixa por
  coleta**, `public/saida_upload.js`, §8-B); a venda nova de **hoje** e da **mesma modalidade** ganha
  `lote.horario_id`. Sem escolha, passa (D1) e fica "sem coleta marcada".
- **A faixa da próxima coleta** (`nav.js`, `GET /api/saidas/status`) conta até o
  **início** da janela e diz as caixas por imprimir e por conferir **daquela**
  coleta: nas telas 201, 202, 103 e 206 para todos, e em qualquer tela para nível
  Supervisor ou acima (`@supervisor` no `permDaRota`, D5).
- **A agência** usa o horário lançado do dia (`despacho_origem:'lancado'`) e,
  sem ele, o `despacho_<dia>` de sempre.

> ⚠️ **A MODALIDADE CONTINUA SENDO A DA ETIQUETA** (R-MOD-01 não mudou). Num PDF
> subido como "Coleta", a caixa com etiqueta de agência **não** ganha a coleta —
> a resposta conta e a tela avisa —, e a de outro dia também não: vai em outro
> caminhão.
>
> ⚠️ **CORTE AUSENTE NÃO É CORTE VAZIO.** O upload não manda o corte (o Envios de
> hoje não o mostra); se a janela mudou, o corte gravado fica **"a conferir"** em
> âmbar, até alguém lançar na 206. Vazio de propósito (na 206) apaga.
>
> ⚠️ **A COLETA CORRIGIDA MANTÉM O ID** — é o que mantém as caixas ligadas a ela.
> A coleta tirada fica com `removido_em`, e as caixas dela passam a "sem coleta
> marcada". Nada trava.
>
> ⚠️ **QUEM É OPERAÇÃO VÊ E ESCOLHE; SUPERVISOR E ADMIN CORRIGEM** (AJUSTE de
> 05/11/2026, decisão do dono, linha em `docs/DECISOES.md`). Ver os horários do
> dia (`GET /api/saidas/dia`) e mandar a saída no upload são de quem sobe o PDF
> (`pdf.subir`); no quadro os horários aparecem **travados** (`pode_editar`).
> Gravar horário, a semana e a história são de `coleta.horario` (a tela 206 abre
> também com `horarios.editar` e a todo nível Admin, pelo horário padrão, §8),
> que é de **nível Supervisor** — a trava do nível recusa dá-la a quem é
> Operação (*"exige nível Supervisor"*). Sem horário lançado, quem é Operação
> sobe o PDF sem saída (D1), e a tela avisa em âmbar.
>
> ⚠️ **`coleta.horario` NASCE SÓ PARA O ADMIN GERAL** (R-ALC-06): quem recebe é
> decisão do dono, na tela de Acessos, num setor de nível Supervisor ou Admin.
>
> ⚠️ **A SEMANA NASCE COPIADA, E O RASCUNHO NÃO VALE** (fase 3, 05/11/2026,
> R-HCO-12 e 13). No primeiro pedido de segunda a sábado, sem cron, o dia vazio
> recebe o horário do mesmo dia da semana anterior como **rascunho**; o feriado
> não se copia. A faixa, a agência e a saída do upload tratam o rascunho como
> "não lançado" — não é defeito. Quem corrige vê a tarefa da semana em toda tela
> até o **"Confirmar semana"** da 206.
>
> ⚠️ **O PRIMEIRO UPLOAD DO DIA PERGUNTA, E O "MUDOU" NÃO TRAVA** (R-HCO-14 e
> 15). "✓ Está certo" confere o dia (e tira o rascunho dele); a saída do upload
> só vale com o dia conferido. O "Mudou" de quem é Operação sobe o PDF **sem
> saída** e vira tarefa para quem corrige. Lançar o dia de hoje conta como a
> conferência. As horas de `conferido_em`/`mudou_em` são do relógio do banco.
>
> ⚠️ **"SEM COLETA" TEM MOTIVO** (R-HCO-16): feriado com o nome, ou outro.
>
> ✅ **AS TRÊS FASES ESTÃO NO AR DESDE 05/11/2026** (PRs #292 e #293): o dono
> fez o backup, o deploy e o teste de segurança e disse *"deu tudo certo no
> deploy"*. ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** o primeiro PDF subido com a
> saída e a faixa contando as caixas, a primeira segunda com a semana copiada e
> a tarefa, o primeiro "Está certo" na bancada e o primeiro "Mudou" virando
> aviso. Prova que não foi feita se escreve como não feita.

**Rode `node teste_horario_coleta.js` ao mexer no `coleta_horario.js`, na rota,
no upload (a saída), no `st_route.js` ou na faixa.**

### ⚠️ SUBIR O PDF É NUM LUGAR SÓ: A 103 (05/11/2026)

Decisão do dono (D1 (a) e D2, linha em `docs/DECISOES.md`). Até aqui o PDF subia
por três portas — a 201 Etiqueta de Venda, a 203 Subir PDF e a 103 —, e o quadro
da saída teria de ser conferido em três lugares.

- **A 103 Subir PDF de vendas (antes "Lançar produção") é o lugar único.** Ela abre com `producao.lancar`
  **ou** `pdf.subir` (e, desde 15/12/2026, `coleta.horario`, §8-B), e por isso passou a ser de **nível Operação**; herdou da
  203 a área de chegada `expedicao` e o lugar dela na ordem de chegada. Quem só
  tem `pdf.subir` vê o bloco de upload; a lista "Lançar para produção" continua
  escondida (data-perm `producao.lancar`), e o cruzamento (`@admin`) fica vazio.
- **A 203 SAIU do mapa**, e o número fica vago para sempre (R-TEL-02). O
  endereço `/expedicao` (favorito, ícone de tablet) só **redireciona** para a
  103 (`@logado` no `permDaRota`; quem julga é o portão da 103). Ele é
  registrado **um caminho por linha**: numa lista só, o boot o acusava como
  rota sem permissão (aviso falso, AJUSTE de 05/11/2026).
- **A caixa "Subir PDF" da 201 saiu.** A rota e o que o upload faz não mudaram.

> ⚠️ **A 103 SE CHAMA "SUBIR PDF DE VENDAS", E A LISTA DE LANÇAR À MÃO SAIU**
> (spec `PRODUCAO-SO-DO-PDF`, 05/11/2026, linha em `docs/DECISOES.md`; o dono:
> *"não usamos mais"*). A ordem do dia nasce de dois lugares: a **urgência do
> PDF**, que entra **sozinha no fim de cada upload**, para quem quer que suba
> (`urgencia.aplicar`, dono único; R-PRD-01), e a **reposição** da tela azul
> (planilha do Planejamento, que não mudou). O botão "Lançar N urgentes" saiu
> — até ali a urgência só chegava à Revisão quando um Admin clicava, e quem é
> Operação nem via o botão —, e o quadro do cruzamento ficou só leitura. O
> `POST /api/producao` **não existe mais**; o `GET` e o `POST
> /api/cruzamento/aplicar` (reaplicar à mão, `producao.lancar`) ficaram. As
> ordens manuais antigas ficam no banco. O endereço `/admin/producao` não mudou
> (é o que os favoritos guardam), nem a chave `producao.lancar` (#13).
>
> ⚠️ **A URGÊNCIA QUE FALHA NO UPLOAD NÃO DERRUBA O UPLOAD**: as vendas já estão
> gravadas; o erro vai para o log e a resposta diz `urgentes:null`.
>
> ✅ **NO AR DESDE 05/11/2026** (PRs #295 e #296): o dono fez o backup, o deploy
> e o teste de segurança e disse *"deu tudo certo no deploy"*. ⚠️ **AINDA NÃO
> PROVADO COM DADO REAL:** o primeiro PDF com venda sem estoque pondo a peça no
> vermelho da Revisão sem clique de ninguém. Se nesse dia ela não aparecer, é
> defeito, não silêncio normal. Prova que não foi feita se escreve como não feita.
>
> ⚠️ **O RETRATO DE ANTES NÃO FOI REGRAVADO.** O `perfis_acesso.js` tira o
> `/expedicao` da comparação pelo nome, e o `teste_mapa.js` confere, pessoa a
> pessoa, que **quem abria a 203 abre a 103**.

---

## 8-B. Coleta — o caminhão do Mercado Livre vem buscar (desde 10/09/2026)

> **As regras desta seção estão em [`docs/regras/carregamento.md`](docs/regras/carregamento.md)**
> (cartões R-MOD, R-COL, R-QUEM, R-PIL, R-SEG, R-PEC, R-REC, R-SAI, R-VIA,
> R-ADI e R-PAS), cada uma com o teste que a trava. O porquê longo — a
> armadilha **#21**, as quatro fases da spec `SAIDA-E-DUPLA-CONFERENCIA`, as
> duas da `CARREGAMENTO-SEGUNDA-PESSOA`, a recusa do motorista, o adiantado e os
> dois passivos — está em [`docs/historia/carregamento.md`](docs/historia/carregamento.md).

> ⚠️ **A TELA SE CHAMA "CONFERÊNCIA" DESDE 22/10/2026** (fase 1 da spec
> `CONFERENCIA-E-BAIXA`): rodapé, título (*Conferência da etiqueta de venda*),
> app do iPad, rótulo da área e da permissão, e os textos que nomeiam a tela.
> **A URL `/carregamento`, o arquivo `carregamento.html`, o `carreg_route.js` e a
> chave `carregamento.executar` NÃO mudaram**: a URL é o que os tablets salvaram
> na Tela de Início, e trocar a chave tiraria a permissão de quem a tem, em
> silêncio (#13). Também ficam o verbo da ação física (*"não carregar"*,
> *"faltam carregar no carro"*, o estágio `carregado`) e a frase da auditoria
> (*"bipado no carregamento"*): as linhas antigas já estão gravadas com ela, e
> mudar só as novas partiria o histórico em dois. Nesta seção e nos cartões,
> "Carregamento" ainda é a mesma tela.

| | **Agência** | **Coleta** |
|---|---|---|
| Quem leva | a gente, no carro, até a agência | o caminhão do ML, na fábrica |
| Onde a caixa espera | na área, e depois no carro | no **canto** reservado |
| Prazo | hora de despacho lançada do dia, ou a do `config` | a janela da coleta lançada do dia (desde 05/11/2026, §8) |
| `lote.modalidade` | `'agencia'` (ou `NULL`) | `'coleta'` |

> ⚠️ **A CONFERÊNCIA FICOU ENXUTA, COM UMA LISTA SÓ (03/11/2026)** — fase 1 da
> spec `CONFERENCIA-EXPEDICAO`. Saíram os quadros do topo (No carro, Faltam no
> carro, Coleta esperando, Peças adiantadas), o "Conferir carga do carro", a
> linha da central de pendências e o "Ver as que faltam" da pilha. Agência e
> coleta estão numa **lista única** com a marcação 🟣 Coleta / 🚗 Agência
> (`listaUnica`, R-COL-03). **Nenhuma rota mudou**: a tela só junta o que o
> `GET /api/carregamento` já manda, e a modalidade continua vindo do `carga.js`.
>
> ⚠️ **A AGÊNCIA FECHA COMO A COLETA, E COM QUEM LEVOU (fase 2, 03/11/2026).**
> Abrir a viagem **põe no carro toda caixa de agência conferida e de hoje**; o
> bipe passa a dizer o que **FICOU** (`POST /api/viagem/ficou`), como na saída
> do caminhão. O "Pôr mais uma no carro" (o bipe antigo) fica para a venda
> futura mandada adiantada — **ela não entra sozinha** (#9) — e para a troca de
> porta. Fechar exige foto, número e **quem levou** (pessoa ativa do cadastro,
> `saida.quem_levou_id`/`quem_levou`), além de quem fechou (o login). A conta
> congela ao abrir porque a viagem fecha horas depois, na volta (R-VIA-01/02).
>
> ⚠️ **O FIM DO DIA DÁ NOME À CAIXA QUE FICOU (fase 3).** "🚚 A coleta não
> passou hoje" grava quem, quando e quais caixas (`fim_dia.js`, tabela
> `fim_dia`, uma linha por dia) e **não mexe em nada** — nem estágio, nem
> estoque. No dia seguinte a caixa vem **em cima** da lista, com o selo **de
> ontem**. **Caixa sem marcação nunca é cancelada**: continua na lista, como
> "não saiu" (R-FIM-01).
>
> ⚠️ **A VENDA CANCELADA PASSA POR DUAS PESSOAS (fase 4).** O "✕ Venda
> cancelada" (ex-↩ Sobrou, mesma rota `POST /api/carregamento/sobra`) agora só
> **separa**: a caixa vira `cancelado` e sai das listas, **sem mexer no saldo**.
> Quem tem `cancelamento.confirmar` (nova, sensível, nível `supervisor`,
> backfill de uma vez para Supervisor e Admin) **confirma** — o saldo volta +1
> por peça se já tinha baixado — ou **recusa** com motivo, e a caixa volta para
> onde estava (a de agência que estava no carro volta à área, conferida). A
> cancelada pelo relatório do ML recusada continua cancelada. `cancel_conf.js` é
> o dono do pedido (tabela `cancelamento_caixa`, com quem marcou, quem decidiu e
> o que moveu). O card "Sobras esperando decisão" virou **Canceladas** (a
> separar · aguardando confirmação); a caixa que o caminhão deixou saiu dele —
> é atraso, e o fim do dia lhe dá nome. A faixa "SOBRA DO CAMINHÃO" é da saída
> do caminhão (R-SAI-02) e **ficou**.
>
> ⚠️ **"+1 POR PEÇA" SÓ SE A CAIXA JÁ BAIXOU, e a spec dizia "cada persiana
> volta".** A impressa e não conferida nunca saiu do saldo (§2); devolver a ela
> seria saldo a mais. Vale este arquivo.
>
> ⚠️ **A TELA ACHOU DOIS DEFEITOS QUE OS TESTES DE ROTA NÃO PEGAM**: o texto do
> fim do dia saía grande (a regra `.sub3` valia só dentro da lista), e o
> cabeçalho "Conferidas" nasceu **âmbar** — a classe `conf` já era do botão
> "Conferir carga do carro", que saiu. ~~**`node teste_conferencia_tela.js`** (38)
> trava a cor do cabeçalho~~ — desde 25/11/2026 ele confere a tela dos
> carrinhos (bloco logo abaixo).
>
> ✅ **AS QUATRO FASES ESTÃO NO AR DESDE 04/11/2026** (PRs #261 e #263): o dono
> fez o deploy e disse *"deu tudo certo"*. ⚠️ **AINDA NÃO PROVADO:** a primeira
> viagem fechada com quem levou, o primeiro "a coleta não passou" com o selo
> no dia seguinte e a primeira venda cancelada separada por um e confirmada
> por outro. Prova que não foi feita se escreve como não feita.

### ⚠️ A 202 CONFERE NOS CARRINHOS E ENTREGA POR CARRINHO (25/11/2026)

Spec `docs/specs/CONFERENCIA-CARRINHOS.md` (fases 1 e 2, construídas juntas por
decisão do dono), cinco linhas em `docs/DECISOES.md`, cartões **R-CRR-01 a 05** e
**R-ENT-01 a 05** em [`docs/regras/carregamento.md`](docs/regras/carregamento.md).
O dono: *"às vezes o pessoal bipa e não termina o processo porque não está
intuitivo"*. A tela foi desenhada com ele num protótipo antes das regras. O que
parece bug e não é:

- **O bipe não tem modo.** A caixa de coleta vai para o **carrinho ativo** do
  aparelho (A, B…, a lista "Carrinhos da expedição" da 902, com a etiqueta
  `CARRINHO-A` em PDF); a de agência vai sozinha para o **Carro da agência**
  (`AG`). Bipar a etiqueta do carrinho troca o ativo. O destino é
  `lote.carrinho`, e o `carrinho_dominio.js` é o dono único.
- ⚠️ **A COLETA CONFERIDA CONTINUA `carregado` E A AGÊNCIA CONFERIDA CONTINUA
  `embalado` com `conferido_em`** — o canto e a área de antes —, de propósito: a
  pilha, o adiantado, as canceladas e as rotas antigas leem esses estágios. O
  carrinho é uma coluna a mais, e "está num destino" é o `NA_FABRICA` do domínio.
- **A baixa não mudou de lugar**: é o bipe (R-EST-03). O carrinho entra na mesma
  transação. **"Quem imprimiu não confere" continua.**
- **A entrega é por carrinho** (`POST /api/entrega/fechar`): o motorista leva o
  carrinho inteiro, um ou vários com uma foto só; não se bipam sobras. **Não
  existe "foi sem conferir"**: a caixa a mais é achada e bipada no caminhão; sem
  fechar, só `saida.liberar` com motivo (`/api/entrega/liberar`). Na agência,
  quem levou (pessoa ativa). Quem entrega é o login — sem PIN no meio.
- ⚠️ **A RECONTAGEM É CEGA, E O "NÃO ACHEI" NÃO MEXE NO ESTOQUE** (decisão do
  dono, 25/11/2026; a spec dizia "volta para faltam bipar"): a caixa sai do
  carrinho, continua conferida (já baixou) e vira a pendência "Conferência —
  caixa não achada no carrinho" na 204. Achada, entra num carrinho pelo bipe,
  **sem baixar de novo**.
- ⚠️ **A CAIXA CONFERIDA SEM CARRINHO entra num carrinho pelo bipe, sem baixar
  de novo** — é o caminho das caixas que estavam no canto e na área no dia do
  deploy, e da página antiga em cache (que confere sem mandar o carrinho). A
  tela as mostra no filtro "Conferidas sem carrinho".
- ⚠️ **AS ROTAS DA SAÍDA DO CAMINHÃO E DA VIAGEM CONTINUAM NO AR** (`/api/saida/*`,
  `/api/viagem/*`), só para o tablet com a página velha em cache. **Depois do
  deploy, recarregue os tablets e o notebook da Conferência.**
- **As duas barras** (`carrinho_dominio.barras`): "Entrega do dia" = sem
  etiqueta ainda (o `VENCE_HOJE` do `fila_dia.js`) + impressas sem bipe + nos
  destinos + entregues hoje; "Bipar o que foi impresso hoje" = impressas hoje ×
  bipadas.
- **O segundo bipe (SKU) liga na 906** (`conf_carregamento`), e o dono decidiu
  ligá-lo; a 202 só mostra se está ligado.
- **Carrinho com caixa dentro não se desativa** na 902 (409).
- A faixa "Carrinho B com 6 — falta entregar" é só da 202 (decisão do dono).
- ⚠️ **A ③ REVISÃO (25/11/2026) ACHOU E CONSERTOU, e cada um tem teste:** a
  trava de 700 ms do bipe de peça tinha sumido da tela nova (R-PEC-04); o nome
  de quem imprimiu tinha saído da linha própria (R-SEG-03) e a lista dos SKUs
  da caixa de várias, da tela (R-PEC-02); **o foco saía do campo do bipe** e o
  bipe seguinte do leitor se perdia calado (§12); a caixa achada no caminhão ia
  para o carrinho ativo e não para o que estava sendo entregue; **a tela
  escolhia o Carrinho A sozinha**; a barra contava a conferida sem carrinho em
  "nos carrinhos"; o selo "de ontem" do "a coleta não passou" tinha sumido
  (R-FIM-01); e o ALTER das colunas novas do `lote` rodava antes dos de
  `resolvido_por_id`, `horario_id` e `envio` — o banco antigo terminaria noutra
  ordem que o novo (§17, o `teste_quem.js` pegou). A saída ou a viagem aberta
  por um aparelho com a página antiga aparece como faixa na tela nova.

**Rode `node teste_carrinhos.js` (44) e `node teste_entrega.js` (28) ao mexer no
`carrinho_dominio.js`, no `carrinho_route.js`, no bipe do `carreg_route.js` ou na
lista da 902 — e `node teste_conferencia_tela.js` (38, num Chromium; sem navegador
diz PULADO) e `node teste_carregamento_tela.js` (11) ao mexer na tela.**

✅ **Fases 1 e 2 no ar desde 25/11/2026** (PR #375, deploy junto com a fase 3):
o dono disse *"deu tudo certo no deploy"*. Ainda não provado com dado real: a primeira conferência nos carrinhos com o leitor, a
primeira entrega de carrinho com a foto do motorista, e as caixas do canto de
antes entrando num carrinho.

### ⚠️ A 201 TRAVA COM CAIXA DE DIA ANTERIOR SEM CONFERÊNCIA (fase 3, 25/11/2026)

Cartões **R-TRV-01 a 04** em [`docs/regras/carregamento.md`](docs/regras/carregamento.md).
O dono: *"a tela de etiqueta de venda não pode deixar avançar se tiver peças que
não foram conferidas"*. O que parece bug e não é:

- **A adiantada trava também** (D18): as 15 adiantadas de hoje para a coleta de
  amanhã, se amanhã cedo não tiverem bipe, travam a 201. A impressa **hoje** não
  trava. O sob medida trava igual (D19), e a trava vale para todo mundo (D11).
- **`trava_dominio.js` é o dono único** da régua (caixa `embalado`, sem
  `conferido_em`, impressa antes de hoje, fora de saída, sem "não encontrada").
  ⚠️ **A caixa de várias com item cancelado pelo ML fica fora** (decisão do dono,
  25/11/2026): ela espera decisão no card "Canceladas depois da etiqueta".
  O `/api/embalar` recusa com 409 `trava_dia` e a lista; o `/api/proximo` manda
  `trava` para a tela avisar no bipe.
- **A reimpressão nunca trava** (R-TRV-02), mas a reimpressão de uma caixa que
  está travando abre a pendência **"caixa reimpressa no dia seguinte"** (§7 da
  spec): *achei a caixa velha* · *foi só a etiqueta* · *persiana perdida*, que só
  abre o **pedido** de ajuste −1 por peça — outra pessoa aprova (R-EST-20); nada
  aqui mexe em saldo.
- **"Caixa não encontrada"** (`expedicao.caixa_nao_encontrada`, Supervisor,
  sensível, tela 201, nasce só para o Admin Geral) solta a trava com motivo; a
  caixa não muda de estágio nem de saldo (continua reservando a peça) e fica na
  204 até alguém escrever o que foi decidido com o ML, ou até ser bipada.
- **A conta que falhar não derruba a bancada**: vai ao log e a 201 diz *"não
  consegui conferir a trava"* (só num banco sem as colunas, que o de produção
  não é).
- ⚠️ **No primeiro dia depois do deploy a 201 já pode amanhecer travada.** Antes,
  rode `node diagnosticar_trava.js` (só lê, copia o banco): ele lista as caixas
  que travariam. As muito antigas saem pelo passivo das nunca conferidas
  (`fechar_saida_passivo.js --nao-bipadas --ate …`, que dá a baixa).

**Rode `node teste_trava_dia.js` (66) ao mexer no `trava_dominio.js`, no
`trava_route.js`, na `/api/embalar`, na `/api/reimprimir` ou no quadro da 201.**

✅ **No ar desde 25/11/2026** (PR #377): o dono fez o deploy e disse *"deu tudo
certo no deploy"*. Antes, a limpeza das nunca conferidas fechou as 27 caixas
de 23 e 24/11 que já tinham saído (saída #42, 28 peças baixadas), e a contagem
do dono bateu com o sistema: as 15 caixas na fábrica estavam conferidas no
carrinho A. ⚠️ **Ainda não provado com dado real:** a primeira manhã com a 201
travada (a #5680, que saiu em 25/11 sem bipe) e solta pela limpeza de 25/11, e
a primeira caixa reimpressa no dia seguinte decidida.

### ⚠️ A 201 TRABALHA UMA COLETA DE CADA VEZ, E O DIA SÓ FECHA ENTREGUE (12/12/2026)

Spec `docs/specs/COLETA-EM-SEQUENCIA.md`, quatro linhas em `docs/DECISOES.md`,
cartões **R-SEQ-00 a 04** em [`docs/regras/carregamento.md`](docs/regras/carregamento.md).
O dono, com duas coletas no mesmo dia: *"o nosso foco de entrega deve ser a com
o primeiro horário, e depois de concluído atacar o próximo"*, e *"o caminhão
passa e as pessoas não estão dando saída por completo na Conferência"*. A tela
foi desenhada num protótipo antes da regra. O que parece bug e não é:

- **O corte não se digita** (R-SEQ-00): é o início da janela menos o **tempo de
  preparação** (`config.preparacao_horas`, 5), cadastrado na **206** por quem
  corrige horário, de 1 a 12 h (inteiras ou meias). Muda na hora para hoje e os
  dias seguintes; o dia que passou fica com o corte gravado. O corte digitado é
  ignorado, e nunca fica "a conferir" (o R-HCO-07 saiu).
- **Escolher a saída no upload é obrigatório** (R-SEQ-01): a coleta de hoje, a
  coleta nova que o ML mostra ou **"Vendas do dia seguinte"** — sem nenhuma, 400
  `saida_obrigatoria` antes de ler o PDF. Quem é Operação **acrescenta** a coleta
  nova (`POST /api/saidas/coleta-nova`, D5), mas não muda as que existem. ⚠️ O
  dia sem saída para escolher (avisaram que mudou e ninguém corrigiu, ou "sem
  coleta" sem agência) ainda sobe **sem saída** (`sem_saida`). **Teste ou script
  que sobe PDF manda `dia_seguinte:true`** (é o "sem marca" de antes) — ⚠️ **e
  "dia seguinte" com venda de despacho HOJE no PDF é recusado** (400
  `dia_seguinte_com_hoje`, ③ REVISÃO): escolher a coleta é sempre seguro, ela só
  marca a de hoje.
- **A 201 em blocos por coleta** (R-SEQ-02): a da vez (a primeira com o que
  imprimir cuja janela não passou; a vazia nunca, e a que passou com venda presa
  não esconde a seguinte — ③ REVISÃO) roxa e aberta, as de depois recolhidas, a entregue verde; antes a atrasada,
  depois a sem horário marcado, embaixo a agência e o "Pra despachar depois".
  Os números são do `coleta_horario.blocos` (`GET /api/etiqueta/coletas`). ⚠️ **O
  bipe pega a coleta mais cedo primeiro, e no empate de data a coleta vem antes
  da agência** (`fila_dia.ORDEM_BIPE`; era o menor id). Imprimir fora da vez
  **avisa e deixa** (D1).
- ⚠️ **A VENDA DO DIA SEGUINTE SÓ IMPRIME COM O DIA DE HOJE ENTREGUE** (R-SEQ-03,
  `trava_dominio.travaEntrega`, 409 `trava_entrega`): trava com caixa de hoje
  não bipada, conferida de coleta **cuja janela já terminou** e ainda no
  carrinho, ou de agência conferida passado o despacho sem viagem. A conferida
  de coleta que ainda não passou **não trava**; a venda de hoje imprime sempre;
  ninguém passa por cima (D4). Solta: fechar a entrega, o "🚚 a coleta não
  passou" (D6, pelos ids que o `fim_dia` gravou) **marcado depois do fim da
  janela da coleta da caixa** — marcar cedo não desliga a tarde —, e a "caixa
  não encontrada". Conta a conferida **devida até hoje** (a atrasada conferida
  hoje também). ⚠️ **A adiantada impressa hoje
  e não bipada não trava a próxima adiantada** — senão o lote do fim do dia
  sairia uma a uma.
- ⚠️ **A caixa conferida num dia anterior e ainda na fábrica trava a 201
  inteira** (R-SEQ-04, D7, junto da R-TRV-01: `esquecidas` no `travada`): é a
  **conferida num dia anterior** (a atrasada conferida hoje não), menos a impressa
  ontem para hoje. Solta pela entrega, pelo "a coleta não passou" **do último dia
  marcado** e pela "caixa não encontrada" (que passou a aceitá-la, inclusive a
  que o "não achei" tirou do carrinho); o quadro vermelho lista cada uma. **Só
  conta a devida a partir do dia SEGUINTE ao deploy** (`config.seq_desde`,
  gravado uma vez), e o `diagnosticar_trava.js` as lista.
- ⚠️ **A 103 É UMA CAIXA POR COLETA, E O PDF NA COLETA ERRADA SE TROCA**
  (15/12/2026, três linhas em `docs/DECISOES.md`; desenhada com o dono num
  protótipo). O quadro *"Para qual saída são estas vendas?"* saiu: cada coleta
  de hoje é uma caixa (`public/saida_upload.js`, dados do
  `coleta_horario.painelUpload`, `GET /api/saidas/painel-upload`), com a janela,
  o corte, as vendas, as impressas, as entregues e os PDFs que entraram nela;
  **soltar o PDF na caixa é a escolha da saída**. Ao lado: "Vendas do dia
  seguinte", "Sem coleta marcada" (a venda de hoje sem marca, ou de coleta
  tirada), "+ Coleta nova" e, no dia sem saída para escolher, "Sem saída
  marcada". O que parece bug e não é:
  - **a coleta cuja janela já passou não recebe PDF** (não tem área de soltar)
    nem é destino de troca (400);
  - **a troca anda com toda caixa de coleta AINDA NA FÁBRICA**, impressa,
    conferida ou no carrinho (decisão do dono): a que saiu, a cancelada, a de
    agência, a do dia seguinte e a marcada numa coleta de outro dia ficam. A
    caixa continua no carrinho dela; nada mexe em estoque nem em estágio, só na
    marca (`coleta_horario.mover`, a régua `podeAndar`). ⚠️ **A CONFERIDA PARA
    UMA COLETA QUE JÁ PASSOU NÃO ANDA** (③ REVISÃO): é a caixa que a trava de
    entrega segura (R-SEQ-03), e trocá-la de coleta soltaria a trava sem
    nenhuma das três portas (D4) — a resposta conta as `presas` (linha própria
    em `docs/DECISOES.md`). A conferida SEM coleta anda: a trava a julga pela
    última coleta do dia, e a troca só a adianta. E "sem coleta marcada" é só a
    venda de despacho hoje ou subida hoje: o passivo antigo sem marca não entra
    — por isso o número da caixa pode ser menor que o "sem coleta marcada" da
    faixa de cima, que conta também a atrasada;
  - ⚠️ **MAS O PDF É A PROVA** (REGRA de 15/12/2026, decisão do dono, linha em
    `docs/DECISOES.md`): subir de novo o PDF de uma coleta, ou o "mover para…"
    dele, traz também a venda **sem coleta marcada de qualquer dia** que ele
    traz (`podeAndar` com `pdf`). O caso: o PDF das 16:35 subido em "Vendas do
    dia seguinte" deixou 23 vendas sem coleta e sem data de despacho, e nenhum
    caminho as trazia para a coleta de hoje. Continuam de fora a saída, a
    cancelada, a de agência, a de despacho futuro, a marcada numa coleta de
    outro dia e a conferida presa. Trazer não solta a trava da esquecida
    (R-SEQ-04 não olha a coleta). A linha **"Sem coleta, de dias anteriores"**
    da 103 mostra essas vendas dos últimos 7 dias (o tempo de vida do PDF), com
    o PDF delas;
  - **a caixa diz a conta do PDF** (15/12/2026, protótipo aprovado pelo dono:
    *"na coleta de tal horário são 37 vendas. Com isso não precisamos ficar
    fazendo conta"*). `saida_upload` guarda, desde então, as vendas de **todo**
    PDF (as novas e as repetidas, `vendas`, `novas`, `no_arquivo`), também o
    subido de novo sem venda nova — que aparece na caixa com o selo **"enviado
    de novo"**, uma vez só. Cada linha de PDF diz *"X vendas no arquivo · N
    novas · agora: …"* (onde está cada uma, ao vivo, pelo `contaDoPdf`, que usa
    a mesma régua da troca), e o resultado do envio diz o mesmo. O topo da
    caixa diz *"Mercado Livre: N vendas nesta coleta · M marcadas aqui"*: as
    vendas dos PDFs subidos **hoje** nela, juntas, e cada venda é da coleta do
    **último** PDF de hoje que a trouxe (o solto antes na caixa errada não
    conta nela); com venda fora, o botão "trazer N para cá" é o "mover para…"
    do PDF. ⚠️ **A CONTA É O ARQUIVO INTEIRO, MAS O DONO DA VENDA É O PDF QUE A
    DEIXOU NA SAÍDA DELE** (③ REVISÃO, `saida_upload.proprias`): o registro guarda
    `vendas` (tudo que o arquivo trazia) e `proprias` (as que, depois do upload e
    da troca, estão marcadas na saída dele); o "mover para…" muda as `proprias` do
    PDF movido. O "trazer" e o "mover para…" de um PDF não levam a venda de
    outro PDF, nem a sem dono marcada noutra coleta de hoje (essa só anda
    subindo o PDF de novo na caixa certa, que pergunta) — o PDF antigo sem
    conta também não, e a recusa diz que a venda é de um PDF mais novo. Assim o
    PDF do dia seguinte, o solto na coleta errada com "Deixar onde estão" e o
    que não conseguiu mover não tomam a venda de ninguém. O
    PDF só traz a venda sem coleta dos **últimos 7 dias**, a régua da linha de
    dias anteriores. A **confirmação do "Mover"** reenvia o arquivo com o nome do envio
    que perguntou (`arquivo_pergunta`, da resposta da pergunta) e completa
    aquele registro, valendo como agora — sem virar um "enviado de novo" que
    ninguém enviou, e sem o PDF subido no meio ficar dono das vendas. O número
    do botão "trazer N para cá" é o que aquele PDF leva; com dois PDFs, o botão
    volta com o resto. O PDF movido continua dono da venda que não andou (a que
    saiu, a presa): ela é a conta dele. ⚠️ **O PDF subido antes desta melhoria não tem a conta**: a linha
    dele diz *"enviado antes desta melhoria: a conta do arquivo não foi
    guardada"*, e a caixa sem PDF com conta não tem o topo;
  - **dois caminhos de troca, a mesma régua**: o "mover para…" da linha do PDF
    (`moverPdf`: quem subiu, pelo `saida_upload`, ou quem corrige horário), e
    **soltar o MESMO PDF de novo na caixa certa** — as vendas já existem, o
    upload devolve `repetidas_fora` e a tela **pergunta antes de mover**; só o
    segundo envio, com `mover_repetidas`, move (`moverCaixas`). Esse vale para
    quem tem o PDF na mão, seja quem for (decisão do dono);
  - **todo PDF grava quem subiu** (`saida_upload`; até 15/12/2026, só o que
    trazia venda nova), também o do dia seguinte, com a coleta vazia — e quem
    subiu de novo um PDF passa a poder usar o "mover para…" dele;
  - **quem corrige horário corrige na própria caixa** ("✎ corrigir horário",
    "Tirar esta coleta", a coleta nova), pela rota da 206, e **a 103 abre também
    com `coleta.horario`** (decisão do dono); quem é Operação vê a janela
    travada, lança a coleta nova (D5) e avisa que mudou;
  - o redesenho de 30 s espera quem está corrigindo, subindo ou com a pergunta
    aberta (§12). O terminal: `node trocar_coleta_pdf.js` lista, `--pdf ARQ
    --para ID` simula e `--aplicar` grava com backup. A troca fica na história
    da 206.
  - ⚠️ **"0 vendas novas, N repetidas" e a caixa com outro número não é
    defeito**: as vendas que já tinham entrado por outro PDF contam onde estão
    — a linha do PDF subido de novo diz onde (a que saiu, a de agência e a de
    despacho futuro não trocam de coleta, e por isso a tela não pergunta por
    elas). `node diagnosticar_pdf_coleta.js [arquivo.pdf]`
    (só lê; sem arquivo, o mais novo de `lotes/`) diz, venda a venda, onde está,
    por qual PDF entrou e se trocaria de coleta.
  ✅ **A 103 em caixas e a troca ampliada estão no ar desde 15/12/2026** (PR
  #393): o dono fez o deploy e subiu PDFs nas caixas. ✅ **A conta do PDF e o
  PDF como prova estão no ar desde 15/12/2026** (PR #394): o dono fez o backup,
  o deploy e o teste de segurança (telas 302, API 401, `/login` 200). ✅ **Provado com dado real
  em 15/12/2026:** o dono subiu de novo o PDF da Coleta 2 na caixa dela, tocou
  "Mover", e a caixa trouxe as vendas de 14/12 sem coleta, com a conta do PDF
  fechando com o que o ML mostra — *"deu bom"*. ⚠️ Ainda não provado com dado
  real: o primeiro "mover para…" pela linha do PDF.

### ⚠️ O TOPO DA 201 É A SOMA DOS BLOCOS, E A ATRASADA TEM BLOCO PRÓPRIO (21/12/2026)

Spec `docs/arquivo/COLETA-ATRASADAS-NA-201.md`, linha em `docs/DECISOES.md`, cartão
**R-SEQ-05**. Em 21/12/2026 a 201 dizia **233 pra coleta** e os blocos **199 + 17**:
as 17 eram vendas de 07 a 18/12 sem etiqueta **e sem data de despacho**, que caíam
em "sem horário marcado" com cara de venda de hoje. O dono: *"o time fica confuso"*.
Protótipo aprovado. O que parece bug e não é:

- **`fila_dia.ATRASADA` é a dona única de "já perdeu a saída"**: a venda
  **marcada numa coleta de hoje é dessa coleta**, mesmo de prazo vencido (③
  REVISÃO: senão a coleta aparecia "entregue" com venda sem etiqueta); **a agência
  só é atrasada pela data**, e o bipe dela fica na ordem de antes; com data, a data
  manda; sem data, marcada numa coleta de **dia anterior**; sem data e sem coleta,
  **subiu antes do último dia de coleta antes de hoje** (`prioridade_dia.saidaAnterior`,
  decisão A: na segunda, a sexta — a venda do dia seguinte subida na sexta é de hoje).
- **O topo da coluna é a soma dos blocos** (`coleta_horario.blocos` → `a_imprimir`):
  atrasadas · cada coleta de hoje · sem coleta marcada, com a conta escrita; a
  **bloqueada conta** no grupo dela, marcada, e não se imprime pela 201 (§6). O
  `por_imprimir` de cada coleta passou a ser o da régua da fila (vence até hoje, de
  coleta, sem a atrasada). A linha embaixo do bipe soma o quadro e a agência **sem a
  bloqueada** (dita à parte, "🔒 N bloqueadas (Pendências)"), e o
  "N pra coleta" do relógio do despacho some quando o quadro aparece.
- **O bloco ATRASADAS** fica em cima, em vermelho, separado pela **coleta de
  origem** (`origem` em cada linha do `/api/pendentes` e da caixa de várias).
- ⚠️ **O BIPE PEGA A ATRASADA ANTES DE TUDO** (decisão B, `ORDEM_BIPE` com o último
  dia de coleta), inclusive a de coleta passada sem data, que antes ia para o fim;
  o aviso diz de onde ela veio e manda conferir no ML se ela ainda não saiu. Só
  avisa: imprime igual. A atrasada que saiu por fora fecha-se na 205.
- **A agência ficou como estava** (decisão do dono).
- **A 102 Embalagem agrupa a atrasada pela mesma régua** (CONSERTO de 29/12/2026,
  `prioridade_dia.pedidoPorGrupo` pergunta ao `fila_dia.ATRASADA`, §4). ✅ No ar desde
  29/12/2026 (PR #426).

**Depois do deploy, recarregue os tablets da Etiqueta de Venda.** ✅ **No ar desde
21/12/2026** (PR #410): o dono fez o deploy e disse *"deu certo o deploy"*. A spec
foi para `docs/arquivo/`. ⚠️ Ainda não provado com dado real: o quadro da 201
fechando com o que o time vê num dia de duas coletas.

**Rode `node teste_coleta_sequencia.js` (198) ao mexer no `coleta_horario.js`
(preparação, coleta nova, blocos, as caixas da 103, a troca), no `trava_dominio.js`, na `/api/embalar`, no
`/api/proximo`, na ordem do `fila_dia.js`, no quadro do upload ou nos blocos da
201** — e `node teste_horario_coleta.js`, `node teste_trava_dia.js` e `node
teste_etiqueta.js`. **Depois do deploy, recarregue os tablets da Etiqueta de
Venda e o computador que sobe o PDF.** ✅ **No ar desde 12/12/2026** (subiu no
deploy do PR #388, com o backup e o teste de segurança). ⚠️ Ainda não
provado com dado real: o primeiro dia com duas coletas nos blocos, a primeira
adiantada recusada com o carrinho esquecido, e o tempo de preparação trocado na 206.

| Cartão | Regra em uma linha |
|---|---|
| R-MOD-01 | A modalidade se lê pela linha "Despachar", contra dois formatos exatos; a etiqueta "Etiqueta válida para envíos" sem a linha é coleta (04/11/2026); o resto retém (#21) |
| R-MOD-02 | Formato desconhecido vai para Bloqueados, e uma pessoa decide |
| R-MOD-03 | `carga.js` é o dono único de "isto é coleta?", e sem dado é agência |
| R-MOD-04 | `saiu_por` não reescreve `modalidade`, nem o contrário |
| R-COL-01 | "Faltam imprimir" são duas listas, e o filtro decide o que o bipe pega; a coleta em blocos desde 12/12/2026 (R-SEQ-02) |
| R-COL-02 | O relógio de despacho é da agência; a coleta tem o dela, pelo horário lançado (05/11/2026, R-HCO) |
| R-COL-03 | A caixa de coleta não entra na conta do carro; na tela, agência e coleta numa lista única, com a marcação (03/11/2026) |
| R-COL-04 | O caminhão leva antes da data, e o canto cheio de caixa futura é normal |
| R-QUEM-01 | `impresso_por` é a PRIMEIRA impressão, e a reimpressão não o toca; cada reimpressão é uma linha (`lote_reimpressao`), e sem login nada imprime (05/11/2026) |
| R-QUEM-02 | O bipe do Carregamento grava quem conferiu; sem login, toda escrita da Conferência, da saída e da viagem é 401 (05/11/2026) |
| R-PIL-01 | A pilha fecha caixa a caixa: impressas = conferidas + faltam |
| R-PIL-02 | A impressa ontem e não conferida não some, e não entra na conta de hoje |
| R-PIL-03 | A adiantada entra na pilha, marcada; pendente e bloqueado não |
| R-PIL-04 | "Sem registro", "mesma pessoa" e "sem conferência" são três coisas |
| R-PIL-05 | As listas da pilha nascem recolhidas |
| R-SEG-01 | Quem imprimiu não confere (área e canto); pelo id do login quando a caixa o tem (05/11/2026) |
| R-SEG-02 | Não há liberação, nem para o Admin Geral |
| R-SEG-03 | O nome de quem imprimiu aparece, em linha própria |
| R-PEC-01 | A caixa de várias se confere peça a peça, contando persiana |
| R-PEC-02 | A lista do que vai na caixa APARECE (desde 05/10/2026) |
| R-PEC-03 | O bipe de peça tem as mesmas barreiras do bipe da caixa |
| R-PEC-04 | Guard de 700 ms; a divergência não apaga o que foi bipado |
| R-PEC-05 | As etiquetas coladas por fora são as do saco de cada persiana |
| R-REC-01 | A venda cancelada se separa na Conferência: etiqueta + SKU de cada persiana; separar não mexe em saldo (03/11/2026) |
| R-REC-02 | Só a caixa com etiqueta e ainda na fábrica, e uma vez só |
| R-REC-03 | A de várias volta inteira; com um item cancelado não é sobra; sob medida não mexe em saldo |
| R-REC-04 | Quem conferiu a caixa não marca a sobra dela (D8) |
| R-REC-05 | A lista das canceladas (a separar · aguardando confirmação) zera |
| R-REC-06 | Só a confirmação, de outra pessoa com `cancelamento.confirmar`, devolve ao estoque; recusar devolve a caixa à lista |
| R-REC-07 | "+1 por peça" só se a caixa já baixou |
| R-FIM-01 | "A coleta não passou" dá nome à caixa que ficou e não mexe em nada; sem marcação nunca é cancelada |
| R-SAI-01 | Uma saída por caminhão, e ela só olha o que saiu nela |
| R-SAI-02 | As sobras são declaradas, nunca supostas |
| R-SAI-03 | A conta do caminhão só olha o canto da coleta |
| R-SAI-04 | O bipe da saída só diz SOBROU; a troca de porta é por botão |
| R-SAI-05 | Quem fechou a saída não conferiu a caixa |
| R-SAI-06 | Sem a foto não fecha; com divergência, só com `saida.liberar` e motivo |
| R-SAI-07 | A caixa de agência que o caminhão levou não conta no "No carro" |
| R-SAI-08 | O "Fechar coleta" antigo está aposentado |
| R-VIA-01 | A área confere; abrir a viagem põe no carro as conferidas de hoje, e o bipe diz o que ficou (03/11/2026) |
| R-VIA-02 | A viagem fecha com foto, número e quem levou, como o caminhão |
| R-VIA-03 | A caixa de coleta pode ir pelo carro, e sai do canto |
| R-VIA-04 | Tirar do carro desfaz o bipe; cancelar com caixa no carro é recusado |
| R-VIA-05 | A foto da viagem vem da galeria, e fecha de qualquer aparelho |
| R-VIA-06 | O "No carro" do topo e a viagem dizem o mesmo número |
| R-ADI-01 | Adiantado é o que sai antes do despacho, em PEÇAS; na coleta conta o caminhão |
| R-PAS-01 | O passivo da coleta bipada sai na data do bipe de cada caixa |
| R-PAS-02 | O passivo das nunca conferidas exige data de corte (no máximo ontem) e DÁ A BAIXA na que nunca baixou (19/11/2026); com `--ja-ajustado`, não baixa de novo o SKU ajustado depois da impressão (28/12/2026) |
| R-CRR-01 | A caixa conferida vai para um destino: um carrinho ou o Carro da agência (`lote.carrinho`) (25/11/2026) |
| R-CRR-02 | O bipe não tem modo: coleta no carrinho ativo, agência no Carro da agência; a etiqueta do carrinho troca o ativo |
| R-CRR-03 | Os carrinhos são a lista "Carrinhos da expedição" (902), com a etiqueta; com caixa dentro não se desativa |
| R-CRR-04 | A recontagem é cega; o "não achei" tira do carrinho, não mexe no estoque e vira pendência |
| R-CRR-05 | A caixa conferida sem carrinho entra num carrinho pelo bipe, sem baixar de novo |
| R-ENT-01 | A entrega leva destinos inteiros; quem entrega é o login; não se bipam sobras |
| R-ENT-02 | Antes de entregar, a tela mostra o que ficou sem bipe |
| R-ENT-03 | Não existe "foi sem conferir": a caixa a mais é bipada no caminhão; senão, `saida.liberar` com motivo |
| R-ENT-04 | A agência pelo carro fecha com quem levou; o Carro da agência pode ir ao motorista |
| R-ENT-05 | As duas barras do dia saem do `carrinho_dominio.barras`, sem conta própria de prazo |
| R-TRV-01 | A 201 não imprime etiqueta nova com caixa de dia anterior sem conferência, adiantada ou não (25/11/2026) |
| R-TRV-02 | A reimpressão nunca trava |
| R-TRV-03 | Solta: o bipe na 202, a venda cancelada, ou "caixa não encontrada" com motivo (vira pendência; sai do carrinho desde 12/12/2026) |
| R-TRV-04 | Fora da trava a conferida, a cancelada, a que saiu; a reimpressa no dia seguinte vira pendência, e "perdida" só pede ajuste |
| R-SEQ-00 | O corte é o início da janela menos o tempo de preparação (cadastrado na 206) (12/12/2026) |
| R-SEQ-01 | O upload sempre diz a saída: na 103, solta-se o PDF na caixa da coleta (ou do dia seguinte); o PDF na coleta errada se troca — toda caixa ainda na fábrica, pelo "mover para…" ou subindo o mesmo PDF na caixa certa; o PDF é a prova e traz também a venda sem coleta de outro dia; a caixa diz a conta do PDF (15/12/2026) |
| R-SEQ-02 | A 201 em blocos por coleta; o bipe pega a mais cedo primeiro; fora da vez só avisa |
| R-SEQ-03 | A venda do dia seguinte só imprime com o dia de hoje entregue; ninguém passa por cima |
| R-SEQ-04 | A caixa conferida num dia anterior e ainda na fábrica trava a 201 inteira |
| R-SEQ-05 | O topo da 201 é a soma dos blocos (atrasadas · cada coleta de hoje · sem coleta), e a atrasada — também a de coleta passada sem data — tem bloco próprio e vem primeiro no bipe (21/12/2026) |

**Ao mexer em** `parse.js` (modalidade): `node teste_parse.js` (caso 15) e `node
teste_etiqueta_envios.js` (o formato "Etiqueta válida para envíos"). Na
decisão de Bloqueados: `node teste_divergencia.js`. Na Etiqueta de Venda (as
duas listas, o filtro): `node teste_etiqueta.js`. No `carreg_route.js` ou no
`carga.js`: `node teste_carga.js`, `node teste_area.js`, `node
teste_segunda_pessoa.js` e `node teste_pecas_carga.js`. No `saida_route.js`:
`node teste_saida_coleta.js` e `node teste_saida_agencia.js`. Na recusa do
motorista ou na venda cancelada: `node teste_sobra.js`. Nas fases 2 a 4 da
`CONFERENCIA-EXPEDICAO` (viagem com quem levou, fim do dia, cancelamento em
duas pessoas): `node teste_conferencia_expedicao.js` (91). No carrinho e na
entrega (`carrinho_dominio.js`, `carrinho_route.js`): `node teste_carrinhos.js`
(44) e `node teste_entrega.js` (28); na tela, `node teste_conferencia_tela.js`
(38) e `node teste_carregamento_tela.js` (11). No `POST /api/embalar`, no
`POST /api/reimprimir` ou no `fechar_saida_passivo.js`: `node teste_saida.js`.
Em `saida.liberar` ou outra chave: `node teste_acesso.js` e `node
teste_cobertura.js`. E **abra a tela**, a 1440 e a 400 px: a pilha, a tela
âmbar da caixa de várias e as duas saídas são texto montado.

Ferramentas: `node backfill_modalidade.js` (volume antigo sem modalidade) e
`node fechar_saida_passivo.js [--nao-bipadas] --ate AAAA-MM-DD` — a data de corte é
obrigatória nos dois modos desde 22/10/2026 (R-PAS-01), e os dois
simulam sem `--aplicar`.

> ⚠️ **O `--nao-bipadas` DÁ A BAIXA DESDE 19/11/2026** (spec
> `LIMPEZA-SAIU-SEM-CONFERENCIA`, linha em `docs/DECISOES.md`, R-PAS-02). Ele
> foi escrito quando a baixa era na impressão e só fechava a caixa; desde
> 22/10/2026 a caixa impressa e nunca conferida **nunca baixou**, e fechá-la
> sem baixar deixava o saldo alto para sempre (e o livre subia, porque a caixa
> fechada deixa de reservar). Agora, na mesma transação, cada caixa que nunca
> baixou recebe a baixa pelo `baixa_dominio.baixar` — o mesmo caminho do "foi
> no caminhão": −1 por persiana, uma linha por SKU, sob medida não move saldo.
> O que parece bug e não é:
> - **`baixado_em` é o carimbo de saída da caixa** (o dia do despacho às 15:00),
>   e não a hora da rodada — o gráfico conta a baixa pelo dia dela. A linha do
>   livro tem a hora real e o motivo *"passivo: caixa saiu sem conferência"*.
> - **`conferido_em` e `conferido_por` ficam vazios**: ninguém conferiu.
> - **A data de corte é no máximo ONTEM** (o modo da coleta continua aceitando
>   hoje): a caixa impressa hoje é trabalho da conferência.
> - ⚠️ **A caixa de várias com item cancelado (`cancelada_varias=1`) fica de
>   fora**, decidida ou não: o script não sabe qual peça o ML cancelou. A que
>   espera decisão está no card "Canceladas depois da etiqueta"; a já decidida
>   na Mesa se confere na Conferência ou se acerta pela 301. A simulação conta
>   as duas, separadas. SKU fora do cadastro aparece ⛔ na simulação, e o
>   `--aplicar` recusa sem gravar nada.
> - **A que já tinha baixado (antes de 22/10) só fecha**, e a simulação diz
>   quantas. O saldo negativo fica negativo (R-EST-08), e o quadro por SKU da
>   simulação marca quais; o **livre não muda**.
> - ⚠️ **`--ja-ajustado SKU1,SKU2` (28/12/2026, linha em `docs/DECISOES.md`): O
>   AJUSTE JÁ DESCONTOU A CAIXA.** O SKU **nomeado** que teve ajuste para baixo
>   **depois da impressão** não baixa de novo (`baixa_dominio.baixar`, `pular`): a
>   caixa fecha, o saldo fica e o livre sobe; o nomeado fora do cadastro também só
>   fecha, em vez de travar tudo. Os SKUs se nomeiam porque o sistema não sabe se
>   quem ajustou contou a caixa impressa. ⚠️ **A contagem do Inventário NÃO
>   dispensa a baixa**: ela compara com o livre, e o saldo dela já soma a caixa
>   impressa (R-EST-17); vale só o ajuste de depois da última contagem. O
>   "Persiana perdida" e os ajustes que se anulam não contam. ⚠️ **Livre negativo
>   com caixa impressa antiga é o sinal disso**: o saldo foi acertado pela
>   prateleira sem somar as caixas impressas. ✅ No ar e aplicado em
>   28/12/2026 (PR #415): a saída #83 fechou as **27** caixas de 02 a 22/12, 7 com
>   baixa (7 peças: acessório e os três sob medida) e 20 só fechadas; antes dela, a
>   saída #82 fechou as 43 conferidas sem carrinho, sem mexer em saldo. ⚠️ Ainda não
>   conferido na prateleira: o BK140140CINZA (saldo 2) e o BK160160BEGE (1), cujo
>   ajuste pode ter contado as caixas impressas.
> - ✅ **NO AR E APLICADO EM 19/11/2026** (PR #357): o dono fez o deploy e
>   rodou a limpeza — a saída #30 (19/11/2026, 17:10) fechou **188 caixas** impressas de 10 a 18/11 (as 187 e a #4581, depois de desfeita a correção #64) e baixou **195 peças** em **23 SKUs** (190 linhas no livro); `SUM(delta) = skus.estoque` em todos os SKUs, e a simulação seguinte deu "Nada a fechar". As 560 caixas de
>   coleta do mesmo período saíram conferidas e baixadas como sempre. A spec foi
>   para `docs/arquivo/`. ⚠️ **Ainda não conferido na tela:** a 204 com o
>   contador "caixas impressas sem conferência" só com as impressas depois de
>   18/11 (62 no dia 20/11, trabalho da Conferência).

---

## 9. Devoluções

Fluxo em duas etapas, com responsabilidades separadas:

**Etapa 1 — Revisão (`/devolucao`):** quem recebe a peça bipa o código da etiqueta
do ML, escolhe cor + medida (dois toques, montando o SKU), e preenche a triagem
física: embalagem, tecido, tubo, base, comando, kit, destinação.

**Etapa 2 — Admin (aba Devoluções):** quem olha o Mercado Livre responde se
afetou a reputação e qual o motivo comercial. Só então dá baixa.

**O operador informa o SKU que está vendo fisicamente.** O sistema busca a venda
original pelo código e mostra o SKU enviado — mas **não preenche** o campo. Se os
dois divergirem, o admin recebe alerta de **DIVERGÊNCIA**, que é a evidência de
envio errado.

Se a venda original não existir no sistema (devoluções antigas), tudo funciona
normalmente — o vínculo é bônus, não requisito.

**Destinação `reembalar`** insere na `fila` com `modo='devolucao'`: a peça segue o
fluxo normal de embalagem, com kit e cronômetro, e vira estoque como qualquer outra.
Registrar a devolução **não** mexe no saldo: o `+1` é da embalagem.

**Rode `node teste_devolucao.js` (48 casos) ao mexer no `dev_route.js`.** Ele trava o
SKU físico cadastrado, o `sku_venda` gravado ao lado (nunca no lugar), a fila só no
`reembalar` e a baixa. Desde 26/10/2026 a baixa de um `id` que não existe é **404**
(antes respondia `ok` sem gravar nada) e a baixa repetida é **409**, sem regravar a
data, a reputação nem o motivo de quem deu antes; a aba Devoluções mostra a recusa.

> ⚠️ **A BAIXA GRAVA QUEM DEU, DESDE 04/11/2026** (fase 1 da spec
> `ACESSO-POR-TELA-E-NIVEL`, linha em `docs/DECISOES.md`): `devolucao.baixado_por_id`
> e `baixado_por` (o nome como retrato, como o `revisao.usuario_nome`), no `CREATE`
> e no `ALTER` guardado do `dev_route.js` (§17), na mesma transação da baixa —
> a da aba e a de dentro do caso, que é a mesma rota. A baixa repetida (409) diz
> quem deu e não regrava; desligar a revisão do caso (§9-B) limpa o nome junto.
> **A baixa anterior fica sem nome** — não se inventa de memória.
>
> ⚠️ **E A ETAPA 1 GRAVA QUEM RECEBEU A PEÇA, DESDE 05/11/2026** (fase 5 da
> `QUEM-FEZ-E-REVISAO`): `devolucao.revisado_por_id` e `revisado_por`, no
> `CREATE` e no `ALTER` guardado do `dev_route.js`. Receber, ligar ao caso e a
> baixa são **401 sem login** — a baixa sem sessão gravava com quem deu vazio.


---

## 9-B. Devoluções em andamento — do aviso do ML até o reembolso (03/11/2026)

Spec `docs/specs/DEVOLUCOES-ACOMPANHAMENTO.md`, as cinco fases numa entrega só.
Tela `/devolucao-casos` (escritório). **O caso nasce quando o ML abre a
reclamação, antes de a peça chegar** — a §9 continua sendo o que acontece
quando ela chega, e não mudou.

| Tipo | Quem busca | O que manda na tela |
|---|---|---|
| **ML devolve** | a logística do ML | há quantos dias espera — sem cor, sem trava (R5) |
| **Nós coletamos** | a Deccorar, com transportadora | o **próximo prazo do ML** (comprovante ou coleta) e o parado |

`devcaso_dominio.js` é o **dono único** do caso: etapas, cor do prazo, parado,
saldo e relatório. A tela só desenha. Chaves: `devolucao.lancar` (admin),
`devolucao.acompanhar` (supervisor) e `devolucao.dinheiro` (admin,
**sensível**; desde 03/11/2026 **não** é mais intransferível — ver "OS VALORES
SÃO DE QUEM LANÇA E ACOMPANHA" abaixo). Backfill de uma vez só
(`seed_devolucao_caso`): quem dá baixa em devolução lança e acompanha; o
dinheiro não vem junto.

> ⚠️ **O VENCIDO NÃO ENCERRA SOZINHO** (R7). Pode ter havido prorrogação não
> lançada. Ele fica vermelho no topo até o admin geral lançar o prazo novo ou
> encerrar como **perda**. Nenhuma leitura encerra caso — há teste chamando a
> lista, o caso e os encerrados várias vezes e exigindo o caso de pé.
>
> ⚠️ **A COR E O PARADO SÃO DO `config`**, e não do código:
> `devol_prazo_ambar=3`, `devol_prazo_vermelho=1`, `devol_parado_dias=2`. Vence
> hoje é **vermelho**, não vencido. A lista do "nós coletamos" vai **pelo
> prazo**, nunca pela data de lançamento. "Valor do ML a pedir" há ≥ 2 dias
> também grita parado (R18), mesmo com a etapa andando.
>
> ⚠️ **O PRAZO ORIGINAL É O PRIMEIRO, SEMPRE** (R6). Pedir prorrogação é
> evento e não muda o prazo; o prazo novo guarda o original, e o segundo
> prazo novo não o sobrescreve.
>
> ⚠️ **UMA LISTA DE MOTIVOS SÓ** (R12): a `motivo_devolucao` da baixa, que
> ganhou *Falta de kit*, *Comando quebrado* e *Chegou amassada*. O `seed()` do
> `cad_route.js` **só grava em lista vazia**, então os três vieram por um
> acréscimo de uma vez só (`config.seed_motivos_devolucao_2`, e
> `seed_doc_devolucao_1` para os documentos): só insere o que não existe, e o
> motivo apagado ou desativado depois **não volta** no boot seguinte. Motivo
> (o que o cliente reclamou) e triagem (o que a peça mostrou) ficam separados.
>
> ⚠️ **O BIPE DO EDVALDO NÃO MUDOU** (R14). Com caso aberto para a etiqueta
> (venda, pack ou NF), aparece a tarja *"Devolução esperada — caso #N ·
> motivo"* e o salvar liga o caso na **mesma transação** da revisão (marca
> revisado, grava a chegada uma vez só). **Sem caso, o `buscar` responde com
> as mesmas duas chaves de sempre**, e o tablet sem o refresh liga o caso pela
> etiqueta bipada. Na baixa ligada, o motivo vem do caso; o "ML devolve"
> encerra ali, o "nós coletamos" espera o reembolso.
>
> ⚠️ **"ML AVISADO" É BOTÃO, NÃO ETAPA À MÃO.** O aviso pode vir depois da
> revisão, e aí é só história: a trilha não volta de "revisado". `chegou` tem
> botão, `revisado` é o bipe, `encerrado` é decisão. **E depois da chegada
> nenhuma etapa à mão se marca** (CONSERTO de 04/11/2026): as `MANUAIS` são
> todas de antes dela, a tela não as oferece e a rota recusa (400) — o
> "→ Aguardando chegar" num caso já revisado deixava a chegada e a revisão
> gravadas num caso que dizia "aguardando". ✅ **No ar e conferido em
> 04/11/2026** (PR #277): o dono fez o deploy e viu o caso revisado sem o
> botão, e o "nós coletamos" chegado só com o "Avisamos o ML". O "A caixa
> chegou" clicado por engano se desfaz pelo "↩ Desfazer" (bloco do desfazer,
> mais abaixo).
>
> ⚠️ **CUSTO VAZIO NÃO É ZERO** (R9). Tentativa de coleta sem custo deixa o
> saldo **nulo e "incompleto"**, e o total do mês sai como **piso** (≥, aviso
> âmbar, dizendo o que falta). "Não achou o cliente" abre a próxima tentativa
> com o custo vazio: ainda não se sabe se a segunda ida cobra.
>
> ⚠️ **A TRANSPORTADORA SE APRENDE PELO CEP** (R10): a sugestão sai das
> tentativas com `coletou` (5 dígitos antes de 3). Não existe tabela de
> cobertura escrita à mão, que envelheceria calada.
>
> ⚠️ ~~**O DINHEIRO NEM VIAJA** para quem não tem `devolucao.dinheiro`~~ —
> ~~**desde 03/11/2026 os valores viajam a quem lança ou acompanha**~~ —
> **desde 11/11/2026 viajam a quem tem `devolucao.valores` ou
> `devolucao.dinheiro`** (§23). Continuam fora do fio para quem não tem
> (R15): lista, caso, encerrados e busca saem sem `valor_ml`, `custo`,
> `valor_devolvido`, `valor_perdido`, `limite_frete` e `saldo` (o teste varre
> as chaves do JSON), e os **totais em reais do relatório** só com
> `devolucao.dinheiro`. A **história** diz o que mudou, nunca o número, porque quem acompanha
> lê a história. A **situação** do valor do ML (pedir / pedido / já veio) não é
> dinheiro e é de quem acompanha. Ver valores entra na auditoria amortecida
> (uma linha por pessoa a cada 30 min); cada decisão grava sempre.
>
> ⚠️ **"DOCUMENTOS AO ML" SÓ COM TODOS OS DOCUMENTOS ATIVOS ANEXADOS** (R11),
> e a recusa nomeia o que falta. A lista `doc_devolucao` é editável em Admin →
> Cadastros. **Devolver ao comprador** exige a foto do comprador anexada (R17).
>
> ⚠️ **O ANEXO É PROVA E NÃO EXPIRA** (R21): mora em `caminhos.DEVOLUCOES`
> (`PCP_DEVOLUCOES_DIR`, padrão `/opt/expedicao/devolucoes`), **fora** de
> `lotes/`. O arquivo é gravado dentro da transação: disco recusou, a linha não
> existe. Não há rota de apagar anexo.
>
> ⚠️ **O RELATÓRIO É UMA RÉGUA SÓ** (R22): casos lançados no mês + devoluções
> recebidas no mês **sem** caso (pelo motivo da baixa). A devolução ligada a
> um caso conta uma vez, pelo caso. Perda por prazo e devolvido ao comprador
> ficam separados.

> ⚠️ **AS DEVOLUÇÕES TÊM UMA ENTRADA SÓ, COM ABAS** (AJUSTE de 03/11/2026,
> pedido do dono: *"concentrar em um único lugar"*). ~~O rodapé tem **um**
> "Devoluções"~~ — **desde 04/11/2026 o rodapé saiu e as devoluções são o bloco
> 250 do menu por pessoa (§20)**; a porta `/devolucoes` continua, e abre para quem
> tem alguma chave das devoluções —, que aponta para a porta `/devolucoes`; ela leva cada pessoa à
> primeira aba que alcança (Em andamento → Receber peça → Baixa). No topo das
> duas telas fica a faixa **Receber peça** (`/devolucao`, `devolucao.registrar`)
> · **Em andamento** (`/devolucao-casos`) · **Baixa** (Admin → Devoluções,
> `/admin#dv`, `devolucao.baixar`). Quem vê uma aba só não vê a faixa: a tela do
> Edvaldo continua igual. **Juntar é só na navegação**: cada tela e cada rota
> continuam com a sua chave.
>
> ⚠️ **A FAIXA PERGUNTA A PERMISSÃO (`/api/devolucao/abas`), E NÃO A COLUNA
> `areas`.** O primeiro deploy pôs um link próprio "Devoluções em andamento" que
> lia a `areas`, e ele **não apareceu para ninguém**: o backfill
> `seed_devolucao_caso` gravou as chaves nos setores sem recalcular a coluna,
> que é sombra. No banco de teste o defeito não aparecia, porque o
> Administrador de banco novo nasce com todas as áreas. O boot recalcula a
> sombra de todos uma vez (`config.areas_devolucao_casos`), **depois** do
> `PERM_AREA` — chamado antes, o `sincronizarAreas` estouraria no TDZ dentro
> do `try` e não gravaria nada, calado. **Backfill de chave nova que dá tela
> tem que recalcular a `areas`**, senão o destino depois do PIN fica errado.

> ⚠️ **A BUSCA ACHA O ENCERRADO TAMBÉM** (AJUSTE de 03/11/2026, pedido do
> dono: *"temos que procurar se já foi ou não lançada"*). O campo **Buscar
> devolução** no topo de Em andamento procura pela NF, pela venda ou pelo pack
> — o número inteiro ou um pedaço, a partir de 3 dígitos, sem os espaços do
> leitor — nos casos **abertos e encerrados** (`devcaso_dominio.buscar`), com
> os abertos em cima. O encerrado também responde "já foi lançada": o aviso do
> lançamento, que só olha o caso aberto, não basta para essa pergunta.
>
> ✅ **NO AR E CONFERIDA EM 03/11/2026** (PR #253): o dono fez o deploy (telas
> 302, API 401, `/login` 200, inclusive `/api/devolucao-casos/buscar`) e
> conferiu a busca na tela, pela NF e por pedaço da venda.

> ⚠️ **"VIA PUBLICIDADE?" É OBRIGATÓRIO, E VAZIO NÃO É "NÃO"** (AJUSTE de
> 03/11/2026, decisão do dono, linha em `docs/DECISOES.md`). O lançamento
> recusa (400) sem Sim ou Não: o esquecimento contando como "não" seria o custo
> vazio do R9 por outra porta. A coluna `devolucao_caso.publicidade` é 1, 0 ou
> **vazia** — os seis casos de antes da pergunta ficam "não informado", e o
> `lancar_casos_iniciais.js` é o único que lança sem ela (`semPublicidade`). O
> relatório do mês conta sim · não · não informado **só dos casos**: a
> devolução recebida sem caso não tem a pergunta.
>
> ⚠️ **O LINK DA CONVERSA SÓ ACEITA `http(s)://`**, sem espaço e até 2.000
> letras. Ele vira um botão que abre noutra aba ("Abrir conversa no ML", e um
> chip na lista): um `javascript:` ali rodaria na sessão de quem clica. A
> **mensagem do ML** é colada inteira (até 20.000 letras, com as quebras de
> linha) e aparece no caso; na **história** a mensagem e o link entram só
> como "colada / trocada / apagada" — quem lê a história quer saber que mudou,
> não reler o texto.
>
> ⚠️ **"PASSADO EM" NASCE NO DIA DO LANÇAMENTO** (decisão do dono). No "Nós
> coletamos" o servidor grava hoje quando o campo não vem, e a tela já abre com
> hoje; a data informada vale, e a impossível é **recusada** — virar hoje em
> silêncio esconderia o erro de quem digitou.
>
> ⚠️ **A ABA MOTIVOS NÃO É UMA LISTA NOVA** (R12): ela edita a mesma
> `motivo_devolucao` do Admin → Cadastros, pela mesma rota (`/api/listas`) e
> com a mesma chave (`listas.editar`) — quem não tem a chave não vê a aba nem o
> "+ cadastrar motivo". Remover desativa: o caso que já usa o motivo guarda o
> texto. A tela recusa o repetido (sem diferença de maiúscula); a rota
> `/api/listas` em si **não** recusa, e isso ficou como está.

> ⚠️ **O LANÇAMENTO JÁ ADIANTA A COLETA E O VALOR** (AJUSTE de 03/11/2026,
> dono: *"no lançar devolução é onde devemos já lançar o maior número de
> informações"*). No "Nós coletamos", o lançamento aceita o CEP, a
> transportadora (o caso nasce em "Coleta pedida", com a 1ª tentativa), o
> custo, a situação do valor e o valor do ML — pelas **mesmas** funções da
> tela do caso (`devcaso_dominio.lancarCompleto`), numa transação só: parte
> recusada, caso não nasce pela metade. Valor, custo, etiqueta e limite do
> frete no lançamento são de **quem lança** (desde 03/11/2026) **e tem
`devolucao.valores`** (desde 11/11/2026, §23). Valor sem
> situação escolhida vira "já veio", a regra que já valia no caso.
>
> ⚠️ **O CEP NÃO VEM DA NF, e não é esquecimento.** O PCP não grava o CEP da
> venda (da etiqueta só lê a cidade), e o PDF é apagado em 7 dias — a
> devolução chega semanas depois. Puxar o CEP pede gravá-lo no upload, o que
> mexe no `parse.js` e só vale para as vendas novas: fica para um plano à parte.
>
> ⚠️ **O DESFAZER DA ETAPA É SÓ DE QUEM CLICOU, E SÓ DO ÚLTIMO CLIQUE**
> (decisão do dono). Um clique errado em "→ Coleta pedida" volta pelo botão
> "↩ Desfazer", e o caso volta **com a data de antes** (`etapa_desde_antes` no
> evento), para o "parado" não zerar. Vale só para etapa marcada à mão
> (`MANUAIS`), e só enquanto o caso não andou por outra porta (coleta, chegada,
> revisão, aviso, encerrar); editar, anexar, prazo e valor não contam. A
> história guarda o clique e o desfeito. Quem clicou é gravado pelo **id**
> (`devolucao_evento.usuario_id`): o evento anterior a isto não tem o id e não
> se desfaz — volta pelos botões de etapa. **Desde 04/11/2026 o "A caixa
> chegou" também se desfaz** (decisão do dono, linha em `docs/DECISOES.md`),
> com as mesmas condições — só quem clicou, só o último passo — **e só sem
> revisão ligada**: a chegada sai (`chegou_em` vazio) e o caso volta à etapa de
> antes, com a data de antes. O "revisar no ML até" que veio com a chegada
> fica. A chegada do bipe do Edvaldo não se desfaz por aqui: ali a peça está
> revisada, e o caminho é o "desligar a peça errada".
>
> ✅ **NO AR E CONFERIDO EM 04/11/2026** (PR #279): o dono fez o deploy e
> conferiu na tela o "A caixa chegou" seguido do "↩ Desfazer" voltando o caso,
> o desfazer escondido para outro login e para o caso com a peça já revisada
> — e disse *"bateu tudo"*.
>
> ⚠️ **O MOTIVO SE ESCOLHE NO ALTO DO CASO** (AJUSTE de 03/11/2026, dono: *"uma
> vez lançado não conseguimos mais colocar o motivo"*). Ele já se editava, mas
> só em "Editar o lançamento", lá embaixo; no alto era texto. Hoje é um campo
> que salva ao escolher (mesma rota e chave do editar, `devolucao.lancar`), em
> âmbar quando vazio. **O motivo que o caso já tem passa mesmo se saiu da
> lista**: sem isso, salvar a NF de um caso cujo motivo foi removido na aba
> Motivos apagava o motivo calado (achado na revisão, travado no teste).
>
> ⚠️ **"MESMO COMPRADOR" SÓ AVISA, NÃO JUNTA OS CASOS.** Cada venda tem o seu
> prazo, o seu valor e o seu reembolso no ML, então os casos continuam
> separados; a lista, o caso e o lançamento dizem quais outros casos **abertos**
> são da mesma pessoa, para quem pede a coleta combinar uma ida só. Quem diz se
> dois nomes são a mesma pessoa é o `nome.js`, e **não** pelo `mesmoCliente`:
> aquele aceita letra contida em letra (feito para o nome abreviado dentro de
> UM pacote), e contra todos os casos abertos juntava "Ana" com "Luciana
> Souza". Aqui é o `mesmaPessoaPorPalavras`: igualdade, a letra dobrada do ML,
> ou as palavras inteiras do nome menor (duas ou mais) dentro do maior, com o
> mesmo primeiro nome e o mesmo último sobrenome. Nome vazio ou de uma palavra
> não junta ninguém.
>
> ⚠️ **O TIPO DO CASO SE TROCA ENQUANTO ELE ESTÁ ABERTO** (decisão do dono,
> 03/11/2026: *"ainda não sei se o ML vai me entregar a persiana ou se eu vou
> ter que coletar"*). Botão "Trocar para …" no caso, de quem lança
> (`devolucao.lancar`, conferida também na rota). A etapa vai para a
> equivalente (Aguardando ↔ Lançado; Chegou e Revisado ficam; Coleta pedida,
> Documentos e A caminho voltam a Aguardando; ML avisado vira Chegou) e a
> **data da etapa não muda** — trocar o tipo não é o caso andar. Para "Nós
> coletamos" o prazo do ML é obrigatório, e o "passado em" vazio ganha o dia
> do lançamento. **Para "ML devolve" é RECUSADO com coleta pedida ou valor do
> ML lançado** (decisão do dono): o relatório só soma o dinheiro da coleta no
> "nós coletamos", e o custo e o valor sairiam da conta calados. A troca
> entra na história e bloqueia o desfazer do clique de antes.
>
> ⚠️ **O "ML DEVOLVE" TAMBÉM TEM CUSTO: A ETIQUETA DE DEVOLUÇÃO** (decisão do
> dono). Quando o ML entende que o problema é nosso, ele cobra a etiqueta
> (R$ 48,70 no caso que originou isto). `devolucao_caso.custo_etiqueta`, nos
> dois tipos, é um **valor do caso**: de quem tem `devolucao.valores` (§23), no lançamento
> ou no "Salvar alterações". O relatório soma as
> etiquetas **à parte** — não entram no saldo da coleta. Vazio não é zero, mas
> também não é "falta": o ML nem sempre cobra.
>
> ⚠️ **A REVISÃO DO FRETE: COM ELA PENDENTE, O "ML DEVOLVE" NÃO ENCERRA NA
> BAIXA** (decisão do dono, 03/11/2026). Quando o ML cobra o frete e a culpa
> não é nossa, **depois de a caixa chegar** pede-se revisão ("Pedi revisão do
> frete ao ML", com o número da solicitação se houver); a resposta é "devolveu"
> ou "negou". Pedir e responder são de `devolucao.acompanhar` (conferida também
> na rota), e o **valor devolvido** (`valor_revisao`) também pede
> `devolucao.valores`, como os outros valores do caso (§23). Só no "ML devolve" — no "Nós coletamos"
> quem cobra é a transportadora. Pedida e sem resposta, o caso mostra "revisão
> do frete pedida há N dias", âmbar a partir do `devol_parado_dias`. **Antes o
> "ML devolve" encerrava sempre na baixa; agora, com a revisão pendente, a
> baixa só fica na história e o caso espera a resposta** — que o encerra se a
> devolução já teve baixa. O relatório do mês mostra fretes cobrados,
> devolvidos na revisão e o prejuízo.
>
> ⚠️ **NADA DIGITADO SOME CALADO NO CASO** (CONSERTO de 03/11/2026, o dono:
> *"coloco o nome do responsável e não está salvando"*). O servidor gravava;
> era a tela. O caso tinha **dois "Salvar"** (lançamento e valores), cada um
> gravava só o seu bloco, e o caso inteiro era redesenhado por cima do que
> estava digitado no outro bloco. E no "ML devolve" o responsável era gravado
> e **não aparecia** (o quadro só o mostrava no "nós coletamos"). Hoje: os dois
> botões e a barra embaixo são o mesmo **"Salvar alterações"**, que grava todo
> campo mudado; campo não salvo fica marcado e a barra diz quais; uma ação usa
> só os campos da **linha do botão** dela e o resto volta depois do redesenho;
> o recusado fica no campo com o motivo; Fechar ou abrir outro caso pergunta.
> **Campo novo no caso entra no `CAMPOS_EDITAR` ou no `CAMPOS_VALOR`** da tela (o
> responsável entra como `responsavel_id` desde 04/11/2026),
> senão o "Salvar alterações" não o grava.
>
> ⚠️ **A TELA TEM TESTE PRÓPRIO, NUM NAVEGADOR DE VERDADE:
> `node teste_devolucao_casos_tela.js`** (247 casos). Ele **não** sobe o
> `server.js` (a porta 3010 é fixa, e no servidor bateria na produção): monta um
> Express só com as rotas das devoluções, num banco temporário e numa porta
> livre. **Sem Playwright/Chromium ele diz "PULADO" e sai sem falhar — e o CI
> do GitHub não tem navegador**, então lá esta tela não é conferida. Quatro
> defeitos foram reintroduzidos um a um: sem devolver o digitado depois de uma
> ação (reprova 5), o "Salvar" do dinheiro gravando só valores — o defeito
> original (16), o responsável só no "nós coletamos" (1) e o Fechar sem
> perguntar (3).
>
> ⚠️ **A REVISÃO EM DUPLA (03/11/2026) ACHOU, E FICOU TRAVADO NO TESTE:** custo
> digitado sem transportadora sumia calado (hoje 400); pelo lançamento, quem
> só lança pedia coleta e marcava a situação do valor, que nas rotas próprias
> são de `devolucao.acompanhar` (hoje 403); o desfazer podia voltar a
> "Documentos ao ML" sem os documentos (hoje passa pela trava R11); e as
> colunas novas estavam só no `ALTER` — agora estão também no `CREATE` (§17).

> ⚠️ **O "NÓS COLETAMOS" TEM DOIS PRAZOS DO ML** (AJUSTE de 03/11/2026, dono,
> com a conversa do ML na mão). O `prazo` de sempre virou **"Mandar o
> comprovante ao ML até"** (o comprovante do agendamento); e a coleta tem o
> dela, **20 dias corridos da abertura da reclamação**:
> `prazo_coleta = aberta_em + devol_coleta_dias` (`config`, padrão 20). A
> **abertura** nasce hoje no lançamento (editável, nunca no futuro), e corrigi-la
> recalcula o prazo da coleta — **menos** se o ML já deu prazo novo para ela.
> - **A cor, o número e a ordem da lista vêm do PRÓXIMO prazo aberto** (o mais
>   perto dos não cumpridos), e o chip diz qual: *"comprovante: faltam 3 dias"*,
>   *"coleta: falta 1 dia"*. O do comprovante se cumpre quando o caso chega a
>   "Documentos ao ML"; o da coleta, em "A caminho". **Coletado, não há prazo
>   correndo** — o caso vai ao fim da lista, sem cor. Não existe terceiro prazo.
> - **Prorrogação e prazo novo valem para o prazo escolhido** (o próximo, de
>   início); cada prazo guarda o **seu** original (`prazo_original`,
>   `prazo_coleta_original`), e o segundo prazo novo não o sobrescreve (R6).
> - O **caso de antes disto**, sem a abertura, só tem o do comprovante.
> - **Dois avisos que nunca travam:** a tentativa **agendada para** depois do
>   prazo da coleta (`devolucao_coleta.agendada_para`, remarcável pelo "Salvar
>   alterações") e o **custo acima do limite do frete** que o ML paga
>   (`limite_frete`; igual ao limite não avisa). Travar faria a pessoa lançar
>   por fora (#6); o ML às vezes prorroga e às vezes aceita.
> - No "ML devolve" não há abertura, prazo da coleta nem limite de frete — o
>   limite é **recusado** (400).
>
> ⚠️ ~~**OS VALORES SÃO DE QUEM LANÇA E ACOMPANHA**~~ — **desde 11/11/2026 os
> valores do caso são a caixinha `devolucao.valores`** (a regra do valor, §23):
> o backfill a deu a quem lançava ou acompanhava, e o dono pode tirá-la. Sem
> ela, a pessoa lança e acompanha o caso, mas não vê nem digita valor (403
> dizendo a chave), e não marca o "Enviado" do item faltante, que pede o frete.
> **O DINHEIRO FICOU COM AS
> DECISÕES** (decisão do dono, 03/11/2026: *"quem estiver lançando e quem
> estiver à frente do problema"*). Valor do ML, custo das tentativas, etiqueta,
> limite do frete e frete devolvido: ~~**vê e lança** quem tem
> `devolucao.lancar` ou `devolucao.acompanhar`~~ (hoje: `devolucao.valores`). Com `devolucao.dinheiro` ficam
> só a **baixa do reembolso**, **encerrar como perda**, **devolver ao
> comprador**, o valor perdido e o devolvido, e os **totais em reais do
> relatório**. A chave deixou de ser intransferível e virou nível `admin`, para
> o dono a dar a um setor (o Financeiro) pela tela de Acessos — e quem tem só
> ela também abre a tela e as abas. **Ela NÃO nasce no setor Admin**
> (`SO_PELA_TELA` no `acesso.js`): em produção o setor já existe e não a
> recebe, e o banco novo tem de ser igual (§17).

> ⚠️ **A ETIQUETA DE DEVOLUÇÃO DO ML NÃO ACHA O CASO** (CONSERTO de
> 03/11/2026, NF 8207). O Edvaldo bipou o código da **etiqueta de devolução**
> (`48323653161`): é o número do envio de volta, que o PCP não conhece — não é
> venda, pack nem NF. A revisão ficou solta ("Sem registro da venda original" na
> Baixa) e o caso parou em "Chegou". Três portas ligam agora, todas pelo
> `devcaso_dominio` (`esperadas`, `revisoesSoltas`, `ligarManual`):
> - **na tela do Edvaldo**, sem caso pelo bipe, depois do SKU aparece
>   *"Devolução esperada com este SKU? #N · comprador · NF"* — um toque liga ao
>   salvar; ignorar segue como sempre, e trocar o SKU desmarca;
> - **no caso aberto sem revisão**, o quadro *"A peça já foi revisada?"* lista as
>   revisões sem caso do mesmo SKU (30 dias) com "Ligar" (`devolucao.acompanhar`);
> - **na Baixa**, o card sem caso mostra os casos esperados do SKU com "Ligar ao
>   caso" (`devolucao.baixar`).
> **SKU recebido diferente do vendido pede confirmação** (409 `sku_diferente`), e
> a confirmação fica na história como envio diferente (a DIVERGÊNCIA da §9).
> Ligar não ressuscita revisão já ligada nem liga duas vezes (409). A lista
> `esperadas` não leva valor nenhum em reais.
>
> ⚠️ **O "ML DEVOLVE" SÓ ENCERRA COM A BAIXA, O "JÁ REVISEI" E A RESPOSTA DA
> REVISÃO** (decisão do dono, 03/11/2026). A trilha ganhou `ml_revisei` ("Já
> revisei no ML") depois de "Revisado": o botão aparece com a revisão do Edvaldo
> ligada, e o chip *"falta marcar 'Já revisei' no ML"* fica na lista até alguém
> marcar — sem isso o ML entende que a peça chegou como esperado e o prazo de
> contestar passa. **Antes a baixa encerrava sozinha.** Quem completa a última
> das três (baixa, "Já revisei", resposta da revisão) encerra, pelo
> `talvezEncerrarML`; a baixa que chega antes deixa na história o que falta.
> O **"Revisar no ML até"** (`revisar_ate`, opcional, na chegada ou no editar)
> dá cor e ordem ao ML devolve, com a régua do `config`; sem ele, sem cor, como
> antes, e com o "Já revisei" o prazo está cumprido.
>
> ⚠️ **A REVISÃO NO ML PEDE O VALOR, A REPUTAÇÃO OU OS DOIS** (dono,
> 03/11/2026: *"temos que ir até o final com a solicitação do ML para revisar e
> nos reembolsar … ou tirar a nossa reputação que foi afetada"*).
> `revisao_pede` = `valor` · `reputacao` · `ambos`; ausente é `valor` (o pedido
> de antes), vazio é recusado. A resposta é "atendeu" ou "negou"; pedida só a
> reputação, valor devolvido é recusado. **Pedida e sem resposta, o caso não
> fecha.**

> ⚠️ **O CASO DIZ O QUE FALTA PARA ENCERRAR, E A BAIXA SE DÁ DENTRO DELE**
> (03/11/2026, o caso #20 de novo: parado em "Já revisei no ML" com
> `baixado = 0`, e a tela não dizia que faltava a baixa). Com a revisão ligada,
> a lista e o caso mostram *"para encerrar falta: dar a baixa · marcar 'Já
> revisei' no ML · resposta da revisão no ML"* — o `falta` do `situacao`, com o
> `dev_baixado` lido pelo `comBaixa`. **A baixa se dá no próprio caso**
> (decisão do dono): reputação, motivo do caso já marcado e "Dar baixa", pela
> **mesma** rota e chave da aba Baixa (`POST /api/devolucao/baixa`,
> `devolucao.baixar`); a aba Baixa fica para a revisão sem caso.
>
> ⚠️ **A ETIQUETA DE DEVOLUÇÃO SÓ TRAZ O PACK ID IMPRESSO.** O código de barras
> e o QR são o mesmo número de envio (`48323653161`), que o ML acha na busca e
> o PCP não conhece; a venda aparece só em texto, *"Pack ID 2000015571773263"*.
> Por isso: o Edvaldo pode **digitar os últimos 5 a 10 números** do Pack ID
> (4 é NF; 11 é o próprio código da etiqueta) e o bipe acha o caso — só se UM
> caso aberto bate; com dois, os dois aparecem para ele tocar, sem escolha
> sozinha. A lista de esperadas mostra a venda e o pack com os finais em
> destaque. E ao ligar, o número bipado vai para `etiqueta_devolucao` no caso:
> bipar de novo acha, a busca acha, e o botão **"Abrir esta devolução no ML ↗"**
> leva à busca do ML com ele. Os finais digitados e a venda bipada **não**
> viram etiqueta de devolução.

> ⚠️ **A REVISÃO LIGADA À PEÇA ERRADA SE DESLIGA, E A BAIXA DELA SAI JUNTO**
> (AJUSTE de 03/11/2026, decisão do dono "a": *"temos mais de 3 persianas de
> 150x150 cinza"*). No caso, o bloco **"A peça revisada"** mostra a etiqueta
> bipada, a hora, a triagem e a observação, com o **"Conferir no ML ↗"** — a
> etiqueta digitada na busca do ML diz de qual venda a peça é. **"↩ Esta não é
> a peça certa — desligar"** pede motivo (400 sem ele) e é de
> `devolucao.acompanhar` (`desligarRevisao`): o caso fica sem revisão, volta a
> **"Chegou"** (a chegada continua), **reabre** se tinha encerrado por ela
> (`revisado_ml`) e perde a etiqueta de devolução que veio daquela peça. **A
> baixa dada naquela peça é desfeita** (`baixado=0`, sem reputação nem
> motivo): eles vieram do caso errado; ela volta para a Baixa sem caso e
> recebe a baixa certa quando for ligada ao caso dela. A história guarda o
> que tinha. **O "Já revisei" não se desfaz no ML**: o caso volta a pedi-lo, e
> a história diz para marcar de novo depois de ligar a peça certa. Encerrado
> por decisão de dinheiro (perda, comprador, reembolso) **não** se desliga
> por aqui (409). A lista de revisões soltas mostra cada peça em cartão, com a
> venda do caso em cima para comparar, e a Baixa tem o mesmo "Conferir no ML".
>
> **O bloco "Baixa da devolução" do caso diz quando e por quem** (*"Baixa dada
> em 04/11 às 15:20, por Renato"*, fase 1 da `ACESSO-POR-TELA-E-NIVEL`).
>
> ✅ **NO AR E CONFERIDO EM 03/11/2026** (PRs #259 e #260): o dono fez o
> deploy e percorreu o roteiro na tela — a baixa dentro do caso encerrando o
> "ML devolve", o "falta para encerrar", a peça revisada com o "Conferir no
> ML ↗", o desligar com motivo (a baixa desfeita, o caso reaberto em
> "Chegou"), a peça certa ligada nos cartões, a baixa e o "Já revisei" de novo
> encerrando, e a peça errada de volta na Baixa sem caso — e disse *"bateu
> tudo"*.

> ⚠️ **SEM PACK ID NA ETIQUETA, O EDVALDO ACHA O CASO PELO REMETENTE**
> (AJUSTE de 03/11/2026). Nem toda etiqueta de devolução traz o Pack ID, e o
> ML não mostra antes da chegada o número do código de barras — não há o que
> colar no caso. Mas toda etiqueta traz o **remetente**: o comprador (às vezes
> pelo apelido, *"Conchy Bermudez"*; o nome do ML vem em pé, na lateral) e a
> **cidade**. Por isso a lista "Devolução esperada com este SKU?" mostra em
> letra grande o **nome do comprador e a cidade** (`esperadas` devolve
> `cidade`, da venda ligada ao caso; sem venda no sistema, "cidade não
> registrada"), e com dois casos ou mais aparece **"Filtrar pelo nome ou cidade
> do remetente"** — sem acento e sem maiúscula, palavra a palavra. **Quem
> escolhe continua sendo ele**: o sistema não liga sozinho pelo nome, porque o
> apelido e o nome do ML nem sempre batem.
>
> ✅ **NO AR E CONFERIDO EM 04/11/2026** (PR #265): o dono fez o deploy e
> conferiu na tela do Edvaldo o nome e a cidade do comprador em letra grande e
> o filtro pelo remetente com mais de um caso do mesmo SKU — e disse *"bateu
> tudo"*.

> ⚠️ **TODO CASO ABERTO DIZ O PRÓXIMO PASSO, DE QUEM É A VEZ E ATÉ QUANDO**
> (spec `docs/arquivo/DEVOLUCOES-PROXIMO-PASSO.md`, fases 1 a 3, 04/11/2026, dono: *"quando
> ele abre o caso, não está claro qual é o próximo passo que ele precisa
> dar"*). `devcaso_dominio.proximoPasso` é o **dono único**: o passo é
> **calculado** do que já está gravado (etapa, prazos, última tentativa de
> coleta, documentos, aviso ao ML, revisão, baixa, situação do valor), nunca
> gravado nem digitado. A lista e o caso leem dali; a tela só desenha.
> - **O passo não muda regra nenhuma.** Etapas, prazos, permissões e o que
>   encerra um caso continuam como acima. O sistema não dá o passo sozinho:
>   o cartão aponta o bloco do caso que já tem o botão ("Ir para a ação ↓").
> - **A ordem é o mapa da §3 da spec, a primeira linha que bate.** No "nós
>   coletamos", o prazo **vencido** vem em cima de tudo (vez do dinheiro:
>   prazo novo ou perda); depois pedir a coleta, confirmar a data, remarcar
>   depois do "não achou o cliente", mandar o comprovante (com a lista do que
>   falta anexar), esperar a coleta, ligar quando a data passou, acompanhar a
>   entrega, revisar, avisar o ML, pedir o valor, esperar o ML e a baixa do
>   reembolso. No "ML devolve": o "revisar no ML até" vencido, esperar a peça,
>   revisar, a baixa, o "Já revisei" e a resposta da revisão.
> - **O "parado" (`devol_parado_dias`) devolve a vez para nós**: a caixa a
>   caminho, o valor do ML pedido e a revisão pedida, parados, viram *"Cobrar
>   a transportadora / o ML"*.
> - ⚠️ **NENHUM NÚMERO EM REAIS NO PASSO** — ele vai a quem só acompanha. O
>   teste varre as frases e as chaves do `proximo`.
> - **A lista são dois grupos dentro de cada card**: *esperando a gente*
>   (nós, o dinheiro, quem recebe a peça) em cima, na ordem do prazo, e
>   **"Esperando outros (N)"** (transportadora, ML) embaixo, **recolhido**; o
>   aberto à mão sobrevive ao redesenho de 30 s. Cada linha ganha *"→ passo"*.
>
> ⚠️ **O RESPONSÁVEL É UMA PESSOA DO PCP, COM O "MEUS CASOS"** (fase 3 🔴,
> decisão do dono, linha em `docs/DECISOES.md`). `devolucao_caso.responsavel_id`
> e `responsavel_nome` (retrato, como o `revisao.usuario_nome`), no `CREATE` e
> no `ALTER` (§17). A escolha é entre as pessoas **ativas com
> `devolucao.lancar` ou `devolucao.acompanhar`** (`GET
> /api/devolucao-casos/responsaveis`, só id e nome, e quem está logado); fora
> disso, 400. Vazio de propósito tira a pessoa. **O texto livre de antes
> (`responsavel`) não é apagado nem convertido**: aparece até alguém escolher a
> pessoa, e o caso mostra *"antes, escrito à mão"*. O **"Meus casos"** filtra
> pelo `responsavel_id` da pessoa logada; quem não tem caso vê a lista inteira,
> e a tela diz. **Lançar caso novo continua sendo `devolucao.lancar`**, que já
> é separada e se dá pela tela de Acessos (decisão do dono, 04/11/2026).
>
> ✅ **NO AR E CONFERIDO EM 04/11/2026** (PR #270): o dono fez o backup, o
> deploy e o teste de segurança (telas 302, API 401, `/login` 200, inclusive
> `/api/devolucao-casos/responsaveis`) e percorreu o roteiro na tela — o
> próximo passo de cada etapa e o "Ir para a ação ↓", o "Esperando outros"
> recolhido, a escolha do responsável e o "Meus casos", e o texto escrito à
> mão dos casos antigos aparecendo — e disse *"bateu tudo … ficou muito
> bom"*. A spec foi para `docs/arquivo/`. ⚠️ **AINDA NÃO PROVADO:** o passo
> acompanhando um caso de verdade do lançamento ao reembolso (as linhas do
> mapa que só aparecem com o tempo: o "parado" devolvendo a vez, a coleta de
> data passada, o valor do ML pedido há dias). Prova que não foi feita se
> escreve como não feita.

> ⚠️ **O LANÇAMENTO EXIGE O QUE NÃO PODE FALTAR** (decisão do dono, 04/11/2026,
> linha em `docs/DECISOES.md`: *"o local do cadastro do caso é o lugar
> principal para concentrar todas as informações"*). Nos **dois tipos**, além
> do que já era obrigatório (tipo, venda/pack/NF, prazo do comprovante no "nós
> coletamos" e o "via publicidade?"), o lançamento recusa (400) sem **motivo,
> SKU, comprador, responsável e link da conversa no ML**.
> - **A recusa é UMA e diz TODOS os que faltam** (*"Para lançar, falta: motivo ·
>   link da conversa."*), com a lista em `faltam`; a tela marca cada campo e o
>   digitado fica. Quem recusa é o servidor (`devcaso_dominio.lancar`), não a tela.
> - **O SKU e o comprador que vêm da venda no sistema contam**: a obrigação pesa
>   na devolução antiga, cuja venda não está no PCP.
> - **O responsável conta pela pessoa** (`responsavel_id`): o texto escrito à mão
>   de antes não alimenta o "Meus casos" e não vale.
> - **Os casos que já existem não são cobrados nem mudados**: ganham o chip
>   âmbar **"falta: …"** na lista e no caso (`falta_lancamento`, de
>   `devcaso_dominio.faltaLancamento`, dono único), que some quando o caso é
>   completado pelo "Salvar alterações". O encerrado não cobra nada.
> - **Fica opcional de propósito** o que muitas vezes ainda não se sabe ao lançar
>   — CEP, transportadora, data agendada, custo, valores, mensagem e observação:
>   obrigar faria inventar valor ou deixar de lançar (#6).
> - O `lancar_casos_iniciais.js` é o único que lança sem eles
>   (`semObrigatorios`), como já lançava sem a publicidade.
> - **Editar e apagar um desses campos depois continua permitido**; o chip
>   passa a acusar.

> ⚠️ **"CASOS DE:" E O DESEMPENHO POR RESPONSÁVEL** (spec
> `docs/arquivo/DEVOLUCOES-DESEMPENHO.md`, 04/11/2026, dono: *"ver os casos que estão para o
> Renato e se ele está fazendo as tarefas dentro do prazo"*). Nenhuma regra,
> permissão ou schema novo: só leitura do que está gravado.
> - **"Casos de: Todos · Eu · [pessoas] · Sem responsável"** substituiu o botão
>   "Meus casos" ("Eu" é o de antes). O quadro **"Por responsável"** dos casos
>   abertos (casos, esperando a gente, vencidos, vencem hoje/amanhã, parados)
>   sai do `devcaso_dominio.resumoPorResponsavel`, sobre as **mesmas** linhas da
>   lista (`listar().por_responsavel`). A tela não conta (#12).
> - **A aba "Desempenho"** (`devcaso_dominio.desempenho`, `GET
>   /api/devolucao-casos/desempenho?mes=`) mostra os casos **encerrados** no mês
>   por responsável. **O caso conta para o responsável**, não para quem clicou
>   (decisão do dono, linha em `docs/DECISOES.md`). O prazo cumprido é chegar à
>   etapa que o cumpre até o fim do dia do **prazo final** (o prorrogado conta
>   pelo novo, e à parte); fechar como perda sem chegar é vencido. O tempo é a
>   **mediana**, com o maior ao lado — a média deixaria um caso de 60 dias
>   esconder os outros. "Vezes parado" são os intervalos entre dois "andar"
>   (`ANDAM`) que chegaram ao `devol_parado_dias`. Sem prazo decidido é "—",
>   nunca "0 de 0". **Nenhum valor em reais.**
> - **Conta daqui para frente**: o nome escrito à mão dos casos antigos não é
>   pessoa e vai para **"Sem responsável"**, sem chute.
>
> ✅ **NO AR E CONFERIDO EM 04/11/2026** (PR #275): o dono fez o deploy e o
> teste de segurança (telas 302, API 401, `/login` 200, inclusive
> `/api/devolucao-casos/desempenho`) e conferiu na tela o "Casos de: Renato",
> o clique no quadro "Por responsável" filtrando e a aba Desempenho — e disse
> *"bateu tudo"*. A spec foi para `docs/arquivo/`. ⚠️ **AINDA NÃO PROVADO:**
> o primeiro mês com casos encerrados que tenham responsável escolhido (os
> números do Desempenho com dado real), um prazo prorrogado contando pelo novo
> e um caso parado entrando em "vezes parado". Prova que não foi feita se
> escreve como não feita.

> ⚠️ **TODO EVENTO DO CASO GRAVA QUEM FEZ, PELO ID (05/11/2026)** — fase 5 da
> `QUEM-FEZ-E-REVISAO`. Até aqui o id só entrava no clique de etapa (era o que o
> desfazer precisava); agora o `evento()` do `devcaso_dominio` grava `usuario_id`
> ao lado do nome em toda linha, e o caso ganhou `criado_por_id` e
> `encerrado_por_id` (a reabertura limpa o segundo), a coleta e o anexo o
> `usuario_id`. **Sem login, as 29 escritas são 401** (24 até o envio de item faltante) — uma porta só, o `post` do
> `devcaso_route.js`. O caso e o evento de antes ficam sem id: não se inventa.

> ⚠️ **O TERCEIRO TIPO: "ENVIAR ITEM FALTANTE" (`tipo='envio'`, 06/11/2026)** —
> spec `docs/arquivo/ITEM-FALTANTE.md`, as três fases numa entrega só, cinco linhas
> em `docs/DECISOES.md`. O kit de instalação que faltou na caixa: é o **único
> tipo em que a peça SAI** da fábrica. Mesma tela (a terceira lista, entre
> "Nós coletamos" e "ML devolve"), mesmo dono (`devcaso_dominio.js`), mesma
> história, anexos, parado, próximo passo, responsável e desfazer. O que parece
> bug e não é:
>
> - **A origem é obrigatória, e vazio não conta como nenhuma das duas**
>   (`origem` = `ml` · `fora_ml`). No ML o prazo do ML é obrigatório e **pinta o
>   caso até encerrar** (decisão do dono no plano: o ML só fecha a reclamação
>   com a confirmação do comprador); no WhatsApp o servidor calcula o **"sair
>   até"** — o fim do N-ésimo dia útil, seg a sex (`config.envio_fora_ml_dias_uteis=1`)
>   — e ele só vale até ENVIADO. **Feriado conta como dia útil**: a única régua
>   com feriado é a do sob medida, no outro banco, e não foi ligada.
> - **O vencido não encerra sozinho** (R7), e o envio também não tem "perda":
>   perda, devolver ao comprador, reembolso e "a caixa chegou" recusam o envio.
> - **Os obrigatórios do envio:** motivo (nasce "Falta de kit"), item (nasce
>   "Kit de instalação"), SKU, comprador, responsável e "via publicidade?". O
>   **link da conversa só na origem ML** — no WhatsApp não há conversa no ML.
> - **Um envio aberto por venda (409), mas envio e devolução da mesma venda
>   NÃO se barram: avisam**, nos dois sentidos (`abertoDaVenda(db, venda, tipo)`
>   olha o grupo). A devolução com envio aberto na venda passou a ser aceita.
> - **ENVIADO tem porta própria** (`POST …/enviar`) e exige transportadora
>   **ativa**, rastreio e **frete > 0**: **frete vazio não é zero**, e zero
>   digitado é recusado — envio de graça seria `REGRA` nova. A mesma porta
>   corrige depois, e a história diz "frete lançado / trocado", **nunca o
>   número** (o número vai à auditoria). O `custo_envio` está na lista
>   `DINHEIRO`: viaja a quem tem `devolucao.valores` (ou o dinheiro, §23), e o
>   **frete total do mês** só com `devolucao.dinheiro`.
> - **"ML avisado" só existe na origem ML** (sem ele na trilha do WhatsApp) e
>   pede o anexo `print_ml`, pela rota `aviso-ml` de sempre. Depois do último
>   aviso o caso vai **sozinho** a "Aguardando confirmação" (evento `auto`, que
>   não é "andar"); no WhatsApp o desfazer do "Comprador avisado" volta as duas.
> - **"Cobrei a confirmação" não zera o parado** — o parado mede a etapa, não o
>   esforço — e o parado vale também em "aguardando confirmação".
> - **"Afetou a reputação?" vazio não é "não"**: sem resposta, "Comprador
>   confirmou" e "Entregue sem confirmação" recusam (400, `faltam`). Não é
>   dinheiro: todo mundo que abre o caso vê.
> - **"Entregue sem confirmação" é exceção**: `devolucao.dinheiro` (rota e
>   handler), só a partir de "aguardando", com o `print_rastreio` e a
>   reputação; o relatório conta à parte.
> - **O envio NÃO MEXE NO ESTOQUE** (decisão do dono): nenhuma escrita do tipo
>   toca em `skus`, `componente`, `fila` ou `montagem` — há teste contando antes
>   e depois.
> - **"Quem trabalhou nesta venda" mostra só o que o sistema prova:** quem
>   imprimiu, quem conferiu, quem pôs no carro e a saída — e a saída é **a
>   porta** (`lote.saiu_por` é coleta/agência, não pessoa), a data e quem
>   **fechou a saída** (`saida.fechado_por`; na agência, também quem levou).
>   ⚠️ **QUEM EMBALOU NÃO APARECE, e não é esquecimento:** a embalagem soma
>   estoque por SKU e não se liga a venda nenhuma (§4) — o nome seria um chute
>   entre todos que embalaram aquele SKU, a armadilha #10. O `rastroDaVenda`
>   nunca lê a `montagem`, e há teste travando. Venda fora do `lote`: "a venda
>   não está no sistema" (o vínculo é bônus, §9).
> - **O Edvaldo não vê o envio** (bipe, finais do pack, "esperadas", revisões
>   soltas, ligar): a peça não volta. O envio não troca de tipo; a origem se
>   troca só antes de ENVIADO.
> - **Na tela, o campo do frete (`evFrete`) e os da origem são de ação com
>   botão próprio**, como o prazo novo: não entram no "Salvar alterações". O
>   item (`eItem`) entra.
>
> ✅ **NO AR E CONFERIDO EM 06/11/2026** (PR #299): o dono fez o backup, o
> deploy e o teste de segurança e percorreu o roteiro na tela — o caso de
> WhatsApp com o "sair até", o envio recusado sem frete e aceito com ele, o
> aviso ao ML com o print, a cobrança, a reputação para encerrar, "Quem
> trabalhou nesta venda" e o relatório do mês — e disse *"bateu tudo"*. A spec
> foi para `docs/arquivo/`. ⚠️ **AINDA NÃO PROVADO:** um caso real levado até
> o comprador confirmar, o primeiro "entregue sem confirmação" de verdade e o
> frete do mês no relatório com dado real. Prova que não foi feita se escreve
> como não feita.

**Rode `node teste_devolucao_casos.js` (1104 casos) — e, na tela, `node teste_devolucao_casos_tela.js` (247) — ao mexer no
`devcaso_dominio.js`, no `devcaso_route.js`, no bipe ou na baixa do
`dev_route.js`, ou nas listas de motivos e documentos do `cad_route.js`** —
e `node teste_devolucao.js` (48), que tem que passar sem mudar o esperado. Os
defeitos reintroduzidos um a um (cada um reprova pelo menos um caso): a lista
pela data de lançamento, o original sobrescrito, o acréscimo sem a marca, o
vencido sem cor, o "nós coletamos" encerrando na baixa, a resposta sem caso
ganhando chave, a sugestão de quem só falhou, a segunda ida com custo zero, a
etapa ③ sem a trava, devolver sem a foto, o valor vazando pelo fio, o
relatório contando duas vezes, a auditoria sem amortecer e o reembolso sem
revisão. Na permissão, `node teste_acesso.js`; na pasta, `node
teste_caminhos.js`.

**Ferramenta:** `node lancar_casos_iniciais.js` (simula) e `--aplicar` lançam
os 6 casos da tabela de 29/10/2026, com backup antes e sem duplicar. O SKU
da tabela não tem o `BK`: o script usa o do `lote` e, sem a venda no sistema,
grava o texto como veio com *"conferir"* na observação.

> ✅ **NO AR E CONFERIDO EM 03/11/2026** (PRs #250 e #251): o dono fez o
> deploy (telas 302, API 401, `/login` 200, inclusive `/devolucoes` e
> `/api/devolucao/abas`) e conferiu na tela:
> - a simulação do `lancar_casos_iniciais.js` achou **as 6 vendas no sistema**,
>   todas com o SKU do cadastro (nenhuma para conferir), e os casos #1 a #6
>   estão gravados; a rodada seguinte do `--aplicar` **pulou os seis** — não
>   duplicar está provado com dado real;
> - as **cores do prazo** bateram nos seis (7336 vence hoje em vermelho, 8040 e
>   7451 com 1 dia em vermelho, 7245 em âmbar, 8271 e 7675 sem cor);
> - o "Devoluções" do rodapé leva a Em andamento com a faixa de abas, e a aba
>   **Baixa** abre o Admin na aba Devoluções.
>
> ✅ **OS AJUSTES DE 03/11/2026 ESTÃO NO AR E CONFERIDOS** (PRs #254, #255 e
> #256, num deploy só): o dono fez o backup, o deploy e o teste de segurança
> (telas 302, API 401, `/login` 200) e percorreu o roteiro na tela — o
> lançamento com "Reclamação aberta em" e "Coletar até", o chip dizendo qual
> prazo corre, a abertura preenchida nos 6 casos antigos, quem só acompanha
> vendo e salvando os valores sem os botões da baixa, e a permissão do
> dinheiro dada pela tela de Acessos — e disse *"bateu tudo"*.
>
> ⚠️ **AINDA NÃO PROVADO:** o Renato acompanhando um caso até o fim (coleta,
> documentos, chegada, reembolso); a primeira caixa bipada pelo Edvaldo
> mostrando a tarja e ligando o caso; o aviso da coleta agendada depois do
> prazo e o do custo acima do limite do frete com um caso de verdade; e a
> revisão do frete do "ML devolve" respondida pelo ML. Prova que não foi feita
> se escreve como não feita.

---

## 10. Autenticação e permissões

`auth.js` implementa: PIN de **6 dígitos** (desde 21/10/2026) com hash `scrypt` + salt individual, cookie
de sessão assinado com HMAC-SHA256, permissões por **área** (não por cargo fixo).

Fluxo de login desenhado para tablet: grade de nomes → teclado numérico → entra.

### ⚠️ O PIN TEM 6 DÍGITOS, E QUEM TEM 4 TROCA NO PRÓXIMO USO (21/10/2026)

Fase 5-A da spec `ACESSOS-UNIFICADOS`, antes de o time inteiro (~20 logins) ser
cadastrado. Pessoa nova e PIN trocado no `/acessos` só com **6 números**
(`POST /api/usuarios` recusa com 400 dizendo isso); quem ainda entra com 4 cria o
de 6 pela própria tela de login (`POST /api/auth/trocar-pin`).

> ⚠️ **A TROCA É COBRADA NO USO, E NÃO SÓ NO LOGIN.** A sessão durava **1 ano** (até a
> fase 2 da LOGIN-PESSOAL, 18/12/2026: hoje ela cai no corte diário e sem uso), e
> os tablets da bancada quase nunca passam pela tela de PIN: "troca no próximo
> login" deixaria a bancada um ano com o PIN curto. Enquanto `usuarios.pin_curto`
> for 1, a sessão — **inclusive a que já estava aberta** — só alcança o login e a
> troca: tela vai para `/login?trocar=1&r=<a tela>`, API responde 403
> `trocar_pin`, e isso vale no `/sobmedida` também (a checagem fica **antes** do
> desvio do sob medida no `auth.js`). Depois da troca a pessoa volta à tela onde
> estava, e a mesma sessão segue valendo.

> ⚠️ **`pin_curto` É COLUNA PORQUE O HASH NÃO DIZ O TAMANHO DO PIN.** Quem já
> estava no banco nasce com 1, porque até 21/10/2026 todo PIN era de 4. Ela só
> vira 0 quando um PIN de 6 é gravado — pela troca ou pelo `/acessos`. O
> Administrador / 1234 de instalação nova nasce com 1 e cai na troca.

> ⚠️ **A TROCA PEDE O PIN DE HOJE**, e o PIN de hoje errado conta na **mesma
> trava** do login (5 erros, 1 minuto). Sem isso, qualquer pessoa que passasse
> por um tablet logado trocaria o PIN de quem está na sessão, e a rota viraria a
> porta para chutar PIN.

> ⚠️ **A TELA DE LOGIN NÃO SABE O TAMANHO DO PIN DE CADA PESSOA.** Quem tem 6
> entra sozinho no sexto dígito; quem ainda tem 4 toca **OK**. Contar à tela o
> tamanho do PIN de cada nome seria dizer a quem chuta quem ainda tem 4.

> ⚠️ **PIN fora do formato no `/acessos` é RECUSADO, e não ignorado.** Até aqui
> um PIN de 3 dígitos na edição de uma pessoa era descartado em silêncio e a tela
> dizia "salvo" — a pessoa saía achando que o PIN tinha mudado.

### ⚠️ A ENTRADA E A SAÍDA DO LOGIN FICAM REGISTRADAS (05/11/2026)

Fase 6 da spec `QUEM-FEZ-E-REVISAO` (linha em `docs/DECISOES.md`). O `auth.js`
é o dono das duas tabelas:

| Tabela | Uma linha por | O que guarda |
|---|---|---|
| `sessao` | login | quem, `entrou_em`, `saiu_em`, `como_saiu` (`logout`, `bloqueado`, `expirou`), IP e aparelho |
| `sessao_evento` | coisa que acontece | `login`, `logout`, `troca_setor` (com o destino), `troca_pin`, `bloqueado`, `expirou` |

> ⚠️ **O COOKIE PASSOU A LEVAR O NÚMERO DA SESSÃO (`{id, s}`), E O DE ANTES
> CONTINUA VALENDO.** A sessão durava 1 ano (até a fase 2 da LOGIN-PESSOAL, que o
> derruba no primeiro corte depois do deploy) e os tablets quase nunca passavam pela
> tela de PIN: rejeitar o cookie só com o id deslogaria a fábrica inteira no
> deploy. O que esse cookie faz vira evento com quem e quando, **sem
> `sessao_id`** — o passado não se reconstrói. O número não vai para a tela (não
> entra no `/api/auth/eu`).
>
> ⚠️ **NINGUÉM AVISA O SERVIDOR QUANDO O COOKIE VENCE.** A sessão aberta há mais
> de 365 dias fecha como `expirou` no boot e a cada login. A de quem foi
> **bloqueado** no cadastro fecha como `bloqueado` no primeiro pedido que chega
> com ela — uma vez só, não a cada pedido.
>
> ⚠️ **A TROCA DE SETOR É UM AVISO DA TELA** (`POST /api/auth/setor`, `para` =
> `padrao` ou `sobmedida`): a `/setor` e os dois atalhos da barra ("Sob medida →",
> "Medida padrão →") avisam ao clicar, com `keepalive`, e seguem o link. Sem
> sessão é 401; destino fora da lista é 400. A rota é do portão (`/api/auth/*`),
> como o logout: não tem chave.
>
> ⚠️ **AS DUAS TABELAS FICAM FORA DO MODO TESTE**, de propósito: o login feito com
> o modo ligado é um login de verdade. Registrar nunca derruba o login — um erro
> ali vai para o log, e a pessoa entra do mesmo jeito.
>
> ⚠️ ~~**SAIR NÃO INVALIDA O COOKIE NO SERVIDOR**~~ — **desde a fase 3 da
> `LOGIN-PESSOAL` (19/12/2026) invalida**: o cookie só vale com a sessão dele
> aberta (bloco "UMA SESSÃO POR PESSOA", abaixo).

### ⚠️ CADA UM TROCA O PRÓPRIO PIN, E A TROCA DERRUBA OS OUTROS APARELHOS (26/11/2026)

Spec `docs/arquivo/LOGIN-PESSOAL.md`, fase 1 (no ar desde 12/12/2026, no deploy do PR #388; ainda não
provado com dado real: a primeira troca de PIN derrubando os outros aparelhos); duas linhas em
`docs/DECISOES.md`. O caso: uma pessoa imprimia as etiquetas com o próprio login e
conferia na 202 com o login de outra, e a R-SEG-01 virava uma pessoa só.

- **"Trocar meu PIN"** na barra de sessão das duas operações leva a `/login?trocar=1&r=…`:
  o PIN de hoje (na mesma trava de 5 erros), o novo duas vezes, e volta à tela. O PIN novo
  igual ao de hoje é recusado (400, e a tela avisa antes). "Cancelar e voltar" não desloga.
- ⚠️ **TROCAR O PIN DERRUBA TODA OUTRA SESSÃO DA PESSOA, ABERTA OU JÁ FECHADA**: cada linha
  dela em `sessao` (menos a de onde trocou) ganha `derrubada=1`, e o cookie dela deixa de
  valer — inclusive o da sessão que tinha caído pelo bloqueio ou pelo "Sair" (③ REVISÃO:
  reativar e zerar o PIN fazia o tablet do bloqueio voltar). As abertas fecham como
  `troca_pin`. **O cookie de antes, sem número de sessão, cai quando
  `usuarios.pin_trocado_em` tem data** — e só então: quem nunca trocou o PIN depois do
  deploy continua como estava. A troca pelo cookie de antes devolve um cookie com número.
- ⚠️ **O PIN ZERADO PELO ADMINISTRADOR NA 901 TAMBÉM DERRUBA** (`pin_zerado`), todas as
  sessões da pessoa (decisão do dono, 26/11/2026). Editar só o nome não derruba ninguém.
- ⚠️ **O PRÓPRIO PIN NÃO SE TROCA NA 901** (400, antes de gravar qualquer campo, mandando
  ao "Trocar meu PIN"; decisão do dono, 26/11/2026): a 901 não pede o PIN de hoje, e quem
  pegasse o computador aberto trocaria o PIN do administrador e o derrubaria de todo
  aparelho. Editar o próprio nome continua livre.
- ⚠️ **A TROCA E A DERRUBADA SÃO UMA TRANSAÇÃO** (`trocarPinEDerrubar`): se derrubar falha,
  o PIN não muda e a rota responde 500 — a tela nunca diz "os outros aparelhos foram
  desconectados" sem que tenham sido.
- ⚠️ ~~**A sessão fechada pelo "Sair" (sem troca de PIN) continua valendo como antes**~~ —
  **desde a fase 3 não vale mais** (bloco "UMA SESSÃO POR PESSOA"). O `r` da tela de PIN só leva a um caminho deste
  sistema (uma barra só no começo).
- `usuarios.pin_trocado_em` e `sessao.derrubada` estão no `CREATE` e no `ALTER` guardado
  do `auth.js`, no fim (§17).

**Rode `node teste_login.js` (309) ao mexer na sessão, no logout, na troca de PIN ou na `/setor`.**
Doze defeitos foram reintroduzidos um a um, e cada um reprova.

### ⚠️ A SESSÃO CAI TODO DIA NO CORTE E DEPOIS DE 15 MINUTOS SEM USO (18/12/2026)

Spec `docs/arquivo/LOGIN-PESSOAL.md`, fase 2 (R-LOG-02 e R-LOG-03); linha em `docs/DECISOES.md`.
O tablet não fica mais aberto no nome de ninguém: a pessoa entra de novo com o PIN e volta
à tela onde estava (o `r` do login). O que parece bug e não é:

- **O corte é às 05:00 e os minutos sem uso são 15** (`config.sessao_corte_hora`,
  `config.sessao_inatividade_min`), num card "Sessão" da **906**: quem é nível Admin lê, **só
  o Admin Geral muda** (`@ag`), de 3 a 480 minutos (o aviso de toque sai no máximo um por
  minuto: com 1, a sessão caía com a pessoa mexendo); a hora ou o número impossível é 400
  dizendo qual, e nada grava. O valor gravado impossível vale como o padrão: nunca desliga.
- ⚠️ **A HORA NOVA DO CORTE VALE DO PRÓXIMO CORTE** (③ REVISÃO, `config.sessao_corte_desde`):
  mudar às 14:00 o corte para 13:00 não derruba quem está dentro agora — derrubaria o turno
  inteiro. O corte na hora nova só derruba se aconteceu depois do deploy **e** depois da última
  troca da hora. ⚠️ **E o corte da hora antiga que já aconteceu continua valendo**
  (`config.sessao_corte_anterior`, gravado na troca; 2ª rodada): sem ele, a sessão que devia
  ter caído às 05:00 e não recebeu pedido desde então — e o cookie sem número — voltava a valer
  até o próximo corte na hora nova.
- ⚠️ **"USO" É O QUE A PESSOA FAZ, E NÃO O QUE A TELA FAZ SOZINHA**: conta toda escrita
  (bipe, salvar — o portão do `auth.js` grava `sessao.ultima_acao`) e o aviso de toque,
  tecla ou bipe da tela (`POST /api/auth/ativo`, no máximo um por minuto). A leitura que a
  tela faz a cada poucos segundos **não** segura a sessão — senão o tablet esquecido nunca
  cairia. A troca de tela pelo menu é um toque, e conta.
- ⚠️ **A SESSÃO QUE CAIU NÃO VOLTA**: a linha fecha UMA vez como `inativo` ou `corte_diario`,
  marcada `derrubada=1` (a mesma marca da troca de PIN). O bipe que chega depois é 401 e
  **não grava**; a API responde `sessao_caiu`, a tela vai a `/login?r=…&caiu=…` (nas duas
  operações: o `auth.js` responde antes do portão do sob medida) e a tela de PIN explica o
  motivo e pede para **bipar de novo depois de entrar**. A revisão ou a embalagem em
  andamento recomeça (o cronômetro é da tela).
- **`public/sessao_aviso.js`**, carregado pelos dois `nav.js` (como o `pendencias_aviso.js`):
  manda o aviso de toque, mostra *"Sua sessão vai encerrar em 1 minuto sem uso"* e leva ao PIN
  quando a resposta é "não logado". A contagem usa os segundos que o servidor diz que faltam
  (`/api/auth/eu` → `sessao_uso.restam_seg`), nunca o relógio do aparelho.
- ⚠️ **NINGUÉM CAI NA HORA DO DEPLOY** (`config.sessao_regra_desde`, gravada uma vez): o login
  aberto antes dela — com número de sessão ou o cookie de antes, sem número — vale até o
  **primeiro corte depois do deploy** e não cai por falta de uso. Depois disso, todo login é
  novo e segue as duas regras. ⚠️ **O cookie sem número cai nesse corte para todo mundo, marcado
  ou não** (não tem linha onde contar o uso), e o login de antes do deploy de quem só "não cai
  no corte" cai por falta de uso contada desde o deploy (③ REVISÃO: senão ficava aberto para
  sempre).
- ⚠️ **AS DUAS MARCAS DE QUEM NÃO CAI SÃO POR PESSOA, NA 901** (decisão do dono, 18/12/2026,
  no lugar do "sem uso só no tablet" da P2: o servidor não distingue tablet de computador):
  `usuarios.sessao_sem_corte` e `sessao_sem_inativo`, caixinhas "Sessão" na ficha, que **só o
  Admin Geral marca** (`POST /api/acesso/usuario/:id/sessao`, com o antes e o depois na
  auditoria; campo ausente fica; para quem não é Admin Geral as caixinhas aparecem travadas).
  Nascem desmarcadas para todo mundo. A TV ("Painel da
  fábrica", só com ver o painel) ganha as duas; o dono decide se marca a segunda no dele.
- ⚠️ **O RELÓGIO DA SESSÃO É O `relogio.js`** (a sessão nasce com a hora dele): teste que pula
  dias com o relógio de teste e entra pelo PIN marca as pessoas dele com as duas marcas
  (o `teste_regras_estoque.js` faz isso), senão elas caem no corte.
- ⚠️ **OS DOIS NÚMEROS NÃO ESTÃO NO `ONDE` DO `parametros_onde.js`, de propósito**: valem em
  todas as telas das duas operações, e o card da 906 escreve isso no lugar do "vale na …".
- As colunas novas (`usuarios.sessao_sem_corte`, `sessao_sem_inativo`, `sessao.ultima_acao`)
  estão no `CREATE` e no `ALTER` guardado do `auth.js`, no fim (§17); o `acesso.js` repete o
  ALTER das marcas, como o do nível.

**Depois do deploy, recarregue os tablets** (o aviso de toque mora no `nav.js`: a página em
cache não avisa, e o tablet em uso cairia com 15 minutos), e **antes da primeira madrugada**
crie na 901 a pessoa "Painel da fábrica", marque as duas caixinhas e entre com ela na TV.
**Rode `node teste_login.js` (309) e `node teste_nivel.js` (115)** ao mexer na sessão, no
`sessao_aviso.js`, no card da 906 ou nas marcas da 901. Nove defeitos foram reintroduzidos um
a um (a leitura contando como uso, a sessão caída voltando, o corte sem olhar o deploy, o login
de antes caindo por falta de uso, as duas marcas ignoradas, a 906 sem conferir o Admin Geral, a
hora impossível clampada, o 401 sem o motivo), e cada um reprova. ✅ **No ar desde 19/12/2026**
(PR #404): o dono fez o deploy e disse *"deu tudo certo no deploy"*. ⚠️ **Ainda não provado com
dado real:** o primeiro corte das 05:00 derrubando os tablets, a TV de pé no login "Painel da
fábrica", e a sessão caindo depois de 15 minutos sem uso na bancada. Prova que não foi feita se
escreve como não feita.

### ⚠️ UMA SESSÃO POR PESSOA: ENTRAR EM OUTRO APARELHO DERRUBA O ANTERIOR (19/12/2026)

Spec `docs/arquivo/LOGIN-PESSOAL.md`, fase 3 (R-LOG-04); linha em `docs/DECISOES.md`. O que
parece bug e não é:

- **Ao entrar, as outras sessões abertas da pessoa fecham como `outro_aparelho`**, marcadas
  `derrubada=1` (`fecharOutras`, no `auth.js`). O aparelho derrubado, no próximo pedido, vai ao
  PIN com *"Seu login foi conectado a outro terminal da empresa às HH:MM. Se não foi você, avise
  o supervisor e troque seu PIN."* (a API responde `sessao_caiu` e `caiu_em`; a tela recebe
  `&as=HH:MM`, e só passa hora nesse formato). O aparelho novo avisa uma vez, na tela de PIN,
  com o botão **"Continuar"** (a resposta do login traz `derrubou: N`); quem entrou com o PIN de
  4 vê o aviso depois da troca.
- ⚠️ **ENTRAR DE NOVO NO MESMO APARELHO NÃO AVISA**: a sessão que o cookie dele carregava (da
  mesma pessoa) fecha calada como `novo_login`. "Mesmo aparelho" é o **mesmo navegador**: o
  Safari e o app da Tela de Início do mesmo iPad guardam cookies separados, e um derruba o outro.
  **E outra pessoa entrar no mesmo aparelho também fecha calada a sessão de quem estava nele**
  (o tablet compartilhado da bancada): ninguém é avisado, porque ninguém foi tirado de outro lugar.
- ⚠️ **A SESSÃO QUE JÁ TINHA CAÍDO pelo corte ou pelos minutos sem uso fecha com o motivo dela**,
  e não conta como outro aparelho: o aviso só sai quando havia mesmo um aparelho em uso.
- ⚠️ **NINGUÉM CAI NO DEPLOY DA FASE 3** (`config.sessao_um_desde`, gravada uma vez; ③ REVISÃO):
  até a fase 2, entrar num aparelho não fechava as outras linhas, e cada pessoa tem linhas velhas
  abertas de tablets onde já nem está — no dia do deploy, antes do primeiro corte depois da fase
  2, elas ainda "valem". A sessão aberta antes do deploy **não conta como outro aparelho até o
  primeiro corte depois dele**: no corte ela cai pelas regras da fase 2 e fecha com o motivo dela;
  a de quem tem as duas marcas de "não cai" passa a contar como outra qualquer (senão o aparelho
  antigo ficaria aberto para sempre).
- ⚠️ **O LOGIN VAI UMA VEZ SÓ** (③ REVISÃO): o 6º dígito manda sozinho, e um Enter ou um OK no
  meio mandava dois logins — o segundo derrubava o primeiro como "outro aparelho", no mesmo
  aparelho. A tela trava o envio (`entrando`) até a resposta.
- ⚠️ **O COOKIE SÓ VALE COM A SESSÃO DELE ABERTA** (muda a regra de antes): a sessão fechada não
  volta a valer, qualquer que seja o motivo — o "Sair", o bloqueio, o outro aparelho, o
  `novo_login`. O tablet de quem foi bloqueado e reativado entra de novo com o PIN.
- ⚠️ **A EXCEÇÃO É POR PESSOA** (`usuarios.varios_aparelhos`, caixinha "pode ficar aberto em mais
  de um aparelho" na ficha da 901), que **só o Admin Geral marca**, com auditoria, pela mesma rota
  das duas marcas da fase 2 (campo ausente fica). Nasce desmarcada para todos — o Lucas marca a
  dele depois do deploy (o sistema não acha a pessoa pelo nome). A marca **não segura** o corte,
  os minutos sem uso nem a troca de PIN. ⚠️ **Duas TVs com o mesmo login "Painel da fábrica" se
  derrubam** sem a marca: ou um login por TV, ou a marca nesse login.
- A coluna está no `CREATE` e no `ALTER` guardado do `auth.js`, no fim (§17), e o `acesso.js`
  repete o ALTER. Falha ao fechar as outras vai ao log e não derruba o login.

**Antes do deploy, rode `node diagnosticar_sessoes.js [--dias N]`** (só lê, copia o banco com
`db.backup()`): lista quem esteve com o login aberto em dois lugares ao mesmo tempo nos últimos 7
dias — quem vai derrubar o outro aparelho depois do deploy. O fim de uma sessão aberta (ou
fechada pelo corte ou pelo uso, que só ganha a hora de saída no próximo pedido) é quando ela
cairia pela fase 2 (o corte, os minutos sem uso, cada um menos para quem tem a marca). ⚠️ **A
sessão de antes da fase 2 não guardava a última ação, e o script não a julga: diz quantas são**
— com a fase 2 no ar desde 19/12/2026, a primeira rodada quase não tem o que julgar; rode de
novo depois de uma semana. ⚠️ O IP é o da fábrica para todo mundo e o
"aparelho" é só o navegador: o script não diz se duas sessões são o mesmo iPad. **Depois do
deploy, recarregue os tablets.** **Rode `node teste_login.js` (309), `node teste_nivel.js` (115)
e `node teste_diagnosticar_sessoes.js` (18)** ao mexer na sessão, no login, na marca da 901 ou
no script. ⚠️ Os testes que entram duas vezes com a mesma pessoa (os blocos 1 a 13 do
`teste_login.js`) dão a ela a marca; a regra se prova no bloco 14, sem a marca. ✅ **No ar desde
19/12/2026** (PR #406): o dono fez o deploy e disse *"deu certo o deploy"*. ⚠️ **Ainda não provado com dado real:** o primeiro aparelho derrubado na bancada com a
hora, e o aviso do aparelho novo.

### ⚠️ O RASTRO DO LOGIN EMPRESTADO NA 904 (21/12/2026)

Spec `docs/arquivo/LOGIN-PESSOAL.md`, fase 4 (R-LOG-05, D-C14); linha em `docs/DECISOES.md`.
Na **904 Relatórios, aba Por pessoa**, só para quem tem `produtividade.nominal` (a mesma
regra dos nomes), o card **"O login emprestado — o rastro"** mostra no período escolhido
os **logins derrubados por outro aparelho** e as **conferências suspeitas**. O que parece
bug e não é:

- ⚠️ **"MESMO APARELHO" É UM NÚMERO NUM COOKIE, E NÃO O IPAD**: ao entrar, o navegador
  ganha o cookie assinado `apar` (16 letras, um ano, `HttpOnly`, `Secure` por https), e o
  número vai para `sessao.aparelho_id` (no `CREATE` e no `ALTER` guardado do `auth.js`, no
  fim, §17). Só se manda quando não veio, ou veio adulterado; o "Sair" não o apaga. O Safari
  e o app da Tela de Início do mesmo iPad são dois aparelhos (a mesma régua da fase 3).
- **A conferência suspeita**: caixa impressa por A e conferida por B (pelo id do login, os
  dois gravados), de 0 a N minutos depois, com uma sessão de A e uma de B abertas **no
  mesmo aparelho** nas duas horas. N é `config.rastro_conferencia_min` (10, de 1 a 120), na
  linha nova do card Sessão da **906**, que só o Admin Geral muda; o valor impossível vale
  como 10. A caixa de teste fica de fora; os minutos contam em segundos inteiros (a de 10
  minutos exatos entra).
- ⚠️ **O SINAL "A E B NOS MESMOS MINUTOS EM ESTAÇÕES DIFERENTES" FICOU DE FORA** (decisão do
  dono no PLANO): é o trabalho de todo dia na bancada, e a lista viraria paisagem.
- ⚠️ **CONTA DO DEPLOY EM DIANTE**: a sessão de antes não tem o número
  (`config.sessao_aparelho_desde`, gravada uma vez), e os derrubados contam desde a fase 3
  (`sessao_um_desde`). A 904 diz desde quando. **No primeiro dia a lista sai vazia**, e
  vazio ali não é "ninguém emprestou o login".
- ⚠️ **SÓ MOSTRA, E NÃO PROVA QUEM FEZ**: nada trava, e a tela escreve isso.
  `rastro_dominio.js` é o dono da conta e **só lê** (há caso recusando escrita nele); a rota
  é `GET /api/rel/rastro`, com linha própria no `permDaRota` antes do `pre('/api/rel')`.
  Nenhum valor em R$.
- O parâmetro novo diz na 906 que vale na 904 (`parametros_onde.js`).
- ⚠️ **A CONTA LÊ AS SESSÕES DO PERÍODO UMA VEZ, E NÃO CAIXA A CAIXA** (③ REVISÃO): duas
  consultas em `sessao` por caixa davam 96 s num ano, com o servidor parado (o better-sqlite3
  é síncrono, e nenhum bipe é atendido). Um índice não resolve (a sessão de quem não cai no
  corte não tem limite de baixo); hoje a sessão curta se acha por busca binária em memória e
  a longa (ou aberta) numa lista à parte — um ano de dados sai em ~0,1 s, com o mesmo resultado.

**Rode `node teste_rastro.js` (38) ao mexer no cookie `apar`, no `rastro_dominio.js`, na
rota, no card da 904 ou na linha da 906** — e `node teste_login.js` (309) e `node
teste_parametros_onde.js`. Três defeitos foram reintroduzidos um a um (sem o mesmo
aparelho, o cookie sem assinatura, a caixa de teste contando), e cada um reprova.
✅ **No ar desde 21/12/2026** (PR #408): o dono fez o deploy e disse *"deu certo o deploy"*.
⚠️ **Ainda não provado com dado real:** o primeiro login derrubado e a primeira
conferência suspeita aparecendo no card da 904. Prova que não foi feita se escreve
como não feita.

### ⚠️ O HTTPS ENTRA PELO TRAEFIK QUE JÁ EXISTE NO SERVIDOR (26/10/2026)

Fase 5-B da spec `ACESSOS-UNIFICADOS` (dívida 2). Endereço novo:
**`https://pcp.sistemadeccorar.com.br`**. Passo a passo em [`docs/HTTPS.md`](docs/HTTPS.md).

> ⚠️ **AS PORTAS 80 E 443 SÃO DO TRAEFIK (Docker), E NÃO DO NGINX.** O Traefik já
> tira certificado do Let's Encrypt para o n8n. Ligar o nginx na 443 brigaria pela
> porta e derrubaria o n8n. E o Traefik **não lê arquivo**, só etiqueta de serviço:
> o PCP entra por um serviço `pcp-https` (socat) que repassa para
> `172.19.0.1:3010` — o servidor visto de dentro do Docker. O PCP continua no pm2,
> sem Docker nenhum.

> ⚠️ **O COOKIE SÓ GANHA `Secure` QUANDO A PESSOA ENTROU POR HTTPS** (o Traefik
> avisa pelo `X-Forwarded-Proto`). Pelo endereço velho (`http://…:3010`) ele sai
> como antes: na transição os dois endereços funcionam, e um `Secure` ali faria
> ninguém conseguir logar até o tablet ser trocado. O cabeçalho pode ser forjado
> por quem chama a 3010 direto, mas o único efeito é o próprio cookie dele ficar
> mais restrito.

> ⚠️ **A PORTA 3010 SÓ FECHA DEPOIS DE TODO TABLET NO ENDEREÇO NOVO** (etapa 2 do
> `docs/HTTPS.md`). O ícone da Tela de Início guarda o endereço velho: cada
> estação é apagada e adicionada de novo. Fechar antes deixa a bancada de fora. E
> o `ufw` precisa liberar `172.19.0.0/16` antes de tirar a porta da internet,
> senão o próprio `pcp-https` deixa de chegar ao PCP. **HSTS fica para depois**:
> uma vez mandado, o navegador guarda.

> ✅ **A ETAPA 1 ESTÁ NO AR DESDE 12/12/2026**: o dono criou o serviço
> `pcp-https` comando a comando. O certificado é do Let's Encrypt para
> `pcp.sistemadeccorar.com.br` e o Traefik o renova sozinho. O teste de segurança
> da §10 passou **pelo endereço novo**: telas 302, API 401, `/login` 200. O http
> vira https (301), e um nome que não é o do PCP leva 404. O n8n, o Portainer, o
> Postgres e o Traefik continuaram `1/1`.
>
> ✅ **A ETAPA 2 ESTÁ NO AR DESDE 12/12/2026: A PORTA 3010 FECHOU PARA A
> INTERNET.** O dono trocou os tablets para o endereço novo, e o `ufw` ficou com
> uma regra só na 3010, `ALLOW IN 172.19.0.0/16` (o `pcp-https`); as duas regras
> abertas, a de IPv4 e a de IPv6, saíram. Depois disso o teste de segurança passou
> de novo pelo endereço novo (telas 302, API 401, `/login` 200), e o endereço
> velho, aberto num celular só com dados móveis, **não abriu**. Desfazer:
> `ufw allow 3010/tcp`.
>
> ⚠️ **UM APARELHO DA FÁBRICA AINDA ESTAVA NO ENDEREÇO VELHO NA HORA DE FECHAR**:
> a observação de 5 minutos achou conexões direto na 3010 vindas do IP da
> internet da fábrica, e o dono decidiu fechar assim mesmo. Esse aparelho passa a
> dar "não foi possível conectar" e se resolve abrindo nele
> `https://pcp.sistemadeccorar.com.br`. ⚠️ **O IP da tabela `sessao` não serve
> para achar quem está no endereço velho**: o `auth.js` grava o
> `X-Forwarded-For`, então quem entra pelo https aparece com o mesmo IP da
> fábrica que quem entra pela 3010.
>
> ✅ **PROVADO EM 12/12/2026:** o dono entrou pelo navegador em
> `https://pcp.sistemadeccorar.com.br` e o login funcionou, e todos os tablets da
> produção estão no endereço novo.
>
> ✅ **E O COOKIE SAI `Secure` NA PRODUÇÃO** (12/12/2026): um login pelo endereço
> novo, feito no servidor, devolveu `sess=…; HttpOnly; SameSite=Lax; Secure`.
>
> ⚠️ **NÃO SE SABE qual aparelho ficou no endereço velho na hora de fechar.**
> Prova que não foi feita se escreve como não feita.

### ⚠️ ARMADILHA #28 — a tela de Acessos era o caminho mais curto para o acesso total

Fechado em 17/09/2026 (era a dívida 17 do §14). Quatro portas, todas na tela
oficial, todas deixando **rastro de ação legítima** na auditoria — porque elas
*eram* legítimas. Quem auditasse depois veria um Admin fazendo o trabalho dele.

| Porta | O que era | O que é |
|---|---|---|
| **A exceção do indelegável** | `permissoes.js` marca três chaves como `intransferivel` — `pessoas.gerenciar`, `setores.gerenciar`, `auditoria.ver`. O rótulo **nunca foi consultado em nenhum caminho de escrita**, e a tela desenhava a caixinha sem `disabled`: um Admin concedia a si mesmo o poder de mandar nos acessos | `POST .../excecao` recusa **conceder** uma intransferível. **Revogar continua livre** — tirar não escala ninguém, e recusar o caso seguro é a armadilha #6 |
| **O setor novo de nível máximo** | A guarda do `acesso.js` cobria só o setor que **já existe**. Criar um setor **novo** com nível `admin_geral` passava — e esse nível significa TODAS as permissões. Criava "Coordenação", punha-se dentro, saía com tudo | Criar setor de nível `admin_geral` é recusado; para dar acesso total, põe-se a pessoa no setor Admin Geral que já existe |
| **Trancar-se do lado de fora** | O `auth.js` não deixa bloquear nem excluir o último Admin Geral, mas a tela de Acessos tirava dele o **setor** — mesmo resultado, e a recuperação é SQL direto no banco | A trava passou a valer nos dois lugares, e a conta **é a mesma**: `ehUltimoAdminGeral` mora no `acesso.js`, ao lado de "quem é Admin Geral", e o `auth.js` chama ela |
| **A porta A: a sombra promovendo** | Ver abaixo — é a mais difícil de enxergar das quatro | A migração de `areas` virou evento de uma vez só |

> ⚠️ **A PORTA A É A ARMADILHA #13 (§19) COBRANDO O JURO.** `usuarios.areas`
> deixou de ser **entrada** e virou **sombra**: quem escreve nela é o
> `sincronizarAreas`, a partir das permissões efetivas. Só que o
> `migrarPendentes` continuou lendo `areas` como se fosse entrada — e o
> `areasParaSetores` traduz `'admin'` para o setor **Admin Geral**.
>
> A cadeia inteira, sem ninguém pedir nada: um Admin concede a alguém **sem
> setor** uma exceção qualquer de nível admin (*ver custo*, por exemplo) → o
> `sincronizarAreas` grava `areas='admin'` → na próxima vez que a ficha da
> pessoa é aberta, o `migrarPendentes` roda, vê a sombra e a põe no **Admin
> Geral**. Quem só devia ver custo sai podendo gerenciar acessos. Foi conferido
> desligando a guarda: a pessoa termina com `pessoas.gerenciar`.
>
> **A migração é um evento da Fase 1, não uma rotina.** Ela agora roda enquanto
> `config.migracao_areas_fase1` não existe e se marca depois — o primeiro boot
> com este código ainda migra quem estava pendente, e do segundo em diante
> `areas` não decide setor nenhum. Pessoa nova não depende disso: a tela de
> Acessos cria com `{nome, pin}`, sem `areas`, e quem dá os setores é o Admin.
>
> **O `acesso.js` passou a criar o `config` também**, e não é redundância: ele
> *grava* ali (o seed do `pacote.assinar`, o modo de acesso e essa marca), mas
> quem cria a tabela é o `mont_route`, que no `server.js` roda antes. Carregado
> sozinho — um script, um teste, uma ordem de `require` diferente amanhã — o
> `CREATE` não aconteceu e os `try/catch` engolem tudo em silêncio: o seed
> "roda", não grava nada, e ninguém fica sabendo. É a mesma família do §17.

### ⚠️ ARMADILHA #29 — ROTA SEM PERMISSÃO NASCE NEGADA (e o que quase veio junto)

Fechado em 17/09/2026 (era a dívida 16, e fecha a **12(c)** do §14 junto). O
`permDaRota()` terminava em `return '@logado'`: **rota nova nascia aberta** a
qualquer pessoa logada, sem erro, sem log e sem aparecer em lugar nenhum.

E a cobertura não acusava, porque era uma **lista escrita à mão**
(`TODAS_ROTAS`) com 49 linhas para **151 rotas reais** — e o contador ainda
descartava tudo que começasse com `/api/`. O boot imprimia *"cobertura de telas
OK (0 sem declarar)"*. **Verde que ninguém conferiu é pior que vermelho:** ele
afirma com autoridade uma coisa que não foi olhada. Hoje a varredura sai do
próprio Express (`coberturaDeRotas()`), então rota nova entra na conta no mesmo
minuto em que é escrita, e o boot **grita o nome dela**.

> ⚠️ **O QUE QUASE DERRUBOU A FÁBRICA INTEIRA: o arquivo da tela também passa
> pelo `decidir`.** Com sessão aberta, `/sku.js`, `/base.css` e as imagens são
> julgados como qualquer caminho — a lista `LIVRE` do `auth.js` tem só
> `/login`, `/login.html`, `/nav.js` e `/favicon.ico`. Negar por padrão sem uma
> regra para eles tiraria o **JavaScript de todas as telas**: elas abririam em
> branco, com 403 no console, para todo mundo menos o Admin Geral — e "tela em
> branco" não se parece nem de longe com "mexeram na permissão". Por isso
> existe a linha das extensões (`.js`, `.css`, imagens, fontes → `@logado`), e
> por isso **`.html` fica de fora dela**: `.html` é tela.

> ⚠️ **O DONO DE UMA LEITURA É UMA LISTA, e isso não é frouxidão.** Uma chave só
> não descreve quem lê: `/api/lote` é lido pela Etiqueta de Venda, pela tela de
> Lançar produção **e** pelo admin. Pior: as chaves de operação são de nível
> `operacao` e o setor **Admin** só recebe as de nível `admin` — declarar a
> leitura pela chave da tela **tiraria do próprio Admin** a leitura da tela
> dele. Passa quem tem **qualquer uma** das chaves da lista.

> ⚠️ **A GÊMEA `.html` HERDA A TELA, em vez de ser listada.** `/operador` exigia
> `revisao.executar` e `/operador.html` — o mesmo arquivo, servido pelo
> `express.static` — exigia só estar logado. Ninguém navega por ela (o rodapé
> usa a rota sem extensão), então fechar não tira nada de ninguém; e herdar faz
> a tela nova de amanhã já nascer com a gêmea coberta.

> ⚠️ **O ADMIN GERAL PASSA ANTES DA CHAVE, e isso ficou mais importante.** Uma
> declaração esquecida agora **nega**; se ela negasse o dono também, uma linha
> faltando trancaria quem tem que consertar. Ele passa por nível e é quem lê o
> aviso do boot.

> ⚠️ **`/sobmedida` FICA FORA DA VARREDURA, por desenho.** Aquele módulo tem
> portão próprio (`tecido/montar.js`) e o `auth.js` passa por ele **antes** do
> `decidir` — um dono só por caminho (§19). Acusá-lo aqui seria ruído
> permanente, e ruído permanente é o que faz a lista deixar de ser lida.

> ⚠️ **O `setImmediate` DO AVISO NÃO É ENFEITE.** O `acesso.js` é carregado no
> meio do `server.js`: na hora em que ele roda, o `teste_route` e o
> `/sobmedida` ainda não registraram nada. Varrer ali contaria meio sistema e
> diria "tudo declarado" sobre o que ainda não existe — o mesmo verde sem
> conferência da lista manual.

**O que mudou para quem usa:** nada para quem já tinha a permissão da tela. As
28 leituras que eram abertas a qualquer pessoa logada ganharam dono — quem
opera a tela **ou** o admin. A mais sensível delas era a **foto da coleta**
(§8-B), que é prova e estava legível por qualquer sessão.

**Rode `node teste_acesso.js` e `node teste_cobertura.js` ao mexer em
`acesso.js`, `permissoes.js`, `auth.js` ou ao criar QUALQUER rota nova** — os
104 + 10 casos cobrem as três pontas de uma permissão nova (§19, armadilha
#13), as quatro portas da #28, e travam que **nenhuma das 170 rotas registradas
hoje nasce negada**. O `teste_cobertura.js` sobe os módulos de verdade e varre
o `server.js` por texto, porque as rotas dele não são carregáveis — foi assim
que `GET /api/producao` apareceu, no boot, depois de o outro teste dizer zero.

### ⚠️ TODA ESCRITA GRAVA QUEM FEZ — A REGRA-MÃE TRAVADA POR TESTE (05/11/2026)

Spec `QUEM-FEZ-E-REVISAO` (fases 1 a 7), decisão do dono de 04/11/2026: *"tudo
que for feito na fábrica … precisa estar gravado e atrelado ao PIN de quem está
logado"*. Linhas em `docs/DECISOES.md`.

| Regra | Quem garante |
|---|---|
| Quem fez vem do servidor (`req.usuario`), **nunca** da tela | `quem.js` |
| `quem.js` é o dono único: `quem`, `exigir` (401), `nomeDe`, `idDe`, `pessoa`, `mesmaPessoa`, `portao`, `auditar` | `teste_quem.js` (estático) |
| **Sem login, nenhuma escrita grava** (401) — as 143 do PCP, e mais as 5 do envio de item faltante (o `server.js` não tem escrita desde 05/11/2026) | `teste_quem.js` (dinâmico) |
| O id entra **ao lado** do nome que já existia; o nome fica, como retrato | cada teste da tela |
| A linha que **não tem autor** (cadastro, configuração) vira linha na `auditoria`, que já guarda `usuario_id` | `teste_quem.js` (1-B) |

> ⚠️ **TODO MÓDULO DE ROTAS COM ESCRITA COMEÇA COM `app = QUEM.portao(app)`.**
> A porta troca o último handler de cada `post`/`put`/`patch`/`delete` por um que
> chama o `exigir` antes — **a rota que alguém escrever amanhã nesse módulo já
> nasce fechada**, sem lembrar de nada. O `bigJson` do upload continua lendo o
> corpo antes, e os testes que chamam o handler direto encontram a porta. Só o
> `auth.js` (é o login) e o `server.js` (a rota dele chama o `exigir`) ficam de
> fora, nomeados no teste.
>
> ⚠️ **`QUEM.portao(app, { auditar:'categoria' })`** é para o módulo cuja linha
> não tem coluna de autor (`sku_cad_route`, `sku_route`, `cad_route`,
> `compras_route`, `ficha_route`, `alvo_route`, `st_route`, `cruz_route`,
> `teste_route`): a escrita que deu certo grava `METODO /rota` e o alvo na
> `auditoria`. A recusa (resposta com `erro` ou status ≥ 400) não grava. Espalhar
> `atualizado_por_id` por dez tabelas de cadastro seria schema demais para o mesmo
> dado.
>
> ⚠️ **NENHUMA ROTA LÊ O NOME DE QUEM FEZ DIRETO DO `req.usuario`, NEM PASSA O
> `req.usuario` INTEIRO PARA O DOMÍNIO GRAVAR.** É `QUEM.nomeDe(req)`,
> `QUEM.idDe(req)` ou `QUEM.pessoa(req)` (`{id, nome}`). Perguntar permissão com
> o `req.usuario` continua livre: aquilo não é autoria. O `acesso.js` (a porta da
> auditoria) e o `auth.js` (quem põe o `req.usuario`) são as exceções nomeadas.
>
> ⚠️ **O SOB MEDIDA GRAVA O ID NA PORTA ÚNICA DELE** (`tecido/nucleo/registro.js`,
> migração 39 do `tecido.db`: `auditoria.usuario_id`). Toda escrita do módulo já
> passava por ali, e ali já se auditava — só com o nome. As tabelas próprias do
> sob medida não ganharam coluna: o "quem" delas está na auditoria.
>
> **O id que entrou na fase 7, ao lado do nome:** `lote.resolvido_por_id` (as
> decisões de Bloqueados), `venda_sem_etiqueta` e `pdf_conta_aberta.resolvida_por_id`,
> `correcao.desfeita_por_id`, `oferta.atualizado_por_id`, `preco_historico` e
> `custo_sku_historico.usuario_id`, `pedido_compra.criado_por_id` e `pago_por_id`,
> `recebimento.recebido_por_id` — todos no `CREATE` e no `ALTER` guardado (§17).
> O `enviado_por` do pedido **não é pessoa** (pdf, whatsapp, outro), e o
> `cancelada_por`/`cancelada_resolvida_por` do `lote` ficam só com o nome: o id
> está no `cancelamento_caixa` (fase 4) e na `correcao` (a Mesa).

> ✅ **AS SETE FASES ESTÃO NO AR DESDE 05/11/2026** (PRs #284 a #290): o dono
> fez o backup, o deploy e o teste de segurança, e o grep do `portao` deu 4. A
> spec foi para `docs/arquivo/`. ⚠️ **AINDA NÃO PROVADO:** o primeiro bipe duplo
> recusado na bancada, um desfazer de verdade e a primeira sessão nova gravada
> em `sessao`. Prova que não foi feita se escreve como não feita.

**Rode `node teste_quem.js` (371) ao criar QUALQUER rota de escrita, mexer no
`quem.js` ou num `require` de módulo de rotas.** Ele sobe os módulos na ordem do
`server.js` e chama cada escrita sem login; rota nova que não passa pelo `quem.js`
reprova no mesmo minuto em que é escrita.

### A alçada — tudo que é novo entra no controle de acesso (04/11/2026)

Spec `docs/arquivo/ACESSO-POR-TELA-E-NIVEL.md` §3, regra do dono: *"tudo que for
novo no sistema, a partir de hoje, tem que ser revisado e entrar no controle de
alçadas — nível, tela, acesso."* Linha em `docs/DECISOES.md`.

| # | Regra | Quem garante |
|---|---|---|
| R-ALC-01 | Nada nasce fora do controle de acesso: tela, ação (permissão), setor, módulo e rota novos só existem declarados | os testes abaixo |
| R-ALC-02 | Tela nova: linha no mapa (`telas.js`) com número, módulo, nível e permissão | `teste_mapa.js` |
| R-ALC-03 | Ação nova: permissão em `permissoes.js` com nível, rótulo e **a tela onde é usada** (`tela: 301`); `sensivel` quando mexe em estoque, dinheiro, acesso ou dado de pessoa | `teste_mapa.js` |
| R-ALC-04 | Setor novo: nasce com nível e vazio de pessoas; só recebe telas e ações do nível dele ou abaixo | `teste_acesso.js` |
| R-ALC-05 | Rota nova: linha no `permDaRota` (#29, desde 17/09/2026) | `teste_cobertura.js` |
| R-ALC-06 | Tudo novo nasce só para o Admin Geral; quem recebe é decisão do dono, na tela de Acessos, depois da entrega | R-TEL-03 |
| R-ALC-07 | O PLANO de toda tarefa traz o bloco 🔐 ALÇADA, e o FECHAMENTO a linha "Alçada conferida" | §0 |
| R-ALC-08 | Spec nova traz a seção "Alçada": para cada tela e ação nova, o número, o nível e o setor sugerido | `docs/specs/README.md` |
| R-ALC-09 | Rota nova de escrita grava quem fez pelo `quem.js` e é 401 sem login — o módulo de rotas começa com `app = QUEM.portao(app)` (05/11/2026) | `teste_quem.js` |

> Até o mapa e os testes existirem (fases 2 e 7 da spec), a regra vale pelo
> PLANO, e o `teste_cobertura.js` já cobre a rota.

### ⚠️ O MAPA DE TELAS — uma tela, uma linha, um número (fase 2, 04/11/2026)

`telas.js` (raiz) é o **dono único** de "que telas a medida padrão tem": número,
nome, endereço, nível, onde se trabalha, as permissões que a abrem, a área de
chegada e a aba antiga do Admin. O sob medida põe **número 6xx e nível** no
próprio `tecido/nucleo/telas.js` (o `/inicio` é apelido do `/`, uma linha só).
Quem lê o mapa: as linhas de **tela** do `permDaRota` (as de API não mudaram) e
o `destino.js`. Toda permissão de `permissoes.js` tem `tela` (R-ALC-03); as do
sob medida tiram a dela do `TELA_DA_CHAVE` do módulo.

> ⚠️ **O NÚMERO NUNCA MUDA E NUNCA SE REAPROVEITA** (R-TEL-02). A centena é o
> módulo onde a tela nasceu; tela que muda de módulo fica com o número, e tela
> que sai deixa o número vago. É o que permite falar *"libera a 204"*.
>
> ⚠️ **OS NÍVEIS DO MAPA SÃO OS DE HOJE, E NÃO OS DA PROPOSTA DA SPEC** onde os
> dois divergiram: 104 Problemas e 204 Pendências ficaram **Admin** (a proposta
> era Supervisor, que daria a tela a quem hoje não abre o Admin), e o 401
> Planejamento ficou Admin abrindo com `planilha.importar` (decisão D1 (b) do
> dono). Para mudar, é decisão dele, e muda a linha do mapa. ~~O 401 Admin~~ —
> **desde 25/11/2026 a 401 é nível Supervisor e abre também com
> `producao.etiqueta`**, e o Supervisor a vê só na aba das etiquetas (§25).
>
> ⚠️ **A ORDEM DE CHEGADA É UMA LISTA PRÓPRIA** (`CHEGADA`), e não a ordem do
> mapa: ela decide para onde cada pessoa vai de manhã, e é a do `PADRAO` antigo.
>
> ⚠️ **A FASE 2 NÃO DEU NEM TIROU NADA DE NINGUÉM, e isso está provado pessoa a
> pessoa.** `perfis_acesso.js` monta um banco de exemplo (uma pessoa por setor
> nativo, exceção que concede e que revoga, dois setores, setor feito à mão com
> chave acima do nível, ninguém em setor nenhum), e o `teste_mapa_antes.json`
> é o retrato de ANTES do mapa: o que cada uma abre, as permissões e o destino.
> O `teste_mapa.js` compara. **Não regrave esse arquivo para o teste passar** —
> ele é a prova; regravar é apagar a prova.

**Rode `node teste_mapa.js` ao criar tela, permissão, mexer no `telas.js`, no
`permDaRota` ou no `destino.js`.** Ele reprova `.html` em `public/` ou `views/`
sem linha no mapa (fora o login, a `/setor` e o Admin), número repetido, tela
sem nível ou sem permissão, permissão sem `tela`, tela do sob medida sem número
e a tela escrita à mão de novo no `acesso.js`. Oito defeitos foram
reintroduzidos um a um, e cada um reprova.

### ⚠️ O NÍVEL É DA PESSOA (fase 3 da `ACESSO-POR-TELA-E-NIVEL`, 04/11/2026)

`usuarios.nivel` — `operacao`, `supervisor`, `admin` ou `admin_geral` —, no
`CREATE` e no `ALTER` guardado do `auth.js` (o dono da tabela) e repetido no
`acesso.js`, que sobe sozinho nos testes. Um nível só por pessoa, e ele é o
**teto** (R-NIV-02; quem o faz valer é a fase 4, abaixo).

> ⚠️ **A MIGRAÇÃO RODOU UMA VEZ SÓ** (`config.nivel_pessoa_1`), e deu a cada
> pessoa o **maior nível que ela já alcançava** (R-NIV-05): o nível da permissão
> mais alta que ela tem de fato, por setor ou exceção — **e não o nível do
> setor**. Quem estava num setor marcado Admin com só chaves de Operação
> ganharia o Admin na trava. Quem está no setor Admin Geral é Admin Geral. Rodar
> de novo apagaria o ajuste que o dono faz pessoa a pessoa depois.
>
> ⚠️ **SÓ O ADMIN GERAL MUDA O NÍVEL** (R-NIV-04), por `POST
> /api/acesso/usuario/:id/nivel`, com o de antes e o de depois na auditoria
> (`usuario_nivel`). Na tela de Acessos é um botão próprio, e não salva junto
> com o nome: subir de nível é promoção, não caixinha. Quem está no setor Admin
> Geral não desce por ali — tira-se do setor antes. **Pessoa nova nasce
> Operação.**

### ⚠️ O NÍVEL É O TETO — a trava (fase 4, 04/11/2026)

**Muda a R-ACE-03** (o nível do setor era só etiqueta; linha em `docs/DECISOES.md`).

| Onde | O que a trava faz |
|---|---|
| `permissoesDe` | a permissão efetiva é só a do nível da pessoa ou abaixo — venha do setor ou da exceção. **O que passa do teto não é apagado**: só não vale, e aparece no `cortadasPeloNivel` (e no `nivel_relatorio.js`) |
| exceção (`.../excecao`) | conceder acima do nível da pessoa: **400**, *"exige nível Admin — a pessoa é nível Operação"*. Revogar e limpar continuam livres |
| setores da pessoa | pôr num setor de nível maior que o dela, ou que **carrega** chave acima do nível dela: **400**, com a frase. O setor que ela **já tinha** não trava a edição |
| salvar um setor | a chave **nova** acima do nível do setor: **400**, *"exige nível X — o setor é nível Y"*, mesmo confirmando. A que **já estava** fica, e entra na lista `setoresAcimaDoNivel` para o dono decidir (R-ALC-04) |
| `@admin` e a área `admin` | é o **nível da pessoa** ≥ Admin (`ehNivelAdmin`), e não mais "tem alguma permissão de nível Admin" |

> ⚠️ **O RELATÓRIO DE QUEM PERDERIA SAIU VAZIO, E TEM QUE SAIR VAZIO EM
> PRODUÇÃO** — por construção: a migração deu a cada pessoa o nível da
> permissão mais alta que ela tinha, e o corte só tira o que passa desse nível.
> A prova com dado real é rodar `node nivel_relatorio.js` no servidor depois do
> deploy: a seção 2 tem que dizer *"ninguém"*. Se não disser, é defeito.
>
> ⚠️ **NÍVEL VAZIO NÃO CORTA NADA.** Ele só existe em linha criada por SQL
> direto (um teste, um script); a pessoa criada pela tela nasce `operacao`, e o
> deploy grava todo mundo. Não é furo: quem escreve SQL no banco já passou por
> qualquer trava.
>
> ⚠️ **O ADMIN GERAL (PELO SETOR) NÃO TEM TETO**, e continua passando antes da
> chave (#29). **Baixar o nível de alguém não apaga nada**: subindo de volta, ele
> tem tudo de novo.

### ⚠️ O ADMIN VIROU TELAS (fase 5, 04/11/2026)

O Admin de 16 abas acabou (R-TEL-05): cada aba é uma tela do mapa com endereço,
número e permissão próprios — `/admin/producao` (103), `/admin/problemas`
(104), `/admin/pendencias` (204), `/admin/correcoes` (205),
`/admin/devolucoes` (253), `/admin/estoque` (301), `/admin/contagem` (302),
`/admin/skus` (402), `/admin/sku-incompleto` (403), `/admin/ficha` (404),
`/admin/compras` (501), `/admin/cadastros` (902) e `/admin/teste` (903). A aba
de Planejamento, Relatórios e Acessos era um iframe: **saiu**, e o caminho leva
à tela deles (401, 904, 901).

> ⚠️ **CADA TELA ABRE COM AS CHAVES DAS AÇÕES DELA** (decisão D2 (A) do dono):
> quem via uma aba sem ter nenhuma chave dela **deixa de ver** — a seção 4 do
> `nivel_relatorio.js` lista, pessoa a pessoa, para o dono marcar o que faltar.
> **Estoque (301), Pendências (204) e Problemas (104)** continuam abrindo para
> todo nível Admin (`@admin` no mapa). E a tela também tem **nível**: o
> Supervisor com `compras.ver` não abre a 501, que é de nível Admin.
>
> ⚠️ **É O MESMO `index.html`, SERVIDO COM `window.TELA_ADMIN`** (`admin_telas.js`):
> a faixa de abas some, só a carga daquela tela roda (`naTela`), e o caminho para
> outra aba — um card da central, o "Cadastrar" de um bloqueado — vira o endereço
> da tela dela, que o portão julga. Não foram escritos 16 arquivos novos.
>
> ⚠️ **A PORTA (`/`, `/admin`, `/index.html`) SÓ REDIRECIONA** (`views/admin_porta.html`):
> à tela do link antigo (`/admin#dv` → `/admin/devolucoes`; a âncora não chega ao
> servidor, quem lê é a página) ou à primeira tela do Admin que a pessoa alcança.
> O `admin_telas.js` fica **entre o `auth` e o `express.static`**, e o static sobe
> com `index:false` — sem isso o `/` entregaria as 16 abas direto do disco
> (armadilha #3). As telas `/admin/...` entram na lista protegida do `auth.js`
> a partir do mapa. `GET /api/telas/minhas` (`@logado`) diz as telas que a
> pessoa abre, pela mesma conta do portão.

**Rode `node teste_admin_telas.js` ao mexer no `admin_telas.js`, na porta, na
ordem do `server.js` ou no modo de tela do `index.html`.** Seis defeitos foram
reintroduzidos um a um, e cada um reprova. E o teste de segurança da §10 com as
telas novas (está no CI).

### ⚠️ A TELA DE ACESSOS PELO MAPA (fase 7, 04/11/2026)

As caixinhas da pessoa e do setor saem do mapa: **módulo → tela (número e
nível) → as ações penduradas nela** (`GET /api/acesso/registro` traz o `mapa`;
o campo `tela` de cada permissão diz onde ela pendura). A caixinha **acima do
nível** da pessoa ou do setor aparece **cinza, com a frase** (*"exige nível
Admin (a pessoa é Operação)"*) — o servidor recusaria, e a frase diz antes do
clique (R-NIV-03). A que o setor **já tem** acima do nível continua marcada e
mexível, com o aviso: sai quando alguém a desmarca. A grade **telas × setores**
(`GET /api/acesso/grade`) mostra o que cada setor recebe.

> ⚠️ **TELA E AÇÃO NOVAS APARECEM SOZINHAS, SEM SETOR NENHUM, E SÓ O ADMIN GERAL
> AS ALCANÇA** (R-TEL-03, R-ALC-06). O seed dos setores nativos só grava quando
> o setor **nasce**; num banco que já existe, a chave nova não entra em setor
> nenhum — o `teste_acesso.js` simula o deploy de uma tela nova e exige isso.
> Quem recebe é decisão do dono, na tela de Acessos, depois da entrega.

**Rode `node teste_acesso.js` ao mexer na tela de Acessos, no mapa ou nas
permissões.** Cinco defeitos foram reintroduzidos (o registro sem o mapa, ação
sumindo da tela, a grade sem o nível, setor sem nível aceito, chave nova
entrando sozinha num setor), e cada um reprova.

> ✅ **AS OITO FASES ESTÃO NO AR E CONFERIDAS EM 04/11/2026** (PR #282): o dono
> fez o backup, o deploy e o teste de segurança (telas 302, inclusive as
> `/admin/...`, API 401, `/login` 200), e o `nivel_relatorio.js` deu **ninguém**
> perdendo permissão e **nenhum** setor acima do nível, com 10 pessoas
> recebendo o nível na migração. Na tela ele conferiu a ficha com as caixinhas
> cinzas, a grade telas × setores, o ☰ Menu sem rodapé, o tablet de operador
> sem o Admin, o `/admin#dv` caindo na 253 e a baixa "por" ele — e disse
> *"bateu tudo"*. A spec foi para `docs/arquivo/`.
>
> ⚠️ **AINDA NÃO PROVADO:** a primeira tela ou ação nova de verdade nascendo só
> para o Admin Geral e sendo dada pela grade, e a primeira recusa "exige nível X"
> numa concessão de verdade. Prova que não foi feita se escreve como não feita.

**`node nivel_relatorio.js` (só lê)** copia o banco com `db.backup()` e sobe o
`acesso.js` em cima da cópia: lista cada pessoa com o nível, quem perderia
alguma permissão com a trava (tem que sair vazio) e os setores com chave acima
do nível deles. **Rode `node teste_nivel.js` ao mexer no nível, na migração ou
na trava.**

### ⚠️ ARMADILHA #3 — a ordem no `server.js` é arquitetura, não estilo

```js
app.use(express.json({limit:'25mb'}));
require('./auth')(app, db);                              // ← ANTES
app.use(express.static(path.join(__dirname, 'public'))); // ← DEPOIS
```

Invertendo essa ordem, o Express entrega os arquivos direto do disco e **qualquer
pessoa acessa `/index.html` sem senha**. As rotas `.html` estão explicitamente na
lista protegida em `auth.js` justamente por isso.

**Teste obrigatório após qualquer mudança em `auth.js` ou `server.js`:**

```bash
for r in / /admin /index.html /painel /operador /api/skus; do
  printf "%-14s " "$r"; curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3010$r
done
curl -s -o /dev/null -w "/login  %{http_code}\n" http://localhost:3010/login
```

Esperado: telas `302`, API `401`, `/login` `200`.
**Qualquer `200` numa tela é furo de segurança.** Desde a fase 5 da
`ACESSO-POR-TELA-E-NIVEL` a lista inclui as telas do Admin: `/admin/producao`,
`/admin/problemas`, `/admin/pendencias`, `/admin/correcoes`, `/admin/devolucoes`,
`/admin/estoque`, `/admin/contagem`, `/admin/skus`, `/admin/sku-incompleto`,
`/admin/ficha`, `/admin/compras` e `/admin/cadastros` (a `/admin/teste` saiu com o modo teste, 11/11/2026) — e, desde
11/11/2026, `/admin/materiais`, `/admin/fornecedores`, `/admin/almoxarifados`,
`/admin/recebimento-retido`, `/admin/notas` e `/admin/certificado` (ARRUMAR-O-LUGAR
fase 2), e a 106 `/material-extra` (FICHAS-NO-CADASTRO-UNICO) — e, desde
05/11/2026, a tela 206 `/coleta-horarios` (HORARIOS-DE-COLETA) — e, desde
08/11/2026, a 905 `/minha-producao` (RELATORIOS-UNIFICADOS) — e, desde
11/11/2026, a 906 `/parametros` (ARRUMAR-O-LUGAR fase 3) — e, desde 21/11/2026,
a 907 `/manual` (MANUAL-DO-SISTEMA fase 1; e `/api/manual/minhas` tem que dar 401). — e, desde 25/11/2026, a 107 `/montagem-persiana`, a 108 `/corte-tecido` e a 110 `/serralheria` (PRODUCAO-MAPA-E-MOTOR v7; e `/api/producao/etiquetas` tem que dar 401).

Proteção contra força bruta: 5 PINs errados bloqueiam a pessoa por 1 minuto —
**inclusive com o PIN certo**, senão a trava só atrasaria quem chuta —, e a trava é
por pessoa. **Rode `node teste_login.js` (309 casos) ao mexer no `auth.js` ou no `login.html`**: ele
trava o PIN guardado como scrypt com salt próprio, o bloqueio e o minuto (o
relógio do teste é trocado), o cookie assinado (trocar o id dentro dele não vira
outra pessoa), a sessão que cai quando a pessoa é bloqueada no cadastro e a
troca do PIN de 4 (sessão aberta barrada, inclusive no sob medida; PIN de hoje
exigido e contado na trava; cadastro só com 6; banco antigo ganhando a coluna) e o
`Secure` só por https. Se o
`.session_secret` não existia, o teste o apaga no fim.

---

## 11. Modo teste

> ⚠️ **O MODO TESTE FOI APOSENTADO EM 11/11/2026** (decisão do dono, linha em
> `docs/DECISOES.md`: *"não usamos mais"*, *"não treinamos mais ninguém"*). Tudo
> o que se faz no sistema conta como produção real.
> - **Ligar é recusado** (`POST /api/teste/ligar` → 410, para todos). A **903 saiu
>   do mapa** (o número fica vago, R-TEL-02) e a chave `teste.operar` saiu do
>   registro, das exceções e dos setores (uma vez só, `config.acesso_teste_operar`).
> - **O que ficou, de propósito:** o "apagar" e o "manter" (`/api/teste/limpar`,
>   `/manter`, só o Admin Geral, `@ag`) e a tarja — para encerrar um modo teste
>   que estivesse **ligado no dia do deploy**; o boot avisa no log se estiver.
>   Os gatilhos das tabelas, as travas "esta caixa é de verdade" e a espera da
>   baixa do sob medida ficaram no código: só agem com o modo ligado, e com ele
>   aposentado nunca agem — tirá-los mexeria em dez arquivos de estoque sem
>   mudar comportamento nenhum.
> - **As marcas `teste=1` antigas ficam no banco**: são história.
> - Os testes que exercitam o encerrar simulam o banco que chegou ligado com o
>   `util_modo_teste_antigo.js` (não é código de produção).
>
> O texto abaixo é como o modo funcionava.

Marca tudo que acontece enquanto ligado, fotografa o estoque na ativação, e ao
encerrar permite **apagar** (restaurando o estoque à foto) ou **manter** (promovendo
a produção real). Tarja amarela aparece em todas as telas via `nav.js`.

> **Por que a foto do estoque:** estoque é número corrido, não lista de linhas.
> Apagar as revisões de teste não desfaria o `+1` que cada uma somou.

**São duas fotos, não uma.** `skus.estoque`/`alvo` e, desde a contagem de
material, `componente.estoque`/`custo_medio`. Apagar as linhas de
`movimento_componente` não desfaz o saldo pela mesma razão de sempre — quem
guarda o saldo é a coluna, o movimento é só a história dela.

**Cobertura atual:** `revisao`, `producao`, `montagem`, `lote`,
`lote_item`, `fila`, `devolucao`, `rejeicao`, `contagem`, `contagem_pendente` e
`movimento_componente` — e depois `movimento_estoque` (fase 1 do livro) e
`inventario_ciclo`/`inventario_item` (fase 2, 26/09/2026), `ajuste_pedido` (fase 3,
28/09/2026), `correcao` (Mesa de correções fase 1, 02/10/2026),
`venda_sem_etiqueta` e `pdf_conta_aberta` (27/10/2026), `fim_dia` e
`cancelamento_caixa` (03/11/2026), `recusa_estoque` e `inventario_escala`
(04/11/2026, conferência v2), `revisao_evento` (04/11/2026, a revisão
cancelada, recusada e desfeita — QUEM-FEZ-E-REVISAO), `lote_reimpressao`
(05/11/2026, cada reimpressão da etiqueta de venda, com quem),
`montagem_evento` (21/11/2026, o bipe de fim da embalagem recusado por rápido demais), `embalagem_defeito` (21/11/2026, a peça devolvida à Revisão por defeito), `embalagem_reserva` (23/11/2026, a peça reservada para quem embala), `volume_material`, `volume_evento`, `contagem_material` (+ `_item` e `_linha`),
`nota_compra` (+ `_item`), `pagamento_parcela` e `compra_anexo` (07/11/2026,
COMPRAS-E-RECEBIMENTO — a `dfe_documento` fica fora: a nota apagada não se baixa de
novo), `material_extra` (11/11/2026, FICHAS-NO-CADASTRO-UNICO; a linha da recusa
do sob medida nasce de verdade, §24). (`foto_estoque` saiu na Fase 3.)

A lista fica em `TABELAS`, no topo do `teste_route.js`. Cada entrada traz a coluna
de chave primária — hoje todas usam `id`. O campo ficou genérico por causa da
`foto_estoque` (PK = `data`), removida na Fase 3. Ao acrescentar uma tabela, basta
incluí-la nessa lista: trigger, contagem, limpeza e "manter" saem dali.

> ⚠️ **`teste_route` tem que ser o ÚLTIMO `require` do `server.js`.** Ele cria
> triggers em cima de tabelas de outros módulos (`fila`, `devolucao`, `rejeicao`
> e `contagem`). Subindo antes, num banco novo essas tabelas ainda
> não existem, o `try/catch` engole o erro e o modo teste volta a sujar dado real
> **sem avisar**.

> ⚠️ **A TARJA PERGUNTA AO `GET /api/teste/ativo`, E NÃO AO PAINEL** (CONSERTO
> de 07/11/2026). O `GET /api/teste` traz as contagens de cada tabela e é de
> `teste.operar`, e o `nav.js` perguntava a ele: levava 403 de quem não tem a chave — o operador e o Supervisor — e a
> tarja **nunca acendia para a bancada**: com o modo teste ligado, ela trabalhava
> sem saber. O `/ativo` devolve **só** `{ativo}`, é `@logado` e só para GET —
> **também no modo de acesso antigo** (a chave de emergência da tela de
> Acessos), onde o `auth.js` o deixa passar antes da lista `API_ADMIN`.
> **E ela mora na BASE da tela**: no topo, fixa, cobria a barra de sessão (☰ Menu,
> Trocar setor, Sair — §20), o que ninguém via enquanto só o Admin Geral a
> enxergava. A página ganha o espaço dela embaixo. Os dois foram achados pelo
> `testador-tela`. `node teste_tarja_modo_teste.js` (26).

**Se um trigger falhar**, a tabela entra em `naoCobertas` no `GET /api/teste` e a
aba Modo teste mostra um alerta âmbar. Falha de cobertura é visível, não silenciosa.

> ⚠️ **O MODO TESTE SÓ MARCA O QUE NASCE, E POR ISSO NÃO MEXE EM CAIXA DE
> VERDADE (22/10/2026).** O trigger é de `INSERT`: o que se **faz** numa caixa
> que já existia não ganha `teste=1`. Conferir em modo teste uma caixa de
> verdade a deixava baixada, e o "apagar tudo" devolvia o saldo pela foto — a
> caixa ficava marcada como baixada e nunca mais baixava: **estoque 1 acima,
> para sempre**. Com o modo ligado, as quatro portas que mexem em estoque —
> imprimir (`/api/embalar`, e o bipe do SKU só acha venda de teste), conferir
> (área, canto, peça a peça), o ↩ Sobrou e o "foi no caminhão" — só aceitam
> caixa de teste (`baixa_dominio.travaTeste`), e a tela diz *"Modo teste
> ligado: esta caixa é de verdade"*. É a regra da embalagem, que em modo teste
> só consome fila de teste (R-EMB-06). `node teste_modo_teste_caixa.js` (18).

---

## 12. Armadilhas técnicas do ambiente

| Armadilha | O que acontece | Como evitar |
|---|---|---|
| **`node --check` obrigatório** | Um `}` sobrando derruba o `<script>` inteiro; a tela abre e nada funciona, sem erro visível | Rodar após toda edição de `.js` e do bloco `<script>` de `.html` |
| **Código colado por cima do velho** | Linhas duplicadas sobram embaixo e quebram a sintaxe | Conferir o entorno do trecho editado |
| **`var` lido antes de ser atribuído** | `node --check` passa (é sintaxe válida); no navegador o `.filter` de um `undefined` estoura **no meio** da execução do `<script>` e **tudo abaixo dele deixa de existir** — a tela abre sem as listas, sem bipe e sem erro visível. Aconteceu em 23/09/2026: o `setModo` roda no carregamento e chamava um desenhista cujo cache só é atribuído 150 linhas abaixo | Função chamada no carregamento não pode supor que o cache já existe: `(cache\|\|[])`. E **abrir a tela** — nenhum teste do projeto pega isto |
| **Coluna `fr` não desce abaixo do conteúdo** | `grid-template-columns:1.1fr 1.6fr` é uma proporção que o navegador **ignora** quando uma coluna tem conteúdo largo: `fr` tem mínimo automático de `min-content`. Uma única linha `white-space:nowrap` lá dentro vira o piso da coluna inteira, e a proporção escrita no CSS nunca chega a valer — sem erro, sem aviso, e ninguém lê CSS procurando isso. Em 23/09/2026 a Etiqueta de Venda estava com 972 px de um lado e 362 do outro, com `1.1fr 1.6fr` no arquivo | `minmax(0,1fr)` quando a proporção **tem** que valer. E **medir a tela** (`getBoundingClientRect`), não ler o CSS: o número medido é o único que diz se a regra pegou |
| **Tabela mais larga que a janela rola a PÁGINA** | `table{width:100%}` não impede nada: mais largo que o corpo, ele empurra a página inteira, e num celular a tela anda de lado com o topo do card saindo de vista. É a coluna `fr` acima por outra porta — a proporção escrita no CSS não vale quando o conteúdo é maior. Medidas a 400 px: boletos 684, catálogo 810, painel 1050, produção 820, corte 660. Das dezesseis telas do sob medida, **sete** rolavam (§19) | Embrulhar com o `window.ui.rolaH(tabela)`, que devolve o recipiente (`.rolaH` do `base.css`, nunca classe da própria tela) **com a tabela já dentro** — o padrão de dois passos nasceu oco uma vez e passou verde. E **medir** `scrollWidth` contra `clientWidth`, não ler o CSS. ⚠️ Nem toda página que rola tem tabela: um `inline-flex` sem `wrap` faz igual (§19) |
| **`text-overflow:ellipsis` corta a tarja, não só o texto** | Ele apara o **fim da linha**, e o fim da linha é onde ficam as tarjas. Um nome de cliente comprido apagava da tela o `📦 N persianas` — o último lugar em que a caixa de várias aparece (§5). A tela fica bonita e a informação some | Onde a linha tem tarja, o texto **quebra** em vez de aparar; nowrap fica só dentro de cada tarja |
| **Cookie httpOnly no jar do `curl`** | Abrir a tela com Playwright usando `-c jar.txt` do `curl`: o jar marca o cookie de sessão com `#HttpOnly_` no início da linha, e um filtro de comentário ingênuo (`l.startsWith('#')`) o joga fora. A tela abre no **login** — e "abriu no login" não se parece nem de longe com "o cookie não foi lido": parece permissão trocada | Tirar o prefixo antes de filtrar (`l.replace(/^#HttpOnly_/,'')`) |
| **A tela servida é a lida no BOOT** | Editar o `.html` de uma tela do `/sobmedida` e recarregar o navegador não mostra nada: o módulo lê o arquivo quando sobe e o guarda. O sintoma engana — o CSS novo está no arquivo, o `grep` confirma, e a tela continua com o antigo, então a suspeita cai na especificidade ou no cache do navegador. Custou três rodadas em 26/09/2026 | Reiniciar o servidor. E conferir pelo fio, não pelo disco: `curl … \| grep a-regra-nova` diz o que a tela está mesmo recebendo |
| **WAL do SQLite** | `dados.db` tem ~4 KB; os dados estão em `dados.db-wal`. `cp dados.db` produz backup **vazio** — e vale igual para o `tecido.db` | Usar `node backup.js`, que chama `db.backup()` **nos dois bancos** (§13) |
| **`pm2 restart` cacheia** | A alteração não aparece | `pm2 delete expedicao && pm2 start server.js --name expedicao` |
| **`!` no bash** | Expansão de histórico quebra heredocs e `sed` | `set +H` antes de blocos com `!` |
| **`express.json()` 100 kb** | Bloqueia upload de PDF | Já elevado para 25 mb — não reduzir |
| **pdf.js quebra números** | Pack IDs vêm com espaços no meio | Regex que rejunta dígitos (já em `parse.js`) |
| **PDF malicioso roda JavaScript no pdf.js 3** | O `pdfjs-dist` 3.11 transforma a fonte de um PDF em código (falha do `npm audit`). Quem sobe o PDF é a bancada, mas o arquivo vem de fora | Todo `getDocument` leva `isEvalSupported:false` (07/11/2026) — a extração de texto não passa por ali. `node teste_audit.js` varre os `.js` e recusa a chamada sem a opção. A troca para o pdfjs 6 é a dívida 22 (§14). ✅ **No ar desde 07/11/2026** (PR #307): o dono fez o backup, o deploy com `npm ci` e o teste de segurança, e conferiu `proxy-addr` 2.0.8 e `isEvalSupported` no `parse.js`. ⚠️ Ainda não provado com dado real: o primeiro PDF do ML subido depois disso entrando como antes |
| **Campo invisível no iPad** | Leitor bipa e nada acontece — iOS tira o foco de campos fora da tela. Em 18/12/2026 a 102 Embalagem não começava a embalagem no tablet e no computador sim: o campo escondido foi consertado, mas a causa daquele dia era o leitor. Antes de mexer na tela, toque no campo e bipe: se nem assim aparece, é o leitor | Campos de bipe devem ser **visíveis**, com `autocorrect="off"` — e `teste_embalagem_bipe_tela.js` reprova o `#scan` da 102 fora da tela |
| **Leitor no modo "Alt + teclado numérico" troca de tela** (o Alt+1..8 saiu com o rodapé em 04/11/2026; a regra vale para o Alt+0) | Em PC com teclado ABNT2 o leitor costuma mandar cada caractere pelo código do Windows: Alt segurado + dígitos do teclado **numérico** (o "5" chega como Alt+5-3). O `nav.js` aceitava qualquer dígito com Alt, e o primeiro dígito do código virava atalho: bipar jogava a pessoa na Etiqueta de Venda, no Carregamento, no Admin ou no "Sair do sistema?" (20/10/2026) | Atalho só pelo número da **fileira de cima** (`code` = `Digit1`…); teclado numérico com Alt nunca é atalho — `digitoDoAtalho()` no `nav.js`, travado pelo `teste_atalho.js`. ⚠️ O Playwright aperta o teclado numérico com NumLock **desligado** (`key` = "Clear"), e por isso não reproduz o defeito: para ver no navegador de verdade, mande a tecla pelo CDP com `key` = "5" e `code` = "Numpad5" |
| **Redesenho periódico apaga o campo que mora dentro do card** | A tela que se atualiza sozinha (o Carregamento, a cada 4 s) troca o `innerHTML` do card, e o campo de dentro nasce de novo, **vazio**. O motivo do "Liberar com divergência" sumia no meio da frase e, no iPad, o teclado fechava. Corrigido em 20/10/2026 | Quem redesenha guarda o digitado e devolve com o foco (`digitado`/`devolverDigitado` no `carregamento.html`), e a atualização **espera** enquanto a pessoa digita (`digitando()`) — o campo do bipe não conta, ele tem o foco o tempo todo. Campo novo dentro de card redesenhado entra nas duas listas. Travado pelo `teste_carregamento_tela.js` |
| **`fetch` que falha some calado** | Sem rede, ou com o servidor devolvendo página de erro, o `await fetch(...).json()` lança e a promessa morre sem ninguém ver: nada na tela, nenhum som. No Carregamento a pessoa concluía que o leitor tinha falhado (20/10/2026) | O bipe passa por um `.catch` que **avisa** (`semConexao()`). A frase não promete que nada foi gravado — a resposta pode se perder depois da gravação —: manda bipar de novo, e na caixa de várias recomeçar a caixa |
| **Leitor manda Tab ou espaço** | Código chega picado ou o Enter cai no vazio | Aceitar Enter **e** Tab; limpar com `replace(/[^A-Za-z0-9]/g,'')`; processar por timeout após a última tecla |
| **`DELETE` em tabela que se auto-referencia** | Com `foreign_keys = ON`, `DELETE FROM t` (todas) **passa** — o FK imediato é conferido no **fim da instrução** —, mas `DELETE ... WHERE id=1` com a filha de pé é **recusado**. Um `DELETE` filtrado que hoje casa com tudo passa por sorte, e quebra no dia em que o filtro deixar alguém | Soltar o ponteiro antes, e **só de quem aponta para linha que vai sair** — limpar o ponteiro de quem fica apaga o vínculo em silêncio (`tecido/limpar_sobras.js`, §19) |

> ✅ **AS LINHAS DO LEITOR NO MODO ALT, DO REDESENHO E DO `fetch` CALADO ESTÃO
> NO AR E CONFERIDAS NA FÁBRICA EM 20/10/2026**
> (PRs #196 e #197): o dono fez o deploy e conferiu que o bipe no computador
> não muda mais de tela, que o motivo do "Liberar com divergência" fica no
> campo e que o "SEM CONEXÃO" aparece quando o bipe não chega.

### ⚠️ A ESTAÇÃO VIRA APP NO iPad — camada 2 da spec `TABLETS-E-KIOSK` (02/10/2026)

As seis estações de tablet (`/operador`, `/montagem`, `/embalagem`,
`/carregamento`, `/inventario`, `/devolucao`) têm as meta tags de app, o nome da
estação, **o ícone dela** (`public/icones/<estação>-180|192|512.png`), **o
manifest dela** (`public/app/<estação>.webmanifest`) e o `public/ipad.css`.
Adicionada à Tela de Início, cada uma abre em tela cheia, direto na estação.

> ⚠️ **UM MANIFEST POR ESTAÇÃO, E NÃO UM SÓ.** A spec escrevia um
> `/app.webmanifest` único com `start_url` fixo **e** pedia um ícone por estação
> — as duas coisas não cabem juntas: com um manifest só, todo tablet abriria na
> mesma tela.

> ⚠️ **`.webmanifest` ENTROU NA REGRA DAS EXTENSÕES DE APOIO** do `acesso.js`
> (`@logado`). Com sessão aberta todo arquivo passa pelo `decidir` (§10, #29), e
> sem a extensão o manifest levaria 403 — e o iPad o ignoraria **em silêncio**.

> ⚠️ **O `ipad.css` TIRA A SELEÇÃO DO CORPO E DEVOLVE AOS CAMPOS.** Sem a segunda
> regra o campo de bipe e o de digitar ficariam presos. É só das estações: as
> telas de escritório (admin, relatórios) continuam selecionáveis.

> ⚠️ **A CAMADA 1 É CONFIGURAÇÃO DO iPad, E NÃO TEM CÓDIGO** — bloqueio
> automático em Nunca, notificações desligadas, Adicionar à Tela de Início,
> Acesso Guiado com código. Está na §4 da spec, e é feita no tablet. **E o
> `target="_blank"` das fotos no Carregamento ficou como está**: em tela cheia ele
> abre o Safari, mas trocar por um link na mesma janela deixaria o operador sem
> botão de voltar — é decisão de tela, anotada na spec.

**Rode `node teste_tablets.js` (83 casos) ao mexer no cabeçalho de uma estação,
no `ipad.css` ou nos manifests**, e `node teste_acesso.js` se mexer na regra das
extensões.

> ✅ **NO AR** (PR #183), confirmado pelo dono em 02/10/2026.
>
> ⚠️ **AINDA NÃO FOI CONFERIDA NOS TABLETS.** A prova é cada estação adicionada à
> Tela de Início abrindo em tela cheia, com o ícone dela, direto na estação.

### ⚠️ AS TELAS DO PCP FORAM MEDIDAS, E ELAS NÃO TÊM O DEFEITO (29/09/2026)

Depois de consertar as sete do sob medida (§19), a pergunta óbvia era se o
PCP tinha o mesmo. **Tem, e não importa** — e o "não importa" é decisão do
dono, não conclusão minha.

As **13 telas** de `public/` foram abertas com o banco semeado (SKU de código
comprido, cliente de nome comprido, 24 volumes nos seis estágios, caixa de
várias persianas, componentes) e medidas por `scrollWidth` contra
`clientWidth`:

| Largura | O que é | Rola de lado |
|---|---|---|
| **1440** · 1366 · 1280 px | notebook — o alvo do `DESIGN.md` §7 para admin | **nada** |
| **1024 px** (iPad deitado) | a bancada do `DESIGN.md` | só o admin: Estoque e Compras |
| **768 px** (iPad em pé) | a bancada | só o admin: + Cadastro de SKU e Cadastros |
| **400 px** (celular) | ninguém abre o PCP assim hoje | 18 tela/aba |

> ⚠️ **NENHUMA TELA DE OPERAÇÃO ROLA EM TABLET.** `/operador`, `/montagem`,
> `/carregamento`, `/inventario`, `/painel` (a TV), `/embalagem`, `/devolucao`,
> `/setor`, `/planejamento`, `/recebimento`: limpas a 768 **e** a 1024. Elas
> foram desenhadas para o iPad da bancada, e a medição confirma. É o contrário
> do sob medida, onde `/corte` e `/producao` — as duas de bancada — rolavam.

> ✅ **E O ADMIN SE ABRE SÓ NO COMPUTADOR — decisão do dono, 29/09/2026.** Com
> isso as abas **Estoque** (tabela de 9 colunas, 1115 px, a página precisa de
> 1156) e **Compras** (994 px, precisa de 1035) **deixam de ser defeito**: o
> alvo delas é 1440 px, onde estão certas, e o próprio `index.html` já dizia
> isso no comentário da linha 11. Ficam **medidas e dispensadas**, e não como
> dívida — dívida que ninguém vai pagar é a lista que a equipe aprende a não
> ler (§5, #10).

**O que continua rolando a 400 px, anotado e NÃO consertado** (não estava em
plano nenhum, e o §0 manda anotar em vez de consertar junto):

| Onde | px | Quem empurra |
|---|---|---|
| o admin, **nas 15 abas** | 413 | o card `#mlTask` "Abrir Planejamento" — **13 px, sempre os mesmos**. É UM defeito, não quinze |
| `/relatorios` | 526 | duas tabelas (432 e 489) |
| `/expedicao` | 524 | a tabela do lote (502) |
| `/embalagem` | 485 | as duas colunas (Agência · Coleta) não quebram |
| admin → Cadastros | 859 | a **prévia da etiqueta do kit** — o SVG de 100 × 35 mm (§4) |

> ⚠️ **O `.rolaH` NÃO EXISTE NO `public/` DA RAIZ.** O recipiente que conserta
> isso no sob medida mora no `tecido/public/base.css`; são duas folhas de
> estilo diferentes. Levá-lo para cá é trabalho de verdade — 4 abas do admin,
> 3 telas e o `#mlTask` —, e não uma linha.

> ⚠️ **E A MEDIÇÃO É DE UM BANCO SEMEADO, NÃO DA PRODUÇÃO.** O número de
> coluna não muda, mas o conteúdo empurra: um cliente de nome mais comprido ou
> um SKU novo pode passar dos 1156 px da aba Estoque. O que está medido é
> **esta** amostra — e dizer isso é a diferença entre um número e um fato
> (§19, "o número errado não veio de uma conta errada: veio de não ter medido").

### Como verificar a sintaxe do `<script>` de um HTML

```bash
python3 -c "
s=open('public/ARQUIVO.html',encoding='utf-8').read()
a=s.index('<script>')+8; b=s.index('</script>',a)
open('/tmp/chk.js','w',encoding='utf-8').write(s[a:b])
" && node --check /tmp/chk.js
```

> Atenção: use `.index` (primeiro `</script>`), **não** `.rindex` — o último
> fecha o bloco do `nav.js` e o código acabaria inserido no lugar errado.
> Isso já aconteceu duas vezes.

---

## 13. Protocolo de trabalho

**Antes de editar:**
1. Ler a seção relevante deste arquivo
2. Ver o trecho real (`grep -n`), nunca editar de memória
3. Backup: `cp arquivo.js arquivo.js.bak-$(date +%H%M)`

**Depois de editar:**
1. `node --check` no arquivo
2. Se mexeu em auth/server: rodar o teste de segurança da seção 10
3. Testar no navegador com refresh forçado (Ctrl+Shift+R / Cmd+Shift+R)

**Deploy:**
```bash
# no Mac
git add -A && git commit -m "..." && git push

# no servidor
cd /opt/expedicao && git pull && node --check server.js \
  && pm2 delete expedicao && pm2 start server.js --name expedicao
sleep 5   # o curl logo depois do start chega antes de a porta abrir
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3010/login   # tem que dar 200
```

**Regra de ouro:** o servidor **só recebe** (`git pull`). Nunca editar direto lá.

### Onde moram os planos — `docs/specs/`

Desde 17/09/2026, **toda especificação aprovada mora em `docs/specs/`**, com um
bloco de STATUS datado no topo. Antes disso elas ficavam num Projeto do Claude,
fora do repositório — e por isso Compras foi construído sem a spec de arquitetura,
e as specs ficaram um mês dizendo "nada implementado" sobre coisa em produção.

1. **Antes de construir algo que tem spec, leia a spec** (`docs/specs/README.md` tem o índice).
2. **No mesmo commit do código, atualize o STATUS da spec** — e o índice do README.
   Decisão que mudou na construção vai escrita no STATUS.
3. **Onde a spec e este arquivo divergirem, vale este arquivo.** Anote a divergência na spec.
4. **Spec implementada:** as regras que parecem bug entram aqui; a spec vai para
   `docs/arquivo/`. `docs/arquivo/` é histórico — **não use como fonte de regra**.

### Onde os dados moram — `caminhos.js` é o dono único

`caminhos.js` responde **onde ficam banco, PDFs, fotos e backups**. O padrão é
`/opt/expedicao`, e **continua sendo** — o deploy acima é `git pull && pm2
restart`, ninguém edita variável de ambiente no servidor.

| Chave | O quê | Variável |
|---|---|---|
| `BANCO` | `dados.db` | `PCP_DB` |
| `LOTES` | os PDFs do ML (o cron apaga em 7 dias) | `PCP_LOTES` |
| `COLETAS` | as fotos da conferência com o motorista (§8-B) | `PCP_COLETAS_DIR` |
| `BACKUPS` | as cópias do `backup.js` — dos **dois** bancos | `PCP_BACKUPS` |
| `ANEXOS_COMPRAS` | os anexos do pedido e da nota, e o XML das notas baixadas da Receita (fora de `lotes/`) | `PCP_ANEXOS_COMPRAS_DIR` |
| `CERTIFICADO` | o certificado digital e a chave que cifra a senha — **nunca no repositório nem no backup comum** | `PCP_CERTIFICADO_DIR` |

`PCP_DIR` move todas de uma vez; a variável específica ganha da geral.

> O **`tecido.db` não está nesta tabela**, e não é esquecimento: ele mora ao
> lado do módulo e quem responde por ele é `tecido/nucleo/caminho.js`
> (`BANCO_TECIDO`). O bloco *"O backup diário cobre os DOIS bancos"*, logo
> abaixo, explica por que os dois caminhos continuam separados.

> ⚠️ **O CAMINHO ESTAVA COLADO EM 29 LUGARES, e o efeito não era feiura: o PCP
> só subia naquela pasta.** `db.js` abria `/opt/expedicao/dados.db` sem escape,
> então um clone limpo — máquina de quem desenvolve, runner de CI, segundo
> servidor, backup restaurado noutro lugar — morria no `require` com
> *"Cannot open database because the directory does not exist"*, antes de
> existir rota. Em produção nunca aparecia, porque lá a pasta existe; quem
> descobriu foi um runner de CI limpo, em 15/09/2026.

> ⚠️ **MUDAR O PADRÃO SERIA O PIOR DEFEITO POSSÍVEL.** O próximo `git pull`
> apontaria a produção para um banco **vazio**, e o sintoma não parece erro: o
> sistema sobe, as telas abrem, e o estoque inteiro "sumiu". Por isso o primeiro
> caso do `teste_caminhos.js` é justamente *"sem variável nenhuma, o caminho é o
> de sempre"*.

> **O nome das variáveis não é novo.** `PCP_DB`, `PCP_LOTES` e
> `PCP_COLETAS_DIR` já eram lidos por treze scripts e pelo `carreg_route.js` —
> o que faltava era um lugar que soubesse de todos. Inventar nome novo criaria
> duas réguas para a mesma pergunta (armadilha #12).

**Rode `node teste_caminhos.js` ao mexer no `caminhos.js`** — o último caso
varre os `.js` do projeto e **recusa `/opt/expedicao` escrito em código** fora
do `caminhos.js` e do próprio teste. Sem ele a arrumação dura até o próximo
script, porque script novo se escreve copiando o de cima.

> **O CI roda FORA de `/opt/expedicao`, e isso é a prova viva.** O job de
> segurança do `.github/workflows/testes.yml` sobe o servidor com `PCP_DIR`
> apontado para a área de trabalho do runner, então toda rodada confirma que o
> sistema abre em qualquer pasta. Antes ele fazia `sudo mkdir -p
> /opt/expedicao` — o runner fingindo ser o servidor de produção para o
> `db.js` conseguir abrir o banco. Quem continua conferindo o **padrão** é o
> primeiro caso do `teste_caminhos.js`, não o CI.

### O backup diário cobre os DOIS bancos (28/09/2026)

`node backup.js` copia o `dados.db` **e** o `tecido.db`, os dois pela mesma
pasta `BACKUPS`, com nomes próprios e **uma rotação de 30 para cada**:

```
backup ok -> /opt/expedicao/backups/dados-2026-09-28.db  | copias: 30
backup ok -> /opt/expedicao/backups/tecido-2026-09-28.db | copias: 30
```

> ⚠️ **ATÉ AQUI ELE COPIAVA SÓ METADE DO SISTEMA, E NADA DAVA ERRO.** A fábrica
> tem duas operações (§19) e dois bancos; o cron das 23:30 levava um. Pedidos da
> revenda, boletos, etiquetas de produção e os bipes da bancada nunca entraram
> numa cópia diária — as únicas do `tecido.db` eram as de *"antes de"* que o
> `limpar_sobras.js` e o `backfill_etiquetas.js` gravam à mão, quando alguém
> lembra de rodar um deles.
>
> O modo de falhar é o pior que existe: o cron roda, a saída diz **"backup ok"**,
> trinta cópias se empilham na pasta. Só se descobre no dia em que o banco se
> perde, que é o único dia em que não há o que fazer.

> ⚠️ **`tecido/nucleo/caminho.js` É O DONO ÚNICO DE "ONDE O `tecido.db` FICA",
> e ele nasceu por causa disto.** Até aqui só o `nucleo/db.js` sabia responder —
> e ele só responde **abrindo** o banco. O `backup.js` precisa do caminho sem
> abrir nada (ele copia em readonly), e repetir a conta seriam duas réguas para
> a mesma pergunta: no dia em que uma mudasse, o backup ficaria **verde copiando
> um arquivo que o servidor não usa**. Backup que copia o banco errado é pior
> que nenhum, porque ninguém vai procurar. Há varredura recusando o literal
> `'tecido.db'` em código fora dele.

> ⚠️ **O PADRÃO DO TECIDO NÃO SEGUE O `PCP_DIR`, e isso é de propósito.** Ele
> continua em `<o módulo>/tecido.db` (ou `BANCO_TECIDO`), exatamente como
> estava. No servidor os dois coincidem por acaso — o repo **é** a pasta de
> produção —, e juntá-los agora seria mover o arquivo de lugar, que é o defeito
> que o bloco acima descreve em maiúsculas.

> ⚠️ **AUSÊNCIA NÃO É FALHA, MAS TAMBÉM NÃO É SILÊNCIO.** Clone limpo, runner de
> CI e um PCP sem sob medida não têm `tecido.db`; derrubar o backup por isso
> seria trava disparando no caso normal (#6). Pular **calado** seria a dívida 18
> em pessoa — foi assim que este banco ficou um ano de fora. O script diz que
> pulou **e onde procurou**: "pulei o tecido" sem o caminho manda conferir o
> lugar errado. Banco que **existe** e não copia é erro de verdade, sai
> diferente de zero — e sai **depois** de o backup do PCP já estar no disco,
> porque é ele que despacha o dia.

> ⚠️ **A ROTAÇÃO É UMA POR BANCO.** Uma só, olhando `*.db`, deixaria 30 arquivos
> no **total** — quinze dias de história de cada um no lugar de trinta, com o
> corte caindo no banco que por acaso ordenasse depois. Pela mesma razão a saída
> tem **uma linha por banco**: somar as contagens faria o número dobrar no dia
> do deploy, e quem lê "copias: 60" com o teto de 30 na cabeça conclui que a
> rotação parou de funcionar.

> ⚠️ **O `/baixar-backup` CONTINUA SERVINDO SÓ O `dados-*.db`** — ponta que
> ficou aberta de propósito em 28/09/2026. O backup do tecido existe no
> servidor e se copia por `scp`; mudar o que aquela URL entrega é outra
> decisão, e não estava no plano.

**Rode `node teste_backup.js` (10 casos) ao mexer no `backup.js`, no
`caminhos.js` ou no `tecido/nucleo/caminho.js`** — ele monta bancos de verdade
em pasta temporária, com WAL e **sem checkpoint**, e exige que os dados cheguem
na cópia (é o caso que separa `db.backup()` de `cp`). Oito defeitos foram
reintroduzidos um a um: não copiar o tecido (reprova 6), rotação única (2),
pular calado (1), ausência virando erro (1), `catch` vazio no tecido quebrado
(1), o tecido copiado antes do `dados` (2), a contagem somada (1) e o `db.js`
resolvendo o caminho sozinho (2).

> ✅ **NO AR E CONFERIDO COM DADO REAL EM 28/09/2026** (PR #155). O dono fez o
> deploy e rodou `node backup.js` à mão, sem esperar o cron: saíram as **duas**
> linhas, e o `tecido-2026-09-28.db` nasceu com **668 KB** — o banco do sob
> medida inteiro, que nunca tinha entrado numa cópia diária. O teste da §10
> passou depois do restart (telas 302, API 401, `/login` 200).
>
> ⚠️ **O PRIMEIRO `ls` DA CONFERÊNCIA OLHAVA PARA O LUGAR ERRADO, e quase
> passou por prova.** Pedi `ls backups/ | tail -4`, que ordena por nome:
> `tecido-antes-…` vem **depois** de `tecido-2026-…`, então a cópia nova ficou
> fora do recorte e a tela mostrou só arquivo velho. Comando de conferência que
> não olha para o que se quer provar é o verde sem conferência do §10 por uma
> porta nova — quem confere é `ls backups/tecido-????-??-??.db`.
>
> ⚠️ **E O `copias: 3` DA PRIMEIRA RODADA ESTÁ CERTO.** Na primeira cópia o
> número devia ser **1**, e não foi. A causa: já existiam
> `tecido-2026-09-03.db` e `tecido-2026-09-22.db`, duas cópias manuais antigas
> que por acaso usam o **mesmo formato de nome** que a rotação conta. Elas
> entram no teto de 30 e um dia sairão por ele — o que está certo, são cópias
> do mesmo banco. **O número foi investigado antes de a fase ser dada por
> fechada:** número de diagnóstico que ninguém sabe explicar não vira "deu
> certo" (§5, #27).

### A coleta de auditoria da VPS — só leitura, rodada do Mac (13/10/2026)

`./scripts/auditoria/coletar_vps_deccorar.sh <alias-ssh> <caminho>` lê o
estado da produção e grava um relatório saneado em `auditoria_coletas/` (fora
do Git). Passo a passo e procedimento das cópias dos bancos em
`docs/auditoria/COLETA_VPS.md`. São quatro armadilhas de "só ler", e o teste
trava as quatro:

> ⚠️ **`git status` ESCREVE.** Ele regrava o `.git/index` para guardar o
> cache de stat. Na produção ele roda com `GIT_OPTIONAL_LOCKS=0`. Tirar essa
> linha reprova o teste, que confere o índice byte a byte antes e depois.
>
> ⚠️ **`pm2 ping`, `pm2 ls` e `pm2 jlist` INICIAM o daemon** quando ele não
> existe. A coleta só chama o pm2 se já houver um God Daemon do mesmo
> usuário. E o `jlist` traz o **ambiente inteiro** do processo, com os
> segredos; a saída passa por um filtro antes de ser impressa.
>
> ⚠️ **Abrir um banco em WAL pode criar o `-shm`.** Na coleta operacional os
> `.db` não são abertos: só nome, tamanho e data.
>
> ⚠️ **O crontab pode carregar o token do `/baixar-backup` na URL.** Dele só
> sai o horário e o nome dos comandos.

> ⚠️ **A CÓPIA DOS BANCOS PARA AUDITORIA É A DE `backups/`**, que o
> `backup.js` já faz pela API de backup do SQLite. Ela não grava nada na VPS
> e não toca o banco em uso. A coleta nunca transfere banco: isso é um passo
> à parte, com autorização explícita.

**Rode `node teste_coleta_vps.js` (76 casos) ao mexer em
`scripts/auditoria/`.** Sete defeitos foram reintroduzidos um a um: sem
`GIT_OPTIONAL_LOCKS` (reprova 3), sem a guarda do daemon (1), crontab cru (4),
`jlist` cru (1), sudo (2), texto de log (2) e janela diferente nos dois
scripts (1).

---

## 14. Dívidas técnicas conhecidas

Ordenadas por risco. Não são bugs desconhecidos — são decisões adiadas.

| # | Dívida | Risco |
|---|---|---|
| 1 | ~~Modo teste não cobre `fila`, `devolucao`, `rejeicao`, `contagem`, `foto_estoque`~~ **RESOLVIDO em 14/08/2026** — ver §11 | — |
| 1b | ~~`fila` não tem `CREATE TABLE` em lugar nenhum~~ **RESOLVIDO em 14/08/2026** — criada em `db.js` | — |
| 1d | ~~`revisao.modo` e `producao.origem`/`urgente` sem migração~~ **RESOLVIDO em 14/08/2026** — auditoria completa, ver §17 | — |
| 1c | ~~**Embalagem em teste consome linha real da `fila`**~~ **RESOLVIDO em 17/09/2026** — a fila é filtrada pelo mesmo `teste` do momento: em modo teste consome linha de teste, fora dele consome linha real (§4, armadilha #26) | — |
| 2 | ~~**Sem HTTPS.** PINs trafegam em texto aberto~~ **RESOLVIDO em 12/12/2026** — `https://pcp.sistemadeccorar.com.br` pelo Traefik que já existe, com certificado do Let's Encrypt e o cookie `Secure` por https (etapa 1), e a porta 3010 fechada para a internet, aberta só para o `pcp-https` (etapa 2) (§10, `docs/HTTPS.md`). **Fica para depois:** HSTS, depois de uma semana estável | — |
| 3 | **Revisão perdida em falha de conexão** — sem fila local de reenvio | Médio — buraco silencioso no relatório |
| 4 | ~~`POST /api/producao` (manual) não aceita `data`, `origem` nem `urgente`~~ **DEIXOU DE EXISTIR em 05/11/2026** — a rota saiu com a lista de lançar à mão (spec `PRODUCAO-SO-DO-PDF`) | — |
| 5 | ~~Upload não permite escolher a data das vendas~~ **RESOLVIDO em 12/12/2026** (o dono riscou) — a fila lê o "Despachar" de cada etiqueta desde 25/08/2026 (§8, armadilha #7), e desde 12/12/2026 o upload obriga a escolher a saída: a coleta de hoje, a coleta nova ou "vendas do dia seguinte" (§8-B, R-SEQ-01). O que ainda conta pelo dia do PDF é a média do sistema (§3), onde a diferença é de horas | — |
| 6 | `POST /api/revisao` retorna campos obsoletos (`estoque`, `pedido`, `feito`) | Baixo — confunde quem lê a API |
| 7 | ~~SKU `BK110X240BEGE` fora do padrão~~ **RESOLVIDO em 23/08/2026** — não há mais padrão de SKU; etiqueta e seletor leem as colunas (§7) | — |
| 8 | ~~`/devolucao` não está no menu do rodapé (`nav.js`)~~ **RESOLVIDO em 02/10/2026** — botão "Devoluções" no rodapé, ao lado de Inventário | — |
| 9 | ~~Revisão e embalagem não gravam **quem** fez (só `rejeicao` grava)~~ **RESOLVIDO em 26/10/2026** (fase 4 da `ACESSOS-UNIFICADOS`, R-ACE-06) — `revisao` e `montagem` ganharam `usuario_id` e `usuario_nome` (o nome como retrato), gravados pelo bipe; o ALTER guardado está na rota que grava (`revisao_route.js`) e no dono da tabela (`mont_route.js`). ~~**Fica aberto:** nenhuma tela ainda mostra produtividade por pessoa~~ — **fechado em 08/11/2026**: a 905 Minha produção e a aba Por pessoa da 904 (§21) · `teste_revisao.js` e `teste_montagem.js` | — |
| 10 | Sem testes automatizados na maior parte — hoje há `teste_parse.js` (28 casos), `teste_carga.js` (63), `teste_divergencia.js` (70) `teste_estoque.js` (90), `teste_contagem.js` (36), `teste_inventario.js` (98), `teste_regras_estoque.js` (97, com o servidor de verdade), `teste_ajuste.js` (53), `teste_backup.js` (10), `teste_livro.js` (65), `teste_cruzamento.js` (18), `teste_etiqueta.js` (86), `teste_ficha.js` (40), `teste_ordem_dia.js` (22), `teste_acesso.js` (378), `teste_acessos_f2.js` (89), `teste_setor_salvar.js` (26), `teste_cobertura.js` (10), `teste_kit.js` (133), `teste_qr.js` (45), `teste_skus.js` (63), `teste_montagem.js` (158), `teste_carregados.js` (28), `teste_arrumar_sobmedida.js` (63), `teste_compras_sobmedida.js` (29), `teste_componentes.js` (43), `teste_saida.js` (103), `teste_area.js` (30), `teste_segunda_pessoa.js` (26), `teste_quem_carregamento.js` (56), `teste_quem_devolucao_contagem.js` (89), `teste_quem.js` (371), `teste_saida_coleta.js` (57), `teste_saida_agencia.js` (45), `teste_media.js` (25), `teste_cancelada.js` (38), `teste_caminhos.js` (7), `teste_destino.js` (15), `teste_linguagem.js` (13) `teste_correcao.js` (112), `teste_correcao2.js` (98), `teste_correcao3.js` (23), `teste_acuracidade.js` (37), `teste_pecas_carga.js` (37), `teste_tablets.js` (83), `teste_sobra.js` (102), `teste_modo_teste_caixa.js` (18), `teste_coleta_vps.js` (76), `teste_atalho.js` (8), `teste_carregamento_tela.js` (11), `teste_etiqueta_sku.js` (54), `teste_revisao.js` (122), `teste_upload.js` (84), `teste_impressos.js` (42), `teste_quantidade.js` (42), `teste_casos_reais.js` (85), `teste_sem_etiqueta.js` (36), `teste_devolucao.js` (48), `teste_login.js` (309), `teste_conferencia_antiga.js` (64), `teste_baixa_conferencia.js` (69), `teste_pendencias.js` (67), `teste_conta_aberta.js` (42) e `teste_religar_sem_etiqueta.js` (9) e `teste_devolucao_casos.js` (1104) e `teste_devolucao_casos_tela.js` (247, precisa de navegador), `teste_conferencia_expedicao.js` (91) e `teste_conferencia_tela.js` (38, precisa de navegador), `teste_conferir_contagem_persianas.js` (22), `teste_aplicar_contagem_persianas.js` (41), `teste_ajustar_fila_embalagem.js` (26), `teste_etiqueta_envios.js` (46), `teste_mapa.js` (46), `teste_nivel.js` (115), `teste_admin_telas.js` (66), `teste_menu.js` (42), `teste_horario_coleta.js` (168), `teste_tarja_estoque.js` (23), `teste_diagnosticar_tarja_estoque.js` (13), `teste_revisao_compras.js` (46), `teste_migrar_simula.js` (4), `teste_acesso_compras.js` (78), `teste_tarja_modo_teste.js` (26), `teste_audit.js` (6), `teste_vendas_futuras.js` (134), `teste_relatorios.js` (68), `teste_corte_separacao.js` (32), `teste_lugar.js` (25), `teste_menu_unico.js` (27), `teste_valor.js` (109), `teste_501_so_compra.js` (93), `teste_custo_historico.js` (15), `teste_parametros.js` (113), `teste_gravar_nf_da_nota.js` (28), `teste_pendencias_caminho.js` (90), `teste_fichas_material.js` (64), `teste_pendencias_menu.js` (53), `teste_pendencias_sobmedida.js` (67), `teste_roteiro.js` (25), `teste_diagnosticar_diferenca_telas.js` (27), `teste_tempo_operador.js` (28), `teste_tempos_minimos.js` (35), `teste_parametros_onde.js` (63), `teste_defeito_volta.js` (65), `teste_embalagem_prioridade.js` (94), `teste_embalagem_coletas.js` (44), `teste_embalagem_bipe_tela.js` (187, precisa de navegador), `teste_revisao_problema_tela.js` (29, precisa de navegador), `teste_revisao_tela_unica.js` (75), `teste_revisao_tela_unica_tela.js` (38, precisa de navegador); `teste_etiqueta_producao.js` (63), `teste_producao_motor.js` (112), `teste_producao_revisao.js` (47), `teste_bancada_conferencia.js` (82), `teste_bancada_tela.js` (62, precisa de navegador), `teste_bancada_fila_tela.js` (49, precisa de navegador), `teste_contagem_bancada.js` (85), `teste_carrinhos.js` (44), `teste_entrega.js` (28), `teste_mesa_ir_tela.js` (8, precisa de navegador), `teste_trava_dia.js` (66), `teste_prioridade_dia.js` (47), `teste_material_ficha.js` (6), `teste_coleta_sequencia.js` (198), `teste_venda_ml_sobmedida.js` (22), `teste_diagnosticar_sessoes.js` (18), `teste_rastro.js` (38), `teste_backfill_despacho.js` (7), `teste_aviso_etiqueta.js` (50); o resto não tem | Médio a longo prazo |
| 11 | ~~**A investigar: o que é o `Quantidade` da folha**~~ **RESPONDIDA em 15/09/2026** — é o pacote de vários produtos do ML: uma etiqueta com mais de uma persiana. Ver §5, armadilha #23 | — |
| 12 | **NO RADAR: trazer para o PCP o que o sob medida já tem** — decisão de 03/09/2026, sem prazo. Quatro coisas, em ordem de valor: (a) tabela `parametro` com rótulo, unidade e a explicação do que o número muda, no lugar do `config` chave/valor cru; (b) migrações numeradas com tabela `migracao`, que mata a dívida do §17 de vez; ~~(c) registro de rotas em que rota sem permissão declarada nasce negada~~ **FEITO em 17/09/2026** com a dívida 16 (§10, armadilha #29): o padrão é negar e a cobertura varre o Express; (d) envelope único `{ok,dados}` / `{ok,motivo,mensagem}`, hoje cada rota responde de um jeito | Nenhum enquanto não for feito — é melhoria, não correção. Mas cada mês que passa é mais rota nova no padrão antigo |
| 13 | ~~**Carregamento aceita volume que não foi embalado**~~ **RESOLVIDO em 17/09/2026** — o bipe exige `estagio='embalado'` (a régua do `carga.js`), recusa dizendo por onde imprimir e registra na auditoria; o `GET /api/print/:id` deixou de imprimir volume `pendente`, que era a boca do buraco. Ver §5, armadilha #27. **Fica aberto**: os volumes que já saíram assim continuam com o saldo alto. `node conferir_carregados.js` conta esse passivo (só lê); a correção é contagem + Admin → Estoque, nunca os scripts do §5 | — |
| 14 | ~~**`POST /api/montagem` (a embalagem) sem proteção**~~ **RESOLVIDO em 17/09/2026** — transação nas quatro escritas, SKU conferido (404), kit conferido no servidor e recusa aparecendo na tela; `teste_montagem.js` (42 casos). Ver §4, armadilha #26. **Fica aberto**: o código do kit é conferido quando vem, não exigido — exigir espera o refresh nos tablets. "Embalar sem revisar gera estoque" **não** entrou: é regra do §4, não defeito | — |
| 15 | ~~**`POST /api/skus` zera o estoque** quando o corpo não traz `estoque`~~ **RESOLVIDO em 17/09/2026** — campo ausente preserva os quatro campos soltos, número impossível é recusado (400) em vez de clampado, e as duas escritas viraram uma transação com o `catch` vazio fora. A rota saiu para `sku_cad_route.js` e tem `teste_skus.js` (60 casos) atrás — ver §6, armadilha #25. ~~**Fica aberto**: a rota ainda muda saldo com `sku.cadastrar`~~ **FECHADO em 21/09/2026** na fase 1 do livro: o cadastro não mexe em saldo, nem com o campo presente, nem no SKU novo — e a rota diz que ignorou (§2, o livro) | — |
| 16 | ~~**Acesso: default `@logado` e cobertura mantida à mão**~~ **RESOLVIDO em 17/09/2026** — o padrão passou a ser **negar**, a cobertura varre o Express (a lista `TODAS_ROTAS` saiu) e o boot grita o nome da rota não declarada; as 28 leituras sem dono foram declaradas e as telas `.html` gêmeas herdaram a permissão da tela. Ver §10, armadilha #29 · `teste_cobertura.js` | — |
| 17 | ~~**Acesso: duas travas faltando**~~ **RESOLVIDO em 17/09/2026** — a exceção recusa conceder chave `intransferivel`, a troca de setores tem a trava do último Admin Geral (mesma conta do `auth.js`, agora no `acesso.js`), setor novo não nasce `admin_geral` e a migração de `areas` virou evento de uma vez só (a porta A, que promovia a Admin Geral em silêncio). Ver §10, armadilha #28 | — |
| 19 | ~~**`minimo.definir` é uma chave que nenhuma rota lê.**~~ **RESOLVIDO em 26/10/2026** (fase 3 da `ACESSOS-UNIFICADOS`) — a chave saiu do registro, do setor Comprador e das exceções (uma vez só, `config.acesso_minimo_definir`). Quem manda no card Materiais continua sendo `componente.cadastrar` e `compras.ver`; ninguém perdeu nada · `teste_setor_salvar.js` | — |
| 20 | ~~**Editar um setor APAGA, sem avisar, as permissões que ele tem acima do próprio nível.**~~ **RESOLVIDO em 26/10/2026** (fase 3 da `ACESSOS-UNIFICADOS`, R-ACE-03) — o nível do setor virou **etiqueta**: a tela mostra a caixinha acima do nível como ela está (marcada, com o aviso "acima do nível do setor") e manda a lista inteira (`todas`); a tela antiga, sem a marca, não apaga nada. A permissão **sensível nova** pede confirmação (409 `sensiveis`) antes de entrar. As três **intransferíveis** continuam fora de qualquer setor que não seja o Admin Geral, agora por trava própria, e não mais pelo nível · `teste_setor_salvar.js` (26). **Desde 04/11/2026 o nível volta a travar** (fase 4 da `ACESSO-POR-TELA-E-NIVEL`), mas recusando a chave **nova** na hora, dizendo por quê — a que já estava fica, nunca se apaga (§10) | — |
| 21 | ~~**A tarja "sem estoque" da Etiqueta de Venda só acusa o livre ≤ 0**, e não a fila inteira do SKU~~ **RESOLVIDO em 06/11/2026** (CONSERTO) — a linha e a peça da caixa contam a fila inteira de hoje do SKU (`tarja_estoque.js`, dono único), o sob medida não ganha tarja e o JOIN da linha é em maiúscula. A trava da impressão não mudou. **Fica aberto:** o painel "Pra despachar depois" continua com a regra antiga · `teste_tarja_estoque.js` (23) | — |
| 22 | **O `pdfjs-dist` está na versão 3.11, e o `npm audit` acusa.** A falha (PDF malicioso rodando JavaScript) está fechada pela opção `isEvalSupported:false` em todo `getDocument` (07/11/2026, §12), mas a versão continua acusada, e com ela a instalação opcional do `canvas` (`@mapbox/node-pre-gyp`, `tar`), que o PCP nunca chama e que só roda no `npm install`. O conserto do audit é a **versão 6**: só carrega por `import` (ESM) e mexe no texto que o `parse.js` lê — tem que passar pelo caderno de casos reais inteiro (R-INV-01) antes de subir. O Express (`proxy-addr`, `body-parser`, `qs`) foi consertado no mesmo dia, e o `tecido/` dá 0 vulnerabilidades. ✅ No ar desde 07/11/2026 (PR #307) | Baixo enquanto a opção estiver em todo `getDocument` |
| 18 | **Nada acusa uma regra INERTE** — e ela tem pelo menos **três formas**: dado que ninguém preencheu, **rota que nenhuma tela chama** (o extrato do livro ficou um dia no ar sem botão, §2; o `POST /api/componentes` ficou **oito meses**, e no lugar dele se fazia `INSERT` à mão — §7-B, armadilha #33) e **chave de permissão que nenhuma rota lê** (a `minimo.definir` da linha abaixo). `modelo.sob_medida` ficou três semanas sem nenhuma linha marcada: a regra do §7 estava escrita e codificada, e não pegava em ninguém — sem erro, sem log, sem sinal em tela nenhuma (§7, armadilha #30). O §18 já tem o desenho que falta aqui: a auditoria do parse reporta a **cobertura** de cada trava e fica âmbar abaixo de 100%. O equivalente para flags de cadastro não existe. Descoberto por acaso, por um script escrito para outra coisa. **Desde 21/11/2026 o manual (§26) cobre a ponta de quem opera:** tela, ação ou regra sem a ficha reprova o `teste_manual.js` — a regra que ninguém explica à bancada passa a acusar; a flag não preenchida continua sem quem acuse | Médio — o modo de falhar é silencioso, e o desvio acontece fora da vista do sistema |

---

## 15. O que NÃO fazer

> **Os itens de cada área estão no fim do arquivo de regras dela**, na seção
> "O que NÃO fazer": [`estoque.md`](docs/regras/estoque.md),
> [`expedicao.md`](docs/regras/expedicao.md),
> [`carregamento.md`](docs/regras/carregamento.md) e
> [`sobmedida.md`](docs/regras/sobmedida.md). Aqui ficam os que citam mais de
> uma área, os que não citam nenhuma e os de seções que ainda não viraram
> cartões.

- ❌ Somar a medida de **corte** em custo nenhum — ela é o outro número da linha,
  e os dois nunca fecham (§7-B, armadilha #18)
- ❌ Escrever um número fixo de peças por bobina dentro da fórmula do tecido
  (`/200`) — quem decide quantas cabem é a `largura_bobina` (§7-B, armadilha #19)
- ❌ Voltar a testar fórmula contra uma lista fixa de medidas: a de 3,00 m não
  cabe em bobina nenhuma e reprovava a fórmula certa (§7-B, armadilha #19)
- ❌ Contar venda por dia a partir de `lote` fora do `media_dominio.js`, ou fazer
  a comparação ler a planilha por consulta própria — a coluna planilha é a do
  `demanda_dominio`, a mesma da tela azul (§3, VENDAS F1)
- ❌ Trocar a produção para a média do sistema sem o ok do dono: a fase 1 é só
  conferência, e a troca é a fase 3 (§3)
- ❌ Reclassificar um estado da planilha fora do `planilha_estado.js`, ou sem
  linha em `docs/DECISOES.md`: a tabela §3-B é do dono (§3, 07/11/2026)
- ❌ Contar LINHA da planilha onde a conta é PEÇA, ou contar a média, o
  comprometido ou a falta por dia fora do `demanda_dominio.js` (§3, R1/R2)
- ❌ Ligar a `config.ordem_por_falta` por seed, script ou SQL: quem liga é o
  dono, pela 401, e só o Admin Geral passa (§3, fase 4)
- ❌ Voltar a apagar a venda PASSADA por ausência no import da planilha: o
  recorte volta a zerar a média — e até a fase 3 ela ainda é gravada (§3, VENDAS F2)
- ❌ Deixar `devolu|reembols` cancelar volume: é depois de entregue, e o card
  encheria de caixa que o cliente recebeu (§3, VENDAS F2)
- ❌ Cancelar sozinha a caixa de várias persianas, ou procurar o volume só por
  `lote.venda`: no pacote o relatório traz o PACK, e cada item tem o seu Estado (§3)
- ❌ Escrever `cancelada_em IS NULL` pelas rotas em vez de usar o estágio
  `cancelado` (D1 A), ou uma segunda leitura das linhas canceladas fora do
  `cancelada_dominio.js` (§3, VENDAS F2)
- ❌ Devolver ao estoque **sozinho** a venda cancelada depois da etiqueta: quem
  devolve é uma pessoa, pelo ↩ Sobrou, bipando o SKU de cada persiana (§2, 2-B)
- ❌ Devolver ao estoque a venda cancelada no passo de SEPARAR, deixar quem
  separou confirmar, ou tratar caixa sem marcação do fim do dia como cancelada:
  só a confirmação de outra pessoa devolve, e "não saiu" não é "cancelada" (§8-B)
- ❌ Voltar a exigir o bipe "no carro" de cada caixa de agência, ou deixar a
  venda futura entrar sozinha no carro ao abrir a viagem (§8-B, #9)
- ❌ Fazer a sobra devolver `+1` em vez de POR PEÇA, devolver saldo de sob
  medida, ou devolver a caixa que nunca baixou: a caixa de pacote baixou N, o
  sob medida nunca baixou, e a não conferida nunca saiu do saldo (§2, §7)
- ❌ Devolver a sobra fora do `baixa_dominio.devolver`, ou voltar a pôr o
  "a persiana voltou" na Mesa: a Mesa nunca mexe em saldo (D7), e há varredura
  no `teste_sobra.js` recusando movimento `sobra` em outro arquivo (§2)
- ❌ Deixar quem conferiu a caixa marcar a sobra dela, ou confirmar a sobra sem
  TODAS as persianas bipadas (§2, 2-B, D8)
- ❌ Deixar o card de canceladas sem a marca de decidido: ele nunca zera, e
  número que não zera vira paisagem (§3 D3 · §5, a Mesa)
- ❌ Dar backfill a `correcao.executar`: o Admin Geral passa por nível, e a chave
  chega ao dono no primeiro boot (§5, a Mesa · §4, o `kit.imprimir`)
- ❌ Fazer a Mesa aplicar ajuste de saldo: ela abre o pedido, e outra pessoa
  aprova (§5, a Mesa F2 · §18)
- ❌ Ignorar em silêncio um campo que o chamador mandou: a rota DIZ que ignorou
  o `estoque`, senão ele acredita que gravou e descobre no inventário (§2, §6)
- ❌ Mover a restauração da foto do modo teste para fora do domínio — exceção
  numa regra de dono único é o começo do terceiro dono (§2, §11)
- ❌ Tirar `movimento_estoque` de `TABELAS`: "apagar tudo" devolveria o saldo
  pela foto e deixaria as linhas de teste descrevendo o que não existe (§11)
- ❌ Deixar o aprovador único aprovar sozinho "com motivo": a decisão do dono é
  ESPERAR (§6.4 da spec, 26/09/2026)
- ❌ Afrouxar o guard de 700 ms do bipe na Etiqueta de Venda: com o bipe por
  unidade, a repetição do leitor vira persiana a mais (§5, #23 e §12)
- ❌ Pôr a tarja numa linha com `white-space:nowrap` e `text-overflow:ellipsis`:
  o nome comprido do cliente apaga a tarja do fim da linha — e ainda vira o
  piso da coluna inteira, porque `fr` não desce abaixo do min-content (§12)
- ❌ Dar por pronta uma regra que depende de flag de cadastro só porque o código
  a lê: sem linha marcada no banco ela é texto, e nada acusa isso (§7, #30)
- ❌ Marcar `sob_medida` no modelo `ROLO` para "resolver o sob medida" — são 29
  dos 30 SKUs, e a fábrica inteira sai da trava e da baixa (§7, armadilha #30)
- ❌ Apagar cadastro de SKU sem conferir as dez tabelas que citam um código: o
  volume atrás dele volta para `bloqueado` e a caixa para na expedição, dias
  depois do script (§7, armadilha #30)
- ❌ Chamar `db.backup()` sem `await`: ele é assíncrono, estoura **depois** do
  `db.close()` com o relatório de sucesso já impresso, e o backup não existe
  (§12, e o `limpar_fantasmas.js` é o modelo)
- ❌ Carimbar em `now` a saída do passivo da coleta: cada caixa sai na data do
  bipe dela, como todo script de passivo (§5, §8-B)
- ❌ Dar `saida.liberar` a todo setor de nível alto, ou declará-la `admin`: é
  Supervisor e Admin, e nível admin vira admin do PCP (§8-B, §19 #34)
- ❌ Escrever `/opt/expedicao` em código fora do `caminhos.js` — o caminho
  colado é o que fazia o PCP só subir naquela pasta, e há teste varrendo (§13)
- ❌ Mudar o PADRÃO do `caminhos.js`: o próximo `git pull` apontaria a produção
  para um banco vazio, e o sistema subiria com o estoque "sumido" (§13)
- ❌ Fazer o `POST /api/config/kit/etiqueta` apagar campo que não veio no corpo
  — era a dívida 15 do §14 repetida em outra rota (§4, §6 #25)
- ❌ Fazer o `POST /api/componentes` sobrescrever campo que não veio no corpo:
  editar o mínimo de um material de tecido apagava família, cor e largura de
  bobina, e a ficha parava de resolver a bobina (§7-B, armadilha #33)
- ❌ Clampar mínimo, ideal, bobina ou perda em zero naquela rota: `parseFloat`
  com `||0` faz de `"abc"` e de `-5` um zero em silêncio — é a #25 outra vez,
  e quem decide se o número é possível é o servidor, dizendo qual campo (§7-B)
- ❌ Exigir `nome` na EDIÇÃO de um componente: um POST parcial morria com "nome
  obrigatório" em vez de gravar o campo citado — obrigatório é para nascer
- ❌ Mandar os nove campos a cada tecla "porque sempre foi assim": era só isso
  que segurava o wipe, por acaso, como a tela do admin segurava o §6 (#33)
- ❌ Escrever a recusa de uma linha no rodapé do card, ou repintar o valor velho
  por cima do digitado — o motivo fica na linha, e o que a pessoa digitou fica
  no campo, em vermelho (§7-B, armadilha #33, e a regra da ficha)
- ❌ Pôr campo de estoque no card Materiais: o saldo entra pelo Recebimento e se
  corrige pela Contagem, que gravam movimento — seria mais um dono (§7-B)
- ❌ Deixar "Desativar" sem o caminho de volta: é a linha inativa do cadastro de
  SKU, onde reativar é um Adicionar que ninguém adivinha (§7, §7-B #33)
- ❌ Deixar um Express de mentira propagar o estouro da rota num teste: a suíte
  morre no meio e o defeito aparece como "travou", não como vermelho (#33)
- ❌ Deixar campo ausente valer como zero no `POST /api/skus`: um POST só com
  código e descrição apagava o saldo, sem erro e sem rastro (§6, armadilha #25)
- ❌ Clampar estoque ou alvo impossível em zero "para não recusar": clampar é
  apagar saldo em silêncio, que é o mesmo defeito por outra porta (§6, #25)
- ❌ Devolver a escrita do SKU e o destravamento dos volumes para fora de uma
  transação, ou pôr o destravamento de volta num `catch` vazio — o `ok:true`
  mentindo deixa o volume bloqueado e ninguém vai procurá-lo (§6, #25)
- ❌ Copiar a tabela CODE128 para um segundo arquivo: `public/barras.js` serve o
  sob medida e a etiqueta do kit, e duas tabelas são duas etiquetas (§4, §19)
- ❌ Pôr `kit.imprimir` depois do `pre('/api/kit')` no `permDaRota()` — a chave
  vira enfeite e a impressão volta a pedir `kit.editar` (§4, §5 #23)
- ❌ Deixar conceder por exceção uma permissão marcada `intransferivel`: as três
  decidem quem tem acesso a quê, e delegar uma delas é dar o sistema inteiro
  (§10, armadilha #28). Revogar continua livre
- ❌ Permitir criar setor NOVO de nível `admin_geral` — esse nível é "todas as
  permissões", e a guarda antiga só cobria o setor que já existia (§10, #28)
- ❌ Deixar a tela de Acessos tirar o setor Admin Geral do último Admin Geral, ou
  escrever uma segunda conta de "ele é o último?" — ela mora no `acesso.js` e o
  `auth.js` chama ela (§10, armadilha #28)
- ❌ Fazer o `migrarPendentes` voltar a ler `usuarios.areas` como entrada: ela é
  SOMBRA (§19, #13), e lê-la promove a Admin Geral quem recebeu uma exceção
  qualquer de nível admin — sem ninguém pedir (§10, armadilha #28, porta A)
- ❌ Gravar em `config` a partir de um módulo sem garantir que a tabela existe: o
  `try/catch` engole, o seed "roda" e não grava nada (§10, §17)
- ❌ Fazer o `permDaRota()` voltar a terminar em `@logado`: rota nova nasceria
  aberta a qualquer pessoa logada, sem erro e sem log (§10, armadilha #29)
- ❌ Criar módulo de rotas com escrita sem `app = QUEM.portao(app)`, gravar quem
  fez lendo o `req.usuario` direto, ou deixar uma escrita gravar sem login: o
  `quem.js` é o dono, e o `teste_quem.js` reprova (§10)
- ❌ Criar rota sem a linha no `permDaRota()` — ela **nasce negada**, e o
  `teste_cobertura.js` reprova. Isso é o aviso funcionando, não um estorvo (§10)
- ❌ Pôr `.html` na regra de extensões dos arquivos de apoio: `.html` é TELA, e
  a gêmea tem que herdar a permissão da rota sem extensão (§10, #29)
- ❌ Tirar a regra das extensões (`.js`, `.css`, imagens): com sessão aberta o
  arquivo da tela passa pelo `decidir`, e sem ela toda tela abre em branco com
  403 no console (§10, armadilha #29)
- ❌ Voltar a medir cobertura por lista escrita à mão, ou descartar `/api/` do
  contador — era isso que imprimia "cobertura OK" sobre 151 rotas olhando 49
  (§10, armadilha #29)
- ❌ Varrer as rotas sem `setImmediate` no boot: o `teste_route` e o
  `/sobmedida` ainda não subiram, e a conta sairia sobre meio sistema (§10)
- ❌ Declarar leitura de tela por uma chave só quando ela tem mais de um público:
  o setor Admin não tem chave de operação, e a leitura da própria tela dele
  sumiria — a declaração aceita uma LISTA (§10, armadilha #29)
- ❌ Criar tela sem linha no mapa (`telas.js`), reaproveitar um número de tela,
  ou criar permissão sem nível ou sem `tela` (§10, O MAPA DE TELAS)
- ❌ Fazer a trava do nível APAGAR permissão (de setor ou de exceção), ou
  aceitar em silêncio uma chave acima do nível — ela recusa na hora, dizendo
  "exige nível X" (§10, R-NIV-03)
- ❌ Dar a pessoa de Operação permissão de escritório por exceção (§10)
- ❌ Voltar a abrir a porta `@admin` por "ter alguma permissão de nível Admin":
  é o NÍVEL da pessoa (§10, fase 4)
- ❌ Rodar de novo a migração do nível (`config.nivel_pessoa_1`), dar o nível
  pelo nível do SETOR, ou deixar alguém que não é Admin Geral mudar nível (§10)
- ❌ Regravar o `teste_mapa_antes.json` para um teste passar: ele é a prova de
  que ninguém ganhou nem perdeu acesso (§10)
- ❌ Criar tela, ação (permissão), setor ou rota sem a declaração de alçada —
  nível e lugar —, ou entregar o PLANO sem o bloco 🔐 ALÇADA (§0, §10, R-ALC)
- ❌ Mover `express.static` para antes do `auth`, tirar o `index:false` dele, ou
  registrar o `admin_telas.js` depois do static: o `/` voltaria a entregar as 16
  abas direto do disco (§10, fase 5)
- ❌ Voltar a pôr tela do Admin em iframe, ou a mostrar as 16 abas a quem
  entra: cada aba é uma tela, com a permissão dela (§10, R-TEL-05)
- ❌ Rejeitar o cookie antigo (só com o id) ou pôr `sessao`/`sessao_evento` no
  modo teste: o deploy deslogaria os tablets, e o login em teste é de verdade (§10)
- ❌ Chamar `getDocument` do pdf.js sem `isEvalSupported:false`, ou rodar `npm audit fix --force` "para zerar o aviso": o force troca o pdfjs para a 6, que muda a leitura do PDF do ML (§12, dívida 22)
- ❌ Mostrar dinheiro numa tela sem a chave `valor` no mapa, mandar o campo pelo
  fio a quem não a tem, ou escrever uma segunda lista de "quem lança vê o que
  lança" fora do `valor.js` (§23, `docs/regras/valor.md`)
- ❌ Pôr tela nova no módulo da spec que a criou, ou numa faixa que não é a do
  módulo do assunto dela — e nunca na faixa 600, que está fechada (§22, R-ORG-02 e 06)
- ❌ Pendurar aba de outro assunto numa tela "para não criar tela nova": aba de
  outro assunto é tela, no módulo dela (§22, R-ORG-04)
- ❌ Criar módulo que não está na lista dos 18 sem o dono aprovar antes, ou
  entregar PLANO sem o bloco 📍 LUGAR (§0, §22, R-ORG-01 e 13)
- ❌ Baixar material pela ficha fora do `baixa_material_dominio.js`, deixar o
  material por volume sair pela ficha, ou baixar na revisão: o momento é a
  embalagem, e a peça com problema vai para o Supervisor decidir (§24)
- ❌ Fazer a baixa de material travar a embalagem, ou baixar duas vezes a peça
  sob medida embalada de novo depois de uma recusa (§24)
- ❌ Voltar a ligar o modo teste, ou pôr de volta uma rota que o ligue: ele foi aposentado, e tudo é produção real (§11)
- ❌ Usar `cp dados.db` como backup
- ❌ Editar arquivos direto no servidor
- ❌ Criar tabela de equivalências de SKU (decisão explícita do dono)
- ❌ Remover a trava de SKU não cadastrado
- ❌ Usar `.rindex('</script>')` ao inserir JS em HTML
- ❌ Commitar `.session_secret`, `dados.db`, `tecido.db`, `backups/` ou `lotes/`
- ❌ Nomear o limite de crédito sem o prefixo do padrão de poda: um
  `limite_credito_centavos` viaja pelo fio em silêncio (§19, e §15 acima)
- ❌ Dar código novo na reimpressão, ou pôr o aviso do já impresso DEPOIS do
  botão: ali ele explica um maço que já saiu (§19, e a armadilha #1-B do §2)
- ❌ Escrever uma segunda cópia da tabela CODE128 no PDF da etiqueta de
  produção: o `public/barras.js` serve os três (§19, §4)
- ❌ Pôr numa tabela um `<td>` que só existe em algumas linhas: a tabela sai
  torta e a tarja aparece debaixo do cabeçalho de outra coluna (§19, §12)
- ❌ Escrever a chave do setor na tela da bancada em vez do nome — chave de
  banco em tela é o "— Correcao de contagem" do §2 outra vez (§19)
- ❌ Escrever a chave do setor na recusa em vez do nome: `colecao` numa tela
  de bancada é chave de banco em tela (§19, 5-B1, e o §2)
- ❌ Dizer "sem quantidade de suportes cadastrada" no kit tradicional: ele
  não usa faixa de suporte por regra (§4.7), e aviso que dispara no caso
  normal é a armadilha #6 (§19, 5-B1)
- ❌ Fazer o limite olhar só o bipe ABERTO: o exemplo da §4.17 é de um que
  FECHOU — voltou do almoço e bipou o fim (§19, 6-B)
- ❌ Escrever data no formato do banco (`2026-09-20`) em tela de fábrica, ou
  deixar a frase concordar só no começo (§19, 6-B, e o §2)
- ❌ Cortar o disponível negativo em zero: dois mil estourados e um real
  estourado ficariam iguais na tela (§19, 6-C1, e o §2)
- ❌ Ordenar a tarefa semanal por nome: quem estourou tem que estar em cima
  (§19, 6-C1, e a §3)
- ❌ Pedir dinheiro em centavos numa tela e em reais na outra (§19, 6-C1, §4)
- ❌ Ler o CSS para saber se a regra pegou: `.form label` tem especificidade
  maior que `.marca`, e a regra escrita não valia — quem diz é a tela MEDIDA
  (§19, 6-C1b, e a coluna `fr` do §12)
- ❌ Escrever um número e a palavra que o qualifica em linhas diferentes:
  "#5001 · R$ 115,50" se lê como o valor do pedido (§19, 6-C1c, e o §4)
- ❌ Deixar uma tabela larga empurrar a PÁGINA de lado: ela rola dentro do
  `.rolaH` do `base.css` — e quem diz se pegou é a tela MEDIDA (§19, §12)
- ❌ Contar telas com defeito pelas que estavam abertas em vez das medidas: foi
  assim que "sete" virou "três" num relatório meu (§19, §12)
- ❌ Reabrir como dívida as abas Estoque e Compras do admin: elas foram MEDIDAS
  e dispensadas — o admin só se abre no computador (§12, decisão de 29/09/2026)
- ❌ Dizer que levar o `.rolaH` ao `public/` da raiz é "uma linha": são duas
  base.css diferentes, 4 abas do admin e 3 telas (§12)
- ❌ Dar uma tela ou ação nova a um setor por seed ou backfill sem o dono pedir:
  nasce só para o Admin Geral (§10, R-TEL-03)
- ❌ Pôr de volta o rodapé de atalhos ou o Alt+número de troca de tela, ou
  escrever uma lista de telas no `nav.js`: o menu sai do mapa, por pessoa (§20)
- ❌ Criar botão de ação sem `data-perm`, ou achar que esconder o botão protege
  a ação: quem tranca é a rota (§20, R-TEL-04)
- ❌ Criar tela interna sem o `nav.js` da operação: ela nasce sem "Trocar
  setor" e sem o atalho, e a pessoa só sai pelo login (§20, Regra A)
- ❌ Escrever chefia, chefe, patrão, dono ou gestão em texto que aparece para
  quem usa o sistema — nomeie a etapa, ou o nível de acesso (§20, Regra B)
- ❌ Declarar tela no `tecido/nucleo/telas.js` sem a porta na `inicio.html` e
  sem `modulo` e `bloco` — o vendedor lia "nenhuma tela" com as telas dele no
  rodapé (§20), e sem módulo a tela não entra no ☰ Menu (§22)
- ❌ Pôr de volta o rodapé do sob medida, ou uma segunda cópia do desenho do
  menu: o ☰ Menu das duas operações sai do `public/menu_telas.js` (§22, R-ORG-08)
- ❌ Escrever uma segunda lista de "para onde a pessoa vai": é o `destino.js`,
  e foi a cópia do login que mandava o vendedor de volta ao PIN (§20)
- ❌ Deixar o "Fechar vencidos" aceitar HOJE como corte, ou o "Dar saída" valer para a venda que vence hoje: em 28/10/2026 isso fechou como "saiu" as 50 vendas da fila do dia, e a lista da Etiqueta de Venda sumiu sem erro (§5, R-COR-04)
- ❌ Encerrar caso de devolução vencido sozinho, numa leitura ou num script:
  pode ter havido prorrogação não lançada, e quem decide é o admin geral (§9-B, R7)
- ❌ Gravar custo, valor do ML ou valor perdido vazio como zero: o saldo e o
  total do mês ficam incompletos e saem como piso (§9-B, R9)
- ❌ Mandar `valor_ml`, `custo`, `saldo` ou os valores pelo fio a quem não tem
  `devolucao.valores` (§23), mandar os totais do relatório sem `devolucao.dinheiro`, ou
  escrever o número na história do caso (§9-B, R15)
- ❌ Fazer a baixa encerrar sozinha o "ML devolve", ou fechar com a revisão no
  ML pedida e sem resposta: sem o "Já revisei" o prazo de contestar passa, e a
  cobrança ou a reputação somem da lista (§9-B)
- ❌ Deixar caso parado sem dizer o que falta para encerrar, ou escolher sozinho
  o caso quando os finais do Pack ID batem em mais de um (§9-B)
- ❌ Desligar a revisão do caso e deixar a baixa dela de pé, ou desligar sem
  motivo: a reputação e o motivo daquela baixa vieram do caso errado (§9-B)
- ❌ Procurar o caso só pela venda, pack ou NF e deixar a revisão solta calada:
  a etiqueta de devolução do ML é outro número, e o caso se acha pelo SKU (§9-B)
- ❌ Pôr a cor ou a ordem do "nós coletamos" num prazo só, ou travar a coleta
  agendada depois do prazo ou o custo acima do limite: são dois prazos e dois
  avisos, e quem decide é quem acompanha (§9-B)
- ❌ Dar `devolucao.dinheiro` ao setor Admin pelo seed: ela vai pela tela de
  Acessos, e o banco novo tem de ser igual à produção (§9-B, §17)
- ❌ Criar uma segunda lista de motivos para os casos em andamento, ou pôr motivo
  novo no `seed()` do `cad_route.js` — ele só grava em lista vazia; motivo novo
  entra por acréscimo de uma vez só (§9-B, R12)
- ❌ Pôr de novo um segundo "Devoluções" no rodapé, ou mostrar a faixa de abas
  pela coluna `areas`: ela é sombra, e o link do primeiro deploy não apareceu
  para ninguém por isso (§9-B)
- ❌ Gravar anexo de devolução em `lotes/` (o cron apaga em 7 dias) ou fora da
  transação da linha (§9-B, R21)
- ❌ Voltar a ter mais de um "Salvar" no caso gravando só o próprio bloco, ou
  redesenhar o caso sem devolver o que estava digitado: o dono digitou o
  responsável e o valor, salvou um, e o outro sumiu calado (§9-B)
- ❌ Encerrar o "ML devolve" na baixa com a revisão do frete pedida e sem
  resposta: a cobrança some da lista de abertos (§9-B)
- ❌ Deixar trocar um caso para "ML devolve" com coleta pedida ou valor do ML
  lançado: o dinheiro da coleta sai do relatório calado (§9-B)
- ❌ Contar a publicidade vazia como "não", ou deixar o link da conversa aceitar
  algo que não comece com `http(s)://` — ele vira botão que abre na sessão de
  quem clica (§9-B, AJUSTE de 03/11/2026)
- ❌ Gravar o próximo passo da devolução, ou montá-lo na tela: ele é conta do
  `devcaso_dominio.proximoPasso`, e uma segunda régua diverge no primeiro
  ajuste (§9-B, #12). E nenhum valor em reais na frase dele
- ❌ Apagar ou converter sozinho o texto livre do responsável dos casos de
  antes, ou deixar escolher como responsável quem não lança nem acompanha
  (§9-B, fase 3 do próximo passo)
- ❌ Lançar caso de devolução sem motivo, SKU, comprador, responsável ou link
  fora do script dos casos iniciais, recusar um campo de cada vez, ou contar o
  texto livre como responsável (§9-B, 04/11/2026)
- ❌ Oferecer ou aceitar etapa à mão num caso de devolução que já chegou: as
  etapas à mão são de antes da chegada, e a trilha mentiria (§9-B)
- ❌ Desfazer a chegada de um caso com a peça já revisada, ou desfazê-la sem
  limpar o `chegou_em`: o caminho da peça errada é o "desligar" (§9-B)
- ❌ Contar o quadro "Por responsável" ou o desempenho na tela, usar a média
  no lugar da mediana, contar o prazo pelo original, ou dar a um caso antigo
  um responsável pelo nome escrito à mão (§9-B, 04/11/2026)
- ❌ Voltar a pedir aprovação quando duas contagens cegas batem, ou olhar só o
  livro para saber se mexeram no SKU durante a contagem: a etiqueta só reserva
  (§18, conferência v2)
- ❌ Pôr o Admin Geral no rodízio pelo nível, ou rodar o `teste_regras_estoque.js`
  na porta 3010 — no servidor ele conversaria com a produção (§18)
- ❌ Somar +1 na embalagem de SKU sob medida: a Conferência não o baixa, e o
  saldo sobe para sempre (R-EST-05, CONSERTO de 04/11/2026)
- ❌ Pôr de volta uma segunda porta de upload do PDF, ou reaproveitar o número
  203: o upload é só na 103 (§8, 05/11/2026)
- ❌ Fazer a urgência do PDF depender de um clique de novo, ou pôr de volta a
  lista de lançar produção à mão: a ordem do dia nasce do PDF e da tela azul
  (§8, R-PRD-01)
- ❌ Guardar o horário da coleta por dia da semana, reescrever a modalidade da
  etiqueta pela saída escolhida no upload, marcar com a coleta de hoje a venda
  de outro dia, ou travar o upload sem saída (§8, R-HCO)
- ❌ Deixar o rascunho da semana copiada valer para a faixa ou para a saída,
  copiar o feriado, ou fazer o "Mudou" de quem é Operação travar o PDF (§8,
  R-HCO-12 a 15)
- ❌ Contar uma pendência dentro do `pendencias_dominio.js`: a central pergunta
  à função da tela dona, senão diz 3 onde a aba diz 5 (§5, a central, #12)
- ❌ Esconder da central a linha que a pessoa não pode resolver, ou mandar nela
  SKU, cliente ou saldo: o número aparece para todos, o detalhe fica na tela
  dona (§5, a central)

---

## 16. Glossário do negócio

| Termo | Significado |
|---|---|
| **Corte** | Horário limite para uma venda ser entregue no mesmo dia |
| **Despacho** | Horário limite para levar os volumes à agência do ML |
| **Kit** | Kit de instalação que vai dentro da caixa, com QR do manual |
| **Folha de controle** | Página do PDF do ML que traz o SKU de cada venda |
| **Pack ID** | Identificador do volume no Mercado Livre |
| **Alvo** | Quantidade que o estoque de um SKU deveria ter |
| **Reposição** | Produção para refazer o estoque consumido por uma venda |
| **Urgente** | Venda sem estoque — cliente esperando, sai no mesmo dia |
| **Adiantamento** | Ordem de amanhã produzida hoje, se sobrar tempo |
| **Saiu adiantado** | Volume que saiu da fábrica antes da data de despacho da etiqueta — carro pelo bipe, coleta quando o caminhão leva (§8-B). Não é o mesmo que "adiantamento" |

---

## 17. Schema: instalação limpa tem que bater com produção

Não há migrations. Cada tabela nasce de um `CREATE TABLE IF NOT EXISTS` inline.
O banco de produção foi ganhando colunas **à mão** ao longo do tempo, e esses
`ALTER TABLE` nunca voltaram para o código — o resultado era um `CREATE` que não
descrevia mais o banco real. Auditoria de 14/08/2026 fechou o buraco:

| Tabela | Estava faltando no `CREATE` | Onde é usada |
|---|---|---|
| `fila` | a tabela **inteira** | `server.js`, `dev_route`, `mont_route`, `ger_route` |
| `producao` | `origem`, `urgente`, `teste` | `cruz_route.js:35-36`, `st_route.js:14` |
| `revisao` | `modo`, `teste` | `server.js:49`, `st_route.js:15`, `ger_route.js:37` |
| `montagem` | `teste` | `teste_route` |
| `lote` | `teste` | `teste_route` |
| `foto_estoque` | `teste` | `teste_route` |

**Regra daqui pra frente:** coluna nova entra no `CREATE TABLE` do módulo **no
mesmo commit** em que o código passa a usá-la. Se precisar existir também no
banco de produção, o `ALTER` correspondente vai junto, com a coluna acrescentada
**no fim** — é onde o SQLite a coloca, e é o que mantém a ordem igual à de lá.

> ⚠️ **O `ALTER` guardado mora no módulo dono da tabela.** Um `ALTER` de
> `contagem_pendente` ficou no `compras_schema.js`, que roda no boot do `db.js`
> — antes de `cont_route.js` criar a tabela. Num banco **novo** a guarda não
> achava a tabela e pulava; a coluna só nascia no segundo boot. Em produção nada
> aparecia, porque lá a tabela já existia. Instalação limpa é justamente o caso
> que essa seção existe para proteger.

> ⚠️ `ALTER TABLE ADD COLUMN` **não aceita default dinâmico** no SQLite
> (`(datetime('now','localtime'))` é recusado). Colunas de data adicionadas por
> `ALTER` ficam sem default e entram `NULL` — foi o risco que quase pegou
> `fila.revisado_em`, que ordena a tela de embalagem.

**Como conferir** que o código bate com o banco (roda no servidor):

```bash
cd /opt/expedicao
for t in skus producao revisao fila montagem lote devolucao rejeicao contagem foto_estoque; do
  printf "%-13s " "$t"; sqlite3 dados.db "SELECT GROUP_CONCAT(name,', ') FROM pragma_table_info('$t');"
done
```

Compare com a §3 do `docs/ARQUITETURA.md`. Diferença ali é dívida nova.

---

## 18. A aba Estoque do admin

> **As regras desta seção estão em [`docs/regras/estoque.md`](docs/regras/estoque.md)**
> (cartões R-EST-12 a R-EST-23), cada uma com o teste que a trava. O porquê
> longo — armadilhas **#12** e **#32**, a conferência em três papéis, o ajuste em
> duas pessoas, a acuracidade — está em
> [`docs/historia/estoque.md`](docs/historia/estoque.md).

| Cartão | Regra em uma linha |
|---|---|
| R-EST-12 | A falta de estoque tem uma conta só (`demanda_dominio`): aba, tela azul, TV e gerencial (#12) |
| R-EST-13 | O gráfico conta em PEÇA a embalagem, a baixa (`baixado_em`) e, à parte, a sobra ("voltou"); ajuste e contagem ficam fora (`fluxo_estoque`) |
| R-EST-14 | Custo sem preço é piso, nunca zero; sem `custo.ver` o valor não viaja |
| R-EST-15 | 301 e 401: estoque na empresa − em caixa com etiqueta = estoque livre, uma coluna cada (28/12/2026); livre negativo aparece 0 com "conferir saldo (−N)"; desde 09/11/2026 o `precisa` conta pelo livre (R-PLN-06) |
| R-EST-16 | Toda correção aplica a DIFERENÇA sobre o saldo de agora (#32) |
| R-EST-17 | Quem conta não vê o saldo, nem no JSON; conta-se toda caixa embalada SEM etiqueta de venda, contra o LIVRE |
| R-EST-18 | Ninguém conta duas vezes o mesmo SKU nem resolve o que contou, nem o Admin Geral; o aprovador único do ajuste espera |
| R-EST-19 | O caminho da contagem (v2): duas que batem APLICAM SOZINHAS; a 3ª desempata; o admin só recebe o que nem a 3ª resolveu; mexeram durante a contagem → reconta na hora |
| R-EST-24 | A lista do dia (8, às 7h, seg a sex), o rodízio de duas pessoas, as 10h, a tarja que não bloqueia, a quinzenal e a geral |
| R-EST-20 | Ajuste manual: pedir não mexe no saldo; outra pessoa aprova |
| R-EST-21 | Peça se conta só pelo Inventário; a aba Contagem é de material |
| R-EST-22 | A idade da conferência sai do `inventario_dominio.conferencias()` |
| R-EST-23 | A acuracidade conta o acerto da 1ª contagem; sem contagem é traço |

**Ao mexer em** `est_route.js`, `fluxo_estoque.js`, `demanda_dominio.js`,
`painel_route.js` ou `ger_route.js`: `node teste_estoque.js`. No
`inventario_*.js` ou na tela `/inventario`: `node teste_inventario.js`. No
`cont_route.js`: `node teste_contagem.js`. No `ajuste_*.js`: `node
teste_ajuste.js`. No reservado ou na acuracidade: `node teste_acuracidade.js`.
Nas chaves: `node teste_acesso.js` e `node teste_cobertura.js`.

### ⚠️ A CONFERÊNCIA EM DUAS PESSOAS — versão 2 (04/11/2026)

Spec `docs/specs/ESTOQUE-LIVRO-E-CONFERENCIA.md` v2, construída **como mudança
sobre o que já estava no ar** (decisão do dono): a v1 (livro, três papéis, ajuste
em duas pessoas, reservado e acuracidade) não foi refeita. Cartões R-EST-17 a
R-EST-19 e **R-EST-24**. O que parece bug e não é:

> ⚠️ **DUAS CONTAGENS QUE BATEM MUDAM O SALDO SEM NINGUÉM APROVAR.** Não é a fila
> de aprovação quebrada: é a regra (`DECISOES.md`). O furo vai para o **relatório
> de furos** (aba Contagem do admin, `contagem.relatorio`), com quem contou e o
> extrato do SKU desde a conferência anterior. O admin (`contagem.resolver`) só
> recebe o que nem a 3ª contagem resolveu — e os itens que já esperavam aprovação
> no dia do deploy, pela regra velha.
>
> ⚠️ **A ETIQUETA IMPRESSA NO MEIO DA CONTAGEM INVALIDA A CONTAGEM, E A CONFERÊNCIA
> NÃO.** "Mexeram no SKU" é o **livre** (saldo − caixa impressa) que mudou entre o
> primeiro bipe (ou o toque no SKU) e o "terminei", ou linha do livro que não seja
> a baixa da Conferência (`inventario_dominio.mexeram`). A etiqueta não gera linha
> no livro desde 22/10/2026 — olhar só o livro, como a spec escrevia, deixaria a
> etiqueta passar. A baixa da Conferência é de caixa que já estava fora da
> prateleira. Decisão do dono, 04/11/2026.
>
> ⚠️ **A LISTA NASCE NO PRIMEIRO PEDIDO DEPOIS DAS 7h, e não por cron.** Quem
> pergunta (a lista, a tarja, o andamento) chama `garantirDia`. O relógio é o
> `relogio.js`: em produção é só o relógio do servidor; `relogio.fixar` e
> `PCP_RELOGIO_ARQUIVO` existem para os testes simularem dias, e ninguém os
> configura no servidor.
>
> ⚠️ **O ADMIN GERAL NÃO ENTRA NO RODÍZIO SÓ PELO NÍVEL.** Ele passa em toda chave
> por nível (§10); o rodízio lê `contagem.contar` **pelo setor ou pela exceção**
> (`inventario_route.temChaveRodizio`). Quem tem a chave por outro setor ou por
> exceção entra. Para pôr o dono no rodízio, ponha-o no setor de contagem.
>
> ⚠️ **SEM ESCALA, A LISTA NASCE ABERTA.** Com menos de duas pessoas no rodízio
> não há escala, o aviso vai para quem planeja, e qualquer um com
> `contagem.contar` conta — senão ninguém contaria.
>
> ⚠️ **AS CHAVES ANTIGAS FICARAM.** `contagem.recontar` e `contagem.aprovar` estão no
> registro, sem rota de peça: trocar nome de chave tira a permissão em silêncio
> (#13). O backfill (`config.seed_inventario_v2`, uma vez só) levou quem as tinha
> para `contagem.desempatar`, `contagem.resolver` e `contagem.relatorio`. As rotas
> antigas (`minha-lista`, `contar`, `recontagem`, `recontar`, `terminar-sku`)
> saíram e nascem negadas.
>
> ⚠️ **A QUINZENAL FICA ABERTA ATÉ O PRAZO, MESMO TERMINADA**, porque é ela que
> suspende a diária "nesses dias". A primeira é **15 dias depois do deploy**
> (`config.quinzenal_base`). No fim do prazo, o não contado vira `nao_conferido` e
> a divergência em andamento vai para o topo da diária seguinte.
>
> ⚠️ **A TARJA É UM GET QUE PODE CRIAR A LISTA DO DIA.** Toda tela do PCP pergunta
> `/api/inventario/tarja` a cada minuto (`nav.js`); quem não tem chave de contagem
> volta antes de qualquer conta.

**Rode `node teste_inventario.js` (98) e `node teste_regras_estoque.js` (97, sobe
o servidor de verdade numa porta livre — `PCP_PORTA` —, NUNCA na 3010) ao mexer
no `inventario_*.js`, no `relogio.js`, na tarja do `nav.js`, na gravação da
recusa do `etq_route.js` ou nas chaves de contagem.**

> ⚠️ **A CONTAGEM DE MATERIAL E O INVENTÁRIO GRAVAM QUEM, PELO ID (05/11/2026)**
> — fase 5 da `QUEM-FEZ-E-REVISAO`. `contagem.usuario_id`/`usuario_nome` em cada
> lançamento, `contagem_pendente.contado_por_id`/`aprovado_por_id` ao lado dos
> nomes (pela mesma `colunas()` do `cont_route.js`, para o banco novo e o antigo
> terminarem na mesma ordem, §17). Sem login, as 7 escritas da contagem e as 11 do
> Inventário são 401; as leituras (a lista do dia, a tarja) continuam aceitando
> ninguém. As tabelas do Inventário já guardavam o id: ali só a porta mudou.

**Ferramenta (só lê): `node conferir_contagem_persianas.js`** — a folha de
contagem de 04/11/2026 contra o sistema, SKU a SKU: saldo, em caixa, livre,
contado, diferença e o **saldo novo** (contado + em caixa) a digitar no pedido
de ajuste. Persiana ativa fora da folha conta **zero** (o dono: *"o que não está
na lista está com estoque zerado"*); kit, acessório, sob medida e inativo ficam
fora, e a linha que casa com mais de um SKU não é repartida nem zerada. Não
grava nada: a correção é pelo Inventário ou pelo ajuste com outra pessoa
aprovando. `node teste_conferir_contagem_persianas.js` (22).

> ⚠️ **A FOLHA DE 04/11/2026 FOI APLICADA SEM A SEGUNDA PESSOA, POR DECISÃO DO
> DONO** (linha em `docs/DECISOES.md`). `node aplicar_contagem_persianas.js
> --contado-em "AAAA-MM-DD HH:MM"` simula, e `--aplicar` grava com backup:
> saldo de cada persiana ativa = contado (fora da folha, 0) **mais o que andou
> no livro depois da hora da contagem** (R-EST-16), pelo `estoque_dominio`
> (tipo `ajuste`, com linha em `ajuste_estoque`). E **toda caixa impressa e
> não conferida deixa de reservar**: a impressa até a hora da contagem ganha
> só a marca `baixado_em = embalado_em` (a peça não estava na prateleira, e o
> saldo novo já não a conta); a impressa depois ganha a baixa de verdade (−1
> por peça), porque a peça dela entrou no contado. As caixas continuam
> `embalado` — conferir depois não baixa de novo; fechá-las é a Mesa
> ("Fechar conferências antigas"). **Roda uma vez** (`config.contagem_persianas:<dia>`);
> contagem nova vai pelo Inventário. Acessório, sob medida e inativo não se
> mexem. `node teste_aplicar_contagem_persianas.js` (41).

---

## 19. A SEGUNDA OPERAÇÃO — sob medida (`/sobmedida`)

A fábrica tem **duas operações**: a medida padrão (tudo até a §18, banco
`dados.db`) e o sob medida (`tecido/`, montado em `/sobmedida`, banco
`tecido.db`), com o mesmo PIN. O módulo tem `README.md` próprio em `tecido/`.
**Leia-o antes de mexer lá** — ele tem regras que parecem bug e não são.

> **As regras gerais do módulo estão em [`docs/regras/sobmedida.md`](docs/regras/sobmedida.md)**
> (cartões R-SMM, R-SMA, R-SMD, R-SME, R-SMC, R-SMV, R-SMR, R-SMP, R-SMT, R-SMU,
> R-SMS, R-SMB, R-SMX, R-SMQ, R-SMI, R-SMF, R-SML e R-SMK), cada uma com o teste
> que a trava. O porquê longo — as armadilhas **#13, #14, #15, #16, #17 e #34**,
> as fases 1 a 6-C1c, as telas e o corte em etapas — está em
> [`docs/historia/sobmedida.md`](docs/historia/sobmedida.md).

| Cartão | Regra em uma linha |
|---|---|
| R-SMM-01 | Módulo montado no mesmo servidor, dentro de um try/catch — sem segundo servidor |
| R-SMM-02 | Sem cadastro de gente próprio: a liberação é uma área do PCP |
| R-SMM-03 | O backup diário cobre o `tecido.db` |
| R-SMA-01 | Uma lista só: as permissões do sob medida estão na tela de Acessos, e o portão pergunta ao PCP (#13) |
| R-SMA-02 | Nenhuma chave do sob medida é `admin`; a chefia é `supervisor` (#34) |
| R-SMA-03 | A área `admin` do PCP não abre o sob medida |
| R-SMD-01 | O contexto é por tela, e a paleta é a mesma do PCP |
| R-SME-01 | A bancada cria largura e endereço, e o cadastro nasce marcado para conferir (#14) |
| R-SME-02 | Cada nível guarda um rolo só |
| R-SME-03 | Não há emenda; a peça larga demais vira `falta_bobina` |
| R-SME-04 | Não há ourela |
| R-SMC-01 | O preço do rolo é congelado na compra; não há tabela de preço (#15) |
| R-SMC-02 | Custo sem preço é piso; sem `custo.ver` o valor não viaja |
| R-SMC-03 | A média não divide por janela maior que a história (#16) |
| R-SMC-04 | O gerencial é tecido × bobina, e a cobertura só olha o que gira (#17) |
| R-SMV-01 | `persiana.js` é o dono único de "o que esta persiana é" |
| R-SMV-02 | Milímetro e centavo inteiros por dentro; a porta é o `unidade.js` |
| R-SMV-03 | Consumo e corte nunca se misturam (a #18 no sob medida) |
| R-SMV-04 | A coleção aponta para o cadastro de tecido; o modelo não guarda linha |
| R-SMV-05 | O tubo sai da escada; aviso e recusa dizem por quê |
| R-SMR-01 | Preço da revenda em cascata, arredondado uma vez; o subtotal Deccorar não se mexe |
| R-SMR-02 | Tabela sem percentual é recusa nomeada, e nasce vazia, não zero |
| R-SMR-03 | O prazo é conta do `prazo.js`, pela hora do ENVIO |
| R-SMR-04 | O vendedor tem setor próprio, de chaves `operacao` |
| R-SMR-05 | O vendedor é gente do PCP; a porta de pessoas só passa id e nome |
| R-SMR-06 | Dinheiro se chama `preco_*` ou `valor_*` (a poda é por nome) |
| R-SMR-07 | As tabelas de desconto se criam, renomeiam e desativam na 610; nunca se apagam; desativar com revenda ativa é recusado (15/12/2026) |
| R-SMP-01 | Congelado é congelado: preço no envio, ficha na aprovação |
| R-SMP-02 | Aprovado não se altera; corrige-se cancelando a peça |
| R-SMP-03 | O número nasce no envio, nunca volta ao bolo e nunca desce |
| R-SMP-04 | A cor é obrigatória no pedido; o `tecido_id` é gravado |
| R-SMP-05 | "Sem tecido" é sinal, nunca trava |
| R-SMP-06 | O total é a soma das peças de pé, arredondadas na peça |
| R-SMP-07 | Rascunho não vira papel; o PDF higieniza o texto |
| R-SMP-08 | Aprovar é duas chaves; a fila conta dias de fábrica |
| R-SMT-01 | O código da etiqueta é da peça e nasce na aprovação |
| R-SMT-02 | Um contador por setor, num `UPDATE … RETURNING`; número não volta |
| R-SMT-03 | A etiqueta escreve a medida de CORTE; no tubo, o nome é o degrau |
| R-SMT-04 | Reimprimir sai com o mesmo código; o aviso vem antes do botão |
| R-SMT-05 | `etiqueta_producao.imprimir` não é `etiqueta_producao.ler` |
| R-SMT-06 | Um desenho de papel só; o CODE128 é o `public/barras.js` |
| R-SMU-01 | O comprometido de tecido é conta do `consumo.js`, e lê o CONSUMO |
| R-SMU-02 | O comprometido baixa no corte confirmado, peça a peça |
| R-SMU-03 | Não se reparte entre bobinas; tecido sem rolo aparece com traço |
| R-SMU-04 | O "sem tecido" do envio é foto; o aviso ao vendedor é de hoje |
| R-SMU-05 | O tecido fica no sob medida; o tubo vai ao Compras do PCP, e é um só |
| R-SMU-06 | A peça sai da conta de compra quando a etiqueta do tubo é impressa |
| R-SMU-07 | O tubo se aponta no degrau; quem converte é a unidade do PCP |
| R-SMU-08 | O que falta vira pendência, nunca zero, e a lista não cala |
| R-SMS-01 | Cinco chaves de setor, `operacao`, e os setores nascem vazios |
| R-SMS-02 | Setor é cadastro, chave é código |
| R-SMS-03 | A bancada vem do setor, e não das outras permissões |
| R-SMB-01 | As liberações são dado; só segura quem existe e gera etiqueta |
| R-SMB-02 | O pronto é `pronto_em`, e o `marco` não muda |
| R-SMB-03 | Um bipe inicia, o outro termina; o kit é o do tipo certo |
| R-SMB-04 | O bipe não liberado responde o que segura, com o nome do setor |
| R-SMB-05 | A pendência se fecha com `producao.pendencia` e com motivo |
| R-SMX-01 | O motivo aponta o componente; volta o culpado e o que depende dele |
| R-SMX-02 | Só se recusa trabalho anterior que existe e já terminou |
| R-SMX-03 | `refeitas` conta a peça física; a `sm_recusa` guarda o retrato |
| R-SMX-04 | A refeita reimprime por código, com a marca vermelha |
| R-SMX-05 | O cadastro de motivos nasce cheio, e não se mistura com o do corte |
| R-SMQ-01 | A etapa é derivada, nunca gravada, e o quadro só lê |
| R-SMQ-02 | As colunas são livres, as etapas não |
| R-SMQ-03 | Pedido não some do quadro; etapa sem pedido não vira aviso |
| R-SMQ-04 | A barrinha não conta kit nem cancelada, e não existe antes da aprovação |
| R-SMQ-05 | O quadro é `painel.ler`; cartão sem valor não vale `R$ 0,00` |
| R-SMI-01 | A régua do bipe suspeito é uma só, e o limite é cadastro |
| R-SMI-02 | Número incompleto não vira número certo |
| R-SMI-03 | O tempo por m² usa o m² real, nunca o cobrado |
| R-SMI-04 | Prazo cumprido são dois números; sem pedido pronto, sem porcentagem |
| R-SMI-05 | A recusa conta no setor do culpado |
| R-SMI-06 | A aprovação é mediana, em tempo corrido, com o maior ao lado |
| R-SMI-07 | O vazio diz qual é, e a janela vai escrita |
| R-SMF-01 | O disponível é limite menos boletos em aberto, e mostra sem travar |
| R-SMF-02 | Negativo fica negativo; sem limite o disponível é `null` |
| R-SMF-03 | O título é lançado à mão; vencido fica na conta, pago e cancelado saem |
| R-SMF-04 | A baixa e o cancelamento têm rastro e caminho de volta |
| R-SMF-05 | "Aprovado sem boleto" é só de quem paga em boleto, e fica fora do disponível |
| R-SMF-06 | O boleto aponta os pedidos numa tabela de vínculo; sem pedido é avulso |
| R-SMF-07 | O título maior que os pedidos avisa quanto, e nunca trava |
| R-SMF-08 | Titulado é quando os títulos alcançam o valor; rateio proporcional |
| R-SMF-09 | O que falta titular aparece ao lado do em aberto, nunca dentro |
| R-SMF-10 | A tela lista o que marcar pelo mesmo critério; quem lê é `boleto.ler` |
| R-SMF-11 | NF e entrega não existem, por decisão |
| R-SMF-12 | Baixa de boleto e descarte de sobra: uma pessoa pede, outra aprova, e nada muda enquanto espera |
| R-SML-01 | Dinheiro com ponto do milhar, pelo dono único de cada lado do fio |
| R-SML-02 | O que se lê e o que pré-preenche campo são duas funções |
| R-SML-03 | Toda tabela rola dentro do `rolaH`; a página nunca rola de lado |
| R-SMK-01 | O estoque só anda no Corte feito, e baixa o que está gravado |
| R-SMK-02 | A reserva é a faixa de um corte aberto, sem tabela própria |
| R-SMK-03 | Um corte aberto por operador; mexe quem o abriu |
| R-SMK-04 | A sobra nascida mora em `sobra_a_guardar` até ser guardada |
| R-SMK-05 | Durante o corte o operador muda o plano sozinho, com motivo |
| R-SMK-06 | Depois do Corte feito corrige-se pedindo; quem pediu não aprova |
| R-SMK-07 | O tom é pela origem; o pedido dividido entre origens se confere |
| R-SMK-08 | Toda linha diz para quem é; o tempo por m² é das peças |
| R-SMK-09 | A etiqueta da sobra se lê pela foto; só vale o que fecha o dígito |
| R-SMK-10 | Vence a sobra de menos refugo, e a que não entrou diz por quê |
| R-SMK-11 | O histórico do corte acha pela sobra e diz o que foi baixado |
| R-SMN-01 | O produto novo nasce INATIVO, e só o simulador interno o calcula, com a tarja |
| R-SMN-02 | Duplicar copia tudo numa transação, e as colunas saem do banco (pragma) |
| R-SMN-03 | "Cópia de…" não ativa, e ativar tem porta própria |
| R-SMN-04 | As escolhas são lista do SISTEMA; ligada é obrigatória, desligada é recusada pela rota |
| R-SMN-05 | O cálculo é peça pronta (escada, gomos, folhas); conta nova entra por spec |
| R-SMN-06 | Romana: gomos ímpares, mínimo 3, o menor que cabe no limite; varetas = gomos − 1 |
| R-SMN-07 | Painel: transpasse por encontro, central sem transpasse no meio, trilho uma peça só |
| R-SMN-08 | A etiqueta é por UNIDADE (uma linha por unidade), e o consumo não multiplica |
| R-SMN-09 | O nome vem do material, a medida da ficha; falta de cadastro nunca trava |
| R-SMN-10 | A data de fabricação é a da PRIMEIRA impressão |
| R-SMN-11 | A liberação é regra por setor mais `libera` (montagem ou só a embalagem) |
| R-SMN-12 | Com várias unidades, a recusa volta SÓ a unidade escolhida |
| R-SMN-13 | O kit só é cobrado na embalagem de quem leva kit — e de cada kit (aceita com a R-SMN-16) |
| R-SMN-14 | O preço por cor existe sem tela; com linha vence a coleção, vazio não muda nada |
| R-SMN-15 | O cliente final é opcional, e sai ao lado da revenda |
| R-SMN-16 | Todo produto tem kit de instalação na ficha; sem kit, não ativa |
| R-SMN-17 | A faixa de suporte serve a cada kit da ficha (o trilho e o bandô, cada um pela sua) |
| R-SMN-18 | Nada na etiqueta de produção termina em "…": encolhe ou quebra; abreviações num lugar só |
| R-SMJ-01 | A revenda tem canal; a do Mercado Livre não tem limite nem boleto, e o canal não troca com pedido enviado (12/12/2026) |
| R-SMJ-02 | O pedido do canal ML guarda a venda (só dígitos), obrigatória no envio, uma venda por pedido de pé |
| R-SMJ-03 | O pedido do ML entra sem preço: vazio, nunca zero; o quadro não vira piso por causa dele |
| R-SMJ-04 | A conferência com o PDF só avisa; o comprador vem para o cliente final; a etiqueta leva a venda |
| R-SMJ-05 | A 201 mostra o pedido do sob medida ligado à caixa SOBMEDIDA, sem travar (fase 1) |

> ⚠️ **A VENDA SOB MEDIDA DO MERCADO LIVRE VIRA PEDIDO NO SOB MEDIDA, COM O NÚMERO
> DA VENDA, E ENTRA SEM PREÇO** (spec `SOBMEDIDA-VENDA-ML`, fase 1, 12/12/2026;
> cartões R-SMJ-01 a 05; linha em `docs/DECISOES.md`). O `SOBMEDIDA` é um código
> só para peças todas diferentes (§7), e o pedido do sob medida passa a guardar a
> venda do ML que liga a caixa à persiana. O que parece bug e não é:
> - **o pedido do canal ML não tem preço**, nem no rascunho: os valores ficam
>   **vazios, nunca zero**, e o envio não cobra "o que falta lançar". A revenda
>   desse canal recusa limite de crédito e boleto — a venda já está paga no ML;
> - **a conferência com o PDF só avisa** (`nao_chegou`, `nao_sob_medida`,
>   `persianas_diferentes`, `ok`, e `sem_consulta` quando a porta não responde):
>   o PDF pode chegar antes ou depois da peça. Atravessa pelas portas
>   `tecido/nucleo/vendas_pcp.js` ↔ `sobmedida_venda.js` (ligadas no `server.js`),
>   e a persiana conta PEÇA sob medida (o `qtd` do `lote_item`);
> - **o comprador que veio do PDF acompanha a venda, e o digitado à mão fica**:
>   trocar a venda troca o cliente final só quando ele está vazio ou é o
>   comprador da venda de antes (o da errada sairia na etiqueta de produção). E
>   **a venda e o pack da mesma caixa** não ficam em dois pedidos;
> - **a 201 só MOSTRA o pedido ligado** (*"Pedido nº N no sob medida · 2
>   persianas · 1 pronta"*; o rascunho ou o reaberto em âmbar como rascunho; "Sem
>   pedido no sob medida" em âmbar), e imprime como
>   sempre. A trava (o bipe da etiqueta da embalagem de cada persiana) é a fase 2,
>   e a conferência na 202 é a fase 3, uma de cada vez (decisão do dono);
> - ⚠️ **a revenda do ML é cadastro**: alguém cria "Mercado Livre" na 610 e marca
>   o canal. Sem isso a fase 1 não pega em ninguém (dívida 18).
>
> **Rode `cd tecido && npm test` (o `venda_ml.test.js`) e `node
> teste_venda_ml_sobmedida.js` ao mexer no canal, no `ml_venda`, no envio do
> pedido, nas duas portas ou no quadro da 201.** ✅ **No ar desde 12/12/2026**
> (PR #388): o dono fez o backup, o deploy (a migração 43 rodou) e o teste de
> segurança. ⚠️ Ainda não provado com dado real: o primeiro pedido do ML lançado com a venda e a
> 201 mostrando o pedido ligado.

> ⚠️ **CANCELAR O BOLETO FECHA A BAIXA PEDIDA DELE** (CONSERTO de 12/11/2026,
> R-SMF-12). Na mesma transação do `boleto.cancelar`, o pedido de baixa pendente
> vira status **`cancelado`** — nem aprovado nem recusado, porque ninguém decidiu
> —, com quem cancelou, a hora e o motivo, e **a linha fica**. Até ali ele ficava
> pendente para sempre (o `baixar` recusa boleto cancelado), e a 616 e a 204
> contavam um número que nunca zerava. O `require('./aprovacao')` mora **dentro**
> do `cancelar` porque o `aprovacao.js` já faz require do `boleto.js`. Os pedidos
> de antes: `node tecido/limpar_baixas_orfas.js` (simula) e `--aplicar` (backup do
> `tecido.db` antes), que fecha cada um na data e com o nome de quem cancelou o
> boleto. ⚠️ **O descarte de sobra não ganhou o mesmo**: sobra usada no corte
> continua esperando quem recuse com motivo, como sempre foi.
>
> ✅ **NO AR DESDE 12/11/2026** (PR #352): o dono fez o deploy (`/login` 200) e
> rodou o script — a simulação e o `--aplicar` acharam **0** pedidos órfãos, e
> não havia nada a fechar. ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** o primeiro
> boleto cancelado com uma baixa esperando, a baixa saindo da 616 e da 204 na
> hora. Prova que não foi feita se escreve como não feita.

> ⚠️ **O `detalhe` DA AUDITORIA RODA SOBRE O DADO JÁ PODADO, E DEPOIS DA ESCRITA**
> (CONSERTO de 12/11/2026). O vendedor sem `preco.ver` (§23) clicava "Enviar" na
> 611 e levava 500: o `detalhe` lia `d.preco.valor_total`, e o `preco` não viaja
> para ele. O pedido já estava enviado, com número, mas a tela dizia erro e a
> auditoria não gravava quem enviou. Duas coisas: o `detalhe` do enviar só
> escreve o total se ele veio; e o `tecido/nucleo/registro.js` roda **todo**
> `detalhe` num `try` próprio — se estourar, vai ao log, a linha da auditoria grava
> quem fez com *"(detalhe falhou)"*, e a escrita que gravou responde 200.
> **`detalhe` novo lê o resultado com guarda** (`d&&d.x`), lembrando que campo de
> dinheiro pode ter sido podado. `pedido_enviar_sem_preco.test.js` (3).

### ⚠️ O CADASTRO DE PRODUTO — o que parece bug e não é (28/10/2026)

Spec `docs/specs/SOBMEDIDA-CADASTRO-DE-PRODUTO.md`, as seis fases numa entrega
só (§14 dela), cartões R-SMN-01 a R-SMN-18.

> ⚠️ **O PRODUTO NOVO NÃO APARECE NO PEDIDO, E É ASSIM.** Ele nasce inativo, e
> só o simulador o calcula — para quem tem `catalogo.editar`, com a tarja
> âmbar. "Cópia de…" não ativa: dê o nome que a revenda vai ler.
>
> ⚠️ **O `comando` VAZIO NO PEDIDO DA PAINEL NÃO É DADO FALTANDO.** A coluna é
> `NOT NULL`, e `''` quer dizer "este produto não tem lado do comando". O lado
> da corrente é outra escolha, e só existe com comando.
>
> ⚠️ **QUATRO LINHAS DE VARETA NO PEDIDO APROVADO NÃO SÃO DUPLICAÇÃO.** É uma
> linha por unidade (1/4 a 4/4), cada uma com o seu código; o Compras soma
> linha × quantidade e dá 4, não 16.
>
> ⚠️ **O PREÇO POR COR NÃO TEM TELA NEM ROTA, DE PROPÓSITO.** A tabela e a conta
> estão prontas (decisão do dono), e vazia ela não muda preço nenhum.
>
> ⚠️ **TODO PRODUTO LEVA KIT, E SEM KIT NA FICHA ELE NÃO ATIVA** (R-SMN-16,
> dono, 28/10/2026). Não existe "não leva kit". É essa trava que deixa a
> embalagem cobrar o kit só de quem tem kit na ficha (R-SMN-13) sem abrir
> buraco: a ficha que esqueceu o kit não chega à venda.
>
> ⚠️ **A FAIXA DE SUPORTE É DE CADA KIT** (R-SMN-17, migração 38). O Painel com
> bandô leva os suportes do trilho e os do bandô, cada um pela sua faixa, e a
> embalagem cobra os dois. A faixa sem kit apontado é a "de todos os kits" —
> a do Rolô, que por isso não mudou.
>
> ⚠️ **NADA NA ETIQUETA DE PRODUÇÃO TERMINA EM "…"** (R-SMN-18). A linha que
> não cabe encolhe e, se preciso, quebra em duas; a que cabe sai onde sempre
> saiu. As abreviações das escolhas moram só no `ABREV` do
> `etiqueta_producao.js`.
>
> ✅ **NO AR EM 28/10/2026** (PR #244): o dono fez o deploy, as migrações 32 a
> 38 estão no banco, a segurança passou, e as três conferências da §4.5 no
> simulador de produção deram o Rolô **igual à conta, número por número**.
>
> ⚠️ **O QUE NÃO ESTÁ PROVADO EM PRODUÇÃO:** a Romana e o Painel (não existem
> ainda — a prova é conferi-los no simulador, inativos, quando cadastrados) e
> o pedido real com o leitor na mão, que vem **antes** de vender para a
> revenda. Prova que não foi feita se escreve como não feita (§4).
>
> ⚠️ **A CONFERÊNCIA ACHOU DOIS DEFEITOS DE TELA QUE JÁ ESTAVAM NO AR**, e os
> dois só apareciam abrindo a tela: o Catálogo e o simulador liam a recusa em
> `e.mensagem` (o `ui.js` a põe em `e.message`), e toda recusa virava "Não deu
> para salvar."; e o simulador perdia o foco no primeiro número digitado.
> Consertados e travados no `telas_produto.test.js`.

**Ao mexer em** acesso, área ou nível de chave: `node teste_acesso.js`, `node
teste_cobertura.js` e `cd tecido && npm test` (`acesso.test.js`). Em endereço,
largura ou na lista Conferir: `bancada.test.js` e `endereco_unico.test.js`. Em
custo, giro ou gerencial: `custo.test.js`, `giro.test.js` e `gerencial.test.js`.
No plano: `falta_bobina.test.js`. No `persiana.js` ou no catálogo:
`persiana.test.js` e `catalogo_sm.test.js`. Em revenda, preço ou prazo:
`revenda.test.js` e `prazo.test.js`. No pedido: `pedido.test.js`. Na etiqueta de
produção: `etiqueta_producao.test.js`. Em papel e chave do módulo:
`acesso_operador.test.js`. No comprometido: `consumo.test.js`. No material de
compra: `material_compra.test.js` e `node teste_compras_sobmedida.js`. Na bancada:
`producao.test.js`. Na recusa: `recusa.test.js`. No quadro: `kanban.test.js`. Nos
indicadores: `indicadores.test.js`. Nos setores: também `node teste_acesso.js`.
No boleto e no crédito: `boleto.test.js`. Na baixa pedida e no descarte pedido: `aprovacao.test.js` (e `limpar_baixas_orfas.test.js`, ao mexer no cancelar do boleto ou no script). No dinheiro de tela: `dinheiro_tela.test.js`.
Em tabela de tela: `rola_tela.test.js`. No corte: `corte_etapas.test.js`,
`corte_correcao.test.js`, `historico_corte.test.js`, `tom.test.js`,
`tempo_corte.test.js`, `plano_claro.test.js` e `barras_ler.test.js`. No cadastro
de produto (criar, duplicar, escolhas, Romana, Painel, etiqueta por unidade,
liberação por produto, preço por cor): `produto.test.js`, `escolhas.test.js`,
`romana.test.js`, `painel.test.js`, `etiqueta_unidade.test.js`,
`produto_producao.test.js`, `telas_produto.test.js`, `kit_produto.test.js` e
`etiqueta_sem_corte.test.js` — e o `persiana.test.js`,
o `etiqueta_producao.test.js`, o `producao.test.js` e o `recusa.test.js` têm que
passar **sem mudar o esperado**: é a prova de que o Rolô não mudou. No cadastro
de material do PCP (marca e modelo): `node teste_componentes.js`. Todos os
`*.test.js` rodam pelo `cd tecido && npm test`.

### Teste obrigatório

```bash
cd tecido && npm test          # 926 casos
```

E o teste de segurança da §10, agora incluindo os caminhos novos:

```bash
for r in / /admin /operador /setor /sobmedida /sobmedida/corte \
         /sobmedida/cadastros /sobmedida/telas/corte.html /api/skus /sobmedida/api/eu; do
  printf "%-30s " "$r"; curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3010$r
done
```

Telas `302`, API `401`, `/login` `200`. E `/sobmedida/telas/corte.html` tem que
dar **403 mesmo para o diretor logado** — se der `200`, o `express.static` do
módulo furou o portão, que é a armadilha #3 por outra porta.

---

## 20. Navegação e linguagem — as duas regras de toda tela (02/10/2026)

Spec `docs/arquivo/NAVEGACAO-E-LINGUAGEM.md` (arquivada), decidida pelo Lucas em 02/10/2026,
com as duas linhas em `docs/DECISOES.md`.

### O MENU POR PESSOA NO LUGAR DO RODAPÉ (fase 6 da `ACESSO-POR-TELA-E-NIVEL`, 04/11/2026)

**O rodapé de atalhos saiu** (R-TEL-06), e o **Alt+1..8** de troca de tela
junto: ele mostrava os mesmos atalhos a todo mundo, ninguém usava, e aparecia
duplicado no Admin. No lugar dele, o botão **☰ Menu** da barra de sessão abre
as telas que **a pessoa** alcança, por módulo, com o número ao lado do nome
(*"253 Devoluções — baixa"*). **Com o menu único (no ar desde 11/11/2026, PR #330) o módulo é o do ASSUNTO, com o bloco** (§22): a 402 aparece em Cadastros, a 609 em Comercial →
Revenda — e o sob medida usa o mesmo menu. Módulo sem tela dela não aparece; a tela aberta
vem marcada. Ficam **"Trocar setor"**, o atalho para a outra operação (Regra A
abaixo) e o **Alt+0** do "Sair".

> ⚠️ **O MENU SAI DO MAPA, PELA CONTA DO PORTÃO** (`GET /api/telas/minhas`,
> `admin_telas.js`): as telas do `telas.js` que o `decidir` deixa abrir, mais as
> do sob medida pela chave `sobmedida.<permissão>` delas. Não há lista de telas
> no `nav.js`. **O desenho é o `public/menu_telas.js`** (desde 10/11/2026), que
> o `nav.js` carrega por uma tag de script. As devoluções são o **bloco 250** (251, 252, 253), e a porta
> `/devolucoes` deixou de ser `@logado`: abre para quem tem alguma chave delas.
>
> ⚠️ **O BOTÃO DE AÇÃO QUE A PESSOA NÃO TEM SOME** (R-TEL-04): `data-perm="chave
> outra.chave"` no botão, e o `nav.js` o esconde de quem não tem nenhuma delas
> (o `/api/telas/minhas` manda as permissões **da própria pessoa**). Ele nasce
> escondido, para não piscar. **Esconder é conforto, não segurança**: a rota
> continua recusando. Na fase 6 foram marcados 21 botões das telas do Admin;
> **o AJUSTE de 04/11/2026 marcou mais 23** — "Peça com problema" (101,
> `revisao.rejeitar`), ~~a caixa "Subir PDF" da Etiqueta de Venda (201,
> `pdf.subir`), o "imprimir" da 203 (`etiqueta.emitir`)~~ (as duas saíram com o
> upload único na 103, 05/11/2026), os dois "Liberar com
> divergência" da Conferência (202, `saida.liberar`), a decisão da divergência
> de leitura (204, `sku.cadastrar`), o "pedir" do ajuste (301), o aprovar e
> rejeitar dos ajustes de peça (302; os de material moram na 504 desde 11/11/2026), o cadastro de modelo, cor e tecido
> (402), o salvar e excluir da ficha (404) e as listas e o código do kit (902).
> A regra é: **marca quem tem a ação numa chave diferente da que abre a tela**
> — quem abriu a tela já tem a chave dela. **Botão novo de ação nasce com
> `data-perm`**, e o `teste_menu.js` tem a lista, botão a botão, com a chave.
>
> ⚠️ **A REGRA SÓ ESCONDE, NUNCA FORÇA A APARECER** (desde o AJUSTE de
> 04/11/2026). Ela pega o botão cuja marca não tem **nenhuma** chave da pessoa
> (`[data-perm]:not([data-perm~="a"]):not(...)`); o que ela tem segue a tela.
> Até ali o permitido levava `display:revert !important`, que passaria por cima
> de um botão que a **própria tela** esconde (`display:none`, como a caixa
> "Subir PDF" antes de saber quem é a pessoa). Nenhum dos 21 da fase 6 era
> escondido assim, então nada errado chegou ao ar. O Admin Geral não recebe
> regra nenhuma.
>
> ⚠️ **AS TELAS QUE JÁ ESCONDEM PELO SERVIDOR NÃO LEVAM `data-perm`**:
> Devoluções em andamento (os botões vêm de `lancar`, `acompanhar`, `dinheiro`
> e `baixar` da resposta), a confirmação da venda cancelada na Conferência
> (`pode_confirmar`), a aprovação do ajuste de estoque (`pode_aprovar`) e a
> decisão da contagem de peça (`pode_aprovar`). Ali quem decide é a rota, que
> também diz por que não.
>
> ✅ **NO AR E CONFERIDO EM 04/11/2026** (PR #285): o dono fez o backup, o
> deploy e o teste de segurança (telas 302, API 401, `/login` 200) e conferiu
> na tela o "Liberar com divergência" escondido do operador e visível para ele,
> o "Adicionar" de modelo escondido de quem não cadastra modelo e o "Peça com
> problema" escondido de quem não registra peça com problema — e disse *"bateu
> tudo"*.
>
> ⚠️ **A APARÊNCIA DO MENU NÃO É DESTA SPEC** — é da conversa de design. Aqui
> ele é funcional, no visual da barra de sessão.

**Rode `node teste_menu.js` e `node teste_atalho.js` ao mexer no `nav.js`, no
`/api/telas/minhas` ou num `data-perm`.** Cinco defeitos foram reintroduzidos um
a um, e cada um reprova; no AJUSTE dos botões, mais quatro (o "Liberar" sem
marca, a marca com a chave errada, o botão criado por JS sem marca e o
`display:revert` de volta).

### Regra A — toda tela interna tem a troca de operação

No **canto superior direito** de toda tela interna das duas operações, com o
mesmo lugar e o mesmo visual:

| Botão | Aparece para | Leva a |
|---|---|---|
| **Trocar setor** | todo mundo | `/setor` |
| **Sob medida →** (na medida padrão) | só quem alcança as duas operações | `/sobmedida` |
| **Medida padrão →** (no sob medida) | idem | a **primeira tela da medida padrão que a pessoa alcança** |

Ficam fora: o `/login`, a própria `/setor` e o portal da revenda (quando
existir). **Tela nova usa o `nav.js` da sua operação** (`/nav.js` no PCP,
`/sobmedida/nav.js` no módulo) e com isso já nasce com o botão.

> ⚠️ **ESCONDER O BOTÃO NÃO É SEGURANÇA.** Quem tranca continua sendo o
> `auth.js` e o portão do `tecido/montar.js`. O botão só evita mostrar um
> caminho que dá "sem permissão".

> ⚠️ **`destino.js` É O DONO ÚNICO DE "PARA ONDE A PESSOA VAI"**, e o
> `/api/auth/eu` e a resposta do login o devolvem em `destino` (`padrao`,
> `sobmedida`, `duas`, `inicial`). O login, a `/setor` e as duas barras leem
> dali. **A lista existia em duas cópias e elas já tinham divergido**: a do
> `login.html` só reconhecia `sobmedida` e `sobmedida_adm` como sob medida, e
> quem tinha só a área de **vendedor** ou de um dos **cinco setores da
> produção** voltava ao login depois de digitar o PIN. ~~Tela nova da medida
> padrão entra na lista `PADRAO` de lá.~~ **Desde 04/11/2026 o `PADRAO` sai do
> mapa de telas** (`telas.js`, a `area` e a `CHEGADA` de lá): tela nova entra
> no mapa (§10, "O MAPA DE TELAS").

> ⚠️ **O "← Medida padrão" DO RODAPÉ DO SOB MEDIDA SAIU.** Ele apontava para
> `/`, que é o admin, e quem não tinha admin caía em "sem permissão".

### Regra B — o texto não nomeia hierarquia

Em texto que **quem usa o sistema vê** — tela, botão, selo, erro, ajuda, nome
de permissão e o que os scripts escrevem no terminal — não entram **chefia,
chefe, patrão, dono, gestão**. O texto **nomeia a etapa** (*Enviar para
aprovação · Aguardando aprovação · Pendente de conferência*); quando precisa
nomear alguém, usa o **nível de acesso** (Operação, Supervisor, Admin, Admin
Geral) ou a **permissão** (*quem tem permissão para gerir cortes*).

> **Por quê:** quem aprova é decidido pela permissão, não pelo cargo. "Enviar
> para o admin" passa a mentir no dia em que a permissão vai para um
> Supervisor.

Ficam fora: comentário de código, este arquivo, `docs/` e o termo técnico
**"dono único"**.

> ⚠️ **TROCAR O TEXTO DE UMA PERMISSÃO É SÓ O `nome`, NUNCA A CHAVE.** A chave
> `sobra.propor` continua igual e o rótulo virou *"Propor correção de sobra"*:
> mudar a chave tiraria a permissão de quem já a tem, em silêncio (armadilha
> #13, §19).

> ⚠️ **TRÊS COISAS COM A PALAVRA FICAM, E O TESTE AS NOMEIA:** o valor gravado
> `origem='gestao'` em `lote_item` (é dado, não aparece em tela nenhuma) e os
> nomes das migrações 8, 13 e 21 do `tecido.db` (história do banco, já
> aplicada). As duas saídas de passivo já gravadas (#1 e #3) também ficam como
> estão; o que mudou foi o texto de uma rodada futura do script.

### O teste que segura as duas — `teste_linguagem.js` (13 casos)

Ele lê **o texto que pode chegar à tela** pelo `texto_visivel.js`: literais de
texto dos `.js`, texto e `<script>` dos `.html`, e deixa de fora comentário,
`<style>`, expressão regular e o comentário `/* */` do SQL dentro de template.
E confere que toda tela interna carrega o `nav.js` **da sua operação**.

> ⚠️ **O LEITOR TEM QUE SABER O QUE É REGEX, E O PRIMEIRO NÃO SABIA.** A
> varredura improvisada da fase 2 tratava a aspa de `/'/g` como começo de
> string e passava a ler comentário como texto — acusou dez comentários. Os
> seis primeiros casos travam o leitor (comentário, regex, divisão, HTML, SQL
> e "dono único") antes de confiar no que ele acha.

> ⚠️ **AS EXCEÇÕES SÃO NOMEADAS, E A ZUMBI REPROVA.** Cada uma tem arquivo,
> trecho e motivo; exceção que deixou de existir no código reprova o caso.
> Lista de exceção que só cresce é onde o texto proibido entra sem ninguém ver.

**Rode `node teste_linguagem.js` e `node teste_destino.js` ao criar tela, mexer
em texto de tela, mensagem de erro, nome de permissão, nas barras ou no
login.** Cinco defeitos foram reintroduzidos um a um e cada um reprova o seu
caso: texto de tela de volta, mensagem de domínio, nome de permissão, tela sem
barra e tela com a barra da outra operação. Um comentário com a palavra
**passa**, como deve.

> ✅ **AS QUATRO FASES ESTÃO NO AR DESDE 02/10/2026** — o botão pelo PR #169,
> os textos, o teste e este papel pelo #173 —, e o dono disse *"deu bom"* nas
> duas vezes. A spec foi para `docs/arquivo/`.
>
> ⚠️ **O QUE NÃO FOI RELATADO UM A UM:** os três perfis da barra (só medida
> padrão, só sob medida, as duas) e as frases novas dos fluxos de Sobras
> (propor correção) e Corte (pedir correção), que pedem uma sobra e um corte
> feito de verdade para aparecer. Prova que não foi feita se escreve como não
> feita (§4).

### ⚠️ ~~TRÊS~~ DUAS LISTAS DE TELAS NO SOB MEDIDA, e a tela nova entra nas duas (02/10/2026; o rodapé saiu em 10/11/2026)

> ⚠️ **DESDE 10/11/2026 O RODAPÉ DO SOB MEDIDA NÃO EXISTE** (menu único, §22):
> saíram o `NOMES`, o `ORDEM` e o `rodape()` do `tecido/public/nav.js`, e o sob
> medida usa o mesmo ☰ Menu da medida padrão. Ficam duas listas: a declaração
> (`tecido/nucleo/telas.js`, agora com `modulo` e `bloco`, que é como a tela
> entra no menu) e as portas da tela inicial. O texto abaixo é a história.

O módulo dizia que telas existem em **três** lugares: `tecido/nucleo/telas.js`
(a declaração, com a permissão), as **portas** da tela inicial
(`telas/inicio.html`) e o `NOMES`/`ORDEM` do `tecido/public/nav.js` (o
rodapé). Tela nova que entra só na primeira nasce com dois defeitos, e os dois
estiveram no ar até 02/10/2026:

- **O vendedor abria o sob medida e lia "Seu acesso ainda não alcança nenhuma
  tela"**, com Simulador, Pedidos e Revendas no rodapé da mesma página. A
  inicial tinha só as sete portas do estoque de tecido; as nove telas que
  vieram depois nunca ganharam porta, e quem não tem tela de estoque via a
  tela inicial dizendo que ele não tem acesso a nada.
- **O botão da bancada saía no rodapé escrito `/bancada`**: estava no `ORDEM`
  e não no `NOMES`.

**Rode `cd tecido && npm test` ao criar tela** — o `telas_listas.test.js`
(6 casos) recusa tela declarada sem porta na inicial ou sem `modulo` e `bloco`,
porta que aponta para tela que não existe, e o rodapé de volta no `nav.js`. Os dois defeitos foram
reintroduzidos, e cada um reprova o seu caso.

> ✅ **NO AR E CONFERIDO EM 02/10/2026** (PR #176). O dono fez o deploy e
> conferiu as duas telas: o vendedor passou a ver as portas dele na tela
> inicial do sob medida, e o rodapé mostra **Bancada**. O teste da §10 passou
> depois do deploy (telas 302, API 401, `/login` 200).
>
> ⚠️ **O `pm2 restart` NÃO PEGOU NESTE DEPLOY**: o `curl` do `/login` deu
> `000`, e o servidor só voltou com `pm2 delete expedicao && pm2 start
> server.js --name expedicao`. É a armadilha do §12 acontecendo de verdade —
> por isso o deploy do §13 passa a usar o par.

> ⚠️ **O CARTÃO "O CAMINHO DE UMA PEÇA" SÓ APARECE A QUEM CORTA TECIDO**
> (02/10/2026, PR #178). Ele descreve rolo → plano de corte → sobra →
> etiqueta, e aparecia também para o vendedor, que não faz esse trabalho.
> Hoje ele aparece só para quem alcança `/corte`, `/rolos`, `/sobras` ou
> `/etiquetas` (`ESTOQUE_TECIDO`, na `inicio.html`), e nasce escondido para não
> piscar antes do `/api/eu`. Ajuda que fala do trabalho de outra pessoa é
> texto que se aprende a não ler. ✅ No ar e conferido pelo dono no mesmo dia.

---

## 21. A central de relatórios — a 904 em abas e a 905 Minha produção (08/11/2026)

Spec `docs/specs/RELATORIOS-UNIFICADOS.md` (as quatro fases numa entrega só),
linhas em `docs/DECISOES.md`. O dono: *"tudo isso que temos de relatório … deve
estar concentrado em apenas um lugar"*, para a reunião de toda segunda, **em
quantidade, nunca em valor**.

- **A 904 Relatórios virou abas**: **Resumo da semana** (abre primeiro) ·
  Vendas · Produção · Expedição · Estoque · Devoluções · Por pessoa · Sob
  medida. As três últimas só aparecem para quem tem a chave delas (o ☰ Menu
  usa a mesma lista, `/api/telas/minhas`); esconder é conforto, quem tranca é a
  rota. Hash `#semana`, `#vendas`… e a aba lembrada neste computador.
- ⚠️ **A CENTRAL NÃO TEM CONTA PRÓPRIA** (a regra da central de pendências,
  #12): `relatorios_dominio.js` **não tem SQL** — o `teste_relatorios.js`
  recusa. Cada número vem do dono dele, por uma função de PERÍODO que nasceu
  ao lado da que já existia: a venda do `demanda_dominio` (`vendasPorDiaPeriodo`,
  `vendasPorMes`, `vendasPorSkuPeriodo`), a devolução do `devcaso_dominio`
  (`relatorioPeriodo` — o `relatorio(mes)` do mês **delega** a ele, e os 1104
  casos passam sem mudar o esperado), a embalagem e a baixa do `fluxo_estoque`
  (`periodo`), o despacho do `carga.js` (`despachoPorDia`, pela mesma `SAIDA` do
  adiantado: a coleta sai quando o caminhão leva), a urgência do `urgencia.js`,
  o acerto do `inventario_dominio.acuracidade` (ganhou `ate`), a coleta que
  não passou do `fim_dia.js`. As abas Devoluções e Sob medida chamam **as
  rotas da 252 e da 615**, sem cópia.
- ⚠️ **A 904 NÃO RECEBE PLANILHA** (AJUSTE de 08/11/2026): a porta é só a 401.
  Com **menos de 13 meses** de venda (o mínimo para o "× mesmo mês do ano
  anterior" ter número), a aba Vendas mostra a tarja âmbar *"as vendas começam
  em …"* e pede o relatório das vendas **de antes** dessa data pela 401 (quem já
  importou o ano lia "importe o ano" de novo) — o botão só para quem abre a 401
  (`/api/telas/minhas`), e para os outros só a frase. Com 13 meses ela some.
- **O Resumo da semana** é de **segunda a domingo**, a última completa, com a
  semana anterior e a **média das 4 semanas ANTES dela** (a própria não entra,
  senão puxaria a régua para si). Vendas em peça, devoluções e a taxa
  (devoluções ÷ vendas), embaladas, as que saíram na Conferência, o despacho
  no prazo e o item faltante **à parte** (a peça sai, não volta: não é
  devolução). A cor da seta diz se **melhorou**: devolução e item faltante
  subindo é vermelho. **Só semana que acabou**: pedir a semana em andamento (ou
  uma futura) volta para a última completa, e o ▶ para nela.
- ⚠️ **O MÊS DE HOJE COMPARA PELA PROJEÇÃO** (③ REVISÃO): 8 dias de novembro
  contra outubro inteiro dariam "−70%" em vermelho na tabela da reunião. O mês
  corrente vem `parcial`, com a projeção pelo ritmo do mês, e o crescimento dele
  é da projeção — e a tela escreve "pela projeção".
- ⚠️ **A FALTA DE ESTOQUE É O RETRATO DO ÚLTIMO PDF DO DIA**, e não a soma: o
  `aplicar` da urgência apaga as ordens do dia e refaz (R-URG-02), então a
  urgência da manhã resolvida antes do PDF da tarde não aparece. A tela diz.
- ⚠️ **"SEM REGISTRO" NÃO É ZERO.** A semana que termina antes do primeiro dado
  de um número sai `null`, e a tela escreve "sem registro". Todo número diz
  desde quando existe.
- ⚠️ **A VENDA CANCELADA FICA FORA** (o dono: *"são vendas que não saíram da
  empresa"*), e nenhum campo de dinheiro sai de rota nenhuma — o teste varre as
  chaves de todas as respostas. A aba Devoluções usa a rota da 252, que manda os
  totais em reais a quem tem `devolucao.dinheiro`: a 904 **não os desenha**.
- **`produtividade_dominio.js` é o dono de "quem fez quanto"**, pelo id do
  login gravado em cada linha (revisão, embalagem, etiqueta, reimpressão,
  conferência, devolução recebida, contagem). **Só quantidade e tempo** (D3):
  peça com problema, desfazer e bipe recusado não entram. O tempo é a
  **mediana, com o maior ao lado**. A linha sem id não é de ninguém — nunca se
  atribui pelo nome (#10) —, e quem embalou a caixa de uma venda continua não
  existindo (§9-B).
- **As três chaves de produtividade, que nenhuma tela usava (a forma "chave que nenhuma rota lê" da dívida 18), pegaram**:
  - `produtividade.propria` abre a **905 Minha produção** (`/minha-producao`,
    nível Operação, do tablet ou do computador — D4) e a rota `/api/rel/minha`,
    que **não aceita pessoa**: quem é vem do login (`quem.js`). Ela já estava nos
    setores de operação, e por isso **a 905 nasceu para eles** — exceção ao
    R-ALC-06 decidida pelo dono (linha em `docs/DECISOES.md`);
  - `produtividade.equipe` vê, na aba Por pessoa, a **distribuição sem nome**
    (pessoas, total, menor/mediana/maior por pessoa) — nenhum nome e nenhum id
    viajam, nem a ordem das pessoas. ⚠️ **Com menos de 3 pessoas na etapa, só o
    total** (③ REVISÃO): com uma, o "maior" é o número dela, e quem conhece o
    posto sabe quem é;
  - `produtividade.nominal` vê cada pessoa **com nome**.
  ⚠️ **AS TRÊS APARECEM NA TELA DE ACESSOS PENDURADAS NA SUA TELA** (AJUSTE de
  08/11/2026): a `propria` na 905, a `equipe` e a `nominal` na **904**. A
  `nominal` estava pendurada na 104 Problemas (ela também abre o resumo das
  peças com problema, `/api/rejeicao/resumo`, e continua abrindo). Só o lugar
  da caixinha mudou: ninguém ganhou nem perdeu permissão. **Para abrir a 904 a
  alguém da equipe**: Supervisor sem nome = *Ver relatórios* + *Ver painel do
  dia* + *Ver produção da equipe* (é o pacote do setor nativo Supervisor);
  com nome, um setor de nível Admin com *Ver produção com nome* junto.
  `/api/rel/minha` e `/api/rel/pessoas` têm linha própria no `permDaRota`,
  **antes** do `pre('/api/rel')` (senão cairiam em "Ver relatórios").
- ⚠️ **O RETRATO DIÁRIO DAS PENDÊNCIAS (R7, decisão do dono "(a)")**: a central
  só sabe o número de agora. `pendencias_dia.js` é o dono da tabela
  `pendencias_dia` (uma linha por dia, o **último** retrato), gravada pela rota
  da central a cada `resumo` ou `total` — a bancada e a TV perguntam a cada
  minuto. **Fora do modo teste** (como o `fechamento`), e **começa vazia no
  deploy**: antes disso é "sem registro". Falha ao gravar vai ao log e não
  derruba a central.
- **A Produção e o Estoque reaproveitam o painel gerencial e o histórico
  produzi × vendi que já existiam** (`/api/gerencial`, `painel.ver`). Quem abre
  a 904 sem `painel.ver` não os recebe: o bloco some, em vez de a tela quebrar
  (era o "achei no caminho" de 08/11).
- ⚠️ **O `CH` DOS GRÁFICOS MATAVA A BARRA** (③ REVISÃO, testador-tela): a 904
  declarava `const CH` e o `nav.js` declara `var CH`. O segundo script morria
  inteiro — sem ☰ Menu, Trocar setor, Sair, `data-perm` e tarjas —, e isso **já
  estava assim antes** desta spec. Hoje é `GRAFICOS`, e o `teste_relatorios.js`
  recusa nome de topo das duas telas igual a um do `nav.js`.

**Rode `node teste_relatorios.js` (68) ao mexer no `relatorios_dominio.js`,
no `produtividade_dominio.js`, no `pendencias_dia.js`, nas funções de período
dos donos, no `rel_route.js` ou nas duas telas** — e `node
teste_devolucao_casos.js` (o mês e o período têm que dar o mesmo). E **abra a
tela**: os números do resumo são texto montado.

> ✅ **NO AR DESDE 08/11/2026** (PR #319): o dono fez o backup, o deploy e o
> teste de segurança e disse *"deu tudo certo no deploy"*.
>
> ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** o Resumo da semana passado na reunião
> de segunda; o crescimento mês a mês com a planilha do ano importada; a 905
> aberta por alguém da bancada; e o primeiro dia de pendências gravado. Prova
> que não foi feita se escreve como não feita.

---

## 22. Como o sistema se organiza — módulo, bloco e o lugar de cada tela (10/11/2026)

Spec `docs/specs/ORGANIZACAO-DO-SISTEMA.md`, dez linhas em `docs/DECISOES.md`,
cartões **R-ORG-01 a R-ORG-15** em
[`docs/regras/organizacao.md`](docs/regras/organizacao.md). O dono: *"conforme a
gente vai criando as coisas, a gente não está organizando no local correto de
cada coisa"*. **A causa é uma só: a tela nascia onde a spec nasceu, e não onde o
assunto mora** — a 501 Compras ganhou dez abas, seis que não são compra.

> ⚠️ **O ☰ MENU AGRUPA POR MÓDULO → BLOCO → TELA NAS DUAS OPERAÇÕES** (fase 3,
> menu único, 10/11/2026), e o rodapé do sob medida saiu. ✅ **No ar desde 11/11/2026**
> (PR #330): o dono fez o deploy e disse *"deu tudo certo"*. ⚠️ **ainda não provado** com os três perfis num tablet de verdade, na
> fábrica (foi aberto num Chromium a 1440, 1024 e 768 px). Quem manda:
> - `GET /api/telas/minhas` (`admin_telas.js`) devolve cada tela com o `modulo`
>   e o `bloco` declarados, os módulos **em lista, na ordem do `modulos.js`** (a
>   da spec: Comercial, Planejamento, Produção…) e o nome dos blocos;
> - `public/menu_telas.js` é o **desenho único**, carregado pelo `nav.js` das
>   duas operações (`public/nav.js` e `tecido/public/nav.js`, que ganhou o
>   ☰ Menu na barra de cima). O título do bloco só aparece quando a pessoa tem
>   telas de mais de um bloco no módulo; dentro do bloco, a ordem é o número
>   (escolhas confirmadas pelo dono);
> - a 601 Início fica em Administração, como o §5 manda;
> - **ninguém ganhou nem perdeu tela**: o `teste_mapa.js` passou sem mudar o
>   esperado, e o `teste_menu_unico.js` confere, pessoa a pessoa, que o menu tem
>   exatamente as telas que o portão de cada operação deixa abrir;
> - a lista do que está fora do lugar encolheu de 34 para **8** (as seis abas da
>   501, `302/material` e `902/horarios`) — e para **1** em 11/11/2026, com a fase 2
>   da ARRUMAR-O-LUGAR, e para **0** com a fase 3 —, e o **Financeiro foi inaugurado** (a 616);
> - ⚠️ **a tela de Acessos (901) continua agrupando pela centena** (`moduloDe`),
>   de propósito: mudá-la é na tela de permissão, e ficou para depois.
>
> ⚠️ **AS TELAS DO SOB MEDIDA NO MENU SAEM DO PORTÃO DE LÁ, E NÃO DA CHAVE
> ESCRITA** (③ REVISÃO): `admin_telas.js` monta o usuário do sob medida
> (`daSessaoDoPcp`, com as chaves do `permissoesDe`, as que o portão recebe) e
> pergunta o `pode` de lá. Quem está só num dos cinco setores de bancada recebe a
> entrada e a bancada **pelo setor** (POR_SETOR), sem `sobmedida.modulo.entrar`
> escrita: pela chave, o menu dele vinha **vazio**, e desde o menu único o menu é
> a navegação do sob medida. E quem tem uma chave `sobmedida.*` solta, sem a
> entrada, não vê no menu tela que o portão nega.
>
> **Rode `node teste_menu_unico.js` (27) ao mexer no `menu_telas.js`, nos dois
> `nav.js`, no `/api/telas/minhas` ou no `modulos.js`.** Ele acrescenta ao banco
> de exemplo, só para ele, os cinco setores de bancada, a exceção solta e uma
> pessoa com as duas operações. Oito defeitos foram reintroduzidos um a um, e cada
> um reprova: a tela no bloco da centena (1), o rodapé de volta (3), tela do sob
> medida a mais (1) e a menos (1) que o portão, a régua da chave escrita (2), os
> módulos fora da ordem no servidor (1) e no desenho (1), e o título do bloco
> sempre (1). Se o `/menu_telas.js` não carrega, o menu diz *"Não deu para
> carregar o menu"*. ⚠️ O `teste_menu.js` mudou o exemplo dele para o formato novo (o
> módulo pela chave, com o bloco); o que ele trava não mudou.

> **Fase 2 (10/11/2026), o que veio antes do menu:** Toda
> tela das duas operações declara `modulo` (o do **assunto**), `bloco` e `liga`
> no `telas.js` e no `tecido/nucleo/telas.js`; as abas da 501 também têm módulo
> (as "partes" da 302 e da 902 saíram em 11/11/2026, nas fases 2 e 3 da ARRUMAR-O-LUGAR). A lista dos 18 módulos, os blocos, as
> faixas, os números antigos e a lista do que está fora do lugar moram **num
> lugar só**, o `modulos.js`. ✅ No ar desde 10/11/2026 (PR #328): o dono fez o
> deploy e disse *"deu tudo certo"*. Valem também o 📍 LUGAR (§0) e a seção
> "Onde mora" (`docs/specs/README.md`, regra 5).
>
> ⚠️ **NO MAPA, `modulo` É O DO ASSUNTO, NÃO A CENTENA.** Código que copia a linha
> da tela e põe a centena num campo `modulo` tem que pôr a centena **depois**:
> `Object.assign({ modulo:centena }, t)` deixava o `modulo` da tela passar por
> cima, e a tela de Acessos (`acesso.js`, `todasAsTelas`, que o `mapaDeAcessos` e
> a grade usam) quebrou assim no
> `teste_acesso.js`. Hoje é `Object.assign({}, t, { modulo:centena })`.
>
> ⚠️ **FORA DO LUGAR É A ABA OU A PARTE DE OUTRO ASSUNTO** (desde a fase 3). A
> tela está fora quando o módulo em que o menu a mostra (`moduloHoje`) não é o
> do assunto — e desde o menu único os dois são o mesmo, então nenhuma tela está
> na lista `FORA_DO_LUGAR`. O teste **exige** isso: item arrumado que fica na
> lista reprova.

> ⚠️ **A 501 FICOU SÓ COM COMPRA, E O FISCAL FOI INAUGURADO** (spec
> `ARRUMAR-O-LUGAR` fase 2, 11/11/2026, no ar desde 11/11/2026, PR #336 — o dono fez o
> deploy e disse *"deu tudo certo no deploy"*). Seis abas da 501
> viraram telas: **1101 Materiais**, **1102 Fornecedores**, **1103 Almoxarifados e
> endereços** (Cadastros), **1201 Recebimento retido** (Almoxarifado), **1301
> Notas fiscais de compra** e **1302 Certificado digital** (Fiscal). O que parece
> bug e não é:
> - **a tela nova é o mesmo `index.html` do Admin**, servido com a aba de Compras
>   e o `cmp` dela (`telas.js`, campo `cmp`; `admin_telas.js` o manda no
>   `TELA_ADMIN`): o `compras_abas.js` desenha só aquela aba, sem a faixa. O
>   código da aba não mudou, e o registro dela diz a tela (`tela:1101`);
> - **cada uma abre com a regra que MOSTRAVA a aba na 501** (o `le` do registrar,
>   quando havia, senão o `perms`), conferido pessoa a pessoa no
>   `teste_501_so_compra.js`. O ganho é nomeado: a chave que é o trabalho da tela
>   abre a tela mesmo sem chave da 501 (`recebimento.liberar` a 1201;
>   `nota.lancar` e `custo.ver` a 1301) — a rota já aceitava a chave. **Decisão do
  dono (11/11/2026, linha em `docs/DECISOES.md`)**: fica assim, para quem lança
  nota ou libera retido não precisar ganhar a área de compras inteira;
> - **a central de Pendências leva cada linha à tela nova** (ou à 504), e os
>   ajustes antigos são duas linhas: peça (302) e material (504), cada uma
>   contando o que a tela dela mostra (#12);
> - **o link antigo** (`/admin/compras#notas`, e a aba lembrada neste computador)
>   leva à tela nova; a 501 abre só com Lista de compras, Pedidos, Compra rápida
>   e Compra programada;
> - **a aprovação da contagem de material e os ajustes antigos de material saíram
>   da 302 e moram na 504** (decisão do dono "a"), no `public/aprov_material.js`:
>   a 504 abre também com `contagem.aprovar` e `contagem.ajustar`, o bloco só
>   aparece a quem tem a chave, e o ajuste antigo de material só se rejeita (o
>   servidor recusa aprovar, 410). A 302 é de peça;
> - **a tela de Acessos agrupa as telas novas pelas centenas 1100, 1200 e 1300**
>   (`telas.js`, `MODULOS`), e a caixinha de cada ação pendura na tela nova; a
>   chave não mudou (#13);
> - **a lista do que está fora do lugar ficou só com `902/horarios`**, que saiu na
>   fase 3 (bloco logo abaixo).
>
> **Rode `node teste_501_so_compra.js` (93) ao mexer no `compras_abas.js`, nas
> telas 1101–1302, na 504, no `aprov_material.js` ou no destino de uma linha
> da central de Pendências.**

> ⚠️ **OS AJUSTES DA FÁBRICA MORAM NA 906 PARÂMETROS, E O FORA DO LUGAR ZEROU**
> (spec `ARRUMAR-O-LUGAR` fase 3, 11/11/2026, no ar desde 11/11/2026, PR #340 — o
> dono fez o deploy e disse *"deu tudo certo no deploy"*; duas
> linhas em `docs/DECISOES.md`). A tela `/parametros` (Administração · Comum)
> juntou quatro partes, cada uma pela rota de sempre e só para quem tem a chave
> dela:
> - ~~**horários de corte e despacho**, por dia da semana~~ — **no mesmo dia
>   foram para a 206 Horários de coleta** (AJUSTE D12, construído, falta subir) (AJUSTE, decisão do dono: é o assunto
>   dela; §8), e a 906 só aponta o caminho. A regra existia **sem tela nenhuma**
>   (a dívida 18): a parte "horários" da 902 era só a chave;
> - **o segundo bipe na Conferência** (era um card da 902; muda quem é nível
>   Admin, `@admin`, como sempre);
> - **os parâmetros do plano de corte do sob medida** (era a aba Parâmetros da
>   606) e **os números do prazo e os feriados** (eram o card da 610), pelas
>   rotas do sob medida (`/sobmedida/api/parametros`, `/prazo`, `/feriados`),
>   sem conta própria. O que parece bug e não é:
> - **a 906 é de nível SUPERVISOR, e a spec dizia Admin** (decisão do dono): as
>   chaves do sob medida são de Supervisor (R-SMA-02), e o setor "Sob medida /
>   Cadastros" perderia os parâmetros e os feriados. As partes da medida padrão
>   continuam só para Admin, porque as chaves delas são de Admin;
> - **ela abre com `sobmedida.parametro.ler`, `sobmedida.parametro.editar`,
>   `producao.corrigir` (desde 25/11/2026, a etiqueta parada, §25) ou o
>   nível Admin** (a `horarios.editar` saiu com os horários) — o ganho nomeado é quem é
>   Supervisor com a `parametro.ler` abrir a tela só para ler o que a rota já
>   lhe entregava;
> - **a prévia "Enviando agora: pronto na …" FICOU na 610**, e junto, só para
>   ler, os quatro números do prazo e os feriados (decisão do dono; ③ REVISÃO: o
>   vendedor os lia ali e não abre a 906) — o que saiu da 610 foi o MUDAR;
> - **a 906 redesenha só o card salvo, e devolve o digitado e não salvo das
>   outras linhas, marcado como "Não salvo"** (③ REVISÃO, §12): o "0,7" no peso
>   da sobra sumia calado quando se salvava a margem;
> - **o parâmetro de texto vai como texto** (a hora do corte do prazo, `17:00`,
>   virava NaN — e a aba antiga da 606 tinha o mesmo defeito: só a 610 a
>   salvava), vazio recusado na tela; e o **último número de pedido do Decorsoft
>   só grava inteiro, ou vazio** (`tecido/nucleo/config.js`): com uma letra, todo
>   envio de pedido do sob medida pararia;
> - **a caixinha `sobmedida.parametro.ler` pendura na 602 Corte** (são o Corte e
>   as Sobras que leem os parâmetros), a `parametro.editar` na 906 e a
>   `horarios.editar` na 206. Nenhuma chave mudou de nome nem de nível (#13);
> - **o horário impossível é recusado** (`25:99`, `9h`, vazio): 400 dizendo o
>   dia e o campo, e **nada grava**, nem o campo certo do mesmo envio. Até aqui
>   ele era descartado calado e a resposta dizia `ok`; campo ausente continua
>   ficando como estava;
> - **o `/api/telas/minhas` diz `nivel_admin`** (o nível da própria pessoa), para
>   a tela saber se mostra o segundo bipe;
> - **`/parametros` entra na lista `TELAS` do `auth.js`** (tela fora do `/admin/`,
>   #3) e no teste de segurança da §10;
> - **a lista do que está fora do lugar está VAZIA**: o que sair do lugar amanhã
>   entra nela, com a spec que arruma.
>
> ⚠️ **TODO AJUSTE DA 906 DIZ A TELA ONDE VALE** (AJUSTE de 24/11/2026, decisão
> do dono: *"deve informar de qual tela é a informação"*). Cada card e cada linha
> escreve *"vale na 102 Embalagem →"*: o número, o nome e o endereço saem dos dois
> mapas pelo `parametros_onde.js` (dono único da ligação chave → tela, rota `GET
> /api/parametros/onde`, de quem abre a 906), nunca escritos à mão. A tela que a
> pessoa abre vira link; a que ela não abre fica só escrita; sem tela conhecida,
> nada. **Parâmetro novo na 906 entra no `ONDE` do `parametros_onde.js`** — o
> `teste_parametros_onde.js` (63) reprova o do sob medida (lido do banco novo de
> lá) e os da medida padrão sem a tela. ✅ **No ar desde 24/11/2026** (PR #372): o dono
> fez o deploy e disse *"deu certo o deploy"*.
>
> **Rode `node teste_parametros.js` (113) ao mexer na 906, no horário padrão da
> 206, no `POST /api/config/horarios`, no card do segundo bipe, na aba Parâmetros
> que saiu da 606 ou no calendário da 610** — e `node teste_horario_coleta.js`
> na 206.

**A fábrica tem duas operações; a venda tem três canais.**

| | Quais são | Onde aparece |
|---|---|---|
| **Operação** | Medida padrão · Sob medida | Produção, Planejamento, Almoxarifado, Estoque de produto pronto, Cadastros |
| **Canal** | Mercado Livre · Revenda · Consumidor final | Comercial, Financeiro, Pós-venda, Relatórios |

**Os 18 módulos — a lista é fechada (R-ORG-01).** Módulo novo só com o dono.

| Faixa | Módulo | Situação em 10/11/2026 |
|---|---|---|
| 100 | Produção | existe |
| 200 | Expedição | existe |
| 250 | Pós-venda | existe (hoje "Devoluções") |
| 300 | Estoque de produto pronto | existe (hoje "Estoque") |
| 400 | Planejamento | existe |
| 500 | Compras | existe, carregando o que não é dela |
| 600 | **fechada** — as 16 telas do sob medida ficam com o número; nenhuma nasce aqui | — |
| 700 | Frota | reservado |
| 800 | Mercado Livre (integração) | reservado |
| 900 | Administração | existe (hoje "Sistema"); desde 21/11/2026 também a 907 Manual (§26) |
| 1000 | Comercial | existe em parte (609–611) · consumidor final reservado |
| 1100 | Cadastros | existe (402–404, 902, 606/608 e, desde 11/11/2026, 1101–1103) |
| 1200 | Almoxarifado | existe (502–504, 603–605 e, desde 11/11/2026, 1201) |
| 1300 | Fiscal | existe desde 11/11/2026 (ARRUMAR-O-LUGAR fase 2): a 1301 e a 1302 |
| 1400 | Financeiro | existe desde o menu único (10/11/2026): a 616 |
| 1500 | Instalação e entrega | reservado |
| 1600 | Relatórios e indicadores | existe (904, 905, 607, 615) |
| 1700 | Pessoas | reservado |
| 1800 | Portal da revenda | reservado |

> ✅ **AS FAIXAS DE 1000 EM DIANTE FORAM CONFIRMADAS PELO DONO EM 10/11/2026**
> (linha em `docs/DECISOES.md`): as nove centenas de três dígitos já estavam
> ocupadas. **Reservado** = está no mapa e só aparece no menu com a primeira tela;
> a spec que a cria diz que está **inaugurando** o módulo — e o `teste_lugar.js`
> recusa tela **no lugar** dentro de módulo reservado (tem que virar "existe").
>
> ⚠️ **RELATÓRIOS ACEITA OS DOIS TIPOS DE BLOCO** (decisão do dono, 10/11/2026,
> tipo `misto` no `modulos.js`): o relatório de produção sai por operação (905,
> 607, 615), o de venda por canal. O R-ORG-05 da spec o punha só em canal.
>
> ⚠️ **TELA NOVA NASCE NA FAIXA DO MÓDULO DELA, E A LISTA DE NÚMEROS ANTIGOS NÃO
> CRESCE.** `NUMEROS_ANTIGOS` (os 45 de 10/11/2026 e a 203 vaga) é o que deixa a
> 402 ficar com o número sendo de Cadastros; o `teste_lugar.js` a compara com a
> de 10/11/2026.

| Cartão | Regra em uma linha |
|---|---|
| R-ORG-01 | A lista de módulos é fechada (18); módulo novo só com o dono e linha em `DECISOES.md` |
| R-ORG-02 | A tela mora no módulo do **assunto** dela, nunca no da spec que a criou |
| R-ORG-03 | Nenhuma tela nasce solta: módulo que existe, reservado que se inaugura, ou módulo novo proposto — e aí para |
| R-ORG-04 | Aba só do mesmo assunto da tela; aba de outro assunto é tela |
| R-ORG-05 | O segundo nível é o **bloco**: operação (produção), canal (venda) ou Comum |
| R-ORG-06 | O número não muda (R-TEL-02); tela nova na faixa do módulo; o menu sai do módulo, não da centena |
| R-ORG-07 | Toda tela declara a que se liga (de que depende e o que alimenta) |
| R-ORG-08 | Um menu só para as duas operações: módulo → bloco → tela; o rodapé do sob medida sai |
| R-ORG-09 | Um cadastro só por coisa (material, parceiro, almoxarifado), com a marca da operação |
| R-ORG-10 | Um saldo só por material; a separação é na ficha, no relatório e no custo |
| R-ORG-11 | Duas fichas técnicas, um cadastro de material |
| R-ORG-12 | Dois bancos; o `dados.db` é dono do que é comum, o sob medida lê pela porta; fundir não está decidido |
| R-ORG-13 | Quatro travas: a conversa, a seção "Onde mora", o 📍 LUGAR e o `teste_lugar.js` |
| R-ORG-14 | O que está fora do lugar é uma lista nomeada que só encolhe; item arrumado e ainda na lista reprova |
| R-ORG-15 | O Decorsoft é referência de organização, não de regra |

**Rode `node teste_lugar.js` (25) ao criar tela, aba (inclusive no
`compras_abas.js`) ou módulo, ou ao mexer no `modulos.js`, no `telas.js` ou no
`tecido/nucleo/telas.js`.** Nove defeitos foram reintroduzidos um a um, e cada
um reprova (mais seis na ③ REVISÃO, um a um: o módulo ou o bloco trocado numa
tela ou numa parte que o inventário não conferia — ele passou de 26 para as 45
telas e as duas partes; hoje são 55 telas e nenhuma parte): tela sem módulo (2), módulo inventado (3), aba de outro assunto fora
da lista (2), aba registrada sem declaração no mapa (1), tela nova na faixa 600
(3), item arrumado esquecido na lista (2), bloco "Revenda" numa tela de Produção
(2), a lista de números antigos crescendo (1) e tela nova fora da faixa do módulo (2).
⚠️ **Só as abas da 501 estão declaradas no mapa**: a aba nova numa tela que não
declara abas (401, 904, 252) não é vista pelo teste, e a regra vale pelo 📍 LUGAR.
⚠️ **Tela nova também entra no `INV` do teste**, com o módulo e o bloco do "Onde
mora" da spec dela — o caso do inventário exige as telas do mapa, todas, e
reprova a tela nova que não está lá. Não é para mexer no número: é para declarar.

> ⚠️ **O QUE ESTÁ FORA DO LUGAR HOJE, E NÃO É PARA "CONSERTAR" DE PASSAGEM**
> (R-ORG-14): **nada desde 11/11/2026** — ~~os horários da 902~~ foram para a 906
> Parâmetros (ARRUMAR-O-LUGAR fase 3), e no mesmo dia para a 206 Horários de
> coleta (D12, §8).
> ~~103, 402–404, 502–504, 902, 904, 905 e as 16 do sob medida~~ saíram com o
> menu único; ~~a 302 na parte de material e as seis abas da 501~~ saíram em
> 11/11/2026 (ARRUMAR-O-LUGAR fase 2). O que sair do lugar amanhã e não for movido
> na mesma entrega entra na lista, e mover
> qualquer uma é das specs seguintes (§8 da spec: `CADASTRO-DE-MATERIAL`,
> `ALMOXARIFADO-E-FISCAL`, `FICHAS-NO-CADASTRO-UNICO`, `FINANCEIRO`), cada uma com
> conversa própria no Projeto.
>
> ⚠️ **"NÃO CRIAR TELA NOVA" DEIXOU DE SER MOTIVO PARA PENDURAR ABA** (R-ORG-04).
> Foi exatamente o que a `COMPRAS-E-RECEBIMENTO` fez com a 501.
>
> ⚠️ **A 204 PENDÊNCIAS FICA EM EXPEDIÇÃO** de propósito: ela junta pendência de
> vários módulos, e a maior parte das linhas é de lá, até uma spec decidir.

---

## 23. O dinheiro nas telas — a regra do valor (11/11/2026)

Spec `docs/specs/ARRUMAR-O-LUGAR.md`, fase 1; linhas de 11/11/2026 em
`docs/DECISOES.md`; cartões **R-VAL-01 a R-VAL-07** em
[`docs/regras/valor.md`](docs/regras/valor.md). O dono: *"sempre que uma tela
tiver valor, ela tem que estar linkada ao acessos. Então, a gente assinala ou
não assinala essa opção para que a pessoa tem ou não tem acesso a ver a tela com
dinheiro, com valores."*

- **Toda tela com dinheiro declara a chave do valor no mapa** (`valor:[…]` no
  `telas.js` e no `tecido/nucleo/telas.js`). Hoje: 301, 302 e 404 → `custo.ver`;
  501 e 1301 → `compras.valores`; 252 → `devolucao.valores`; 603, 604, 606 e 607 → a
  `custo.ver` do sob medida; 608–611, 614–616 → `preco.ver`. ⚠️ **Uma chave de
  VER por tela**: `pedido.pagar` (Pix e banco) e `devolucao.dinheiro` (os totais
  e as decisões) são AÇÕES, e na tela de Acessos apareceriam como "Ver valores"
  dando muito mais que ver (③ REVISÃO). ⚠️ **A 602 Corte não tem `valor`**: não
  mostra dinheiro, e a linha "os valores não aparecem" acenderia todo dia para
  o cortador.
- **Na tela de Acessos**, debaixo de cada tela com dinheiro, a linha **"R$ Ver
  valores (R$) desta tela"**. A mesma chave em duas telas é uma permissão só, e
  as caixinhas andam juntas.
- **Sem a caixinha, a tela abre sem o dinheiro, e quem tira é o servidor**: o
  campo nem viaja, a tela escreve "—", e a barra diz uma vez *"Os valores em R$
  desta tela não aparecem para o seu acesso."* (`sem_valor` do
  `/api/telas/minhas`, desenhado pelo `public/menu_telas.js` nas duas operações).
- ⚠️ **`valor.js` É O DONO ÚNICO DE "ESTA PESSOA VÊ ESTE DINHEIRO?"**, com a
  lista de quem lança vê o que lança (R-VAL-04): `compras.valores` ← quem cria,
  aprova ou paga pedido, lança nota ou preço, ou tem `custo.ver`;
  `devolucao.valores` ← `devolucao.dinheiro`; a `custo.ver` do sob medida ←
  `rolo.nota`; a `preco.ver` ← quem lança preço no Catálogo, boleto ou limite de
  crédito (quem só monta pedido, não: ali o preço é calculado). As rotas do
  Compras e da 252 e a barra perguntam a ele, e a tela de Acessos escreve debaixo
  da caixinha *"também vê sem esta caixinha quem tem: …"* — desmarcada, ela não
  tira o valor de quem lança.
- ⚠️ **NO SOB MEDIDA SÃO DUAS PODAS**, no `tecido/dominio/custo.js`: `podarVenda`
  (`preco.ver`: catálogo, simulador, pedido e o PDF dele, quadro, indicadores,
  revendas, financeiro) e `podarCusto` (`custo.ver` ou `rolo.nota`: corte,
  sobras, rolos, cadastros, painel, produção). A `custo.ver` **não mudou de
  chave**, só de rótulo (#13). A poda de venda também tira o texto com "R$" (o
  `base` da linha da conta do pedido).
- ⚠️ **O BACKFILL RODOU UMA VEZ SÓ** (`config.seed_valor_1`): `devolucao.valores`
  a quem lançava ou acompanhava devolução, `compras.valores` a quem tinha
  `compras.ver`, `preco.ver` a quem tinha a `custo.ver` do sob medida. Ninguém
  perdeu nada no deploy; rodar de novo devolveria a chave a quem o dono tirou.
  As três saem do retrato de antes pelo nome (`perfis_acesso.js`). ⚠️ **E a
  conta é pessoa a pessoa** (③ REVISÃO): quem tinha a chave de origem
  REVOGADA por exceção herdaria a de valor pelo setor; o seed compara as
  permissões efetivas antes e depois e cria a exceção que revoga a nova. Na 252
  há duas origens: quem perdeu o lançar mas acompanha continua vendo.
- ⚠️ **A 404 ABRE A FICHA SEM O CUSTO**: até aqui a leitura da ficha (e a das
  fórmulas) pedia `custo.ver` ou `compras.ver`, e quem abria a tela com
  `modelo.cadastrar` via a tabela vazia. A leitura passou às chaves da 404 (a
  fórmula não tem dinheiro). Gravar continua como era.
- ⚠️ **O DINHEIRO TAMBÉM VEM ESCRITO, e sai junto**: os avisos do comparar ("o
  desembolso de B é R$ 60.00 menor"), o texto com "R$" no sob medida, e o total
  que o marco "enviado" do pedido do sob medida escreve no detalhe sem "R$". E
  o **orçamento e o comprovante do pedido de compra** (arquivos com preço) só se
  baixam com a caixinha das compras — como o anexo da nota —, e nem aparecem
  na lista do detalhe do pedido: a conta é uma só, o `anexo_compra.js`.
- **Os seis vazamentos que a varredura achou, fechados**: o `custo_direto` do SKU
  no `/api/skus` (ia a qualquer pessoa logada); os valores da 252 (a "poda" usava
  as chaves que abrem a tela); e, no sob medida, o valor da sobra no pedido de
  descarte, a nota e o preço no histórico do rolo, o PDF do pedido e o "R$" no
  texto da conta.
- ⚠️ **`subtotal` E `total` NÃO ESTÃO NA PODA DO COMPRAS**: na lista de compras o
  `subtotal` da origem é QUANTIDADE (peças × consumo), e em outras leituras o
  `total` é contagem. Só a lista de compras corta o `total` (o previsto).
- **A 904 continua sem valor** nesta fase; o valor dela, pela chave do assunto, é
  da fase 5 da spec.

**Rode `node teste_valor.js` (109, sobe o servidor de verdade numa porta livre —
nunca na 3010) e `cd tecido && npm test` (o `valor.test.js`) ao mexer em tela com
dinheiro, numa rota que leve valor, no `valor.js`, no `custo.js` do sob medida, no
mapa ou na tela de Acessos.**

> ✅ **NO AR DESDE 11/11/2026** (PR #334): o dono fez o backup, o deploy e
> disse *"deu tudo certo no deploy"*. ⚠️ Ainda não provado com dado real:
> a caixinha marcada e desmarcada na tela de Acessos com uma pessoa de verdade, e
> o vendedor do sob medida sem a `custo.ver`. Prova que não foi feita se escreve
> como não feita.

---

## 24. As duas fichas no cadastro único de material (11/11/2026)

Spec `docs/specs/FICHAS-NO-CADASTRO-UNICO.md` (as cinco fases numa entrega só),
quatro linhas de 11/11/2026 em `docs/DECISOES.md`, cartão **R-CMP-09** em
[`docs/regras/compras.md`](docs/regras/compras.md). O dono: *"se a gente não
unificar esse cadastro de materiais já vamos começar bagunçado. Cadastro de
materiais é uma coisa, ficha técnica é outra."*

| Dono único | O quê |
|---|---|
| `material_dominio.js` | o código de cadastro (`codigoCadastro`), o "usado em" das duas fichas e a regra de "pela ficha" (`podeSairPelaFicha`) |
| `baixa_material_dominio.js` | o que a peça embalada tira do material (a baixa pela ficha) e o consumido por operação |
| `material_extra_dominio.js` | a tabela `material_extra`: a peça com problema, a recusada e a baixa que falhou, decididas na 106 |
| `tecido/dominio/ficha_material.js` | a lista de material da ficha do sob medida, o custo dela, a lista congelada na aprovação e a baixa uma vez por peça |

O que parece bug e não é:

- ⚠️ **O CÓDIGO `MAT-0001` NÃO TEM COLUNA**: sai do id do `componente`, que é
  AUTOINCREMENT (nunca repete, nunca muda, nunca se reaproveita). O material de
  antes ganha o dele na hora. O "Código (opcional)" de sempre é outro campo
  (código de barras ou do fornecedor).
- ⚠️ **O `sm_componente` NÃO É MATERIAL**: é a peça de produção do sob medida
  (setor, etiqueta, o preço do bandô). Ele fica; o material vem numa **lista ao
  lado** (`sm_ficha_material`, aba "Lista de material" do Catálogo 608),
  apontando o material da 1101 pela porta. **Nenhuma etapa da produção mudou**,
  nas duas operações.
- ⚠️ **A FÓRMULA DO SOB MEDIDA É A DA 404** (`formula.js`, a única porta, sem
  eval), com largura e altura em **centímetros** — o sob medida guarda mm por
  dentro e divide por 10. O custo da lista é a conta da 404 (o melhor preço das
  ofertas); sem preço, indefinido, nunca zero. **O preço de venda não mudou.**
  ⚠️ **O CUSTO DA LISTA APARECE SÓ NA 404, E NÃO NO SIMULADOR** (decisão do
  dono, 11/11/2026): o simulador é do lado do preço (R-VAL-05) e o vendedor tem
  a `custo.ver` do sob medida — ele veria o preço de compra do PCP. Na 404, o
  "Conferir numa medida" de cada produto do sob medida (`GET
  /api/catalogo/sobmedida/:id/medida`, as chaves da 404, medida em cm) mostra a
  lista e o R$ **só a quem tem a `custo.ver` do PCP** (o servidor poda). O total
  é **o que entra sempre**, e o que depende de escolha sai **por escolha** (com
  bandô +R$ X · com comando +R$ Y), nunca somado: com e sem comando não andam
  juntos, e somar tudo seria o custo de uma persiana que ninguém vende. A linha
  de escolha sem preço não torna indefinido o que entra sempre, e a **quantidade
  negativa** tem custo indefinido — nunca desconta do total (③ REVISÃO). A porta do sob
  medida é a `naMedida` (`ficha_material.js`). O simulador mostra só a quantidade.
- ⚠️ **"PELA FICHA" SÓ POR QUANTIDADE E COM CONTAGEM NA 504** (muda a R-CMP-09).
  O rolo (por volume) tem o saldo pela soma dos volumes e nunca sai pela ficha.
  O material marcado sai na **EMBALAGEM**: na medida padrão na mesma transação do
  +1 (num ponto de salvamento próprio — falhou, desfaz só a baixa, a peça embala
  e a falha vira material extra, #6); no sob medida **depois** da transação da
  bancada (o saldo é do outro banco), uma vez por peça (`baixado_em`). **A
  devolução reembalada não baixa** (`montagem.modo` guarda o modo da fila).
- ⚠️ **COM O MODO TESTE DO PCP LIGADO, A BAIXA DO SOB MEDIDA ESPERA** (③
  REVISÃO, `porta_material_sm.js`): o sob medida não tem modo teste — toda peça
  de lá é de verdade —, e o gatilho marcaria a baixa como teste, que o "apagar
  tudo" desfaria pela foto com a peça já marcada como baixada. A linha fica
  "esperando" e baixa na próxima embalagem depois de o modo desligar. O material
  extra da recusa de lá nasce de verdade (`teste=0`), e **a 106 recusa decidir
  linha de verdade com o modo teste ligado** (409).
- ⚠️ **A QUANTIDADE TEM TRÊS CASAS, COMO O SALDO**: a linha de ficha abaixo de
  0,001 por peça fica de fora (dita), em vez de desfazer a baixa do SKU inteiro;
  na 106, número escrito pela metade ("3abc") é recusado. **A linha de ficha que
  não deu quantidade** (fórmula que não avalia na medida, SKU sem medida) de um
  material pela ficha **vira "material extra a decidir"**, nas duas operações —
  e ⚠️ **a sugestão dessa linha é SÓ o material que faltou, sem quantidade**: o
  resto da ficha já baixou, e sugeri-lo faria o "baixar" sem mexer tirar duas
  vezes. O Supervisor digita a quantidade; vazio é recusado. **A fórmula que dá
  negativo** também vira essa linha — nas duas operações, inclusive o negativo
  minúsculo (−0,0004), que o cálculo do sob medida não arredonda a zero. **O SKU de revenda** (custo pendente) não:
  só a medida pendente conta a ficha do modelo.
- ⚠️ **A BAIXA QUE ESPEROU SAI EM NOME DE QUEM EMBALOU** (`sm_pedido_material.
  embalado_por`, `_id`, `_em`), e o `baixado_em` é a data da embalagem. A linha do
  livro de material nasce com a hora em que a baixa andou (o saldo anda quando
  anda), mas com quem embalou.
- ⚠️ **O CONSUMIDO POR OPERAÇÃO CONTA A PEÇA EMBALADA MESMO QUANDO A BAIXA
  FALHOU**: ele mede o que a peça gastou fisicamente (embalagens × ficha), e não
  o que o livro baixou — por isso é "estimado" para quem sai pela contagem.
- ⚠️ **A PEÇA COM PROBLEMA E A REFEITA NÃO BAIXAM SOZINHAS**: viram "material
  extra a decidir" (a ficha como sugestão), e quem tem `material.extra` decide
  na **106 Material extra** (Produção · Comum · Supervisor). **Quem registrou o
  problema não decide**; decidida não se decide de novo; só baixa material por
  quantidade. A linha parada aparece na central de Pendências.
- ⚠️ **`material.extra` NASCE SÓ PARA O ADMIN GERAL** (R-ALC-06), e sai do
  retrato do `teste_mapa` pelo nome (`perfis_acesso.js`). O dono a dá aos
  Supervisores pela tela de Acessos.
- ⚠️ **O CONSUMIDO POR OPERAÇÃO É ESTIMATIVA** para o material que sai pela
  contagem (embalagens × ficha; a 1101 escreve "estimado"). O livro de material
  ganhou a coluna `operacao` (`padrao` · `sobmedida`), no `CREATE` e no `ALTER`
  (§17).
- ⚠️ **A 404 VIROU "CATÁLOGO E FICHA TÉCNICA"** (fase 5): os modelos da medida
  padrão no seletor de sempre, e os produtos do sob medida num bloco com o
  caminho para a 608 de cada um (`/sobmedida/catalogo?modelo=N`), só para quem
  abre a 608. A conta continua diferente em cada operação: juntou-se o lugar.
  O nome "Rolo medida padrão ML" é cadastro: renomeia-se o modelo na 402.
- **As migrações de schema:** no PCP, `movimento_componente.operacao`,
  `montagem.modo` e a tabela `material_extra` (no modo teste); no sob medida, a
  migração 42 (`sm_ficha_material` e `sm_pedido_material`).

**Rode `node teste_fichas_material.js` e `cd tecido && npm test`
(`ficha_material.test.js`) ao mexer em qualquer um dos donos acima, na
embalagem (`mont_route.js`), na peça com problema (`cad_route.js`), na bancada
ou na recusa do sob medida, ou na 1101, 404, 106 e 608.**

> ✅ **NO AR DESDE 12/11/2026** (PR #337, junto com o custo do sob medida na
> 404 e o modo teste aposentado): o dono fez o backup e o deploy e disse *"deu
> tudo certo no deploy"*. ⚠️ **AINDA NÃO PROVADO COM DADO REAL:** a primeira
> embalagem baixando um material marcado "pela ficha" (só depois de contado na
> 504), a primeira linha decidida na 106 e a primeira lista de material de um
> produto do sob medida conferida na 404. Prova que não foi feita se escreve
> como não feita.

---

## 25. A produção da medida padrão — o roteiro na ficha (12/11/2026)

Spec `docs/specs/PRODUCAO-MAPA-E-MOTOR.md` (aprovada em 12/11/2026, v6; seis
fases). O dono: *"cada ficha técnica segue um processo produtivo"*. A spec põe no
sistema o corte, os kits e a montagem, com etiqueta sequencial em cada peça
cortada e em cada kit; **a baixa do material continua na embalagem** (§24 não
muda — o dono confirmou em 12/11/2026, depois de considerar baixar no corte).

**Fase 1 — a etapa na linha da ficha e o roteiro do modelo.** O que parece bug e
não é:

- **`etapas.js` é o dono único da lista**: as de preparo (corte de tecido, corte
  de tubo e base, kit de comando, kit de instalação), na ordem da fábrica.
  ⚠️ **TODA LINHA DA FICHA TEM UMA ETAPA DE PREPARO** (REGRA de 12/11/2026,
  decisão do dono, linha em `docs/DECISOES.md`: *"toda ficha técnica teria que
  passar por um roteiro"*): não existe "sai direto na embalagem". Montagem,
  revisão e embalagem **não se marcam na linha**: vêm do que o modelo é — a
  **persiana** passa por montagem, revisão e embalagem; o **kit** (o modelo sem
  medida, `exige_medida = 0`, como o KIT32) só por montagem e embalagem.
- **O roteiro do modelo SAI das linhas, e não se digita** (como a regra "não há
  coluna `tipo`" do §7-B): uma lista de etapas por modelo ao lado das linhas seria
  uma segunda verdade sobre a mesma ficha.
- ⚠️ **NÃO SE INVENTA ROTEIRO** (③ REVISÃO): o modelo **sem linha ativa** (o
  acessório, a ficha vazia) volta sem etapas e a 404 diz *"Sem roteiro: este
  modelo não tem linha ativa na ficha"*; o modelo **sob medida** fica de fora
  (tem a bancada dele, §19); o modelo que não existe é 404. Sem isso, o KIT32
  aparecia com "Montagem → Revisão → Embalagem", e a fase que ler o roteiro o
  poria na fila da montagem.
- **`ficha_formula.etapa`** (no `CREATE` e no `ALTER`, no fim, §17): a linha
  nova sem etapa é 400 e não nasce; o vazio de propósito e a etapa fora da lista
  também são 400, e nada do envio grava. Ausente numa linha que já tem etapa
  preserva; **a linha antiga sem etapa só salva escolhendo uma**, e até lá a 404
  a marca em âmbar ("falta etapa") e o roteiro diz quantas faltam. A tela só
  manda o campo quando a lista de etapas carregou. ⚠️ O `definir_ficha.js` grava
  direto no banco, sem a rota: a linha que ele criar nasce sem etapa e aparece
  em âmbar.
  ⚠️ **O MODELO SOB MEDIDA NÃO É OBRIGADO A TER ETAPA** (③ REVISÃO): a regra é
  da medida padrão, e ali a etapa seria inventada — nem a 404 o marca em âmbar. ⚠️ **A etapa gravada que não
  existe mais conta como "falta etapa"** — não se preserva calada. E **sem a
  lista de etapas carregada, a 404 diz que ela não carregou** e não salva, em vez
  de mandar escolher sem ter o que escolher.
- **A etapa não muda custo, compra, baixa nem a aba Corte e separação** — há caso
  travando o custo com e sem etapa.
- `GET /api/formulas/roteiro/:modelo_id` cai na regra das leituras da ficha (as
  chaves da 404). Nenhuma tela, ação ou setor novo.
- ⚠️ **A 404 LÊ OS MATERIAIS POR `GET /api/componentes/para-ficha`, E NÃO PELA
  LISTA DE COMPRAS** (AJUSTE de 12/11/2026). A `/api/componentes` é de
  `compras.ver` e traz preço, estoque e consumo: quem abria a 404 só com
  "cadastrar modelo" via a lista vazia e não conseguia acrescentar material. A
  rota nova abre com as chaves da 404 e leva **só** id, código MAT, nome,
  unidade, família, ativo e "vai para a ficha" — o teste confere a lista exata de
  campos, e um `c.*` reprova. Voltar a 404 para a lista de Compras traz o
  dinheiro de volta à tela (§23). `node teste_material_ficha.js` (6).

**Rode `node teste_roteiro.js` (25) ao mexer no `etapas.js`, na etapa da rota da
fórmula ou no roteiro da 404** — e `node teste_ficha.js` e `node
teste_corte_separacao.js`.

✅ A fase 1 está no ar (o código subiu com os deploys do `main`; o de 29/12/2026 foi confirmado pelo dono).

### As fases 2 e 3 — as etiquetas, o corte, a montagem e a revisão em série (v7, 25/11/2026)

Spec v7 aprovada pelo dono (§14 dela), desenhada num protótipo clicável; linha em
`docs/DECISOES.md`. **As duas fases entram juntas** (§14.10): a lista do corte
desconta a prateleira, e quem tira da prateleira é a montagem.

| Dono único | O quê |
|---|---|
| `etiqueta_producao.js` | as três etiquetas (maço TC e TB em branco, a persiana PS em série), a numeração, usar, cancelar, reimprimir, e **o tradutor** (`traduzir`, `skuDoBipe`) |
| `producao_lista.js` | as listas da 108, 110, 107 e da aba de etiquetas da 401 — **sem conta própria** (#12): parte da lista da 101 (`revisao_lista.montar`) e desconta, na ordem hoje → próximos dias → alvo, o que já está pronto à frente; o que cada SKU usa sai da ficha (as linhas de etapa "corte de tecido" e a primeira de "corte de tubo e base") |
| `corte_bancada.js` | o corte (108 e 110): o lote, as peças ligadas a uma etiqueta, a peça perdida, a entrada inicial |
| `montagem_persiana.js` | a montagem (107): a persiana ligada ao tecido, ao tubo e a quem montou; o carrinho da revisão; a revisão pela etiqueta |
| `codigo_serie.js` | o tradutor na porta das rotas que bipam SKU (e `public/codigo_serie.js` nas telas que conferem no tablet) |

O que parece bug e não é:

- ⚠️ **A SEQUÊNCIA DA ETIQUETA DE PERSIANA É POR SKU, E O CÓDIGO DE BARRAS NÃO É O
  SKU NEM O NÚMERO ESCRITO.** A pessoa lê *"BK160140BEGE Nº 41"*; o código de
  barras é `PS` + 8 dígitos (o número da etiqueta na fábrica), e não vai escrito:
  o código do SKU é livre e o leitor tira espaço e hífen. **O cadastro de SKU recusa
  código com a forma de etiqueta** (`PS` + 8 dígitos, `TC`/`TB` + 6).
- **O maço de tecido e o de tubo é EM BRANCO** (só o número): a 108 e a 110 ligam a
  etiqueta à peça no bipe. A peça cortada vai para a prateleira da sua cor e medida.
- **As cinco chaves nascem só para o Admin Geral** (R-ALC-06): `producao.cortar_tecido`
  (108), `producao.cortar_tubo` (110) e `producao.montar` (107), de nível
  Operação; `producao.etiqueta` (401) e `producao.corrigir` (401, sensível), de
  Supervisor. As três telas são Produção · Medida padrão · nível Operação.
- **Imprimir é só na aba "Etiquetas da produção" da 401, e só o Supervisor ou
  acima** (`producao.etiqueta`). **A 401 passou a nível Supervisor**, e o Supervisor
  a abre **só nessa aba**: as outras continuam recusando nas rotas delas
  (`@admin`/`planilha.importar`). A conta é do servidor: a tela só manda a parte.
- ⚠️ **A REGRA F** (§14.3): o dia imprime tudo, **sem limite**; os próximos dias abrem
  com o dia todo impresso e o alvo com o **dia seguinte** todo impresso, e os dois
  **só até o tecido e o tubo cortados livres** (o cortado menos o que as etiquetas
  impressas e não montadas vão usar). Venda nova depois da impressão volta a pedir
  **só a diferença**, e a numeração continua.
- **A etiqueta impressa e parada há mais de N dias** (15, na 906, `etiqueta_parada_dias`)
  fica em âmbar na lista das não usadas, **e não vai para a 204**. Cancelar é
  `producao.corrigir` (sensível), com motivo; o número não volta.
- **Bipes do corte:** 1 peça = a mesma etiqueta no início e no fim; lote = a primeira
  no início e **cada uma** ao colar (o dono quer todas bipadas). **Montagem:** quatro
  bipes por peça (① SKU em série ② tecido ③ tubo, ④ SKU de novo), o tecido e o tubo
  **conferidos contra a ficha**; no lote, ①②③ de cada uma e cada peça fecha com o
  seu ④. **Nada disso mexe em saldo**: o +1 continua na embalagem (R-EST-02), e o
  material continua baixando na embalagem (§24).
- **A entrada inicial** (o que já estava cortado no dia da virada) é o mesmo fluxo,
  só para `producao.corrigir`, e **não conta tempo**.
- ⚠️ **A REVISÃO PELA ETIQUETA EM SÉRIE** (início e fim pela mesma etiqueta) recusa a
  etiqueta que **não passou pela montagem** e a já revisada, mostra **quem cortou o
  tecido, o tubo e quem montou**, e liga a revisão à persiana (`persiana.revisao_id`).
  O "Desfazer" e a peça devolvida pela embalagem **devolvem a persiana ao carrinho**.
  **A peça antiga (sem série) continua pelo SKU**; com numerada do SKU por revisar, a
  tela pede a confirmação de que é peça antiga (29/12/2026, §15 abaixo).
- ⚠️ **O TRADUTOR FICA ANTES DAS ROTAS NO `server.js`** e só troca o código nas rotas
  da lista (`CORPO` do `codigo_serie.js`: Embalagem, Etiqueta de Venda, Conferência
  peça a peça e venda cancelada, Inventário). **A Revisão não passa por ele**: ela
  precisa do código em série. TC, TB e PS desconhecido passam como vieram.
- ⚠️ **O QUE A ③ REVISÃO MUDOU, E PARECE BUG** (25/11/2026):
  - **a persiana devolvida por defeito pela Embalagem nem sempre é a que voltou**:
    a fila escolhe a revisão mais antiga do SKU (R-EMB-11), e a persiana dela volta
    ao carrinho **marcada** (`persiana.voltou_defeito`). Se o revisor bipa OUTRA,
    já revisada, do mesmo SKU, as duas **trocam de lugar** — sem o "já foi
    revisada" e sem a revisão de antes perder a peça. **Desde 29/12/2026 volta
    exatamente a persiana bipada (§15); a marca e a troca de lugar só valem para a
    volta registrada sem etiqueta**;
  - **a peça com problema na revisão** (a persiana em série) sai do carrinho e
    volta a ser revisável depois de consertada; **a volta da Embalagem decidida
    "tem defeito" faz o mesmo** com a persiana marcada. A tela 101 não decide
    sozinha se a persiana revisa: pergunta ao servidor (`revisavel` do `GET
    /api/producao/persiana/:codigo`, pela régua do `paraRevisar`). ⚠️ **Enquanto
    houver uma persiana marcada do SKU, qualquer já revisada do mesmo SKU passa
    pela troca**: o duplo bipe de uma persiana que está na mesa da Embalagem
    durante essa janela não é pego (a janela fecha na revisão de novo ou na
    decisão "tem defeito");
  - **dois lotes de montagem não prometem o mesmo tecido ou tubo**: o lote aberto
    reserva o que ainda vai tirar da prateleira, e o segundo recebe *"já está
    separado para outra montagem em andamento"*. E a peça já bipada numa
    montagem aberta conta **uma vez** nas listas do corte;
  - **a entrada inicial só aceita item que algum SKU ativo usa** (a tela lista
    esses itens): inventado é 409 e a etiqueta continua livre;
  - **o PDF é conferido ANTES de gravar** (`conferirSerie`): o SKU sem medida ou
    de código que não cabe nas barras é recusado e nenhuma etiqueta nasce;
  - **no máximo 200 por vez**; acima disso a tela diz para imprimir de novo;
  - **a bancada mostra a próxima etiqueta LIVRE do maço** (e não a próxima a
    imprimir), e a etiqueta já usada diz quando, por quem e como;
  - **o tempo da montagem conta do primeiro ①**, e não do "iniciar";
  - **a bolinha do ☰ Menu na 401 soma as etiquetas de hoje a imprimir**, só para
    quem imprime (não é pendência da 204);
  - **o redesenho da aba de etiquetas devolve o digitado e as caixinhas marcadas**
    (§12), e espera enquanto alguém digita;
  - **as três telas novas têm área de chegada** (`PERM_AREA` e `CHEGADA`): quem só
    corta ou monta cai na tela dela depois do PIN.
- ~~A Embalagem só traduz~~ — **desde 29/12/2026 ela consome a linha exata da
  persiana** (§15, logo abaixo); a 111 Kits é o que falta da fase 4. A troca de etiqueta entre duas persianas montadas
  **não é pega** (o dono aceita, §14.4).

> ⚠️ **O BIPE DA 107, 108 E 110 ENTRA NUMA FILA (CONSERTO de 29/12/2026).** Com a
> rede lenta, o bipe que chegava enquanto o servidor respondia era jogado fora
> calado (`if(ENVIANDO) return`, no `public/bancada_producao.js`), e o redesenho da
> lista recriava o campo no meio do bipe. Hoje ele espera a vez, na ordem, com
> *"Recebido, aguarde…"*. O que parece bug e não é:
> - **a recusa ou a queda de conexão descarta os bipes que esperavam atrás**, e a tela lista
>   quais bipar de novo (a lista fica até cada uma ser bipada, ou até o corte fechar, ser cancelado ou trocar de item): na montagem, seguir
>   depois de uma recusa daria uma recusa atrás da outra, e o motivo sumiria;
> - **a mesma etiqueta repetida na espera conta uma vez**: no corte de 1 peça ela é o
>   início **e** o fim, e o bipe de impaciência fecharia o corte no ato;
> - **com bipe no servidor, escolher outro item, outra quantidade ou "Cancelar" da
>   escolha não faz nada**; os botões de gravar (OK da montagem, peça perdida,
>   cancelar) entram na mesma fila;
> - **o bipe sem resposta fica "em dúvida"**: a tela procura **aquela etiqueta** no
>   lote (e não "o lote mudou?"), tenta de novo a cada 3 s, e nenhum bipe segue antes
>   de saber, nem se troca de item; se ela entrou, bipá-la de novo não a manda outra vez. O corte que sumiu só é dado por fechado quando a conta do dia mostra: o
>   Supervisor pode tê-lo cancelado na 401. E a tela sai do INÍCIO, senão o bipe
>   seguinte abriria outro corte;
> - **a tela muda com a resposta do bipe, e a lista vem depois sem segurar a fila**
>   (no corte de 1 peça, o fim chegava com a lista carregando e era descartado);
> - **o campo do bipe é o mesmo elemento em todo redesenho** — não o recrie;
> - sem internet nenhuma o bipe não fica guardado: a tela avisa.
> **Rode `node teste_bancada_fila_tela.js` (49, num Chromium; sem navegador diz
> PULADO) ao mexer no `bancada_producao.js`**, e `node teste_bancada_tela.js`.
> ✅ No ar desde 30/12/2026 (PR #428): o dono disse *"Deploy deu certo"*. **Depois do deploy, recarregue os
> tablets da 107, 108 e 110**: a página antiga continua perdendo o bipe. Ainda não
> provado com o leitor na rede da fábrica.

### ⚠️ A EMBALAGEM SABE QUAL PERSIANA É, E A BANCADA SE CONFERE (§15, 29/12/2026)

Três linhas em `docs/DECISOES.md`, cartões R-EMB-02 (mudou) e R-BAN-01 a 03 em
[`docs/regras/estoque.md`](docs/regras/estoque.md). O que parece bug e não é:

- ⚠️ **A PERSIANA NUMERADA SÓ EMBALA PELA ETIQUETA DELA** (`montagem_persiana.paraEmbalar`):
  só a revisada, e consome a linha dela (`fila.revisao_id` = `persiana.revisao_id`),
  mesmo que não seja a mais antiga. O SKU comum só pega a peça antiga; quando todas
  as que esperam têm número, é 409 `use_serie`. O tablet com a página antiga (sem `pagina` no
  corpo) é recusado (`recarregar`) enquanto houver numerada do SKU no caminho.
  **Depois do deploy, recarregue os tablets.** Teste que embala persiana com
  numerada no banco manda `pagina:2`.
- ⚠️ **A NUMERADA NÃO SE REVISA PELO SKU** (③ REVISÃO): com numerada do SKU por
  revisar (no carrinho, com problema ou retirada), o bipe do SKU ou o toque no cartão da 101 pede a etiqueta, e só segue
  com "É peça antiga, sem número" (`sem_numero`, 409 `tem_numerada`). Sem isso a
  mesma peça entrava duas vezes na fila e somava +2.
- **A peça com defeito que volta é a bipada** (`embalagem_defeito.persiana_id`), e a
  "troca de lugar" da ③ REVISÃO de 25/11 só vale para a volta sem etiqueta.
- **`persiana.situacao` ganhou `embalada` e `retirada`.** A retirada que aparece se
  revisa de novo, como a revisada cuja linha saiu pelo "Tirar da fila" da Mesa.
- **`bancada_conferencia.js` é o dono da conferência**: a foto do início diz o que pode
  sair, e o "Terminei" congela o que faltou (`faltou`; a bancada embala antes de o
  Supervisor confirmar). A numerada se reconhece também pela linha da fila (ou por
  `persiana.revisoes`): a que andou e voltou não é a da foto; o que chega no meio, o que já andou e o que está reservado para quem embala
  nunca sai. Confirmar é só na 401 (`producao.corrigir`), e apaga a linha da fila
  com a cópia em `retiradas`. Não mexe em saldo.
- ⚠️ **A MESA DA EMBALAGEM SE CONTA POR SKU, E A PEÇA A MAIS ENTRA** (REGRA de 30/12/2026,
  spec `CONTAGEM-DA-BANCADA`, R-BAN-04). O item de cima vale só para o carrinho da 101.
  `contagem_bancada.js` é o dono. O que parece bug e não é: a 102 **não recebe** o número
  do sistema; aprovar aplica a **diferença** da hora em que se digitou, e tira linhas por
  **quantidade** (a bancada pode ter embalado as da foto nesse meio); a persiana sem
  número que entrou por contagem embala **sem ter linha de revisão** (é a única exceção da
  R-EMB-02); a numerada nunca revisada e a já embalada **não entram**, mesmo contadas;
  quem contou não aprova, nem o Admin Geral; e a contagem nova só substitui a que espera
  no "Terminei". As rotas antigas `/api/bancada/embalagem/*` respondem 409 "recarregue"
  para o tablet com a página velha. **Rode `node teste_contagem_bancada.js` (85)** ao mexer
  nisso. ⚠️ **`skus` não tem a coluna `ativo` no banco que o `db.js` cria**: quem a lê
  pergunta antes se ela existe, e teste que monta a tabela à mão com ela não pega o erro.
  ✅ No ar desde 30/12/2026 (PR #429): o dono fez o deploy e disse *"Deploy deu certo"*. ⚠️ Ainda não provado com dado real: a primeira contagem da mesa aprovada; os Supervisores só aprovam depois de receber
  `producao.corrigir` na 901.
- **`prioridade_dia.faltaPorGrupo` é o dono único da falta por coleta** (a 102 passou a
  usá-lo). A soma dos grupos é sempre o `hoje` do item: o saldo negativo e o sob
  medida vão para o grupo de cima.

**Rode `node teste_bancada_conferencia.js` (82) e `node teste_bancada_tela.js` (62, num
Chromium; sem navegador diz PULADO) ao mexer na embalagem pela etiqueta, na
conferência ou nos grupos.** ✅ **No ar desde 29/12/2026** (PR #423): o dono fez o deploy e disse *"deu tudo certo no deploy"*. A consulta rodada
no servidor antes dele não achou persiana numerada embalada pela regra antiga. A pergunta
"É peça antiga, sem número" foi confirmada pelo dono no mesmo dia. ⚠️ Ainda não provado com dado
real: a primeira persiana numerada embalada, a primeira conferência confirmada e um
dia de duas coletas com as quatro bancadas na mesma ordem.

**Rode `node teste_etiqueta_producao.js` (63), `node teste_producao_motor.js` (112) e
`node teste_producao_revisao.js` (47) ao mexer em qualquer um desses donos, nas
telas 107, 108, 110, na aba da 401 ou nas rotas que o tradutor cobre.** E abra as
telas: a lista e os bipes são texto montado.

✅ **No ar** (o código das fases 2 e 3 já estava no servidor em 29/12/2026, antes do
deploy do PR #423). Depois de cada deploy, **recarregue os tablets** da
Revisão, da Embalagem e da Etiqueta de Venda. A virada (§14.10 da spec) pede antes
a ficha técnica de todo SKU produzido e as chaves dadas na tela de Acessos (todas
nascem só para o Admin Geral). ⚠️ **Ainda não provado com dado real:** o primeiro
dia de corte, montagem e revisão pela etiqueta em série na fábrica.

---

## 26. O manual do sistema — a ficha de cada tela, dentro da tela (21/11/2026)

Spec `docs/specs/MANUAL-DO-SISTEMA.md`, fase 1 (a fundação) construída em
21/11/2026 e **no ar desde 22/11/2026** (PR #362); duas linhas em `docs/DECISOES.md` (D7 e D8). O dono:
*"estar a regra de cada tela … dentro de cada tela eu também consigo ler como
funciona … tudo que for novo, esse manual vai se atualizando"*.

| Dono único | O quê |
|---|---|
| `manual.js` | ler, validar e montar a ficha; o retrato; **o único que lê `docs/manual/`** |
| `manual_route.js` | as seis leituras (`/api/manual/*`), sem escrita |
| `manual_retrato.js` | regrava `docs/manual/retrato.json` e **recusa** sem a linha de "Mudanças" |
| `public/manual_ajuda.js` | o botão "?" e o desenho da ficha, um só para as duas operações |
| `public/manual.html` | a 907 Manual (Administração · Comum, nível Operação, `manual.ler`) |
| `docs/manual/NNN-nome.md` | uma ficha por tela, as 56 (desde 25/11/2026); `glossario.md` |

O que parece bug e não é:

- **As 53 fichas de 21/11/2026 estão em RASCUNHO, e a 907 não foi apresentada ao time** (as 107, 108 e 110 nasceram `pronta`, em 25/11/2026). A
  fase 1 é a fundação: o teste já cobra tela nova, e o dono confere a tela. O
  texto é das fases 2 a 4. A lista `RASCUNHOS_INICIAIS` do `teste_manual.js`
  **só encolhe** (R-ORG-14): ficha escrita sai dela, e tela nova nasce `pronta`.
- **Cada pessoa vê só as telas que opera (D7)**, pela conta do portão
  (`abre_tela.js`, a mesma do ☰ Menu). A tela que ela não opera volta **só** nome,
  módulo e nível — nenhuma seção. **"Ver todas" é a chave `manual.ver_todas`**
  (D8), nível Supervisor: dada por exceção a quem é Operação, não vale (teto).
- **As duas chaves nascem só para o Admin Geral** (R-ALC-06), sem backfill. No
  deploy da fase 1 **ninguém da bancada vê o "?"**, e é assim que deve ser até a
  fase 2, quando o dono marca `manual.ler` nos setores.
- **O que o sistema sabe, o manual lê na hora e nunca copia:** as telas e o
  `liga` (os dois mapas), as ações pelo `permissoes.js` e pelo `TELA_DA_CHAVE`,
  o valor de hoje de cada parâmetro (`config`, a cada pedido). As fichas são
  lidas **no boot** (§12): editou, reinicia.
- ⚠️ **O RETRATO É O QUE FAZ A RÉGUA SER TESTE, E NÃO PAPEL.** `retrato.json`
  guarda a impressão digital do corpo de cada ficha, **a lista das linhas** de
  "Mudanças", a situação e as ações da tela, e a impressão de cada cartão de
  `docs/regras/` citado. Texto, cartão ou ação que mudou sem linha nova em
  "Mudanças" é **recusado** pelo `manual_retrato.js`, e o `teste_manual.js`
  exige que o retrato bata com os arquivos. **Não se regrava para o teste
  passar** — a linha é o que a 907 mostra em "O que mudou". Mudar só o
  cabeçalho, ou só acrescentar uma linha em "Mudanças", não pede linha.
  ⚠️ **"LINHA NOVA" É A LISTA DE ANTES INTEIRA MAIS PELO MENOS UMA** (③ REVISÃO,
  22/11/2026): a primeira versão comparava só a linha de data mais recente, e
  por isso editar o texto dela passava por linha nova, e a linha legítima
  datada pelo dia da regra (19/11, o passivo que dá a baixa) numa ficha nascida
  em 21/11 era recusada — foi o que aconteceu ao mesclar o `main`. Hoje a
  linha de qualquer data conta, duas do mesmo dia contam, e editar a última não
  conta. **Sem `retrato.json` é recusa** (o primeiro retrato aconteceu em
  21/11/2026; `--primeiro-retrato` grava um do zero de propósito), e a ficha
  com história que não está no retrato também: a entrada foi apagada. **E a
  linha que estava no retrato e sumiu (apagada ou com o texto trocado) é
  recusa, com o corpo igual ou não** (2ª rodada): a linha é registro — em duas
  rodadas o corpo mudaria sem linha que o explicasse; para corrigir uma linha,
  acrescenta-se outra.
- **A ficha não tem R$, nome de arquivo, rota, SQL, código de cartão nem nome
  de tabela** no corpo (os cartões vão no cabeçalho; o detector pega
  `venda_futura`), e a Regra B do §20 vale nela: o `teste_linguagem.js` passou
  a varrer `docs/manual/`. ⚠️ **As STRINGS do `liga` do mapa (`'skus'`,
  `'lote'`) NÃO chegam à ficha** (③ REVISÃO): são nome de tabela, escritas para
  quem edita o mapa (R-ORG-07); o "Onde entra no fluxo" leva só as telas
  numeradas. O "Também usa" da primeira versão escrevia `skus` para o operador.
- **O parâmetro tem NOME na ficha** (`parametros: rev_minimo_seg = Tempo mínimo
  da revisão (segundos)`, ③ REVISÃO): a chave do `config` é o que o código lê,
  o nome é o que a tela escreve — a primeira versão escrevia "rev minimo seg",
  chave de banco em tela (§19). Parâmetro sem nome reprova o `validar`. ⚠️ **E
  O SEGREDO DA `config` NUNCA É PARÂMETRO**: `backup_token` (o que protege o
  `/baixar-backup`), senha e chave cifrada são recusados pelo `validar`, e o
  `montar` e a rota não os deixam viajar mesmo assim (`parametroPermitido`) —
  o `parametroExiste` só sabe que a palavra aparece no código.
- **O "?" só pergunta a ficha a quem tem `manual.ler`** (ou ao Admin Geral), pela
  resposta do `/api/telas/minhas` que **os dois `nav.js` guardam em
  `window.TELAS_MINHAS`** (③ REVISÃO): sem a chave, nenhum pedido — a primeira
  versão disparava um 403 no console de toda tela de toda pessoa até o dono
  marcar a chave. Sem a chave a rota continua 403 e o botão não nasce. ⚠️ **É
  UM GLOBAL NOMEADO, E NÃO O `MENU` DO `nav.js`**: o `MENU` do sob medida vive
  dentro de um IIFE, e a versão que lia `window.MENU` fazia o "?" nunca nascer
  no `/sobmedida` — nem para o Admin Geral (o testador de tela achou; a regra
  inerte da dívida 18). O `teste_manual_tela.js` não sobe o sob medida: a prova
  de lá é o A13 do `teste_manual.js` (os dois `nav.js` gravam o global) e a
  conferência na tela.
- **As ações do sob medida entram UMA vez na ficha**: o `permissoes.js` da raiz
  já traz `sobmedida.<chave>` com a tela, e o laço do `TELA_DA_CHAVE` do
  `acoesDaTela` as repetia — a 602 saía com 12 ações, 6 em dobro (testador de
  tela). O retrato guarda a lista das ações, e foi regravado.
- **O "?" não toma o foco, e o ✕ do painel também não** (③ REVISÃO): na 101,
  102, 201 e 202 a tela puxa o bipe de volta ("o bipe não pode ficar sem
  dono"), mas a 251 Receber peça e a 303 Inventário não puxam — com o foco no
  ✕, o bipe seguinte caía no botão e o Enter do leitor fechava o painel com o
  código perdido, calado. O painel é leitura, abre na mesma página (nunca em
  aba nova, §12) e fecha devolvendo o foco a quem o tinha.
- **O "Onde entra no fluxo" é gerado do `liga`**; a ficha pode trazer uma frase
  a mais, nunca substituí-lo. O `[[Termo]]` abre o glossário da 907 **no
  próprio termo** (`#termo=…`), e o apelido `/sobmedida/inicio` acha a 601. O
  apelido do termo é **uma régua só** (`MANUAL_FICHA.apelidoTermo`, que a 907
  usa no id do `<dt>`) e sai do texto **cru**, antes do escape — rodando sobre o
  texto escapado, "Etiqueta & NF" virava `etiqueta-amp-nf` no link e
  `etiqueta-nf` no glossário (2ª rodada).
- **Na 907, o mapa MEDE o nome da tela contra a caixa** (nunca conta letras,
  §12), a tela não operada é escrita em `#5a6472` (5,5:1 — o cinza de antes
  dava 2,7:1), e a busca em "Todas as telas" alcança o que a chave dá. **No
  painel do "?", os chips, o "Abrir o manual" e o ✕ têm 44 px** (o alvo de
  toque do `DESIGN.md` §4; saíam com 31). ⚠️ O botão "?" segue a altura dos
  outros botões da barra de sessão (36 px): mudar é da barra, não do manual.

**Rode `node teste_manual.js` (115) ao mexer em qualquer ficha, cartão, no
`manual.js`, no `manual_route.js`, no `manual_retrato.js`, no `permissoes.js`
ou nos dois mapas de telas** — oito defeitos foram reintroduzidos um a um, e
cada um reprova: a 907 sem ficha (3 casos), cartão inexistente citado (1), texto
mudado sem a linha de "Mudanças" (2), a ficha inteira a quem não opera (2), o
"todas" sem exigir a chave (3), o `permDaRota` sem as linhas (1, mais 1 no
`teste_cobertura.js`), cartão mudado sem regravar o retrato (2) e um segundo
leitor de `docs/manual/` (1); e, na ③ REVISÃO de 22/11/2026, o segredo
viajando no `montar` (1), a assinatura só pela última linha (3), o
apelido sem resolver (1), o "Também usa" de volta (1), a linha de "Mudanças"
apagada ou trocada passando (2), o apelido do termo em duas réguas (1), as
ações do sob medida em dobro (2) e o "?" lendo o `MENU` (1). **`node teste_manual_tela.js` (55, num Chromium; sem
navegador diz PULADO) ao mexer na 907, no `manual_ajuda.js` ou nas barras** —
o foco no ✕ (2), a chave do config como rótulo (1), o cinza claro no
mapa (1), a busca filtrando em "Todas" (1), o pedido da ficha sem a chave
(1) e o nome cortado sem medir (1) reprovam; **e `node manual_retrato.js`
depois de escrever a linha de "Mudanças".** Também `teste_mapa`, `teste_lugar`,
`teste_cobertura`, `teste_acesso`, `teste_menu`, `teste_linguagem` e `cd tecido
&& npm test` ganharam a 907.

✅ **NO AR DESDE 22/11/2026** (PR #362, mesclado depois do #363 — o retrato
recusou o merge até as fichas 101, 102 e 104 ganharem a linha do R-EMB-11 e do
R-TEM-01 no ar, a primeira vez que a régua pegou um merge de verdade): o dono
fez o deploy e disse *"feito"*. ⚠️ **Ainda não provado com dado real:** a 907
aberta pelo dono no servidor com as 53 em rascunho e o mapa; `/manual` dando
302 e `/api/manual/minhas` 401 sem login no servidor; o "?" aparecendo para o
Admin Geral e para ninguém mais. Prova que não foi feita se escreve como não
feita.
