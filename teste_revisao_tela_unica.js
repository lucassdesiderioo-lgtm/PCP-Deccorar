#!/usr/bin/env node
/* teste_revisao_tela_unica.js — a lista da 101 Revisão em tela única (spec
 * REVISAO-TELA-UNICA, 23/11/2026) e o modo que o SERVIDOR decide.
 *
 *   node teste_revisao_tela_unica.js
 *
 *   1  a janela dos próximos dias: até sexta; na sexta e no sábado só a segunda
 *   2  as três partes: Hoje (a ordem do dia), Próximos dias (a falta por dia da
 *      401) e Completar o alvo (o precisa menos a falta da janela) — e a soma
 *      das três é o precisa da 401 (nenhuma conta própria)
 *   3  a peça vai para a primeira necessidade: hoje → próximos dias → alvo, e
 *      o modo gravado bate; o corpo não manda
 *   4  a peça revisada e ainda não embalada sai dos próximos dias e do alvo
 *   5  "Hoje terminado" quando a ordem do dia zera
 *   6  sob medida não tem alvo; SKU sem nada a fazer não aparece
 *   7  a semana (só leitura)
 *
 * Sobe um banco temporário (PCP_DIR) e chama os handlers direto.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-revlista-'));
process.env.PCP_DIR = tmp;

let n = 0, falhas = 0;
function ok(desc, cond, det){ n++; if(cond) console.log('  ok  ' + n + ' — ' + desc);
  else { falhas++; console.log('  FALHOU ' + n + ' — ' + desc + (det !== undefined ? '\n         ' + JSON.stringify(det) : '')); } }
const eq = (desc, a, b) => ok(desc, JSON.stringify(a) === JSON.stringify(b), { esperado:b, veio:a });

const LISTA = require('./revisao_lista');

console.log('\n── 1. a janela dos próximos dias ──');
eq('segunda: de terça a sexta', LISTA.janela('2026-11-23'), ['2026-11-24','2026-11-25','2026-11-26','2026-11-27']);
eq('quinta: só sexta', LISTA.janela('2026-11-26'), ['2026-11-27']);
eq('sexta: só a segunda seguinte', LISTA.janela('2026-11-27'), ['2026-11-30']);
eq('sábado: só a segunda', LISTA.janela('2026-11-28'), ['2026-11-30']);
eq('domingo: de segunda a sexta', LISTA.janela('2026-11-29'), ['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04']);
eq('a virada do mês e do ano', LISTA.janela('2026-12-31'), ['2027-01-01']);

/* ── o banco ── */
const db = require('./db');
const rotas = {};
const app = { get(p,...h){ rotas['GET '+p] = h[h.length-1]; }, post(p,...h){ rotas['POST '+p] = h[h.length-1]; },
  put(){}, delete(){}, patch(){}, use(){}, locals:{ acesso:{ auditar(){}, podePermissao(){ return true; }, ehAdminGeral(){ return false; } } } };
require('./exp_route')(app, db);
require('./plan_route')(app, db);
require('./revisao_route')(app, db);
function chamar(metodo, rota, corpo){
  const h = rotas[metodo+' '+rota];
  if(!h) return { status:'sem rota' };
  const out = { status:200 };
  const res = { status(c){ out.status = c; return res; }, json(b){ out.body = b; return res; }, send(b){ out.body = b; return res; }, setHeader(){} };
  try{ h({ body:corpo||{}, params:{}, query:{}, headers:{}, usuario:{ id:1, nome:'Ana' } }, res); }
  catch(e){ return { status:500, body:{ erro:String(e.stack||e) } }; }
  return out;
}
const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
const JAN = LISTA.janela(hoje), D0 = JAN[0];

