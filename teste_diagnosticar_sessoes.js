#!/usr/bin/env node
/* teste_diagnosticar_sessoes.js — confere o diagnosticar_sessoes.js num banco
   temporário: duas sessões abertas ao mesmo tempo contam; uma depois da outra
   não; a esquecida aberta acaba na última ação; a de antes da janela fica fora;
   a marca "mais de um aparelho" aparece; e o script de verdade só lê. */
'use strict';
const Database = require('better-sqlite3');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const D = require('./diagnosticar_sessoes');
let n = 0, f = 0;
const ok = (nome, c, x) => { n++; if(c) console.log('  ok  ' + n + ' — ' + nome); else { f++; console.log('  FALHA ' + n + ' — ' + nome + (x ? ' · ' + x : '')); } };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-diag-sess-'));
const arq = path.join(tmp, 'dados.db');
const db = new Database(arq);
db.exec(`CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT);
  INSERT INTO config VALUES ('sessao_regra_desde','2026-12-10 10:00:00'),('sessao_corte_hora','05:00'),('sessao_inatividade_min','15');
  CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nome TEXT, varios_aparelhos INTEGER, sessao_sem_corte INTEGER, sessao_sem_inativo INTEGER);
  CREATE TABLE sessao (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, usuario_nome TEXT,
    entrou_em TEXT, saiu_em TEXT, como_saiu TEXT, ip TEXT, aparelho TEXT, derrubada INTEGER, ultima_acao TEXT);`);
db.prepare("INSERT INTO usuarios VALUES (1,'Ana',0,0,0),(2,'Bia',0,0,0),(3,'Caio',0,0,0),(4,'Dono',1,0,0),(5,'Edu',0,0,0),(6,'TV',0,1,1),(7,'Fabi',0,0,0),(8,'Gil',0,0,0),(9,'Hugo',0,0,0)").run();
const s = (u, ent, sai, ult, ap, como) => db.prepare('INSERT INTO sessao (usuario_id,entrou_em,saiu_em,ultima_acao,aparelho,ip,como_saiu) VALUES (?,?,?,?,?,?,?)').run(u, ent, sai, ult, ap || 'iPad', '1.1.1.1', como || (sai ? 'logout' : null));
// Ana: dois tablets ao mesmo tempo
s(1, '2026-12-18 08:00:00', '2026-12-18 17:00:00', null, 'iPad A');
s(1, '2026-12-18 10:00:00', '2026-12-18 12:00:00', null, 'PC');
// Bia: uma depois da outra
s(2, '2026-12-18 08:00:00', '2026-12-18 09:00:00');
s(2, '2026-12-18 09:00:00', '2026-12-18 10:00:00');
// Caio: aberta, última ação às 09:00 — caiu às 09:15 sem uso; a outra entra às 14:00
s(3, '2026-12-18 08:00:00', null, '2026-12-18 09:00:00');
s(3, '2026-12-18 14:00:00', '2026-12-18 15:00:00');
// Dono: ao mesmo tempo, mas com a marca
s(4, '2026-12-18 08:00:00', null, '2026-12-18 18:00:00');
s(4, '2026-12-18 09:00:00', '2026-12-18 10:00:00');
// TV: duas telas com o mesmo login, só lendo (sem ação), com as duas marcas
s(6, '2026-12-18 07:00:00', null, null, 'TV 1');
s(6, '2026-12-18 07:30:00', null, null, 'TV 2');
// Fabi: linha esquecida de antes da fase 2, aberta; a fase 3 não a derruba
s(7, '2026-11-20 08:00:00', null, null, 'iPad velho');
s(7, '2026-12-18 08:00:00', '2026-12-18 12:00:00', null, 'iPad');
// Gil: PC parou às 10:00 (caiu às 10:15 sem uso), mas a linha só fechou na manhã seguinte; tablet às 14:00
s(8, '2026-12-17 08:00:00', '2026-12-18 08:00:00', '2026-12-17 10:00:00', 'PC', 'inativo');
s(8, '2026-12-17 14:00:00', '2026-12-17 15:00:00', null, 'iPad');
// Hugo: linha esquecida de antes da fase 2, fechada tarde pelo corte; outra dentro da janela
s(9, '2026-11-10 08:00:00', '2026-12-18 09:00:00', null, 'iPad velho', 'corte_diario');
s(9, '2026-12-15 08:00:00', '2026-12-15 17:00:00', null, 'iPad');
// Edu: ao mesmo tempo, mas antes da janela
s(5, '2026-12-01 08:00:00', '2026-12-01 17:00:00');
s(5, '2026-12-01 09:00:00', '2026-12-01 10:00:00');

