#!/usr/bin/env node
/* Testes da spec COLETA-EM-SEQUENCIA (12/12/2026) — a 201 trabalha uma coleta
 * de cada vez, e o dia só fecha entregue.
 *
 *   node teste_coleta_sequencia.js
 *
 * O que estes casos travam:
 * - R-SEQ-00: o corte é o início da janela menos o TEMPO DE PREPARAÇÃO, que é
 *   cadastro (1 a 12 h, inteiras ou meias); mudar vale para hoje e os dias
 *   seguintes, e o dia que passou fica com o corte que tinha;
 * - D5: quem sobe o PDF acrescenta a coleta nova (só acrescenta);
 * - R-SEQ-02: os blocos por coleta (a da vez é a primeira não entregue), e o
 *   bipe pega a coleta mais cedo primeiro, avisando quando imprime fora da vez;
 * - R-SEQ-03: a venda do DIA SEGUINTE não imprime com caixa de hoje não
 *   conferida, ou conferida de coleta que já passou e ainda no carrinho; a da
 *   coleta que não passou não trava; a venda de hoje imprime sempre; o "a
 *   coleta não passou" (D6) solta;
 * - D7: a caixa conferida num dia anterior e ainda na fábrica trava a 201
 *   inteira — só a devida a partir do deploy (`seq_desde`).
 */
const Database = require('better-sqlite3');
const fs = require('fs'), os = require('os'), path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-seq-'));
process.env.PCP_DIR = tmp;

let falhas = 0, casos = 0;
const ok = (n, c, extra) => { casos++;
  if(c) console.log('ok      ' + n);
  else { falhas++; console.log('FALHOU  ' + n + (extra ? '   ' + extra : '')); } };

const db = new Database(path.join(tmp, 't.db'));
const RELOGIO = require('./relogio');
const hojeSql = db.prepare("SELECT date('now','localtime') d").get().d;
RELOGIO.fixar(hojeSql + ' 12:00');   // o dia do banco, ao meio-dia
const ontem = db.prepare("SELECT date('now','localtime','-1 day') d").get().d;
const amanha = db.prepare("SELECT date('now','localtime','+1 day') d").get().d;

const rotas = {};
let PODE = new Set();
const app = { get:(p,...h)=>{ rotas['GET '+p]=h[h.length-1]; },
              post:(p,...h)=>{ rotas['POST '+p]=h[h.length-1]; },
              delete:(p,...h)=>{ rotas['DELETE '+p]=h[h.length-1]; },
              use:()=>{}, locals:{ acesso:{ auditar(){}, podePermissao(u,k){ return PODE.has(k); } } } };
db.exec(`CREATE TABLE IF NOT EXISTS modelo (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, nome TEXT,
    exige_medida INTEGER DEFAULT 1, sob_medida INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS skus (codigo TEXT PRIMARY KEY, descricao TEXT DEFAULT '', cor TEXT DEFAULT '',
    estoque INTEGER DEFAULT 0, alvo INTEGER DEFAULT 0, modelo_id INTEGER,
    largura_cm INTEGER, altura_cm INTEGER, cor_codigo TEXT, tecido_codigo TEXT);
  CREATE TABLE IF NOT EXISTS cor (codigo TEXT PRIMARY KEY, nome TEXT); CREATE TABLE IF NOT EXISTS tecido (codigo TEXT PRIMARY KEY, nome TEXT);`);
db.prepare("INSERT INTO skus (codigo,estoque) VALUES ('BK140140BEGE',100),('BK120160CINZA',100),('BK100100BRANCO',100)").run();
require('./estoque_dominio').garantirSchema(db);
require('./exp_route')(app, db);
require('./etq_route')(app, db);
require('./carreg_route')(app, db);
require('./saida_route')(app, db);
require('./carrinho_route')(app, db);
require('./trava_route')(app, db);
require('./coleta_horario_route')(app, db);
const H = require('./coleta_horario'), T = require('./trava_dominio'), FIM = require('./fim_dia');
/* o permDaRota de verdade, num app à parte (o de cima tem acesso de mentira) */
const apAc = { locals:{}, router:{ stack:[] }, get(){}, post(){}, delete(){}, use(){} };
require('./acesso')(apAc, db);
const AC = apAc.locals.acesso;

