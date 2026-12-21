#!/usr/bin/env node
/* teste_rastro.js — LOGIN-PESSOAL fase 4 (R-LOG-05): o rastro na 904.
 *
 *   node teste_rastro.js
 *
 * O que este arquivo trava:
 *   A. o NUMERO DO APARELHO (auth.js): o login da a cada navegador um numero
 *      proprio, guardado num cookie assinado que nao depende de quem esta logado
 *      e nao sai no "Sair"; cada sessao grava esse numero; o cookie adulterado
 *      ganha numero novo (nao se escolhe o aparelho de outra pessoa);
 *   B. a CONTA (rastro_dominio.js, so le): a caixa impressa por A e conferida por
 *      B ate N minutos depois, com a sessao de B no MESMO aparelho em que A estava
 *      logado ao imprimir, e conferencia suspeita; aparelho diferente, fora dos
 *      minutos, a mesma pessoa, a caixa de teste e a sessao sem numero (antes do
 *      deploy) nao sao; os logins derrubados por outro aparelho do periodo;
 *   C. os minutos (config.rastro_conferencia_min): padrao 10, o valor gravado
 *      impossivel vale o padrao, e so o Admin Geral muda (a mesma rota e o
 *      mesmo card da 906 dos minutos sem uso);
 *   D. a rota e so de "Ver producao com nome" (permDaRota), nao tem nenhum valor
 *      em reais, e a 904 desenha o bloco.
 *
 * Sobe um Express de verdade numa porta livre, com banco temporario.
 */
const Database = require('better-sqlite3');
const express = require('express');
const crypto = require('crypto');
const fs = require('fs'), os = require('os'), path = require('path');

let n = 0, falhas = 0;
function ok(desc, cond, detalhe){
  n++;
  if(cond) console.log('  ok  ' + n + ' — ' + desc);
  else { falhas++; console.log('  FALHOU ' + n + ' — ' + desc + (detalhe ? '\n         ' + detalhe : '')); }
}
function eq(desc, achado, esperado){
  ok(desc, JSON.stringify(achado) === JSON.stringify(esperado), 'esperado ' + JSON.stringify(esperado) + ', veio ' + JSON.stringify(achado));
}

const SEGREDO = path.join(__dirname, '.session_secret');
const segredoExistia = fs.existsSync(SEGREDO);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-rastro-'));
const db = new Database(path.join(tmp, 't.db'));

const app = express();
app.use(express.json());
require('./auth')(app, db);
/* O Admin Geral de mentira: so o Administrador. */
app.locals.acesso = { ehAdminGeral: id => id === ADMIN, auditar(){} };

function pessoa(nome, pin){
  const salt = crypto.randomBytes(16).toString('hex');
  return db.prepare('INSERT INTO usuarios(nome,salt,pin_hash,areas,ativo,pin_curto) VALUES(?,?,?,?,1,0)')
    .run(nome, salt, crypto.scryptSync(String(pin), salt, 32).toString('hex'), 'painel').lastInsertRowid;
}
const ADMIN = db.prepare("SELECT id FROM usuarios WHERE nome='Administrador'").get().id;
db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(ADMIN);
const ANA = pessoa('Ana', '432100'), BIA = pessoa('Bia', '555500');

