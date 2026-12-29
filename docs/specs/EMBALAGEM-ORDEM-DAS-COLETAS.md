# EMBALAGEM-ORDEM-DAS-COLETAS — o vermelho da 102 segue a ordem das coletas da 201

> **STATUS — 18/12/2026: APROVADA PELO DONO** (*"seguir com as suas
> recomendações"*: P1 a P3 como recomendado) · **no ar desde 18/12/2026**
> (PR #401; o dono: *"deu tudo certo no deploy"*; ainda não provado com dado
> real: um dia com duas coletas, a 102 e a 201 lado a lado) ·
> `teste_embalagem_coletas.js` (44), `teste_embalagem_prioridade.js` (90) ·
> cartão R-EMB-12 em `docs/regras/estoque.md`; linha em `docs/DECISOES.md`.
> **CONSERTO de 29/12/2026, no ar desde 29/12/2026 (PR #426):** a atrasada passou a ser a
> do `fila_dia.ATRASADA` (R-SEQ-05) — a venda de coleta passada sem data vai para
> o grupo atrasada, e a marcada numa coleta de hoje fica nessa coleta mesmo de
> prazo vencido; o título do grupo diz "a saída já passou".
> `REGRA` 🟡 (tela e prioridade, sem estoque, acesso ou schema).
>
> **O que mudou na construção** (vale o que está aqui):
> - os cartões R-EOC-01 a 06 ficaram **dentro do R-EMB-12**, que é a regra do
>   vermelho;
> - o grupo de cada venda é o da **tela** da 201 (a venda sem data vai para a
>   porta dela, coleta ou agência), mas **o livre vai primeiro à venda sem
>   data**, como o bipe da 201 (`ORDEM_BIPE`, vazio primeiro), que a imprime
>   antes de todas (③ REVISÃO: sem isso a 102 dava a peça livre a uma venda e o
>   bipe a gastava noutra);
> - sem a divisão (a conta falhou), o vermelho fica em "Hoje" e na próxima
>   saída, nunca com o título de outro grupo (③ REVISÃO);
> - a lista por SKU (`dia.linhas`) continua, na ordem do primeiro grupo de cada
>   SKU, para o aviso do bipe, a trava da Revisão e a página antiga em cache; os
>   grupos vêm em `dia.grupos`.

## 1. O problema

O dono, 17/12/2026: *"a tela da embalagem não seria para estar mostrando a mesma
sequência da falta da tela de etiqueta de venda?"* — e *"tínhamos até mudado a
tela colocando como prioridade o que era para ser feito primeiro"*.

A 102 mudou duas vezes para pôr em cima o que se faz primeiro, e nenhuma das
duas conhecia a coleta:

| Data | O que mudou | Olha a coleta? |
|---|---|---|
| 23/11 | `EMBALAGEM-PRIORIDADE`: o vermelho é o SKU com venda de hoje sem peça livre | não (o dia era um bloco só) |
| 26/11 | `PRIORIDADE-PROXIMA-SAIDA`: a venda da próxima saída também é vermelha, a de hoje em cima | não |
| 12/12 | `COLETA-EM-SEQUENCIA`: a 201 trabalha **uma coleta de cada vez**, a mais cedo primeiro | **só na 201** |

Hoje a **quantidade** da falta é a mesma nas duas telas (as duas leem o
`tarja_estoque.js`), mas a **ordem** não:

- **201**: atrasada → a coleta da vez → as outras coletas pelo horário → sem
  horário marcado → agência; o bipe pega nessa ordem (`fila_dia.ORDEM_BIPE`).
- **102**: hoje antes da próxima saída e, dentro de hoje, **o SKU com mais vendas
  paradas** primeiro (`embalagem_prioridade.js`), sem olhar a coleta.

Num dia com duas coletas, o SKU com 5 vendas paradas na coleta das 15:00 aparece
**acima** do SKU com 2 vendas paradas na das 10:15: a embalagem trabalha na
ordem contrária à expedição, e a primeira coleta pode sair faltando.

## 2. A regra nova

**R-EOC-01 — A ordem é a da 201.** O bloco vermelho da 102 (DO DIA) se divide em
grupos, na mesma ordem em que a 201 imprime (`ORDEM_BIPE`): **atrasada** → cada
**coleta de hoje pelo horário de início** (a que passou fica no lugar, com o selo; a da vez vem marcada) → **coleta sem
horário marcado** → **agência** → **a próxima saída** (amanhã, ou "seg 21/12").
Cada grupo tem o título que a 201 usa (🟣 Coleta 10:15, 🚗 Agência…).

**R-EOC-02 — A peça livre cobre as vendas na ordem do bipe.** Para cada SKU, as
peças livres (saldo − caixa impressa, como hoje) vão para as vendas na ordem da
R-EOC-01; o SKU aparece no grupo **onde a falta dele começa**, e em mais de um
grupo se a falta passa de um para outro. Exemplo: o CINZA tem 2 livres e as
coletas das 10:15 e das 15:00 pedem 2 e 3 → nada falta às 10:15, faltam 3 às
15:00, e o CINZA aparece só no grupo das 15:00.

**R-EOC-03 — As peças aqui vão para o grupo de cima primeiro.** O "para embalar"
de cada grupo é o menor entre as peças que sobram aqui e as vendas paradas
daquele grupo, de cima para baixo. A peça que passa de todas as vendas paradas
desce para a Reposição (como hoje).

**R-EOC-04 — Dentro de um grupo, a ordem de hoje.** Mais vendas paradas primeiro,
depois a peça revisada há mais tempo.

**R-EOC-05 — O topo diz o grupo de cima.** *"Faltam embalar 10 peças do dia — 3
para a coleta das 10:15"*. O grupo que fica completo some, e o de baixo sobe.

**R-EOC-06 — O que NÃO muda.**
- A **conta** da falta: o total "faltam embalar N" é o mesmo de antes; a conta
  continua no `tarja_estoque.js` / `prioridade_dia.js` (#12). A divisão por
  coleta é a régua do `ORDEM_BIPE`, que já existe — nenhuma régua nova de "qual
  coleta".
- Os blocos 2, 3 e 4 (Pedido de hoje, Reposição, Devolução), o kit e acessório.
- O bipe fora da prioridade (avisa e não trava), a reserva da peça (R-EMB-13), o
  consumo da fila no bipe final, o estoque, a baixa e a trava da impressão.
- A 201 e a tarja dela.

## 3. Como fica a tela

```
1 · DO DIA — faltam embalar 10 peças · 3 para a coleta das 10:15

  🟣 COLETA 10:15  (a da vez)
    BK120140BEGE    2 para embalar · 2 aqui
    BK160140CINZA   1 para embalar · 5 aqui

  🟣 COLETA 15:00
    BK160140CINZA   4 para embalar

  AMANHÃ (seg 21/12)
    BK140160BRANCO  3 para embalar · 3 aqui
```

Grupo sem nada para embalar não aparece. Num dia com uma coleta só, a tela fica
como hoje, com o título da coleta em cima.

## 4. Onde muda

| Arquivo | O quê |
|---|---|
| `embalagem_prioridade.js` | o vermelho em grupos, com a peça livre e a peça aqui cobrindo na ordem do bipe; cada linha leva o grupo |
| `prioridade_dia.js` | o pedido por SKU passa a sair também por grupo (data + coleta), pela régua do `ORDEM_BIPE` — o total por SKU continua o mesmo |
| `public/montagem.html` | os títulos dos grupos e a frase do topo |

## 5. Como testar

- `teste_embalagem_prioridade.js`, casos novos (escritos antes do código): duas
  coletas com SKUs diferentes (a das 10:15 em cima, mesmo com menos vendas); o
  mesmo SKU nas duas coletas (o livre cobre a de cima; a peça aqui vai para a de
  cima); atrasada acima de tudo; coleta sem horário e agência embaixo; a próxima
  saída por último; o total "faltam embalar" igual ao de antes; um dia com uma
  coleta só igual a hoje.
- Sem mudar o esperado: `teste_tarja_estoque.js`, `teste_prioridade_dia.js`,
  `teste_coleta_sequencia.js`, `teste_etiqueta.js`.
- Abrir a 102 e a 201 lado a lado num banco com duas coletas: a sequência do
  vermelho tem que ser a dos blocos da 201.

## 6. Fica de fora

- O aviso do bipe: bipar um SKU da coleta das 15:00 com peça da das 10:15 aqui
  **não** avisa (o aviso continua só para o que está fora do vermelho) — ver P3.
- A 101 Revisão continua com Hoje · Próximos dias · Alvo, sem coleta.

## 7. Perguntas ao dono

- **P1 — A coleta cuja janela já passou e ainda tem venda sem peça:** fica no
  lugar dela (em cima, por ser a mais cedo), com o selo "a janela passou", ou
  desce para depois da coleta da vez? *Recomendo: fica em cima, com o selo — a
  venda continua devendo, e a 201 também não a esconde.*
- **P2 — Dentro de uma coleta:** mais vendas paradas primeiro (como hoje na 102)
  ou a ordem da 201 dentro do bloco (atrasadas, depois quantidade)? *Recomendo:
  como hoje na 102 — dá quase o mesmo e não muda o costume da bancada.*
- **P3 — O bipe fora da vez:** bipar um SKU da coleta das 15:00 enquanto há peça
  da das 10:15 para embalar deve avisar (sem travar), como o aviso de hoje?
  *Recomendo: não nesta entrega; ver como a bancada usa a tela nova primeiro.*

## Alçada

Nenhuma tela, ação ou setor novo.

## Onde mora

Nenhuma tela, aba ou função nova: muda a 102 Embalagem (Produção · Medida
padrão), que já existe.