db.exec(`INSERT OR IGNORE INTO modelo (id,codigo,nome,sob_medida,exige_medida) VALUES (1,'ROLO','Rolô',0,1),(2,'SOBMEDIDA','Sob medida',1,0)`);
const sku = db.prepare('INSERT INTO skus (codigo,estoque,modelo_id,largura_cm,altura_cm) VALUES (?,?,?,?,?)');
sku.run('BK140160CINZA', 0, 1, 140, 160);   // A: 2 vendas hoje sem peça, 1 no primeiro dia da janela
sku.run('BK120160BEGE', 1, 1, 120, 160);    // B: 3 vendas no primeiro dia, 1 livre
sku.run('BK100140PRETO', 0, 1, 100, 140);   // C: sem venda, só o alvo mínimo
sku.run('SOBMEDIDA', 0, 2, null, null);     // sob medida com venda
sku.run('BK180140CINZA', 50, 1, 180, 140);  // D: estoque cheio, nada a fazer
const vf = db.prepare(`INSERT INTO venda_futura (venda_id,codigo,data_venda,data_envio,unidades,grupo,estado) VALUES (?,?,?,?,1,'fabrica','x')`);
let k = 0; const venda = (c, envio) => vf.run('v'+(++k), c, hoje, envio);
venda('BK140160CINZA', hoje); venda('BK140160CINZA', hoje); venda('BK140160CINZA', D0);
venda('BK120160BEGE', D0); venda('BK120160BEGE', D0); venda('BK120160BEGE', D0);
venda('SOBMEDIDA', D0);
/* As duas vendas de hoje de A estão na Etiqueta de Venda (o PDF) e viraram ordem urgente. */
db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES ('BK140160CINZA','pendente','v1'),('BK140160CINZA','pendente','v2')").run();
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK140160CINZA',2,'ml',1)").run();

const DEMANDA = require('./demanda_dominio');
const precisa = c => (DEMANDA.calcular(db).linhas.find(l => l.codigo === c) || {}).precisa;
const L = () => chamar('GET', '/api/revisao/lista').body;
const item = (l, c) => l.hoje_lista.concat(l.proximos_lista, l.alvo_lista).find(x => x.codigo === c);

console.log('\n── 2. as três partes ──');
let l = L();
eq('a rota responde', !!l, true);
eq('Hoje: só A, com 2', l.hoje_lista.map(x => [x.codigo, x.hoje]), [['BK140160CINZA', 2]]);
let a = item(l, 'BK140160CINZA'), b = item(l, 'BK120160BEGE'), c = item(l, 'BK100140PRETO');
eq('A falta 1 no primeiro dia da janela', a.dias[0].n, 1);
eq('B falta 2 no primeiro dia (3 vendas − 1 livre)', b.dias[0].n, 2);
ok('B está em Próximos dias e não em Hoje', l.proximos_lista.some(x => x.codigo === 'BK120160BEGE') && !l.hoje_lista.some(x => x.codigo === 'BK120160BEGE'));
ok('A aparece também em "depois de hoje"', l.proximos_lista.some(x => x.codigo === 'BK140160CINZA'));
eq('C só no alvo', [c.hoje, c.proximos, c.alvo > 0], [0, 0, true]);
eq('A: hoje + próximos + alvo = o precisa da 401', a.hoje + a.proximos + a.alvo, precisa('BK140160CINZA'));
eq('B: próximos + alvo = o precisa da 401', b.proximos + b.alvo, precisa('BK120160BEGE'));
eq('C: o alvo = o precisa da 401', c.alvo, precisa('BK100140PRETO'));
eq('o primeiro dia diz "amanhã" quando é amanhã', l.dias[0].rotulo === 'amanhã', D0 === db.prepare("SELECT date('now','localtime','+1 day') d").get().d);
ok('sob medida: nenhum alvo', !item(l, 'SOBMEDIDA') || item(l, 'SOBMEDIDA').alvo === 0, item(l, 'SOBMEDIDA'));
ok('D, com estoque cheio, não aparece', !item(l, 'BK180140CINZA'));
eq('os totais somam as listas', l.totais.hoje, 2);
eq('Hoje ainda não terminou', l.hoje_terminado, false);

console.log('\n── 3. a peça vai para a primeira necessidade ──');
const modoUltima = () => db.prepare('SELECT modo FROM revisao ORDER BY id DESC').get().modo;
const filaUltima = () => db.prepare('SELECT modo FROM fila ORDER BY id DESC').get().modo;
const rev = (codigo, modo) => chamar('POST', '/api/revisao', { codigo, segundos:30, modo });
eq('a 1ª de A cobre a venda de hoje', (rev('BK140160CINZA', 'estoque'), modoUltima()), 'hoje');
eq('a fila tem o mesmo modo', filaUltima(), 'hoje');
eq('Hoje de A desce para 1', item(L(), 'BK140160CINZA').hoje, 1);
eq('a 2ª também é de hoje', (rev('BK140160CINZA'), modoUltima()), 'hoje');
l = L();
eq('Hoje zerou', l.totais.hoje, 0);
eq('e o dia está terminado', l.hoje_terminado, true);
eq('a 3ª de A vai para estoque (próximos dias)', (rev('BK140160CINZA', 'hoje'), modoUltima()), 'estoque');

