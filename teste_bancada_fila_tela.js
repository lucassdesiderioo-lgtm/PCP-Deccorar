#!/usr/bin/env node
/* teste_bancada_fila_tela.js — o bipe que nao se perde na 107 Montagem, na 108
 * Corte de tecido e na 110 Serralheria com a rede lenta (CONSERTO de
 * 29/12/2026), num Chromium de verdade. As tres usam o bancada_producao.js.
 * Sobe um Express so com estas rotas, em porta livre e banco temporario
 * (NUNCA a 3010). Sem navegador diz PULADO.
 *
 *   node teste_bancada_fila_tela.js
 */
let pw; try{ pw = require('playwright'); }catch(e){ console.log('PULADO: sem Playwright — as telas NÃO foram conferidas.'); process.exit(0); }
const Database = require('better-sqlite3'), fs = require('fs'), os = require('os'), path = require('path');
let n = 0, falhas = 0;
const ok = (d, c, x) => { n++; if(c) console.log('  ok  ' + n + ' — ' + d); else { falhas++; console.log('  FALHOU ' + n + ' — ' + d + (x ? '\n         ' + x : '')); } };
const eq = (d, a, e) => ok(d, JSON.stringify(a) === JSON.stringify(e), 'esperado ' + JSON.stringify(e) + ', veio ' + JSON.stringify(a));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-fila-')); process.env.PCP_DIR = tmp;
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
ETQ.imprimirMaco(db, 'TC', 40, P.ANA); ETQ.imprimirMaco(db, 'TB', 40, P.ANA);
const cod = (t, i) => t + String(i).padStart(6, '0'), ps = ETQ.imprimirPersianas(db, [{ sku:B, quantidade:12 }], 'dia', P.ANA).etiquetas.map(e => e.codigo);
/* a prateleira da montagem: tecidos e tubos 21 a 30 */
CORTE.iniciar(db, { tipo:'tecido', item:B, quantidade:10, etiqueta:cod('TC', 21) }, P.SUP); for(let i = 22; i <= 30; i++) CORTE.bipar(db, cod('TC', i), P.SUP);
CORTE.iniciar(db, { tipo:'tubo', item:'c2:147', quantidade:10, etiqueta:cod('TB', 21) }, P.SUP); for(let i = 22; i <= 30; i++) CORTE.bipar(db, cod('TB', i), P.SUP);
H.lancar(db, hoje, { coletas:[{ inicio:'10:15', fim:'11:30' }] }, P.ANA, 'tela');
const cs = H.dia(db, hoje).coletas;
for(let k = 1; k <= 90; k++) db.prepare("INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id) VALUES (?,?,?,?,?,'pendente',?,?,'coleta',?)").run(k % 2 ? B : Z, 'C' + k, '' + k, 'P' + k, '["P' + k + '"]', hoje, hoje, cs[0].id);
require('./urgencia').aplicar(db, hoje);

