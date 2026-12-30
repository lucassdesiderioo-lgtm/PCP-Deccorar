#!/usr/bin/env node
/* teste_bancada_conferencia.js — PRODUCAO-MAPA-E-MOTOR §15 (29/12/2026):
 *   1. a Embalagem so aceita a persiana REVISADA, e so ela, pela etiqueta;
 *   2. a conferencia da bancada tira da lista o que nao existe (Supervisor);
 *   3. a Revisao mostra as montadas que chegaram;
 *   4. o Hoje da 101, 107, 108 e 110 na ordem das coletas da 201.
 *
 *   node teste_bancada_conferencia.js
 *
 * Banco temporario, rotas de verdade, sem porta. So a ficha tecnica e trocada
 * por uma resposta fixa.
 */
const Database = require('better-sqlite3'), fs = require('fs'), os = require('os'), path = require('path');
let n = 0, falhas = 0;
const ok = (d, c, x) => { n++; if(c) console.log('  ok  ' + n + ' — ' + d); else { falhas++; console.log('  FALHOU ' + n + ' — ' + d + (x ? '\n         ' + x : '')); } };
const eq = (d, a, e) => ok(d, JSON.stringify(a) === JSON.stringify(e), 'esperado ' + JSON.stringify(e) + ', veio ' + JSON.stringify(a));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-banc-')); process.env.PCP_DIR = tmp;
process.on('exit', () => { try{ fs.rmSync(tmp, { recursive:true, force:true }); }catch(e){} });
const db = new Database(path.join(tmp, 't.db'));
const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
require('./relogio').fixar(hoje + ' 08:00');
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
  INSERT INTO modelo (id,nome) VALUES (1,'Rolô'); INSERT INTO componente VALUES (2,'Tubo 32','m');
  INSERT INTO ficha_formula VALUES (10,1,'corte_tecido',1,1),(11,1,'corte_tubo',2,1);
  INSERT INTO skus (codigo,cor,cor_codigo,modelo_id,largura_cm,altura_cm) VALUES ('BEGE','BEGE','BEGE',1,150,150),('CINZA','CINZA','CINZA',1,150,150);`);
require('./ficha_dominio').calcularFicha = (d, sku) => ({ sku, linhas:[{ formula_id:10, componente_id:9, corte:{ largura:147, altura:165 } }, { formula_id:11, componente_id:2, componente_nome:'Tubo 32', corte:{ largura:147 } }] });
require('./estoque_dominio').garantirSchema(db);
const rotas = {}, mw = [], audit = [];
const app = { get:(p, ...h) => { rotas['GET ' + p] = h[h.length - 1]; }, post:(p, ...h) => { rotas['POST ' + p] = h[h.length - 1]; }, delete(){}, use:f => mw.push(f),
  locals:{ acesso:{ auditar:(r, c, a, d) => audit.push([c, a, d]), podePermissao:() => true } } };
require('./codigo_serie')(app, db); const TRAD = mw[0];
for(const m of ['exp_route','coleta_horario_route','mont_route','revisao_route','plan_route','producao_route','bancada_conferencia_route']) require('./' + m)(app, db);
require('./baixa_dominio').garantirSchema(db);
db.prepare("INSERT INTO config (chave,valor) VALUES ('emb_minimo_seg','0') ON CONFLICT(chave) DO UPDATE SET valor='0'").run();
const ANA = { id:1, nome:'Ana' }, JOAO = { id:2, nome:'João' }, RUI = { id:3, nome:'Rui' }, SUP = { id:9, nome:'Sônia' };
function ch(m, p, b, u){ const o = { status:200 }, res = { status(c){ o.status = c; return res; }, json(x){ o.body = x; return res; }, set(){ return res; } };
  const req = { method:m, path:p, url:p, body:b || {}, params:{}, query:{}, headers:{}, usuario:u }; TRAD(req, res, () => {}); rotas[m + ' ' + p](req, res); return o; }
/* A mesa da Embalagem se conta por SKU desde 30/12/2026 (teste_contagem_bancada.js).
   A conferencia por bipe de la so existe para DECIDIR a que esperava no dia do
   deploy: aqui ela e chamada direto no dominio, que e o mesmo do carrinho. */
{ const D = require('./bancada_conferencia'), M = { iniciar:(b, u) => D.iniciar(db, 'embalagem', u), bipar:b => D.bipar(db, 'embalagem', b.codigo), contar:b => D.contar(db, 'embalagem', b.codigo, b.quantidade), terminar:(b, u) => D.terminar(db, 'embalagem', u) };
  for(const k of Object.keys(M)) rotas['POST /api/bancada/embalagem/' + k] = (req, res) => { if(!req.usuario) return res.status(401).json({}); try{ res.json(M[k](req.body, req.usuario)); }catch(e){ if(!(e instanceof D.Recusa)) throw e; res.status(e.status).json({ erro:e.message }); } }; }
const saldo = c => db.prepare('SELECT estoque e FROM skus WHERE codigo=?').get(c).e;
const sit = c => db.prepare('SELECT situacao s FROM persiana WHERE codigo=?').get(c).s;

const ETQ = require('./etiqueta_producao'), CORTE = require('./corte_bancada'), MONT = require('./montagem_persiana'), L = require('./producao_lista'), RL = require('./revisao_lista'), C = require('./bancada_conferencia');
ETQ.imprimirMaco(db, 'TC', 30, ANA); ETQ.imprimirMaco(db, 'TB', 30, ANA);
const ps = ETQ.imprimirPersianas(db, [{ sku:'BEGE', quantidade:20 }], 'dia', ANA).etiquetas.map(e => e.codigo);
const cod = (t, i) => t + String(i).padStart(6, '0');
CORTE.iniciar(db, { tipo:'tecido', item:'BEGE', quantidade:20, etiqueta:cod('TC', 1) }, ANA); for(let i = 2; i <= 20; i++) CORTE.bipar(db, cod('TC', i), ANA);
CORTE.iniciar(db, { tipo:'tubo', item:'c2:147', quantidade:20, etiqueta:cod('TB', 1) }, ANA); for(let i = 2; i <= 20; i++) CORTE.bipar(db, cod('TB', i), ANA);
const montar = i => { MONT.iniciar(db, { sku:'BEGE', quantidade:1 }, JOAO); for(const x of [ps[i], cod('TC', i + 1), cod('TB', i + 1), ps[i]]) MONT.bipar(db, x, JOAO); };
const revisar = i => ch('POST', '/api/revisao', { codigo:ps[i], segundos:60 }, RUI);
const embalar = (corpo, u) => ch('POST', '/api/montagem', Object.assign({ segundos:90, kit_ok:1, pagina:2 }, corpo), u || ANA);

console.log('\n── 1. a Embalagem só aceita a persiana revisada ──');
montar(0); montar(1); eq('a Nº 1 revisa', revisar(0).status, 200);
let r = embalar({ codigo:ps[1] });
eq('a Nº 2, só montada, é recusada (409) mesmo com a irmã revisada na fila', [r.status, r.body.motivo], [409, 'sem_revisao']);
ok('...com a frase da Revisão', /não passou pela Revisão/.test(r.body.erro), r.body.erro);
eq('...e o estoque não anda', saldo('BEGE'), 0);
ok('...e a recusa fica registrada', !!db.prepare("SELECT 1 FROM montagem_evento WHERE tipo='sem_revisao' AND detalhe=?").get(ps[1]));
r = embalar({ codigo:'BEGE' });
eq('a página antiga (só o SKU) é recusada: a única que espera tem número', [r.status, r.body.motivo, saldo('BEGE')], [409, 'use_serie', 0]);
eq('reservar a não revisada também é recusado', ch('POST', '/api/montagem/reservar', { codigo:ps[1] }, ANA).status, 409);
eq('reservar pelo SKU comum pede a etiqueta', ch('POST', '/api/montagem/reservar', { codigo:'BEGE' }, ANA).body.motivo, 'use_serie');
eq('reservar a revisada funciona', ch('POST', '/api/montagem/reservar', { codigo:ps[0] }, ANA).status, 200);
eq('...e outra pessoa não a embala', embalar({ codigo:ps[0] }, RUI).body.motivo, 'reservada');
r = embalar({ codigo:'BEGE', serie:ps[0] });
eq('a Nº 1 embala (a tela nova manda o SKU e a etiqueta)', [r.status, saldo('BEGE'), sit(ps[0])], [200, 1, 'embalada']);
r = embalar({ codigo:ps[0] });
eq('embalar a mesma de novo é recusado, sem +1', [r.status, r.body.motivo, saldo('BEGE')], [409, 'ja_embalada', 1]);
eq('...e a Revisão também não a aceita', revisar(0).status, 409);
eq('etiqueta de outro SKU é recusada', embalar({ codigo:'CINZA', serie:ps[1] }).status, 409);
/* a peca antiga convive */
db.prepare("INSERT INTO fila (codigo,modo) VALUES ('BEGE','estoque')").run(); revisar(1);
eq('o SKU comum embala a peça antiga', embalar({ codigo:'BEGE' }).status, 200);
eq('...e não consome a linha da persiana numerada', sit(ps[1]), 'revisada');
montar(2); revisar(2);
r = embalar({ codigo:ps[2] }); eq('cada etiqueta consome a linha DELA (a mais nova antes da mais velha)', [r.status, sit(ps[1]), sit(ps[2])], [200, 'revisada', 'embalada']);
/* defeito: a peca certa volta */
montar(3); revisar(3);
r = ch('POST', '/api/montagem/defeito', { codigo:ps[3], motivo:'Mancha' }, ANA);
eq('a com defeito que volta é a bipada, e não a mais antiga', [r.status, sit(ps[3]), sit(ps[1])], [200, 'montada', 'revisada']);
eq('...e a irmã já revisada não "troca de lugar" com ela', revisar(1).status, 409);
eq('...ela é revisada de novo', revisar(3).status, 200);
eq('defeito em persiana não revisada é recusado', (montar(4), ch('POST', '/api/montagem/defeito', { codigo:ps[4], motivo:'Mancha' }, ANA).status), 409);

console.log('\n── 2. a conferência da bancada ──');
/* na mesa: Nº2 e Nº4 em série, 3 antigas; no carrinho: Nº5 */
for(let i = 0; i < 3; i++) db.prepare("INSERT INTO fila (codigo,modo) VALUES ('CINZA','estoque')").run();
const s0 = [saldo('BEGE'), saldo('CINZA')];
eq('sem login, começar é 401', ch('POST', '/api/bancada/embalagem/iniciar', {}, null).status, 401);
r = ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA);
eq('a foto da mesa tem as 5 peças', [r.status, r.body.aberta.na_lista], [200, 5]);
eq('uma conferência de cada vez', ch('POST', '/api/bancada/embalagem/iniciar', {}, RUI).status, 409);
const bip = (l, c) => ch('POST', '/api/bancada/' + l + '/bipar', { codigo:c }, ANA).body;
ok('bipar a Nº 2 a marca', bip('embalagem', ps[1]).bom === true);
ok('bipar de novo avisa', bip('embalagem', ps[1]).bom === false);
r = bip('embalagem', ps[4]); ok('a só montada que apareceu na mesa vai para a Revisão', r.bom === false && /Revisão/.test(r.msg), r.msg);
bip('embalagem', 'CINZA'); eq('a antiga conta pelo SKU', bip('embalagem', 'CINZA').situacao.aberta.antigas[0].contadas, 2);
eq('contar mais do que há é recusado', ch('POST', '/api/bancada/embalagem/contar', { codigo:'CINZA', quantidade:4 }, ANA).status, 400);
eq('meia peça é recusada', ch('POST', '/api/bancada/embalagem/contar', { codigo:'CINZA', quantidade:1.5 }, ANA).status, 400);
montar(5); revisar(5);   // chega no meio
const velha = db.prepare("SELECT MIN(id) i FROM fila WHERE codigo='CINZA' AND situacao='aguardando'").get().i;
r = ch('POST', '/api/bancada/embalagem/terminar', {}, ANA);
eq('terminou: faltam 2 (a Nº 4 e uma CINZA), e a que chegou no meio não conta', r.body.faltando, 2);
eq('nada sai antes do Supervisor', db.prepare("SELECT COUNT(*) n FROM fila WHERE situacao='aguardando'").get().n, 6);
eq('a pendência aparece', C.contarPendentes(db).n, 1);
eq('não se começa outra antes da decisão', ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA).status, 409);
const conf = ch('GET', '/api/producao/corrigir', {}, SUP).body.conferencias[0];
eq('sem motivo é recusado', ch('POST', '/api/producao/corrigir/confirmar', { id:conf.id }, SUP).status, 400);
r = ch('POST', '/api/producao/corrigir/confirmar', { id:conf.id, motivo:'não estavam na mesa' }, SUP);
eq('confirmada: as 2 saem', [r.status, r.body.retiradas.length, db.prepare("SELECT COUNT(*) n FROM fila WHERE situacao='aguardando'").get().n], [200, 2, 4]);
ok('...da antiga sai a linha mais velha', !db.prepare('SELECT 1 FROM fila WHERE id=?').get(velha));
eq('...a Nº 4 fica "retirada"', sit(ps[3]), 'retirada');
eq('...e o saldo não anda', [saldo('BEGE'), saldo('CINZA')], s0);
ok('...com quem, o motivo e a cópia gravados', (() => { const x = db.prepare('SELECT * FROM bancada_conferencia WHERE id=?').get(conf.id); return x.decidida_por === 'Sônia' && x.motivo && JSON.parse(x.retiradas).every(y => y.fila); })());
ok('...e na auditoria', audit.some(a => a[1] === 'conferencia_confirmada'));
eq('confirmar duas vezes é 409', ch('POST', '/api/producao/corrigir/confirmar', { id:conf.id, motivo:'x' }, SUP).status, 409);
eq('a retirada que aparece não embala direto', embalar({ codigo:ps[3] }).status, 409);
eq('...revisa de novo', revisar(3).status, 200); eq('...e aí embala', embalar({ codigo:ps[3] }).status, 200);
/* a peca que alguem esta embalando nao sai */
ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA); ch('POST', '/api/bancada/embalagem/terminar', {}, ANA);
ch('POST', '/api/montagem/reservar', { codigo:ps[1] }, RUI);
r = ch('POST', '/api/producao/corrigir/confirmar', { id:C.pendentes(db)[0].id, motivo:'x' }, SUP);
ok('a peça sendo embalada fica, e a resposta diz', sit(ps[1]) === 'revisada' && r.body.ficaram.length === 1, JSON.stringify(r.body));
/* o carrinho */
ch('POST', '/api/bancada/revisao/iniciar', {}, RUI);
eq('no carrinho, SKU sem número é recusado', ch('POST', '/api/bancada/revisao/bipar', { codigo:'BEGE' }, RUI).status, 400);
eq('etiqueta de tecido é recusada', ch('POST', '/api/bancada/revisao/bipar', { codigo:cod('TC', 1) }, RUI).status, 400);
bip('revisao', ps[4]);
eq('tudo achado: fecha sozinha, sem Supervisor', [ch('POST', '/api/bancada/revisao/terminar', {}, RUI).body.faltando, C.contarPendentes(db).n], [0, 0]);
ch('POST', '/api/bancada/revisao/iniciar', {}, RUI); ch('POST', '/api/bancada/revisao/terminar', {}, RUI);
ch('POST', '/api/producao/corrigir/descartar', { id:C.pendentes(db)[0].id }, SUP);
eq('descartar não muda a lista', sit(ps[4]), 'montada');
ch('POST', '/api/bancada/revisao/iniciar', {}, RUI); ch('POST', '/api/bancada/revisao/terminar', {}, RUI);
ch('POST', '/api/producao/corrigir/confirmar', { id:C.pendentes(db)[0].id, motivo:'sumiu' }, SUP);
eq('a montada que sumiu sai do carrinho', MONT.noCarrinho(db).BEGE || 0, 0);
/* o que ficou aberto */
MONT.iniciar(db, { sku:'BEGE', quantidade:4 }, JOAO); MONT.bipar(db, ps[6], JOAO); MONT.bipar(db, cod('TC', 7), JOAO);
const ab = ch('GET', '/api/producao/corrigir', {}, SUP).body.abertos;
eq('a montagem largada aparece para o Supervisor', [ab.length, ab[0].tipo, ab[0].por], [1, 'montagem', 'João']);
eq('cancelar sem motivo é recusado', ch('POST', '/api/producao/corrigir/cancelar-aberto', { tipo:'montagem', id:ab[0].id }, SUP).status, 400);
eq('cancela com motivo', ch('POST', '/api/producao/corrigir/cancelar-aberto', { tipo:'montagem', id:ab[0].id, motivo:'foi embora' }, SUP).status, 200);
eq('...o tecido volta à prateleira e a etiqueta fica livre', [CORTE.naPrateleira(db, 'tecido').BEGE, ETQ.traduzir(db, ps[6]).situacao], [14, 'livre']);
CORTE.iniciar(db, { tipo:'tecido', item:'BEGE', quantidade:3, etiqueta:cod('TC', 25) }, JOAO);
eq('o corte largado também se cancela', ch('POST', '/api/producao/corrigir/cancelar-aberto', { tipo:'corte', id:C.lotesAbertos(db)[0].id, motivo:'x' }, SUP).status, 200);
eq('...e a etiqueta volta ao maço', ETQ.traduzir(db, cod('TC', 25)).situacao, 'livre');

console.log('\n── 2-B. o que a ③ REVISÃO achou ──');
db.exec("DELETE FROM fila; UPDATE persiana SET situacao='embalada'");
const emb0 = () => ch('POST', '/api/bancada/embalagem/iniciar', {}, ANA), fimE = () => ch('POST', '/api/bancada/embalagem/terminar', {}, ANA).body.faltando;
const confirma = () => ch('POST', '/api/producao/corrigir/confirmar', { id:C.pendentes(db)[0].id, motivo:'x' }, SUP).body;
montar(10); revisar(10); emb0(); fimE();
ch('POST', '/api/montagem/defeito', { codigo:ps[10], motivo:'Mancha' }, ANA); revisar(10);   // achada, voltou e foi revisada de novo
eq('a que já andou e voltou à fila não é retirada', [confirma().retiradas.length, sit(ps[10])], [0, 'revisada']);
let sb = saldo('BEGE'); embalar({ codigo:ps[10] }); embalar({ codigo:'BEGE' });
eq('...e uma peça soma +1, uma vez só', saldo('BEGE') - sb, 1);
montar(11); ch('POST', '/api/bancada/revisao/iniciar', {}, RUI); ch('POST', '/api/bancada/revisao/terminar', {}, RUI);
revisar(11); ch('POST', '/api/montagem/defeito', { codigo:ps[11], motivo:'Mancha' }, ANA);
eq('no carrinho também: revisada e devolvida, não sai', [confirma().retiradas.length, sit(ps[11])], [0, 'montada']);
/* a bancada embala antes de o Supervisor confirmar */
for(let i = 0; i < 5; i++) db.prepare("INSERT INTO fila (codigo,modo) VALUES ('CINZA','estoque')").run();
emb0(); ch('POST', '/api/bancada/embalagem/contar', { codigo:'CINZA', quantidade:3 }, ANA); eq('5 na lista, 3 contadas: faltam 2', fimE(), 2);
for(let i = 0; i < 3; i++) embalar({ codigo:'CINZA' });
eq('embaladas as 3 de verdade, as 2 fantasmas saem mesmo assim', [confirma().retiradas.length, db.prepare("SELECT COUNT(*) n FROM fila WHERE codigo='CINZA' AND situacao='aguardando'").get().n], [2, 0]);
/* a numerada montada nao se revisa pelo SKU */
r = ch('POST', '/api/revisao', { codigo:'BEGE', segundos:60 }, RUI);
eq('com montada no carrinho, revisar pelo SKU é recusado (409)', [r.status, r.body.motivo], [409, 'tem_numerada']);
eq('...e a peça antiga, dita sem número, revisa', ch('POST', '/api/revisao', { codigo:'BEGE', segundos:60, sem_numero:true }, RUI).status, 200);
/* o tablet com a pagina antiga, com peca antiga na fila */
sb = saldo('BEGE'); r = embalar({ codigo:'BEGE', pagina:undefined });
eq('página antiga (sem o marcador) com numerada do SKU em andamento: recusada', [r.status, r.body.motivo, saldo('BEGE')], [409, 'recarregar', sb]);
eq('...a página nova embala a peça antiga', embalar({ codigo:'BEGE' }).status, 200);
r = ch('POST', '/api/montagem/defeito', { codigo:'BEGE', motivo:'Mancha' }, ANA);
eq('"Peça com defeito" da página antiga, com numerada no caminho: recusada', [r.status, r.body.motivo], [409, 'recarregar']);
revisar(11); embalar({ codigo:ps[11] });
/* rodada 2: a retirada (ou com problema) também não se revisa pelo SKU */
for(const s of ['retirada', 'problema']){
  db.prepare('UPDATE persiana SET situacao=? WHERE codigo=?').run(s, ps[11]);
  eq('a lista da 101 já conta a numerada '+s+', para perguntar no início', ch('GET', '/api/revisao/lista', {}, RUI).body.por_revisar.BEGE, 1);
  eq('com uma numerada '+s+', o SKU também pergunta', ch('POST', '/api/revisao', { codigo:'BEGE', segundos:60 }, RUI).body.motivo, 'tem_numerada');
}
ok('...e a frase diz para recarregar a página, se a peça não tem número', /recarregue a página/.test(ch('POST', '/api/revisao', { codigo:'BEGE', segundos:60 }, RUI).body.erro));
db.prepare("UPDATE persiana SET situacao='embalada' WHERE codigo=?").run(ps[11]);
/* rodada 2: a fantasma que saiu por outra porta não é cobrada da peça contada */
db.exec("DELETE FROM fila"); for(let i = 0; i < 3; i++) db.prepare("INSERT INTO fila (codigo,modo) VALUES ('CINZA','estoque')").run();
emb0(); ch('POST', '/api/bancada/embalagem/contar', { codigo:'CINZA', quantidade:1 }, ANA); eq('3 na lista, 1 contada: faltam 2', fimE(), 2);
db.exec("DELETE FROM fila WHERE id IN (SELECT id FROM fila WHERE codigo='CINZA' ORDER BY id LIMIT 2)");
eq('as 2 fantasmas saíram pela Mesa: a contada fica', [confirma().retiradas.length, db.prepare("SELECT COUNT(*) n FROM fila WHERE codigo='CINZA'").get().n], [0, 1]);
db.exec("DELETE FROM fila");

console.log('\n── 3 e 4. as montadas à vista, e a ordem das coletas ──');
db.exec("DELETE FROM fila; UPDATE skus SET estoque=0;");
const H = require('./coleta_horario'); H.lancar(db, hoje, { coletas:[{ inicio:'10:15', fim:'11:30' }, { inicio:'15:00', fim:'16:30' }] }, ANA, 'tela');
const cs = H.dia(db, hoje).coletas, c1 = cs.find(c => c.inicio === '10:15').id, c2 = cs.find(c => c.inicio === '15:00').id;
let k = 0; const venda = (sku, hor, q) => { for(let i = 0; i < q; i++){ k++; db.prepare("INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id) VALUES (?,?,?,?,?,'pendente',?,?,'coleta',?)").run(sku, 'C' + k, '' + k, 'P' + k, '["P' + k + '"]', hoje, hoje, hor); } };
venda('BEGE', c2, 5); venda('BEGE', c1, 1); venda('CINZA', c1, 2);
require('./urgencia').aplicar(db, hoje);
let l = RL.montar(db);
eq('os grupos vêm na ordem das coletas', l.grupos.map(g => g.inicio), ['10:15', '15:00']);
eq('CINZA (2 para as 10:15) antes de BEGE (6, só 1 às 10:15)', l.hoje_lista.map(x => x.codigo), ['CINZA', 'BEGE']);
const g = (x, c) => (x.grupos.find(y => y.chave === 'coleta:' + c) || { n:0 }).n;
const bege = () => RL.montar(db).hoje_lista.find(x => x.codigo === 'BEGE');
eq('BEGE dividida: 1 e 5', [g(bege(), c1), g(bege(), c2)], [1, 5]);
montar(7); montar(8); montar(9);
eq('a Revisão diz as 3 montadas, sem mudar a falta', [bege().montadas, bege().hoje, RL.montar(db).carrinho.total], [3, 6, 3]);
let m = L.listaMontagem(db), mb = m.itens.find(x => x.sku === 'BEGE');
eq('a Montagem já descontou as 3, da coleta mais cedo primeiro', [mb.hoje, g(mb, c1), g(mb, c2)], [3, 0, 3]);
revisar(7);
eq('a revisada na embalagem cobre a coleta mais cedo', [bege().hoje, g(bege(), c1), g(bege(), c2)], [5, 0, 5]);
const tubo = L.listaTubo(db); ok('a Serralheria e o Corte têm os grupos, e a soma dos grupos é o Hoje',
  [tubo, L.listaTecido(db), L.listaMontagem(db)].every(z => z.itens.every(x => x.grupos.reduce((s, y) => s + y.n, 0) === x.hoje)));
db.prepare("UPDATE skus SET estoque=-2 WHERE codigo='CINZA'").run();
const cz = RL.montar(db).hoje_lista.find(x => x.codigo === 'CINZA');
eq('com saldo negativo, a soma dos grupos continua o Hoje', cz.grupos.reduce((s, y) => s + y.n, 0), cz.hoje);

console.log('\n' + (falhas ? falhas + ' de ' + n + ' casos FALHARAM' : 'todos os ' + n + ' casos passaram'));
process.exit(falhas ? 1 : 0);