console.log('\n── 4. a peça revisada e não embalada sai dos próximos dias e do alvo ──');
a = item(L(), 'BK140160CINZA');
eq('A: o primeiro dia já não falta', a.dias[0].n, 0);
const alvoA = a.alvo;
rev('BK140160CINZA');
eq('a 4ª de A desce o alvo em 1', item(L(), 'BK140160CINZA').alvo, alvoA - 1);
eq('a revisada hoje para estoque conta no andamento', item(L(), 'BK140160CINZA').revisadas_estoque, 2);
const bAntes = item(L(), 'BK120160BEGE').dias[0].n;
rev('BK120160BEGE');
eq('B: uma revisada sai do primeiro dia', item(L(), 'BK120160BEGE').dias[0].n, bAntes - 1);
eq('B foi gravada como estoque (não tem ordem de hoje)', modoUltima(), 'estoque');

console.log('\n── 5. sem ordem do dia, não é "terminado" ──');
db.prepare("DELETE FROM producao").run();
db.prepare("DELETE FROM lote").run();   // Hoje é a falta de agora da 201: sem venda, sem Hoje
l = L();
eq('sem venda de hoje no PDF', l.sem_venda_hoje, true);
eq('e não "terminado"', l.hoje_terminado, false);

console.log('\n── 6. a semana ──');
const s = chamar('GET', '/api/revisao/semana').body;
ok('a semana traz os dias da janela', s && s.dias.length === JAN.length, s && s.dias);
ok('cada linha tem um número por dia', s && s.linhas.every(x => x.dias.length === JAN.length));
ok('nenhum valor em reais na lista', !/preco|valor|custo/i.test(JSON.stringify(L())));

console.log('\n── 7. a mesma venda não conta em Hoje e em Próximos dias (③ REVISÃO) ──');
/* E: a venda v está no PDF de hoje (ordem urgente de 1), e a planilha diz
   amanhã ("Pronto para coleta" indo para a próxima coleta). */
db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('rev_minimo_seg','0')").run();
sku.run('BK130160BEGE', 0, 1, 130, 160);
vf.run('vE', 'BK130160BEGE', hoje, D0);
db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES ('BK130160BEGE','pendente','vE')").run();
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK130160BEGE',1,'ml',1)").run();
let e = item(L(), 'BK130160BEGE');
eq('E: 1 em Hoje', e.hoje, 1);
eq('E: e nada nos Próximos dias (a mesma venda)', e.proximos, 0);
eq('E: Hoje + Próximos + Alvo = o precisa da 401', e.hoje + e.proximos + e.alvo, precisa('BK130160BEGE'));
rev('BK130160BEGE');
e = item(L(), 'BK130160BEGE');
eq('E revisada para hoje: os Próximos dias continuam zerados', e ? e.proximos : 0, 0);

console.log('\n── 7-B. a venda do PDF que a planilha não traz não apaga a falta de outra (③ REVISÃO, rodada 2) ──');
/* H: livre 0; a planilha tem 2 vendas de OUTROS clientes no primeiro dia; o
   PDF de hoje traz 2 vendas novas, que a planilha ainda não tem. */
sku.run('BK120140BEGE', 0, 1, 120, 140);
vf.run('vH1', 'BK120140BEGE', hoje, D0); vf.run('vH2', 'BK120140BEGE', hoje, D0);
db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES ('BK120140BEGE','pendente','pdfH1'),('BK120140BEGE','pendente','pdfH2')").run();
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK120140BEGE',2,'ml',1)").run();
let h = item(L(), 'BK120140BEGE');
eq('H: 2 em Hoje (o PDF)', h.hoje, 2);
eq('H: e as 2 da planilha continuam no primeiro dia', h.dias[0].n, 2);
/* I: livre 0; a planilha tem W no primeiro dia e V dois dias depois; o PDF de
   hoje traz V. Hoje cobre V, e W continua faltando no primeiro dia. */
