# COLETA-EM-SEQUENCIA — a 201 trabalha uma coleta de cada vez, e o dia só fecha entregue

> **STATUS — 12/12/2026: APROVADA PELO DONO** (protótipo da 201: *"ficou bom, pode
> seguir com a construção"*) · **construída e NO AR em 12/12/2026** (subiu no deploy
> do PR #388: backup, teste de segurança; falta a prova com dado real) ·
> `teste_coleta_sequencia.js` (171) · cartões **R-SEQ-00 a 04** em
> `docs/regras/carregamento.md`; quatro linhas em `docs/DECISOES.md`.
>
> **15/12/2026 — trocar a coleta de um PDF** (o dono marcou um PDF na coleta
> errada, e não havia volta): o "Marquei a coleta errada" na 103 e o
> `trocar_coleta_pdf.js` movem as caixas ainda não impressas de um PDF de hoje
> para outra coleta de hoje. Quem subiu troca o dele; quem corrige horário,
> qualquer um. No ar desde 15/12/2026 (PR #392, o dono fez o deploy).
>
> **15/12/2026 — a 103 em caixas** (protótipo aprovado pelo dono): uma caixa
> por coleta de hoje, soltar o PDF na caixa é a escolha da saída; o PDF na
> coleta errada se troca pelo "mover para…" da linha ou subindo o mesmo PDF de
> novo na caixa certa (a tela pergunta antes); anda toda caixa ainda na fábrica,
> impressa ou não; a coleta que já passou não recebe; a 103 abre também com
> `coleta.horario`, que corrige o horário na própria caixa. No ar desde
> 15/12/2026 (PR #393, o dono fez o deploy).
>
> **15/12/2026 — a conta do PDF e o PDF como prova** (protótipo aprovado pelo
> dono; REGRA, linha em `docs/DECISOES.md`): cada caixa diz "Mercado Livre: N
> vendas nesta coleta · M marcadas aqui" e cada PDF a conta do arquivo; o PDF
> subido de novo traz a venda sem coleta de qualquer dia (antes, só a de hoje),
> e a 103 mostra as de dias anteriores numa linha própria. No ar desde
> 15/12/2026 (PR #394, o dono fez o deploy), e provado com dado real no mesmo
> dia: o PDF da Coleta 2 subido de novo trouxe as vendas sem coleta de 14/12.
>
> **O que mudou na construção** (vale o que está aqui):
> - **a adiantada impressa hoje e não bipada não trava a próxima adiantada**:
>   pela letra do R-SEQ-03 (a), cada adiantada impressa travaria a seguinte, e o
>   lote de adiantadas do fim do dia sairia uma a uma. O (a) conta só a caixa
>   **devida até hoje**;
> - **a conferida sem coleta marcada conta pela última coleta do dia**; sem
>   coleta lançada hoje, ela não trava pelo (b);
> - **o "a coleta não passou" solta por caixa** (os ids que o `fim_dia` gravou),
>   no dia devido ou depois;
> - **a esquecida (D7) só conta a partir do deploy** (`config.seq_desde`,
>   gravado uma vez): sem isso, o passivo antigo de caixa conferida sem saída
>   travaria a 201 no primeiro dia;
> - **o bipe, no empate de data, pega a coleta antes da agência** (a ordem dos
>   blocos): até aqui era o menor id;
> - **o dia sem saída para escolher sobe "sem saída"** (o horário avisado como
>   errado e ninguém corrigiu, ou "sem coleta" sem agência): é o D1 da
>   HORARIOS-DE-COLETA, que continua valendo nesses dias;
> - **o tempo de preparação mora na 206**, e a 906 não ganhou nada;
> - **a coleta nova pelo upload é uma rota própria** (`POST
>   /api/saidas/coleta-nova`, `pdf.subir` ou `coleta.horario`), que só
>   acrescenta.
>
> - **③ REVISÃO (12/12/2026, revisor + verificador)** consertou, cada um com
>   teste antes: a atrasada conferida HOJE virava "esquecida" e travava a 201
>   inteira (a esquecida passou a ser a conferida num dia anterior); o
>   `seq_desde` passou ao dia seguinte ao deploy, e o `diagnosticar_trava.js`
>   lista as esquecidas; o "a coleta não passou" marcado cedo soltava a caixa da
>   coleta da tarde (vale só depois do fim da janela) e a marca antiga soltava
>   para sempre (vale a do último dia marcado); a "caixa não encontrada" passou a
>   aceitar a esquecida e a impressa hoje não bipada, e o quadro vermelho lista
>   as esquecidas; a coleta vazia (ou a que passou com venda presa) não fica
>   mais "da vez"; "vendas do dia seguinte" com venda de hoje no PDF é recusado;
>   a história da 206 escreve a troca do tempo de preparação; a faixa diz
>   "(passou)" no corte da véspera. **Não confirmado** (fica como está): a
>   agência solta pelo "a coleta não passou" — o R-SEQ-03 já a lista.
>
> - **Rodada 2 e teste de tela (12/12/2026)** consertaram, com teste antes: o
>   passivo de conferidas de antes do deploy travava a venda do dia seguinte
>   (agora só conta se devida ou conferida hoje); a "caixa não encontrada"
>   recusava a conferida parada no carrinho; a "não encontrada" achada e bipada
>   sumia de todas as travas; marcar outra caixa à tarde fazia valer a marca da
>   manhã (`fim_dia.ids_em`, a hora de cada caixa); o diagnóstico não mostrava
>   as esquecidas antes do deploy nem a trava de entrega; a coleta nova com a
>   janela já passada era aceita; na 206, salvar o tempo de preparação apagava o
>   digitado e o corte não acompanhava o início; na 201, a linha "Travado"
>   ficava velha até 30 s, e o selo e o texto do bloco não batiam com a tela.
>   **Não confirmados:** a marca antiga de "a coleta não passou" (é regra
>   escrita: o último dia marcado) e o bloco da coleta passada que não fecha
>   (é de propósito). **Em dúvida, para o dono:** "vendas do dia seguinte"
>   deixa entrar sem marca a venda atrasada — recusar travaria o PDF antigo
>   subido de novo num dia sem coleta lançada.
>
> - **Rodada 3 (a última, 12/12/2026)** consertou, com teste antes: a caixa
>   marcada "não encontrada" ficava no carrinho e saía na entrega como se tivesse
>   ido (agora sai do carrinho); marcar de novo não reabria a pendência
>   resolvida; o diagnóstico dizia "não amanhece travada" com a trava de entrega
>   ativa. **Fica aberto** (sem nova rodada, R5): a "não encontrada" achada e
>   bipada de novo continua fora das travas, porque o re-bipe da caixa já
>   conferida não muda a hora da conferência — ela fica na pendência da 204 até
>   alguém decidir ou até ir numa entrega.
>
> ~~RASCUNHO, esperando a aprovação do dono. Nada construído.~~
> Tipo: `REGRA` + `NOVIDADE` · risco 🔴 (trava nova na impressão da etiqueta de
> venda). Nasceu do pedido do dono em 10/12/2026, com duas coletas no mesmo dia
> (07:45–09:45, 111 vendas, e 12:15–14:15, 16 vendas).
>
> Respostas do dono (10/12/2026):
> - **D1** — passar da 1ª coleta para a 2ª é só **ordem**, sem trava;
> - **D2** — "terminado" é **entregue**, e não só conferido: *"o caminhão passa e
>   as pessoas não estão dando saída por completo na Conferência, apenas
>   conferindo e deixando lá. Daí já coloca mais PDF para o dia seguinte"*;
> - **D3** — escolher a coleta no upload é **obrigatório**, com uma marca para o
>   PDF de vendas do dia seguinte, que ainda não tem horário no ML;
> - **D4** — **ninguém** passa por cima da trava;
> - o **corte** de cada coleta se lança como o ML informa (hoje, "5 horas"), e o
>   upload seguinte oferece a mesma coleta ou uma nova.
> - **D5** — Operação lança a coleta nova pelo upload; **D6** — "a coleta não
>   passou" solta a trava; **D7** — sim, a caixa de dia anterior esquecida no
>   carrinho também trava;
> - **D8** — o corte é o **tempo de preparação** combinado com o ML: **5 horas
>   antes do início da janela** (coleta das 8h às 10h → corte 03:00). O corte é
>   calculado; o tempo de preparação é **cadastrado** na 206 e pode mudar de um
>   dia para o outro (*"amanhã podemos mudar para 4"*).

---

## 1. O problema

1. **A 201 ignora a coleta.** O upload da 103 já pergunta *"Para qual saída são
   estas vendas?"* e grava `lote.horario_id`, mas a 201 mostra uma lista só, e o
   bipe do SKU escolhe a venda pela data de despacho. Com duas coletas no dia, a
   bancada não sabe que a da 07:45 vem antes.
2. **O upload não recebe o corte.** O quadro do upload só traz a janela; o corte
   ("vendido até") se lança só na 206, e por isso fica vazio ou "a conferir".
3. **A coleta é opcional no upload.** Sem escolha, a venda fica "sem coleta
   marcada", e nenhuma ordem por coleta funciona.
4. **O dia não fecha.** A caixa é conferida, vai para o carrinho, o caminhão
   passa, e ninguém fecha a entrega do carrinho (spec CONFERENCIA-CARRINHOS,
   R-ENT-01). Em seguida sobe o PDF do dia seguinte e começa a impressão das
   adiantadas. A trava de hoje (R-TRV-01) só olha a caixa **impressa em dia
   anterior e não conferida**, então não pega nenhum dos dois casos.

## 2. As regras (rascunho)

### R-SEQ-00 — o corte é o início da janela menos o tempo de preparação (D8)

- O **tempo de preparação** é um cadastro, e não um número no código (o dono,
  12/11/2026: *"amanhã podemos mudar para 4"*). Ele mora na **206 Horários de
  coleta**, junto dos horários (é o assunto dela, R-ORG-02), num campo próprio:
  *"Tempo de preparação: [5] horas"*. Começa em **5**.
- Muda quem já corrige os horários na 206 (`coleta.horario`, Supervisor e
  Admin). Aceita horas inteiras ou meias (4, 4,5, 5), de 1 a 12; o que estiver
  fora é recusado dizendo por quê, e nada grava. A troca vai para a história dos
  horários (`saida_horario_evento`) com o antes, o depois e quem.
- O corte de cada coleta é **início da janela − preparação**: com 5 h, 08:00 →
  03:00, 07:45 → 02:45, 12:15 → 07:15. Ninguém digita o corte.
- **A troca vale na hora, para hoje e os dias seguintes.** O dia que já passou
  fica com o corte que tinha (é história, e o relatório não muda para trás).
- Corte que cai antes da meia-noite (coleta às 04:00 com 5 h) aparece como
  "23:00 do dia anterior".
- O corte lançado à mão na 206 antes da mudança fica como história; a 206 passa
  a mostrar o calculado.

### R-SEQ-01 — o upload sempre diz a saída (D3)

- No quadro *"Para qual saída são estas vendas?"* da 103, escolher é
  **obrigatório**. São três caminhos:
  - **uma coleta de hoje que já existe**: a lista mostra as coletas lançadas,
    com janela e corte. A coleta escolhida no upload anterior vem marcada;
  - **uma coleta nova**: janela (início e fim) **e corte**, como o ML mostra.
    Ela é gravada na 206 (origem `upload`), igual à "Coleta nova" de hoje, agora
    com o corte;
  - **"Vendas do dia seguinte (ainda sem horário no ML)"**: nenhuma coleta é
    marcada. As vendas entram como hoje e são adiantadas pela data de despacho
    da etiqueta.
- Sem nenhuma das três escolhas, o upload é **recusado (400) antes de ler o
  PDF**, e nada é gravado.
- Quem é nível Operação pode **escolher** uma coleta existente e marcar "dia
  seguinte". Lançar uma coleta nova ou mudar o corte continua sendo de
  `coleta.horario` (Supervisor). ⚠️ **Decisão em aberto (D5)**, ver §4.
- A caixa de **agência** e a de **outro dia** num PDF subido para uma coleta
  continuam sem a marca (R-HCO, a modalidade é a da etiqueta), e a resposta do
  upload as conta, como hoje.

### R-SEQ-02 — a 201 em blocos, por coleta (D1)

- O "Faltam imprimir" vira blocos, na ordem: **atrasadas** → **1ª coleta** (a de
  início mais cedo) → **2ª** → **3ª** → **coleta sem horário marcado** →
  **agência**. Cada bloco diz a janela, o corte e quantas faltam imprimir e
  conferir (a mesma conta da faixa, `coleta_horario.contar`, sem conta nova).
- **O bipe do SKU pega a venda da coleta mais cedo primeiro** e, dentro dela, a
  ordem de hoje (`ORDEM_URGENCIA`). Só depois vai à seguinte.
- **Não há trava entre as coletas.** A venda da 2ª coleta imprime mesmo com a 1ª
  aberta (ex.: falta estoque numa venda da 1ª). Ao imprimir fora da ordem, a
  tela avisa: *"Ainda faltam N da coleta 07:45"*.
- A venda do dia seguinte continua no painel "Pra despachar depois" e no bipe,
  com o aviso azul de adiantada.

### R-SEQ-03 — as vendas do dia seguinte só imprimem com o dia de hoje entregue (D2, D4)

- A 201 **recusa imprimir venda adiantada** (data de despacho depois de hoje)
  enquanto existir, de hoje:
  - caixa **impressa e não conferida** (sem bipe na 202), de qualquer coleta;
    **ou**
  - caixa **conferida de uma coleta cuja janela já terminou** e que continua no
    carrinho, sem a entrega fechada; **ou**
  - caixa de **agência** conferida, passado o horário de despacho, sem a viagem
    fechada.
- ⚠️ **A caixa conferida de uma coleta que ainda não passou NÃO trava** (opção a
  do efeito colateral, a aprovar): de manhã, entregue a 1ª coleta, as
  adiantadas imprimem com as caixas da 2ª esperando o caminhão no carrinho. Às
  14:15, se a 2ª não for entregue, a trava volta.
- A recusa (409 `trava_entrega`) diz quantas caixas faltam, de qual coleta, e o
  que fazer: *"Feche a entrega do Carrinho A na Conferência"*.
- **As vendas de hoje continuam imprimindo.** A trava só pega a adiantada.
- **Ninguém passa por cima** (D4): não há chave nova, nem para o Admin Geral.
- O que solta a caixa: a entrega fechada (`saida_id`/`saiu_em`), a venda
  cancelada separada, a "caixa não encontrada" (R-TRV-03) e, ⚠️ **se o dono
  aprovar (D6)**, o "🚚 A coleta não passou hoje" marcado na 202.
- ⚠️ **Consequência a conferir com o dono:** com a 2ª coleta às 12:15–14:15, as
  adiantadas só imprimem depois de o caminhão da 2ª levar e a entrega ser
  fechada. É o que o pedido diz ("terminar o processo"), mas tira a impressão
  das adiantadas da manhã.

### R-SEQ-04 — o que NÃO muda

- O saldo: a baixa continua no bipe da conferência (R-EST-03). Nada aqui mexe em
  estoque.
- A trava do dia anterior (R-TRV-01) continua igual. ⚠️ **Decisão em aberto
  (D7):** estender a ela também a caixa de dia anterior conferida e esquecida no
  carrinho.
- A reimpressão nunca trava (R-TRV-02).
- A urgência e a prioridade da próxima saída (R-PRI) não mudam.

## 3. O que se constrói (proposta)

| Onde | O quê |
|---|---|
| `coleta_horario.js` | ordem das coletas do dia para a 201; corte aceito vindo do upload |
| `exp_route.js` (upload) | saída obrigatória; a opção "dia seguinte"; o corte da coleta nova |
| `public/saida_upload.js` | o corte na coleta nova; a marca "Vendas do dia seguinte"; a última escolha vem marcada |
| `fila_dia.js` / `GET /api/pendentes` | o `horario_id`, a janela e a ordem da coleta em cada linha |
| `/api/proximo/:sku` | a coleta mais cedo primeiro |
| `trava_dominio.js` | a régua nova `ESPERANDO_ENTREGA` (impressa hoje e não saiu) e a recusa da adiantada |
| `etq_route.js` (`/api/embalar`) | recusa 409 `trava_entrega` só para a adiantada |
| `public/embalagem.html` (201) | os blocos por coleta, o aviso fora da ordem, o quadro da trava de entrega |
| testes | `teste_coleta_sequencia.js` (novo); `teste_horario_coleta.js`, `teste_trava_dia.js`, `teste_etiqueta.js`, `teste_upload.js` sem mudar o esperado do que não muda |

**Depois do deploy:** recarregar os tablets da Etiqueta de Venda e o computador
que sobe o PDF.

## 4. Decisões em aberto

- ~~D5 a D8~~ respondidos pelo dono (topo). Fica aberto: **a opção (a) do
  efeito colateral** (R-SEQ-03).
- **D5 — Quem lança a coleta nova e o corte no upload.** Hoje é só Supervisor e
  Admin (`coleta.horario`). Se quem sobe o PDF é Operação, ou a coleta já está
  lançada antes (pela 206, por quem corrige), ou ele passa a poder lançar pelo
  upload. Recomendação: **Operação pode lançar a coleta nova com o corte pelo
  upload** (é copiar o que o ML mostra), e só **mudar** uma coleta existente
  continua de Supervisor.
- **D6 — "A coleta não passou hoje" solta a trava?** Recomendação: **sim**. Se o
  caminhão não veio, a caixa não tem como sair, e travar as adiantadas por isso
  pararia a bancada sem culpa de ninguém. A marcação fica gravada, com quem
  marcou (R-FIM-01).
- **D7 — A caixa de dia anterior conferida e ainda no carrinho trava a 201
  inteira?** É o mesmo problema visto no dia seguinte. Recomendação: **sim, com o
  mesmo "a coleta não passou" soltando**.
- **D8 — O corte "5 horas".** O sistema hoje recusa corte **depois do início da
  janela** (corte é "vendido até", R-HCO-07). Se "5 horas" é 05:00 da manhã
  para a coleta das 07:45, cabe. Se é 17:00 do dia anterior, o corte é de outro
  dia, e o campo precisa saber disso. Qual é?

## 5. Onde mora

```
📍 LUGAR
Telas novas: nenhuma (muda a 201 e o quadro do upload da 103)
Abas novas: nenhuma
Módulo novo ou inaugurado: nenhum

🔐 ALÇADA
Telas novas: nenhuma
Ações novas: nenhuma (D4: ninguém passa por cima)
Setores novos: nenhum
Quem recebe: —
(se D5 for "Operação lança a coleta nova": muda o que `pdf.subir` alcança no
upload, sem chave nova)
```
