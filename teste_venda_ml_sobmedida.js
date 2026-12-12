#!/usr/bin/env node
/* teste_venda_ml_sobmedida.js — o lado do PCP da spec SOBMEDIDA-VENDA-ML, fase 1
 * (12/12/2026). O lado de la (o canal, a venda no pedido, o envio sem preco) esta
 * no tecido/teste/venda_ml.test.js.
 *
 *   node teste_venda_ml_sobmedida.js
 *
 * O que trava:
 *   1. a IDA (`consultar`): acha a venda pela venda OU pelo pack, so com os
 *      digitos; fora o teste e o cancelado; conta PECA sob medida (o `qtd` do
 *      lote_item), e no pacote misto so a sob medida; numero curto nao procura;
 *   2. a VOLTA (`pedidoDoVolume`): sem porta, "sem_consulta"; sem pedido,
 *      "sem_pedido"; com pedido, "ligado"; porta que estoura nao derruba nada;
 *   3. o lugar: o server.js liga as duas portas, a 201 manda `pedido_sm` so para
 *      sob medida, e a tela desenha sem travar o botao de imprimir.
 */
const fs = require('fs');
const Database = require('better-sqlite3');
let casos = 0, falhas = 0;
function ok(desc, cond, detalhe){
  casos++;
  if(cond) console.log('  ok  ' + casos + ' — ' + desc);
  else { falhas++; console.log('  FALHOU ' + casos + ' — ' + desc + (detalhe ? '\n         ' + detalhe : '')); }
}
const SV = require('./sobmedida_venda');

const db = new Database(':memory:');
db.exec(`CREATE TABLE modelo (id INTEGER PRIMARY KEY, nome TEXT, sob_medida INTEGER DEFAULT 0);
  CREATE TABLE skus (codigo TEXT PRIMARY KEY, modelo_id INTEGER);
  CREATE TABLE lote (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, buyer TEXT, nf TEXT,
    venda TEXT, packId TEXT, estagio TEXT DEFAULT 'pendente', teste INTEGER DEFAULT 0);
  CREATE TABLE lote_item (id INTEGER PRIMARY KEY AUTOINCREMENT, lote_id INTEGER, codigo TEXT, qtd INTEGER DEFAULT 1);
  INSERT INTO modelo VALUES (1,'Rolô',0),(2,'Sob medida',1);
  INSERT INTO skus VALUES ('BK160140BEGE',1),('SOBMEDIDA',2),('BKSOBMEDIDA',2);`);
const lote = (o) => db.prepare(`INSERT INTO lote (codigo,buyer,nf,venda,packId,estagio,teste) VALUES (?,?,?,?,?,?,?)`)
  .run(o.codigo, o.buyer || 'Ana Souza', o.nf || '9001', o.venda || null, o.packId || null, o.estagio || 'pendente', o.teste || 0).lastInsertRowid;

console.log('\n1. a ida: a venda chegou no PDF?');
lote({ codigo:'SOBMEDIDA', venda:'2000012345678901' });
let r = SV.consultar(db, '2000 0123 4567 8901');
ok('acha pela venda, com os espaços do leitor', r && r.venda === '2000012345678901', JSON.stringify(r));
ok('é sob medida, uma persiana, com o comprador e a NF', r && r.sob_medida === true && r.persianas === 1 && r.comprador === 'Ana Souza' && r.nf === '9001', JSON.stringify(r));
ok('venda que não chegou: null', SV.consultar(db, '2000099999999999') === null);
ok('número curto não procura', SV.consultar(db, '9001') === null);

const pac = lote({ codigo:'SOBMEDIDA', packId:'2000015500000001', buyer:'Bruno Lima' });
db.prepare('INSERT INTO lote_item (lote_id,codigo,qtd) VALUES (?,?,?),(?,?,?)').run(pac, 'SOBMEDIDA', 2, pac, 'BK160140BEGE', 1);
r = SV.consultar(db, '2000015500000001');
ok('acha pelo pack', r && r.pack === '2000015500000001', JSON.stringify(r));
ok('⚠️ conta PEÇA sob medida (o qtd), e a de medida padrão do pacote fica fora', r && r.persianas === 2, JSON.stringify(r));