const l = D.sobreposicoes(db, '2026-12-12 00:00:00', '2026-12-18 20:00:00');
const por = {}; l.forEach(p => por[p.nome] = p);
ok('duas sessões abertas ao mesmo tempo contam', por.Ana && por.Ana.vezes === 1, JSON.stringify(l));
ok('   com os dois aparelhos no exemplo', por.Ana && por.Ana.exemplos[0].a.aparelho === 'iPad A' && por.Ana.exemplos[0].b.aparelho === 'PC');
ok('uma depois da outra não conta', !por.Bia);
ok('a aberta cai pelos minutos sem uso: não conta com a da tarde', !por.Caio);
ok('duas telas que só leem, com o mesmo login, contam (a TV)', por.TV && por.TV.vezes === 1, JSON.stringify(por.TV));
ok('a linha esquecida de antes da fase 2 não conta', !por.Fabi);
ok('a sessão fechada tarde (o aparelho dormiu) acaba quando caiu pela regra, e não quando a linha fechou', !por.Gil, JSON.stringify(por.Gil));
ok('a linha de antes da fase 2 fechada tarde pelo corte não conta (③ REVISÃO, rodada 3)', !por.Hugo, JSON.stringify(por.Hugo));
const sem = D.semJulgar(db, '2026-12-12 00:00:00');
ok('o diagnóstico conta as sessões de antes da fase 2 que não dá para julgar (Fabi aberta, Hugo pelo corte)', sem.n === 2 && sem.desde === '2026-12-10 10:00:00', JSON.stringify(sem));
ok('o próximo corte é o do mesmo dia antes das 05:00, e o do dia seguinte depois', D.proximoCorte('2026-12-18 04:00:00','05:00') === '2026-12-18 05:00:00' && D.proximoCorte('2026-12-31 08:00:00','05:00') === '2027-01-01 05:00:00');
ok('quem tem a marca aparece, marcado', por.Dono && por.Dono.marca === true);
ok('antes da janela fica fora', !por.Edu);
ok('quem não tem a marca sai sem ela', por.Ana && por.Ana.marca === false);
db.close();

// o script de verdade, num PCP_DIR temporário: só lê
const antes = fs.readFileSync(arq);
const out = execFileSync(process.execPath, [path.join(__dirname, 'diagnosticar_sessoes.js'), '--dias', '9999'],
  { env:Object.assign({}, process.env, { PCP_DIR:tmp, PCP_DB:arq }), encoding:'utf8' });
ok('o script roda e lista as pessoas', /Ana — 1 vez/.test(out) && /JÁ TEM a marca/.test(out), out);
ok('   e diz quantas sessões não deu para julgar, e desde quando a regra vale', /não dá para julgar/.test(out) && /2026-12-10 10:00:00/.test(out), out);
ok('   e não chama dois aparelhos de "mesmo aparelho"', !/mesmo aparelho, que entrou/.test(out) && /contam como dois/.test(out));
ok('e o banco não foi tocado (byte a byte)', Buffer.compare(antes, fs.readFileSync(arq)) === 0);
let erro = ''; try{ execFileSync(process.execPath, [path.join(__dirname, 'diagnosticar_sessoes.js'), '--dias', 'x'], { env:Object.assign({}, process.env, { PCP_DIR:tmp, PCP_DB:arq }), encoding:'utf8' }); }catch(e){ erro = String(e.stdout); }
ok('--dias impossível é recusado', /maior que zero/.test(erro));

fs.rmSync(tmp, { recursive:true, force:true });
console.log('\n' + (n - f) + ' ok, ' + f + ' falha(s)');
process.exit(f ? 1 : 0);
