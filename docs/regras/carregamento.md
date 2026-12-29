# Regras — coleta, carregamento e saída da fábrica

> Cada cartão é **uma regra que vale hoje**, com o motivo, as exceções e o teste
> que impede alguém de desfazê-la. O porquê longo está em
> [`docs/historia/carregamento.md`](../historia/carregamento.md), procurando
> pelo número da armadilha ou pelo nome da fase.
>
> **⚠ sem teste** quer dizer que nada no código impede alguém de desfazer a
> regra sem perceber.
>
> Formato: [`README.md`](README.md). O caminho do PDF até a etiqueta de venda:
> [`expedicao.md`](expedicao.md). Estoque: [`estoque.md`](estoque.md).

---

## As duas portas de saída

```
                      ┌─ AGÊNCIA: bipe da ÁREA (confere) → bipe da VIAGEM (carro) → foto do balcão
Etiqueta de Venda ────┤
 (bipe 1: impresso_por)└─ COLETA: bipe do CANTO (confere)  → Saída do caminhão → foto do motorista

        bipe 2 (conferido_por) — e quem imprimiu NÃO confere
```

| | **Agência** | **Coleta** |
|---|---|---|
| Quem leva | a gente, no carro, até a agência | o caminhão do ML, na fábrica |
| Onde a caixa espera | na área, e depois no carro | no **canto** reservado |
| Prazo | hora de despacho do `config` | só o dia — o caminhão não tem hora |
| `lote.modalidade` | `'agencia'` (ou `NULL`) | `'coleta'` |

---

## A modalidade: o que a etiqueta disse

### R-MOD-01 · A modalidade se lê pela linha "Despachar", contra dois formatos exatos
- **Regra:** `parse.js → modalidadeDespacho()` compara a caixa "Despachar" com o formato da agência (`qua 9/set, antes das 15:45 h`) e o da coleta (`quinta 10/set`, sem hora). Qualquer outra coisa é `desconhecida`; etiqueta sem a linha é `null`. **Desde 04/11/2026 há um terceiro formato:** a etiqueta com a frase *"Etiqueta válida para envíos"* e **sem** a linha "Despachar:" é `coleta` (decisão do dono; a frase é a marca, não a falta da linha). Os dois **retêm o volume** no upload, com `bloqueio='modalidade: <texto cru>'`. A hora quebrada para a linha de baixo é emendada antes de conferir.
- **Por quê:** os dois PDFs são idênticos em tudo, e a coleta se reconhece **por ausência** (a hora que falta). Um "quase igual" que passasse como coleta mandaria para o canto, em silêncio, uma caixa que era do carro.
- **Exceções:** se o ML mudar a etiqueta de vez, o conserto é no `modalidadeDespacho()`, com o PDF novo na mão — foi o que aconteceu em 04/11/2026 (NF 9124). Se o caminhão não levar a caixa da etiqueta nova, o carro leva (R-VIA-03).
- **Teste que trava:** `teste_parse.js` (caso 15: os formatos exatos e quatro variações que caem em `desconhecida`) · `teste_etiqueta_envios.js` (o formato novo é coleta; sem a frase continua retida) · `teste_casos_reais.js` (`2026-11-04-nf-9124`).
- **Status:** no ar desde 10/09/2026.
- **História:** armadilha #21.

### R-MOD-02 · Formato desconhecido vai para Bloqueados, e uma pessoa decide
- **Regra:** o volume retido por modalidade aparece em Admin → Pendências, num card violeta, e alguém com acesso de admin escolhe **Agência** ou **Coleta** (`POST /api/modalidade/resolver`), por volume ou pelo lote inteiro. A decisão grava `modalidade`, o motivo em `bloqueio_resolvido` com quem e quando, e vai para a auditoria. Cadastrar SKU **não** solta volume retido por modalidade, e a decisão **não** passa por cima da trava de SKU (§6).
- **Por quê:** regra do dono (09/09/2026): *qualquer modificação na etiqueta vai para Bloqueados*. O sistema não adivinha por onde a caixa sai, e cadastro de SKU não responde isso.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_divergencia.js` (os dois últimos casos).
- **Status:** no ar desde 10/09/2026.
- **História:** armadilha #21.

### R-MOD-03 · `carga.js` é o dono único de "isto é coleta?", e sem dado é agência
- **Regra:** `COLETA`, `AGENCIA`, `ehColeta` e `AGUARDA_CAMINHAO` moram no `carga.js`. O upload, a lista "Faltam imprimir", o bipe do SKU, os impressos, o relógio de despacho e as listas do carregamento leem dali. `modalidade = NULL` é **agência**.
- **Por quê:** duas réguas mandariam a mesma caixa para o carro numa tela e para o canto na outra. `NULL` só existe em volume anterior à coluna, e o que sempre existiu é a agência.
- **Exceções:** volume antigo ainda na fábrica se acerta com `node backfill_modalidade.js` (simula) e `--aplicar`; ele só mexe em quem está `NULL`.
- **Teste que trava:** `teste_carga.js`.
- **Status:** no ar desde 10/09/2026.

### R-MOD-04 · Por onde a caixa SAIU (`saiu_por`) não reescreve o que a etiqueta disse (`modalidade`)
- **Regra:** `lote.modalidade` é da etiqueta (ou da decisão da R-MOD-02); `lote.saiu_por` é a porta pela qual a caixa saiu de verdade. Uma nunca escreve na outra — nem quando o caminhão leva caixa da agência, nem quando a caixa de coleta vai pelo carro.
- **Por quê:** as duas coisas são verdade ao mesmo tempo. O motorista levar caixa da agência é bom (decisão 6 da spec), e não muda o que a etiqueta disse.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_coleta.js` (a troca de porta pelo caminhão) · `teste_saida_agencia.js` (a coleta pelo carro).
- **Status:** no ar desde 26/09/2026.

---

## A coleta na Etiqueta de Venda e no Carregamento

### R-COL-01 · "Faltam imprimir" são duas listas, e o filtro decide o que o bipe pega
- **Regra:** `GET /api/pendentes` devolve **uma linha por SKU e por modalidade**, e a tela mostra Agência e Coleta lado a lado. O filtro **Todas / Agência / Coleta** fica salvo por aparelho (`localStorage.etq_modo`). Em "Todas" o bipe pega a venda mais urgente do SKU; num filtro ele **só** pega vendas daquela lista (`/api/proximo/:sku?modo=`), e quando o SKU só tem venda na outra lista a resposta traz `na_outra_lista` e a tela diz isso. O bipe da coleta mostra a tarja violeta **antes** de imprimir. **Desde 12/12/2026 a coleta aparece em blocos, um por coleta, e o bipe segue a ordem da coleta mais cedo** (`fila_dia.ORDEM_BIPE`, R-SEQ-02); o filtro e o `na_outra_lista` continuam.
- **Por quê:** é quem cola a etiqueta que decide onde a caixa para. "SKU não está no lote" para uma venda que está na outra lista seria mentira.
- **Exceções:** nenhuma. A etiqueta sai igual e o estoque baixa igual (−1).
- **Teste que trava:** `teste_etiqueta.js`.
- **Status:** no ar desde 10/09/2026.