(async () => {
  const srv = app.listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port;
  let br; try{ br = await pw.chromium.launch(); }catch(e){ console.log('PULADO: sem Chromium — as telas NÃO foram conferidas.'); process.exit(0); }
  const ctx = await br.newContext(pw.devices['iPad (gen 7) landscape']);
  const erros = [], esp = ms => new Promise(r => setTimeout(r, ms));
  /* REDE: a demora de cada POST e GET da bancada, e o POST que cai. */
  const REDE = { post:0, get:0, cai:0, caiGet:0, depois:false, posts:[] };
  const abrir = async t => {
    REDE.post = REDE.get = REDE.cai = REDE.caiGet = 0; REDE.depois = false; REDE.posts = [];
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(t + ': ' + e.message));
    await p.route(u => /\/api\/producao\/(corte|montagem)/.test(u.pathname), async r => {
      const post = r.request().method() === 'POST';
      if(post) REDE.posts.push(r.request().url().split('/').pop() + ':' + ((JSON.parse(r.request().postData() || '{}').codigo) || ''));
      await esp(post ? REDE.post : REDE.get);
      try{
        if(post && REDE.cai){ REDE.cai--; if(REDE.depois) await r.fetch(); return await r.abort(); }
        if(!post && REDE.caiGet){ REDE.caiGet--; return await r.abort(); }
        await r.continue();
      }catch(e){}
    });
    await p.goto(url + t); await p.waitForSelector('[data-item]'); return p; };
  const bipa = async (p, c) => { await p.keyboard.type(c); await p.keyboard.press('Enter'); };
  const txt = (p, s) => p.locator(s).innerText();
  const pronto = async p => { await p.waitForFunction(() => !document.querySelector('#espera') || !document.querySelector('#espera').textContent, null, { timeout:15000 }); await esp(500); };
  const um = (q, ...a) => db.prepare(q).get(...a);
  const abertoC = () => CORTE.aberto(db, P.ANA, null), abertoM = () => MONT.aberto(db, P.ANA);
  const escolher = async (p, item, q) => { await p.click('[data-item="' + item + '"]'); for(const d of String(q)) await p.click('[data-dig="' + d + '"]'); await p.click('[data-dig=ok]'); };
  const limpar = () => { if(abertoC()) CORTE.cancelar(db, P.ANA); if(abertoM()) MONT.cancelar(db, P.ANA); };

  for(const [nome, tela, item, T] of [['108 Corte de tecido', '/corte-tecido.html', B, 'TC'], ['110 Serralheria', '/serralheria.html', 'c2:147', 'TB']]){
    console.log('\n── ' + nome + ' ──');
    let p = await abrir(tela);
    await escolher(p, item, 4); REDE.post = 600; REDE.get = 300;
    for(const i of [1, 2, 3]) await bipa(p, cod(T, i));
    await esp(300);
    ok('com o servidor respondendo, a tela diz que recebeu', /Recebido, aguarde/.test(await txt(p, '.esq')), await txt(p, '.esq'));
    await pronto(p); await esp(2200);
    eq('os três bipes seguidos entraram, na ordem', (abertoC() || { pecas:[] }).pecas.map(x => x.codigo), [1, 2, 3].map(i => cod(T, i)));
    /* recusa no meio: a 2 ja foi bipada; a 4 estava esperando */
    REDE.post = 500; await bipa(p, cod(T, 2)); await bipa(p, cod(T, 4)); await esp(2200); await pronto(p);
    ok('a recusa aparece', /já foi bipada/.test(await txt(p, '.esq')), await txt(p, '.esq'));
    ok('...e diz qual esperava e não entrou', /não entr/.test(await txt(p, '.esq')) && new RegExp((T === 'TC' ? 'tecido' : 'tubo') + ' 4\\b', 'i').test(await txt(p, '.esq')), await txt(p, '.esq'));
    eq('...e ela não foi gravada', (abertoC() || { pecas:[] }).pecas.length, 3);
    await bipa(p, cod(T, 4)); await esp(1800); await pronto(p);
    eq('bipada de novo, fecha o corte', [abertoC(), /Corte gravado/.test(await txt(p, '.esq')), /não entr/.test(await txt(p, '.esq'))], [null, true, false]);

    if(T === 'TB'){ limpar(); await p.close(); continue; }   // a 110 usa o mesmo arquivo: aqui basta a fila e a recusa

    /* 1 peca: a mesma etiqueta por impaciencia nao fecha */
    await escolher(p, item, 1); REDE.post = 1500; REDE.get = 600; REDE.posts = [];
    await bipa(p, cod(T, 5)); await esp(800); await bipa(p, cod(T, 5)); await esp(3200); await pronto(p);
    eq('a mesma etiqueta na espera conta uma vez', [REDE.posts.length, (abertoC() || { pecas:[] }).pecas.length], [1, 1]);
    REDE.post = REDE.get = 0; await bipa(p, cod(T, 5)); await esp(700);
    eq('...e o segundo bipe, depois da resposta, fecha', abertoC(), null);

    /* a conexao cai: o de agora e o que esperava aparecem */
    await escolher(p, item, 3); await bipa(p, cod(T, 6)); await esp(600);
    REDE.post = 500; REDE.cai = 1; await bipa(p, cod(T, 7)); await bipa(p, cod(T, 8)); await esp(1500); await pronto(p);
    let e = await txt(p, '.esq');
    ok('a queda diz as duas que não entraram', /A conexão caiu/.test(e) && /7\b/.test(e) && /8\b/.test(e), e);
    REDE.post = 0; await bipa(p, cod(T, 7)); await esp(700); e = await txt(p, '.esq');
    ok('...e a lista encolhe conforme são bipadas', /não entr/.test(e) && /[^0-9]8\b/.test(e.split('não entr')[1]) && !/ 7\b/.test(e.split('não entr')[1].split('\n')[0]), e);
    /* gravou e a resposta se perdeu, no ultimo bipe: o corte fechou */
    REDE.cai = 1; REDE.depois = true; await bipa(p, cod(T, 8)); await esp(900); e = await txt(p, '.esq');
    ok('gravado sem resposta: a tela diz que fechou e não abre outro corte', !abertoC() && /o corte fechou/.test(e) && !/INÍCIO/.test(e), e);
    limpar();

    /* o redesenho nao apaga o codigo pela metade */
    REDE.depois = false; await p.reload(); await p.waitForSelector('[data-item]'); await escolher(p, item, 3);
    REDE.post = 100; REDE.get = 500; await bipa(p, cod(T, 9)); await esp(450);
    const c10 = cod(T, 10); for(const l of c10){ await p.keyboard.type(l); await esp(60); } await p.keyboard.press('Enter'); await esp(1500); await pronto(p);
    eq('o redesenho no meio do bipe não perde o código', (abertoC() || { pecas:[] }).pecas.map(x => x.codigo), [cod(T, 9), c10]);

    /* Cancelar espera o bipe que ja entrou; o motivo da perda nao se perde */
    REDE.post = 700; REDE.get = 0; await p.click('[data-acao=perda]'); await p.click('[data-acao=perdaOk]'); await esp(1500);
    eq('a peça perdida grava', um('SELECT perdidas n FROM corte_lote ORDER BY id DESC LIMIT 1').n, 1);
    limpar(); await p.reload(); await p.waitForSelector('[data-item]'); await escolher(p, item, 5);
    REDE.post = 600; REDE.posts = []; await bipa(p, cod(T, 11)); await esp(900); await bipa(p, cod(T, 12)); await p.click('[data-acao=cancelar]'); await esp(2200); await pronto(p);
    e = await txt(p, '.esq');
    ok('o cancelar espera o bipe, e pede confirmação pelas etiquetas', /2 etiquetas bipadas voltam/.test(e), e + ' ' + REDE.posts);
    await p.click('[data-acao=cancelar]'); await esp(1200); eq('...e aí cancela', abertoC(), null);
    limpar(); await p.close();

    console.log('\n── 108, a queda completa e o que a revisão achou ──');
    const novo = async q => { limpar(); await p.reload(); await p.waitForSelector('[data-item]'); await escolher(p, item, q); };
    p = await abrir(tela); await escolher(p, item, 5); await bipa(p, cod(T, 11)); await esp(400);
    /* cai o bipe E a leitura; a 12 gravou, a 13 esperava */
    REDE.post = 300; REDE.cai = 1; REDE.caiGet = 1; REDE.depois = true; await bipa(p, cod(T, 12)); await bipa(p, cod(T, 13)); await esp(900); e = await txt(p, '.esq');
    ok('sem a leitura, diz que a 12 está em dúvida e que a 13 não entrou', /não sei se (o )?tecido 12 entrou/i.test(e) && /não entrou: tecido 13/.test(e), e);
    REDE.depois = false; REDE.cai = 1; await bipa(p, cod(T, 13)); await esp(1200); e = await txt(p, '.esq');
    ok('a dúvida se resolve antes do próximo, e a que caiu não é dada por gravada', !/em dúvida|não sei/i.test(e) && /não entrou: tecido 13/.test(e) && !/foi gravado/.test(e), e);
    eq('...o banco confirma', abertoC().pecas.map(x => x.codigo), [cod(T, 11), cod(T, 12)]);
    /* a que nao gravou, em duvida, e resolvida sozinha */
    REDE.cai = 1; REDE.caiGet = 1; await bipa(p, cod(T, 14)); await esp(5500); e = await txt(p, '.esq');
    ok('a tela tenta de novo sozinha e diz que a 14 não entrou', /tecido 14/.test(e) && !/não sei/i.test(e), e);
    /* o Supervisor cancelou enquanto a rede caiu */
    CORTE.cancelar(db, P.ANA); REDE.cai = 1; await bipa(p, cod(T, 15)); await esp(900); e = await txt(p, '.esq');
    ok('corte cancelado pelo Supervisor não é dado por gravado', !/gravad/.test(e) && /não está mais aberto/.test(e) && !/INÍCIO/.test(e), e);
    /* fechou e a resposta e a leitura se perderam */
    await novo(2); REDE.post = 0; await bipa(p, cod(T, 11)); await esp(400); REDE.cai = 1; REDE.caiGet = 1; REDE.depois = true; await bipa(p, cod(T, 12)); await esp(400);
    await bipa(p, cod(T, 13)); await esp(800); e = await txt(p, '.esq');
    ok('fechado sem ninguém ver: o bipe seguinte não abre outro corte', !abertoC() && !/INÍCIO/.test(e) && /o corte fechou/.test(e), e);
    /* o fim da peca unica com a lista demorando */
    REDE.depois = false; await novo(1); REDE.get = 2500; await bipa(p, cod(T, 14)); await esp(500);
    ok('a tela sai do INÍCIO assim que o bipe grava, sem esperar a lista', !/INÍCIO/.test(await txt(p, '.esq')));
    await p.waitForTimeout(300); await bipa(p, cod(T, 14)); await esp(500); eq('o FIM entra com a lista ainda carregando', abertoC(), null); REDE.get = 0;
    /* duas perdidas seguidas */
    await novo(5); await bipa(p, cod(T, 15)); await esp(400); REDE.post = 700;
    for(let i = 0; i < 2; i++){ await p.click('[data-acao=perda]'); await p.click('[data-acao=perdaOk]'); } await esp(2000);
    eq('duas peças perdidas seguidas contam as duas', abertoC().perdidas, 2);
    /* cancelado, e a resposta se perdeu: a tela nao fica pronta para outro corte */
    await novo(2); REDE.post = 0; await bipa(p, cod(T, 16)); await esp(400); await p.click('[data-acao=cancelar]'); await esp(200);
    REDE.cai = 1; REDE.depois = true; await p.click('[data-acao=cancelar]'); await esp(500); await bipa(p, cod(T, 16)); await esp(500); REDE.depois = false;
    eq('cancelado sem resposta: o próximo bipe não abre outro corte', [abertoC(), /INÍCIO/.test(await txt(p, '.esq'))], [null, false]);
    /* 2a rodada da revisao */
    await novo(1); REDE.post = 0; REDE.cai = 1; REDE.caiGet = 1; REDE.depois = true; await bipa(p, cod(T, 17)); await esp(800); await bipa(p, cod(T, 17)); await esp(600); REDE.depois = false; e = await txt(p, '.esq');
    ok('corte de 1 peça: rebipar a etiqueta em dúvida não fecha o corte', !!abertoC() && /já (tinha entrado|foi gravad)/.test(e), e);
    await novo(3); REDE.cai = 1; REDE.caiGet = 1; REDE.depois = true; await bipa(p, cod(T, 18)); await esp(400); await p.click('[data-acao=voltar]'); await p.click('[data-item="' + Z + '"]'); await esp(200); REDE.depois = false;
    ok('com a etiqueta em dúvida, não se troca de item', /INÍCIO/.test(await txt(p, '.esq')) && /BEGE/.test(await txt(p, '.banner')), await txt(p, '.esq')); await esp(3500);
    await novo(5); await bipa(p, cod(T, 17)); await esp(400); REDE.get = 1200; await bipa(p, cod(T, 1)); await esp(500); await bipa(p, cod(T, 18)); await esp(1500); REDE.get = 0; e = await txt(p, '.esq');
    ok('o bipe durante a releitura não apaga a recusa', /já foi usada/.test(e) && /não entrou: tecido 18/.test(e), e);
    await novo(1); await bipa(p, cod(T, 19)); await esp(800); REDE.caiGet = 2; await bipa(p, cod(T, 19)); await esp(300); await escolher(p, item, 2); await bipa(p, cod(T, 20)); await esp(300);
    await p.click('[data-acao=cancelar]'); await esp(100); REDE.cai = 1; REDE.depois = true; await p.click('[data-acao=cancelar]'); await esp(500); REDE.depois = false; e = await txt(p, '.esq');
    ok('cancelado depois de leituras perdidas não é dado por fechado', !abertoC() && !/o corte fechou/.test(e), e);
    /* 3a rodada: rebipada ainda sem rede, e a confirmacao do cancelar */
    await novo(1); REDE.cai = 1; REDE.caiGet = 2; REDE.depois = true; await bipa(p, cod(T, 17)); await esp(800); await bipa(p, cod(T, 17)); await esp(400); REDE.depois = false; e = await txt(p, '.esq');
    ok('a etiqueta em dúvida não é dada por não entrada', /não sei/.test(e) && !/não entrou:/.test(e), e);
    await esp(3400); e = await txt(p, '.esq'); ok('...e, confirmada, a tela não manda bipar de novo', !!abertoC() && /foi gravado/.test(e) && !/não entrou:/.test(e), e);
    await novo(4); await bipa(p, cod(T, 17)); await esp(400); REDE.cai = 1; REDE.caiGet = 1; REDE.depois = true; await bipa(p, cod(T, 18)); await esp(400); REDE.depois = false;
    await p.click('[data-acao=cancelar]'); await esp(3600); await p.click('[data-acao=cancelar]'); await esp(400);
    ok('o aviso sumiu: o cancelar pede confirmação de novo', !!abertoC() && /2 etiquetas bipadas voltam/.test(await txt(p, '.esq')), await txt(p, '.esq'));
    /* a lista das que nao entraram nao passa para outro item */
    await novo(3); REDE.post = 300; await bipa(p, cod(T, 1)); await bipa(p, cod(T, 16)); await esp(1200);
    ok('a que esperava atrás da recusa aparece', /não entrou: tecido 16/.test(await txt(p, '.esq')));
    await p.click('[data-acao=voltar]'); await p.click('[data-item="' + Z + '"]');
    ok('...e some ao escolher outro item', !/não entr/.test(await txt(p, '.esq'))); limpar(); await p.close();
  }

  console.log('\n── 107 Montagem ──');
  let p = await abrir('/montagem-persiana.html');
  REDE.post = 500; REDE.get = 300; await escolher(p, B, 2);
  for(const c of [ps[0], cod('TC', 21), cod('TB', 21), ps[1], cod('TC', 22)]) await bipa(p, c);
  await esp(5200); await pronto(p);
  let m = abertoM() || { pecas:[] };
  eq('SKU, tecido e tubo bipados em seguida entram todos, inclusive logo depois do OK', m.pecas.map(x => [x.codigo, x.tc_codigo, x.tb_codigo]), [[ps[0], cod('TC', 21), cod('TB', 21)], [ps[1], cod('TC', 22), null]]);
  /* tubo errado no lugar: a recusa descarta o resto e diz */
  await bipa(p, cod('TC', 23)); await bipa(p, cod('TB', 22)); await esp(2000); await pronto(p); let e = await txt(p, '.esq');
  ok('a recusa no meio diz o tubo que não entrou', /Agora é ③ o tubo/.test(e) && /não entr[^\n]*tubo 22/i.test(e), e);
  await bipa(p, cod('TB', 22)); await esp(1500); await pronto(p);
  await bipa(p, ps[0]); await bipa(p, ps[1]); await esp(2600); await pronto(p); e = await txt(p, '.esq');
  eq('as duas fecham, bipadas em seguida', [abertoM(), /2 persianas montadas/.test(e)], [null, true]);
  /* o tecido e o ultimo ④ gravados, com a resposta perdida */
  REDE.post = REDE.get = 0; await escolher(p, B, 1); await esp(400); await bipa(p, ps[3]); await esp(300); REDE.cai = 1; REDE.depois = true; await bipa(p, cod('TC', 24)); await esp(500);
  ok('o tecido gravado sem resposta não é pedido de novo', /foi gravado/.test(await txt(p, '.esq')) && !/não entr/.test(await txt(p, '.esq')), await txt(p, '.esq'));
  await bipa(p, cod('TB', 24)); await esp(400); REDE.cai = 1; await bipa(p, ps[3]); await esp(500); REDE.depois = false;
  eq('a última persiana fechada sem resposta: a tela diz que a montagem fechou', [abertoM(), /a montagem fechou/.test(await txt(p, '.esq'))], [null, true]);
  /* a lista demorada ao abrir a tela nao faz o bipe se perder */
  MONT.iniciar(db, { sku:B, quantidade:1 }, P.ANA); REDE.get = 1500; REDE.post = 0;
  await p.goto(url + '/montagem-persiana.html', { waitUntil:'domcontentloaded' }); await p.waitForSelector('#scan'); await bipa(p, ps[2]); await esp(3800);
  eq('o bipe com a lista ainda carregando entra', (abertoM() || { pecas:[] }).pecas.map(x => x.codigo), [ps[2]]);
  REDE.get = 0; await esp(300);
  /* a leitura atrasada nao desfaz o que o bipe gravou */
  eq('a tela não rola de lado', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  ok('o campo do bipe está em foco', await p.evaluate(() => document.activeElement.id === 'scan'));
  eq('nenhum erro de página', erros, []);
  await br.close(); srv.close();
  console.log('\n' + (n - falhas) + ' ok, ' + falhas + ' falha(s)'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
