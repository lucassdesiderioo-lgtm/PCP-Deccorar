> **STATUS · 17/12/2026 — CONCLUÍDA · NO AR DESDE 17/12/2026** (PR #397): o dono fez o
> deploy e disse *"deu tudo certo no deploy"*. A spec foi para `docs/arquivo/`.
> ⚠️ **Ainda não provado com dado real:** a primeira tabela criada na 610 por
> alguém da fábrica e uma revenda apontada para ela. ·
> ~~**STATUS · 15/12/2026 — APROVADA PELO DONO ("aprovado como está") · CONSTRUÍDA, FALTA SUBIR**~~ ·
> as perguntas P1 a P5 da §8 ficaram com as sugestões. Cartão **R-SMR-07** em
> `docs/regras/sobmedida.md`; `tecido/teste/revenda.test.js` (6 casos novos).
> **Mudou na construção:** a recusa do T5 é **400** (`tabela_em_uso`), e não 409 —
> o registro do sob medida devolve 400 a toda recusa de regra; o histórico de
> preço guarda a criação e o desconto, e **o nome e o estado vão para a
> auditoria** do sob medida (a `sm_preco_historico` só guarda número); e a ficha
> da revenda **recusa no servidor** (`tabela_inativa`) escolher tabela
> desativada, não só na tela. ·
> ~~**STATUS · 15/12/2026 — RASCUNHO, AGUARDANDO O DONO**~~ (história).

# Tabelas de desconto da revenda — criar, renomear e desativar

## 1. O problema

O preço da revenda no sob medida sai em cascata (R-SMR-01):

```
preço Deccorar × (1 − desconto da TABELA) × (1 − desconto da REVENDA)
```

Hoje existem **só três tabelas, A, B e C**, criadas uma vez na instalação do
`tecido.db` (`tecido/nucleo/schema.js`, a tabela `sm_tabela_preco`). Na 610
Revendas dá para **mudar o percentual** de cada uma, mas **não dá para criar uma
quarta**. Quem precisa de outra faixa de desconto hoje só tem dois caminhos ruins:

- **mudar o percentual de A, B ou C**, que muda o preço de todas as revendas
  daquela tabela de uma vez;
- **usar o desconto da revenda** como se fosse tabela, revenda por revenda, e
  aí ninguém enxerga quais revendas estão na mesma faixa.

## 2. O que já existe e não muda

A tabela do banco **já tem tudo o que é preciso**: `nome` (único, sem diferença
de maiúscula), `desconto_centesimos` (vazio = "ainda não se sabe"), `ordem` e
`ativo`. **Não há migração nesta spec.** O que falta é a porta: a rota e o botão.

| Regra de hoje | Continua |
|---|---|
| R-SMR-01 — cascata, um arredondamento só, o subtotal Deccorar não se mexe | sim |
| R-SMR-02 — tabela sem percentual nasce **vazia**, não zero, e a tela escreve *"falta lançar: tabela X"* | sim, e vale para a tabela nova |
| R-SMP-01 — o preço do pedido é congelado no **envio** | sim: criar, renomear ou mudar uma tabela não mexe em pedido já enviado |
| A mudança de percentual vai para o histórico de preço (`registrarPreco`, alvo `tabela`) | sim, e a criação e a troca de nome também |
| A chave que mexe no percentual é `catalogo.editar` (preço é preço) | sim (pergunta P1) |

## 3. Como fica

No card **"Tabelas de desconto"** da 610 Revendas (hoje "Tabelas A / B / C"):

```
Tabelas de desconto
┌───────────┬───────────┬──────────────────────────┐
│ Tabela    │ Desconto  │                          │
├───────────┼───────────┼──────────────────────────┤
│ Tabela A  │ 10,00%    │ Editar                   │
│ Tabela B  │ 15,00%    │ Editar                   │
│ Tabela C  │ falta     │ Editar                   │
│ Tabela D  │ 20,00%    │ Editar · Desativar       │
│ Inativas (1) ▸                                     │
└───────────┴───────────┴──────────────────────────┘
  + Nova tabela   [ nome ] [ desconto % (opcional) ] [ Criar ]
```

- **"+ Nova tabela"**, embaixo da lista (a regra do card Materiais: o uso raro
  não empurra a lista): nome obrigatório, desconto opcional. Sem desconto, a
  tabela nasce **vazia** e aparece "falta lançar".
- **"Editar"** abre uma tabela de cada vez (como hoje), agora com o **nome** e
  o **desconto**.
- **"Desativar"** / **"Reativar"** — o mesmo botão troca de nome, como no
  cadastro de material (§7-B). Nunca se apaga: há revenda e histórico de preço
  apontando para ela.
- Na ficha da revenda, a lista "Tabela" mostra **só as ativas**, e mais a que a
  revenda já tem, se estiver inativa (com "inativa" ao lado), para não sumir
  calada.

## 4. As regras

| # | Regra |
|---|---|
| T1 | **Nome obrigatório e único**, sem diferença de maiúscula (`a` e `A` são a mesma). Repetido é recusado (400) dizendo qual já existe. Até 30 letras. A tela escreve "Tabela " + nome, então o nome é **"D"**, **"Atacado"**, não "Tabela D" (pergunta P3) |
| T2 | **Desconto opcional ao criar.** Vazio é vazio, nunca zero (R-SMR-02). Quando vem, a mesma régua de hoje: de 0 a 100%, em centésimos de por cento, inteiro; número impossível é recusado (400), nunca cortado |
| T3 | **Campo ausente não é campo vazio** ao editar: mandar só o nome não apaga o desconto, e vice-versa (armadilha #25). Vazio de propósito no desconto apaga (volta a "falta lançar") |
| T4 | **Nunca se apaga.** Desativar só some da lista de escolha da revenda |
| T5 | **Desativar uma tabela com revenda ATIVA apontando para ela é recusado** (409), com a lista das revendas, para trocar antes (pergunta P2). Revenda inativa não segura |
| T6 | **A ordem é a de criação** (a nova vai para o fim). Sem botão de reordenar (pergunta P4) |
| T7 | **Tudo vai para o histórico de preço**: criou (com o desconto, ou "sem percentual"), trocou o nome (de → para), mudou o desconto, desativou, reativou. Na história do **nome** e do estado, nenhum número em reais |
| T8 | **Nada muda pedido já enviado** (R-SMP-01): o preço foi congelado no envio. O **rascunho** recalcula com a tabela de agora, como já recalcula hoje quando o percentual muda |
| T9 | **A revenda do canal Mercado Livre continua sem tabela** (R-SMJ-01): nada muda ali |

## 5. O que parece bug e não é

- **"Tabela C — falta lançar"** numa tabela nova sem desconto: é o vazio da
  R-SMR-02, não um defeito. O pedido de uma revenda nessa tabela mostra o preço
  como pendente até alguém lançar.
- **A tabela desativada continua no histórico e no pedido antigo**: é de
  propósito (T4).
- **Não dá para desativar a tabela de uma revenda ativa**: troque a tabela da
  revenda antes (T5).

## 6. Alçada (R-ALC-08)

| | |
|---|---|
| Telas novas | **nenhuma** (é a 610 Revendas, que já existe) |
| Ações novas | **nenhuma** na proposta: criar, renomear e desativar ficam com `catalogo.editar`, a mesma chave que já muda o percentual (pergunta P1) |
| Setores novos | nenhum |
| Valor (R-VAL) | a 610 já declara `preco.ver`; o desconto da tabela é percentual, não R$, e continua visível a quem abre a 610, como hoje |
| Quem recebe | ninguém novo: quem já muda o percentual passa a criar e desativar |

## 7. Onde mora (R-ORG-13)

| | |
|---|---|
| Telas novas | nenhuma |
| Abas novas | nenhuma — é o card que já existe na 610 |
| Módulo | Comercial · bloco Revenda · tela 610, liga-se a 609 (Simulador) e 611 (Pedidos) pelo preço |
| Módulo novo ou inaugurado | nenhum |

## 8. Perguntas ao dono

| # | Pergunta | Sugestão |
|---|---|---|
| P1 | Quem cria, renomeia e desativa tabela? | **Quem já muda o percentual** (`catalogo.editar`). Uma chave nova nasceria só para o Admin Geral e precisaria ser marcada na tela de Acessos |
| P2 | Desativar tabela com revenda ativa apontando: recusar, ou deixar e as revendas ficam sem tabela? | **Recusar** e listar as revendas. Deixar faria o preço delas virar "falta lançar" de repente |
| P3 | O nome é livre ("Atacado", "Parceiro ouro") ou só letra (D, E, F…)? | **Livre**, até 30 letras |
| P4 | Precisa reordenar as tabelas? | **Não por enquanto**: a nova vai para o fim |
| P5 | Renomear A, B e C também vale? | **Sim**, com o histórico guardando o nome de antes. Os pedidos antigos guardam o nome da época no preço congelado |

## 9. Fase única

Uma fase só (pequena):

1. **Domínio** (`tecido/dominio/revenda.js`): `criarTabela`, `editarTabela`
   (nome e desconto, campo ausente preserva), `ativarTabela`; a recusa do T5; o
   histórico do T7. **Dados** (`tecido/dados/revenda.js`): o `INSERT` e o
   `UPDATE` de nome e ativo.
2. **Rotas** (`tecido/rotas/revenda.js`): `POST /api/tabelas`,
   `PUT /api/tabelas/:id`, `PUT /api/tabelas/:id/ativo`, com `catalogo.editar` e
   `detalhe` de auditoria que lê o resultado com guarda (§19). O
   `PUT /api/tabelas/:id/desconto` de hoje continua (tablet com página antiga).
3. **Tela 610**: o card renomeado, "+ Nova tabela", o editar com nome, o
   desativar/reativar com "Inativas (N)" recolhido, e a lista da ficha da
   revenda só com as ativas (mais a atual). O recusado fica no campo com o
   motivo, e o digitado não some (§12).
4. **Papel**: R-SMR-02 ganha a tabela nova; cartão novo R-SMR-07 (criar,
   desativar, nunca apagar); a ficha `docs/manual/610-revendas.md` com a linha
   datada em "Mudanças" e `node manual_retrato.js`; linha em `docs/DECISOES.md`.

**Testes:** `tecido/teste/revenda.test.js` ganha os casos (nome repetido com
outra maiúscula recusado; nasce vazia sem desconto; ausente preserva; desativar
com revenda ativa recusado; pedido enviado não muda depois de renomear/mudar);
`persiana.test.js` tem que passar **sem mudar o esperado** (a conta não mudou).
E abrir a 610 a 1440 e 768 px (`testador-tela`).

**Fica de fora:** tabela de desconto por coleção ou por produto, desconto com
validade (data de início e fim), e reordenar.