### R-COL-02 · O relógio de despacho é da agência; a coleta tem o dela (desde 05/11/2026)
- **Regra:** `/api/expedicao/status` conta em `pendentes` só a agência, e devolve a coleta em `pendentes_coleta`. ~~A coleta não tem hora~~ — **desde 05/11/2026 a coleta tem relógio próprio**, pelo horário lançado do dia (`/api/saidas/status`, cartões R-HCO abaixo), e o despacho da agência usa o horário **lançado** do dia quando existe, e o `despacho_<dia>` do `config` quando não.
- **Por quê:** contar a coleta no relógio da agência deixaria a tela vermelha por caixa que não vai no carro; e 99% das vendas são de coleta, que não tinha pressa nenhuma na tela.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_horario_coleta.js` (seção 6, a agência).
- **Status:** no ar desde 10/09/2026 · o relógio da coleta no ar desde 05/11/2026 (PRs #292 e #293, CLAUDE.md §8); ainda não provado com dado real.

## Os horários de saída (spec HORARIOS-DE-COLETA, 05/11/2026)

`coleta_horario.js` é o **dono único**: tabelas `saida_horario` (as coletas e a
agência de cada data), `saida_dia` ("hoje não tem coleta") e
`saida_horario_evento` (a história). `lote.horario_id` aponta a saída que o PDF
disse. Tela **206 Horários de coleta** (`/coleta-horarios`) e o quadro
"Para qual saída são estas vendas?" no upload — desde 05/11/2026 só na 103 Lançar produção; desde 15/12/2026 uma caixa por coleta na 103 (R-SEQ-01) —, com
`coleta.horario` (nível Supervisor), e desde 11/11/2026 também com `horarios.editar` e para todo nível Admin, pelo horário padrão (D12 da ARRUMAR-O-LUGAR). **`node teste_horario_coleta.js`** trava os cartões abaixo.

### R-HCO-01 · O horário é da DATA, e não do dia da semana
- **Regra:** cada data tem as suas coletas e a sua agência; o `corte_<dia>`/`despacho_<dia>` do `config` só vale para a agência sem horário lançado. Esse padrão por dia da semana se edita na própria 206, no bloco "Horário padrão da semana" (`horarios.editar`, desde 11/11/2026; o corte dele é o que a Revisão mostra).
- **Por quê:** o ML muda o horário durante a semana (na quinta 05/11 a coleta das 9h sumiu e as outras andaram).
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-02 · De 0 a 3 coletas por dia; janela e corte
- **Regra:** cada coleta tem janela `HH:MM` às `HH:MM` (início antes do fim) e corte ("vendido até") ~~opcional, no máximo no início~~ — desde 12/12/2026 calculado (R-SEQ-00). A Coleta 1 é a mais cedo. Sábado entra.
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-03 · Lançar de novo substitui, e a história fica
- **Regra:** cada lançamento que muda o dia grava o antes, o depois, quem e por onde (`tela` ou `upload`). A coleta corrigida **mantém o id**, e as caixas continuam ligadas a ela; lançar igual não grava evento.
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-04 · Vazio não é "sem coleta"
- **Regra:** dia sem lançamento diz "não lançado", em cinza e sem alarme; "hoje não tem coleta" é marcação feita por alguém, e não convive com coleta lançada (400).
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-05 · Nada trava
- **Regra:** ~~o PDF sobe sem saída escolhida (D1), e a tela avisa em âmbar que as vendas ficam "sem coleta marcada".~~ **Desde 12/12/2026 a saída é obrigatória** (R-SEQ-01): sem saída, só no dia em que não há saída para escolher. Só se recusa a saída que não existe ou não é de hoje — antes de ler o PDF, nada gravado.
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-06 · O relógio conta até o INÍCIO da janela
- **Regra:** a faixa da próxima coleta conta até o início (o caminhão pode chegar no começo); âmbar abaixo de 2 h e vermelho abaixo de 1 h quando ainda falta caixa; dentro da janela, vermelho. Depois do fim, passa para a próxima; depois da última, "Coletas de hoje encerradas".
- **Onde aparece:** 201, 202, 103 (onde se sobe o PDF) e 206 para todo mundo, e qualquer tela para nível Supervisor ou acima (D5).
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-07 · ~~Janela mudada sem corte novo deixa o corte "a conferir"~~ — substituído pelo R-SEQ-00 (12/12/2026)
- ~~**Regra:** o campo `corte` ausente preserva o gravado (ausente não é vazio); vazio de propósito apaga. Se a janela mudou e o corte não veio — o caso do upload, onde o Envios de hoje não mostra o corte —, ele fica "a conferir" em âmbar até alguém lançar.~~
- **Desde 12/12/2026** o corte não se digita: é o início da janela menos o tempo de preparação (R-SEQ-00), e nunca fica "a conferir".
- **Status:** substituído (no ar desde 12/12/2026).

### R-HCO-08 · Dia passado é só registro
- **Regra:** lançar num dia que já passou é recusado (400); a tela mostra o dia sem campos.
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-09 · O PDF diz a saída, e só marca o que é dela
- **Regra:** a venda nova do PDF ganha a saída escolhida **só** se a etiqueta é de hoje (ou sem data) **e** da mesma modalidade (coleta↔coleta, agência↔agência). A de outro dia e a de outra modalidade ficam sem marca, e a resposta diz quantas. A modalidade continua sendo a da etiqueta (R-MOD-01 não muda); a venda repetida não ganha marca nova. Sem `coleta.horario`, a escolha é ignorada e a resposta diz.
- **Por quê:** a etiqueta de outro dia vai em outro caminhão; reescrever a modalidade pelo que a pessoa disse apagaria o que o documento diz.
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-12 · A semana nasce copiada da anterior, como rascunho (05/11/2026)
- **Regra:** no primeiro pedido de segunda a sábado (`garantirSemana`, sem cron), cada dia de hoje em diante **sem nada lançado** recebe, marcadas `rascunho`, as coletas e a agência do mesmo dia da semana anterior. O dia que já tem lançamento não é tocado. O "sem coleta" (o feriado) é da data e **não se copia**: o dia nasce vazio. Roda uma vez por semana (`saida_semana.copiada_em`). Quem tem `coleta.horario` vê a tarefa da semana em qualquer tela até clicar **"Confirmar semana"** na 206 (âmbar depois das 12:00 de segunda).
- **Por quê:** o dono — *"na segunda a gente monta a lista da semana"*; a cópia adianta a digitação, e o horário continua gravado na data.
- **Teste que trava:** `teste_horario_coleta.js` (seção 9).
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-13 · O rascunho não vale
- **Regra:** a faixa, a agência e a saída do upload ignoram o dia de rascunho: para eles ele é "não lançado". Salvar o dia, o "Está certo" do upload ou o "Confirmar semana" tiram o rascunho.
- **Por quê:** horário copiado e errado contando tempo para a bancada é pior que nenhum.
- **Teste que trava:** `teste_horario_coleta.js` (seção 9).

### R-HCO-14 · O primeiro upload do dia confere o horário
- **Regra:** no primeiro upload do dia com horário lançado, o quadro da 103 mostra as saídas de hoje e só deixa subir depois de **"✓ Está certo"** ou **"✗ Mudou"** (`POST /api/saidas/conferir`, `pdf.subir` ou `coleta.horario`). O "Está certo" grava quem e quando e tira o rascunho do dia; os outros uploads do dia não perguntam (D2). Lançar o dia de hoje (206 ou quadro) também conta como a conferência. A saída do upload só vale com o dia conferido.
- **Por quê:** o ML muda o horário no meio da semana; quem sobe o PDF está com a tela do ML aberta.
- **Teste que trava:** `teste_horario_coleta.js` (seção 9).

### R-HCO-15 · O "Mudou" de quem não corrige nunca trava o upload
- **Regra:** quem tem `coleta.horario` que clica "Mudou" corrige ali. Quem é Operação avisa: o dia fica com `mudou_*` (quem e quando), o PDF **sobe sem saída** (D1) — as vendas ficam "sem coleta marcada" —, e quem corrige vê a tarefa *"Horário de hoje mudou no ML — avisado por …"* até lançar o dia.
- **Por quê:** decisão do dono (D1 "sobe e avisa"): travar faria a expedição parar esperando o Supervisor (#6).
- **Teste que trava:** `teste_horario_coleta.js` (seção 9).

### R-HCO-16 · "Sem coleta" tem motivo
- **Regra:** o "não tem coleta" do dia leva o motivo **Feriado** (com o nome) ou **Outro** (com o texto); o motivo sem o "sem coleta", o motivo desconhecido e o feriado sem nome são recusados (400). Sem calendário anual (D3).
- **Teste que trava:** `teste_horario_coleta.js` (seção 9).

### R-HCO-11 · Operação vê e escolhe; Supervisor e Admin corrigem (05/11/2026)
- **Regra:** ver os horários do dia e escolher a saída no upload são de quem sobe o PDF (`pdf.subir`, nível Operação), com os horários travados no quadro. Lançar ou corrigir horário, a tela 206, a semana e a história são de `coleta.horario`, de nível Supervisor.
- **Por quê:** decisão do dono — quem sobe o PDF confere, mas quem responde pelo horário é Supervisor ou Admin.
- **Teste que trava:** `teste_horario_coleta.js` (seção 8).
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-HCO-10 · A coleta tirada solta as caixas
- **Regra:** tirar uma coleta que tem caixas marcadas passa (não trava); ela fica com `removido_em`, e as caixas dela contam como "sem coleta marcada".
- **Status:** no ar desde 05/11/2026 (PRs #292 e #293); falta a prova com dado real.

### R-COL-03 · A caixa de coleta não entra na conta do carro; na tela, lista única com a marcação
- **Regra:** a caixa de coleta nunca entra na conta do carro (`faltam` e `carregados` da rota são só agência). **Desde 03/11/2026 a tela mostra agência e coleta numa lista única** (`listaUnica`, CONFERENCIA-EXPEDICAO fase 1), cada caixa com a marcação 🟣 Coleta / 🚗 Agência, em duas partes: **Esperando conferência** (agência não conferida + coleta fora do canto, a de dia anterior em cima) e **Conferidas, esperando sair** (agência conferida na área + coleta no canto). A tela só junta as listas que a rota já manda: quem diz o que é coleta continua sendo o `carga.js`. O bipe pro canto é o mesmo `POST /api/carregar`, que responde `coleta:true` e "Está indo N peças". Os cards da viagem (agência) e da saída do caminhão (coleta) ficam embaixo, lado a lado; abaixo de 900 px empilham.
- **Por quê:** são dois lugares físicos. `carregado_em` na coleta é a hora em que a caixa foi pro canto; a hora em que o caminhão levou é `retirado_em`.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_carga.js` (a lista única com as duas modalidades misturadas, executada).
- **Status:** no ar desde 10/09/2026 · lista única no ar desde 04/11/2026 (PRs #261 e #263, CLAUDE.md §8-B).

### R-COL-04 · O caminhão leva antes da data, e o canto cheio de caixa futura é normal
- **Regra:** `AGUARDA_CAMINHAO` **não filtra pela data de despacho**: a caixa de coleta impressa e bipada pro canto vai no próximo caminhão, mesmo com despacho semanas à frente. Por isso ela sai da faixa azul do Carregamento (que só conta o `embalado` futuro na prateleira) e o painel "Pra despachar depois" (que só lista o `pendente`) some quando as etiquetas futuras já foram impressas.
- **Por quê:** dono, 25/09/2026: a equipe imprime e bipa a coleta adiantada, e o motorista leva todas. Filtrar por vencimento faria toda saída divergir.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_coleta.js` (a caixa futura no canto entra na conta do caminhão).
- **Status:** no ar.

---

## Quem fez: a dupla conferência

### R-QUEM-01 · `impresso_por` é a PRIMEIRA impressão, e a reimpressão não o toca
- **Regra:** o `POST /api/embalar` grava quem imprimiu (o bipe 1): o nome em `impresso_por` e, desde 05/11/2026, o id em `impresso_por_id`, pelo `quem.js`. O `POST /api/reimprimir` não mexe em nenhum dos dois: **cada reimpressão** vira uma linha em `lote_reimpressao` (quem e quando), e o contador `reimpressoes` anda junto. **Sem ninguém logado, imprimir, reimprimir e bipar a persiana da caixa de várias são recusados (401)** e nada é gravado — até 05/11/2026 a impressão passava com o nome vazio. O bipe de cada persiana grava `lote_item.conferido_por_id` ao lado do nome, e a recusa "sem estoque" grava `recusa_estoque.usuario_id`.
- **Por quê:** papel repetido não é outra contagem (armadilha #1-B pela porta do nome). Se a reimpressão sobrescrevesse, a caixa diria que foi impressa por quem só destravou a impressora. E uma coluna "último que reimprimiu" apagaria quem reimprimiu antes: por isso a tabela.
- **Exceções:** a trava "quem imprimiu não confere" (R-SEG-01) ainda compara pelo **nome**; passa a comparar pelo id na fase 4 da `QUEM-FEZ-E-REVISAO`.
- **Teste que trava:** `teste_saida.js` (reimpressão, 401, `lote_reimpressao` em `TABELAS`) · `teste_etiqueta.js` (seção "quem fez").
- **Status:** no ar desde 26/09/2026; o id, a tabela e o 401 em código em 05/11/2026 (fase 3 da `QUEM-FEZ-E-REVISAO`).

### R-QUEM-02 · O bipe do Carregamento grava quem conferiu
- **Regra:** o bipe da área (agência) e o do canto (coleta) gravam `conferido_por` e `conferido_em` — o bipe 2 — e, desde 05/11/2026, `conferido_por_id`. **Sem login o bipe é recusado (401) e nada grava**, e isso vale para toda escrita da Conferência, da saída do caminhão e da viagem: o id de quem abriu, fechou e liberou a saída (`saida.aberta_por_id`, `fechado_por_id`, `liberado_por_id`) e de quem pôs no carro (`lote.no_carro_por_id`) entra ao lado do nome.
- **Por quê:** é a segunda contagem da dupla conferência. O id porque o nome muda no cadastro e se repete entre pessoas (spec `QUEM-FEZ-E-REVISAO` §2).
- **Exceções:** a caixa que foi no caminhão sem ninguém bipar fica sem conferência (R-SAI-05).
- **Teste que trava:** `teste_saida.js` · `teste_quem_carregamento.js` (o 401 em cada rota, os ids).
- **Status:** no ar desde 26/09/2026; o id e o 401 em código em 05/11/2026 (fase 4 da `QUEM-FEZ-E-REVISAO`).

### R-PIL-01 · A conferência da pilha fecha caixa a caixa: impressas = conferidas + faltam
- **Regra:** o card "Conferência da pilha" conta as etiquetas **impressas hoje** (`embalado_em`), as conferidas e as que faltam, e o que falta tem nome. Conferida é a que tem `conferido_em` **ou** está `carregado`. `carga.js → pilhaDaArea(db)` é o dono único; o `GET /api/carregamento` a devolve em `pilha`.
- **Por quê:** a conta só serve se fechar; o `carregado` cobre o que foi bipado antes de os nomes existirem.
- **Exceções:** R-PIL-02 e R-PIL-03.
- **Teste que trava:** `teste_area.js`.
- **Status:** no ar desde 26/09/2026.

### R-PIL-02 · A caixa impressa ontem e não conferida não some, e não entra na conta de hoje
- **Regra:** ela sai numa linha âmbar própria, em cima do card.
- **Por quê:** volume com etiqueta está na fábrica, e não existe hora em que ele deixe de estar (armadilha #9 pela porta da conferência). Somado à conta de hoje, o número nunca fecharia.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_area.js`.
- **Status:** no ar desde 26/09/2026.

### R-PIL-03 · A adiantada entra na pilha, marcada; pendente e bloqueado não entram
- **Regra:** a caixa impressa com despacho futuro é contada, com a tarja `adiantada · despacha dd/mm`. `pendente` e `bloqueado` não têm etiqueta, e o bipe continua recusando o `pendente` (R-CAR-02).
- **Por quê:** ela foi impressa e tem que ser contada (decisão 4 da spec); a tarja diz que não é carga de hoje.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_area.js`.
- **Status:** no ar desde 26/09/2026.

### R-PIL-04 · Na pilha, "sem registro", "mesma pessoa" e "sem conferência" são três coisas
- **Regra:** faltando qualquer um dos dois nomes, a caixa é **"sem registro"**, nunca "mesma pessoa" — vazio igual a vazio é não saber quem fez. A caixa `carregado` **numa saída** e sem `conferido_em` foi no caminhão sem ninguém conferir, e sai numa linha própria. "Sem segunda pessoa" ficou só como história da caixa conferida pelo mesmo login antes de 01/10/2026.
- **Por quê:** só a linha "sem conferência" interessa olhar; misturar com "sem registro" a esconderia.
- **Exceções:** a caixa `carregado` **sem** saída e sem conferência (anterior aos nomes) continua "sem registro".
- **Teste que trava:** `teste_area.js` · `teste_saida_coleta.js`.
- **Status:** no ar desde 02/10/2026.

### R-PIL-05 · As listas da pilha nascem recolhidas
- **Regra:** o número fica sempre à vista; a lista das impressas em dia anterior abre com um toque e continua aberta nos refreshes de 4 s (o `<details>` não é redesenhado). **Desde 03/11/2026 a lista "Ver as que faltam" saiu** (decisão do dono): as mesmas caixas estão na lista única, em "Esperando conferência", e a pilha diz isso numa linha.
- **Por quê:** aberta, a pilha repete as listas do carro e da coleta logo abaixo — o que o dono leu como "duas vendas" na caixa de várias.
- **Exceções:** nenhuma.
- **Teste que trava:** ⚠ **sem teste**.
- **Status:** no ar desde 26/09/2026.

### R-SEG-01 · Quem imprimiu não confere
- **Regra:** o bipe da **área** (agência) e o do **canto** (coleta) recusam quando o login é o mesmo do `impresso_por`: *"OUTRA PESSOA TEM QUE CONFERIR"*, com o nome de quem imprimiu e o botão **Trocar de pessoa** (`/login?r=/carregamento`). A recusa vai para a auditoria. A régua é `quem.js → mesmaPessoa` (desde 05/11/2026): **com o id dos dois lados vale o id** — quem mudou de nome no cadastro continua barrado, e duas pessoas de nome igual não se barram; sem o id de um dos lados (a caixa impressa antes de 05/11/2026), vale o nome, ignorando espaço e maiúscula; e **vazio nunca é igual a vazio** — caixa sem `impresso_por` passa. Bipe sem login não chega aqui: é 401.
- **Por quê:** a bancada imprime e não repara que a venda leva mais de uma persiana; com a mesma pessoa conferindo, a mesma atenção conferia. O Carregamento é a última vez que alguém está com a caixa na mão.
- **Exceções:** o bipe da viagem (pôr no carro) e as sobras do caminhão não travam: ali a caixa já foi conferida por outra pessoa.
- **Teste que trava:** `teste_segunda_pessoa.js` (área, canto, nome, auditoria e vazio) · `teste_quem_carregamento.js` (pelo id, e a caixa antiga pelo nome). ⚠ A exceção da viagem e das sobras **não tem teste**.
- **Status:** no ar desde 01/10/2026 (PR #164) · conferida na fábrica em 05/10/2026 a metade em que outra pessoa confere · a recusa de verdade ainda não foi relatada.
- **História:** fase 1 da spec `CARREGAMENTO-SEGUNDA-PESSOA`.

### R-SEG-02 · Não há liberação para quem imprimiu conferir, nem para o Admin Geral
- **Regra:** não existe rota nem botão que libere. Num dia em que só uma pessoa trabalha na expedição, as caixas que ela imprimiu esperam outra pessoa.
- **Por quê:** decisão do dono (01/10/2026): porta de liberar vira rotina, e aí a regra deixa de existir.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_segunda_pessoa.js` (a rota de liberação não existe).
- **Status:** no ar desde 01/10/2026.

### R-SEG-03 · O nome de quem imprimiu aparece, em linha própria
- **Regra:** o nome do login de quem imprimiu sai na recusa, no bipe aceito (*"Etiqueta feita por Ana Paula"*) e em cada linha da pilha. O "Etiqueta feita por" tem linha própria (não `inline-block`).
- **Por quê:** pedido do dono. Grudado no número de antes, ele se lia *"prontas pro carro 1Etiqueta feita por…"*.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_segunda_pessoa.js` (o último caso lê o CSS da `.quem`).
- **Status:** no ar e conferida pelo dono em 05/10/2026 (PR #190).

---

## A caixa de várias persianas no Carregamento

### R-PEC-01 · A caixa de várias se confere peça a peça
- **Regra:** o bipe da etiqueta de venda abre a tela âmbar *"ESTA CAIXA LEVA N PERSIANAS · 0 de N"*; cada etiqueta de SKU colada por fora é bipada (`POST /api/carregar/peca`, `{lote_id, sku}`) e conta em `lote_item.conferidos_carga`. Bateu tudo, ela é conferida (agência) ou vai pro canto (coleta). SKU que não está na caixa, ou um a mais, **para** e vai para a auditoria. Conta-se **persiana**, nunca linha: a de 1 SKU × 2 é caixa de várias. A régua é o `VARIAS()` do `carga.js`.
- **Por quê:** a bancada imprime sem reparar que a venda leva mais de uma; a última chance de achar a peça que faltou é com a caixa na mão.
- **Exceções:** a caixa de uma persiana não mudou. A caixa de várias **substitui** o segundo bipe cego do `conf_carregamento` (R-CAR-03), que compara com um SKU só.
- **Teste que trava:** `teste_pecas_carga.js` (37) · `teste_carga.js` (o cenário do adiantado confere peça a peça).
- **Status:** no ar desde 02/10/2026 (PR #183) · conferida na fábrica em 05/10/2026 · a divergência ainda não apareceu num caso real.
- **História:** fase 2 da spec `CARREGAMENTO-SEGUNDA-PESSOA`.

### R-PEC-02 · A lista do que vai na caixa APARECE
- **Regra:** a resposta do bipe (`conferir_pecas`, o bipe de peça, o "Recomeçar" e a divergência) traz `pecas`: cada SKU, o que ele é, a quantidade e quantas já foram bipadas, e a tela âmbar marca ✓ linha a linha. As listas do Carregamento (faltam no carro, coleta, canto, pilha, saída do caminhão e viagem) trazem `itens`, e a linha da caixa de várias mostra os SKUs no lugar do `lote.codigo` solto. A régua é a mesma da Etiqueta de Venda (`pecas_caixa.js`; na tela, `skuDaLinha` / `pecasLinhas`).
- **Por quê:** decisão do dono (05/10/2026): quem confere precisa saber o que procurar nas etiquetas coladas por fora. Sozinho, o `lote.codigo` é o PRIMEIRO item e fazia dois SKUs parecerem um. A trava continua no bipe de cada peça.
- **Exceções:** nenhuma. De 02 a 05/10/2026 a conferência foi cega.
- **Teste que trava:** `teste_pecas_carga.js` · `teste_carga.js` (os 9 últimos casos).
- **Status:** no ar desde 05/10/2026 (PR #189) · conferida pelo dono no mesmo dia.

### R-PEC-03 · O bipe de peça tem as mesmas barreiras do bipe da caixa
- **Regra:** cancelada, retida, já saída, sem etiqueta, já conferida e **quem imprimiu** não andam nem peça a peça (`barrar()` no `carreg_route.js`).
- **Por quê:** sem isso o bipe de peça seria a porta dos fundos de todas as outras regras.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_pecas_carga.js`.
- **Status:** no ar desde 02/10/2026.

### R-PEC-04 · O leitor repetido não vira persiana a mais, e a divergência não apaga o que foi bipado
- **Regra:** a tela tem o guard de 700 ms (o leitor repete o código numa leitura só). A divergência **não** zera a contagem; quem zera é **"Recomeçar esta caixa"** (`POST /api/carregar/recomecar`). **"Deixar esta caixa"** larga a caixa sem apagar: voltar a ela continua de onde parou.
- **Por quê:** a mesma razão da Etiqueta de Venda (R-VOL-05): com o bipe por peça, a repetição do leitor conta uma persiana que não existe.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_pecas_carga.js` (inclusive o guard de 700 ms na tela).
- **Status:** no ar desde 02/10/2026.

### R-PEC-05 · As etiquetas coladas por fora são as do saco de cada persiana
- **Regra:** a frase da caixa (`fita(n)`) diz, na impressão: *"Tire a etiqueta de SKU do saco de cada persiana e cole por fora da caixa."* É a mesma função nos quatro lugares.
- **Por quê:** cópia da etiqueta não prova que a persiana entrou na caixa (P6 da spec).
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_pecas_carga.js`.
- **Status:** no ar desde 02/10/2026 · ainda não foi relatado se na fábrica são as do saco.

---

## A sobra (venda cancelada, motorista recusou, outro)

> ⚠️ **DESDE 03/11/2026 SÃO DUAS PESSOAS** (CONFERENCIA-EXPEDICAO fase 4). O
> botão virou **"✕ Venda cancelada — separar a caixa"**, no card **Fim do dia**,
> e o mesmo bipe da etiqueta e do SKU agora só **separa**; o saldo volta na
> **confirmação** (R-REC-06). Onde os cartões abaixo dizem "Sobrou", leia "Venda
> cancelada"; onde dizem que a caixa já nasce decidida, leia R-REC-06.

> Desde 22/10/2026 (CONFERENCIA-E-BAIXA, fase 2-B). Até ali era o "🚫 Motorista
> recusou" (02/10/2026, spec `RECUSA-DO-MOTORISTA`), que só marcava, e o saldo
> voltava pela Mesa. O motorista virou um dos motivos da sobra, e a Mesa nunca
> mexe em saldo (R-COR-06).

### R-REC-01 · A caixa que sobrou volta pelo "Sobrou", com o bipe do SKU de cada persiana
- **Regra:** na Conferência, **↩ Sobrou** → bipa a etiqueta de venda (a tela mostra cliente, NF e persianas) → bipa o **SKU de cada persiana** → motivo (**Venda cancelada · Motorista recusou · Outro**, escrito) → **Confirmar a sobra** (`POST /api/carregamento/sobra`, `carregamento.executar`, sem chave nova — D3). A caixa vira `cancelado` com `cancelada_origem='sobra'`, o motivo e quem marcou, sai do canto, do carro e da saída, e **já nasce decidida** (`cancelada_resolvida_em`, `cancelada_voltou=1`). Se a caixa **já tinha baixado** (`baixado_em`), o saldo volta **+1 por peça** com o movimento `sobra` (`baixa_dominio.devolver`, dono único, referência `lote:<id>`); se não tinha, nenhum movimento — a reserva solta sozinha. SKU que não é da caixa, ou uma persiana a mais, é recusado; sem **todas** as persianas bipadas, sem motivo, ou com "Outro" em branco, não confirma.
- **Por quê:** o bipe do SKU é o que prova que a persiana está na mão — sem ele, "voltou para o estoque" seria uma afirmação. A sobra é da caixa inteira: com uma peça só, o saldo subiria pela metade. "Já baixou", e não "foi conferida": a caixa impressa antes de 22/10 baixou na impressão.
- **Exceções:** a venda que já estava cancelada (pelo relatório, ou pela recusa de antes da 2-B) também vai pela sobra e **mantém a origem** dela. O bipe normal da Conferência recusa a caixa cancelada e manda tocar em "Sobrou".
- ⚠️ **Mudou em 03/11/2026:** "Confirmar a sobra" virou **"Separar como venda cancelada"**, e ela NÃO decide nem devolve o saldo — a caixa fica `cancelado`, fora das listas, esperando a confirmação (R-REC-06).
- **Teste que trava:** `teste_sobra.js` (102) — seis defeitos reintroduzidos, um a um, e todos reprovam · `teste_conferencia_expedicao.js`.
- **Status:** no ar desde 22/10/2026 (PR #222) · ✅ a primeira sobra real funcionou no mesmo dia, com o saldo subindo (relato do dono).
- **História:** spec `CONFERENCIA-E-BAIXA` §4.

### R-REC-02 · Só a caixa com etiqueta e ainda na fábrica, e uma vez só
- **Regra:** área, canto, carro de viagem aberta, ou a cancelada ainda sem decisão. Cada recusa diz o porquê: sem etiqueta (nada saiu do estoque), já saiu (é devolução, §9), já decidida. A devolução tem guarda própria: com a linha `sobra` da caixa no livro, ela não devolve de novo.
- **Por quê:** fora disso não há o que voltar à prateleira, e a mesma peça não volta duas vezes.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_sobra.js`.
- **Status:** no ar desde 22/10/2026 (PR #222).

### R-REC-03 · A caixa de várias volta inteira; com um item cancelado não é sobra; o sob medida não mexe em saldo
- **Regra:** a caixa de várias que sobrou inteira volta por peça. A que tem `cancelada_varias=1` (o ML cancelou só um item) é recusada: refaz-se na Etiqueta de Venda. O sob medida é registrado sem SKU a bipar e sem movimento, e o aviso não manda pôr na prateleira.
- **Por quê:** no item cancelado o cliente ainda quer as outras persianas. O sob medida não tem estoque (§7).
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_sobra.js`.
- **Status:** no ar desde 22/10/2026 (PR #222).

### R-REC-04 · Quem conferiu a caixa não marca a sobra dela (D8)
- **Regra:** a recusa diz quem conferiu e oferece **Trocar de pessoa**. Sem liberação, nem para o Admin Geral. Caixa sem `conferido_por` passa. A régua é a do `quem.js → mesmaPessoa`, pelo id quando a caixa tem o `conferido_por_id` (desde 05/11/2026).
- **Por quê:** a sobra contradiz a contagem dele, e a mesma atenção conferiria a própria conta. Confirmado pelo dono em 22/10/2026.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_sobra.js` · `teste_quem_carregamento.js` (pelo id).
- **Status:** no ar desde 22/10/2026 (PR #222).

### R-REC-05 · A lista das canceladas zera
- **Regra:** desde 03/11/2026 o card se chama **Canceladas** e tem duas partes (`GET /api/carregamento/sobras` → `caixas` e `aguardando`): **a separar** (a venda que o ML cancelou e cuja caixa ainda está na fábrica) e **aguardando confirmação** (já separada). Separada, confirmada, recusada ou registrada na Mesa, a caixa sai da parte dela. ~~A caixa que o caminhão deixou numa saída já fechada~~ **saiu do card**: é atraso, não decisão — está na lista única, e o "a coleta não passou" lhe dá nome (R-FIM-01).
- **Por quê:** número que não zera vira paisagem.
- **Exceções:** a caixa de várias com um item cancelado não entra (o lugar dela é a Etiqueta de Venda, e o card da Mesa a mostra).
- **Teste que trava:** `teste_sobra.js`.
- **Status:** no ar desde 22/10/2026 (PR #222) · duas partes no ar desde 04/11/2026 (PRs #261 e #263, CLAUDE.md §8-B); ainda não provado com dado real.

### R-REC-06 · A venda cancelada só volta ao estoque na confirmação, de outra pessoa
- **Regra:** a caixa separada vira um pedido em `cancelamento_caixa` (`cancel_conf.js`, dono único: quem marcou, o volume como estava, as peças). Quem tem **`cancelamento.confirmar`** (sensível, nível `supervisor`; backfill de uma vez para os setores Supervisor e Admin) **confirma** (`POST /api/carregamento/cancelada/confirmar`): a caixa fica decidida por ele, e o saldo volta **+1 por peça** se já tinha baixado (`baixa_dominio.devolver`), numa transação — confirmar duas vezes não soma duas. Ou **recusa** (`…/recusar`, motivo obrigatório): a caixa volta para onde estava, e a de agência que estava no carro volta à **área, conferida**. A cancelada pelo relatório do ML, recusada, continua cancelada e volta a esperar a separação.
- **Por quê:** decisão do dono (03/11/2026). Confirmar devolve peça sem venda na frente — a natureza do `estoque.editar`.
- **Exceções:** **quem separou não confirma nem recusa**, nem o Admin Geral (R-EST-18). Sob medida é confirmado e não mexe em saldo. A chave é conferida no portão e na rota (403).
- **Teste que trava:** `teste_conferencia_expedicao.js` (91) · `teste_conferencia_tela.js` (38, navegador) · `teste_sobra.js`.
- **Status:** no ar desde 04/11/2026 (PRs #261 e #263, CLAUDE.md §8-B); ainda não provado com dado real.
- **História:** spec `CONFERENCIA-EXPEDICAO` fase 4.

### R-REC-07 · "+1 por peça" só se a caixa já baixou
- **Regra:** a confirmação da caixa impressa e **nunca conferida** não gera movimento: a peça nunca saiu do saldo (estava só reservada), e a reserva solta quando a caixa vira cancelada.
- **Por quê:** a spec dizia "cada persiana volta ao estoque"; o `CLAUDE.md` §2 manda o contrário para a caixa que não baixou, e vale o `CLAUDE.md`.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_conferencia_expedicao.js`.
- **Status:** em código em 03/11/2026.

---

## O fim do dia

### R-FIM-01 · "A coleta não passou" dá nome à caixa que ficou, e não mexe em nada
- **Regra:** no card **Fim do dia**, **🚚 A coleta não passou hoje** (`POST /api/carregamento/fimdia`, `carregamento.executar`) grava quem, quando e **quais caixas** — as da lista única de agora (esperando conferência e conferidas, de hoje e atrasadas; a futura não) — em `fim_dia` (`fim_dia.js`, uma linha por dia; registrar de novo junta e atualiza quem). No dia seguinte (`ficou_de`, até 30 dias), a caixa vem **em cima** da lista, com o selo **"🌙 de ontem — a coleta não passou"**.
- **Por quê:** decisão do dono (03/11/2026): ninguém sabia se a caixa que ficou era atraso ou cancelamento.
- **Exceções:** **registrar não muda estágio, saída nem estoque.** Caixa **sem** marcação continua na lista, sem selo — "não saiu", **nunca** "cancelada". Cancelar é a outra porta (R-REC-06).
- **Teste que trava:** `teste_conferencia_expedicao.js` · `teste_conferencia_tela.js`.
- **Status:** no ar desde 04/11/2026 (PRs #261 e #263, CLAUDE.md §8-B); ainda não provado com dado real.

---

## A 202 com carrinhos (spec CONFERENCIA-CARRINHOS, 25/11/2026)

> ⚠️ **A tela nova da 202 confere nos carrinhos e entrega por carrinho.** Na tela
> nova, os cartões R-CRR e R-ENT abaixo valem sobre a saída do caminhão
> (R-SAI-01 a 04) e a viagem à agência (R-VIA-01 e R-VIA-04): não se bipa o que
> sobrou nem o que ficou, e não existe "foi no caminhão" sem conferir. As rotas
> antigas (`/api/saida/*`, `/api/viagem/*`) continuam no ar só para o tablet
> com a página velha em cache. A pilha (R-PIL-01) virou a barra "Bipar o que
> foi impresso hoje".

### R-CRR-01 · A caixa conferida vai para um destino: um carrinho ou o Carro da agência
- **Regra:** o bipe da conferência grava em `lote.carrinho` o destino da caixa: um carrinho da coleta (A, B…) ou `AG`, o Carro da agência. Some "na área" e "no canto". A baixa continua no mesmo bipe, por peça, uma vez só (R-EST-03), e "quem imprimiu não confere" continua (R-SEG-01). Quem decide o destino é o `carrinho_dominio.js`, dono único.
- **Por quê:** decisão do dono (24/11/2026): a conferência é feita de uma vez, quando o processo termina ou o caminhão chega, no lugar dos carrinhos; o motorista leva o carrinho inteiro.
- **Exceções:** a página antiga em cache não manda o carrinho: a caixa é conferida e fica **sem carrinho**, e entra num pelo próximo bipe (R-CRR-05).
- **Teste que trava:** `teste_carrinhos.js` (44) · `teste_conferencia_tela.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-CRR-02 · O bipe não tem modo
- **Regra:** a caixa de **coleta** vai para o **carrinho ativo** do aparelho; sem carrinho escolhido é recusada (`sem_carrinho`), e nada grava. A de **agência** vai sozinha para o Carro da agência, qualquer que seja o carrinho ativo. Bipar a **etiqueta do carrinho** (`CARRINHO-A`) troca o ativo; carrinho fora do cadastro é recusado. A caixa de coleta nunca vai para o Carro da agência pelo bipe.
- **Por quê:** os cinco modos de bipe da tela antiga (área, carro, sobras, ficou, cancelada) eram o que fazia a pessoa largar o processo no meio (o dono, 24/11/2026).
- **Exceções:** a caixa já num carrinho, bipada de novo, diz onde está e **não troca** (trocar é o "passar" da recontagem). **A tela não escolhe o carrinho pela pessoa**: aparelho sem carrinho escolhido pede para bipar a etiqueta do carrinho (③ REVISÃO). O campo do bipe nunca fica sem foco: depois de um toque num botão ou num filtro, o foco volta a ele (§12). O bipe de peça da caixa de várias mantém a trava de 700 ms (R-PEC-04).
- **Teste que trava:** `teste_carrinhos.js` · `teste_conferencia_tela.js` · `teste_pecas_carga.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-CRR-03 · Os carrinhos são a lista "Carrinhos da expedição"
- **Regra:** a lista mora na 902 Cadastros (`listas.tipo='carrinho_expedicao'`), nasce com A e B (uma vez só, `config.seed_carrinho_expedicao_1`), e cada carrinho tem a etiqueta em PDF (`GET /api/carrinho/etiqueta/:codigo`, a porta da etiqueta de SKU). O nome é só letras ou números (até 8), sem repetir e sem `AG`. **Carrinho com caixa dentro não se desativa** (409).
- **Por quê:** o C pode vir (o dono); carrinho desativado com caixa dentro tiraria a caixa da tela sem ela ter saído da fábrica.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_carrinhos.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-CRR-04 · A recontagem é cega, e o "não achei" não mexe no estoque
- **Regra:** "Recontar" num destino: a tela junta os bipes e só no fim manda ao servidor (`POST /api/carrinho/recontar`), que grava em `carrinho_recontagem` quem recontou, o esperado, o contado e o que faltou e sobrou. "Achei" refaz a conta com a caixa; "Passar para este" muda o carrinho; **"Não achei" tira a caixa do carrinho, ela continua conferida, o estoque NÃO mexe**, e ela vira a pendência "Conferência — caixa não achada no carrinho" na 204 (com a caixinha "Abrir em Pendências").
- **Por quê:** a caixa já baixou quando foi conferida; voltá-la a "faltam bipar" obrigaria a desfazer a baixa e baixar de novo quando achada (decisão do dono, 25/11/2026).
- **Exceções:** o bipe depois de "Terminei" vale como "Achei": a conta se refaz no servidor. A caixa impressa e nunca conferida achada no carrinho vem à parte ("caixa sem conferência no carrinho"), para conferir.
- **Teste que trava:** `teste_carrinhos.js` · `teste_conferencia_tela.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-CRR-05 · A caixa conferida sem carrinho entra num carrinho pelo bipe, sem baixar de novo
- **Regra:** a caixa conferida e ainda na fábrica sem carrinho (a de antes do deploy, a da página antiga, a não achada que apareceu) entra no carrinho ativo pelo bipe, **sem baixar de novo** e sem passar pela trava de quem imprimiu (ela já foi conferida). A tela mostra essas caixas no filtro "Conferidas sem carrinho".
- **Por quê:** no dia do deploy há caixas conferidas no canto e na área; sem isso elas ficariam fora de toda entrega.
- **Exceções:** a caixa cancelada e a que já saiu não entram.
- **Teste que trava:** `teste_carrinhos.js` · `teste_conferencia_tela.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-ENT-01 · A entrega leva destinos inteiros, e quem entrega é quem está logado
- **Regra:** "Entregar →" no destino: escolhe-se um ou vários destinos, a foto da tela do motorista (ou do atendente) e o número. A conta é *sistema = caixas dos destinos escolhidos*; o que não foi escolhido continua na fábrica. **Não se bipam sobras.** Fecha uma linha em `saida` (com `carrinhos`), e cada caixa grava `saida_id`, `saiu_em`, `saiu_por` e `retirado_em`. Não há PIN no meio: quem entrega é o login (o aparelho é compartilhado e cada um entra com o seu, decisão do dono).
- **Por quê:** o motorista leva o carrinho inteiro (o dono, 24/11/2026).
- **Exceções:** destino vazio não se entrega; carrinho de coleta só vai ao motorista.
- **Teste que trava:** `teste_entrega.js` (28) · `teste_conferencia_tela.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-ENT-02 · Antes de entregar, a tela mostra o que ficou sem bipe
- **Regra:** a prévia (`GET /api/entrega/previa`) lista as caixas impressas e não bipadas da mesma modalidade; a tela as mostra antes da entrega, para bipar agora, ou seguir sem elas. Nenhuma é marcada como perdida aqui.
- **Por quê:** é o passo que a equipe pulava (as 188 caixas da limpeza de 19/11/2026).
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_entrega.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-ENT-03 · Não existe "foi sem conferir"
- **Regra:** número diferente não fecha e não grava nada. Se o motorista bipou **a mais**, a caixa foi sem bipe: acha-se a caixa no caminhão e **bipa-se ali**; com a entrega aberta, o bipe a põe **no carrinho que está sendo entregue** (e não no ativo do aparelho), e ela entra na conta. Se faltou, reconta-se o carrinho. Se não fechar de jeito nenhum, só **"Liberar com divergência"** (`POST /api/entrega/liberar`, chave `saida.liberar`, motivo obrigatório).
- **Por quê:** decisão do dono (24/11/2026): *"nessa etapa não deve ter erro"*.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_entrega.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-ENT-04 · A agência pelo carro fecha com quem levou
- **Regra:** a entrega à agência (só o Carro da agência) exige quem levou, pessoa **ativa** do cadastro (R-VIA-02), e grava `saiu_por='agencia'`. O Carro da agência também pode ir ao **motorista**, junto com os carrinhos: sai com `saiu_por='coleta'` e a modalidade não muda (R-MOD-04).
- **Por quê:** a caixa de agência ainda pode ir no caminhão (decisão do dono, 24/11/2026).
- **Exceções:** ⚠️ **a caixa adiantada (despacho futuro) que foi bipada vai na entrega do dia, com aviso**: o passo de escolher os carrinhos mostra "N caixas adiantadas nesta entrega", com o dia de cada uma, e deixa seguir (decisão do dono, 25/11/2026). Na viagem antiga a venda futura não entrava sozinha no carro (#9); aqui ela só entra se alguém a bipou.
- **Teste que trava:** `teste_entrega.js` (a prévia diz se a caixa é adiantada) · ⚠ o aviso na tela não tem teste.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-ENT-05 · As duas barras do dia não têm conta própria de prazo
- **Regra:** "Entrega do dia" = sem etiqueta ainda (a régua do `fila_dia.js`, a da 201) + impressas sem bipe + nos destinos + conferidas fora de carrinho (linha própria, para a barra bater com a soma dos carrinhos) + entregues hoje; "Bipar o que foi impresso hoje" = impressas hoje × bipadas. Quem conta é o `carrinho_dominio.barras`. A caixa de antes de hoje sem bipe aparece ao lado ("+ N impressas antes de hoje").
- **Por quê:** o pedido do dono (24/11/2026): ver quantas faltam entregar no dia e quantas faltam bipar do que foi impresso.
- **Exceções:** a venda futura entra quando é impressa (está na fábrica).
- **Teste que trava:** `teste_carrinhos.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

## A trava do dia seguinte (a 201)

### R-TRV-01 · A 201 não imprime etiqueta NOVA com caixa de dia anterior sem conferência
- **Regra:** enquanto houver caixa impressa num dia anterior e ainda sem o bipe da Conferência (fora de qualquer saída), o `POST /api/embalar` recusa (409 `trava_dia`, com a lista) e a 201 mostra o quadro vermelho: cliente, NF, SKU, quem imprimiu e o dia. **Vale a adiantada também** (D18: as 15 adiantadas de hoje para a coleta de amanhã, se amanhã cedo não tiverem bipe, travam), e o sob medida igual (D19). Para todo mundo (D11). A régua é do `trava_dominio.js` (dono único). A caixa impressa hoje não trava.
- **Por quê:** o dono (25/11/2026): *"a tela de etiqueta de venda não pode deixar avançar se tiver peças que não foram conferidas"* — a caixa esquecida no carrinho sem bipe é a que vai embora sem baixa.
- **Exceções:** a conta que falhar (banco sem as colunas) não derruba a bancada: vai ao log e a tela diz *"não consegui conferir a trava"*.
- **Teste que trava:** `teste_trava_dia.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-TRV-02 · A reimpressão nunca trava
- **Regra:** o `POST /api/reimprimir` passa com a trava ligada, sem motivo (D16), e não baixa (R-EST-04). É a saída prática da caixa que sumiu: pegar outra persiana, reimprimir e bipar.
- **Por quê:** sem isso a fábrica ficaria presa.
- **Teste que trava:** `teste_trava_dia.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-TRV-03 · O que solta a trava
- **Regra:** o bipe na 202; separar como venda cancelada; ou, sem persiana para repor, quem tem `expedicao.caixa_nao_encontrada` (Supervisor, sensível) marca **"caixa não encontrada"** com motivo — a caixa não muda de estágio nem de saldo (desde 12/12/2026 sai do carrinho, R-SEQ-03), e vira a pendência "Etiqueta de Venda — caixa não encontrada" na 204 até alguém resolver com o que foi decidido com o ML (ou até a caixa aparecer e ser bipada).
- **Por quê:** a venda está parada; decidir com o Mercado Livre (spec §6).
- **Teste que trava:** `teste_trava_dia.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

### R-TRV-04 · Fica fora da trava, e a caixa reimpressa no dia seguinte vira pendência
- **Regra:** fora da trava: a conferida (no carrinho ou não), a cancelada e a separada, a que já saiu, a de teste, e **a caixa de várias com item cancelado pelo ML** (`cancelada_varias=1`, decisão do dono de 25/11/2026: ela espera decisão no card "Canceladas depois da etiqueta"). **Reimprimir uma caixa que está travando** abre a pendência "caixa reimpressa no dia seguinte" (§7, D6), uma por caixa; quem tem a chave decide: *achei a caixa velha* (nada), *foi só a etiqueta* (nada) ou *persiana perdida* — que abre o **pedido** de ajuste −1 por peça (por SKU, a caixa de várias pelo `lote_item`; o sob medida não pede), e outra pessoa aprova (R-EST-20). Com pedido de ajuste do SKU já aberto, a decisão é recusada e nada grava. **"Persiana perdida" só depois de a caixa reimpressa baixar** (pelo bipe da 202 ou pelo passivo das nunca conferidas): antes, a reposição pode nem acontecer, e o passivo baixaria a mesma peça que o ajuste. **A caixa marcada "não encontrada" e depois reimpressa também abre a pendência** — ela saiu da trava, mas é a mais provável de ser reposta.
- **Por quê:** a reimpressão não pede motivo, e é assim que o sistema reconhece sozinho a persiana que pode ter sumido (saíram duas da prateleira e baixou uma).
- **Teste que trava:** `teste_trava_dia.js`.
- **Status:** no ar desde 25/11/2026 (PRs #375 e #377).

## A coleta em sequência e o dia entregue (spec COLETA-EM-SEQUENCIA, 12/12/2026)

### R-SEQ-00 · O corte é o início da janela menos o tempo de preparação
- **Regra:** o corte de cada coleta não se digita: é o início da janela menos o **tempo de preparação** (`config.preparacao_horas`, começa em 5), cadastrado na 206 por quem corrige horário (`coleta.horario`), em horas inteiras ou meias de 1 a 12. Mudar vale na hora para hoje e os dias seguintes; o dia que passou fica com o corte que tinha. Antes da meia-noite, o corte é "do dia anterior". A troca vai para a história dos horários (`acao='preparacao'`). Dono único: `coleta_horario.js`.
- **Por quê:** o dono (12/12/2026): o corte é *"o tempo de preparação que falamos para o Mercado Livre"*, e *"amanhã podemos mudar para 4"*.
- **Exceções:** o corte digitado (na 206 ou no upload) é ignorado. Substitui o R-HCO-07 ("corte ausente preserva; janela mudada deixa a conferir").
- **Teste que trava:** `teste_coleta_sequencia.js`, `teste_horario_coleta.js`.
- **Status:** no ar desde 12/12/2026 (subiu junto com o PR #388); ainda não provado com dado real.

### R-SEQ-01 · O upload sempre diz a saída
- **Regra:** o `POST /api/lote/upload` recusa (400 `saida_obrigatoria`) antes de ler o PDF sem uma das três: a saída de hoje (`saida`), a coleta nova lançada na 103 (que vira `saida`), ou `dia_seguinte` (o PDF de vendas do dia seguinte, ainda sem horário no ML). Quem sobe o PDF (nível Operação) **acrescenta** a coleta nova (`POST /api/saidas/coleta-nova`, D5); mudar ou tirar uma que existe continua na 206.
- **Exceções:** o dia sem saída para escolher (avisaram que o horário mudou e ninguém corrigiu, ou "sem coleta" sem agência) aceita `sem_saida`, como antes (D1 da HORARIOS-DE-COLETA). ⚠️ **"Vendas do dia seguinte" com venda de despacho HOJE no PDF é recusado** (400 `dia_seguinte_com_hoje`, ③ REVISÃO): senão vira o jeito de não escolher a coleta. Escolher a coleta é sempre seguro — ela só marca a venda de hoje.
- **Na 103, a saída se escolhe soltando o PDF na caixa dela** (15/12/2026, protótipo aprovado pelo dono): uma caixa por coleta de hoje (`coleta_horario.painelUpload`), mais "Vendas do dia seguinte", "Sem coleta marcada", "+ Coleta nova" e, no dia sem saída para escolher, "Sem saída marcada". A coleta cuja janela já passou não recebe PDF. A 103 abre também com `coleta.horario`, e quem corrige horário corrige na própria caixa.
- **A coleta escolhida se troca** (15/12/2026): pelo "mover para…" da linha do PDF (`coleta_horario.moverPdf`: quem subiu o PDF, pelo `saida_upload`, ou quem tem `coleta.horario`), ou **subindo o mesmo PDF de novo na caixa certa** — a tela pergunta antes, e só o envio com `mover_repetidas` move (quem tem o PDF na mão, seja quem for). Anda toda caixa de coleta **ainda na fábrica**, impressa ou não (decisão do dono), menos a **conferida para uma coleta que já passou** (é a da trava de entrega, R-SEQ-03: trocá-la soltaria a trava; a conferida sem coleta anda, porque a troca só adianta a trava); a que saiu, a cancelada, a de agência, a do dia seguinte e a de coleta de outro dia ficam. **O PDF é a prova** (15/12/2026, decisão do dono): a venda sem coleta marcada que ele traz anda **de qualquer dia** (sem o PDF, a "sem coleta marcada" só anda sendo de despacho hoje ou subida hoje); a 103 mostra as de dias anteriores (7 dias) numa linha própria. O destino é coleta de hoje cuja janela não passou. Nada mexe em estoque nem em estágio; fica na história da 206. No servidor, `trocar_coleta_pdf.js`.
- **A caixa diz a conta do PDF** (15/12/2026): todo PDF fica em `saida_upload` com as vendas que trazia (`contaDoPdf`, ao vivo): cada linha diz "X vendas no arquivo · N novas · agora: …", o PDF subido de novo aparece com o selo "enviado de novo", e o topo da caixa diz "Mercado Livre: N vendas nesta coleta · M marcadas aqui" (os PDFs de hoje dela juntos; cada venda é da coleta do último PDF de hoje que a trouxe). O PDF de antes não tem a conta, e diz isso.
- **Teste que trava:** `teste_horario_coleta.js`, `teste_coleta_sequencia.js`.
- **Status:** no ar desde 12/12/2026 (subiu junto com o PR #388); ainda não provado com dado real. A 103 em caixas e a troca de coleta: no ar desde 15/12/2026 (PR #393). A conta do PDF e o PDF como prova: no ar desde 15/12/2026 (PR #394), e provados com dado real no mesmo dia (o PDF da Coleta 2 subido de novo na caixa dela trouxe as vendas sem coleta de 14/12, e a conta fechou com o ML); ainda não provado: o primeiro "mover para…" pela linha do PDF.

### R-SEQ-02 · A 201 em blocos por coleta, a mais cedo primeiro, sem trava entre elas
- **Regra:** o "Faltam imprimir" da coleta vira um bloco por coleta de hoje (a marca do upload, `lote.horario_id`), na ordem do horário: a da vez roxa e aberta; as de depois recolhidas (a que já passou com venda por imprimir fica aberta, em vermelho); a sem venda marcada, apagada; a entregue verde. Antes, a atrasada; depois, a coleta sem horário marcado; a agência e o "Pra despachar depois" embaixo. Os números de cada bloco saem do `coleta_horario.blocos` (`GET /api/etiqueta/coletas`). **O bipe pega a coleta mais cedo primeiro** (`fila_dia.ORDEM_BIPE`). ⚠️ **A da vez** (③ REVISÃO) é a primeira com o que imprimir e cuja janela ainda não passou; senão, a primeira com o que imprimir; senão, a primeira com caixa ainda na fábrica. A coleta sem venda marcada nunca é a da vez, e a que passou com uma venda presa (sem estoque, bloqueada) não esconde a seguinte. Ainda sobre o bipe: a data manda antes; na mesma data, a coleta de hoje que começa mais cedo, depois a sem horário, e a agência por último. A venda de outra coleta com a da vez aberta **imprime, com aviso** ("ainda faltam N da coleta 07:45").
- **Por quê:** o dono (D1): passar da 1ª para a 2ª coleta é ordem, não trava — se uma venda da 1ª não tem estoque, a trava pararia a 2ª.
- **Teste que trava:** `teste_coleta_sequencia.js`, `teste_etiqueta.js`.
- **Status:** no ar desde 12/12/2026 (subiu junto com o PR #388); ainda não provado com dado real.

### R-SEQ-03 · A venda do dia seguinte só imprime com o dia de hoje entregue
- **Regra:** o `POST /api/embalar` recusa (409 `trava_entrega`) a venda com despacho **depois de hoje** enquanto existir, de hoje: (a) caixa impressa hoje, devida até hoje, sem o bipe da Conferência; (b) caixa conferida de uma coleta **cuja janela já terminou**, ainda no carrinho (sem coleta marcada, conta pela última coleta do dia); (c) caixa de agência conferida, passado o despacho, sem a viagem. A conferida de coleta que ainda não passou **não trava** (opção a do dono). A venda de hoje imprime sempre. Ninguém passa por cima (D4). O que solta: fechar a entrega, o "🚚 a coleta não passou" (D6) **marcado hoje depois do fim da janela da coleta da caixa** (ou do despacho, na agência — marcar cedo não desliga a tarde), separar como cancelada, "caixa não encontrada" (que passou a aceitar a impressa hoje e não bipada). Conta a conferida **devida até hoje**: a atrasada conferida hoje e a que ficou de ontem com "a coleta não passou" esperam o caminhão de hoje (③ REVISÃO). A conferida devida antes do deploy (`seq_desde`) só conta se foi devida ou conferida hoje — o passivo antigo não trava. A hora que vale é a em que **cada caixa** foi marcada (marcar outra à tarde não faz valer a marca da manhã). "Caixa não encontrada" aceita também a conferida parada no carrinho, e **tira a caixa do carrinho** (como o "não achei" da recontagem: senão a entrega a levava como se tivesse ido); marcar de novo reabre a pendência já resolvida; a "não encontrada" achada e bipada depois volta às travas (③ REVISÃO, rodada 2). A régua é do `trava_dominio.travaEntrega`.
- **Por quê:** o dono (D2): *"o caminhão passa e as pessoas não estão dando saída por completo na Conferência, apenas conferindo e deixando lá. Daí já coloca mais PDF para o dia seguinte"*.
- **Exceções:** a adiantada impressa hoje e não bipada **não** trava a próxima adiantada (senão o lote de adiantadas travaria a cada etiqueta). A conta que falhar não trava (vai ao log).
- **Teste que trava:** `teste_coleta_sequencia.js`.
- **Status:** no ar desde 12/12/2026 (subiu junto com o PR #388); ainda não provado com dado real.

### R-SEQ-04 · A caixa conferida num dia anterior e ainda na fábrica trava a 201 inteira
- **Regra:** a caixa **conferida num dia anterior**, devida num dia anterior e sem saída entra na trava do dia seguinte (R-TRV-01): nenhuma etiqueta nova sai. A impressa ontem **para hoje** não conta, nem a atrasada conferida **hoje** (essa é da R-SEQ-03). Solta: fechar a entrega; o "a coleta não passou" **do último dia marcado** antes de hoje (marca antiga, com outro dia marcado depois sem a caixa, não solta); "caixa não encontrada" (Supervisor, com motivo; vira pendência na 204) — inclusive a esquecida que o "não achei" da recontagem tirou do carrinho. O quadro vermelho da 201 lista cada uma. Só conta a caixa devida a partir do **dia seguinte ao deploy** (`config.seq_desde`, gravado uma vez), e o `diagnosticar_trava.js` lista todas — dizendo as que ainda não contam — e a trava de entrega (③ REVISÃO).
- **Por quê:** o dono (D7): é o mesmo problema da R-SEQ-03 visto no dia seguinte.
- **Teste que trava:** `teste_coleta_sequencia.js`.
- **Status:** no ar desde 12/12/2026 (subiu junto com o PR #388); ainda não provado com dado real.

### R-SEQ-05 · O topo da 201 é a soma dos blocos, e a atrasada tem bloco próprio
- **Regra:** a venda de coleta sem etiqueta que vence até hoje (a régua da fila do dia), **e a bloqueada**, cai em **um grupo só**, pela régua `fila_dia.ATRASADA` (dona única): **ATRASADAS** — o prazo do ML venceu; sem data, marcada numa coleta de **dia anterior** (tirada ou não); sem data e sem coleta marcada, **subiu antes do último dia de coleta antes de hoje** (`prioridade_dia.saidaAnterior`: na segunda, a sexta) —, **cada coleta de hoje** (a marca do upload), ou **sem coleta marcada**. Com data, a data manda — **menos a venda marcada numa coleta de hoje, que é dessa coleta** (com o "fora do prazo" da data); **a agência só é atrasada pela data**, a ordem do bipe dela não muda e ela não ganha o aviso novo. O topo da coluna mostra o total, um quadro por grupo e a conta escrita (`17 + 199 + 17 = 233`), e o toque leva ao bloco; os números vêm do servidor (`coleta_horario.blocos` → `a_imprimir`, no `GET /api/etiqueta/coletas`). O bloco ATRASADAS fica em cima, em vermelho, separado pela **coleta de origem**. A bloqueada aparece marcada ("conta aqui, e se resolve em Pendências (204)") e não se imprime pela 201 (§6). A linha embaixo do bipe soma o quadro da coleta e a lista da agência, **sem a bloqueada** (dita à parte). **O bipe pega a atrasada antes de tudo** (`ORDEM_BIPE` com o último dia de coleta) e avisa "venda atrasada — coleta de 18/12 · …: confira no Mercado Livre se ela ainda não saiu"; imprime igual. A agência fica como estava (lista e relógio próprios).
- **Por quê:** em 21/12/2026 o topo dizia 233 e os blocos 199 + 17; as 17 eram vendas de 07 a 18/12 sem etiqueta e sem data de despacho, que caíam em "sem horário marcado" com cara de venda de hoje. O dono: *"o time fica confuso com essa informação"*.
- **Exceções:** sem a conta do servidor (página nova, servidor antigo), a tela volta ao desenho de antes. A 102 Embalagem agrupa a atrasada pela mesma régua desde 29/12/2026 (`prioridade_dia.pedidoPorGrupo` pergunta ao `fila_dia.ATRASADA`).
- **Teste que trava:** `teste_coleta_sequencia.js` (R-SEQ-05).
- **Status:** no ar desde 21/12/2026 (PR #410); ainda não provado com dado real (o quadro fechando com o que o time vê num dia de duas coletas).

## A saída do caminhão (coleta)

### R-SAI-01 · Uma saída por caminhão, e ela só olha o que saiu nela
- **Regra:** no card da coleta, **🚚 Saída do caminhão** abre uma saída (`saida_route.js`), guardada no banco — uma aberta por vez, e o tablet que recarrega a reencontra. A conta é `saíram = no canto sem saída − sobras + "foi no caminhão"`. **Bateu:** cada caixa grava `saida_id`, `saiu_em`, `saiu_por='coleta'` e `retirado_em`. **Não bateu:** nada anda, e a tela mostra as caixas da saída e as impressas fora da conta. **Cancelar** apaga a saída aberta e não mexe em caixa nenhuma. A régua é do `carga.js` (`NA_SAIDA`, `PODE_TER_IDO`, `acharVolumes`).
- **Por quê:** o "Fechar coleta" de 10/09 comparava o canto INTEIRO com o motorista: um dia sem fechar estragava todos os seguintes, a equipe não aderiu e 399 caixas acumularam.
- **Exceções:** a caixa esquecida no canto de um dia anterior entra na conta seguinte, com a tarja `⏳ bipada dd/mm`; se ela foi num caminhão não registrado, a conta não bate e o caminho é liberar com motivo (R-SAI-06).
- **Teste que trava:** `teste_saida_coleta.js` (57).
- **Status:** no ar desde 26/09/2026 (PR #140) · o primeiro caminhão de verdade ainda não saiu por ela.
- **História:** fase 3 da spec `SAIDA-E-DUPLA-CONFERENCIA`.

### R-SAI-02 · As sobras são declaradas, nunca supostas
- **Regra:** fechar exige ou bipar o que ficou no canto, ou tocar **"Não ficou nada"**. O silêncio é recusado.
- **Por quê:** se valesse, quem pula o passo diria "saiu tudo" sem saber, e a divergência de verdade viraria ruído.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_coleta.js`.
- **Status:** no ar desde 26/09/2026.

### R-SAI-03 · A conta do caminhão só olha o canto da coleta
- **Regra:** a agência conferida na área fica **fora** da conta, e a que está no carro também.
- **Por quê:** decisão do dono (D2, 26/09/2026): somada, obrigaria a bipar como "sobra" cada caixa de agência parada na área, às vezes 40, a cada caminhão. E o caminhão não leva o que está dentro do carro.
- **Exceções:** a caixa de agência que o motorista levou entra pelo botão da R-SAI-04.
- **Teste que trava:** `teste_saida_coleta.js`.
- **Status:** no ar desde 26/09/2026.

### R-SAI-04 · O bipe da saída só diz SOBROU; a troca de porta é por botão
- **Regra:** a caixa impressa fora da conta que o motorista levou entra pelo botão **"foi no caminhão"** da lista de divergência: de agência na área (conferida ou não) e de coleta que foi direto da impressora — toda `embalado`. Ela sai com `saiu_por='coleta'` e vira `carregado`, e a `modalidade` não muda (R-MOD-04). Desde 22/10/2026 (CONFERENCIA-E-BAIXA, fase 2-A) a caixa que sai assim **baixa do estoque no fechamento** — a baixa é na conferência, e ninguém a conferiu —, e a conferência dela **continua vazia** (R-PIL-04).
- **Por quê:** o mesmo bipe querendo dizer duas coisas conforme o estado da caixa é como se erra de luva na mão.
- **Exceções:** a caixa que está no carro não entra. `pendente` nunca entra: sem etiqueta, não baixou do estoque (R-CAR-02).
- **Teste que trava:** `teste_saida_coleta.js`.
- **Status:** no ar desde 26/09/2026.

### R-SAI-05 · Quem fechou a saída não conferiu a caixa
- **Regra:** a caixa que ninguém tinha conferido sai com `conferido_por` e `conferido_em` **vazios**. A agência já conferida na área mantém quem a conferiu.
- **Por quê:** até 02/10/2026 ela saía com o nome de quem fechou a saída, uma pessoa que nunca a bipou.
- **Exceções:** as que saíram antes de 02/10/2026 ficam com o nome de quem fechou; o histórico não foi reescrito. Anotado e não consertado: ela ainda conta em "conferidas" na pilha (R-PIL-01 conta `carregado`).
- **Teste que trava:** `teste_saida_coleta.js` · `teste_area.js`.
- **Status:** no ar desde 02/10/2026. Desde 05/11/2026 a saída grava também `fechado_por_id`, e a conta "sem segunda pessoa" (da saída e da pilha) é a régua do `quem.js`, pelo id.

### R-SAI-06 · Sem a foto não fecha; com divergência, só com permissão e motivo
- **Regra:** fechar exige a foto da tela do celular do motorista e o número dele. A foto é do `foto.js`: só `data:image/*` com conteúdo, gravada **dentro** da transação, numa pasta fora de `lotes/` (o cron não a apaga), e volta por `GET /api/coleta/foto/:id`. **Liberar com divergência** é outra rota, com a chave `saida.liberar` e motivo obrigatório; grava quem liberou e vai para a auditoria.
- **Por quê:** regra do dono (09/09/2026): *não adianta o motorista falar a quantidade, tem que ter prova*. O caminhão não pode ficar preso, mas a divergência é a única chance de achar a caixa.
- **Exceções:** `saida.liberar` é nível `supervisor`, sensível, nos setores `Supervisor` e `Admin` (backfill de uma vez, `config.seed_saida_liberar`). O Admin Geral passa por nível.
- **Teste que trava:** `teste_saida_coleta.js` · `teste_acesso.js` (seção 6-E) · `teste_cobertura.js`.
- **Status:** no ar desde 26/09/2026.

### R-SAI-07 · A caixa de agência que o caminhão levou não conta no "No carro"
- **Regra:** o contador do carro ignora quem saiu com `saiu_por='coleta'`.
- **Por quê:** a troca de porta inflava o contador, e o carro fecharia com uma caixa a menos dentro.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_coleta.js`.
- **Status:** no ar desde 26/09/2026.

### R-SAI-08 · O "Fechar coleta" antigo está aposentado
- **Regra:** `POST /api/coleta/fechar` só recusa (`motivo:'aposentado'`), dizendo onde é agora. Os fechamentos antigos (`coleta_fechamento`) continuam na tela como história, com a foto.
- **Por quê:** ver R-SAI-01.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_carga.js`.
- **Status:** aposentado em 26/09/2026.

---

## A viagem à agência

### R-VIA-01 · A caixa de agência tem dois bipes: a área confere, a viagem põe no carro
- ⚠️ **Mudou em 03/11/2026** (CONFERENCIA-EXPEDICAO fase 2): **abrir a viagem põe no carro toda caixa de agência conferida e de hoje**, e o bipe padrão da viagem passa a dizer o que **FICOU** (`POST /api/viagem/ficou`, tira do carro e devolve à área, conferida). O bipe "no carro" virou o botão **"Pôr mais uma no carro"**: para a venda futura mandada adiantada (ela **não entra sozinha**, #9), a conferida depois de abrir e a troca de porta. A conta congela ao abrir, porque a viagem fecha horas depois. O texto abaixo é o de antes.
- **Regra (até 03/11/2026):** o bipe normal do Carregamento **só confere** (a caixa fica na área, "✓ na área"). Com **🚗 Viagem à agência** aberta, o bipe põe **no carro**, e só aceita caixa conferida; a recusa diz o que fazer (*"Toque em 'Conferir na área', bipe ela, e depois ponha no carro"*). O botão **Conferir na área** devolve o bipe à área sem fechar a viagem, e a faixa **"O bipe agora: …"** diz para onde vai cada bipe, na cor dele. Com as duas saídas abertas, vale a última escolhida. O `PRONTA_PRO_CARRO` do `carga.js` é a régua.
- **Por quê:** decisão do dono (D1, 26/09/2026). Recusar sem caminho, com a caixa na mão, ensina a empurrar do jeito que der.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_agencia.js` (45) · `teste_conferencia_expedicao.js`.
- **Status:** no ar desde 26/09/2026 (PR #142) · a primeira viagem de verdade ainda não foi fechada.
- **História:** fase 4 da spec `SAIDA-E-DUPLA-CONFERENCIA`.

### R-VIA-02 · A viagem fecha com foto e número, como o caminhão
- ⚠️ **E com QUEM LEVOU desde 03/11/2026** (fase 2): fechar exige a pessoa **ativa** do cadastro que levou as caixas (`quem_levou_id`; lista do `/api/auth/pessoas`), gravada em `saida.quem_levou_id` e `saida.quem_levou`, além de quem fechou (`fechado_por`, o login) — podem ser pessoas diferentes, porque a foto pode chegar pelo WhatsApp. Sem ela, `sem_quem_levou`. O histórico do dia mostra "levou: … · fechou: …".
- **Regra:** `saíram = bipadas no carro NESTA viagem`. **Bateu:** cada caixa grava `saiu_em` e `saiu_por='agencia'`, numa saída `tipo='agencia'` (o `saida_id` já vem do bipe no carro). **Não bateu:** nada anda, e liberar exige `saida.liberar` e motivo.
- **Por quê:** a mesma razão da R-SAI-06.
- **Exceções:** as caixas de agência carregadas antes do deploy da fase 4 não têm viagem e ficam como estão; bipadas de novo, respondem "essa caixa já saiu".
- **Teste que trava:** `teste_saida_agencia.js`.
- **Status:** no ar desde 26/09/2026.

### R-VIA-03 · A caixa de coleta pode ir pelo carro
- **Regra:** do canto, ela entra no carro marcada, sai do card "esperando o caminhão" e da conta do caminhão (`AGUARDA_CAMINHAO` exige `saida_id IS NULL`), e fecha com `saiu_por='agencia'`, `retirado_em` preenchido e a `modalidade` intacta.
- **Por quê:** a caixa está no carro; deixá-la também no canto a contaria duas vezes.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_agencia.js`.
- **Status:** no ar desde 26/09/2026.

### R-VIA-04 · Tirar do carro desfaz o bipe; cancelar a viagem com caixa no carro é recusado
- **Regra:** a de agência volta à área, conferida (`embalado`); a de coleta volta ao canto. Para cancelar a viagem, primeiro se tira tudo do carro.
- **Por quê:** senão a caixa ficaria no carro sem viagem nenhuma.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_agencia.js`.
- **Status:** no ar desde 26/09/2026.

### R-VIA-05 · A foto da viagem vem da galeria, e a viagem fecha de qualquer aparelho
- **Regra:** o campo da foto da viagem **não tem `capture`**. O normal é o motorista, de volta, abrir o Carregamento no celular dele (Wi-Fi da fábrica, PIN dele) e fechar com a foto que tirou no balcão. Viagem aberta de um dia para o outro sai marcada em vermelho. Abaixo de 600 px os quadros do topo ficam dois por linha.
- **Por quê:** decisão do dono (D3): o servidor está na rede da fábrica e a agência não o alcança. Com `capture`, o celular só abriria a câmera.
- **Exceções:** nenhuma.
- **Teste que trava:** ⚠ **sem teste**.
- **Status:** no ar desde 26/09/2026.

### R-VIA-06 · O "No carro" do topo e a viagem dizem o mesmo número
- ⚠️ **O quadro "No carro" saiu da tela em 03/11/2026** (CONFERENCIA-EXPEDICAO fase 1). A regra continua valendo para o `carregados` da rota, que ficou.
- **Regra:** o topo conta também a caixa de coleta que entrou no carro, pela hora em que entrou (`no_carro_em`); a de agência que o caminhão levou continua fora (R-SAI-07).
- **Por quê:** o topo dizia 2 e a viagem dizia 3 — a mesma tela com duas réguas.
- **Exceções:** nenhuma.
- **Teste que trava:** `teste_saida_agencia.js` (o contador do carro).
- **Status:** no ar desde 26/09/2026.

---

## O que sai adiantado

### R-ADI-01 · Adiantado é o que sai da fábrica antes do despacho da etiqueta, contado em PEÇAS
- ⚠️ **O quadro "Peças adiantadas hoje" saiu da tela de Conferência em 03/11/2026** (CONFERENCIA-EXPEDICAO fase 1: não serve à conferência). A conta continua na rota, e nenhuma outra tela a mostra hoje.
- **Regra:** até 03/11/2026 o 4º quadro do Carregamento mostrava **Peças adiantadas hoje** (carro × coleta, as caixas quando não batem com as peças) e os **últimos 30 dias**; o `GET /api/carregamento` devolve `saiu_adiantado`, e o `POST /api/carregar` devolve `adiantado`. No carro a saída é o bipe; **na coleta é o caminhão levando (`retirado_em`)**, não o bipe pro canto. A caixa de várias conta N. `carga.js → saidasAdiantadas(db, dias)` e `SAIDA()` são o dono único. O banner `⏩ ADIANTADO — despacha dd/mm` aparece no bipe, no carro e na coleta. O bipe continua aceitando.
- **Por quê:** pedido do dono (25/09/2026), para medir quanto se envia adiantado. Contada pelo bipe, a caixa de coleta seria "adiantada" sem ter saído da fábrica.
- **Exceções:** o fechamento à mão dos scripts de passivo nunca entra (eles carimbam a saída na data do despacho); volume sem `despachar_em` lido fica fora. Não confundir com `adiantadas`, que é o que **pode** sair adiantado e ainda está na fábrica.
- **Teste que trava:** `teste_carga.js` (11 casos).
- **Status:** no ar e conferida pelo dono em 25/09/2026 (PR #132) · a metade da coleta só se prova no dia em que uma caixa futura for no caminhão.

---

## O passivo das saídas

### R-PAS-01 · O passivo da coleta bipada sai na data do bipe de cada caixa
- **Regra:** `node fechar_saida_passivo.js --ate AAAA-MM-DD` (simula) e `--aplicar` (com `await db.backup()` antes) fecham numa saída `tipo='passivo'` as caixas paradas em "esperando o caminhão" (a régua é o `AGUARDA_CAMINHAO`, sem o modo teste) **bipadas para o canto até a data**. A data é **obrigatória** desde 22/10/2026, no formato, e não pode ser futura: o canto também tem a caixa bipada hoje, que ainda espera o caminhão de hoje. Cada caixa sai em `carregado_em`, nunca hoje, e `retirado_em` recebe o mesmo carimbo. O motivo gravado diz o dia da rodada e a data de corte. O script recusa banco sem as colunas novas, e é idempotente.
- **Por quê:** é o limite de baixo honesto — a caixa não saiu antes de ir pro canto, e a hora real da retirada não existe. É a regra de todo script de passivo (R-COR-04).
- **Exceções:** essas caixas entram em "Peças adiantadas" nas datas do bipe.
- **Teste que trava:** `teste_saida.js`.
- **Status:** aplicado em produção em 26/09/2026 (saída #1, 399 caixas) · o canto foi conferido vazio pelo dono. O canto voltou a encher (281 caixas de 05/10 a 22/10/2026, a saída do caminhão deixou de ser fechada) e o `--ate` entrou para a segunda rodada.

### R-PAS-02 · O passivo das caixas nunca conferidas exige data de corte de quem viu sair, e dá a baixa
- **Regra:** `node fechar_saida_passivo.js --nao-bipadas --ate AAAA-MM-DD` (simula) e `--aplicar` (com `await db.backup()` antes) gravam, numa transação, uma saída `tipo='passivo'` e, em cada caixa, `carregado`, `saida_id` e `saiu_por` pela modalidade. A data é **obrigatória**, no formato, e **no máximo ontem** (desde 19/11/2026). O carimbo é o dia do despacho às 15:00, nunca antes do dia da impressão nem do próprio `embalado_em`; sem despacho lido, vale o dia da impressão. `retirado_em` só na coleta; `conferido_em` e `conferido_por` ficam vazios. A modalidade não se mexe. **Desde 19/11/2026 a caixa que nunca baixou recebe a baixa** pelo `baixa_dominio.baixar`: −1 por persiana, uma linha no livro por SKU (tipo `conferencia`, com o motivo do passivo), sob medida não move saldo, e `baixado_em` recebe o **carimbo de saída**, nunca a hora da rodada. A que já tinha baixado só fecha. A simulação mostra, por SKU, as peças, o saldo antes e depois e o livre (que não muda), e marca o que fica negativo. **Com `--ja-ajustado SKU1,SKU2` (28/12/2026)**, a peça do SKU **nomeado** que teve **ajuste para baixo depois da impressão** da caixa não baixa de novo: a caixa fecha, o saldo fica como está e a peça deixa de estar reservada (o livre sobe); o nomeado fora do cadastro também só fecha. **A contagem do Inventário não dispensa a baixa**: ela compara com o livre (R-EST-17) e o saldo que deixa já soma a caixa impressa — por isso só vale o ajuste de depois da última contagem. Ajustes que se anulam também não. Na caixa de várias, cada SKU se decide à parte. A simulação lista os ajustes, com motivo e quem fez, e o livre antes e depois.
- **Por quê:** "etiqueta impressa e sem bipe" também descreve a caixa impressa hoje cedo, que ainda está na pilha. E desde 22/10/2026 a baixa é na conferência: fechar sem baixar deixava o saldo alto para sempre (as 187 caixas de 10/11 a 18/11, spec `LIMPEZA-SAIU-SEM-CONFERENCIA`). O `--ja-ajustado` existe porque em 23/12/2026 o saldo foi acertado pela prateleira com caixas impressas e nunca bipadas já fora: baixá-las levaria o BK150150CINZA de 1 a −9. É opção, e não o padrão: o sistema não sabe se quem ajustou contou a caixa impressa.
- **Exceções:** ficam de fora o despacho depois de hoje, a agência já conferida na área ou no carro, a caixa já ligada a uma saída, a venda cancelada, a caixa de várias com item cancelado (`cancelada_varias=1`, decidida ou não: a simulação conta as duas) e o modo teste. SKU fora do cadastro: a simulação mostra ⛔, e o `--aplicar` recusa sem gravar nada (menos o nomeado no `--ja-ajustado`). O ajuste "Persiana perdida" (R-TRV-04) não conta como acerto do saldo: é o −1 de uma peça sumida. A saída grava só as caixas que fecharam de fato. O saldo negativo fica negativo (R-EST-08). A última linha da simulação não pode ser um comando executável sozinho.
- **Teste que trava:** `teste_saida.js` (o grupo 7, 62 casos).
- **Status:** aplicado em produção em 01/10/2026 (saída #3, 485 caixas), quando ainda não dava baixa. A baixa está no ar e aplicada desde 19/11/2026 (PR #357): a saída #30 (19/11/2026, 17:10) fechou **188 caixas** impressas de 10 a 18/11 (as 187 e a #4581, depois de desfeita a correção #64) e baixou **195 peças** em **23 SKUs** (190 linhas no livro); `SUM(delta) = skus.estoque` em todos os SKUs, e a simulação seguinte deu "Nada a fechar".

---

## O que ainda não tem teste nesta área

R-PIL-05 (as listas da pilha
nascem recolhidas), a exceção da R-SEG-01 (a viagem e as sobras não travam por
"quem imprimiu") e R-VIA-05 (a foto da viagem sem `capture`).

## O que NÃO fazer

> Vieram do CLAUDE.md §15 sem alteração, na ordem em que estavam. As
> referências entre parênteses (§N) apontam para a seção do CLAUDE.md onde
> a regra morava, hoje em cartão neste arquivo ou na história da área.

- ❌ ~~Fazer a marcação "Motorista recusou" mexer no saldo~~ — desde 22/10/2026
  quem devolve é o ↩ Sobrou, com o bipe do SKU de cada persiana (R-REC-01)
- ❌ Devolver a sobra sem o bipe do SKU de TODAS as persianas, ou deixar quem
  conferiu a caixa marcar a sobra dela (R-REC-01, R-REC-04)
- ❌ Marcar como `cancelada_varias` a caixa de várias que sobrou inteira: ela
  volta por peça (R-REC-03)
- ❌ Fazer a reimpressão gravar `impresso_por`: o bipe 1 é a PRIMEIRA
  impressão, e papel repetido não é outra contagem (§8-B, fase 1 da saída)
- ❌ Voltar a esconder os SKUs da caixa de várias no Carregamento, ou mostrar só
  o `lote.codigo` na linha dela: a lista aparece desde 05/10/2026, por decisão
  do dono, e a trava é o bipe de cada peça (§8-B)
- ❌ Escrever uma segunda régua de "caixa de várias" no Carregamento: é o
  `VARIAS()` do `carga.js` (§8-B, CARREGAMENTO F2)
- ❌ Colar cópia da etiqueta de SKU por fora da caixa: são as do saco de cada
  persiana, e cópia não prova que a persiana entrou (§8-B, P6)
- ❌ Deixar quem imprimiu conferir no Carregamento — desde 01/10/2026 o bipe da
  área e do canto RECUSA (§8-B, CARREGAMENTO-SEGUNDA-PESSOA)
- ❌ Criar porta de liberação para quem imprimiu conferir, nem para o Admin
  Geral: o cruzamento é automático por decisão do dono, e liberação vira rotina (§8-B)
- ❌ Contar como "mesma pessoa" a caixa sem um dos dois nomes: vazio igual a
  vazio é não saber quem fez, e vai para "sem registro" (§8-B)
- ❌ Deixar a pilha esquecer a caixa impressa ontem e não conferida, ou somá-la
  na conta de hoje — ela vai à parte, em cima (§8-B, armadilha #9)
- ❌ Abrir por padrão a lista da pilha enquanto o bipe for um só: são as mesmas
  caixas das listas do carro e da coleta, e a tela diria tudo duas vezes (§8-B)
- ❌ Fazer `saiu_por` reescrever `lote.modalidade`, ou o contrário: a etiqueta
  diz uma coisa, a saída diz outra, e as duas são verdade (§8-B, #21)
- ❌ Voltar a fechar a coleta comparando o canto INTEIRO com o motorista: um dia
  sem fechar estraga todos os seguintes. É uma saída por caminhão (§8-B, fase 3)
- ❌ Fechar a saída do caminhão sem o passo das sobras: "não ficou nada" é
  resposta, e o silêncio não é (§8-B, fase 3)
- ❌ Fazer o bipe da saída querer dizer "foi no caminhão" para caixa fora da
  conta: o bipe só diz SOBROU, e a troca de porta é por botão (§8-B, fase 3)
- ❌ Gravar quem fechou a saída como conferente da caixa que foi no caminhão sem
  ninguém bipar: ela sai SEM conferência, com linha própria na pilha (§8-B)
- ❌ Misturar a caixa que foi sem conferência com "sem registro" na pilha: lá é
  não saber quem fez, aqui se sabe que ninguém conferiu (§8-B)
- ❌ Pôr a agência conferida na conta do caminhão: ela fica na área, e cada
  caminhão obrigaria a bipar dezenas de "sobras" (§8-B, fases 3 e 4, D2)
- ❌ Deixar o bipe da ÁREA pôr a caixa de agência no carro: desde a fase 4 são
  dois bipes, e o do carro só aceita caixa conferida (§8-B, fase 4, D1)
- ❌ Aceitar no carro caixa não conferida na área, ou recusar sem dizer o que
  fazer — a recusa manda conferir e voltar (§8-B, fase 4)
- ❌ Deixar a caixa de coleta que está no carro aparecer no canto ou na conta do
  caminhão: ela está no carro (`saida_id` da viagem) (§8-B, fase 4)
- ❌ Pôr `capture` no campo da foto da viagem: a foto vem da GALERIA do celular
  do motorista, tirada no balcão (§8-B, fase 4, D3)
- ❌ Deixar o "No carro" do topo e a viagem dizerem números diferentes: a de
  coleta que entrou no carro conta nos dois (§8-B, fase 4)
- ❌ Contar no "No carro" a caixa de agência que saiu pelo caminhão
  (`saiu_por='coleta'`): o carro fecharia com uma a menos (§8-B, fase 3)
- ❌ Contar como adiantada a caixa de coleta que só foi pro canto: a saída da
  coleta é o caminhão levando (`retirado_em`), e o bipe não é saída (§8-B)
- ❌ Escrever uma segunda conta de "saiu adiantado", ou contar caixa em vez de
  peça: é o `saidasAdiantadas` do `carga.js`, e a caixa de várias conta N (§8-B)
- ❌ Pôr a caixa de coleta na lista ou no contador do carro, ou somar a coleta
  no relógio de despacho — são duas portas de saída, e `carga.js` é o dono
  único de "isto é coleta?" (§8-B, armadilha #21)
- ❌ Tratar `modalidade=NULL` como coleta: sem dado é agência, que é o que
  sempre existiu (§8-B)
- ❌ Afrouxar o `modalidadeDespacho()` para "parecido com coleta" passar como
  coleta — formato que o sistema não conhece vai para Bloqueados e a gestão
  decide, por regra do dono (§8-B, armadilha #21)
- ❌ Deixar cadastro de SKU soltar volume retido por `modalidade:` — cadastro
  não responde por onde a caixa sai (§8-B)
- ❌ Fechar a coleta sem a foto da tela do motorista, ou com número diferente
  sem `confirmar` e sem registro — a foto é a prova, e a divergência é a
  única chance de achar a caixa (§8-B)