sku.run('BK130140PRETO', 0, 1, 130, 140);
const DV = LISTA.janela(hoje).length > 2 ? JAN[2] : db.prepare("SELECT date(?,'+2 day') d").get(D0).d;
vf.run('vIW', 'BK130140PRETO', hoje, D0); vf.run('vIV', 'BK130140PRETO', hoje, DV);
db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES ('BK130140PRETO','pendente','vIV')").run();
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK130140PRETO',1,'ml',1)").run();
const ii = item(L(), 'BK130140PRETO');
eq('I: 1 em Hoje (V, pelo PDF)', ii.hoje, 1);
eq('I: W continua no primeiro dia', ii.dias[0].n, 1);
eq('I: e V não conta de novo no dia dela', ii.dias.reduce((a, x) => a + x.n, 0), 1);

console.log('\n── 7-C. a venda do PDF que a planilha não traz conta também no alvo (③ REVISÃO, rodada 4) ──');
/* K: 5 livres; a planilha tem 1 venda no primeiro dia; o PDF de hoje traz 5
   vendas que a planilha ainda não tem. O livre cobre as 5 do PDF (nada em
   Hoje), e o que falta é a venda da planilha mais o alvo. */
sku.run('BK150140CINZA', 5, 1, 150, 140);
vf.run('vK1', 'BK150140CINZA', hoje, D0);
for(let i = 0; i < 5; i++) db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES ('BK150140CINZA','pendente',?)").run('pdfK' + i);
const calcK = DEMANDA.calcular(db).linhas.find(l => l.codigo === 'BK150140CINZA');
const kk = item(L(), 'BK150140CINZA') || { hoje:0, proximos:0, alvo:0 };
eq('K: Hoje + Próximos + Alvo = a venda da planilha + as do PDF + o alvo − o livre',
   kk.hoje + kk.proximos + kk.alvo, Math.max(0, 1 + 5 + calcK.alvo - 5));

console.log('\n── 7-D. a ligação PDF × planilha usa os filtros da 401 (③ REVISÃO, rodada 4) ──');
/* N: livre 0. A planilha guarda a venda de um pacote pelo PACK, e uma caixa
   desse pack já tem etiqueta: a 401 tira a linha do pack. A outra caixa do
   pack está pendente no PDF de hoje. A venda de outro cliente (vN2) no mesmo
   dia não pode sumir. */
sku.run('BK170140BEGE', 0, 1, 170, 140);
vf.run('PACKN', 'BK170140BEGE', hoje, D0);
vf.run('vN2', 'BK170140BEGE', hoje, D0);
db.prepare("INSERT INTO lote (codigo,estagio,packId,venda,embalado_em) VALUES ('BK170140BEGE','embalado','PACKN','vNa',datetime('now','localtime'))").run();
db.prepare("INSERT INTO lote (codigo,estagio,packId,venda) VALUES ('BK170140BEGE','pendente','PACKN','vNb')").run();
const nn = item(L(), 'BK170140BEGE') || { dias:[{ n:0 }] };
eq('N: a venda do outro cliente continua no primeiro dia', nn.dias[0].n, 1);

console.log('\n── 8. toda peça na fila que vira +1 é descontada (③ REVISÃO) ──');
sku.run('BK110160BEGE', 0, 1, 110, 160);
vf.run('vF', 'BK110160BEGE', hoje, D0);
eq('F: falta 1 no primeiro dia', item(L(), 'BK110160BEGE').dias[0].n, 1);
db.prepare("INSERT INTO fila (codigo,modo,situacao) VALUES ('BK110160BEGE','devolucao','aguardando')").run();
eq('a peça de devolução esperando a embalagem desconta', item(L(), 'BK110160BEGE') ? item(L(), 'BK110160BEGE').dias[0].n : 0, 0);
sku.run('BK110140PRETO', 0, 1, 110, 140);
vf.run('vG', 'BK110140PRETO', hoje, D0);
db.prepare("INSERT INTO fila (codigo,modo,situacao,data) VALUES ('BK110140PRETO','hoje','aguardando',date('now','localtime','-1 day'))").run();
eq('a peça de hoje de ONTEM esperando a embalagem desconta', item(L(), 'BK110140PRETO') ? item(L(), 'BK110140PRETO').dias[0].n : 0, 0);

console.log('\n── 10. a peça já revisada e esperando a embalagem sai primeiro de Hoje (decisão do dono, 24/11/2026) ──');
/* O dono: "180x150 bege tem 29 na embalagem, já tem 9 na tela de revisão deveria
   aparecer 20 para a pessoa revisar e não 29". H tem 5 vendas de hoje sem peça e
   2 peças revisadas (como estoque) esperando a embalagem: Hoje pede 3. */