const chamar = (k, body, usuario, params, query) => new Promise(r => {
  if(!rotas[k]) return r({ __sem_rota:k });
  const res = { _s:200, json:o=>r(Object.assign({__status:res._s}, o)), status(s){ res._s=s; return res; },
                send:o=>r({ __send:o, __status:res._s }), setHeader(){}, set(){}, type(){ return res; } };
  try{ rotas[k]({ body:body||{}, params:params||{}, query:query||{}, headers:{}, usuario:usuario||null }, res); }
  catch(e){ r({ __erro:e.message }); }
});
const ANA = {id:1,nome:'Ana'};
const pdf = path.join(tmp, 'lote.pdf'); fs.writeFileSync(pdf, '%PDF-1.4 fake');
let n = 0;
const ins = (o) => { n++;
  return db.prepare(`INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id,
      embalado_em,conferido_em,carrinho,srcfile,labelPage) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`)
    .run(o.sku||'BK140140BEGE', 'Cli'+n, String(7000+n), 'P'+n, JSON.stringify(['P'+n]), o.estagio||'pendente', hojeSql,
         o.despacho===undefined ? hojeSql : o.despacho, o.mod||'coleta', o.horario||null,
         o.impresso===undefined ? (o.estagio && o.estagio!=='pendente' ? hojeSql+' 08:00:00' : null) : o.impresso,
         o.conferido||null, o.carrinho||null, pdf).lastInsertRowid;
};
const limparLote = () => db.prepare('DELETE FROM lote').run();
const corteDe = (data, inicio) => (H.dia(db, data).coletas.find(c => c.inicio === inicio) || {}).corte;

