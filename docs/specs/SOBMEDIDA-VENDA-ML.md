> **STATUS · 12/12/2026 — FASE 1 NO AR** (PR #388; o dono fez o backup, o deploy e o teste de segurança, e a migração 43 rodou). Falta a prova com dado real: a revenda "Mercado Livre" criada na 610 com o canal, o primeiro pedido do ML com a venda e a 201 mostrando o pedido ligado ·
> **STATUS · 12/12/2026 — APROVADA PELO DONO · FASE 1 CONSTRUÍDA** ·
> o canal da revenda, a venda do ML no pedido (uma por pedido de pé), o envio sem
> preço, a conferência com o PDF que só avisa, o comprador no cliente final, a
> venda na etiqueta de produção, a 201 mostrando o pedido ligado e o quadro
> sem virar piso por causa do pedido do ML. Cartões R-SMJ-01 a 05 em
> `docs/regras/sobmedida.md`; `tecido/teste/venda_ml.test.js` e
> `teste_venda_ml_sobmedida.js`. **Mudou na construção:** a revenda de cadastro
> é a 610 (a spec dizia 609, que é o Simulador). **Próxima:** fase 2 (a trava). ·
> ~~**STATUS · 12/12/2026 — RASCUNHO, AGUARDANDO O DONO**~~ (história) · nasceu do R5 dos
> rascunhos de 26/10/2026 e das respostas do dono de 12/12/2026. **P-A e P-B
> respondidas (12/12/2026):** a caixa sem pedido imprime só com liberação com
> motivo, de Supervisor; o pedido do ML entra sem preço. **P-C e P-D respondidas:**
> o título não traz a medida, e as fases entram uma de cada vez. Todas as
> perguntas respondidas; espera a aprovação do dono. Nada construído. `REGRA` 🔴 (etiqueta de venda e NF).

# A venda sob medida do Mercado Livre ligada à peça

## 1. O problema

A venda sob medida do ML chega no PDF com o SKU `SOBMEDIDA` (ou `BKSOBMEDIDA`):
**um código só para peças que são todas diferentes**. Na 201 Etiqueta de Venda o
bipe é do SKU, e a fila pega "a mais antiga de `SOBMEDIDA`". Nada liga o volume
do ML (venda, pack, NF, comprador) à persiana física. Hoje quem garante que a
etiqueta e a nota certas vão com a peça certa é a memória de quem embala.
Nenhuma das conferências do §5 do `CLAUDE.md` pega uma troca, porque as duas
peças têm o mesmo código.

O erro caro é a **troca entre clientes**: a persiana de 1,37 × 2,12 de um vai
para o endereço de outro, com a nota do outro. Com **mais de 20 vendas sob medida
por semana** (o dono, 12/12/2026), isso é risco de todo dia.

## 2. O que o dono respondeu (12/12/2026)

| Pergunta | Resposta |
|---|---|
| De onde vêm as medidas? | Pela **mensagem** do ML. A fábrica cria um **anúncio personalizado** para o cliente comprar |
| Quando o PDF chega? | Pode chegar antes ou depois da peça. Hoje a peça é feita no **mesmo dia** da entrega, mas pode passar a ser feita com antecedência |
| Uma venda pode ter mais de uma persiana? | **Sim**, em pacote |
| Quantas por semana? | **Mais de 20** |
| Quem lança, e quando? | O **escritório**, como pedido no módulo sob medida, **antes do corte** |

## 3. Como fica

```
mensagem do ML (medidas) ─▶ anúncio personalizado ─▶ cliente compra (venda / pack)
   │
   └─▶ ESCRITÓRIO lança o PEDIDO no sob medida (611), com o nº da venda do ML   ← fase 1
         └─▶ aprovação ─▶ etiquetas de produção, com a venda e o comprador      ← fase 1
               └─▶ as 5 bancadas bipam (como hoje)
                     └─▶ 201: a caixa SOBMEDIDA só imprime com o bipe da etiqueta
                         da EMBALAGEM de cada persiana daquele pedido             ← fase 2
                           └─▶ 202: a conferência pede a mesma etiqueta           ← fase 3
```

**A chave é o número da venda do ML** (ou do pack, na venda em pacote), gravado
no pedido do sob medida. O PDF pode chegar antes ou depois: o pedido guarda o
número, e o volume é achado quando aparece, pela mesma régua do cancelamento (a
venda **ou** o pack).

## 4. As regras

### Fase 1 — o vínculo (nada trava)

- **R1. Um canal "Mercado Livre" no cadastro de revendas (610).** O pedido do ML
  entra por ele. **Não gera boleto nem conta no limite de crédito**: a venda já
  está paga no ML.
- **R1-B. O pedido do ML entra SEM PREÇO** (decisão do dono, P-B). O envio não
  calcula nem congela preço para esse canal, e os campos de valor ficam
  **vazios, nunca zero** (a regra 4 do custo: zero é um preço válido e
  mentiroso). Os relatórios do sob medida contam a peça do ML em **quantidade**
  e deixam o valor de fora, dizendo isso — não somam R$ 0,00. O custo de
  material continua sendo calculado (a ficha não depende do preço).
- **R2. O pedido ganha o campo "Venda do ML"** (nº da venda ou do pack). Ele é
  obrigatório no canal Mercado Livre e recusado nos outros canais.
  - **Uma venda só pode estar em um pedido de pé.** A segunda é recusada,
    dizendo qual pedido já a tem.
  - Se o PDF já chegou, o lançamento confere: a venda existe no PCP, é sob medida,
    e o número de persianas do pedido bate com o da caixa. Se não bate, **avisa
    e deixa**: o pedido pode estar sendo lançado aos poucos.
  - Se o PDF ainda não chegou, aceita e mostra *"venda ainda não chegou no PDF"*.
  - O **comprador** vem do PDF para o "cliente final" que o pedido já tem
    (R-SMN-15). Sem o PDF, o escritório digita o comprador.
- **R3. A etiqueta de produção escreve a venda e o comprador** (nos últimos
  dígitos da venda, como a etiqueta de devolução mostra o pack). Quem está na
  bancada sabe de quem é a peça.
- **R4. Na 201, a caixa `SOBMEDIDA` mostra o pedido ligado**: *"Pedido nº 5021 · 2
  persianas · 1 pronta"*, ou *"sem pedido no sob medida"* em âmbar.

### Fase 2 — a trava na 201

- **R5. A caixa `SOBMEDIDA` só imprime com o bipe da etiqueta da EMBALAGEM de cada
  persiana do pedido ligado.** É o código que já nasce na aprovação (R-SMT-01) e
  que a bancada da embalagem já bipa. O bipe do SKU `SOBMEDIDA` deixa de valer
  para essa caixa.
  - **Etiqueta de outro pedido é recusada**, com o nome dos dois compradores na
    tela.
  - **Persiana que ainda não terminou a embalagem é recusada**, dizendo em que
    bancada ela está.
  - **Pacote: o bipe de cada persiana**, como na caixa de várias (R-VOL-05). A
    mesma etiqueta duas vezes não conta duas.
  - Pacote misto (sob medida + medida padrão): a peça de medida padrão continua
    pelo bipe do SKU.
- **R6. Caixa sem pedido ligado não imprime pelo bipe.** A recusa diz: *"lance
  esta venda como pedido no sob medida"*.
  - **Sai com uma liberação com motivo, só de Supervisor** (decisão do dono,
    P-A). A liberação é por caixa, fica gravada com quem liberou e o motivo, e
    vai para a auditoria. É a saída para o dia em que o escritório esqueceu:
    sem ela, a bancada imprimiria pelo PDF do ML, por fora (armadilha #6).
  - **A caixa liberada vira pendência na 204** ("caixa sob medida impressa sem
    pedido") até alguém ligar a venda a um pedido no sob medida, ou fechar com
    motivo. A conferência na 202 dessa caixa segue pelo bipe da etiqueta de
    venda, como hoje.
- **R7. Nada mexe em estoque.** O sob medida continua sem somar e sem baixar
  (R-EST-05).

### Fase 3 — a conferência (202)

- **R8. Na 202, a caixa `SOBMEDIDA` se confere pela etiqueta da embalagem de cada
  persiana**, contra o pedido ligado. As outras caixas continuam como estão.

## 5. Pontos de atenção técnicos

- **Dois bancos.** O pedido mora no `tecido.db` e o volume no `dados.db`. A 201
  pergunta ao sob medida **pela porta**, como as outras portas que já existem
  (pendências, material, rolo). O PCP não faz `require` do domínio de lá.
- **O número da venda se guarda sem espaços.** O pdf.js quebra os números com
  espaços no meio (§12); a régua de comparação é a mesma do cancelamento.
- **Pedido cancelado solta a venda.** Pedido refeito (peça cancelada e lançada
  de novo) leva o número junto.

## 6. 📍 Lugar

- **Telas novas:** nenhuma. Muda a 610 Revendas (o canal), a 611 Pedidos (o
  campo), a etiqueta de produção, a 201 e a 202.
- **Abas novas:** nenhuma.
- **Módulo novo ou inaugurado:** nenhum.

## 7. 🔐 Alçada

- **Telas novas:** nenhuma.
- **Ações novas:** lançar o pedido do ML usa a chave de criar pedido que o
  escritório já tem. Nasce `expedicao.sobmedida_sem_pedido` (liberar a caixa
  sob medida sem pedido ligado) · nível Supervisor · tela 201 · **sensível**.
- **Setores novos:** nenhum.
- **Quem recebe:** só o Admin Geral, até o dono marcar.

## 8. Perguntas abertas ao dono

- ~~**P-A.** A caixa sem pedido ligado~~ → **liberação com motivo, só de
  Supervisor** (12/12/2026, R6).
- ~~**P-B.** Preço no pedido do ML~~ → **sem preço** (12/12/2026, R1-B).
- ~~**P-C.** Medida no título do anúncio~~ → **não traz**. Não há conferência
  de medida pelo título: a medida do pedido é a que o escritório digita a partir
  da mensagem, e quem a confere é a bancada, como hoje.
- ~~**P-D.** A ordem das fases~~ → **uma de cada vez**: 1, depois 2, depois 3,
  cada uma com o seu deploy e a sua prova.

## 9. Fases

| Fase | O que entra | Risco |
|---|---|---|
| 1 | o canal ML, o campo "Venda do ML", a etiqueta com a venda, a 201 mostrando o pedido ligado | 🟡 |
| 2 | a trava na 201 pelo bipe da etiqueta da embalagem, e a liberação de Supervisor com a pendência na 204 | 🔴 |
| 3 | a conferência na 202 pela mesma etiqueta | 🔴 |