sku.run('BK150180BEGE', 0, 1, 150, 180);
for(let i = 0; i < 5; i++){ vf.run('vDH'+i, 'BK150180BEGE', hoje, hoje);
  db.prepare("INSERT INTO lote (codigo,estagio,venda,data) VALUES ('BK150180BEGE','pendente',?,date('now','localtime'))").run('vDH'+i); }
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK150180BEGE',5,'ml',1)").run();
db.prepare("INSERT INTO fila (codigo,modo,situacao,data) VALUES ('BK150180BEGE','estoque','aguardando',date('now','localtime','-1 day'))").run();
db.prepare("INSERT INTO fila (codigo,modo,situacao) VALUES ('BK150180BEGE','estoque','aguardando')").run();
let hH = item(L(), "BK150180BEGE");
eq("Hoje de H: 5 vendas − 2 na embalagem = 3", hH && hH.hoje, 3);
eq("e diz quantas já estão na embalagem", hH && hH.hoje_na_embalagem, 2);
ok('H continua na parte Hoje', L().hoje_lista.some(x => x.codigo === 'BK150180BEGE'));
eq('a revisão de H ainda é do dia', (rev('BK150180BEGE'), modoUltima()), 'hoje');
eq('Hoje de H desce para 2', item(L(), 'BK150180BEGE').hoje, 2);
db.prepare("INSERT INTO fila (codigo,modo,situacao) VALUES ('BK150180BEGE','estoque','aguardando'),('BK150180BEGE','estoque','aguardando')").run();
hH = item(L(), "BK150180BEGE");
eq("com 4 esperando a embalagem, Hoje de H zera", hH ? hH.hoje : 0, 0);
ok('e H sai da parte Hoje', !L().hoje_lista.some(x => x.codigo === 'BK150180BEGE'));
eq('a revisão seguinte de H vai como reposição (o dia já está coberto)', (rev('BK150180BEGE'), modoUltima()), 'estoque');
/* ③ REVISÃO (testador de tela): o SKU com o Hoje todo coberto pela embalagem
   não pode sumir da conta de "já revisadas". */
l = L();
ok('as 4 de H na embalagem contam no total de já na embalagem', l.totais.hoje_na_embalagem >= 4, l.totais);
ok('e nas revisadas de hoje de H (a faixa de venda nova não dispara)', (l.revisadas_hoje['BK150180BEGE'] || 0) >= 4, l.revisadas_hoje);
sku.run('BK100160BEGE', 0, 1, 100, 160);
vf.run('vJ0', 'BK100160BEGE', hoje, hoje);
db.prepare("INSERT INTO lote (codigo,estagio,venda,data) VALUES ('BK100160BEGE','pendente','vJ0',date('now','localtime'))").run();
db.prepare("INSERT INTO producao (codigo,qtd,origem,urgente) VALUES ('BK100160BEGE',1,'ml',1)").run();
for(let i = 0; i < 3; i++) db.prepare("INSERT INTO fila (codigo,modo,situacao) VALUES ('BK100160BEGE','estoque','aguardando')").run();
l = L();
const jJ = l.hoje_lista.concat(l.proximos_lista, l.alvo_lista).find(x => x.codigo === 'BK100160BEGE');
ok('J (1 venda, 3 na embalagem): não está em Hoje', !l.hoje_lista.some(x => x.codigo === 'BK100160BEGE'));
eq('mas a peça dele na embalagem conta como já revisada para hoje', l.revisadas_hoje['BK100160BEGE'], 1);
void jJ;


console.log('\n── 11. Hoje bate com a tarja da Etiqueta de Venda (CONSERTO de 23/12/2026) ──');
const TARJA = require('./tarja_estoque'), RESV = require('./baixa_dominio');
const da201 = c => { const p = { codigo:c, estoque:db.prepare('SELECT estoque e FROM skus WHERE codigo=?').get(c).e - (RESV.reservados(db)[c] || 0) };
  TARJA.marcar(db, [p], TARJA.pedidoPrioridade(db)); return p.falta; };
