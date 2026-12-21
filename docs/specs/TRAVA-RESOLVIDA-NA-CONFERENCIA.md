# TRAVA-RESOLVIDA-NA-CONFERENCIA — a trava da 201 se resolve na 202, por um caminho guiado

> **STATUS — RASCUNHO (21/12/2026), esperando o dono decidir D1 a D4.** Nada construído.
> Protótipo clicável: `prototipo-trava-201-202.html` (raiz do repositório, só desenho).
> Tipo `REGRA` · risco 🔴 (estoque: a conferência baixa; acesso: a ação muda de tela).

## 1. O problema

O dono, 21/12/2026: *"temos vendas que não foram fechadas com a conferência … isso
está acontecendo com frequência para quem executa essa tarefa"*. E: *"a partir do
problema que acontece, a pessoa só pode resolver seguindo o fluxo que o sistema
induzir ela a fazer, até resolver a pendência"*.

Hoje (R-TRV-01, R-SEQ-03, R-SEQ-04):

- a **201 Etiqueta de Venda** trava e mostra um quadro vermelho com caixa por caixa,
  ao lado das listas "Faltam imprimir" que não podem ser impressas;
- a **202 Conferência**, onde a pendência nasce e se resolve, **não diz quais caixas
  travam a 201**: a impressa ontem e nunca bipada está misturada em "Faltam bipar"
  (com as de hoje), e a conferida ontem que ficou no carrinho, em "Nos carrinhos";
- cada caixa tem saídas diferentes, e ninguém conduz a pessoa até elas. A pessoa
  da 201 não sabe o que fazer; a da 202 não sabe o que procurar.

## 2. O que muda (decidido pelo dono em 21/12/2026)

| # | Decisão |
|---|---|
| A | **A trava continua sendo de todos** (D11 de R-TRV-01 não muda). Uma caixa pendente para a 201 em todos os tablets |
| B | **A 201 só mostra o aviso** *"🔒 Sistema travado por pendência no processo anterior"*, com o número de caixas e o botão **"Ir resolver na Conferência →"**. O quadro de caixas sai da 201 |
| C | **A resolução mora na 202, num caminho guiado**: uma caixa de cada vez, com o que fazer escrito, e nenhum atalho fora dele |
| D | **"Caixa não encontrada" e as decisões da trava vão para a 202** (a caixa reimpressa no dia seguinte e a não encontrada esperando o ML) |

## 3. As regras

| Cartão | Regra |
|---|---|
| R-TRR-01 | A 201 travada mostra **só** o aviso e o botão para a 202; as listas "Faltam imprimir" ficam escondidas; **a reimpressão continua** (R-TRV-02 não muda). Quem não abre a 202 lê *"avise quem faz a Conferência"* |
| R-TRR-02 | A 202 com trava abre em **"Resolver a trava"**: uma barra fixa no topo, *"🔒 A Etiqueta de Venda está parada — N caixas para resolver"*, e o passo da caixa da vez |
| R-TRR-03 | A **ordem** é do servidor (`trava_dominio`): primeiro a impressa num dia anterior e nunca bipada (a mais antiga primeiro), depois a conferida que ficou no carrinho (agrupada por carrinho) |
| R-TRR-04 | Cada caixa só sai da lista por uma das saídas do passo dela (§4). Não há "pular" que resolva: **pular deixa a caixa na lista** e passa à próxima, para a pessoa não ficar presa numa caixa que só o Supervisor resolve |
| R-TRR-05 | No passo de bipar, **o bipe de outra caixa que trava** resolve aquela (ela também estava na lista); o bipe de uma caixa que **não trava** segue a D1 |
| R-TRR-06 | O **"Não achei"** de quem confere não solta nada: a caixa fica marcada *"procurada e não achada por Fulano às 08:12"* e espera um Supervisor (`expedicao.caixa_nao_encontrada`), que vê o botão **na própria 202** |
| R-TRR-07 | Resolvida a última, a barra some e **a 201 libera sozinha** na atualização seguinte (já é assim: ela pergunta ao servidor) |
| R-TRR-08 | A **conta é uma só**: a lista guiada, o aviso da 201, o selo "travando a 201" nas listas da 202 e o bloqueio do `POST /api/embalar` saem do mesmo `trava_dominio`. Nenhuma tela conta |
| R-TRR-09 | **Nada muda no estoque**: bipar a caixa é a conferência de sempre (−1 por peça, R-EST-03); "a coleta não passou" e "caixa não encontrada" não mexem em saldo, como hoje |

## 4. O passo de cada caixa

**Caixa impressa num dia anterior e nunca bipada** (R-TRV-01)

