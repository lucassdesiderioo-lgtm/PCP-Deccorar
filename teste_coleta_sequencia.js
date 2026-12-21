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

/* o parsePdf de mentira (a regra do teste_upload.js): devolve o que o teste
   mandar. Entra no cache ANTES do exp_route, que o desestrutura no topo. */
let proximos = [];
const PARSE = require.resolve('./parse');
require.cache[PARSE] = { id:PARSE, filename:PARSE, loaded:true, exports:{ parsePdf: async () => proximos } };
fs.mkdirSync(path.join(tmp, 'lotes'), { recursive:true });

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
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'10:00', fim:'11:00' }, ANA);
  ok('a coleta nova com a janela já passada é recusada (③ REVISÃO)', r.__status === 400 && /passou/.test(r.erro||''), JSON.stringify(r));
  r = await chamar('POST /api/saidas/coleta-nova', { inicio:'18:00', fim:'17:00' }, ANA);
  ok('a coleta nova que termina antes de começar é recusada', r.__status === 400, JSON.stringify(r));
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
  RELOGIO.fixar(hojeSql + ' 08:00');   // a 1ª coleta com a janela aberta
  let B = H.blocos(db);
  ok('dois blocos, na ordem do horário', B.coletas.length === 2 && B.coletas[0].id === C1.id && B.coletas[1].id === C2.id);
  ok('a da vez é a 1ª (não entregue)', B.vez === C1.id && B.coletas[0].da_vez === true && B.coletas[1].da_vez === false);
  ok('a 1ª tem 1 a imprimir, a 2ª tem 2', B.coletas[0].por_imprimir === 1 && B.coletas[1].por_imprimir === 2, JSON.stringify(B.coletas));
  ok('às 08:00 a 1ª está com a janela aberta, a 2ª ainda não começou', B.coletas[0].estado === 'janela' && B.coletas[1].estado === 'antes');
  r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK120160CINZA' });
  ok('o bipe pega a venda da coleta mais cedo, mesmo com id maior', r.pedido && r.pedido.id === v1, JSON.stringify(r.pedido));
  ok('...e diz de qual coleta é', r.coleta_da_venda && r.coleta_da_venda.inicio === '07:00');
  ok('...sem aviso de fora da vez', !r.fora_da_vez);
  r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK140140BEGE' });
  ok('a venda da 2ª coleta com a 1ª aberta avisa "fora da vez" (e deixa imprimir)', r.pedido && r.pedido.id === v3 && r.fora_da_vez && r.fora_da_vez.faltam === 1, JSON.stringify(r.fora_da_vez));
  RELOGIO.fixar(hojeSql + ' 12:00');
  B = H.blocos(db);
  ok('ao meio-dia, com a 1ª passada e uma venda ainda por imprimir, a da vez é a 2ª (③ REVISÃO)', B.vez === C2.id && B.coletas[0].estado === 'passou', JSON.stringify(B.coletas));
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

  console.log('\n── ③ REVISÃO (12/12/2026) ──');
  limparLote(); db.prepare('DELETE FROM fim_dia').run();
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(ontem);
  /* 1. a atrasada impressa e conferida HOJE não é esquecida */
  const atr = ins({ estagio:'carregado', despacho:ontem, horario:C2.id, impresso:hojeSql+' 08:00:00', conferido:hojeSql+' 08:05:00', carrinho:'B' });
  ok('R1 a atrasada impressa e conferida hoje não trava a 201 inteira', T.travada(db).travada === false, JSON.stringify(T.travada(db).esquecidas));
  ok('R1 ...e, com a coleta dela ainda por passar, também não trava a entrega', T.travaEntrega(db).travada === false);
  db.prepare('UPDATE lote SET horario_id=? WHERE id=?').run(C1.id, atr);
  ok('R1 ...mas se a coleta dela já passou e ela continua no carrinho, trava a entrega', T.travaEntrega(db).travada === true, JSON.stringify(T.travaEntrega(db)));
  limparLote();
  /* 3a. "a coleta não passou" de ontem: hoje a coleta passa e ninguém fecha */
  const ont = ins({ estagio:'carregado', despacho:ontem, horario:null, impresso:ontem+' 09:00:00', conferido:ontem+' 10:00:00', carrinho:'B' });
  db.prepare("INSERT INTO fim_dia (dia, por, ids, em) VALUES (?, 'Ana', ?, ?)").run(ontem, JSON.stringify([ont]), ontem+' 18:00:00');
  ok('R3a marcada "a coleta não passou" ontem, hoje não é esquecida', T.travada(db).travada === false);
  ok('R3a ...mas, passada a última coleta de hoje sem entrega, trava a entrega', (RELOGIO.fixar(hojeSql+' 17:00'), T.travaEntrega(db).travada === true), JSON.stringify(T.travaEntrega(db)));
  RELOGIO.fixar(hojeSql+' 12:00');
  /* a marca de três dias atrás, com outro dia marcado depois sem ela, não solta */
  db.prepare('DELETE FROM fim_dia').run();
  const ante = db.prepare("SELECT date('now','localtime','-3 day') d").get().d;
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(ante);
  db.prepare('UPDATE lote SET despachar_em=? WHERE id=?').run(ante, ont);
  db.prepare("INSERT INTO fim_dia (dia, por, ids, em) VALUES (?, 'Ana', ?, ?)").run(ante, JSON.stringify([ont]), ante+' 18:00:00');
  db.prepare("INSERT INTO fim_dia (dia, por, ids, em) VALUES (?, 'Ana', '[]', ?)").run(ontem, ontem+' 18:00:00');
  ok('R3a a marca antiga, com um dia marcado depois sem a caixa, não solta mais', T.travada(db).travada === true, JSON.stringify(T.travada(db).esquecidas));
  limparLote(); db.prepare('DELETE FROM fim_dia').run();
  /* 3b. marcar às 10h não solta a caixa da coleta das 14h */
  const c14 = ins({ estagio:'carregado', horario:C2.id, conferido:hojeSql+' 09:00:00', carrinho:'B' });
  db.prepare("INSERT INTO fim_dia (dia, por, ids, em) VALUES (?, 'Ana', ?, ?)").run(hojeSql, JSON.stringify([c14]), hojeSql+' 10:00:00');
  RELOGIO.fixar(hojeSql+' 17:00');
  ok('R3b "a coleta não passou" marcado antes do fim da janela não solta a caixa dela', T.travaEntrega(db).travada === true, JSON.stringify(T.travaEntrega(db)));
  db.prepare("UPDATE fim_dia SET em=? WHERE dia=?").run(hojeSql+' 16:30:00', hojeSql);
  ok('R3b ...marcado depois do fim da janela, solta', T.travaEntrega(db).travada === false);
  /* 3c. a de agência não se solta pelo "a coleta não passou" */
  db.prepare("INSERT INTO config (chave,valor) VALUES (?, '11:00') ON CONFLICT(chave) DO UPDATE SET valor='11:00'").run('despacho_' + ['dom','seg','ter','qua','qui','sex','sab'][RELOGIO.diaSemana(hojeSql)]);
  const agc = ins({ estagio:'embalado', mod:'agencia', conferido:hojeSql+' 09:00:00', carrinho:'AG' });
  db.prepare("UPDATE fim_dia SET ids=? WHERE dia=?").run(JSON.stringify([c14, agc]), hojeSql);
  ok('R3c a caixa de agência marcada antes do despacho não se solta', (db.prepare("UPDATE fim_dia SET em=? WHERE dia=?").run(hojeSql+' 10:00:00', hojeSql), T.travaEntrega(db).paradas.some(x => x.id === agc)));
  db.prepare("UPDATE fim_dia SET em=? WHERE dia=?").run(hojeSql+' 16:30:00', hojeSql);
  ok('R3c ...marcada depois do despacho, solta (D6 vale para a agência, cartão R-SEQ-03)', !T.travaEntrega(db).paradas.some(x => x.id === agc));
  RELOGIO.fixar(hojeSql+' 12:00');
  limparLote(); db.prepare('DELETE FROM fim_dia').run();
  /* 4. "caixa não encontrada" solta a esquecida e a impressa hoje não bipada */
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(ontem);
  const es2 = ins({ estagio:'carregado', despacho:ontem, impresso:ontem+' 09:00:00', conferido:ontem+' 10:00:00', carrinho:null });
  let mr; try{ mr = T.marcarNaoEncontrada(db, { id:es2, motivo:'sumiu do canto', quem:ANA }); }catch(e){ mr = e; }
  ok('R4 a esquecida pode ser marcada "caixa não encontrada"', mr && mr.ok === true, JSON.stringify(mr));
  ok('R4 ...e sai da trava', T.travada(db).travada === false);
  ok('R4 ...e vira pendência (lista das não encontradas)', T.naoEncontradas(db).some(x => x.id === es2));
  const nb = ins({ estagio:'embalado' });
  try{ mr = T.marcarNaoEncontrada(db, { id:nb, motivo:'não acho', quem:ANA }); }catch(e){ mr = e; }
  ok('R4 a impressa hoje e não bipada (trava de entrega) também pode ser marcada', mr && mr.ok === true, JSON.stringify(mr));
  ok('R4 ...e sai da trava de entrega', T.travaEntrega(db).travada === false);
  limparLote();
  /* 5. a coleta vazia não fica "da vez" */
  ins({ horario:C2.id }); ins({ horario:C2.id });
  B = H.blocos(db);
  ok('R5 a coleta sem nenhuma venda não fica "da vez"', B.coletas[0].da_vez === false && B.vez === C2.id, JSON.stringify(B.coletas));
  ok('R5 ...e diz que está vazia', B.coletas[0].vazia === true);
  /* a 1ª coleta passou com venda que não imprime: a da vez é a 2ª */
  ins({ horario:C1.id, estagio:'bloqueado' });
  B = H.blocos(db);
  ok('R5 a coleta que passou com venda presa não segura a da vez', B.vez === C2.id, JSON.stringify(B.coletas));
  limparLote();
  /* 6. "vendas do dia seguinte" com venda de hoje no PDF é recusado */
  const htmlUp = require('fs').readFileSync(require('path').join(__dirname, 'exp_route.js'), 'utf8');
  ok('R6 o upload confere: "vendas do dia seguinte" com venda de hoje no PDF é recusado', /dia_seguinte_com_hoje/.test(htmlUp));
  /* 8. a história da 206 escreve a troca do tempo de preparação */
  const h206 = require('fs').readFileSync(require('path').join(__dirname, 'public', 'coleta-horarios.html'), 'utf8');
  ok('R8 a história da 206 escreve a troca do tempo de preparação', /acao==='preparacao'/.test(h206));
  /* 9. o corte da véspera aparece como passado na faixa */
  ok('R9 o relógio diz se o corte é do dia anterior', (H.status(db).coletas || []).every(x => 'corte_vespera' in x));
  console.log('\n── ③ REVISÃO, rodada 2 ──');
  limparLote(); db.prepare('DELETE FROM fim_dia').run();
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(hojeSql);   // o dia do deploy
  RELOGIO.fixar(hojeSql+' 18:00');
  /* 2-1. o passivo de conferidas de antes do deploy não trava a entrega */
  const velha = db.prepare("SELECT date('now','localtime','-20 day') d").get().d;
  const pas = ins({ estagio:'carregado', despacho:velha, impresso:velha+' 09:00:00', conferido:velha+' 10:00:00', carrinho:null });
  ok('S1 a conferida de 20 dias atrás (antes do deploy) não trava a entrega', !T.travaEntrega(db).paradas.some(x => x.id === pas), JSON.stringify(T.travaEntrega(db)));
  limparLote();
  /* 2-1b. a conferida hoje, parada no carrinho com a coleta passada, pode ser "não encontrada" */
  const par = ins({ estagio:'carregado', horario:C2.id, conferido:hojeSql+' 09:00:00', carrinho:'A' });
  ok('S1b a conferida de hoje parada no carrinho trava a entrega', T.travaEntrega(db).paradas.some(x => x.id === par));
  try{ mr = T.marcarNaoEncontrada(db, { id:par, motivo:'não está no carrinho', quem:ANA }); }catch(e){ mr = e; }
  ok('S1b ...e o Supervisor pode marcá-la "caixa não encontrada"', mr && mr.ok === true, JSON.stringify(mr && (mr.message||mr)));
  ok('S1b ...e ela sai da trava de entrega', !T.travaEntrega(db).paradas.some(x => x.id === par));
  ok('R3-2 ...e sai do carrinho (não vai na entrega como se tivesse ido)', db.prepare('SELECT carrinho FROM lote WHERE id=?').get(par).carrinho == null);
  /* R3-3. marcar de novo a caixa cuja pendência já foi resolvida reabre a pendência */
  db.prepare("UPDATE lote SET nao_encontrada_em=?, nao_encontrada_resolvida_em=?, nao_encontrada_resposta='x', conferido_em=?, carrinho='A' WHERE id=?").run(hojeSql+' 00:00:00', hojeSql+' 00:00:30', hojeSql+' 00:01:00', par);
  try{ mr = T.marcarNaoEncontrada(db, { id:par, motivo:'sumiu de novo', quem:ANA }); }catch(e){ mr = e; }
  ok('R3-3 marcada de novo depois de resolvida, a pendência volta', mr && mr.ok === true && T.naoEncontradas(db).some(x => x.id === par), JSON.stringify(mr && (mr.message||mr)));
  limparLote();
  /* 2-2. marcada "não encontrada" e depois achada e bipada volta às travas */
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(velha);
  const ante2 = db.prepare("SELECT date('now','localtime','-2 day') d").get().d;
  const ach = ins({ estagio:'carregado', despacho:ante2, impresso:ante2+' 09:00:00', conferido:ontem+' 10:00:00', carrinho:'A' });
  db.prepare("UPDATE lote SET nao_encontrada_em=?, nao_encontrada_motivo='x' WHERE id=?").run(ontem+' 08:00:00', ach);
  ok('S2 a "não encontrada" achada e bipada depois volta a ser esquecida', T.esquecidas(db).some(x => x.id === ach), JSON.stringify(T.esquecidas(db)));
  limparLote();
  limparLote();
  /* 2-4. marcar outra caixa depois não faz valer a marca de antes da janela */
  db.prepare("UPDATE config SET valor=? WHERE chave='seq_desde'").run(hojeSql);
  const cb = ins({ estagio:'carregado', horario:C2.id, conferido:hojeSql+' 09:00:00', carrinho:'B' });
  const cc = ins({ estagio:'carregado', horario:C2.id, conferido:hojeSql+' 09:00:00', carrinho:'C' });
  RELOGIO.fixar(hojeSql+' 10:00'); FIM.registrar(db, [cb], ANA);
  RELOGIO.fixar(hojeSql+' 17:00'); FIM.registrar(db, [cc], ANA);
  const te4 = T.travaEntrega(db);
  ok('S4 a caixa marcada antes da janela continua travando depois de outra marcada à tarde', te4.paradas.some(x => x.id === cb) && !te4.paradas.some(x => x.id === cc), JSON.stringify(te4.paradas.map(x=>x.id)));
  limparLote(); db.prepare('DELETE FROM fim_dia').run();
  RELOGIO.fixar(hojeSql+' 12:00');
  /* 2-5. o diagnóstico lista também a que ainda não conta, e a trava de entrega */
  const diag = require('fs').readFileSync(require('path').join(__dirname, 'diagnosticar_trava.js'), 'utf8');
  ok('S5 o diagnóstico lista as esquecidas sem o corte do deploy', /esquecidas\(db,\s*\{\s*todas:\s*true/.test(diag));
  ok('S5 ...e a trava de entrega', /travaEntrega\(db/.test(diag));
  ok('R3-4 o diagnóstico não diz "não amanhece travada" com a trava de entrega ativa', /te\s*&&\s*te\.travada/.test(diag));

  console.log('\n── a 103 em caixas: trocar a coleta de um PDF de hoje (15/12/2026) ──');
  {
    limparLote();
    try{ H.conferir(db, 'certo', ANA); }catch(e){}
    const cs = H.dia(db, hojeSql).coletas;
    const c1 = cs[0], c2 = cs[1];   // às 12:00 a c1 (07:00) já passou; a c2 (14:00) não
    const ARQ = '1765800000001.pdf', OUTRO = '1765800000002.pdf', VELHO = '1765800000003.pdf';
    const caminho = a => path.join(tmp, 'lotes', a);
    const insPdf = (arq, o) => { const id = ins(Object.assign({ horario:c1.id }, o)); db.prepare('UPDATE lote SET srcfile=? WHERE id=?').run(caminho(arq), id); return id; };
    const a1 = insPdf(ARQ, {}), a2 = insPdf(ARQ, {}), a3 = insPdf(ARQ, { estagio:'embalado' });
    const a4 = insPdf(ARQ, { estagio:'carregado', conferido:hojeSql+' 09:00:00', carrinho:'A' });
    const a5 = insPdf(ARQ, { estagio:'carregado', conferido:hojeSql+' 09:00:00' });
    db.prepare("UPDATE lote SET saiu_em=? WHERE id=?").run(hojeSql+' 10:00:00', a5);
    const a6 = insPdf(ARQ, { estagio:'cancelado' });
    const ag = insPdf(ARQ, { mod:'agencia', horario:null });
    const b1 = insPdf(OUTRO, {});
    db.prepare('DELETE FROM saida_upload').run();
    H.registrarUpload(db, caminho(ARQ), c1, ANA);
    H.registrarUpload(db, caminho(OUTRO), c1, { id:9, nome:'Beto' });
    const horario = id => db.prepare('SELECT horario_id h FROM lote WHERE id=?').get(id).h;

    ok('as rotas são de quem sobe o PDF ou corrige horário',
       JSON.stringify(AC.permDaRota('/api/saidas/mover-pdf', 'POST')) === JSON.stringify(['pdf.subir','coleta.horario']) &&
       JSON.stringify(AC.permDaRota('/api/saidas/painel-upload', 'GET')) === JSON.stringify(['pdf.subir','coleta.horario']));
    const TELAS = require('./telas');
    const t103 = (TELAS.TELAS || TELAS.telas || []).find(t => t.n === 103);
    ok('a 103 abre também para quem corrige horário (coleta.horario)', t103 && t103.perms.includes('coleta.horario'), JSON.stringify(t103 && t103.perms));
    PODE = new Set(['pdf.subir']);
    let r = await chamar('GET /api/saidas/painel-upload', {}, ANA);
    const k1 = r.coletas && r.coletas.find(c => c.id === c1.id);
    ok('o quadro tem uma caixa por coleta de hoje, com o que entrou nela', r.__status === 200 && r.coletas.length === cs.length && k1
       && k1.vendas === 6 && k1.impressas === 3 && k1.entregues === 1 && k1.na_fabrica === 5, JSON.stringify(k1));
    ok('...a coleta que já passou não recebe PDF, e a que vai passar recebe', k1 && k1.aceita === false && k1.estado === 'passou'
       && r.coletas.find(c => c.id === c2.id).aceita === true);
    ok('...o destino do "mover para…" é só a coleta que ainda vai passar', r.destinos.length === 1 && r.destinos[0].id === c2.id, JSON.stringify(r.destinos));
    const pA = k1 && k1.pdfs.find(p => p.arquivo === ARQ), pB = k1 && k1.pdfs.find(p => p.arquivo === OUTRO);
    ok('...quem só sobe PDF move o PDF que ele subiu, e não o de outra pessoa', pA && pA.pode_mover === true && pB && pB.pode_mover === false, JSON.stringify([pA, pB]));
    ok('...a venda cancelada não conta na caixa', k1 && !k1.pdfs.some(p => p.vendas > 6));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:OUTRO, para:c2.id }, ANA);
    ok('quem só sobe PDF não troca o PDF de outra pessoa (403), e a recusa diz que dá para subir de novo', r.__status === 403 && horario(b1) === c1.id && /subir o mesmo PDF de novo/.test(r.erro || ''), JSON.stringify(r));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ARQ, para:c2.id }, null);
    ok('sem login é 401', r.__status === 401, JSON.stringify(r));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ARQ, para:c1.id }, ANA);
    ok('a coleta cuja janela já passou é recusada como destino', r.__status === 400 && /já passou/.test(r.erro || ''), JSON.stringify(r));
    const livro0 = db.prepare('SELECT COUNT(*) n FROM movimento_estoque').get().n;
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ARQ, para:c2.id }, ANA);
    const travaAntes = T.travaEntrega(db).paradas.some(x => x.id === a4);
    ok('quem subiu troca o PDF dele: as caixas ainda na fábrica vão para a outra coleta, impressas ou não (decisão do dono)',
       r.__status === 200 && r.movidas === 3 && r.impressas === 1 && [a1, a2, a3].every(id => horario(id) === c2.id), JSON.stringify(r));
    ok('③ a conferida no carrinho da coleta que já passou NÃO anda: trocar não solta a trava de entrega (R-SEQ-03)',
       horario(a4) === c1.id && r.presas === 1 && travaAntes && T.travaEntrega(db).paradas.some(x => x.id === a4), JSON.stringify(r));
    ok('...a que já saiu fica onde estava, e a resposta conta', horario(a5) === c1.id && r.ficaram >= 1, JSON.stringify(r));
    ok('...a cancelada e a de agência não mudam', horario(a6) === c1.id && horario(ag) === null);
    ok('...a conferida continua no carrinho dela', db.prepare('SELECT carrinho c FROM lote WHERE id=?').get(a4).c === 'A');
    /* a conferida de uma coleta que ainda vai passar anda (no carrinho dela) */
    const c3 = H.lancar(db, hojeSql, { coletas: H.dia(db, hojeSql).coletas.map(x => ({ id:x.id, inicio:x.inicio, fim:x.fim })).concat([{ inicio:'17:30', fim:'19:00' }]) }, ANA, 'tela').coletas.find(x => x.inicio === '17:30');
    const PRESA = '1765800000009.pdf';
    const pc = insPdf(PRESA, { horario:c2.id, estagio:'carregado', conferido:hojeSql+' 11:00:00', carrinho:'B' });
    H.registrarUpload(db, caminho(PRESA), c2, ANA);
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:PRESA, para:c3.id }, ANA);
    ok('...a conferida de uma coleta que ainda vai passar anda', r.__status === 200 && horario(pc) === c3.id, JSON.stringify(r));
    const SO = '1765800000011.pdf';
    const so = insPdf(SO, { estagio:'carregado', conferido:hojeSql+' 08:30:00', carrinho:'A' });
    H.registrarUpload(db, caminho(SO), c1, ANA);
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:SO, para:c3.id }, ANA);
    ok('③ o PDF que só tem a conferida presa é recusado dizendo por quê', r.__status === 400 && /carrinho/.test(r.erro || '') && horario(so) === c1.id, JSON.stringify(r));
    db.prepare('DELETE FROM lote WHERE id=?').run(so);
    /* o passivo antigo, sem coleta e de outro dia, não vira "venda de hoje" */
    const velha = insPdf('1765800000010.pdf', { horario:null, despacho:ontem });
    db.prepare("UPDATE lote SET criado_em=? WHERE id=?").run(ontem+' 08:00:00', velha);
    let pv = H.painelUpload(db, null, true);
    ok('③ a caixa antiga sem coleta (de outro dia) não aparece em "sem coleta marcada"', !pv.sem_marca.pdfs.some(p => p.arquivo === '1765800000010.pdf'), JSON.stringify(pv.sem_marca));
    db.prepare('DELETE FROM lote WHERE id IN (?,?)').run(velha, pc);
    /* ③ rodada 2: a conferida SEM coleta, subida hoje, aparece e anda — a trava a
       julga pela última coleta do dia, e a troca só adianta a trava */
    const SEM = '1765800000012.pdf';
    const sc = insPdf(SEM, { horario:null, estagio:'carregado', conferido:hojeSql+' 11:30:00', carrinho:'C' });
    H.registrarUpload(db, caminho(SEM), null, ANA);
    pv = H.painelUpload(db, null, true);
    ok('③2 a conferida sem coleta, subida hoje, aparece em "sem coleta marcada"', pv.sem_marca.pdfs.some(p => p.arquivo === SEM && p.podem_andar === 1), JSON.stringify(pv.sem_marca));
    const tSem = T.travaEntrega(db).paradas.some(x => x.id === sc);
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:SEM, para:c2.id }, ANA);
    ok('③2 ...e anda para a coleta escolhida, sem soltar trava nenhuma', r.__status === 200 && horario(sc) === c2.id && r.presas === 0
       && T.travaEntrega(db).paradas.some(x => x.id === sc) === tSem, JSON.stringify(r));
    /* e depois do fim da última coleta, a conferida sem coleta travada não troca
       (não há destino que ainda vai passar) e continua travando */
    db.prepare('UPDATE lote SET horario_id=NULL WHERE id=?').run(sc);
    RELOGIO.fixar(hojeSql+' 20:00');
    const travada = T.travaEntrega(db).paradas.some(x => x.id === sc);
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:SEM, para:c3.id }, ANA);
    ok('③3 depois da última coleta a conferida sem coleta não troca, e a trava continua', travada && r.__status === 400
       && T.travaEntrega(db).paradas.some(x => x.id === sc), JSON.stringify({ travada, r }));
    RELOGIO.fixar(hojeSql+' 12:00');
    db.prepare('DELETE FROM lote WHERE id=?').run(sc);
    ok('...e nada mexe no estoque nem no estágio', db.prepare('SELECT COUNT(*) n FROM movimento_estoque').get().n === livro0 &&
       db.prepare("SELECT estagio e FROM lote WHERE id=?").get(a3).e === 'embalado');
    ok('...e fica na história da 206', H.historia(db, hojeSql).some(e => e.acao === 'mover_pdf' && e.usuario_id === 1 && e.depois && e.depois.caixas === 3));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ARQ, para:c2.id }, ANA);
    ok('trocar de novo para a mesma coleta é recusado, dizendo por quê', r.__status === 400 && /já está todo/.test(r.erro || ''), JSON.stringify(r));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ARQ, para:999999 }, ANA);
    ok('coleta que não existe é recusada', r.__status === 400, JSON.stringify(r));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:'../dados.db', para:c2.id }, ANA);
    ok('nome de arquivo que não é PDF do upload é recusado', r.__status === 400, JSON.stringify(r));

    /* sem coleta marcada: a venda de hoje sem marca, ou com a coleta tirada */
    const s1 = insPdf(VELHO, { horario:null });
    const sRem = db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,removido_em) VALUES (?,'coleta',9,'18:00','19:00',?)").run(hojeSql, hojeSql+' 08:00:00').lastInsertRowid;
    const s2 = insPdf(VELHO, { horario:sRem });
    const ds = insPdf(VELHO, { horario:null, despacho:amanha });
    PODE = new Set(['coleta.horario']);
    r = await chamar('GET /api/saidas/painel-upload', {}, { id:5, nome:'Sup' });
    ok('a venda de hoje sem coleta (ou com a coleta tirada) aparece em "sem coleta marcada"', r.__status === 200 && r.sem_marca.vendas === 2
       && r.sem_marca.pdfs.length === 1 && r.sem_marca.pdfs[0].pode_mover === true, JSON.stringify(r.sem_marca));
    ok('...e a do dia seguinte aparece na caixa dela, sem mover', r.dia_seguinte.vendas === 1 && r.dia_seguinte.pdfs.every(p => !p.pode_mover), JSON.stringify(r.dia_seguinte));
    ok('quem corrige horário pode mover todo PDF', r.coletas.every(c => c.pdfs.every(p => !p.podem_andar || p.pode_mover)));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:VELHO, para:c2.id }, { id:5, nome:'Sup' });
    ok('...e o PDF sem coleta vai para a coleta escolhida; a do dia seguinte fica', r.__status === 200 && horario(s1) === c2.id && horario(s2) === c2.id && horario(ds) === null, JSON.stringify(r));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:OUTRO, para:c2.id }, { id:5, nome:'Sup' });
    ok('...e troca o PDF de outra pessoa', r.__status === 200 && horario(b1) === c2.id, JSON.stringify(r));
    const bl = H.blocos(db);
    const bc2 = bl.coletas.find(b => b.id === c2.id);
    ok('a 201 passa a contar as caixas na coleta nova', bc2 && bc2.por_imprimir === 5, JSON.stringify(bc2));

    console.log('\n── subir o MESMO PDF de novo na caixa certa ──');
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    PODE = new Set(['pdf.subir']);
    /* três vendas que subiram na c1; uma já saiu */
    const r1 = ins({ horario:c1.id }), r2 = ins({ horario:c1.id, estagio:'embalado' }), r3 = ins({ horario:c1.id, estagio:'carregado', conferido:hojeSql+' 09:00:00' });
    db.prepare("UPDATE lote SET saiu_em=? WHERE id=?").run(hojeSql+' 10:00:00', r3);
    const pk = id => db.prepare('SELECT packId p FROM lote WHERE id=?').get(id).p;
    const venda = (id, extra) => Object.assign({ sku:'BK140140BEGE', packId:pk(id), venda:null, cor:'', buyer:'X', city:'', nf:'1', codes:[],
      labelPage:0, danfePage:1, descricao:null, despacharEm:hojeSql, modalidade:'coleta', conflito:null, itens:null, folhaNaoFecha:null }, extra || {});
    const pdf64 = 'data:application/pdf;base64,' + Buffer.from('%PDF-teste').toString('base64');
    const BETO = { id:9, nome:'Beto' };   // não foi ele quem subiu: quem tem o PDF na mão move
    proximos = [venda(r1), venda(r2), venda(r3)];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    ok('subir de novo na outra coleta PERGUNTA antes: diz quantas estão em outra saída, e não move nada',
       r.__status === 200 && r.repetidas === 3 && r.novos === 0 && r.repetidas_fora && r.repetidas_fora.caixas === 2 && r.repetidas_fora.impressas === 1
       && !r.repetidas_movidas && horario(r1) === c1.id && horario(r2) === c1.id, JSON.stringify(r));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id, mover_repetidas:true }, BETO);
    ok('...confirmado, as caixas ainda na fábrica vão para a coleta certa', r.__status === 200 && r.repetidas_movidas && r.repetidas_movidas.movidas === 2
       && horario(r1) === c2.id && horario(r2) === c2.id, JSON.stringify(r));
    ok('...e a que já saiu fica', horario(r3) === c1.id);
    ok('...e fica na história da 206, com quem moveu', H.historia(db, hojeSql).some(e => e.acao === 'mover_pdf' && e.usuario_id === 9 && e.depois && e.depois.repetidas));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    ok('subir de novo na mesma coleta não pergunta nada', r.__status === 200 && !r.repetidas_fora, JSON.stringify(r.repetidas_fora));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c1.id, mover_repetidas:true }, BETO);
    ok('subir na coleta cuja janela passou não move nada, e diz por quê', r.__status === 200 && r.repetidas_movidas && /já passou/.test(r.repetidas_movidas.erro || '') && horario(r1) === c2.id, JSON.stringify(r.repetidas_movidas));
    /* o upload com venda nova grava quem subiu, também no dia seguinte */
    proximos = [venda(r1, { packId:'NOVO1', despacharEm:amanha })];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, dia_seguinte:true }, BETO);
    const up = db.prepare('SELECT * FROM saida_upload ORDER BY rowid DESC LIMIT 1').get();
    ok('o PDF do dia seguinte também guarda quem subiu (sem coleta)', r.__status === 200 && r.novos === 1 && up && up.usuario_id === 9 && up.horario_id == null, JSON.stringify(up));
    /* a tela */
    const tela = fs.readFileSync(path.join(__dirname, 'public', 'saida_upload.js'), 'utf8');
    ok('a tela pergunta antes de mover (o botão manda mover_repetidas)', /mover_repetidas:\s*true/.test(tela) && /data-rep-mover/.test(tela) && /data-rep-deixar/.test(tela));
    ok('a tela não desenha a caixa de soltar na coleta que não aceita', /if\(c\.aceita\) h \+= zona/.test(tela));
    /* o script usa a mesma função */
    const scr = fs.readFileSync(path.join(__dirname, 'trocar_coleta_pdf.js'), 'utf8');
    ok('o script troca pela mesma função da tela, e faz backup antes de gravar',
       /D\.moverPdf\(/.test(scr) && /await db\.backup\(/.test(scr) && !/UPDATE lote/.test(scr));

    console.log('\n── o PDF é a prova: a venda sem coleta de outro dia vem com ele (15/12/2026) ──');
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    PODE = new Set(['pdf.subir']);
    /* o caso real: o PDF de ontem 16:35 subiu como "Vendas do dia seguinte" e as
       vendas ficaram SEM coleta e SEM data de despacho */
    const ONTEM_PDF = '1765700000001.pdf';
    const insVelha = (o) => { const id = insPdf(ONTEM_PDF, Object.assign({ horario:null, despacho:null }, o));
      db.prepare("UPDATE lote SET criado_em=? WHERE id=?").run(ontem+' 16:35:00', id); return id; };
    const y1 = insVelha({}), y2 = insVelha({ estagio:'embalado', impresso:ontem+' 17:00:00' });
    const y3 = insVelha({ estagio:'carregado', impresso:ontem+' 17:00:00', conferido:ontem+' 17:30:00', carrinho:'A' });
    const y4 = insVelha({});                       // está no PDF de ontem, e não no de hoje
    const hOntem = db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim) VALUES (?,'coleta',1,'14:00','16:00')").run(ontem).lastInsertRowid;
    const y5 = insVelha({ horario:hOntem });       // marcada numa coleta de OUTRO dia
    const y6 = insVelha({ despacho:amanha });      // despacho futuro
    H.registrarUpload(db, caminho(ONTEM_PDF), null, ANA, { vendas:[y1,y2,y3,y4,y5,y6], novas:6, no_arquivo:6 });
    db.prepare('UPDATE saida_upload SET em=? WHERE arquivo=?').run(ontem+' 16:35:00', ONTEM_PDF);
    /* o PDF de hoje da c2: duas vendas entraram nela */
    const HOJE_PDF = '1765800000020.pdf';
    const h1 = insPdf(HOJE_PDF, { horario:c2.id }), h2 = insPdf(HOJE_PDF, { horario:c2.id });
    H.registrarUpload(db, caminho(HOJE_PDF), c2, ANA, { vendas:[h1,h2], novas:2, no_arquivo:2 });

    let pa = H.painelUpload(db, ANA, false);
    ok('as vendas de dias anteriores sem coleta aparecem numa linha própria da 103 (e não em "sem coleta marcada")',
       pa.anteriores && pa.anteriores.vendas === 4 && !pa.sem_marca.vendas, JSON.stringify({ ant:pa.anteriores, sm:pa.sem_marca && pa.sem_marca.vendas }));
    ok('...com o PDF onde entraram, que quem subiu pode trazer para uma coleta', pa.anteriores && pa.anteriores.pdfs.some(p => p.arquivo === ONTEM_PDF && p.pode_mover && /\d\d\/\d\d/.test(p.hora)),
       JSON.stringify(pa.anteriores && pa.anteriores.pdfs));
    const esqAntes = T.esquecidas(db, { todas:true }).some(x => x.id === y3);
    proximos = [h1, h2, y1, y2, y3, y5, y6].map(id => venda(id));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    ok('subir de novo o PDF da coleta PERGUNTA pelas vendas sem coleta de ontem (o PDF é a prova)',
       r.__status === 200 && r.novos === 0 && r.repetidas_fora && r.repetidas_fora.caixas === 3 && r.repetidas_fora.de['sem coleta marcada'] === 3
       && [y1, y2, y3].every(id => horario(id) == null), JSON.stringify(r.repetidas_fora));
    ok('...e a resposta traz a conta do arquivo: 7 no arquivo, 0 novas, onde estão as outras',
       r.no_pdf && r.no_pdf.no_arquivo === 7 && r.no_pdf.novas === 0 && r.no_pdf.aqui === 2 && r.no_pdf.sem_coleta === 3
       && r.no_pdf.outro_dia === 1 && r.no_pdf.dia_seguinte === 1, JSON.stringify(r.no_pdf));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id, mover_repetidas:true }, BETO);
    ok('...confirmado, as três vêm para a coleta, impressas e conferida inclusive', r.__status === 200 && r.repetidas_movidas && r.repetidas_movidas.movidas === 3
       && [y1, y2, y3].every(id => horario(id) === c2.id), JSON.stringify(r.repetidas_movidas));
    ok('...a marcada numa coleta de outro dia e a de despacho futuro ficam', horario(y5) === hOntem && horario(y6) == null);
    ok('...a conferida continua no carrinho, e trazer não solta a trava da esquecida', db.prepare('SELECT carrinho c FROM lote WHERE id=?').get(y3).c === 'A'
       && T.esquecidas(db, { todas:true }).some(x => x.id === y3) === esqAntes);
    ok('...e a conta da resposta já diz: 5 nesta coleta', r.no_pdf && r.no_pdf.aqui === 5 && r.no_pdf.sem_coleta === 0, JSON.stringify(r.no_pdf));
    pa = H.painelUpload(db, BETO, false);
    const k2 = pa.coletas.find(c => c.id === c2.id);
    ok('a caixa da coleta diz o que o Mercado Livre manda: N vendas no PDF mais recente, e quantas estão marcadas aqui',
       k2 && k2.ml && k2.ml.no_arquivo === 7 && k2.ml.aqui === 5 && k2.vendas === 5, JSON.stringify(k2 && k2.ml));
    const deNovo = k2 ? k2.pdfs.filter(p => p.de_novo) : [];
    ok('...o PDF enviado de novo (0 novas) aparece na caixa, uma vez só, com a conta dele', deNovo.length === 1 && deNovo[0].no_arquivo === 7 && deNovo[0].novas === 0
       && deNovo[0].conta && deNovo[0].conta.aqui === 5, JSON.stringify(deNovo));
    const pH = k2 && k2.pdfs.find(p => p.arquivo === HOJE_PDF);
    ok('...e o PDF que trouxe venda nova diz quantas entraram e quantas tinha', pH && pH.novas === 2 && pH.no_arquivo === 2, JSON.stringify(pH));
    ok('...a venda de ontem que ficou sem coleta continua na linha de dias anteriores', pa.anteriores.vendas === 1, JSON.stringify(pa.anteriores));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:ONTEM_PDF, para:c2.id }, ANA);
    ok('"mover para…" do PDF de ontem traz a que sobrou, por quem o subiu', r.__status === 200 && r.movidas === 1 && horario(y4) === c2.id && horario(y5) === hOntem, JSON.stringify(r));
    /* a tarde trouxe um PDF só com a venda nova: a coleta junta os PDFs de hoje */
    const TARDE = '1765800000021.pdf';
    const t1 = insPdf(TARDE, { horario:c2.id });
    H.registrarUpload(db, caminho(TARDE), c2, ANA, { vendas:[t1], novas:1, no_arquivo:1 });
    /* e o PDF solto de manhã na caixa errada (c3), com as vendas depois trazidas por outro PDF à c2, não conta na c3 */
    H.registrarUpload(db, caminho('1765800000022.pdf'), c3, ANA, { vendas:[h1, h2], novas:0, no_arquivo:2 });
    db.prepare('UPDATE saida_upload SET em=? WHERE arquivo=?').run(hojeSql+' 08:00:00', '1765800000022.pdf');
    pa = H.painelUpload(db, ANA, false);
    const k2b = pa.coletas.find(c => c.id === c2.id), k3 = pa.coletas.find(c => c.id === c3.id);
    ok('"N vendas nesta coleta" junta os PDFs de hoje da coleta (a mesma venda conta uma vez)', k2b.ml && k2b.ml.no_arquivo === 8 && k2b.ml.pdfs === 2 && k2b.ml.aqui === 6, JSON.stringify(k2b.ml));
    ok('...e cada venda é da coleta do último PDF de hoje que a trouxe: o solto antes na caixa errada não conta nela', k3 && k3.ml === null, JSON.stringify(k3 && k3.ml));
    db.prepare("INSERT INTO lote (codigo,estagio,modalidade,srcfile,criado_em,packId) VALUES ('BK140140BEGE','pendente','coleta',?,?,'VELHA30')").run(caminho('1763000000000.pdf'), db.prepare("SELECT date(?,'-30 day') d").get(hojeSql).d + ' 10:00:00');
    pa = H.painelUpload(db, ANA, false);
    ok('a linha de dias anteriores olha só os últimos 7 dias (o tempo de vida do PDF)', !pa.anteriores || !pa.anteriores.vendas, JSON.stringify(pa.anteriores));
    /* ③ REVISÃO A: o "trazer" move só o que conta — a venda que um PDF MAIS NOVO
       levou para outra coleta não volta */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const PA = '1765800000030.pdf', PB = '1765800000031.pdf';
    const qa1 = insPdf(PA, { horario:c2.id }), qa2 = insPdf(PA, { horario:null }), qa3 = insPdf(PA, { horario:c3.id });
    H.registrarUpload(db, caminho(PA), c2, ANA, { vendas:[qa1, qa2, qa3], novas:3, no_arquivo:3 });
    db.prepare('UPDATE saida_upload SET em=? WHERE arquivo=?').run(hojeSql+' 09:00:00', PA);
    H.registrarUpload(db, caminho(PB), c3, BETO, { vendas:[qa3], novas:0, no_arquivo:1 });
    db.prepare('UPDATE saida_upload SET em=? WHERE arquivo=?').run(hojeSql+' 10:00:00', PB);
    pa = H.painelUpload(db, ANA, false);
    const kA = pa.coletas.find(c => c.id === c2.id);
    ok('③A o "trazer" da caixa promete só a venda que é do PDF dela', kA.ml && kA.ml.podem_vir === 1, JSON.stringify(kA.ml));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:PA, para:c2.id }, ANA);
    ok('③A ...e move só ela: a que o PDF mais novo levou para outra coleta fica lá', r.__status === 200 && r.movidas === 1 && horario(qa2) === c2.id && horario(qa3) === c3.id, JSON.stringify(r));
    /* ③ REVISÃO B: o mesmo PDF solto por engano na coleta errada, com "Deixar onde estão" */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const rb1 = ins({ horario:c2.id }), rb2 = ins({ horario:c2.id });
    proximos = [venda(rb1), venda(rb2)];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c3.id }, BETO);
    ok('③B o PDF solto na coleta errada pergunta', r.repetidas_fora && r.repetidas_fora.caixas === 2, JSON.stringify(r.repetidas_fora));
    pa = H.painelUpload(db, BETO, false);
    const kB3 = pa.coletas.find(c => c.id === c3.id);
    ok('③B ...e, sem a pessoa confirmar, a coleta errada não reivindica as vendas (nem o "mover para…" dele as leva)', !kB3.ml && kB3.pdfs.every(p => !p.pode_mover), JSON.stringify(kB3));
    const kB2 = pa.coletas.find(c => c.id === c2.id);
    ok('③B ...e a coleta errada não aparece como dona em lugar nenhum', !kB2.ml && !pa.coletas.some(c => c.ml), JSON.stringify(pa.coletas.map(c => c.ml)));
    /* ③ rodada 2: o PDF de "vendas do dia seguinte" que traz uma venda já numa coleta não a tira da conta dela */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const dz1 = ins({ horario:c2.id, despacho:ontem }), dz2 = ins({ horario:c2.id, despacho:ontem });
    proximos = [venda(dz1, { despacharEm:ontem }), venda(dz2, { despacharEm:ontem })];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);   // o PDF da c2 (as duas já estavam)
    proximos = [venda(dz1, { despacharEm:ontem }), venda(dz1, { packId:'NOVODS', despacharEm:amanha })];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, dia_seguinte:true }, BETO);
    pa = H.painelUpload(db, BETO, false);
    const kZ = pa.coletas.find(c => c.id === c2.id);
    ok('③2 o PDF do dia seguinte que traz uma venda da coleta não a tira da conta dela', kZ.ml && kZ.ml.no_arquivo === 2 && kZ.ml.aqui === 2, JSON.stringify(kZ.ml));
    ok('③2 ...e a conta de cada PDF é o arquivo inteiro (a soma fecha)', kZ.pdfs.every(p => p.no_arquivo == null || Object.values(p.conta).reduce((a, x) => a + (typeof x === 'number' ? x : Object.values(x).reduce((b, y) => b + y, 0)), 0) - p.conta.podem_vir === p.no_arquivo), JSON.stringify(kZ.pdfs.map(p => p.conta)));
    /* ③ rodada 2: o PDF antigo (sem conta) cuja venda um PDF mais novo trouxe para a coleta dele não oferece mover */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const LEG = '1765800000040.pdf', NOVO = '1765800000041.pdf';
    const lg = insPdf(LEG, { horario:null });
    db.prepare("INSERT INTO saida_upload (arquivo,horario_id,usuario_id,usuario_nome) VALUES (?,NULL,1,'Ana')").run(LEG);
    db.prepare('UPDATE lote SET horario_id=? WHERE id=?').run(c3.id, lg);
    H.registrarUpload(db, caminho(NOVO), c3, BETO, { vendas:[lg], novas:0, no_arquivo:1 });
    pa = H.painelUpload(db, ANA, false);
    const lgLinha = pa.coletas.find(c => c.id === c3.id).pdfs.find(p => p.arquivo === LEG);
    ok('③2 o PDF antigo sem conta não oferece mover a venda que é de um PDF mais novo', lgLinha && !lgLinha.pode_mover, JSON.stringify(lgLinha));
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:LEG, para:c2.id }, ANA);
    ok('③2 ...e o "mover" dele diz que a venda é de outro PDF', r.__status === 400 && /outro PDF|PDF mais novo/.test(r.erro || '') && horario(lg) === c3.id, JSON.stringify(r));
    /* ③ REVISÃO: o PDF só traz a venda sem coleta dos últimos 7 dias, a mesma régua da linha da 103 */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const velhaPdf = ins({ horario:null, despacho:null });
    db.prepare("UPDATE lote SET criado_em=date(?,'-20 day') WHERE id=?").run(hojeSql, velhaPdf);
    proximos = [venda(velhaPdf)];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    ok('③ a venda sem coleta de mais de 7 dias não vem com o PDF', !r.repetidas_fora, JSON.stringify(r.repetidas_fora));
    /* ③ tela: confirmar "Mover" não cria um PDF "enviado de novo" que ninguém enviou */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const mc1 = ins({ horario:c3.id }), mc2 = ins({ horario:c3.id });
    proximos = [venda(mc1), venda(mc2), venda(mc1, { packId:'NOVOMC' })];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    ok('③T o envio com venda nova e repetidas fora pergunta', r.novos === 1 && r.repetidas_fora && r.repetidas_fora.caixas === 2, JSON.stringify(r.repetidas_fora));
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id, mover_repetidas:true, arquivo_pergunta:r.saida.arquivo }, BETO);
    pa = H.painelUpload(db, BETO, false);
    const kT = pa.coletas.find(c => c.id === c2.id);
    ok('③T ...confirmado, a caixa mostra UM PDF, com as 3 vendas do arquivo e nenhum "enviado de novo"',
       kT.pdfs.length === 1 && !kT.pdfs[0].de_novo && kT.pdfs[0].novas === 1 && kT.pdfs[0].conta.aqui === 3 && kT.ml && kT.ml.aqui === 3, JSON.stringify(kT.pdfs));
    /* ③ rodada 3 */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    /* 1. a confirmação completa EXATAMENTE o envio que perguntou (o nome do arquivo vem da resposta) */
    const f1a = ins({ horario:c3.id }), f1b = ins({ horario:c3.id });
    proximos = [venda(f1a), venda(f1b), venda(f1a, { packId:'NOVOF1' })];
    let rq = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    const f1n = db.prepare("SELECT id FROM lote WHERE packId='NOVOF1'").get().id;
    proximos = [venda(f1n)];   // o PDF da manhã, só com a venda nova, no mesmo envio
    const rq2 = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    proximos = [venda(f1a), venda(f1b), venda(f1n)];
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id, mover_repetidas:true, arquivo_pergunta:rq.saida.arquivo }, BETO);
    const regF2 = db.prepare('SELECT * FROM saida_upload WHERE arquivo=?').get(rq2.saida.arquivo);
    const regF1 = db.prepare('SELECT * FROM saida_upload WHERE arquivo=?').get(rq.saida.arquivo);
    ok('③3 a confirmação completa o envio que perguntou, e não outro PDF da mesma pessoa', regF2.no_arquivo === 1 && JSON.parse(regF1.proprias).length === 3
       && db.prepare('SELECT COUNT(*) n FROM saida_upload').get().n === 2, JSON.stringify({ regF1, regF2 }));
    /* 2. a confirmação vale como agora: o PDF subido entre a pergunta e a confirmação não fica dono.
       As horas contam para trás a partir do relógio de verdade, porque a confirmação grava a hora
       real: com horas fixas (09:00, 10:00, 10:05) o caso reprovava antes das 10:05 (17/12/2026). */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const vv = ins({ horario:c3.id });
    proximos = [venda(vv)];
    H.registrarUpload(db, caminho('1765800000050.pdf'), c3, ANA, { vendas:[vv], novas:1, no_arquivo:1 });
    db.prepare("UPDATE saida_upload SET em=datetime('now','localtime','-3 minutes') WHERE arquivo=?").run('1765800000050.pdf');
    rq = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id }, BETO);
    db.prepare("UPDATE saida_upload SET em=datetime('now','localtime','-2 minutes') WHERE arquivo=?").run(rq.saida.arquivo);
    H.registrarUpload(db, caminho('1765800000051.pdf'), c3, ANA, { vendas:[vv], novas:0, no_arquivo:1 });
    db.prepare("UPDATE saida_upload SET em=datetime('now','localtime','-1 minutes') WHERE arquivo=?").run('1765800000051.pdf');
    r = await chamar('POST /api/lote/upload', { pdf:pdf64, saida:c2.id, mover_repetidas:true, arquivo_pergunta:rq.saida.arquivo }, BETO);
    pa = H.painelUpload(db, ANA, false);
    ok('③3 a venda trocada pela confirmação é da coleta certa, e a de antes não oferece trazê-la de volta',
       horario(vv) === c2.id && pa.coletas.find(c => c.id === c2.id).ml && !(pa.coletas.find(c => c.id === c3.id).ml || {}).podem_vir,
       JSON.stringify(pa.coletas.map(c => c.ml)));
    /* 3. o botão do topo diz o que o clique move */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const s1x = ins({ horario:null }), s2x = ins({ horario:null });
    H.registrarUpload(db, caminho('1765800000052.pdf'), c2, ANA, { vendas:[s1x], novas:0, no_arquivo:1 });
    H.registrarUpload(db, caminho('1765800000053.pdf'), c2, ANA, { vendas:[s2x], novas:0, no_arquivo:1 });
    pa = H.painelUpload(db, ANA, false);
    const mlx = pa.coletas.find(c => c.id === c2.id).ml;
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:mlx.arquivo, para:c2.id }, ANA);
    ok('③3 o número do botão "trazer" é o que o clique move', mlx.podem_vir === r.movidas, JSON.stringify({ mlx, r }));
    /* 4. a venda que já saiu continua na conta do PDF movido */
    limparLote(); db.prepare('DELETE FROM saida_upload').run();
    const x1 = insPdf('1765800000054.pdf', { horario:c3.id }), x2 = insPdf('1765800000054.pdf', { horario:c3.id, estagio:'carregado', conferido:hojeSql+' 09:00:00' });
    db.prepare('UPDATE lote SET saiu_em=? WHERE id=?').run(hojeSql+' 10:00:00', x2);
    H.registrarUpload(db, caminho('1765800000054.pdf'), c3, ANA, { vendas:[x1, x2], novas:2, no_arquivo:2 });
    r = await chamar('POST /api/saidas/mover-pdf', { arquivo:'1765800000054.pdf', para:c2.id }, ANA);
    pa = H.painelUpload(db, ANA, false);
    const mx = pa.coletas.find(c => c.id === c2.id).ml;
    ok('③3 o PDF movido leva a conta inteira para a caixa nova (a que já saiu também conta)', r.movidas === 1 && mx && mx.no_arquivo === 2, JSON.stringify(mx));
    const t2 = fs.readFileSync(path.join(__dirname, 'public', 'saida_upload.js'), 'utf8');
    ok('a tela escreve "vendas nesta coleta", o "enviado de novo" e a linha de dias anteriores',
       /vendas nesta coleta/.test(t2) && /enviado de novo/.test(t2) && /anteriores/.test(t2) && /antes desta melhoria/.test(t2));
    PODE = new Set();
    limparLote();
  }

  console.log('\n── R-SEQ-05: o topo da 201 é a soma dos blocos, e a atrasada tem bloco próprio ──');
  {
    const P = require('./prioridade_dia'), F = require('./fila_dia');
    RELOGIO.fixar(hojeSql + ' 12:00');
    limparLote();
    H.lancar(db, hojeSql, { coletas:[{ inicio:'15:00', fim:'17:00' }] }, ANA, 'tela');
    const Ca = H.dia(db, hojeSql).coletas.find(c => c.inicio === '15:00');
    const anterior = P.saidaAnterior(db, hojeSql);
    const velho = P.addDias(anterior, -3);
    ok('o último dia de coleta é antes de hoje e não cai em sábado nem domingo',
       anterior < hojeSql && ![0, 6].includes(new Date(anterior + 'T12:00:00').getDay()), anterior);
    const passada = db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,corte) VALUES (?,'coleta',1,'10:15','12:15','05:15')").run(velho).lastInsertRowid;
    const dataDe = (id, d) => db.prepare('UPDATE lote SET data=? WHERE id=?').run(d, id);
    const vA = ins({ despacho:null, horario:passada, sku:'BK100100BRANCO' }); dataDe(vA, velho);       // coleta de dia anterior, sem data
    const vB = ins({ despacho:null, horario:null, sku:'BK120160CINZA' }); dataDe(vB, velho);           // sem coleta, subiu antes do último dia de coleta
    const vC = ins({ despacho:null, horario:null, sku:'BK120160CINZA' }); dataDe(vC, anterior);        // sem coleta, subiu no último dia de coleta (é de hoje)
    const vD = ins({ despacho:ontem, horario:null, sku:'BK140140BEGE' });                              // prazo do ML vencido
    const vE = ins({ despacho:null, horario:Ca.id, sku:'BK100100BRANCO' });                            // coleta de hoje
    const vF = ins({ despacho:null, horario:Ca.id, sku:'BK140140BEGE', estagio:'bloqueado', impresso:null }); // bloqueada na coleta de hoje
    const vG = ins({ despacho:hojeSql, horario:passada, sku:'BK140140BEGE' });                         // a data diz hoje: a data manda
    ins({ despacho:null, mod:'agencia' });                                                             // agência: fica fora do quadro
    ins({ despacho:amanha, horario:null });                                                            // do dia seguinte: fora
    const B5 = H.blocos(db), A5 = B5.a_imprimir, b5 = B5.coletas.find(c => c.id === Ca.id);
    ok('R-SEQ-05 atrasadas: a coleta de dia anterior, a sem coleta que subiu antes e o prazo vencido (3)',
       A5.atrasadas.total === 3, JSON.stringify(A5.atrasadas));
    ok('...agrupadas pela origem: a coleta passada, o dia em que subiu, o prazo',
       A5.atrasadas.origens.map(o => o.origem).sort().join(',') === ['h:' + passada, 'd:' + velho, 'p:' + ontem].sort().join(','),
       JSON.stringify(A5.atrasadas.origens));
    const oh = A5.atrasadas.origens.find(o => o.origem === 'h:' + passada) || {};
    ok('...e a da coleta passada diz a coleta e o dia dela', /^Coleta de \d{2}\/\d{2} · 10:15–12:15$/.test(oh.rotulo || '') && oh.n === 1, JSON.stringify(oh));
    ok('a coleta de hoje tem 2, contando a bloqueada (decisão 2), marcada à parte', b5.por_imprimir === 2 && b5.bloqueadas === 1, JSON.stringify(b5));
    ok('sem coleta marcada: a que subiu no último dia de coleta e a de data de hoje (2) — decisão A',
       A5.sem_coleta.total === 2, JSON.stringify(A5.sem_coleta));
    ok('o total é a soma dos grupos (3 + 2 + 2 = 7), sem a agência e sem a do dia seguinte',
       A5.total === 7 && A5.total === A5.atrasadas.total + B5.coletas.reduce((t, c) => t + c.por_imprimir, 0) + A5.sem_coleta.total, JSON.stringify(A5));
    const velhoTopo = (await chamar('GET /api/etiqueta/coletas', {}, ANA)).a_imprimir;
    ok('a 201 recebe a conta pelo GET /api/etiqueta/coletas', velhoTopo && velhoTopo.total === 7, JSON.stringify(velhoTopo));
    const pend5 = await chamar('GET /api/pendentes', {}, ANA);
    const ls5 = Array.isArray(pend5) ? pend5 : Object.values(pend5).filter(x => x && x.codigo);
    const linA = ls5.find(x => x.codigo === 'BK100100BRANCO' && x.atrasada === 1);
    ok('a lista marca a atrasada pela régua nova, com a origem (para o bloco ATRASADAS)', linA && linA.origem === 'h:' + passada, JSON.stringify(ls5));
    ok('...e a que subiu no último dia de coleta não é atrasada', ls5.some(x => x.codigo === 'BK120160CINZA' && x.atrasada === 0 && x.origem === null));
    r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK100100BRANCO' });
    ok('decisão B: o bipe pega a atrasada antes da venda da coleta de hoje', r.pedido && r.pedido.id === vA, JSON.stringify(r.pedido));
    ok('...e diz de onde ela veio, para conferir no ML', r.atrasada && /^Coleta de /.test(r.atrasada.rotulo), JSON.stringify(r.atrasada));
    ok('...sem o aviso de fora da vez', !r.fora_da_vez);
    db.prepare("UPDATE lote SET estagio='cancelado' WHERE id=?").run(vA);
    r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK100100BRANCO' });
    ok('sem a atrasada, o bipe volta à coleta de hoje, sem o aviso de atrasada', r.pedido && r.pedido.id === vE && !r.atrasada, JSON.stringify(r));
    ok('a ordem do bipe sem o último dia de coleta é a de antes', !/CASE WHEN/.test(F.ORDEM_BIPE('l').split(',')[0]));
    let recusou = false; try{ F.ATRASADA('l', "2026-01-01' OR 1=1 --"); }catch(e){ recusou = true; }
    ok('a régua recusa um dia fora do formato (ele entra escrito no SQL)', recusou);
    const t5 = fs.readFileSync(path.join(__dirname, 'public', 'embalagem.html'), 'utf8');
    ok('a 201 desenha o quadro do topo e o bloco ATRASADAS pela conta do servidor (a_imprimir)',
       /id="quadro201"/.test(t5) && /function desenharQuadro/.test(t5) && /function blocoAtrasadas/.test(t5) && /a_imprimir/.test(t5) && /ATRASADAS/.test(t5));
    ok('...e a frase de antes ("N pra coleta" no despacho) só sem o quadro', /pendentes_coleta>0 && !\(SEQ&&SEQ\.a_imprimir\)/.test(t5));
    /* ③ REVISÃO (21/12/2026) */
    limparLote();
    const agPassada = db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,corte) VALUES (?,'agencia',1,NULL,'15:00',NULL)").run(velho).lastInsertRowid;
    const aA = ins({ despacho:null, horario:agPassada, mod:'agencia', sku:'BK120160CINZA' }); dataDe(aA, velho);
    const aB = ins({ despacho:hojeSql, mod:'agencia', sku:'BK120160CINZA' });
    r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK120160CINZA' });
    ok('③ a agência fica como estava: sem data, marcada numa saída de agência passada, não é atrasada', !r.atrasada, JSON.stringify(r.atrasada));
    const pAg = await chamar('GET /api/pendentes', {}, ANA);
    ok('...nem na lista', Object.values(pAg).filter(x => x && x.codigo && x.modalidade === 'agencia').every(x => x.atrasada === 0), JSON.stringify(pAg));
    ok('...e a ordem do bipe da agência é a de antes (a sem data primeiro)', r.pedido && r.pedido.id === aA, JSON.stringify(r.pedido));
    limparLote();
    ins({ despacho:ontem, mod:'agencia', sku:'BK120160CINZA' });
    r = await chamar('GET /api/proximo/:sku', {}, ANA, { sku:'BK120160CINZA' });
    ok('③2 a agência de prazo vencido não ganha o aviso novo de "venda atrasada" (fica como estava)', r.pedido && !r.atrasada, JSON.stringify(r.atrasada));
    limparLote();
    const vVenc = ins({ despacho:ontem, horario:Ca.id, sku:'BK140140BEGE' });
    const B6 = H.blocos(db), b6 = B6.coletas.find(c => c.id === Ca.id), st6 = H.status(db).coletas.find(c => c.id === Ca.id);
    ok('③ a venda de prazo vencido marcada na coleta de hoje fica na coleta (não aparece "entregue")',
       b6.por_imprimir === 1 && !b6.entregue && B6.a_imprimir.atrasadas.total === 0, JSON.stringify({ b6, A:B6.a_imprimir }));
    ok('...e o bloco e a faixa da próxima coleta dizem o mesmo número', st6 && st6.por_imprimir === b6.por_imprimir, JSON.stringify(st6));
    const pV = Object.values(await chamar('GET /api/pendentes', {}, ANA)).filter(x => x && x.codigo);
    ok('...e a lista a põe no bloco da coleta, com o "fora do prazo" da data', pV.some(x => x.horario_id === Ca.id && x.atrasada === 0 && x.atrasados === 1), JSON.stringify(pV));
    ok('③ a tela não conta a bloqueada em "pra imprimir agora", e pinta a atrasada sem data como atrasada',
       /bloqueadasTot/.test(t5) && /function ehAtrasada/.test(t5) && /ehAtrasada\(v\)\?'#c0392b'/.test(t5) && /r\.atrasada/.test(t5.slice(t5.indexOf('function linhasPend'))));
    ok('③2 a frase da atrasada sem data não fala em coleta (a que subiu sem coleta nunca teve uma), e o "0 na coleta" não aparece',
       !/a coleta dela já passou/.test(t5) && /A\.total-bloqueadasTot>0/.test(t5));
    void vB; void vC; void vD; void vF; void vG; void vVenc; void aB;
    limparLote();
  }

  /* 2. o seq_desde nasce no dia seguinte ao do deploy */
  const db2 = new (require('better-sqlite3'))(':memory:');
  db2.exec("CREATE TABLE lote (id INTEGER PRIMARY KEY)");
  T.garantirSchema(db2);
  ok('R2 a caixa esquecida só conta a partir do dia SEGUINTE ao deploy', db2.prepare("SELECT valor FROM config WHERE chave='seq_desde'").get().valor === amanha);

  console.log('\n' + (falhas ? 'FALHARAM ' + falhas + ' de ' + casos : 'todos os ' + casos + ' casos passaram'));
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ESTOUROU — ' + (e && e.stack || e)); process.exit(1); });