const P = 'BK130130BEGE', URG = require('./urgencia');
sku.run(P, 0, 1, 130, 130);
const pend = n => { for(let i = 0; i < n; i++) db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES (?,'pendente',?)").run(P, 'P' + Math.random()); };
pend(4); URG.aplicar(db);
for(let i = 0; i < 4; i++) rev(P);
db.prepare("UPDATE fila SET situacao='embalado' WHERE codigo=?").run(P);
db.prepare("UPDATE lote SET estagio='carregado' WHERE codigo=?").run(P);
pend(6); URG.aplicar(db);
eq('2º PDF com 6 vendas: a Revisão pede as mesmas 6 da 201', [da201(P), item(L(), P).hoje], [6, 6]);
rev(P); rev(P);
let pp = item(L(), P);
eq('com 2 na embalagem: a 201 segue em 6, a Revisão pede 4 e diz as 2', [da201(P), pp.hoje, pp.hoje_na_embalagem, pp.hoje_sem_peca], [6, 4, 2, 6]);
const cx = db.prepare("INSERT INTO lote (codigo,estagio,venda) VALUES (?,'pendente','CX')").run(P).lastInsertRowid;
db.prepare('INSERT INTO lote_item (lote_id,codigo,qtd) VALUES (?,?,3)').run(cx, P);
eq('a caixa de 3 persianas conta 3 nas duas telas', [da201(P), item(L(), P).hoje_sem_peca], [9, 9]);
vf.run('CX', P, hoje, D0); db.prepare("UPDATE venda_futura SET unidades=3 WHERE venda_id='CX'").run();
eq('e, na planilha de amanhã, não conta de novo nos próximos dias', item(L(), P).proximos, 0);
db.prepare("UPDATE lote SET estagio='carregado' WHERE codigo=?").run(P);
db.prepare('UPDATE skus SET estoque=2 WHERE codigo=?').run(P); pend(2); URG.aplicar(db);
db.prepare("DELETE FROM fila WHERE codigo=?").run(P);
eq('coberto pelo saldo: nada em Hoje', [da201(P), (item(L(), P) || { hoje:0 }).hoje], [0, 0]);
db.prepare('UPDATE skus SET estoque=0 WHERE codigo=?').run(P);
eq('o saldo corrigido para baixo sem PDF novo: as duas pedem 2', [da201(P), item(L(), P).hoje], [2, 2]);

db.prepare('UPDATE skus SET estoque=-2 WHERE codigo=?').run(P);
pp = item(L(), P);
eq('saldo −2 e 2 vendas: pede 4 e o cartão recebe quantas são do saldo negativo', [pp.hoje, pp.hoje_negativo], [4, 2]);
/* ③ REVISÃO: caixa de SKUs diferentes. A planilha traz cada item com a venda
   DELE, e só um é a venda da caixa. O irmão não pode contar em Hoje e amanhã. */
sku.run('BK170170BEGE', 0, 1, 170, 170); sku.run('BK170170CINZA', 0, 1, 170, 170);
vf.run('MV1', 'BK170170BEGE', hoje, D0); vf.run('MV2', 'BK170170CINZA', hoje, D0);
const mx = db.prepare("INSERT INTO lote (codigo,estagio,venda,packId) VALUES ('BK170170BEGE','pendente','MV1','MP1')").run().lastInsertRowid;
for(const c of ['BK170170BEGE','BK170170CINZA']) db.prepare('INSERT INTO lote_item (lote_id,codigo,qtd) VALUES (?,?,1)').run(mx, c);
const mm = c => { const x = item(L(), c); return [x.hoje, x.proximos, x.hoje + x.proximos + x.alvo === precisa(c)]; };
eq('caixa de dois SKUs: cada um 1 em Hoje, nada nos próximos dias, e a soma é o precisa da 401', [mm('BK170170BEGE'), mm('BK170170CINZA')], [[1,0,true],[1,0,true]]);
vf.run('OUTRO', 'BK170170CINZA', hoje, D0);
eq('e a venda de OUTRO cliente do mesmo SKU e dia continua', item(L(), 'BK170170CINZA').proximos, 1);

const orig = DEMANDA.porDia;
DEMANDA.porDia = () => { throw new Error('quebrou de propósito'); };
const rr = chamar('GET', '/api/revisao/lista');
DEMANDA.porDia = orig;
eq('500, e não uma lista sem número', rr.status, 500);
ok('com o motivo, sem a pilha do erro', rr.body && /^Não deu para montar a lista/.test(rr.body.erro || '') && !/at /.test(rr.body.erro), rr.body);

console.log('\n' + (falhas ? falhas + ' FALHA(S) de ' + n : 'todos os ' + n + ' casos passaram'));
process.exit(falhas ? 1 : 0);
