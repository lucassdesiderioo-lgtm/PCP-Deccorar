/* prioridade_dia.js — DONO ÚNICO de "o que é prioridade da fábrica agora"
 * (spec PRIORIDADE-PROXIMA-SAIDA, decisão do dono de 26/11/2026).
 *
 * A fábrica sobe o PDF do dia seguinte no fim do dia anterior (na sexta, o da
 * segunda). A venda que vence até a PRÓXIMA SAÍDA vira prioridade assim que o
 * PDF dela sobe, e não à meia-noite — e não importa o dia em que o PDF subiu.
 *
 *   PRÓXIMA SAÍDA  o próximo dia de coleta depois de hoje: segunda a sexta (não
 *                  há coleta no sábado, decisão do dono), pulando o dia que a 206
 *                  marca "sem coleta" (`saida_dia.sem_coleta`).
 *   PRIORIDADE     a venda já no sistema (o PDF subiu), sem etiqueta impressa
 *                  (`estagio='pendente'`), com SKU lido, que vence até a próxima
 *                  saída — e a atrasada e a sem data lida, como sempre.
 *   HOJE e PRÓXIMA dentro da prioridade, a que vence hoje (ou já venceu, ou não
 *                  tem data) é "hoje", a régua do `fila_dia.js`; o resto é a
 *                  "próxima saída". Hoje fica em cima e usa o livre primeiro.
 *
 * ⚠️ O `fila_dia.js` NÃO MUDOU e continua sendo "trabalho de IMPRESSÃO de hoje":
 * a lista "Faltam imprimir" da 201, a trava da 201, o fechar vencidos e as
 * barras da 202. Isto aqui é a prioridade da PRODUÇÃO e da EMBALAGEM, e a tarja
 * "sem estoque" da 201.
 * ⚠️ NENHUMA CONTA DE LIVRE AQUI (#12): o livre é do `baixa_dominio`.
 */
'use strict';
const { VARIAS } = require('./carga');

