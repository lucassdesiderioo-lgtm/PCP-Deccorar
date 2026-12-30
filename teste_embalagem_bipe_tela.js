#!/usr/bin/env node
/* teste_embalagem_bipe_tela.js — o campo do bipe da 102 Embalagem, num
 * navegador de verdade, com toque de iPad (CONSERTO de 18/12/2026).
 *
 *   node teste_embalagem_bipe_tela.js
 *
 * O dono: "a tela de embalagem não funciona no tablet … esta funcionando
 * apenas no desktop". O campo que recebe o bipe estava escondido fora da tela
 * (left:-9999px, opacity 0), e o Safari do iPad pode tirar o foco de campo
 * fora da tela (a armadilha "campo invisível no iPad" do CLAUDE.md §12) — a
 * causa provável, não provada. Agora o campo é visível, como na 101 e na 201,
 * e aceita Enter ou Tab no fim do código.
 *
 * ⚠️ Com Enter e o campo escondido, o bipe FUNCIONA no Chromium: os casos verdes
 * travam "o campo está dentro da tela, visível e com o foco" e o Tab, e não
 * provam que o Safari recebe o bipe.
 *
 * ⚠️ Aqui roda Chromium, e não o Safari: o teste confere que o campo está
 * DENTRO da tela, visível e com o foco, que é o que o Safari exige. A prova
 * final é o bipe no tablet da bancada.
 *
 * NÃO sobe o servidor: as rotas são de mentira (page.route), só o bastante
 * para a tela abrir. Sem Playwright/Chromium diz "PULADO" e sai sem falhar.
 */
const fs = require('fs'), path = require('path');
const PUB = path.join(__dirname, 'public');

let n = 0, falhas = 0;
function ok(desc, cond, det){ n++; if(cond) console.log('  ok  ' + n + ' — ' + desc);
  else { falhas++; console.log('  FALHOU ' + n + ' — ' + desc + (det !== undefined ? '\n         ' + JSON.stringify(det) : '')); } }

