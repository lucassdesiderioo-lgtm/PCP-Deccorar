# CONTAGEM-DA-BANCADA — contar a mesa da Embalagem por SKU, com aprovação

> **STATUS — 30/12/2026: APROVADA PELO DONO** (*"Aprovo, pode seguir"*) · **construída
> e no ar desde 30/12/2026** (PR #429; ainda não provada com dado real: a primeira contagem
> da mesa aprovada) · `teste_contagem_bancada.js` (85) e `teste_bancada_tela.js`
> (62) · cartão R-BAN-04 em `docs/regras/estoque.md`; linha em `docs/DECISOES.md`.
> Tipo: `REGRA` · risco 🔴 (mexe na fila da Embalagem e no schema; **não mexe em
> saldo**) · uma fase só.
>
> Já respondido pelo dono em 30/12/2026:
> 1. a peça a mais entra na lista com a aprovação do Supervisor ou do Admin — *"sim"*;
> 2. digita-se a quantidade de tudo, e as numeradas se bipam só no SKU que não
>    bater — *"ok"*;
> 3. substitui a conferência por bipe da mesa da Embalagem — *"sim"*. A do carrinho
>    da Revisão (101) fica como está.
>
> Os três pontos do §8 foram aprovados como recomendados.
>
> **O que mudou na construção** (vale o que está aqui):
> - a contagem tem dono próprio, `contagem_bancada.js`; o `bancada_conferencia.js` fica
>   com o carrinho da 101 e com a decisão da conferência antiga que esperava no deploy;
> - **só reconta o SKU que não bateu**: a lista que mudou num SKU que bateu não pede nada;
> - a peça que alguém está embalando se conta **junto**; se o SKU não bate e havia peça
>   na mão ao digitar ou ao terminar, reconta — só ele: o resto segue para a aprovação;
> - o bipe das numeradas é pedido em todo SKU que já teve etiqueta numerada, e não só no
>   que tem numerada na lista: a já embalada contada por engano aparece ali;
> - a 401 avisa quando houve revisão do SKU depois da contagem (a peça a mais pode ter
>   sido levada à Revisão nesse meio, e entraria duas vezes);
> - o Supervisor não manda recontar com uma contagem nova já aberta: ela substitui a dele;
> - **③ REVISÃO (três rodadas e as telas abertas):** a contagem dava erro no banco de
>   verdade (a tabela de SKUs não tem a coluna `ativo`); a numerada esquecida no bipe virava
>   "sem número" calada (agora a pessoa confirma quantas são); o bipe depois do + somava mais
>   um; quantidade e bipe colados perdiam os dois; número impossível ou perdido pela rede
>   trava o "Terminei"; o desfazer da 205 dobrava a peça que a contagem já tinha devolvido;
> - **fica só como aviso** (regra 10): a numerada nunca revisada declarada "sem número" e
>   aprovada entra na lista. A 401 avisa em vermelho; travar recusaria a peça sem número
>   de verdade.

---

## 1. O problema

A lista da Embalagem (a peça revisada esperando embalar) é o que a Revisão desconta
do que ainda falta fazer. Lista maior que a mesa: a Revisão pede a menos e ninguém
produz. Lista menor: a peça existe e a bancada não consegue embalar.

O dono, 30/12/2026: *"o ponto central é a lista da embalagem estar coerente com o que
de fato tem … preciso fazer com que apareça toda a lista de SKU que trabalhamos e
lançar a quantidade de cada uma que tem, e o admin ou supervisor aprovar"*.

A conferência de hoje (R-BAN-01, `PRODUCAO-MAPA-E-MOTOR` §15) só **tira** o que não
existe: mostra só o SKU que já está na lista, recusa quantidade maior que a dela,
exige bipar toda numerada e, com uma esperando decisão, não deixa começar outra.

## 2. Como fica para quem usa

**Contar (102 Embalagem, botão "Contar a bancada")**
1. Aparecem todos os SKUs de persiana ativos, por medida e cor, com busca. O bipe de um
   SKU leva ao campo dele.
2. A pessoa digita quantas há na mesa. **A tela não mostra o número do sistema.** O que
   foi digitado fica gravado: fechar a janela não perde a contagem.
3. No "Terminei", a tela diz *"N SKUs em branco contam como zero"* e pede a confirmação.
4. Só no SKU que tem peça numerada e não bateu, a tela pede para bipar as numeradas
   dele, sem dizer quantas o sistema tem.
5. Tudo batendo, fecha sozinha. Senão, vai para aprovação.

**Aprovar (401 Planejamento, aba Etiquetas da produção, "Correções da bancada")**

| SKU | No sistema | Contado | Ao aprovar |
|---|---|---|---|
| BK140140BEGE | 5 | 3 | saem 2 |
| BK160160CINZA | 0 | 2 | entram 2 |

Só aparece o SKU com diferença. Em cada um: **Aprovar** ou **Recontar**; e "Aprovar
todos". O motivo é obrigatório. O que foi mandado recontar volta para a 102, só ele.

## 3. As regras