const DSEM = ['dom','seg','ter','qua','qui','sex','sab'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const up = s => String(s == null ? '' : s).trim().toUpperCase();

function hoje(db){ return db.prepare("SELECT date('now','localtime') d").get().d; }
function addDias(iso, n){
  const m = String(iso).match(ISO);
  const d = new Date(+m[1], +m[2]-1, +m[3]); d.setDate(d.getDate() + n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function diaSemana(iso){ const m = String(iso).match(ISO); return new Date(+m[1], +m[2]-1, +m[3]).getDay(); }

/* O dia marcado "sem coleta" na 206. Banco sem a tabela (um script, um teste):
   nenhum dia é sem coleta. */
function semColeta(db, d){
  try{ const r = db.prepare('SELECT sem_coleta FROM saida_dia WHERE data=?').get(d); return !!(r && r.sem_coleta); }
  catch(e){ return false; }
}

/* `d` é dia de coleta? Segunda a sexta, sem o "sem coleta" da 206. */
function ehDiaDeColeta(db, d){
  const w = diaSemana(d);
  return w !== 0 && w !== 6 && !semColeta(db, d);
}

/* O próximo dia de coleta depois de `h` (hoje, se não vier). Três semanas sem
   coleta nenhuma não existem; se existirem, vale o dia seguinte. */
function proximaSaida(db, h){
  h = h || hoje(db);
  let d = h;
  for(let i = 0; i < 21; i++){
    d = addDias(d, 1);
    if(ehDiaDeColeta(db, d)) return d;
  }
  return addDias(h, 1);
}

/* O último dia de coleta ANTES de `h` (COLETA-ATRASADAS-NA-201, decisão A,
   21/12/2026): na segunda, a sexta. A venda sem coleta marcada e sem data que
   subiu antes dele já perdeu uma coleta, e é atrasada; a que subiu nele (a do
   dia seguinte, subida na sexta para a segunda) é de hoje. */
function saidaAnterior(db, h){
  h = h || hoje(db);
  let d = h;
  for(let i = 0; i < 21; i++){
    d = addDias(d, -1);
    if(ehDiaDeColeta(db, d)) return d;
  }
  return addDias(h, -1);
}

/* "amanhã" ou "seg 30/11", para o cartão. */
function rotulo(db, d, h){
  h = h || hoje(db);
  if(d === addDias(h, 1)) return 'amanhã';
  const m = String(d).match(ISO);
  return m ? DSEM[diaSemana(d)] + ' ' + m[3] + '/' + m[2] : String(d);
}

/* A condição SQL sobre `lote` (com apelido, se houver). A data entra escrita
   porque é a mesma conta para todo o SELECT; ela é conferida antes. */
function regua(alias, ate){
  if(!ISO.test(String(ate))) throw new Error('prioridade_dia: data da próxima saída inválida: ' + ate);
  const p = alias ? alias + '.' : '';
  return `${p}estagio='pendente' AND ${p}codigo IS NOT NULL AND `
       + `(${p}despachar_em IS NULL OR ${p}despachar_em<='${ate}')`;
}

/* Peças que a prioridade pede, por SKU (maiúscula), separadas em `hoje` e
   `proxima`: a venda comum vale 1; a caixa de várias vale o `qtd` de cada item
   (a régua do `tarja_estoque.pedidoHoje`). */
function pedido(db){
  const h = hoje(db), ate = proximaSaida(db, h);
  const m = new Map();
  const soma = (c, quando, n) => {
    const k = up(c), o = m.get(k) || { hoje:0, proxima:0 };
    o[quando] += n; m.set(k, o);
  };
  const QUANDO = `CASE WHEN l.despachar_em IS NULL OR l.despachar_em<=date('now','localtime') THEN 'hoje' ELSE 'proxima' END`;
  for(const r of db.prepare(`SELECT l.codigo c, ${QUANDO} q, COUNT(*) n FROM lote l
      WHERE ${regua('l', ate)} AND NOT COALESCE(${VARIAS('l')},0) GROUP BY UPPER(l.codigo), q`).all()) soma(r.c, r.q, r.n);
  for(const r of db.prepare(`SELECT i.codigo c, ${QUANDO} q, SUM(MAX(1, COALESCE(i.qtd,1))) n
      FROM lote_item i JOIN lote l ON l.id=i.lote_id
      WHERE ${regua('l', ate)} AND ${VARIAS('l')} GROUP BY UPPER(i.codigo), q`).all()) soma(r.c, r.q, r.n);
  m.ate = ate; m.hoje = h; m.rotulo = rotulo(db, ate, h);
  return m;
}

/* ── O PEDIDO POR GRUPO, NA ORDEM DA 201 (EMBALAGEM-ORDEM-DAS-COLETAS, 18/12/2026)
   A mesma prioridade do `pedido`, separada nos grupos em que a 201 desenha a
   fila e imprime: atrasada → cada coleta de HOJE pelo horário (a ordem do
   `coleta_horario.blocos`) → coleta sem horário marcado → agência → a próxima
   saída. A soma dos grupos de um SKU é o `pedido` dele (hoje = os quatro
   primeiros, próxima = o último): a conta não muda, só se divide.
   ⚠️ O GRUPO É O DA TELA DA 201, e não uma régua nova: atrasada é a de despacho
   antes de hoje (a venda sem data vai para a porta dela, como lá), a coleta é a
   marca do upload que vale hoje (`horario_id` numa coleta dos blocos), a
   modalidade é a do `carga.COLETA`. Banco sem as colunas (um teste, um script):
   tudo de hoje é agência, e sem os blocos não há coleta com horário.
   ⚠️ A VENDA SEM DATA LIDA VEM À PARTE (`semData`, ③ REVISÃO): ela aparece no
   grupo da porta dela, mas o bipe da 201 (`fila_dia.ORDEM_BIPE`, despachar_em
   vazio primeiro) a imprime antes de todas e gasta a peça livre nela. Quem
   reparte o livre tem que saber disso. */
function pedidoPorGrupo(db){
  const h = hoje(db), ate = proximaSaida(db, h);
  let cols;
  try{ cols = new Set(db.prepare("SELECT name FROM pragma_table_info('lote')").all().map(r => r.name)); }
  catch(e){ cols = new Set(); }
  const MOD = cols.has('modalidade') ? `CASE WHEN ${require('./carga').COLETA('l')} THEN 'coleta' ELSE 'agencia' END` : `'agencia'`;
  const HOR = cols.has('horario_id') ? 'l.horario_id' : 'NULL';
  let blocos = [];
  try{ blocos = require('./coleta_horario').blocos(db).coletas || []; }catch(e){ blocos = []; }
  const ids = new Map(blocos.map((b, i) => [b.id, i]));
  const grupos = [{ chave:'atrasada', tipo:'atrasada' }]
    .concat(blocos.map(b => ({ chave:'coleta:' + b.id, tipo:'coleta', id:b.id, inicio:b.inicio, fim:b.fim,
      passou:b.estado === 'passou', da_vez:!!b.da_vez })))
    .concat([{ chave:'coleta_sem', tipo:'coleta_sem' }, { chave:'agencia', tipo:'agencia' },
      { chave:'proxima', tipo:'proxima', data:ate, rotulo:rotulo(db, ate, h) }]);
  /* A ATRASADA É A DA 201 (fila_dia.ATRASADA, R-SEQ-05, 29/12/2026): a venda
     marcada numa coleta de hoje é dessa coleta, mesmo de prazo vencido; a de
     coleta de dia anterior, ou subida antes do último dia de coleta, sem data,
     é atrasada; a agência só pela data. Banco sem as colunas: a régua de antes. */
  const regra201 = cols.has('modalidade') && cols.has('horario_id') && cols.has('data');
  const ATR = regra201 ? `CASE WHEN ${require('./fila_dia').ATRASADA('l', saidaAnterior(db, h))} THEN 1 ELSE 0 END` : '0';
  const chaveDe = r => {
    if(r.desp && r.desp > h) return 'proxima';
    if(r.mod === 'coleta' && ids.has(r.hor)) return 'coleta:' + r.hor;
    if(regra201 ? r.atr : (r.desp && r.desp < h)) return 'atrasada';
    if(r.mod === 'coleta') return 'coleta_sem';
    return 'agencia';
  };
  const porSku = new Map(), semData = new Map();
  const soma = (c, r, n) => {
    const u = up(c), k = chaveDe(r);
    for(const [mapa, conta] of [[porSku, true], [semData, !r.desp]]){
      if(!conta) continue;
      let m = mapa.get(u); if(!m){ m = new Map(); mapa.set(u, m); }
      m.set(k, (m.get(k) || 0) + n);
    }
  };
  const CAMPOS = `l.despachar_em desp, ${MOD} mod, ${HOR} hor, ${ATR} atr`;
  for(const r of db.prepare(`SELECT l.codigo c, ${CAMPOS}, COUNT(*) n FROM lote l
      WHERE ${regua('l', ate)} AND NOT COALESCE(${VARIAS('l')},0) GROUP BY UPPER(l.codigo), desp, mod, hor, atr`).all()) soma(r.c, r, r.n);
  for(const r of db.prepare(`SELECT i.codigo c, ${CAMPOS}, SUM(MAX(1, COALESCE(i.qtd,1))) n
      FROM lote_item i JOIN lote l ON l.id=i.lote_id
      WHERE ${regua('l', ate)} AND ${VARIAS('l')} GROUP BY UPPER(i.codigo), desp, mod, hor, atr`).all()) soma(r.c, r, r.n);
  return { grupos, porSku, semData, ate, hoje:h };
}

/* A FALTA DE UM SKU EM CADA GRUPO DA 201, dona unica desde 29/12/2026 (a 101, a
   107, a 108, a 110 e a 102 leem daqui: "um ritmo so"). O livre vai primeiro a
   venda sem data (o bipe da 201 a imprime antes), depois aos grupos de cima para
   baixo. Devolve [{ g, falta }] so com o que falta. */
function faltaPorGrupo(PG, codigo, estoque){
  const m = PG.porSku.get(up(codigo)), sd = PG.semData.get(up(codigo)) || new Map();
  if(!m) return [];
  let livre = Math.max(0, estoque || 0);
  const partes = PG.grupos.map(g => ({ g, n:m.get(g.chave) || 0, sem:sd.get(g.chave) || 0 }));
  const cob = partes.map(x => { const c = Math.min(livre, x.sem); livre -= c; return c; });
  return partes.map((x, i) => { const c = cob[i] + Math.min(livre, x.n - cob[i]); livre -= c - cob[i];
    return { g:x.g, falta:x.n - c }; }).filter(x => x.falta > 0);
}
/* Tirar `q` pecas prontas, de cima para baixo, de [{ chave, n }]. */
function abater(partes, q){
  let resto = Math.max(0, q || 0);
  return partes.map(x => { const t = Math.min(resto, x.n); resto -= t; return Object.assign({}, x, { n:x.n - t }); }).filter(x => x.n > 0);
}

module.exports = { faltaPorGrupo, abater, ehDiaDeColeta, proximaSaida, saidaAnterior, rotulo, regua, pedido, pedidoPorGrupo, addDias, hoje };