lote({ codigo:'BK160140BEGE', venda:'2000077770000001' });
r = SV.consultar(db, '2000077770000001');
ok('venda de medida padrão: chegou, mas não é sob medida', r && r.sob_medida === false && r.persianas === 0, JSON.stringify(r));

lote({ codigo:'SOBMEDIDA', venda:'2000066660000001', estagio:'cancelado' });
ok('a venda cancelada não conta', SV.consultar(db, '2000066660000001') === null);
lote({ codigo:'SOBMEDIDA', venda:'2000055550000001', teste:1 });
ok('a venda de teste não conta', SV.consultar(db, '2000055550000001') === null);

console.log('\n2. a volta: que pedido tem esta venda?');
const vol = { venda:'2000012345678901', packId:null };
SV.ligar(null);
ok('sem a porta: "sem_consulta"', (SV.pedidoDoVolume(vol) || {}).situacao === 'sem_consulta');
let pedido_ns = null;
SV.ligar(ns => { pedido_ns = ns; return null; });
ok('sem pedido: "sem_pedido"', (SV.pedidoDoVolume(vol) || {}).situacao === 'sem_pedido');
ok('pergunta só com os dígitos, sem o pack vazio', JSON.stringify(pedido_ns) === '["2000012345678901"]', JSON.stringify(pedido_ns));
SV.ligar(() => ({ id:3, numero:5021, persianas:2, prontas:1 }));
r = SV.pedidoDoVolume(vol);
ok('com pedido: "ligado", o número e as prontas', r && r.situacao === 'ligado' && r.numero === 5021 && r.prontas === 1, JSON.stringify(r));
const log = console.error; console.error = () => {};
SV.ligar(() => { throw new Error('caiu'); });
r = SV.pedidoDoVolume(vol);
console.error = log;
ok('a porta que estoura não derruba a 201: "sem_consulta"', r && r.situacao === 'sem_consulta');
SV.ligar(null);

SV.ligar(() => ({ id:3, numero:5021, persianas:3, prontas:3 }));
r = SV.pedidoDoVolume({ venda:'2000012345678901', packId:null }, db);
ok('③ a volta diz quantas persianas a CAIXA tem, para a 201 comparar', r && r.persianas_caixa === 1 && r.persianas === 3, JSON.stringify(r));
SV.ligar(() => ({ id:1 }));
r = SV.pedidoDoVolume({ venda:null, packId:null });
ok('③ a etiqueta só com "Envio:" (sem venda nem pack) diz "sem_numero", e não "sem_pedido"', r && r.situacao === 'sem_numero', JSON.stringify(r));
SV.ligar(null);

console.log('\n3. o lugar');
const server = fs.readFileSync('server.js', 'utf8');
ok('o server.js liga a ida (vendasMl) no montar do sob medida', /vendasMl:\s*n\s*=>\s*require\('\.\/sobmedida_venda'\)\.consultar\(db,\s*n\)/.test(server));
ok('o server.js liga a volta (pedidoDaVendaMl)', /require\('\.\/sobmedida_venda'\)\.ligar\(sm && sm\.pedidoDaVendaMl\)/.test(server));
const etq = fs.readFileSync('etq_route.js', 'utf8');
ok('a 201 manda pedido_sm só para sob medida', /pedido_sm:\(s\.sob_medida&&p\)\?require\('\.\/sobmedida_venda'\)\.pedidoDoVolume\(p,db\):null/.test(etq));
const tela = fs.readFileSync('public/embalagem.html', 'utf8');
ok('a tela desenha o pedido ligado', /col \+= pedidoSmTxt\(r\.pedido_sm\)/.test(tela) && /function pedidoSmTxt\(/.test(tela));
ok('③ o pedido em rascunho (ou reaberto) aparece em âmbar como rascunho, e não como "sem pedido"', /ps\.situacao==='ligado'&&ps\.marco==='rascunho'/.test(tela));
ok('⚠️ e não trava: a fase 1 não esconde nem desliga o botão de imprimir', !/pedido_sm[^\n]*(disabled|return;)/.test(tela));

console.log('\n' + (casos - falhas) + ' ok, ' + falhas + ' falha(s)');
process.exit(falhas ? 1 : 0);
