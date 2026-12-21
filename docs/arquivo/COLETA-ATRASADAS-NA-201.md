# COLETA-ATRASADAS-NA-201 — o número do topo é a soma dos blocos, e a atrasada tem bloco próprio

> **STATUS — 21/12/2026: APROVADA PELO DONO** (protótipo
> [201 Etiqueta de Venda — coletas e atrasadas](https://claude.ai/artifact/8vkR4mm76dG8kg9j72Na8c):
> *"Aprovar o desenho"*; as decisões A e B: *"pode seguir com as duas propostas"*) ·
> **construída em 21/12/2026, NO AR desde 21/12/2026** (PR #410: o dono fez o deploy e disse *"deu certo o deploy"*; ainda não provado com dado real: o quadro fechando com o que o time vê num dia de duas coletas) · **arquivada em 21/12/2026** · `teste_coleta_sequencia.js` (198) ·
> cartão **R-SEQ-05** em `docs/regras/carregamento.md`; linha em `docs/DECISOES.md`.
>
> **O que mudou na construção** (vale o que está aqui):
> - **com data de despacho, a data manda**: a venda marcada numa coleta passada com
>   data de hoje não é atrasada (cai em "sem coleta marcada");
> - **a linha embaixo do bipe** ("N pra imprimir agora") passou a somar o quadro da
>   coleta e a lista da agência, e diz "atrasadas" — ela contava por outra régua e
>   dizia "11 pra coleta" ao lado de um quadro com 12;
> - **a bloqueada** aparece como uma marca no bloco ("N vendas bloqueadas — conta
>   aqui, e se resolve em Pendências (204)"), e não como linha de SKU: a lista do
>   `/api/pendentes` não traz a bloqueada, e ela não se imprime pela 201;
> - **a 102 Embalagem não mudou**: ela ainda agrupa a atrasada só pelo prazo.
> - **③ REVISÃO:** a venda **marcada numa coleta de hoje** fica nessa coleta, mesmo
>   com o prazo vencido (mostrada com o "fora do prazo" da data) — sem isso a coleta
>   aparecia "entregue" com venda sem etiqueta, e a faixa da próxima coleta dizia
>   outro número; **a agência fica como estava** (atrasada só pela data, e a ordem do
>   bipe dela não muda); "pra imprimir agora" **não conta a bloqueada** (ela aparece à
>   parte, "🔒 N bloqueadas (Pendências)"); a atrasada sem data aparece em vermelho
>   dentro do bloco; o grupo da atrasada que subiu sem coleta se chama "Subiu sem
>   coleta marcada", para não confundir com o quadro "Sem coleta marcada" de hoje.

## 1. O problema

Em 21/12/2026 a 201 dizia **"233 pra coleta"** no topo, e os blocos diziam
**199** (coleta 11:15–13:15) e **17** (coleta 14:15–16:15). Ninguém sabia o que
eram os outros 17. A consulta no servidor respondeu:

| Onde | Vendas |
|---|---|
| Coleta 11:15–13:15 de hoje | 195 (PDF de 19/12) + 4 (PDF de hoje) = 199 |
| Coleta 14:15–16:15 de hoje | 13 + 4 = 17 |
| Coleta de 18/12 (10:15–12:15) | 13 |
| Coleta de 15/12 (13:15–15:15) | 1 |
| Sem coleta marcada, subiu em 08/12 | 1 |
| Coleta de 07/12 (07:45–09:45) | 2 |
| **Total** | **233** |

As 17 são **atrasadas na prática**: a coleta delas passou e a etiqueta nunca
saiu. Mas o sistema só chama de atrasada a venda com **data de despacho
vencida**, e **nenhuma das 233 tem data** (a leitura do "Despachar:" da
etiqueta não está pegando — achado à parte, §6). Então elas caíam no bloco
"Coleta sem horário marcado", embaixo, com cara de venda normal.

O dono: *"o time fica confuso com essa informação da forma que está na tela
hoje"*.

Três coisas confundem:
1. o topo conta uma régua (`/api/expedicao/status`: `pendente`, vence até hoje,
   de coleta) e os blocos contam outra (`coleta_horario.blocos`: `pendente` **e
   `bloqueado`**, pela marca do upload); a diferença não aparece em lugar nenhum;
2. a atrasada sem data não parece atrasada;
3. num dia com venda bloqueada, nem a soma dos blocos fecha com o topo.

## 2. A regra (o que muda)

**R-SEQ-05 · O topo da 201 é a soma dos blocos, e a atrasada tem bloco próprio.**

- **Uma régua só**, no servidor (`coleta_horario.blocos`): cada venda de coleta
  sem etiqueta que vence até hoje (a régua da fila do dia, `fila_dia`) cai em
  **exatamente um** grupo, na ordem:
  1. **ATRASADAS** — a data de despacho já venceu, **ou** a venda está marcada
     numa coleta de **dia anterior** (tirada ou não), **ou** (§5-A) está sem
     coleta marcada, sem data e subiu antes do último dia de coleta;
  2. **cada coleta de hoje**, pela marca do upload;
  3. **sem coleta marcada** — o resto (bloco de hoje, "Coleta sem horário
     marcado").
- **O topo** diz o total e um quadro por grupo com venda (ATRASADAS · Coleta 1
  · Coleta 2 · sem coleta marcada), e a conta escrita ao lado. Tocar num quadro
  leva ao bloco dele. O total é a soma, sempre.
- **A venda bloqueada conta no grupo dela** (decisão do dono, 21/12/2026), com a
  marca "🔒 bloqueada — se resolve em Pendências (204)". Ela não se imprime pela
  201: a trava do SKU não cadastrado (§6 do CLAUDE.md) não muda.
- **O bloco ATRASADAS** fica em cima, em vermelho ("vem antes de tudo", como a
  R-SEQ-02 já mandava), e separa as vendas pela **coleta de origem** ("Coleta de
  18/12 · 10:15–12:15 — 13"), dizendo o que fazer: conferir no Mercado Livre se
  saiu ou foi cancelada. Saiu por fora: fecha-se na 205 Correções. Cancelada:
  sai no import da planilha.
- **A agência fica como está** (decisão do dono): lista própria e o relógio do
  despacho, fora do quadro.

**O que NÃO muda:** estoque, a trava da impressão, a trava de entrega (R-SEQ-03),
a esquecida (R-SEQ-04), a 103, a 202 e o que a 204 mostra. O "fora da vez"
continua só avisando.

## 3. Onde mora

- Tela: **201 Etiqueta de Venda** (Expedição · Comum), nenhuma tela nova.
- Liga-se a: 103 (a marca da coleta vem do upload), 206 (os horários), 204
  (bloqueadas), 205 (fechar a atrasada que saiu por fora).

## 4. Alçada

Telas novas: nenhuma · ações novas: nenhuma · setores novos: nenhum. As rotas são
as que a 201 já lê.

## 5. Decisões (respondidas: as duas propostas, 21/12/2026)

- **A — a venda sem coleta marcada e sem data: quando é atrasada?** Ela pode ser
  a venda do dia seguinte subida ontem (é de hoje) ou uma venda esquecida de
  semanas atrás (atrasada). Proposta: é atrasada se subiu **antes do último dia
  de coleta antes de hoje** (na segunda, antes da sexta); senão fica em "sem
  coleta marcada". A de 08/12 vira atrasada; a do dia seguinte subida na sexta
  para a segunda, não.
- **B — o bipe pega a atrasada primeiro?** Hoje só a atrasada **com data** vem
  primeiro no bipe (`ORDEM_BIPE`); a marcada numa coleta passada vai para o fim
  ("98:00"). Proposta: ela também vem primeiro, como a tela diz, e o aviso ao
  bipar diz *"venda atrasada da coleta de 18/12 — confira no ML se ainda não
  saiu"*. Sem isso, a tela diria "vem antes de tudo" e o leitor pegaria a de
  hoje.

## 6. Fica de fora

- **A data de despacho que não está sendo lida** (nenhuma das 233 tem
  `despachar_em`): CONSERTO próprio. Sem ela o sistema não separa a venda de hoje
  da de amanhã, e a venda velha gruda na fila.
- As 17 de hoje: o dono confere no ML e decide (205 Correções ou nada).