(async () => {
  console.log('\n── R-SEQ-00: o corte é o início menos o tempo de preparação ──');
  ok('o tempo de preparação começa em 5 h', H.preparacao(db) === 5, String(H.preparacao(db)));
  H.lancar(db, hojeSql, { coletas:[{ inicio:'07:00', fim:'09:00', corte:'01:23' }, { inicio:'14:00', fim:'16:00' }] }, ANA, 'tela');
  ok('a coleta das 07:00 tem corte às 02:00 (o corte digitado é ignorado)', corteDe(hojeSql, '07:00') === '02:00', corteDe(hojeSql, '07:00'));
  ok('a das 14:00, às 09:00', corteDe(hojeSql, '14:00') === '09:00');
  let c = H.corteDe('04:00', 5);
  ok('a coleta das 04:00 tem corte às 23:00 do dia anterior', c.corte === '23:00' && c.vespera === true, JSON.stringify(c));
  ok('com 4,5 h, 08:00 → 03:30', H.corteDe('08:00', 4.5).corte === '03:30');
  /* o dia que passou fica com o que tinha */
  db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,corte) VALUES (?,'coleta',1,'08:00','10:00','03:00')").run(ontem);
  PODE = new Set(['coleta.horario']);
  let r = await chamar('POST /api/saidas/preparacao', { horas:'4' }, ANA);
  ok('mudar para 4 h responde 200', r.__status === 200 && r.preparacao_horas === 4, JSON.stringify(r));
  ok('...e o corte de hoje é refeito na hora (07:00 → 03:00)', corteDe(hojeSql, '07:00') === '03:00', corteDe(hojeSql, '07:00'));
  ok('...gravado também no banco', db.prepare("SELECT corte FROM saida_horario WHERE data=? AND inicio='07:00' AND removido_em IS NULL").get(hojeSql).corte === '03:00');
  ok('...e o dia que passou fica com o corte que tinha', db.prepare("SELECT corte FROM saida_horario WHERE data=?").get(ontem).corte === '03:00'
     && H.dia(db, ontem).coletas[0].corte === '03:00');
  const ev = db.prepare("SELECT * FROM saida_horario_evento WHERE acao='preparacao' ORDER BY id DESC").get();
  ok('...e a troca vai para a história, com o antes, o depois e quem', ev && /5/.test(ev.antes) && /4/.test(ev.depois) && ev.usuario_nome === 'Ana', JSON.stringify(ev));
  for(const v of ['0', '13', '4.3', 'abc', '']){
    r = await chamar('POST /api/saidas/preparacao', { horas:v }, ANA);
    ok('"' + v + '" é recusado (400) e nada muda', r.__status === 400 && H.preparacao(db) === 4, JSON.stringify(r));
  }
  r = await chamar('POST /api/saidas/preparacao', { horas:'4,5' }, ANA);
  ok('"4,5" (vírgula) é aceito', r.__status === 200 && H.preparacao(db) === 4.5);
  await chamar('POST /api/saidas/preparacao', { horas:5 }, ANA);
  ok('a rota de mudar o tempo é de quem corrige horário', AC.permDaRota('/api/saidas/preparacao', 'POST') === 'coleta.horario');

  console.log('\n── D5: quem sobe o PDF acrescenta a coleta nova ──');
  ok('a rota da coleta nova é de quem sobe o PDF ou corrige horário',
     JSON.stringify(AC.permDaRota('/api/saidas/coleta-nova', 'POST')) === JSON.stringify(['pdf.subir','coleta.horario']));
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'14:00', fim:'15:00' }, ANA);
  ok('coleta nova começando no mesmo horário de uma que existe é recusada', r.__status === 400, JSON.stringify(r));
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'17:00', fim:'18:00' }, ANA);
  ok('a coleta nova entra, com o corte calculado', r.__status === 200 && r.coleta && r.coleta.inicio === '17:00' && r.coleta.corte === '12:00', JSON.stringify(r));
  ok('...e as duas que existiam continuam, com o mesmo id', H.dia(db, hojeSql).coletas.length === 3);
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'19:00', fim:'20:00' }, ANA);
  ok('a quarta coleta é recusada (no máximo 3)', r.__status === 400, JSON.stringify(r));
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'9h', fim:'20:00' }, ANA);
  ok('hora fora do formato é recusada', r.__status === 400);
  /* tira a das 17:00 para os casos seguintes */
  const d0 = H.dia(db, hojeSql);
  H.lancar(db, hojeSql, { coletas:d0.coletas.filter(x => x.inicio !== '17:00').map(x => ({ id:x.id, inicio:x.inicio, fim:x.fim })) }, ANA, 'tela');
  const [C1, C2] = H.dia(db, hojeSql).coletas;
  ok('ficam a coleta 1 (07:00, já passou ao meio-dia) e a 2 (14:00)', C1.inicio === '07:00' && C2.inicio === '14:00');

  console.log('\n── R-SEQ-02: os blocos e a ordem do bipe ──');
  const v2 = ins({ horario:C2.id, sku:'BK120160CINZA' });
  const v1 = ins({ horario:C1.id, sku:'BK120160CINZA' });
  const v3 = ins({ horario:C2.id });
  let B = H.blocos(db);
  ok('dois blocos, na ordem do horário', B.coletas.length === 2 && B.coletas[0].id === C1.id && B.coletas[1].id === C2.id);
  ok('a da vez é a 1ª (não entregue)', B.vez === C1.id && B.coletas[0].da_vez === true && B.coletas[1].da_vez === false);
  ok('a 1ª tem 1 a imprimir, a 2ª tem 2', B.coletas[0].por_imprimir === 1 && B.coletas[1].por_imprimir === 2, JSON.stringify(B.coletas));
  ok('a 1ª já passou ao meio-dia, a 2ª ainda não começou', B.coletas[0].estado === 'passou' && B.coletas[1].estado === 'antes');
  r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK120160CINZA' });
  ok('o bipe pega a venda da coleta mais cedo, mesmo com id maior', r.pedido && r.pedido.id === v1, JSON.stringify(r.pedido));
  ok('...e diz de qual coleta é', r.coleta_da_venda && r.coleta_da_venda.inicio === '07:00');
  ok('...sem aviso de fora da vez', !r.fora_da_vez);
  r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK140140BEGE' });
  ok('a venda da 2ª coleta com a 1ª aberta avisa "fora da vez" (e deixa imprimir)', r.pedido && r.pedido.id === v3 && r.fora_da_vez && r.fora_da_vez.faltam === 1, JSON.stringify(r.fora_da_vez));
  const pend = await chamar('GET /api/pendentes', {}, ANA);
  const lin = (Array.isArray(pend) ? pend : Object.values(pend).filter(x => x && x.codigo));
  ok('a lista diz a coleta de cada linha (horario_id)', lin.some(x => x.codigo === 'BK120160CINZA' && x.horario_id === C1.id) && lin.some(x => x.codigo === 'BK120160CINZA' && x.horario_id === C2.id), JSON.stringify(lin));
  r = await chamar('GET /api/etiqueta/coletas', {}, ANA);
  ok('GET /api/etiqueta/coletas devolve os blocos e a trava de entrega', Array.isArray(r.coletas) && r.coletas.length === 2 && r.trava_entrega && r.trava_entrega.travada === false, JSON.stringify(r));
  ok('a leitura dos blocos é da bancada da 201', JSON.stringify(AC.permDaRota('/api/etiqueta/coletas','GET')) === JSON.stringify(['etiqueta.emitir','expedicao.caixa_nao_encontrada','@admin']));
  /* a 1ª entregue: a da vez passa à 2ª */
  db.prepare("UPDATE lote SET estagio='carregado', embalado_em=datetime('now','localtime'), conferido_em=datetime('now','localtime'), saiu_em=datetime('now','localtime') WHERE id=?").run(v1);
  B = H.blocos(db);
  ok('entregue a 1ª, ela vira "entregue" e a da vez passa à 2ª', B.coletas[0].entregue === true && B.vez === C2.id, JSON.stringify(B.coletas));
  limparLote();

  console.log('\n── R-SEQ-03: a trava de entrega das vendas do dia seguinte ──');
  const adi = ins({ despacho:amanha, sku:'BK100100BRANCO' });
  const emb = id => chamar('POST /api/embalar', { id }, ANA);
  ok('sem nada de hoje parado, não trava', T.travaEntrega(db).travada === false);
  /* (a) impressa hoje e não bipada */
  const naoBip = ins({ estagio:'embalado', horario:C2.id });
  let te = T.travaEntrega(db);
  ok('(a) caixa impressa hoje e não bipada trava a venda do dia seguinte', te.travada === true && te.nao_conferidas.length === 1, JSON.stringify(te));
  r = await emb(adi);
  ok('...e o /api/embalar da adiantada é 409 trava_entrega', r.__status === 409 && r.motivo === 'trava_entrega', JSON.stringify(r));
  ok('...e nada foi impresso', db.prepare('SELECT estagio FROM lote WHERE id=?').get(adi).estagio === 'pendente');
  const hj = ins({ horario:C2.id, sku:'BK120160CINZA' });
  r = await emb(hj);
  ok('a venda de HOJE imprime com a trava de entrega ligada', r.__status === 200 && !r.erro, JSON.stringify(r));
  r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK100100BRANCO' });
  ok('o bipe da adiantada já diz que está travada (antes do "Imprimir")', r.trava_entrega && r.trava_entrega.travada === true && /termine o dia/i.test(r.trava_entrega.frase||''), JSON.stringify(r.trava_entrega));
  /* bipar as duas: elas vão para o carrinho de uma coleta que ainda não passou */
  db.prepare("UPDATE lote SET estagio='carregado', conferido_em=datetime('now','localtime'), carrinho='B' WHERE id IN (?,?)").run(naoBip, hj);
  ok('conferida de coleta que AINDA NÃO PASSOU, no carrinho, não trava (opção a)', T.travaEntrega(db).travada === false, JSON.stringify(T.travaEntrega(db)));
  /* (a) a adiantada impressa hoje não trava a próxima adiantada */
  const adi2 = ins({ despacho:amanha, sku:'BK100100BRANCO' });
  r = await emb(adi);
  ok('com o dia em ordem, a adiantada imprime', r.__status === 200 && !r.erro, JSON.stringify(r));
  r = await emb(adi2);
  ok('...e a adiantada impressa e não bipada NÃO trava a próxima adiantada', r.__status === 200 && !r.erro, JSON.stringify(r));
  /* (b) conferida de coleta que JÁ PASSOU, no carrinho */
  const parada = ins({ estagio:'carregado', horario:C1.id, conferido:hojeSql+' 08:30:00', carrinho:'A' });
  te = T.travaEntrega(db);
  ok('(b) conferida de coleta que já passou, ainda no carrinho, trava', te.travada === true && te.paradas.length === 1 && te.destinos[0].carrinho === 'A', JSON.stringify(te));
  ok('...e a frase diz o carrinho e a coleta', /Carrinho A/.test(T.fraseEntrega(te)) && /07:00/.test(T.fraseEntrega(te)), T.fraseEntrega(te));
  const adi3 = ins({ despacho:amanha, sku:'BK100100BRANCO' });
  r = await emb(adi3);
  ok('...e a adiantada é recusada', r.__status === 409 && r.motivo === 'trava_entrega');
  /* sem coleta marcada: conta pela última coleta do dia (14:00–16:00, não passou) */
  db.prepare('UPDATE lote SET horario_id=NULL WHERE id=?').run(parada);
  ok('a conferida sem coleta marcada conta pela última coleta do dia (que não passou): não trava', T.travaEntrega(db).travada === false);
  db.prepare('UPDATE lote SET horario_id=? WHERE id=?').run(C1.id, parada);
  /* D6: "a coleta não passou" solta */
  FIM.registrar(db, [parada], ANA);
  ok('D6: o "a coleta não passou" marcado solta a caixa', T.travaEntrega(db).travada === false, JSON.stringify(T.travaEntrega(db)));
  db.prepare('DELETE FROM fim_dia').run();
  /* a entrega fechada solta */
  db.prepare("UPDATE lote SET saiu_em=datetime('now','localtime') WHERE id=?").run(parada);
  ok('a entrega fechada (saiu) solta', T.travaEntrega(db).travada === false);
  /* (c) agência conferida depois do despacho */
  const DIAS = ['dom','seg','ter','qua','qui','sex','sab'];
  const chaveDesp = 'despacho_' + DIAS[RELOGIO.diaSemana(hojeSql)];
  db.prepare("INSERT INTO config (chave,valor) VALUES (?, '11:00') ON CONFLICT(chave) DO UPDATE SET valor='11:00'").run(chaveDesp);
  const ag = ins({ estagio:'embalado', mod:'agencia', conferido:hojeSql+' 09:00:00', carrinho:'AG' });
  te = T.travaEntrega(db);
  ok('(c) agência conferida, passado o despacho, sem viagem, trava', te.travada === true && te.destinos[0].carrinho === 'AG', JSON.stringify(te));
  db.prepare("UPDATE config SET valor='18:00' WHERE chave=?").run(chaveDesp);
  ok('...e antes do despacho não trava', T.travaEntrega(db).travada === false);
  db.prepare('DELETE FROM lote WHERE id=?').run(ag);
  limparLote();

  console.log('\n── D7: a caixa conferida num dia anterior e ainda na fábrica ──');
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(ontem);
  const esq = ins({ estagio:'carregado', despacho:ontem, impresso:ontem+' 09:00:00', conferido:ontem+' 10:00:00', carrinho:'B' });
  let tv = T.travada(db);
  ok('a conferida de ontem que não saiu trava a 201 inteira', tv.travada === true && tv.esquecidas.length === 1 && tv.n === 0, JSON.stringify(tv));
  ok('...e a frase diz que ela não saiu da fábrica', /não saiu da fábrica/.test(T.frase(tv.n, tv.esquecidas.length)));
  const hoje1 = ins({ sku:'BK120160CINZA' });
  r = await chamar('POST /api/embalar', { id:hoje1 }, ANA);
  ok('...e nem a venda de hoje imprime (409 trava_dia)', r.__status === 409 && r.motivo === 'trava_dia' && (r.esquecidas||[]).length === 1, JSON.stringify(r));
  r = await chamar('GET /api/etiqueta/trava', {}, ANA);
  ok('o quadro da trava lista a esquecida', r.travada === true && (r.esquecidas||[]).length === 1);
  /* a adiantada de ontem para hoje, conferida e esperando o caminhão de hoje, não é esquecida */
  db.prepare('UPDATE lote SET despachar_em=? WHERE id=?').run(hojeSql, esq);
  ok('a impressa ontem para HOJE (adiantada), conferida, não é esquecida', T.travada(db).travada === false);
  db.prepare('UPDATE lote SET despachar_em=? WHERE id=?').run(ontem, esq);
  /* D6 vale aqui também: o "a coleta não passou" de ontem */
  db.prepare("INSERT INTO fim_dia (dia, por, ids) VALUES (?, 'Ana', ?)").run(ontem, JSON.stringify([esq]));
  ok('o "a coleta não passou" marcado ontem solta a esquecida', T.travada(db).travada === false);
  db.prepare('DELETE FROM fim_dia').run();
  /* antes do deploy não conta */
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(hojeSql);
  ok('a devida antes do deploy (seq_desde) não trava', T.travada(db).travada === false);

  console.log('\n' + (falhas ? 'FALHARAM ' + falhas + ' de ' + casos : 'todos os ' + casos + ' casos passaram'));
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ESTOUROU — ' + (e && e.stack || e)); process.exit(1); });
