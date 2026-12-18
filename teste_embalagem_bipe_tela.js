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
async function abrir(browser, aparelho){
  const ctx = await browser.newContext(Object.assign({}, pw.devices[aparelho]));
  const p = await ctx.newPage();
  const erros = [], posts = [];
  p.on('pageerror', e => erros.push(e.message));
  const J = {
    '/api/skus': [{ codigo:SKU, cor:'CINZA', largura_cm:140, altura_cm:160, exige_medida:1 }],
    '/api/config/kit': { kit:'KITCODIGO123' },
    '/api/montagem/hoje': [],
    '/api/montagem/prioridade': { hoje:'2026-12-18', proxima:{ data:'2026-12-21', rotulo:'seg 21/12' },
      dia:{ linhas:[], grupos:[], m:0, todas:false, faltam_embalar:0 },
      hoje:[{ codigo:SKU, cor:'CINZA', aqui:1, sendo:[], ids:[1], ordem_pede:0, falta:0 }],
      reposicao:[], devolucao:[], outros:[], so_reservadas:[] },
    '/api/fila': [{ codigo:SKU, qtd:1 }],
    '/api/listas/rejeicao': [],
    '/api/auth/eu': { logado:true, nome:'Ana', destino:{} },
    '/api/telas/minhas': { telas:[], perms:['montagem.executar'] },
    '/api/teste/ativo': { ativo:false }, '/api/inventario/tarja': {}
  };
  await p.route('**/*', async r => {
    const u = new URL(r.request().url());
    if(u.pathname === '/montagem') return r.fulfill({ body:html, contentType:'text/html' });
    if(u.pathname.startsWith('/api/')){
      if(r.request().method() === 'POST'){
        posts.push({ rota:u.pathname, corpo:r.request().postDataJSON() });
        return r.fulfill({ json:{ ok:true } });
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
      noCab:!!s.closest('header'), cab:document.querySelector('header').getBoundingClientRect().height,
      banTop:document.getElementById('banner').getBoundingClientRect().top,
      cabFim:document.querySelector('header').getBoundingClientRect().bottom };
  });
  ok('o campo do bipe está dentro da tela', m.x >= 0 && m.y >= 0 && m.x + m.w <= m.vw && m.w > 100 && m.h > 20, m);
  ok('o campo do bipe é visível (opacidade 1, sem esconder)', m.op === '1' && m.vis === 'visible' && m.disp !== 'none', m);
  ok('o campo do bipe abre com o foco', m.foco === 'scan', m.foco);
  ok('a página não rola de lado', !m.rola);
  /* No iPad deitado os botões do aviso "fora da prioridade" e a observação da
     "Peça com defeito" terminam rente ao fim da tela: o campo não pode empurrar
     o conteúdo para baixo (achado do testador de tela, 18/12/2026). */
  ok('o campo mora no cabeçalho, e não em cima do banner', m.noCab, m);
  ok('o cabeçalho não cresce por causa do campo (até 72 px)', m.cab <= 72, m.cab);
  ok('o banner começa logo abaixo do cabeçalho', m.banTop - m.cabFim <= 20, { banTop:m.banTop, cabFim:m.cabFim });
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

(async () => {
  let browser;
  try { browser = await pw.chromium.launch(); }
  catch(e){ console.log('\nPULADO: sem Chromium neste computador — a tela NÃO foi conferida.'); fim(); }
  try {
    await caso(browser, 'iPad (gen 7) landscape', 'Enter');
    await caso(browser, 'iPad (gen 7)', 'Enter');
    await caso(browser, 'iPad (gen 7) landscape', 'Tab');
  } finally { await browser.close(); }
  fim();
})().catch(e => { console.error(e); process.exit(1); });

function fim(){
  console.log('\n' + (n - falhas) + ' ok, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
}