/* ── 0. sem navegador: o arquivo não pode esconder o campo fora da tela ── */
console.log('\n── 0. o arquivo da 102 ──');
const html = fs.readFileSync(path.join(PUB, 'montagem.html'), 'utf8');
const css = (html.match(/#scan\{[^}]*\}/) || [''])[0];
ok('o campo do bipe não é jogado para fora da tela', !/left:\s*-\d/.test(css) && !/opacity:\s*0[;}]/.test(css), css);
ok('o campo do bipe tem o "bipe aqui", sem corretor e sem minúscula automática',
  /<input id="scan"[^>]*placeholder="bipe aqui"/.test(html) && /<input id="scan"[^>]*autocorrect="off"/.test(html)
  && /<input id="scan"[^>]*autocapitalize="characters"/.test(html) && /<input id="scan"[^>]*spellcheck="false"/.test(html));
ok('o fim do código aceita Enter ou Tab', /scan\.addEventListener\('keydown',e=>\{ if\(e\.key==='Enter'\|\|e\.key==='Tab'\)/.test(html));

let pw;
try { pw = require('playwright'); }
catch(e){ console.log('\nPULADO: sem Playwright neste computador — a tela NÃO foi conferida.'); fim(); }

const SKU = 'BK140160CINZA';
/* Um dia cheio: três grupos no vermelho e os outros blocos. */
const DIA = [[180,150,'BEGE',1,12],[130,130,'BEGE',2,4],[160,160,'BEGE',1,3],[140,140,'BEGE',2,2],[130,130,'CINZA',1,2],[160,140,'BRANCO',3,5],[150,150,'CINZA',1,1]]
  .map((x, i) => ({ codigo:'BK' + x[0] + x[1] + x[2], cor:x[2], medida:(x[0]/100).toFixed(2).replace('.', ',') + ' × ' + (x[1]/100).toFixed(2).replace('.', ','),
    para_embalar:x[3], aqui:x[3], paradas:x[4], paradas_hoje:x[4], sendo:[], ids:[100 + i], quadros:{ amarelo:x[3], listrado:0 } }));
const SKUS_DIA = DIA.map(d => ({ codigo:d.codigo, cor:d.cor, largura_cm:+d.codigo.slice(2,5), altura_cm:+d.codigo.slice(5,8), exige_medida:1 }));
const PRIO_CHEIA = { hoje:'2026-12-18', proxima:{ data:'2026-12-21', rotulo:'seg 21/12' },
  dia:{ linhas:DIA, m:29, todas:false, faltam_embalar:11, faltam_embalar_proxima:0, grupos:[
    { tipo:'coleta', inicio:'08:45', fim:'10:45', da_vez:true, faltam_embalar:7, linhas:DIA.slice(0,5) },
    { tipo:'coleta', inicio:'15:00', fim:'17:00', faltam_embalar:4, linhas:DIA.slice(5) }] },
  hoje:[{ codigo:SKU, medida:'1,40 × 1,60', cor:'CINZA', aqui:1, sendo:[], ids:[1], ordem_pede:2, falta:1 }],
  reposicao:[{ codigo:'BK100100BEGE', medida:'1,00 × 1,00', cor:'BEGE', aqui:4, sendo:['Rui'], ids:[2], falta:3 }, { codigo:'BKSEMMEDIDA', medida:'', cor:'', aqui:1, sendo:[], ids:[3], falta:null },
    { codigo:'BK120120BRANCO', medida:'1,20 × 1,20', cor:'BRANCO', aqui:3, devolucoes:1, sendo:[], ids:[4], falta:0 }],
  devolucao:[], outros:[], so_reservadas:[] };

async function abrir(browser, aparelho, prio, zoom){
  const ctx = await browser.newContext(typeof aparelho === 'string' ? Object.assign({}, pw.devices[aparelho]) : aparelho);
  const p = await ctx.newPage();
  if(zoom) await p.addInitScript(z => { try{ localStorage.setItem(z[0], z[1]); }catch(e){} }, zoom);
  const erros = [], posts = [];
  p.on('pageerror', e => erros.push(e.message));
  const J = {
    '/api/skus': SKUS_DIA.concat([{ codigo:SKU, cor:'CINZA', largura_cm:140, altura_cm:160, exige_medida:1 }]),
    '/api/config/kit': { kit:'KITCODIGO123' },
    '/api/montagem/hoje': [],
    '/api/montagem/prioridade': { hoje:'2026-12-18', proxima:{ data:'2026-12-21', rotulo:'seg 21/12' },
      dia:{ linhas:[], grupos:[], m:0, todas:false, faltam_embalar:0 },
      hoje:[{ codigo:SKU, cor:'CINZA', aqui:1, sendo:[], ids:[1], ordem_pede:0, falta:0 }],
      reposicao:[], devolucao:[], outros:[], so_reservadas:[] },
    '/api/fila': [{ codigo:SKU, qtd:1 }],
    '/api/listas/rejeicao': ['Tecido manchado','Tubo torto','Base solta','Medida errada','Comando quebrado'],
    '/api/auth/eu': { logado:true, nome:'Ana', destino:{} },
    '/api/telas/minhas': { telas:[], perms:['montagem.executar'] },
    '/api/teste/ativo': { ativo:false }, '/api/inventario/tarja': {}
  };
  if(prio) J['/api/montagem/prioridade'] = prio;
  await p.route('**/*', async r => {
    const u = new URL(r.request().url());
    if(u.pathname === '/montagem') return r.fulfill({ body:html, contentType:'text/html' });
    if(u.pathname.startsWith('/api/')){
      if(r.request().method() === 'POST'){
        posts.push({ rota:u.pathname, corpo:r.request().postDataJSON() });
        return r.fulfill({ json: u.pathname === '/api/montagem' ? { ok:true, tempo:{ segundos:60, mediana:75, pecas:12, base:'sku', aviso:'parabens' } } : { ok:true } });
      }
      return r.fulfill({ json: J[u.pathname] !== undefined ? J[u.pathname] : {} });
    }
    const f = path.join(PUB, u.pathname);
    if(f.startsWith(PUB) && fs.existsSync(f) && fs.statSync(f).isFile())
      return r.fulfill({ body:fs.readFileSync(f), contentType: f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' });
    return r.fulfill({ status:404, body:'' });
  });
  await p.goto('http://pcp.local/montagem');
  await p.waitForTimeout(800);
  return { p, ctx, erros, posts };
}

/* O leitor "digita" o código no campo que tem o foco e termina com Enter ou Tab. */
async function bipar(p, codigo, fimTecla){
  await p.keyboard.type(codigo, { delay:5 });
  await p.keyboard.press(fimTecla);
  await p.waitForTimeout(400);
}

async function caso(browser, aparelho, fimTecla){
  console.log('\n── ' + aparelho + ' · o leitor termina com ' + fimTecla + ' ──');
  const t = await abrir(browser, aparelho);
  const m = await t.p.evaluate(() => {
    const s = document.getElementById('scan'), r = s.getBoundingClientRect(), cs = getComputedStyle(s);
    return { x:r.left, y:r.top, w:r.width, h:r.height, vw:innerWidth, vh:innerHeight,
      op:cs.opacity, vis:cs.visibility, disp:cs.display, foco:document.activeElement && document.activeElement.id,
      rola:document.documentElement.scrollWidth > document.documentElement.clientWidth,
      cab:document.querySelector('header').getBoundingClientRect().height };
  });
  ok('o campo do bipe está dentro da tela', m.x >= 0 && m.y >= 0 && m.x + m.w <= m.vw && m.w > 100 && m.h > 20, m);
  ok('o campo do bipe é visível (opacidade 1, sem esconder)', m.op === '1' && m.vis === 'visible' && m.disp !== 'none', m);
  ok('o campo do bipe abre com o foco', m.foco === 'scan', m.foco);
  ok('a página não rola de lado', !m.rola);
  ok('o cabeçalho é baixo (até 72 px)', m.cab <= 72, m.cab);
  await bipar(t.p, SKU, fimTecla);
  const ban = await t.p.textContent('#banner');
  ok('o bipe do SKU começa a embalagem (o cronômetro aparece)', !!(await t.p.$('#tm')) && ban.includes(SKU), ban);
  ok('a peça foi reservada para quem embala', t.posts.some(x => x.rota === '/api/montagem/reservar' && x.corpo.codigo === SKU), t.posts);
  ok('o campo ficou vazio para o próximo bipe', (await t.p.inputValue('#scan')) === '');
  ok('o foco continua no campo do bipe', await t.p.evaluate(() => document.activeElement.id) === 'scan');
  await bipar(t.p, 'KITCODIGO123', fimTecla);
  ok('o bipe do kit chega depois do primeiro', /Kit confirmado/.test(await t.p.textContent('#banner')));
  ok('sem erro de script', t.erros.length === 0, t.erros);
  await t.ctx.close();
}

const okBase = ok;
/* OS DOIS LADOS, COMO A 101 (AJUSTE de 28/12/2026): o bipe à esquerda, a lista
   à direita e no alto; os botões da esquerda sem rolar, nem no iPad deitado. */
const FOTO = process.env.FOTO_102;
async function lados(browser, nome, tela, opts){
  opts = opts || {};
  const ok = (d, c, x) => okBase('dois lados · ' + nome + ' · ' + d, c, x);
  const t = await abrir(browser, tela, PRIO_CHEIA, opts.zoom), p = t.p;
  const med = () => p.evaluate(() => { const q = x => { const e = document.querySelector(x); if(!e) return null; const r = e.getBoundingClientRect(); return { x:r.left, y:r.top, r:r.right, b:r.bottom, w:r.width }; };
    return { esq:q('.esq'), dir:q('.dir'), scan:q('#scan'), ban:q('#banner'), fila:q('#filaLista'), cards:[...document.querySelectorAll('.b1 .cd')].slice(0,2).map(e => { const r = e.getBoundingClientRect(); return { x:r.left, y:r.top }; }),
      troca:q('#foraTroca'), segue:q('#foraSegue'), canc:q('#cancEmb'), def:q('#defBt'), vh:innerHeight, rola:document.documentElement.scrollWidth > document.documentElement.clientWidth,
      corta:[...document.querySelectorAll('.cd,.banner,.fora,.acoes')].filter(e => e.scrollWidth > e.clientWidth + 1).length }; });
  const foto = async n => { if(FOTO) await p.screenshot({ path:path.join(FOTO, nome.replace(/\W+/g, '-') + '-' + n + '.png') }); };
  let m = await med(); await foto('1-lista');
  ok('a página não rola de lado e nada estoura o cartão', !m.rola && !m.corta, m);
  ok('o campo do bipe fica em cima do quadro', m.scan.b <= m.ban.y, m);
  if(opts.empilha) ok('tela estreita: a lista vem embaixo do bipe', m.dir.y >= m.esq.b - 1, m);
  else {
    ok('a lista fica ao lado, e não embaixo', m.dir.x >= m.esq.r - 1 && Math.abs(m.fila.y - m.scan.y) < 20, m);
    if(!opts.zoom) ok('dois cartões por linha, pelo menos', m.cards[0].y === m.cards[1].y && m.cards[0].x < m.cards[1].x, m.cards);
  }
  const c1 = await p.textContent('.b1 .cd .m');
  ok('o cartão traz a medida em letra grande', c1 === '1,80 × 1,50', c1);
  ok('SKU sem medida mostra o código no lugar, uma vez só', await p.evaluate(() => { const c = [...document.querySelectorAll('.cd')].find(e => /BKSEMMEDIDA/.test(e.textContent)); return !!c && c.textContent.split('BKSEMMEDIDA').length === 2; }));
  const bl = await p.evaluate(() => ({ t:[...document.querySelectorAll('#filaLista .bh')].map(e => e.textContent).join('|'), d:([...document.querySelectorAll('.b3 .cd')].find(e => /BK120120BRANCO/.test(e.textContent)) || {}).textContent || '' }));
  ok('não há bloco de devolução: ela entra na Reposição, num cartão só, dizendo quantas são', !/DEVOLU/i.test(bl.t) && /3aqui/.test(bl.d) && /1 de devolução/.test(bl.d), bl);
  await bipar(p, SKU, 'Enter');            // fora da prioridade: aviso com dois botões
  m = await med(); await foto('2-fora');
  const vis = () => p.evaluate(() => { const r = document.getElementById('scan').getBoundingClientRect(), b = document.getElementById('sessBar').getBoundingClientRect(); return { y:r.top, b:r.bottom, barra:b.bottom, vh:innerHeight }; });
  let v = await vis();
  ok('com o aviso aberto, o campo do bipe continua à vista, fora da barra', v.y >= v.barra - 1 && v.b <= v.vh, v);
  ok('o aviso "tem peça do dia" abre com os dois botões', !!m.troca && !!m.segue);
  if(!opts.empilha && !opts.zoom) ok('os botões do aviso, Cancelar e Peça com defeito cabem sem rolar', Math.max(m.troca.b, m.segue.b, m.canc.b, m.def.b) <= m.vh, m);
  ok('nada estoura com a embalagem aberta', !m.rola && !m.corta, m);
  if(!opts.empilha){
    await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(150);
    m = await med();
    ok('com a lista rolada, o bipe continua na tela', m.scan.y >= 0 && m.scan.b < m.vh, m.scan);
    ok('e o lado do bipe não passa do fim da tela', m.esq.b <= m.vh + 1, m);
    await foto('3-rolada'); await p.evaluate(() => scrollTo(0, 0));
  }
  await p.click('#defBt'); await p.waitForTimeout(300); await foto('4-defeito');
  const df = await p.evaluate(() => { const o = document.getElementById('defOk').getBoundingClientRect(); return { y:o.top, b:o.bottom, vh:innerHeight }; });
  ok('o painel da peça com defeito abre à vista, com o "Devolver à Revisão"', df.y >= 0 && df.b <= df.vh + 1, df);
  if(!opts.empilha){ v = await vis(); ok('com o painel de defeito aberto, o campo do bipe continua à vista', v.y >= v.barra - 1 && v.b <= v.vh, v); }
  await p.click('[data-mot="0"]'); await p.click('#defObs');
  ok('a observação da peça com defeito recebe o foco e fica com ele', await p.evaluate(() => document.activeElement.id) === 'defObs');
  await p.waitForTimeout(4300);
  ok('…mesmo depois do redesenho', await p.evaluate(() => document.activeElement.id) === 'defObs');
  await p.click('#defVolta');
  await p.click('#cancEmb'); await p.waitForTimeout(300); await foto('5-cancelada');
  ok('cancelar limpa o lado do bipe', !(await p.isVisible('#foraPainel')) && !(await p.isVisible('#cancLin')));
  if(opts.zoom && !opts.empilha){
    await p.evaluate(() => { document.getElementById('stats').style.height = '900px'; document.querySelector('.esq').scrollTop = 80; });
    await p.waitForTimeout(8500);
    ok('o redesenho de 4 s não puxa o lado do bipe para o alto', await p.evaluate(() => document.querySelector('.esq').scrollTop) >= 70);
  }
  ok('o foco volta ao bipe', await p.evaluate(() => document.activeElement.id) === 'scan');
  if(opts.empilha){ v = await vis(); ok('em pé, o resultado novo traz o bipe de volta à vista', v.y >= v.barra - 1, v); }
  /* R-TEM-01: as duas barras do tempo, com largura de verdade (③ REVISÃO) */
  for(const c of [SKU, 'KITCODIGO123', SKU]){ await bipar(p, c, 'Enter'); await p.waitForTimeout(500); }
  await foto('6-tempo');
  const tb = await p.evaluate(() => [...document.querySelectorAll('#banner .tbT')].map(e => Math.round(e.getBoundingClientRect().width)));
  ok('ao terminar, as duas barras de tempo aparecem com largura', tb.length === 2 && tb.every(w => w >= 100), tb);
  ok('sem erro de script', t.erros.length === 0, t.erros);
  await t.ctx.close();
}

/* A FAIXA APONTA O PRIMEIRO BLOCO QUE TEM PEÇA, e o "EMBALANDO AGORA" acende só
   no cartão de cima do SKU (CONSERTO de 30/12/2026). */
async function faixaESelo(browser){
  const AP = { viewport:{ width:1024, height:768 }, hasTouch:true };
  const x = (codigo, aqui, sendo) => ({ codigo, medida:'1,40 × 1,60', cor:'CINZA', aqui, sendo:sendo || [], ids:[aqui ? 7 : 8], falta:1, ordem_pede:1, devolucoes:0 });
  const dia = todas => ({ linhas:[], grupos:[], m:3, todas, faltam_embalar:0 });
  const P = (todas, hoje, reposicao, outros) => ({ hoje:'2026-12-18', proxima:PRIO_CHEIA.proxima, dia:dia(todas), hoje, reposicao, devolucao:[], outros, so_reservadas:[] });
  const sit = [
    ['com o bloco 2', [x(SKU,1)], [x('BKREPO',1)], [], /bloco 2/, /bloco 3|kit e acess/i],
    ['bloco 2 vazio, com Reposição', [], [x('BKREPO',1)], [x('KIT32',1)], /bloco 3, a Reposição/, /bloco 2/],
    ['Reposição toda com outra pessoa, com kit', [], [x('BKREPO',0,['Rui'])], [x('KIT32',1)], /kit e acessório/i, /bloco [23]/],
    ['sem nada livre', [], [x('BKREPO',0,['Rui'])], [], /não há outra peça/i, /bloco [23]/],
  ];
  await Promise.all(sit.flatMap(s => [false, true].map(async todas => {
    const t = await abrir(browser, AP, P(todas, s[1], s[2], s[3])), f = await t.p.textContent('#faixa');
    ok('faixa ' + (todas ? 'verde' : 'amarela') + ' · ' + s[0] + ': aponta o que tem peça', s[4].test(f) && !s[5].test(f), f);
    await t.ctx.close();
  })));
  const conta = async (nome, prio, cls) => {
    const t = await abrir(browser, AP, prio);
    await t.p.evaluate(c => { emb = { codigo:c, seg:0 }; desenhar(); }, SKU);
    const m = await t.p.evaluate(c => { const q = [...document.querySelectorAll('.cd')].filter(e => e.textContent.includes(c)), a = q.filter(e => e.classList.contains('agora'));
      return { cartoes:q.length, agora:a.length, selos:(document.getElementById('filaLista').textContent.match(/EMBALANDO AGORA/g) || []).length, bloco:a[0] ? a[0].closest('.bloco').className : '' }; }, SKU);
    ok('selo · ' + nome + ': dois cartões, e só o de cima acende', m.cartoes === 2 && m.agora === 1 && m.selos === 1 && m.bloco.includes(cls), m);
    await t.ctx.close();
  };
  /* ③ REVISÃO: a etiqueta numerada pode ser a peça da Reposição, com outra no
     Pedido de hoje — o selo segue a peça RESERVADA (o `modo` do /reservar). */
  await Promise.all([['estoque','b3'],['devolucao','b3'],['hoje','b2']].map(async v => {
    const t = await abrir(browser, AP, P(true, [x(SKU,1)], [x(SKU,1)], []));
    await t.p.route('**/api/montagem/reservar', r => r.fulfill({ json:{ ok:true, fila_id:5, modo:v[0] } }));
    await bipar(t.p, SKU, 'Enter');
    const a = await t.p.evaluate(() => [...document.querySelectorAll('.cd.agora')].map(e => e.closest('.bloco').className));
    ok('selo · reservada na fila "' + v[0] + '": acende no bloco dela, e só lá', a.length === 1 && a[0].includes(v[1]), a);
    await t.ctx.close();
  }));
  const D = Object.assign({}, DIA[0], { codigo:SKU }), dv = g => Object.assign({ linhas:[D], m:1, todas:false, faltam_embalar:1 }, g);
  await conta('Pedido de hoje e Reposição', P(true, [x(SKU,1)], [x(SKU,1)], []), 'b2');
  await conta('vermelho com coleta e Reposição', Object.assign(P(false, [], [x(SKU,1)], []), { dia:dv({ grupos:[{ tipo:'coleta', inicio:'08:45', fim:'10:45', faltam_embalar:1, linhas:[D] }] }) }), 'b1');
  await conta('vermelho sem grupos e Reposição', Object.assign(P(false, [], [x(SKU,1)], []), { dia:dv({ grupos:[] }) }), 'b1');
}

(async () => {
  let browser;
  try { browser = await pw.chromium.launch(); }
  catch(e){ console.log('\nPULADO: sem Chromium neste computador — a tela NÃO foi conferida.'); fim(); }
  try {
    await caso(browser, 'iPad (gen 7) landscape', 'Enter');
    await caso(browser, 'iPad (gen 7)', 'Enter');
    await caso(browser, 'iPad (gen 7) landscape', 'Tab');
    console.log('\n── a faixa e o selo ──');
    await faixaESelo(browser);
    console.log('\n── os dois lados, como a 101 (ao mesmo tempo) ──');
    await Promise.all([
      lados(browser, 'computador 1440', { viewport:{ width:1440, height:800 } }),
      lados(browser, 'iPad deitado 1080', { viewport:{ width:1080, height:810 }, hasTouch:true }),
      lados(browser, 'iPad deitado 1024', { viewport:{ width:1024, height:768 }, hasTouch:true }),
      lados(browser, 'iPad deitado A++', { viewport:{ width:1080, height:810 }, hasTouch:true }, { zoom:['op_font','2'] }),
      lados(browser, 'iPad deitado 1024 A++', { viewport:{ width:1024, height:768 }, hasTouch:true }, { zoom:['op_font','2'] }),
      lados(browser, 'iPad em pé 810', { viewport:{ width:810, height:1080 }, hasTouch:true }, { empilha:true }),
      lados(browser, 'iPad em pé 810 A++', { viewport:{ width:810, height:1080 }, hasTouch:true }, { empilha:true, zoom:['op_font','2'] }),
    ]);
  } finally { await browser.close(); }
  fim();
})().catch(e => { console.error(e); process.exit(1); });

function fim(){
  console.log('\n' + (n - falhas) + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
}
