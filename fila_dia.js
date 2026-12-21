/* QUAL VOLUME E TRABALHO DE HOJE.
 *
 * Dono unico da pergunta. A tela de Etiqueta de Venda faz essa pergunta duas
 * vezes por caminhos diferentes: a lista "Faltam imprimir" mostra o que falta,
 * e o bipe do SKU procura qual volume imprimir. Se as duas usarem reguas
 * diferentes, a lista cobra um volume que o leitor nao acha — e o operador fica
 * bipando um codigo que a tela diz que existe. Pior que a fila errada.
 *
 * A REGRA: manda a data de despacho carimbada na etiqueta pelo Mercado Livre
 * ("Despachar: qua 26/ago"), nao o dia em que o PDF foi subido. Um lote traz
 * volumes de varias datas ao mesmo tempo — no PDF de 25/08 as 14 etiquetas
 * tinham cinco datas diferentes, so 6 para o dia seguinte.
 *
 * Entram tres casos:
 *   - vence hoje                  o trabalho do dia
 *   - ja venceu                   atraso tem que gritar, nao sumir da tela
 *   - sem data lida (NULL)        volume invisivel e pior que volume cedo demais
 *
 * E NAO ha filtro por `data` (o dia da importacao): um volume que entrou ontem
 * e vence hoje e trabalho de hoje — e era justamente ele que desaparecia.
 */

/* Condicao SQL sobre a tabela `lote`. Sem parametros de proposito: data
   resolvida pelo proprio SQLite, no fuso local, para nao depender do relogio
   do processo Node. */
const VENCE_HOJE = "(despachar_em IS NULL OR despachar_em<=date('now','localtime'))";

/* A MESMA REGRA QUANDO A CONSULTA TEM JOIN e a coluna precisa de apelido.
   Existe para ninguem ser tentado a reescrever a condicao a mao — ou pior, a
   remendar a string com replace, que quebraria calado no dia em que a regra
   mudasse. Chame filaDoDia('l') e recebe a clausula inteira ja qualificada. */
function filaDoDia(alias){
  const p = alias ? alias+'.' : '';
  return `${p}estagio='pendente' AND ${p}codigo IS NOT NULL AND `
       + `(${p}despachar_em IS NULL OR ${p}despachar_em<=date('now','localtime'))`;
}

/* O volume mais urgente primeiro: o que ja venceu na frente, depois por data,
   e o id so desempata. Sem isso o bipe pegaria "o de menor id", que pode ser um
   volume de prazo folgado enquanto um atrasado espera. NULLS first e o que o
   SQLite ja faz em ORDER BY ASC, e e o certo aqui: data desconhecida se trata
   como urgente. */
const ORDEM_URGENCIA = "despachar_em ASC, id ASC";

/* A VENDA ATRASADA (COLETA-ATRASADAS-NA-201, R-SEQ-05, 21/12/2026). Dona
   única da pergunta "esta venda já perdeu a saída dela?", para a 201 (os
   blocos, a lista, a caixa de várias) e o bipe. Três casos, nesta ordem:
   - a data de despacho da etiqueta existe: ela manda (venceu antes de hoje);
   - sem data, marcada numa coleta: a coleta é de um dia anterior (tirada ou não);
   - sem data e sem coleta marcada (ou marcada numa coleta que não existe mais
     no banco): subiu antes do último dia de coleta antes de hoje (`anterior`,
     do `prioridade_dia.saidaAnterior` — decisão A do dono).
   `anterior` entra escrito no SQL, e por isso é conferido. */
const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;
function conferirDia(d){
  if(!ISO_DIA.test(String(d))) throw new Error('fila_dia: dia inválido: ' + d);
  return d;
}
/* ⚠️ ③ REVISÃO (21/12/2026), duas exceções que vêm ANTES:
   - a venda marcada numa coleta de HOJE (de pé) é dessa coleta, mesmo com o
     prazo do ML vencido: alguém a marcou para o caminhão de hoje, e a 201 a
     mostra no bloco dela com o "fora do prazo" da data. Sem isso a coleta
     aparecia "entregue" com venda sem etiqueta, e a faixa da próxima coleta
     dizia outro número (#12);
   - a AGÊNCIA fica como estava (decisão do dono): atrasada só pela data. */
function ATRASADA(alias, anterior){
  const p = alias ? alias+'.' : '', a = conferirDia(anterior);
  const COLETA = require('./carga').COLETA(alias);
  const dataCol = `(SELECT h.data FROM saida_horario h WHERE h.id=${p}horario_id)`;
  const hojeCol = `(SELECT 1 FROM saida_horario h WHERE h.id=${p}horario_id AND h.removido_em IS NULL
      AND h.tipo='coleta' AND h.data=date('now','localtime'))`;
  return `(CASE WHEN ${COLETA} AND ${hojeCol} IS NOT NULL THEN 0
    WHEN ${p}despachar_em IS NOT NULL THEN ${p}despachar_em<date('now','localtime')
    WHEN NOT (${COLETA}) THEN 0
    WHEN ${dataCol} IS NOT NULL THEN ${dataCol}<date('now','localtime')
    ELSE COALESCE(${p}data,'')<'${a}' END)`;
}
/* De onde a atrasada veio, como chave do grupo na tela: o prazo do ML que
   venceu ('p:AAAA-MM-DD'), a coleta em que foi marcada ('h:<id>') ou o dia em
   que subiu sem coleta ('d:AAAA-MM-DD'). Só tem sentido na atrasada. */
function ORIGEM(alias){
  const p = alias ? alias+'.' : '';
  return `(CASE WHEN ${p}despachar_em IS NOT NULL THEN 'p:'||${p}despachar_em
    WHEN (SELECT h.id FROM saida_horario h WHERE h.id=${p}horario_id) IS NOT NULL THEN 'h:'||${p}horario_id
    ELSE 'd:'||COALESCE(${p}data,'') END)`;
}

/* A ORDEM DO BIPE DA 201 (COLETA-EM-SEQUENCIA, R-SEQ-02, 12/12/2026): a data
   continua mandando primeiro (ORDEM_URGENCIA); dentro da mesma data, a venda da
   coleta de HOJE que começa mais cedo, depois a coleta sem horário marcado, e a
   agência por último. O horário da coleta é o lançado na 206 (`saida_horario`);
   a marca de outro dia ou de coleta tirada conta como "sem horário". */
/* Com `anterior` (COLETA-ATRASADAS-NA-201, decisão B, 21/12/2026), a ATRASADA
   vem antes de tudo, como a tela diz: inclusive a de coleta de dia anterior sem
   data, que antes ia para o fim ("98:00"). Sem `anterior`, a ordem de antes. */
function ORDEM_BIPE(alias, anterior){
  const p = alias ? alias+'.' : '';
  /* só a COLETA atrasada sobe: a agência fica na ordem de antes (decisão do dono) */
  return (anterior ? `CASE WHEN ${require('./carga').COLETA(alias)} AND ${ATRASADA(alias, anterior)} THEN 0 ELSE 1 END ASC, ` : '') + `${p}despachar_em ASC, COALESCE((SELECT h.inicio FROM saida_horario h WHERE h.id=${p}horario_id
      AND h.removido_em IS NULL AND h.data=date('now','localtime')),
    CASE WHEN COALESCE(${p}modalidade,'agencia')='coleta' THEN '98:00' ELSE '99:00' END) ASC, ${p}id ASC`;
}

module.exports = { VENCE_HOJE, ORDEM_URGENCIA, ORDEM_BIPE, ATRASADA, ORIGEM, filaDoDia };
