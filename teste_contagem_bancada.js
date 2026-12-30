#!/usr/bin/env node
/* teste_contagem_bancada.js — a mesa da Embalagem contada por SKU, com aprovação
 * (spec CONTAGEM-DA-BANCADA, 30/12/2026, R-BAN-04).
 *
 *   node teste_contagem_bancada.js
 *
 * Banco temporário, rotas de verdade, sem porta.
 */
const Database = require('better-sqlite3'), fs = require('fs'), os = require('os'), path = require('path');
let n = 0, falhas = 0;
const ok = (d, c, x) => { n++; if(c) console.log('  ok  ' + n + ' — ' + d); else { falhas++; console.log('  FALHOU ' + n + ' — ' + d + (x !== undefined ? '\n         ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); } };
const eq = (d, a, e) => ok(d, JSON.stringify(a) === JSON.stringify(e), 'esperado ' + JSON.stringify(e) + ', veio ' + JSON.stringify(a));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-cont-')); process.env.PCP_DIR = tmp;
process.on('exit', () => { try{ fs.rmSync(tmp, { recursive:true, force:true }); }catch(e){} });
const db = new Database(path.join(tmp, 't.db'));
db.exec(`CREATE TABLE modelo (id INTEGER PRIMARY KEY, codigo TEXT, nome TEXT, exige_medida INTEGER DEFAULT 1, sob_medida INTEGER DEFAULT 0);
  CREATE TABLE skus (codigo TEXT PRIMARY KEY, descricao TEXT DEFAULT '', cor TEXT DEFAULT '', estoque INTEGER DEFAULT 0, alvo INTEGER DEFAULT 0, modelo_id INTEGER,
    largura_cm INTEGER, altura_cm INTEGER, cor_codigo TEXT, tecido_codigo TEXT, ativo INTEGER DEFAULT 1, tem_ficha INTEGER DEFAULT 1);
  CREATE TABLE cor (codigo TEXT PRIMARY KEY, nome TEXT); CREATE TABLE tecido (codigo TEXT PRIMARY KEY, nome TEXT);
  CREATE TABLE fila (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, modo TEXT DEFAULT 'hoje', situacao TEXT DEFAULT 'aguardando',
    revisado_em TEXT DEFAULT (datetime('now','localtime')), embalado_em TEXT, data TEXT DEFAULT (date('now','localtime')), teste INTEGER DEFAULT 0, revisao_id INTEGER);
  CREATE TABLE producao (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, qtd INTEGER, produzido INTEGER DEFAULT 0, data TEXT DEFAULT (date('now','localtime')),
    origem TEXT DEFAULT 'manual', urgente INTEGER DEFAULT 0, teste INTEGER DEFAULT 0);
  CREATE TABLE revisao (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, inicio TEXT, fim TEXT, segundos INTEGER, data TEXT DEFAULT (date('now','localtime')),
    criado_em TEXT DEFAULT (datetime('now','localtime')), modo TEXT DEFAULT 'hoje', teste INTEGER DEFAULT 0, usuario_id INTEGER, usuario_nome TEXT);
  CREATE TABLE componente (id INTEGER PRIMARY KEY, nome TEXT, unidade TEXT);
  CREATE TABLE ficha_formula (id INTEGER PRIMARY KEY, modelo_id INTEGER, etapa TEXT, ordem INTEGER, ativo INTEGER DEFAULT 1);
  INSERT INTO modelo (id,nome,exige_medida,sob_medida) VALUES (1,'Rolô',1,0),(2,'Kit',0,0),(3,'Sob medida',0,1); INSERT INTO componente VALUES (2,'Tubo 32','m');
  INSERT INTO ficha_formula VALUES (10,1,'corte_tecido',1,1),(11,1,'corte_tubo',2,1);
  INSERT INTO skus (codigo,cor,cor_codigo,modelo_id,largura_cm,altura_cm,ativo) VALUES ('BEGE','BEGE','BEGE',1,150,150,1),('CINZA','CINZA','CINZA',1,150,150,1),
    ('BRANCO','BRANCO','BRANCO',1,120,150,1),('PRETO','PRETO','PRETO',1,100,150,1),('VELHO','X','X',1,90,90,0),('PARADO','X','X',1,95,95,0),('KIT32','','',2,NULL,NULL,1),('SOBMEDIDA','','',3,NULL,NULL,1);`);
require('./ficha_dominio').calcularFicha = (d, sku) => ({ sku, linhas:[{ formula_id:10, componente_id:9, corte:{ largura:147, altura:165 } }, { formula_id:11, componente_id:2, componente_nome:'Tubo 32', corte:{ largura:147 } }] });
const LIVRO = require('./estoque_dominio'); LIVRO.garantirSchema(db);
const rotas = {}, mw = [], audit = [];
const app = { get:(p, ...h) => { rotas['GET ' + p] = h[h.length - 1]; }, post:(p, ...h) => { rotas['POST ' + p] = h[h.length - 1]; }, delete(){}, use:f => mw.push(f),
  locals:{ acesso:{ auditar:(r, c, a, d) => audit.push([c, a, d]), podePermissao:() => true } } };
require('./codigo_serie')(app, db); const TRAD = mw[0];
/* uma conferência antiga da Embalagem aberta no dia do deploy */
const VELHA = require('./bancada_conferencia'); VELHA.garantirSchema(db);
db.prepare("INSERT INTO bancada_conferencia (local,foto,situacao) VALUES ('embalagem','[]','aberta')").run();
for(const m of ['exp_route','coleta_horario_route','mont_route','revisao_route','plan_route','producao_route','bancada_conferencia_route']) require('./' + m)(app, db);
require('./baixa_dominio').garantirSchema(db);
db.prepare("INSERT INTO config (chave,valor) VALUES ('emb_minimo_seg','0') ON CONFLICT(chave) DO UPDATE SET valor='0'").run();
const ANA = { id:1, nome:'Ana' }, JOAO = { id:2, nome:'João' }, RUI = { id:3, nome:'Rui' }, SUP = { id:9, nome:'Sônia' };
function ch(m, p, b, u){ const o = { status:200 }, res = { status(c){ o.status = c; return res; }, json(x){ o.body = x; return res; }, set(){ return res; } };
  const req = { method:m, path:p, url:p, body:b || {}, params:{}, query:{}, headers:{}, usuario:u }; TRAD(req, res, () => {}); rotas[m + ' ' + p](req, res); return o; }
const K = require('./contagem_bancada');
const R = '/api/bancada/embalagem/contagem';
const c = (acao, b, u) => ch('POST', R + '/' + acao, b, u === undefined ? ANA : u);
const digitar = (codigo, q, u) => c('contar', { codigo, quantidade:q }, u);
const fim = (b, u) => c('terminar', Object.assign({ brancos:true }, b), u);
const pend = () => ch('GET', '/api/producao/corrigir', {}, SUP).body.contagens;
const it = codigo => pend().flatMap(x => x.itens.map(i => Object.assign({ cid:x.id }, i))).find(i => i.codigo === codigo);
const aprovar = (codigo, u) => { const i = it(codigo); return ch('POST', '/api/producao/corrigir/contagem-aprovar', { id:i.cid, codigos:[codigo], motivo:'contado' }, u || SUP); };
const naFila = k => db.prepare("SELECT COUNT(*) n FROM fila WHERE codigo=? AND situacao='aguardando'").get(k).n;
const por = (k, q, modo) => { for(let i = 0; i < q; i++) db.prepare('INSERT INTO fila (codigo,modo) VALUES (?,?)').run(k, modo || 'estoque'); };
const saldos = () => db.prepare('SELECT codigo, estoque FROM skus ORDER BY codigo').all().map(x => x.codigo + x.estoque).join();
const limpa = () => { db.exec("DELETE FROM fila; DELETE FROM embalagem_reserva; UPDATE persiana SET situacao='embalada'; UPDATE bancada_contagem SET situacao='fechada'; UPDATE bancada_contagem_item SET estado='aprovado' WHERE estado IN ('aguardando','recontar');"); };
const embalar = (corpo, u) => ch('POST', '/api/montagem', Object.assign({ segundos:90, kit_ok:1, pagina:2 }, corpo), u || RUI);

const ETQ = require('./etiqueta_producao'), CORTE = require('./corte_bancada'), MONT = require('./montagem_persiana');
ETQ.imprimirMaco(db, 'TC', 20, ANA); ETQ.imprimirMaco(db, 'TB', 20, ANA);
const ps = ETQ.imprimirPersianas(db, [{ sku:'BEGE', quantidade:20 }], 'dia', ANA).etiquetas.map(e => e.codigo);
const cod = (t, i) => t + String(i).padStart(6, '0');
CORTE.iniciar(db, { tipo:'tecido', item:'BEGE', quantidade:20, etiqueta:cod('TC', 1) }, ANA); for(let i = 2; i <= 20; i++) CORTE.bipar(db, cod('TC', i), ANA);
CORTE.iniciar(db, { tipo:'tubo', item:'c2:147', quantidade:20, etiqueta:cod('TB', 1) }, ANA); for(let i = 2; i <= 20; i++) CORTE.bipar(db, cod('TB', i), ANA);
const montar = i => { MONT.iniciar(db, { sku:'BEGE', quantidade:1 }, JOAO); for(const x of [ps[i], cod('TC', i + 1), cod('TB', i + 1), ps[i]]) MONT.bipar(db, x, JOAO); };
const revisar = i => ch('POST', '/api/revisao', { codigo:ps[i], segundos:60 }, RUI);
const sit = i => db.prepare('SELECT situacao s FROM persiana WHERE codigo=?').get(ps[i]).s;

console.log('\n── 1. a tela e a contagem cega ──');
eq('a conferência antiga aberta na Embalagem foi cancelada no boot', db.prepare("SELECT situacao s FROM bancada_conferencia WHERE local='embalagem'").get().s, 'cancelada');
eq('a página antiga (Começar por bipe) é mandada recarregar', [ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA).status, /recarregue/i.test(ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA).body.erro)], [409, true]);
por('CINZA', 5, 'hoje'); por('BRANCO', 4); por('PARADO', 1); por('SOBMEDIDA', 1);
const s0 = saldos();
eq('sem login é 401', c('iniciar', {}, null).status, 401);
let r = c('iniciar');
eq('aparecem todos os SKUs de persiana ativos, e o que estiver na lista (inativo, sob medida)', r.body.aberta.itens.map(i => i.codigo).sort(), ['BEGE','BRANCO','CINZA','PARADO','PRETO','SOBMEDIDA']);
ok('⚠ o número do sistema não viaja para a 102', !/"(lista|na_lista|foto|sistema|foto_ini)"/.test(JSON.stringify(r.body) + JSON.stringify(ch('GET', R, {}, ANA).body)), r.body);
eq('uma contagem de cada vez', c('iniciar', {}, RUI).status, 409);
eq('quantidade impossível é recusada', [-1, 1.5, 'x', '', null, 1000].map(q => digitar('CINZA', q).status), [400,400,400,400,400,400]);
eq('SKU que não está na tela é recusado', digitar('KIT32', 1).status, 404);
eq('o digitado fica gravado', [digitar('CINZA', 3).status, ch('GET', R, {}, RUI).body.aberta.itens.find(i => i.codigo === 'CINZA').contado], [200, 3]);
digitar('BRANCO', 4); digitar('PRETO', 2);
r = c('terminar', {});
eq('o que ficou em branco pede confirmação, e nada fecha', [r.status, r.body.motivo, r.body.brancos.slice().sort(), pend().length], [409, 'brancos', ['BEGE','PARADO','SOBMEDIDA'], 0]);
r = fim(); eq('confirmado, vai para aprovação', [r.status, r.body.aguardando], [200, 4]);
eq('só o que não bateu aparece, com sistema e contado', pend()[0].itens.map(i => [i.codigo, i.lista, i.contado, i.saem, i.entram]).sort(), [['CINZA',5,3,2,0],['PARADO',1,0,1,0],['PRETO',0,2,0,2],['SOBMEDIDA',1,0,1,0]]);
eq('nada muda antes da aprovação', ['CINZA','BRANCO','PRETO','PARADO'].map(naFila), [5,4,0,1]);
eq('a pendência aparece na central', require('./pendencias_dominio').LINHAS.find(l => l.chave === 'bancada_conferencia').contar(db).n, 1);

console.log('\n── 2. aprovar ──');
eq('quem contou não aprova, nem que tenha a chave', aprovar('CINZA', ANA).status, 403);
eq('...e a pendência não é dela', [ANA, SUP].map(u => require('./pendencias_dominio').LINHAS.find(l => l.chave === 'bancada_conferencia').minha(db, { quem:u }).n), [0, 1]);
eq('sem motivo é 400', ch('POST', '/api/producao/corrigir/contagem-aprovar', { id:it('CINZA').cid, codigos:['CINZA'] }, SUP).status, 400);
const velhas = db.prepare("SELECT id FROM fila WHERE codigo='CINZA' ORDER BY id LIMIT 2").all().map(x => x.id);
r = aprovar('CINZA'); eq('a menos: saem 2', [r.status, naFila('CINZA')], [200, 3]);
eq('...as linhas mais antigas', velhas.filter(i => db.prepare('SELECT 1 FROM fila WHERE id=?').get(i)), []);
eq('a mais: entram 2, como reposição e com a contagem ligada', [aprovar('PRETO').status, db.prepare("SELECT modo, contagem_id IS NOT NULL c, COUNT(*) n FROM fila WHERE codigo='PRETO'").get()], [200, { modo:'estoque', c:1, n:2 }]);
eq('...o estoque não se mexe', saldos(), s0);
eq('...e a peça que entrou embala, e aí soma +1', [embalar({ codigo:'PRETO' }).status, db.prepare("SELECT estoque e FROM skus WHERE codigo='PRETO'").get().e, naFila('PRETO')], [200, 1, 1]);
ok('o livro continua batendo com o saldo', db.prepare("SELECT s.codigo FROM skus s WHERE s.estoque <> COALESCE((SELECT SUM(delta) FROM movimento_estoque m WHERE m.codigo=s.codigo),0)").all().length === 0);
eq('aprovar duas vezes é 409, e não aplica de novo', (() => { const i = db.prepare("SELECT contagem_id c FROM bancada_contagem_item WHERE codigo='CINZA'").get(); return [ch('POST', '/api/producao/corrigir/contagem-aprovar', { id:i.c, codigos:['CINZA'], motivo:'x' }, SUP).status, naFila('CINZA')]; })(), [409, 3]);
ok('quem, o motivo e a cópia das linhas ficam gravados', (() => { const x = db.prepare("SELECT * FROM bancada_contagem_item WHERE codigo='CINZA'").get(); return x.decidido_por === 'Sônia' && x.decidido_por_id === 9 && x.motivo === 'contado' && JSON.parse(x.resultado).sairam.length === 2; })());
ok('...e na auditoria', audit.some(a => a[1] === 'contagem_aprovada'));
aprovar('PARADO'); aprovar('SOBMEDIDA');
eq('decidido tudo, a contagem fecha', [pend().length, db.prepare('SELECT situacao s FROM bancada_contagem').get().s], [0, 'fechada']);

console.log('\n── 3. mexeu durante a contagem ──');
limpa(); por('CINZA', 5); c('iniciar'); digitar('CINZA', 3); embalar({ codigo:'CINZA' });
r = fim(); eq('a lista do SKU mudou: só ele se reconta', [r.body.aguardando, r.body.recontar, pend().length], [0, ['CINZA'], 0]);
ok('...a tela diz por quê', /mexeram/i.test(ch('GET', R, {}, ANA).body.aberta.itens.find(i => i.codigo === 'CINZA').aviso));
digitar('CINZA', 2); fim(); eq('recontado: 4 na lista, 2 contadas', [it('CINZA').lista, it('CINZA').saem], [4, 2]);
for(let i = 0; i < 2; i++) embalar({ codigo:'CINZA' });
aprovar('CINZA'); eq('a bancada embalou as 2 de verdade antes da aprovação: as 2 fantasmas saem', naFila('CINZA'), 0);
limpa(); por('CINZA', 5); c('iniciar'); digitar('CINZA', 3); fim(); por('CINZA', 2);
aprovar('CINZA'); eq('2 chegaram depois da contagem: 5 + 2 − 2 = 5', naFila('CINZA'), 5);
limpa(); por('CINZA', 3); c('iniciar'); digitar('CINZA', 1); fim();
db.exec("DELETE FROM fila WHERE id IN (SELECT id FROM fila WHERE codigo='CINZA' ORDER BY id LIMIT 2)");
eq('a fantasma que já saiu pela Mesa não se cobra da peça contada', [aprovar('CINZA').status, naFila('CINZA')], [200, 1]);
/* ③ REVISÃO, rodada 2: um SKU sendo embalado sem parar não prende os outros */
limpa(); por('CINZA', 3); por('PRETO', 2); c('iniciar'); digitar('CINZA', 2); digitar('PRETO', 1); ch('POST', '/api/montagem/reservar', { codigo:'CINZA' }, RUI); r = fim();
eq('o SKU a recontar fica aberto sozinho, e os outros vão para a aprovação', [r.body.recontar, r.body.aguardando, pend()[0].itens.map(i => i.codigo), r.body.situacao.aberta.parcial, r.body.situacao.aberta.itens.map(i => i.codigo)], [['CINZA'], 1, ['PRETO'], true, ['CINZA']]);
db.exec('DELETE FROM embalagem_reserva'); eq('...o que saiu para aprovação se aprova', aprovar('PRETO').status, 200); digitar('CINZA', 2); fim(); eq('...e o recontado vai depois', it('CINZA').saem, 1);
limpa(); c('iniciar'); por('BRANCO', 1);
r = fim(); eq('o SKU em branco cuja peça chegou no meio não vira peça a menos', [r.body.aguardando, r.body.recontar, naFila('BRANCO')], [0, [], 1]);
limpa(); por('BRANCO', 2); c('iniciar'); por('BRANCO', 1);
r = fim(); eq('em branco, com peça antes e peça chegando: reconta', r.body.recontar, ['BRANCO']); c('cancelar');
/* a peça na mão de quem embala */
const pega = () => ch('POST', '/api/montagem/reservar', { codigo:'CINZA' }, RUI), larga = () => db.exec('DELETE FROM embalagem_reserva');
limpa(); por('CINZA', 3); pega(); c('iniciar'); digitar('CINZA', 3); r = fim();
eq('a que está na mão de quem embala se conta junto: bate', [r.body.aguardando, r.body.recontar], [0, []]);
limpa(); por('CINZA', 3); pega(); c('iniciar'); digitar('CINZA', 2); larga(); r = fim();
eq('⚠ estava na mão ao digitar e voltou à mesa: reconta, e não tira peça que existe', [r.body.aguardando, r.body.recontar], [0, ['CINZA']]); c('cancelar');
limpa(); por('CINZA', 3); c('iniciar'); digitar('CINZA', 2); pega(); r = fim();
eq('⚠ peça na mão no "Terminei" não esconde a fantasma: reconta', r.body.recontar, ['CINZA']);
larga(); digitar('CINZA', 2); fim(); eq('...e recontada com a mão livre, aparece', it('CINZA').saem, 1);
limpa(); por('CINZA', 3); pega(); c('iniciar'); larga(); r = fim(); eq('em branco, com peça na mão no começo: reconta', r.body.recontar, ['CINZA']); c('cancelar');
limpa(); por('CINZA', 2); c('iniciar'); digitar('CINZA', 0); fim(); ch('POST', '/api/montagem/reservar', { codigo:'CINZA' }, RUI);
r = aprovar('CINZA'); eq('⚠ a reservada não sai: o SKU continua esperando, e nada dele muda', [r.status, r.body.ficaram, naFila('CINZA'), it('CINZA').saem], [200, ['CINZA'], 2, 2]);
ch('POST', '/api/montagem/cancelar', { codigo:'CINZA', segundos:1 }, RUI); db.exec('DELETE FROM embalagem_reserva');
aprovar('CINZA'); eq('...solta a reserva, aprova', naFila('CINZA'), 0);

console.log('\n── 4. as numeradas ──');
limpa(); for(const i of [0, 1, 2]){ montar(i); revisar(i); } por('BEGE', 2);
c('iniciar'); digitar('BEGE', 5); r = fim(); eq('bateu: ninguém bipa nada', [r.body.aguardando, r.body.bipar], [0, []]);
c('iniciar'); digitar('BEGE', 3); r = fim();
eq('não bateu e há numeradas: pede para bipar', [r.body.bipar, r.body.aguardando], [['BEGE'], 0]);
const todas = (q) => c('bipadas', { codigo:'BEGE', sem_numero:q === undefined ? ch('GET', R, {}, ANA).body.aberta.itens.find(i => i.codigo === 'BEGE').sem_numero : q });
const bipar = (i, codigo) => c('bipar', { codigo:codigo || ps[i] });
bipar(0); eq('bipar a mesma duas vezes não conta em dobro', [bipar(0).body.bom, ch('GET', R, {}, ANA).body.aberta.itens.find(i => i.codigo === 'BEGE').bipadas.length], [false, 1]);
bipar(1); todas(); r = fim(); eq('bipadas as que existem, vai para aprovação', r.body.aguardando, 1);
eq('...saem a Nº 3 e uma sem número', [it('BEGE').saem, it('BEGE').series_saem.length], [2, 1]);
aprovar('BEGE'); eq('...sai exatamente a que não foi bipada', [sit(0), sit(1), sit(2), naFila('BEGE')], ['revisada','revisada','retirada',3]);
eq('...e a retirada não embala', embalar({ codigo:ps[2] }).status, 409);
/* a retirada aparece: já foi revisada, e entra com a aprovação */
c('iniciar'); digitar('BEGE', 4); fim(); [0, 1, 2].forEach(i => bipar(i)); todas(); fim();
eq('a numerada já revisada que reapareceu entra', [it('BEGE').entram, it('BEGE').series_entram.length], [1, 1]);
aprovar('BEGE'); eq('...ligada à revisão dela, e embala pela etiqueta', [naFila('BEGE'), sit(2), embalar({ codigo:ps[2] }).status, sit(2)], [4, 'revisada', 200, 'embalada']);
/* a nunca revisada e a já embalada nunca entram */
montar(3); c('iniciar'); digitar('BEGE', 5); fim(); [0, 1].forEach(i => bipar(i));
r = bipar(3); ok('a só montada: vai para a Revisão', r.body.bom === false && /Revisão/.test(r.body.msg), r.body);
r = bipar(2); ok('a já embalada: vai para o estoque', r.body.bom === false && /já foi embalada/.test(r.body.msg), r.body);
todas(); r = fim();
eq('...e nenhuma das duas entra: 5 contadas − 2 = as 3 da lista', [r.body.aguardando, naFila('BEGE'), sit(2), sit(3)], [0, 3, 'embalada', 'montada']);
limpa(); montar(4); revisar(4); montar(5); revisar(5); c('iniciar'); digitar('BEGE', 1); fim(); bipar(4); bipar(5); todas();
r = fim(); eq('bipou mais numeradas do que contou: pede para contar de novo', [r.body.recontar, r.body.aguardando], [['BEGE'], 0]);
eq('digitar de novo zera os bipes', digitar('BEGE', 0).body.aberta.itens.find(i => i.codigo === 'BEGE').bipadas, []);
r = fim(); eq('contou zero: não há o que bipar, e as duas saem', [r.body.bipar, it('BEGE').saem], [[], 2]);
eq('etiqueta de tecido é recusada', (c('iniciar'), bipar(0, cod('TC', 1)).status), 400);
eq('numerada de SKU que não pediu bipe avisa', bipar(4).body.bom, false); c('cancelar');

/* ③ REVISÃO: a numerada esquecida no bipe não vira "peça sem número" calada */
limpa(); for(const i of [6, 7, 8]){ montar(i); revisar(i); } c('iniciar'); digitar('BEGE', 2); fim(); bipar(6);
r = c('bipadas', { codigo:'BEGE' }); eq('contou 2 e bipou 1: pergunta se há 1 sem número', [r.status, r.body.motivo, r.body.sem_numero], [409, 'sem_numero', 1]);
bipar(7); eq('...bipou a esquecida: nada a perguntar', c('bipadas', { codigo:'BEGE' }).status, 200); fim(); eq('...e sai só a que falta', [it('BEGE').saem, it('BEGE').entram], [1, 0]);
limpa(); montar(9); c('iniciar'); digitar('BEGE', 1); fim(); r = todas(1); fim();
eq('peça "sem número" com numerada do SKU por revisar: a 401 avisa', [it('BEGE').entram, it('BEGE').por_revisar], [1, 1]);
limpa(); montar(10); revisar(10); const COR = require('./correcoes'); COR.garantirSchema(db);
const lf = db.prepare("SELECT id FROM fila WHERE codigo='BEGE'").get().id, corr = COR.executar(db, { acao:'fila', tipo:'fila', id:lf, motivo:'não estava', quem:SUP });
c('iniciar'); digitar('BEGE', 1); fim(); bipar(10); todas(); fim(); aprovar('BEGE'); eq('a tirada pela Mesa voltou pela contagem', naFila('BEGE'), 1);
let recusou = false; try{ db.transaction(() => COR.desfazer(db, { id:db.prepare('SELECT MAX(id) i FROM correcao').get().i, motivo:'x', quem:SUP }))(); }catch(e){ recusou = true; }
eq('⚠ desfazer a correção depois disso não duplica a linha', [recusou, naFila('BEGE')], [true, 1]);

limpa(); por('CINZA', 1); COR.executar(db, { acao:'fila', tipo:'fila', id:db.prepare("SELECT id FROM fila WHERE codigo='CINZA'").get().id, motivo:'x', quem:SUP });
const cAnt = db.prepare('SELECT MAX(id) i FROM correcao').get().i; c('iniciar'); digitar('CINZA', 1); fim(); aprovar('CINZA'); recusou = false;
try{ db.transaction(() => COR.desfazer(db, { id:cAnt, quem:SUP }))(); }catch(e){ recusou = true; }
eq('...nem a peça sem número', [recusou, naFila('CINZA')], [true, 1]);
COR.executar(db, { acao:'fila', tipo:'fila', id:db.prepare("SELECT id FROM fila WHERE codigo='CINZA'").get().id, motivo:'x', quem:SUP });
db.exec("UPDATE bancada_contagem_item SET contado_em='2020-01-01 00:00:00'"); COR.desfazer(db, { id:db.prepare('SELECT MAX(id) i FROM correcao').get().i, quem:SUP }); eq('...e, contada ANTES da correção, o desfazer vale', naFila('CINZA'), 1);

console.log('\n── 5. recontar e substituir ──');
limpa(); por('CINZA', 5); por('BRANCO', 2); c('iniciar'); digitar('CINZA', 3); digitar('BRANCO', 1); fim();
const id1 = it('CINZA').cid;
r = ch('POST', '/api/producao/corrigir/contagem-recontar', { id:id1, codigos:['CINZA'] }, SUP);
let a = ch('GET', R, {}, RUI).body.aberta;
eq('mandado recontar: abre na 102 só esse SKU', [r.status, a.parcial, a.itens.map(i => i.codigo)], [200, true, ['CINZA']]);
eq('...e o outro continua esperando', pend()[0].itens.map(i => i.codigo), ['BRANCO']);
eq('na recontagem, em branco não vale zero', fim({}, RUI).status, 400);
digitar('CINZA', 4, RUI); fim({}, RUI); eq('recontado por outra pessoa: vale o novo', [it('CINZA').contado, it('CINZA').saem], [4, 1]);
eq('...e agora a Ana, que não recontou, pode aprovar esse', aprovar('CINZA', ANA).status, 200);
ch('POST', '/api/producao/corrigir/contagem-recontar', { id:id1, codigos:['BRANCO'] }, SUP); c('cancelar');
eq('cancelar a recontagem devolve o SKU para a aprovação', pend()[0].itens.map(i => i.codigo), ['BRANCO']);
c('iniciar'); eq('dá para começar outra com uma esperando', ch('GET', R, {}, ANA).body.aberta !== null, true);
eq('...e a antiga continua até o "Terminei"', pend().length, 1);
digitar('BRANCO', 0); digitar('CINZA', 4); fim();
eq('...a nova substitui a antiga', [pend().length, it('BRANCO').contado, db.prepare('SELECT situacao s FROM bancada_contagem WHERE id=?').get(id1).s], [1, 0, 'substituida']);
/* a conferência antiga, por bipe, que esperava decisão no dia do deploy */
limpa(); por('CINZA', 3); VELHA.iniciar(db, 'embalagem', ANA); VELHA.terminar(db, 'embalagem', ANA);
eq('a antiga que esperava continua decidível na 401', ch('GET', '/api/producao/corrigir', {}, SUP).body.conferencias.length, 1);
c('iniciar'); digitar('CINZA', 1); fim();
eq('...e a contagem nova a substitui: a mesma peça não sai duas vezes', [ch('GET', '/api/producao/corrigir', {}, SUP).body.conferencias.length, it('CINZA').saem], [0, 2]);
/* tudo bateu */
limpa(); por('CINZA', 2); c('iniciar'); digitar('CINZA', 2); r = fim();
eq('tudo batendo fecha sozinha', [r.body.aguardando, pend().length, ch('GET', R, {}, ANA).body.aberta, ch('GET', R, {}, ANA).body.ultima.dias], [0, 0, null, 0]);
/* várias de uma vez, numa transação */
limpa(); por('CINZA', 2); por('BRANCO', 2); c('iniciar'); fim();
r = ch('POST', '/api/producao/corrigir/contagem-aprovar', { id:it('CINZA').cid, codigos:['CINZA','BRANCO'], motivo:'mesa vazia' }, SUP);
eq('aprovar todos', [r.status, r.body.aprovados, naFila('CINZA') + naFila('BRANCO')], [200, ['CINZA','BRANCO'], 0]);
/* a Revisão passa a pedir a peça certa */
ok('revisada depois da contagem: a 401 avisa quem aprova', (() => { limpa(); c('iniciar'); digitar('PRETO', 1); fim();
  db.prepare("INSERT INTO revisao (codigo,segundos,criado_em) VALUES ('PRETO',60,datetime('now','localtime','+1 minute'))").run(); return it('PRETO').revisadas_depois === 1; })());

console.log('\n── 6. o banco como o db.js o cria ──');
/* ③ REVISÃO: a tabela montada à mão aqui tinha `ativo`, e a de verdade não tem: o "Começar" dava 500 */
const banco = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-cont-db-'));
const saiu = require('child_process').spawnSync(process.execPath, ['-e', `const db=require('./db');const K=require('./contagem_bancada');
  db.exec("INSERT INTO skus (codigo,largura_cm,altura_cm) VALUES ('BK1',100,100)"); K.garantirSchema(db); db.exec("INSERT INTO fila (codigo) VALUES ('BK1')");
  const q={id:1,nome:'Ana'}; K.iniciar(db,q); K.contar(db,'BK1',3,q); const r=K.terminar(db,false,q); const p=K.pendentes(db,{id:2,nome:'Rui'})[0];
  const a=K.aprovar(db,p.id,['BK1'],'x',{id:2,nome:'Rui'}); console.log('FIM '+JSON.stringify([r.aguardando,a.entraram,db.prepare('SELECT COUNT(*) n FROM fila').get().n]));`],
  { cwd:__dirname, env:Object.assign({}, process.env, { PCP_DIR:banco }), encoding:'utf8' });
ok('contar, terminar e aprovar no schema de verdade', /FIM \[1,2,3\]/.test(saiu.stdout), (saiu.stdout + saiu.stderr).slice(-400));
fs.rmSync(banco, { recursive:true, force:true });

console.log('\n' + (falhas ? falhas + ' de ' + n + ' casos FALHARAM' : 'todos os ' + n + ' casos passaram'));
process.exit(falhas ? 1 : 0);