| # | Regra |
|---|---|
| 1 | **O que se conta:** a peça que está na mesa esperando embalar. A já embalada, a com defeito que voltou à Revisão e a que ainda não foi revisada não se contam |
| 2 | **Os SKUs da tela:** persiana ativa da medida padrão. Qualquer outro SKU que esteja na lista (sob medida, inativo) aparece também: nada vira zero sem ter sido mostrado |
| 3 | **Contagem cega:** o servidor não manda à 102 a quantidade do sistema, nem no JSON |
| 4 | **Aplica-se a diferença**, e não o número contado: contado − lista na hora em que o SKU foi digitado. O que andou depois não se perde |
| 5 | **Mexeu durante a contagem:** se a lista de um SKU mudou entre digitar e o "Terminei", só ele se reconta. A peça que alguém está embalando naquela hora também conta como "mexeu" |
| 6 | **Quem contou não aprova**, nem o Admin Geral (pelo id do login) |
| 7 | **Peça a menos, sem número:** sai a linha mais antiga. A reservada por quem embala não sai, e a tela diz |
| 8 | **Peça a menos, numerada:** sai exatamente a que não foi bipada, e fica `retirada`; se aparecer, revisa-se de novo |
| 9 | **Peça a mais, sem número:** ao aprovar, entra na lista como reposição e não abate a ordem do dia (o precedente de 04/11/2026). Fica gravado de qual contagem veio e quem aprovou |
| 10 | **Peça a mais, numerada:** entra se ela já foi revisada. A que o sistema sabe que nunca foi revisada vai para a Revisão (§8, ponto 1). A já embalada nunca entra: somaria +2 |
| 11 | **O estoque não se mexe.** O +1 continua sendo do último bipe da embalagem |
| 12 | **Não trava ninguém:** embalar e revisar seguem durante a contagem |

⚠️ **Muda a R-EMB-02** (*"só embala se veio da Revisão, sem exceção"*): passa a ter uma
exceção, a peça sem número que entrou por contagem aprovada. O sistema não tem como
provar que ela foi revisada; quem aprova responde por isso, e a tela diz: *"Confira se
esta peça foi revisada"*.

## 4. O que não muda

A conferência do carrinho da Revisão (101), a prioridade e a reserva da 102, o "Tirar da
fila" da 205, o Inventário (que conta a prateleira, e não a mesa) e a trava da 201. As
contas da 101 e da 201 também não: elas leem a lista corrigida.

## 5. Por dentro

- `bancada_conferencia.js` continua o dono único: o local `embalagem` passa a ser por
  quantidade, o `revisao` fica por bipe.
- Schema: a contagem por SKU (contado, a lista na hora, a decisão, quem e quando) e
  `fila.contagem_id`, no `CREATE` e no `ALTER` guardado (§17).
- A numerada a mais volta ligada à revisão que ela já tem (`fila.revisao_id`), que é por
  onde a Embalagem a reconhece.
- Aprovar é uma transação só, com a cópia de cada linha que saiu.
- **No dia do deploy:** a conferência antiga da Embalagem ainda aberta é cancelada, e a
  que espera decisão continua decidível na 401. O tablet com a página antiga recebe
  "recarregue a página".

## 6. Onde mora

| Função | Tela | Módulo | Bloco | Liga-se a |
|---|---|---|---|---|
| Contar a bancada (no lugar de "Conferir a bancada") | 102 | Produção | Medida padrão | 101, 401 |
| Aprovar a contagem (o bloco que já existe) | 401, aba Etiquetas da produção | Planejamento | Medida padrão | 102, 204 (a pendência que já existe) |

Nenhuma tela, aba ou módulo novo.

## 7. Alçada

Telas novas: nenhuma. Ações novas: nenhuma. Setores novos: nenhum.
Contar é `embalagem.executar`. Aprovar é `producao.corrigir` (Supervisor, sensível).
⚠️ Essa chave nasceu só para o Admin Geral: **os Supervisores só aprovam depois que o
dono a marcar na tela de Acessos** (901).

## 8. O que o dono decidiu na aprovação (30/12/2026, como recomendado)

1. **A numerada que nunca passou pela Revisão** entra com a aprovação, ou vai para a
   Revisão? Recomendação: **vai para a Revisão**. Ali não há dúvida, o sistema sabe.
2. **Uma contagem nova com outra esperando aprovação:** recomendação, **a nova
   substitui a antiga**, que fica no histórico como "substituída". Hoje a que espera
   impede a seguinte.
3. **De quanto em quanto tempo contar?** Recomendação: **todo dia, no começo do turno,
   só com o aviso** no botão ("última há 2 dias"), sem travar.

## 9. Como testar

`teste_bancada_conferencia.js` ganha a contagem; escritos **antes** do código:
todos os SKUs aparecem · o número do sistema não viaja · em branco conta zero só depois
de confirmar · a diferença se aplica mesmo com embalagem no meio · o SKU que mexeu se
reconta · quem contou não aprova · a menos sai a mais antiga, e nunca a reservada · a
numerada certa sai · a mais entra e embala · a embalada não entra · `SUM(delta) =
skus.estoque` e o saldo iguais antes e depois · duas aprovações não aplicam duas vezes ·
sem login, 401. `teste_bancada_tela.js`: o digitado sobrevive ao redesenho, e a 102 cabe
no iPad deitado e em pé. E `teste_montagem.js` e `teste_revisao_tela_unica.js`.

**Prova na fábrica:** contar a mesa, aprovar, e a fila da 102 ficar igual à mesa.