async function main(){
  const srv = app.listen(0);
  await new Promise(r => srv.once('listening', r));
  srv.keepAliveTimeout = 120000;   // a parte B2 monta um ano de dados (segundos sincronos): a conexao guardada nao pode cair no meio
  const base = 'http://127.0.0.1:' + srv.address().port;
  const cookiesDe = r => (typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']);
  const login = async (id, pin, cookie) => {
    const r = await fetch(base + '/api/auth/login', { method:'POST',
      headers: Object.assign({ 'content-type':'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify({ id, pin }) });
    const set = cookiesDe(r);
    const pega = nome => { const c = set.find(s => s.startsWith(nome + '=')); return c ? c.split(';')[0] : null; };
    return { status:r.status, sess:pega('sess'), apar:pega('apar'), set };
  };
  const ultimaSessao = uid => db.prepare('SELECT * FROM sessao WHERE usuario_id=? ORDER BY id DESC LIMIT 1').get(uid);

  try{
    console.log('\n── A. o número do aparelho ──');
    const a1 = await login(ANA, '432100');
    eq('o login entra', a1.status, 200);
    ok('o login manda o cookie do aparelho', !!a1.apar, JSON.stringify(a1.set));
    const linhaApar = a1.set.find(s => s.startsWith('apar=')) || '';
    ok('   HttpOnly, de 1 ano, no caminho inteiro', /HttpOnly/.test(linhaApar) && /Max-Age=31536000/.test(linhaApar) && /Path=\//.test(linhaApar));
    const s1 = ultimaSessao(ANA);
    ok('a sessão grava o número do aparelho', !!(s1 && s1.aparelho_id));
    /* o mesmo navegador: outra pessoa entra mandando o cookie do aparelho */
    const b1 = await login(BIA, '555500', a1.apar + '; ' + a1.sess);
    const sb1 = ultimaSessao(BIA);
    eq('outra pessoa no MESMO navegador fica com o MESMO número', sb1.aparelho_id, s1.aparelho_id);
    ok('   e o login não troca o cookie do aparelho que já veio certo', !b1.apar || b1.apar === a1.apar);
    /* outro navegador: sem cookie, número novo */
    await login(BIA, '555500');
    const sb2 = ultimaSessao(BIA);
    ok('sem o cookie (outro navegador), número novo', sb2.aparelho_id && sb2.aparelho_id !== s1.aparelho_id);
    /* cookie adulterado: número escolhido à mão não vale */
    const falso = 'apar=' + encodeURIComponent(s1.aparelho_id + '.' + '0'.repeat(32));
    const c3 = await login(BIA, '555500', falso);
    const sb3 = ultimaSessao(BIA);
    ok('cookie do aparelho com a assinatura errada ganha número novo', sb3.aparelho_id && sb3.aparelho_id !== s1.aparelho_id && !!c3.apar);
    /* o Sair não apaga o aparelho */
    const sai = await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie: a1.sess } });
    const saiu = cookiesDe(sai).join(' | ');
    ok('o "Sair" não apaga o cookie do aparelho', !/apar=/.test(saiu));
    const authTxt = fs.readFileSync(path.join(__dirname, 'auth.js'), 'utf8');
    ok('a coluna aparelho_id está no CREATE da sessao e no ALTER guardado (§17)',
       /CREATE TABLE IF NOT EXISTS sessao \([\s\S]*?aparelho_id TEXT\)/.test(authTxt) && /ADD COLUMN aparelho_id/.test(authTxt));
    ok('a marca de desde quando o aparelho é gravado foi escrita uma vez', !!db.prepare("SELECT valor FROM config WHERE chave='sessao_aparelho_desde'").get());

    console.log('\n── B. a conta (rastro_dominio) ──');
    const R = require('./rastro_dominio');
    const mem = new Database(':memory:');
    mem.exec(`CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT);
      CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nome TEXT);
      CREATE TABLE sessao (id INTEGER PRIMARY KEY, usuario_id INTEGER, usuario_nome TEXT, entrou_em TEXT, saiu_em TEXT, como_saiu TEXT, ip TEXT, aparelho TEXT, derrubada INTEGER, ultima_acao TEXT, aparelho_id TEXT);
      CREATE TABLE lote (id INTEGER PRIMARY KEY, codigo TEXT, nf TEXT, venda TEXT, packId TEXT, buyer TEXT, estagio TEXT, embalado_em TEXT, impresso_por TEXT, impresso_por_id INTEGER, conferido_por TEXT, conferido_por_id INTEGER, conferido_em TEXT, teste INTEGER DEFAULT 0, valor REAL);
      INSERT INTO usuarios VALUES (1,'Ana'),(2,'Bia'),(3,'Caio');
      INSERT INTO config VALUES ('sessao_aparelho_desde','2026-12-21 06:00:00');`);
    const ses = (uid, nome, ent, sai, como, ap) => mem.prepare('INSERT INTO sessao (usuario_id,usuario_nome,entrou_em,saiu_em,como_saiu,aparelho_id) VALUES (?,?,?,?,?,?)').run(uid, nome, ent, sai, como, ap);
    /* Ana no tablet X das 07:00 às 10:02 (sai: Bia entra no mesmo tablet) */
    ses(1, 'Ana', '2026-12-21 07:00:00', '2026-12-21 10:02:00', 'novo_login', 'X');
    ses(2, 'Bia', '2026-12-21 10:02:00', null, null, 'X');
    /* Caio no tablet Y, a 202 de verdade */
    ses(3, 'Caio', '2026-12-21 07:00:00', null, null, 'Y');
    /* sessões de antes do deploy, sem número */
    ses(1, 'Ana', '2026-12-20 07:00:00', '2026-12-20 18:00:00', 'logout', null);
    ses(2, 'Bia', '2026-12-20 07:00:00', '2026-12-20 18:00:00', 'logout', null);
    /* um login derrubado por outro aparelho, e um novo_login (que não conta) */
    ses(3, 'Caio', '2026-12-21 05:30:00', '2026-12-21 07:00:00', 'outro_aparelho', 'Z');
    const caixa = (id, impId, impNome, emb, confId, confNome, conf, teste) =>
      mem.prepare("INSERT INTO lote (id,codigo,nf,venda,buyer,estagio,embalado_em,impresso_por,impresso_por_id,conferido_por,conferido_por_id,conferido_em,teste,valor) VALUES (?,?,?,?,?,'carregado',?,?,?,?,?,?,?,99.9)")
        .run(id, 'BK160140BEGE', 'N' + id, 'V' + id, 'Cliente ' + id, emb, impNome, impId, confNome, confId, conf, teste ? 1 : 0);
    caixa(1, 1, 'Ana', '2026-12-21 10:00:00', 2, 'Bia', '2026-12-21 10:04:00');            // suspeita: mesmo tablet, 4 min
    caixa(2, 1, 'Ana', '2026-12-21 10:00:00', 3, 'Caio', '2026-12-21 10:03:00');           // outro aparelho: não
    caixa(3, 1, 'Ana', '2026-12-21 09:00:00', 2, 'Bia', '2026-12-21 10:30:00');            // 90 min depois: não
    caixa(4, 1, 'Ana', '2026-12-21 10:00:00', 1, 'Ana', '2026-12-21 10:01:00');            // a mesma pessoa: não
    caixa(5, 1, 'Ana', '2026-12-20 10:00:00', 2, 'Bia', '2026-12-20 10:04:00');            // antes do deploy (sem número): não
    caixa(6, 1, 'Ana', '2026-12-21 10:00:00', 2, 'Bia', '2026-12-21 10:05:00', true);      // caixa de teste: não
    caixa(7, 1, 'Ana', '2026-12-21 10:01:00', 2, 'Bia', '2026-12-21 10:11:00');            // exatamente 10 min: conta
    const r = R.montar(mem, '2026-12-21', '2026-12-21');
    eq('as suspeitas são a do mesmo tablet em 4 min e a de 10 min cravados', r.suspeitas.map(s => s.lote_id).sort(), [1, 7]);
    const s1r = r.suspeitas.find(s => s.lote_id === 1);
    eq('   diz quem imprimiu e quem conferiu, com a hora', [s1r.impresso_por, s1r.conferido_por, s1r.impresso_em, s1r.conferido_em], ['Ana', 'Bia', '2026-12-21 10:00:00', '2026-12-21 10:04:00']);
    eq('   e quantos minutos', s1r.minutos, 4);
    ok('   e nada em reais viaja', !JSON.stringify(r).match(/valor|preco|custo|99\.9/));
    eq('o período filtra pela conferência: o dia de antes não entra', R.montar(mem, '2026-12-20', '2026-12-20').suspeitas.length, 0);
    eq('os logins derrubados por outro aparelho no período (o novo_login não)', r.derrubadas.map(d => [d.nome, d.em]), [['Caio', '2026-12-21 07:00:00']]);
    eq('diz desde quando o aparelho é gravado', r.desde, '2026-12-21 06:00:00');
    eq('os minutos padrão são 10', r.minutos, 10);
    mem.prepare("INSERT OR REPLACE INTO config VALUES ('rastro_conferencia_min','3')").run();
    eq('com 3 minutos, nem a de 4 nem a de 10 entram', R.montar(mem, '2026-12-21', '2026-12-21').suspeitas.length, 0);
    mem.prepare("INSERT OR REPLACE INTO config VALUES ('rastro_conferencia_min','abc')").run();
    eq('o valor gravado impossível vale o padrão', R.minutos(mem), 10);
    /* com "mais de um aparelho": duas sessões da mesma pessoa ao mesmo tempo */
    ses(2, 'Bia', '2026-12-21 09:00:00', null, null, 'W');
    eq('a pessoa com duas sessões abertas: basta uma no mesmo aparelho', R.montar(mem, '2026-12-21', '2026-12-21').suspeitas.map(s => s.lote_id).sort(), [1, 7]);
    const domTxt = fs.readFileSync(path.join(__dirname, 'rastro_dominio.js'), 'utf8');
    ok('a conta só lê (nenhum INSERT, UPDATE ou DELETE)', !/\b(INSERT|UPDATE|DELETE)\b/i.test(domTxt));

    console.log('\n── B2. um ano de dados não para o servidor (③ REVISÃO, 21/12/2026) ──');
    /* better-sqlite3 é síncrono: enquanto a conta roda, nenhum bipe é atendido.
       Duas consultas em sessao por caixa davam 96 s num ano (o verificador mediu). */
    const big = new Database(':memory:');
    big.exec(`CREATE TABLE config (chave TEXT PRIMARY KEY, valor TEXT);
      CREATE TABLE sessao (id INTEGER PRIMARY KEY, usuario_id INTEGER, usuario_nome TEXT, entrou_em TEXT, saiu_em TEXT, como_saiu TEXT, ip TEXT, aparelho TEXT, derrubada INTEGER, ultima_acao TEXT, aparelho_id TEXT);
      CREATE INDEX idx_sessao_aberta ON sessao(saiu_em);
      CREATE TABLE lote (id INTEGER PRIMARY KEY, codigo TEXT, nf TEXT, venda TEXT, packId TEXT, buyer TEXT, estagio TEXT, embalado_em TEXT, impresso_por TEXT, impresso_por_id INTEGER, conferido_por TEXT, conferido_por_id INTEGER, conferido_em TEXT, teste INTEGER DEFAULT 0);`);
    let semente = 7; const rnd = n => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente % n; };
    const fmt = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
    const T0 = Date.parse('2026-01-01T06:00:00Z'), DIA = 86400000;
    const insS = big.prepare('INSERT INTO sessao (usuario_id,usuario_nome,entrou_em,saiu_em,como_saiu,aparelho_id) VALUES (?,?,?,?,?,?)');
    const insL = big.prepare("INSERT INTO lote (codigo,embalado_em,impresso_por,impresso_por_id,conferido_por,conferido_por_id,conferido_em,teste) VALUES ('SKU',?,?,?,?,?,?,0)");
    big.transaction(() => {
      for(let d = 0; d < 360; d++){
        for(let k = 0; k < 100; k++){
          const u = 1 + rnd(20), ini = T0 + d * DIA + rnd(12 * 3600000), dur = 15 * 60000 + rnd(105 * 60000);
          insS.run(u, 'P' + u, fmt(ini), fmt(ini + dur), 'inativo', 'A' + rnd(10));
        }
        for(let k = 0; k < 60; k++){
          const a = 1 + rnd(20), b = 1 + ((a + rnd(19)) % 20), emb = T0 + d * DIA + rnd(12 * 3600000);
          insL.run(fmt(emb), 'P' + a, a, 'P' + b, b, fmt(emb + rnd(9 * 60000)));
        }
      }
      /* quem não cai no corte: uma sessão de 200 dias, e uma aberta (sem saída) */
      insS.run(21, 'P21', fmt(T0), fmt(T0 + 200 * DIA), 'logout', 'A3');
      insS.run(22, 'P22', fmt(T0 + 10 * DIA), null, null, 'A3');
      for(let d = 30; d < 330; d += 7){
        const emb = T0 + d * DIA + 3 * 3600000;
        insL.run(fmt(emb), 'P21', 21, 'P22', 22, fmt(emb + 120000));
      }
    })();
    /* a régua de antes, caixa a caixa, como referência do que é suspeita */
    const ref = (de, ate) => {
      const ap = (u, t) => big.prepare('SELECT DISTINCT aparelho_id a FROM sessao WHERE usuario_id=? AND aparelho_id IS NOT NULL AND entrou_em<=? AND (saiu_em IS NULL OR saiu_em>=?)').all(u, t, t).map(r => r.a);
      return big.prepare(`SELECT id, impresso_por_id a, embalado_em e, conferido_por_id b, conferido_em c FROM lote
          WHERE date(conferido_em) BETWEEN ? AND ? AND (CAST(strftime('%s',conferido_em) AS INTEGER)-CAST(strftime('%s',embalado_em) AS INTEGER)) BETWEEN 0 AND 600`)
        .all(de, ate).filter(x => { const A = ap(x.a, x.e); return A.length && ap(x.b, x.c).some(v => A.includes(v)); }).map(x => x.id).sort((p, q) => p - q);
    };
    const mes = R.montar(big, '2026-03-01', '2026-03-30').suspeitas.map(x => x.lote_id).sort((p, q) => p - q);
    const esperado = ref('2026-03-01', '2026-03-30');
    ok('30 dias: o mesmo resultado da régua caixa a caixa (' + esperado.length + ' suspeitas)', esperado.length > 0 && JSON.stringify(mes) === JSON.stringify(esperado));
    const longas = R.montar(big, '2026-02-01', '2026-07-30').suspeitas.filter(x => x.impresso_por_id === 21).length;
    ok('a sessão longa (sem corte) e a aberta entram na conta (' + longas + ')', longas > 0 && longas === big.prepare("SELECT COUNT(*) n FROM lote WHERE impresso_por_id=21 AND date(conferido_em) BETWEEN '2026-02-01' AND '2026-07-30' AND conferido_em <= ?").get(fmt(T0 + 200 * DIA)).n);
    const t1 = Date.now(); const ano = R.montar(big, '2026-01-01', '2026-12-31'); const ms = Date.now() - t1;
    ok('um ano inteiro (36 mil sessões, 21 mil caixas) sai em menos de 2 s (' + ms + ' ms, ' + ano.suspeitas.length + ' suspeitas)', ms < 2000);

    console.log('\n── C. os minutos na 906 (só o Admin Geral muda) ──');
    const adm = await login(ADMIN, '1234');
    const ana = await login(ANA, '432100');
    const post = (cookie, body) => fetch(base + '/api/config/sessao', { method:'POST', headers:{ 'content-type':'application/json', cookie }, body: JSON.stringify(body) });
    const lido = await (await fetch(base + '/api/config/sessao', { headers:{ cookie: adm.sess } })).json();
    eq('a leitura traz os minutos do rastro (padrão 10)', [lido.rastro_min, lido.rastro_min_min, lido.rastro_min_max], [10, 1, 120]);
    eq('quem não é Admin Geral não muda', (await post(ana.sess, { rastro_min:5 })).status, 403);
    eq('o número impossível é recusado', (await post(adm.sess, { rastro_min:0 })).status, 400);
    eq('   e nada gravou', db.prepare("SELECT valor FROM config WHERE chave='rastro_conferencia_min'").get(), undefined);
    eq('o Admin Geral muda', (await post(adm.sess, { rastro_min:15 })).status, 200);
    eq('   e grava', db.prepare("SELECT valor FROM config WHERE chave='rastro_conferencia_min'").get().valor, '15');
    eq('   e o campo que não veio fica como estava', db.prepare("SELECT valor FROM config WHERE chave='sessao_inatividade_min'").get(), undefined);

    console.log('\n── D. a rota e a tela ──');
    const acTxt = fs.readFileSync(path.join(__dirname, 'acesso.js'), 'utf8');
    ok('a rota é só de "Ver produção com nome", antes do pre(/api/rel)', /if\(eq\('\/api\/rel\/rastro'\)\) return 'produtividade\.nominal';/.test(acTxt)
       && acTxt.indexOf("'/api/rel/rastro'") < acTxt.indexOf("if(pre('/api/rel'))"));
    const relTxt = fs.readFileSync(path.join(__dirname, 'rel_route.js'), 'utf8');
    ok('o rel_route registra a rota pelo rastro_dominio', /app\.get\('\/api\/rel\/rastro'/.test(relTxt) && /require\('\.\/rastro_dominio'\)/.test(relTxt));
    const telaTxt = fs.readFileSync(path.join(__dirname, 'public', 'relatorios.html'), 'utf8');
    ok('a 904 desenha o rastro na aba Por pessoa, só com o nome', /\/api\/rel\/rastro/.test(telaTxt) && /d\.com_nome/.test(telaTxt) && /rastro\(/.test(telaTxt));
    ok('   e diz que é sinal, não prova', /não prova quem fez/.test(telaTxt));
    const parTxt = fs.readFileSync(path.join(__dirname, 'public', 'parametros.html'), 'utf8');
    ok('a 906 tem o campo dos minutos do rastro no card da sessão', /id="ssRastro"/.test(parTxt) && /rastro_min/.test(parTxt));
  } finally {
    srv.close();
  }
}

main().catch(e => { falhas++; console.log('  FALHOU — o teste estourou: ' + (e && e.stack || e)); })
  .finally(() => {
    db.close(); fs.rmSync(tmp, { recursive:true, force:true });
    if(!segredoExistia) try{ fs.unlinkSync(SEGREDO); }catch(e){}
    console.log('\n' + (n - falhas) + ' ok, ' + falhas + ' falha(s)\n');
    process.exit(falhas ? 1 : 0);
  });
