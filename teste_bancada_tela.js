#!/usr/bin/env node
/* teste_bancada_tela.js — as telas da bancada num Chromium de verdade
 * (PRODUCAO-MAPA-E-MOTOR §15, 29/12/2026): a 102 pela etiqueta numerada, o
 * "Conferir a bancada" da 101 e da 102, o Hoje por coleta na 101 e na 107, e o
 * bloco do Supervisor na 401. Sobe um Express so com estas rotas, em porta
 * livre e banco temporario (NUNCA a 3010). Sem navegador diz PULADO.
 *
 *   node teste_bancada_tela.js
 */
let pw; try{ pw = require('playwright'); }catch(e){ console.log('PULADO: sem Playwright — as telas NÃO foram conferidas.'); process.exit(0); }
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
  INSERT INTO skus (codigo,cor,cor_codigo,modelo_id,largura_cm,altura_cm) VALUES ('BK150150BEGE','BEGE','BEGE',1,150,150),('BK150150CINZA','CINZA','CINZA',1,150,150);`);
require('./ficha_dominio').calcularFicha = (d, sku) => ({ sku, linhas:[{ formula_id:10, componente_id:9, corte:{ largura:147, altura:165 } }, { formula_id:11, componente_id:2, componente_nome:'Tubo 32', corte:{ largura:147 } }] });
require('./estoque_dominio').garantirSchema(db);

const express = require('express'), app = express(); app.use(express.json());
const P = { ANA:{ id:1, nome:'Ana' }, SUP:{ id:9, nome:'Sônia' } }; let EU = P.ANA;
app.use((req, res, next) => { req.usuario = EU; next(); });
app.locals.acesso = { auditar(){}, podePermissao:() => true, permissoesDe:() => new Set() };
app.get('/api/telas/minhas', (q, r) => r.json({ perms:[], admin_geral:true, nivel_admin:true, modulos:[], telas:[] }));
app.get('/api/skus', (q, r) => r.json(db.prepare('SELECT s.*, m.exige_medida FROM skus s JOIN modelo m ON m.id=s.modelo_id').all()));
require('./codigo_serie')(app, db);
for(const m of ['exp_route','coleta_horario_route','mont_route','revisao_route','plan_route','producao_route','bancada_conferencia_route']) require('./' + m)(app, db);
require('./baixa_dominio').garantirSchema(db);
app.get('/nav.js', (q, r) => r.type('js').send(''));
app.use(express.static(path.join(__dirname, 'public')));
app.use((q, r) => r.status(404).json({ erro:'fora do teste' }));
db.prepare("INSERT INTO config (chave,valor) VALUES ('kit_codigo','KIT123ABC') ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor").run();
db.prepare("INSERT INTO config (chave,valor) VALUES ('emb_minimo_seg','0') ON CONFLICT(chave) DO UPDATE SET valor='0'").run();
db.prepare("INSERT INTO config (chave,valor) VALUES ('rev_minimo_seg','0') ON CONFLICT(chave) DO UPDATE SET valor='0'").run();
const B = 'BK150150BEGE', Z = 'BK150150CINZA';
const ETQ = require('./etiqueta_producao'), CORTE = require('./corte_bancada'), MONT = require('./montagem_persiana'), H = require('./coleta_horario');
ETQ.imprimirMaco(db, 'TC', 9, P.ANA); ETQ.imprimirMaco(db, 'TB', 9, P.ANA);
const cod = (t, i) => t + String(i).padStart(6, '0'), ps = ETQ.imprimirPersianas(db, [{ sku:B, quantidade:6 }], 'dia', P.ANA).etiquetas.map(e => e.codigo);
CORTE.iniciar(db, { tipo:'tecido', item:B, quantidade:6, etiqueta:cod('TC', 1) }, P.ANA); for(let i = 2; i <= 6; i++) CORTE.bipar(db, cod('TC', i), P.ANA);
CORTE.iniciar(db, { tipo:'tubo', item:'c2:147', quantidade:6, etiqueta:cod('TB', 1) }, P.ANA); for(let i = 2; i <= 6; i++) CORTE.bipar(db, cod('TB', i), P.ANA);
for(let i = 0; i < 4; i++){ MONT.iniciar(db, { sku:B, quantidade:1 }, P.ANA); for(const x of [ps[i], cod('TC', i + 1), cod('TB', i + 1), ps[i]]) MONT.bipar(db, x, P.ANA); }
for(const i of [0, 1]){ const id = db.prepare("INSERT INTO revisao (codigo,segundos,usuario_id,usuario_nome) VALUES (?,60,1,'Ana')").run(B).lastInsertRowid;
  db.prepare('INSERT INTO fila (codigo,modo,revisao_id) VALUES (?,?,?)').run(B, 'hoje', id); MONT.revisada(db, MONT.porEtiqueta(db, ps[i]).persiana.id, id); }
db.prepare("INSERT INTO fila (codigo,modo) VALUES (?,'estoque')").run(Z);
H.lancar(db, hoje, { coletas:[{ inicio:'10:15', fim:'11:30' }, { inicio:'15:00', fim:'16:30' }] }, P.ANA, 'tela');
const cs = H.dia(db, hoje).coletas; let k = 0;
const venda = (sku, hor, q) => { for(let i = 0; i < q; i++){ k++; db.prepare("INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id) VALUES (?,?,?,?,?,'pendente',?,?,'coleta',?)").run(sku, 'C' + k, '' + k, 'P' + k, '["P' + k + '"]', hoje, hoje, hor); } };
venda(B, cs.find(c => c.inicio === '15:00').id, 6); venda(Z, cs.find(c => c.inicio === '10:15').id, 2);
require('./urgencia').aplicar(db, hoje);

(async () => {
  const srv = app.listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port;
  let br; try{ br = await pw.chromium.launch(); }catch(e){ console.log('PULADO: sem Chromium — as telas NÃO foram conferidas.'); process.exit(0); }
  const ctx = await br.newContext(pw.devices['iPad (gen 7) landscape']);
  const erros = []; const abrir = async t => { const p = await ctx.newPage(); p.on('pageerror', e => erros.push(t + ': ' + e.message)); await p.goto(url + t); await p.waitForTimeout(900); return p; };
  const bip = async (p, c, sel) => { const s = p.locator(sel || '#scan'); await s.focus(); await p.keyboard.type(c); await p.keyboard.press('Enter'); await p.waitForTimeout(500); };
  const larga = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const txt = (p, s) => p.locator(s).innerText();

  console.log('\n── 102 Embalagem ──');
  let p = await abrir('/montagem.html');
  await bip(p, ps[2]);
  ok('a persiana só montada é recusada no 1º bipe', /Não passou pela Revisão/i.test(await txt(p, '#banner')), await txt(p, '#banner'));
  await bip(p, ps[0]); ok('a revisada abre', /Embalando/.test(await txt(p, '#banner')), await txt(p, '#banner'));
  await p.click('#btConferir'); ok('com embalagem aberta, a conferência não abre', await p.locator('#conferir').isHidden());
  await bip(p, 'KIT123ABC'); await bip(p, ps[1]);
  ok('a irmã do mesmo SKU não fecha esta', /Não é a mesma persiana/.test(await txt(p, '#banner')), await txt(p, '#banner'));
  await bip(p, ps[0]); ok('a mesma etiqueta fecha', /Embalada ✓/.test(await txt(p, '#banner')), await txt(p, '#banner'));
  eq('+1 no estoque, e a persiana embalada', [db.prepare('SELECT estoque e FROM skus WHERE codigo=?').get(B).e, db.prepare('SELECT situacao s FROM persiana WHERE codigo=?').get(ps[0]).s], [1, 'embalada']);
  await p.click('#btConferir'); await p.waitForTimeout(400); await p.click('[data-cf=iniciar]'); await p.waitForTimeout(500);
  ok('a janela abre com o campo do bipe em foco', await p.evaluate(() => document.activeElement.id === 'cfScan'));
  await p.waitForTimeout(4600); ok('...e o foco não volta para a tela de baixo no redesenho de 4 s', await p.evaluate(() => document.activeElement.id === 'cfScan'));
  await p.keyboard.type(ps[1]); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok('bipou a numerada', /Achadas 1 de 2/.test(await txt(p, '#conferir')), await txt(p, '#conferir'));
  ok('...sem começar uma embalagem por baixo', !/Embalando/.test(await txt(p, '#banner')));
  await p.click('[data-cf=mais]'); await p.waitForTimeout(400); ok('a sem número se conta no botão', /Achadas 2 de 2/.test(await txt(p, '#conferir')));
  await p.click('[data-cf=menos]'); await p.waitForTimeout(400);
  eq('a 102 não rola de lado', await larga(p), 0);
  await p.click('[data-cf=terminar]'); await p.waitForTimeout(500);
  ok('diz quantas faltaram e quem confirma', /1 peça não foi achada/.test(await txt(p, '#conferir')) && /Supervisor/.test(await txt(p, '#conferir')));
  await p.click('[data-cf=fechar]'); await p.waitForTimeout(400); ok('o foco volta ao bipe', await p.evaluate(() => document.activeElement.id === 'scan'));
  await p.close();

  console.log('\n── 101 Revisão ──');
  p = await abrir('/operador.html');
  const t1 = await txt(p, '#tiles');
  ok('mostra as montadas no carrinho', /2 persianas montadas no carrinho/.test(t1) && /2 montadas, prontas para revisar/.test(t1), t1);
  ok('Hoje na ordem das coletas', t1.indexOf('10:15') > 0 && t1.indexOf('10:15') < t1.indexOf('15:00') && t1.indexOf(Z) < t1.indexOf(B), t1);
  await p.setViewportSize({ width:1024, height:768 }); ok('o cabeçalho da 101 cabe numa linha', await p.evaluate(() => document.querySelector('header').offsetHeight) < 90, await p.evaluate(() => document.querySelector('header').offsetHeight));
  await p.click('#btConferir'); await p.waitForTimeout(400);
  await p.keyboard.type(ps[2]); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok('bipe antes do "Começar" avisa, em vez de sumir', /toque em Começar/i.test(await txt(p, '#cfMsg')));
  ok('a barra de sessão não tapa o Fechar', await p.evaluate(() => { const b = document.querySelector('[data-cf=fechar]').getBoundingClientRect(); return !!document.elementFromPoint(b.x + 10, b.y + 3).closest('[data-cf=fechar]'); }));
  await p.click('[data-cf=iniciar]'); await p.waitForTimeout(400);
  /* rede lenta: três bipes colados, e o quarto pela metade quando a resposta chega */
  await p.route('**/api/bancada/revisao/bipar', async r => { await new Promise(x => setTimeout(x, 400)); await r.continue(); });
  for(const c of [ps[2], ps[3]]){ await p.keyboard.type(c); await p.keyboard.press('Enter'); }
  await p.waitForTimeout(150); await p.keyboard.type(ps[2].slice(0, 5)); await p.waitForTimeout(330);
  eq('a resposta não apaga o que o leitor está escrevendo', await p.inputValue('#cfScan'), ps[2].slice(0, 5));
  await p.fill('#cfScan', ''); await p.waitForTimeout(1200);
  ok('com a rede lenta, os dois bipes valem', /Achadas 2 de 2/.test(await txt(p, '#conferir')), await txt(p, '#conferir'));
  await p.unroute('**/api/bancada/revisao/bipar');
  await p.screenshot({ path:process.env.FOTO || '/dev/null', type:'png' }).catch(() => {});
  await p.click('[data-cf=cancelar]'); await p.click('[data-cf=cancelar]'); await p.waitForTimeout(400); await p.click('[data-cf=iniciar]'); await p.waitForTimeout(400);
  await p.keyboard.type(ps[2]); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok('o bipe conta na conferência e não abre a revisão', /Achadas 1 de 2/.test(await txt(p, '#conferir')) && !/Cancelar revisão/.test(await txt(p, '#banner')));
  await p.click('[data-cf=cancelar]'); ok('cancelar pede confirmação', /Toque de novo/.test(await txt(p, '#conferir')));
  await p.click('[data-cf=terminar]'); await p.waitForTimeout(500); await p.click('[data-cf=fechar]');
  await bip(p, B); ok('com montada no carrinho, o SKU pede a etiqueta', /Bipe a etiqueta da persiana/i.test(await txt(p, '#banner')), await txt(p, '#banner'));
  await p.click('#semNum'); await p.waitForTimeout(200); ok('...e "peça antiga, sem número" abre a revisão', /Cancelar revisão/.test(await txt(p, '#banner')));
  const vR = (await db.prepare("SELECT COUNT(*) n FROM revisao").get()).n; await p.evaluate(() => { emRev.semNumero=false; emRev.inicio-=60000; }); await bip(p, B); ok('a montada que chega no meio não perde a revisão: a tela pergunta', /sem número/i.test(await txt(p, '#rapAviso')) && /Cancelar revisão/.test(await txt(p, '#banner')));
  await p.click('#semNumFim'); await p.waitForTimeout(500); ok('...e o "Sim" termina a revisão', /Revisada/.test(await txt(p, '#banner')) && db.prepare("SELECT COUNT(*) n FROM revisao").get().n===vR+1, await txt(p, '#banner'));
  await bip(p, B); await p.click('#semNum'); await p.waitForTimeout(200); await p.click('#cancBt'); await p.waitForTimeout(400);
  await bip(p, ps[2]); ok('fechada a janela, o bipe volta a revisar', /Cancelar revisão/.test(await txt(p, '#banner')));
  eq('a 101 não rola de lado', await larga(p), 0); await p.close();

  console.log('\n── 107 Montagem ──');
  p = await abrir('/montagem-persiana.html'); const t7 = await txt(p, '#app');
  ok('os grupos das coletas, na mesma ordem', t7.indexOf('10:15') > 0 && t7.indexOf('10:15') < t7.indexOf('15:00'), t7);
  await p.close();
  MONT.iniciar(db, { sku:B, quantidade:2 }, P.ANA);

  console.log('\n── 401, o Supervisor ──'); EU = P.SUP;
  const c2 = await br.newContext({ viewport:{ width:1440, height:900 } }); p = await c2.newPage(); p.on('pageerror', e => erros.push('401: ' + e.message));
  await p.goto(url + '/planejamento.html#etiquetas'); await p.waitForTimeout(1200);
  const t4 = await txt(p, '#epCorpo');
  ok('as duas conferências e a montagem largada aparecem', /Mesa da Embalagem: 1/.test(t4) && /Carrinho da revisão: 1/.test(t4) && /Montagem de 2/.test(t4), t4.slice(0, 600));
  await p.locator('[data-ep=cfSim]').first().click(); await p.waitForTimeout(700); ok('sem motivo, recusa', /motivo/i.test(await txt(p, '#epCorpo .emsg')));
  await p.locator('[id^=cfMot]').first().fill('não estava lá'); await p.locator('[data-ep=cfSim]').first().click(); await p.waitForTimeout(900);
  ok('confirma', /1 peça\(s\) saíram/.test(await txt(p, '#epCorpo .emsg')), await txt(p, '#epCorpo .emsg'));
  await p.locator('[id^=abMot]').first().fill('largada'); await p.locator('[data-ep=abCanc]').first().click(); await p.waitForTimeout(900);
  ok('cancela a montagem largada', /Montagem cancelada/.test(await txt(p, '#epCorpo .emsg')), await txt(p, '#epCorpo .emsg'));
  eq('sem erro de script em tela nenhuma', erros, []);
  await br.close(); srv.close();
  console.log('\n' + (falhas ? falhas + ' de ' + n + ' casos FALHARAM' : 'todos os ' + n + ' casos passaram')); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