```
① Procure a caixa: Maria Aparecida · NF 10412 · BK160140BEGE · impressa 20/12 por Renato
   [Achei a caixa]                         [Não achei]
② (coleta) Bipe o carrinho onde ela vai    (agência: vai sozinha no Carro da agência)
③ Bipe a etiqueta da caixa → conferida, baixa −1 por peça → próxima caixa
Não achei → "Chame um Supervisor" (R-TRR-06) → próxima caixa
```

**Caixa conferida num dia anterior que ficou no carrinho** (R-SEQ-04), por carrinho

```
① O Carrinho B tem 6 caixas conferidas em 20/12, sem a entrega fechada.
   As caixas ainda estão no carrinho?
   [Não, o caminhão levou]    [Sim, estão aqui]    [Algumas sim, outras não]
Não, levou   → a entrega do carrinho, com a foto (o fluxo de sempre, R-ENT-01)
Sim, estão   → "a coleta de 20/12 não passou" para essas caixas (ver D2) → elas
               ficam para a coleta de hoje e deixam de travar
Algumas      → recontagem cega do carrinho (R-CRR-04): as achadas ficam como em
               "Sim"; as que faltam vão ao Supervisor como "não achada"
```

**A trava das vendas do dia seguinte** (R-SEQ-03) não para a tela inteira: na 201
fica um aviso menor no bloco "Pra despachar depois", com o botão "Fechar a entrega
na Conferência →", e a 202 mostra a barra com o carrinho a fechar. A venda de hoje
continua imprimindo, como hoje.

## 5. Decisões que faltam (o dono)

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | Com a trava aberta, a 202 **aceita conferir as caixas de hoje** enquanto ninguém resolve? (a) sim, a barra fica fixa em cima e o caminho guiado é o primeiro botão; (b) não: o bipe de uma caixa que não trava é recusado com *"resolva primeiro as caixas que travam a Etiqueta de Venda"* | **(b)**, que é o "só pode resolver seguindo o fluxo". Custo: enquanto a trava estiver aberta, a conferência do dia também para — a 201 e a 202 param juntas até resolver |
| D2 | A conferida de ontem que **ainda está no carrinho** porque o caminhão não passou e ninguém marcou: hoje ela trava até a entrega de hoje ser fechada (o "a coleta não passou" só marca o dia de hoje). Pode marcar **"a coleta de ontem não passou"** dentro do caminho guiado, gravando quem e quando? | **Sim**, só dentro do caminho guiado e só para as caixas daquele carrinho |
| D3 | O "Não achei" de quem confere: o operador **pula** para a próxima e a caixa espera o Supervisor (como está acima), ou a lista **para** até o Supervisor decidir? | **Pula**: o resto se resolve enquanto o Supervisor vem |
| D4 | A 202 é aberta por quem confere (Operação). A **etapa de confirmar a entrega com foto** de um carrinho que saiu ontem pode ser feita por qualquer um que confere, como hoje? | **Sim**, como hoje (quem entrega é o login, R-ENT-01) |

## 6. Onde mora

| Tela | Módulo · bloco | Muda |
|---|---|---|
| 201 Etiqueta de Venda | Expedição · Medida padrão | o quadro vira aviso (R-TRR-01) |
| 202 Conferência | Expedição · Medida padrão | ganha o "Resolver a trava" (R-TRR-02 a 06) e as decisões da trava |

Telas novas: nenhuma. Abas novas: nenhuma. Módulo novo: nenhum.

## 7. Alçada

| Ação | Antes | Depois |
|---|---|---|
| `expedicao.caixa_nao_encontrada` (Supervisor, sensível) | tela 201 | **tela 202** — a chave não muda de nome nem de nível (#13); quem tem continua tendo |
| decidir a reimpressa no dia seguinte, resolver a não encontrada | 201 | 202, mesma chave |
| central de Pendências (`trava_nao_encontrada`, `caixa_reimpressa`) | leva à 201 | leva à 202 |

Ações novas: nenhuma (o "Não achei" de quem confere usa `carregamento.executar`).
Setores novos: nenhum. Quem recebe: quem já tem as chaves.

## 8. Fases

Uma fase só (a 201 sem a 202 pronta deixaria a pessoa sem onde resolver).

## 9. Testes

- `teste_trava_resolver.js` (novo): a lista guiada é a mesma do `travada()`, na ordem;
  cada saída solta a caixa certa e só ela; o "Não achei" não solta; o "pular" não
  solta; D1 recusa (ou aceita) o bipe de caixa que não trava; a 201 libera quando
  zera; a central leva à 202; a chave pendurada na 202.
- Os que já existem, sem mudar o esperado: `teste_trava_dia.js`,
  `teste_coleta_sequencia.js`, `teste_carrinhos.js`, `teste_entrega.js`,
  `teste_conferencia_tela.js`, `teste_etiqueta.js`, `teste_baixa_conferencia.js`.
- A ficha 201 e 202 do manual com a linha em "Mudanças"; o testador de tela nas duas.
