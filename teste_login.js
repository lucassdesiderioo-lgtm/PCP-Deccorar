#!/usr/bin/env node
/* teste_login.js — o login por PIN e a sessao (CLAUDE.md §10).
 *
 *   node teste_login.js
 *
 * O que este arquivo trava, no auth.js:
 *   - o PIN nao e guardado: o banco tem salt proprio e o scrypt do PIN;
 *   - PIN certo entra e devolve o cookie de sessao (HttpOnly); PIN errado,
 *     pessoa inexistente e pessoa BLOQUEADA no cadastro nao entram;
 *   - 5 PINs errados seguram a pessoa por 1 minuto — inclusive com o PIN certo,
 *     senao a trava so atrasaria quem chuta — e a trava e POR PESSOA;
 *   - passado o minuto, entra de novo; e o PIN certo zera a conta de erros;
 *   - o cookie e assinado: mudar o id dentro dele nao vira outra pessoa, e
 *     cortar a assinatura derruba a sessao;
 *   - quem e bloqueado no cadastro perde a sessao que ja tinha;
 *   - sem sessao, API responde 401 e tela manda para o login (302);
 *   - PIN de 4 digitos pede troca no USO, inclusive na sessao ja aberta, e a
 *     troca exige o PIN atual; o cadastro so aceita 6 digitos (ACESSOS-UNIFICADOS
 *     fase 5-A, 21/10/2026).
 *
 * Ate 20/10/2026 nenhum teste do projeto passava pelo POST /api/auth/login.
 *
 * Sobe um Express de verdade numa porta livre, com banco temporario. O relogio
 * e trocado (Date.now) para o minuto da trava passar sem esperar.
 *
 * ⚠️ O auth.js le (ou cria) o `.session_secret` na pasta do projeto. Se ele nao
 * existia antes do teste, o teste o apaga no fim — nao deixa arquivo novo.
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
  ok(desc, achado === esperado, 'esperado ' + JSON.stringify(esperado) + ', veio ' + JSON.stringify(achado));
}

const SEGREDO = path.join(__dirname, '.session_secret');
const segredoExistia = fs.existsSync(SEGREDO);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-login-'));
const db = new Database(path.join(tmp, 't.db'));

/* O relogio do teste. O auth.js mede a trava com Date.now(). */
const agoraReal = Date.now;
let desvio = 0;
Date.now = () => agoraReal() + desvio;

const app = express();
app.use(express.json());
require('./auth')(app, db);
app.get('/api/coisa', (req,res) => res.json({ ok:true, quem: req.usuario && req.usuario.nome }));
app.get('/painel', (req,res) => res.send('painel'));
/* Uma escrita qualquer (o bipe): conta quantas vezes o handler rodou, para
   provar que a escrita que chega depois de a sessao cair nao grava. */
let escritas = 0;
app.post('/api/acao', (req,res) => { if(!req.usuario) return res.status(401).json({ erro:'nao_logado' }); escritas++; res.json({ ok:true }); });

/* Pessoas do teste. O auth.js semeia o Administrador (PIN 1234) no banco vazio;
   as outras entram com o MESMO formato que o auth.js grava (salt + scrypt). */
/* ⚠️ As pessoas do teste nascem com a marca "mais de um aparelho"
   (varios_aparelhos, LOGIN-PESSOAL fase 3): os blocos 1 a 13 entram de novo
   com a mesma pessoa e seguem usando o cookie de antes, para provar OUTRAS
   regras (a trava, o PIN de 4, a troca, o corte). A regra de uma sessao por
   pessoa e provada no bloco 14, com gente SEM a marca. */
function pessoa(nome, pin, areas, ativo){
  const salt = crypto.randomBytes(16).toString('hex');
  return db.prepare('INSERT INTO usuarios(nome,salt,pin_hash,areas,ativo,varios_aparelhos) VALUES(?,?,?,?,?,1)')
    .run(nome, salt, crypto.scryptSync(String(pin), salt, 32).toString('hex'), areas, ativo===0?0:1).lastInsertRowid;
}
const ADMIN = db.prepare("SELECT id FROM usuarios WHERE nome='Administrador'").get().id;
db.prepare('UPDATE usuarios SET varios_aparelhos=1 WHERE id=?').run(ADMIN);
const ANA = pessoa('Ana', '4321', 'painel');
const JOAO = pessoa('Joao', '5555', 'painel');
const SAIU = pessoa('Desligado', '7777', 'painel', 0);

async function main(){
  const srv = app.listen(0);
  await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const login = async (id, pin) => {
    const r = await fetch(base + '/api/auth/login', { method:'POST',
      headers:{ 'content-type':'application/json' }, body: JSON.stringify({ id, pin }) });
    return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie') || '' };
  };
  const eu = async cookie => (await fetch(base + '/api/auth/eu', { headers: cookie ? { cookie } : {} })).json();
  const sess = setCookie => setCookie.split(';')[0];

  try{
    console.log('\n── 1. o PIN nao e guardado ──');
    const linhas = db.prepare('SELECT salt,pin_hash FROM usuarios').all();
    ok('nenhum PIN aparece em claro no banco', linhas.every(l => !/^(1234|4321|5555|7777)$/.test(l.pin_hash)));
    eq('cada pessoa tem o seu salt', new Set(linhas.map(l => l.salt)).size, linhas.length);
    const adm = db.prepare('SELECT salt,pin_hash FROM usuarios WHERE id=?').get(ADMIN);
    eq('o hash do PIN e o scrypt com o salt da pessoa',
       adm.pin_hash, crypto.scryptSync('1234', adm.salt, 32).toString('hex'));

    console.log('\n── 2. entrar ──');
    let r = await login(ANA, '4321');
    eq('PIN certo entra', r.status, 200);
    eq('e devolve o nome', r.body.nome, 'Ana');
    ok('com o cookie de sessao', /^sess=/.test(r.cookie), r.cookie);
    ok('HttpOnly — o JavaScript da tela nao le a sessao', /HttpOnly/i.test(r.cookie), r.cookie);
    const cAna = sess(r.cookie);
    const e = await eu(cAna);
    eq('a sessao diz quem e', e.logado && e.nome, 'Ana');
    eq('PIN errado nao entra', (await login(ANA, '0000')).status, 401);
    eq('pessoa que nao existe nao entra', (await login(9999, '1234')).status, 401);
    eq('pessoa bloqueada no cadastro nao entra, nem com o PIN certo', (await login(SAIU, '7777')).status, 401);
    eq('PIN como numero tambem entra (o teclado manda texto, mas nao importa)', (await login(JOAO, 5555)).status, 200);

    console.log('\n── 3. 5 PINs errados seguram a pessoa por 1 minuto ──');
    /* A Ana errou uma vez no bloco acima. Um acerto zera a conta. */
    await login(ANA, '4321');
    for(let i=1;i<=4;i++) eq('erro ' + i + ' responde PIN incorreto (401)', (await login(ANA, '0000')).status, 401);
    eq('com 4 erros, o PIN certo ainda entra', (await login(ANA, '4321')).status, 200);
    for(let i=1;i<=5;i++) await login(ANA, '0000');
    r = await login(ANA, '4321');
    eq('com 5 erros, nem o PIN certo entra (429)', r.status, 429);
    ok('e a tela diz para aguardar 1 minuto', /1 minuto/.test(r.body.erro), JSON.stringify(r.body));
    eq('a trava e por pessoa: o Joao continua entrando', (await login(JOAO, '5555')).status, 200);
    desvio += 30 * 1000;
    eq('30 segundos depois, ainda travada', (await login(ANA, '4321')).status, 429);
    desvio += 31 * 1000;
    eq('passado o minuto, o PIN certo entra de novo', (await login(ANA, '4321')).status, 200);
    eq('e o acerto zerou a conta: um erro novo e so 401', (await login(ANA, '0000')).status, 401);
    eq('e o certo seguinte entra', (await login(ANA, '4321')).status, 200);

    console.log('\n── 4. o cookie e assinado ──');
    const valor = decodeURIComponent(cAna.slice(5));
    const [corpo, sig] = [valor.slice(0, valor.lastIndexOf('.')), valor.slice(valor.lastIndexOf('.') + 1)];
    const falso = Buffer.from(JSON.stringify({ id: ADMIN })).toString('base64');
    eq('trocar o id do cookie para o do Administrador nao entra como ele',
       (await eu('sess=' + encodeURIComponent(falso + '.' + sig))).logado, false);
    eq('cookie sem assinatura nao vale', (await eu('sess=' + encodeURIComponent(corpo))).logado, false);
    eq('assinatura trocada nao vale',
       (await eu('sess=' + encodeURIComponent(corpo + '.' + '0'.repeat(sig.length)))).logado, false);
    eq('sem cookie, ninguem', (await eu(null)).logado, false);

    console.log('\n── 5. quem e bloqueado perde a sessao que ja tinha ──');
    const cJoao = sess((await login(JOAO, '5555')).cookie);
    eq('o Joao esta dentro', (await eu(cJoao)).logado, true);
    db.prepare('UPDATE usuarios SET ativo=0 WHERE id=?').run(JOAO);
    eq('bloqueado no cadastro, a mesma sessao deixa de valer', (await eu(cJoao)).logado, false);

    console.log('\n── 6. sem sessao: API 401, tela vai para o login ──');
    let s = await fetch(base + '/api/coisa');
    eq('API sem sessao responde 401', s.status, 401);
    s = await fetch(base + '/painel', { redirect:'manual' });
    eq('tela sem sessao responde 302', s.status, 302);
    ok('para o /login', /\/login/.test(s.headers.get('location') || ''), s.headers.get('location'));

    console.log('\n── 7. o PIN de 4 digitos pede troca, inclusive na sessao aberta (fase 5-A) ──');
    /* Todo mundo de hoje tem 4 digitos, e a sessao dura 1 ano: os tablets quase
       nunca passam pelo login. Por isso a troca e cobrada no USO, e nao so no
       login — senao a bancada ficaria um ano com o PIN curto. */
    r = await login(ANA, '4321');
    eq('o PIN de 4 digitos ainda entra', r.status, 200);
    eq('mas a resposta pede a troca', r.body.trocar_pin, true);
    eq('o /api/auth/eu tambem diz que falta trocar', (await eu(cAna)).trocarPin, true);
    s = await fetch(base + '/api/coisa', { headers:{ cookie: cAna } });
    eq('com a sessao ja aberta, a API recusa (403)', s.status, 403);
    eq('dizendo que e para trocar o PIN', (await s.json()).erro, 'trocar_pin');
    s = await fetch(base + '/painel', { headers:{ cookie: cAna }, redirect:'manual' });
    eq('a tela manda para a troca (302)', s.status, 302);
    eq('no /login?trocar=1, levando a tela de volta', s.headers.get('location'), '/login?trocar=1&r=%2Fpainel');
    s = await fetch(base + '/sobmedida/corte', { headers:{ cookie: cAna }, redirect:'manual' });
    ok('vale no sob medida tambem: a tela vai para a troca', /^\/login\?trocar=1/.test(s.headers.get('location') || ''), s.headers.get('location'));
    s = await fetch(base + '/sobmedida/api/eu', { headers:{ cookie: cAna } });
    eq('e a API do sob medida recusa', s.status, 403);

    const trocar = async (cookie, atual, novo) => {
      const q = await fetch(base + '/api/auth/trocar-pin', { method:'POST',
        headers: Object.assign({ 'content-type':'application/json' }, cookie ? { cookie } : {}),
        body: JSON.stringify({ atual, novo }) });
      return { status: q.status, body: await q.json() };
    };
    eq('trocar sem sessao: 401', (await trocar(null, '4321', '246810')).status, 401);
    r = await trocar(cAna, '0000', '246810');
    eq('trocar com o PIN atual errado: 401', r.status, 401);
    eq('e o PIN antigo continua valendo', (await login(ANA, '4321')).status, 200);
    eq('PIN novo de 5 digitos: recusado', (await trocar(cAna, '4321', '24681')).status, 400);
    eq('PIN novo de 7 digitos: recusado', (await trocar(cAna, '4321', '2468101')).status, 400);
    r = await trocar(cAna, '4321', '24681a');
    eq('PIN novo com letra: recusado', r.status, 400);
    ok('e a recusa diz que sao 6 numeros', /6/.test(r.body.erro || ''), JSON.stringify(r.body));
    r = await trocar(cAna, '4321', '246810');
    eq('PIN atual certo e novo de 6 digitos: trocado', r.status, 200);
    eq('o /api/auth/eu deixa de pedir a troca', (await eu(cAna)).trocarPin, false);
    s = await fetch(base + '/api/coisa', { headers:{ cookie: cAna } });
    eq('a MESMA sessao volta a usar a API', s.status, 200);
    eq('e sabe que e ela', (await s.json()).quem, 'Ana');
    eq('o PIN antigo deixou de entrar', (await login(ANA, '4321')).status, 401);
    r = await login(ANA, '246810');
    eq('o novo entra', r.status, 200);
    eq('e nao pede troca', r.body.trocar_pin, false);
    eq('quem ja tem 6 pode trocar de novo', (await trocar(cAna, '246810', '135791')).status, 200);

    /* O PIN atual errado conta na mesma trava do login: senao a troca
       viraria a porta para chutar o PIN de quem deixou o tablet logado. */
    const cBia = sess((await login(pessoa('Bia', '8080', 'painel'), '8080')).cookie);
    for(let i=1;i<=5;i++) await trocar(cBia, '0000', '112233');
    eq('5 PINs atuais errados na troca seguram a pessoa (429)', (await trocar(cBia, '8080', '112233')).status, 429);

    console.log('\n── 8. o cadastro so aceita PIN de 6 digitos ──');
    let cAdm = sess((await login(ADMIN, '1234')).cookie);
    eq('o Administrador da instalacao (1234) tambem cai na troca',
       (await fetch(base + '/api/usuarios', { headers:{ cookie: cAdm } })).status, 403);
    eq('e troca', (await trocar(cAdm, '1234', '975310')).status, 200);
    const usuarios = async body => {
      const q = await fetch(base + '/api/usuarios', { method:'POST',
        headers:{ 'content-type':'application/json', cookie: cAdm }, body: JSON.stringify(body) });
      return { status: q.status, body: await q.json() };
    };
    r = await usuarios({ nome:'Caio', pin:'1234' });
    eq('pessoa nova com PIN de 4: recusada', r.status, 400);
    ok('dizendo que sao 6 numeros', /6/.test(r.body.erro || ''), JSON.stringify(r.body));
    eq('pessoa nova com PIN de 7: recusada', (await usuarios({ nome:'Caio', pin:'1234567' })).status, 400);
    r = await usuarios({ nome:'Caio', pin:'123456' });
    eq('pessoa nova com PIN de 6: criada', r.status, 200);
    const CAIO = r.body.id;
    r = await login(CAIO, '123456');
    eq('ela entra', r.status, 200);
    eq('e nao cai na troca', r.body.trocar_pin, false);
    eq('trocar o PIN de alguem para 4 digitos: recusado', (await usuarios({ id:CAIO, nome:'Caio', pin:'9999' })).status, 400);
    eq('e o PIN dela nao mudou', (await login(CAIO, '123456')).status, 200);
    eq('editar so o nome, sem PIN: continua valendo', (await usuarios({ id:CAIO, nome:'Caio Silva' })).status, 200);
    eq('trocar o PIN do Joao para 6 digitos: aceito', (await usuarios({ id:JOAO, nome:'Joao', pin:'555666', ativo:1 })).status, 200);
    r = await login(JOAO, '555666');
    eq('o Joao entra com o novo', r.status, 200);
    eq('e nao cai na troca', r.body.trocar_pin, false);

    console.log('\n── 9. banco antigo ganha a coluna, e todo mundo nasce marcado ──');
    const dbVelho = new Database(path.join(tmp, 'velho.db'));
    dbVelho.exec("CREATE TABLE usuarios(id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, salt TEXT NOT NULL, pin_hash TEXT NOT NULL, areas TEXT NOT NULL DEFAULT '', ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT)");
    dbVelho.prepare("INSERT INTO usuarios(nome,salt,pin_hash) VALUES('Velho','s','h')").run();
    require('./auth')(express(), dbVelho);
    const col = dbVelho.prepare("SELECT name FROM pragma_table_info('usuarios') WHERE name='pin_curto'").get();
    ok('a coluna pin_curto existe depois do boot', !!col);
    eq('e quem ja estava la fica marcado para trocar',
       dbVelho.prepare("SELECT pin_curto FROM usuarios WHERE nome='Velho'").get().pin_curto, 1);
    dbVelho.close();

    console.log('\n── 11. a entrada e a saida do login ficam registradas (QUEM-FEZ-E-REVISAO fase 6) ──');
    /* `sessao`: uma linha por login (quem, quando entrou, quando e como saiu,
       IP e aparelho). `sessao_evento`: login, logout, troca de setor, troca de
       PIN, sessao que caiu por bloqueio e sessao que expirou. */
    const IVO = pessoa('Ivo', '135790', 'painel');
    const ses = id => db.prepare('SELECT * FROM sessao WHERE id=?').get(id);
    const evs = (uid, tipo) => db.prepare('SELECT * FROM sessao_evento WHERE usuario_id=?' + (tipo ? ' AND tipo=?' : '') + ' ORDER BY id')
      .all(...(tipo ? [uid, tipo] : [uid]));
    let ri = await fetch(base + '/api/auth/login', { method:'POST',
      headers:{ 'content-type':'application/json', 'user-agent':'iPad bancada 3', 'x-forwarded-for':'10.0.0.7' },
      body: JSON.stringify({ id:IVO, pin:'135790' }) });
    const ckIvo = sess(ri.headers.get('set-cookie') || '');
    const corpoIvo = JSON.parse(Buffer.from(decodeURIComponent(ckIvo.slice(5)).split('.')[0], 'base64').toString('utf8'));
    ok('o cookie leva o numero da sessao', corpoIvo.id === IVO && Number.isInteger(corpoIvo.s), JSON.stringify(corpoIvo));
    const sIvo = ses(corpoIvo.s) || {};
    ok('o login abre a linha da sessao, com quem e quando', sIvo.usuario_id === IVO && sIvo.usuario_nome === 'Ivo' && !!sIvo.entrou_em && sIvo.saiu_em == null, JSON.stringify(sIvo));
    ok('   com o IP e o aparelho', sIvo.ip === '10.0.0.7' && sIvo.aparelho === 'iPad bancada 3', sIvo.ip + ' / ' + sIvo.aparelho);
    const eLogin = evs(IVO, 'login');
    ok('e o evento "login", ligado a sessao', eLogin.length === 1 && eLogin[0].sessao_id === sIvo.id && eLogin[0].usuario_nome === 'Ivo' && !!eLogin[0].em, JSON.stringify(eLogin));
    eq('a sessao nova vale', (await eu(ckIvo)).nome, 'Ivo');
    ok('e o numero da sessao NAO vai para a tela', !('s' in (await eu(ckIvo))) && !('sessao' in (await eu(ckIvo))));

    const setor = async (cookie, para) => { const h = { 'content-type':'application/json' }; if(cookie) h.cookie = cookie;
      return (await fetch(base + '/api/auth/setor', { method:'POST', headers:h, body: JSON.stringify({ para }) })).status; };
    eq('a troca de setor e registrada (200)', await setor(ckIvo, 'sobmedida'), 200);
    let eSet = evs(IVO, 'troca_setor');
    ok('   evento "troca_setor" com o destino e a sessao', eSet.length === 1 && eSet[0].detalhe === 'sobmedida' && eSet[0].sessao_id === sIvo.id, JSON.stringify(eSet));
    eq('   e para a medida padrao tambem', await setor(ckIvo, 'padrao'), 200);
    const nSetor = db.prepare('SELECT COUNT(*) n FROM sessao_evento').get().n;
    eq('troca de setor sem sessao: 401', await setor(null, 'sobmedida'), 401);
    eq('destino que nao existe: 400', await setor(ckIvo, 'qualquer'), 400);
    eq('   e nenhum dos dois grava', db.prepare('SELECT COUNT(*) n FROM sessao_evento').get().n, nSetor);

    ri = await fetch(base + '/api/auth/trocar-pin', { method:'POST', headers:{ 'content-type':'application/json', cookie:ckIvo },
      body: JSON.stringify({ atual:'135790', novo:'975310' }) });
    eq('a troca de PIN passa', ri.status, 200);
    ok('   e fica registrada ("troca_pin")', evs(IVO, 'troca_pin').length === 1 && evs(IVO, 'troca_pin')[0].sessao_id === sIvo.id);

    ri = await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie:ckIvo } });
    const sIvo2 = ses(sIvo.id);
    ok('o logout fecha a sessao: quando e "logout"', sIvo2.saiu_em != null && sIvo2.como_saiu === 'logout', JSON.stringify(sIvo2));
    ok('   e grava o evento "logout"', evs(IVO, 'logout').length === 1 && evs(IVO, 'logout')[0].sessao_id === sIvo.id);
    /* O relogio do SQLite nao anda com o do teste: a hora de saida e
       marcada a mao, e um segundo logout nao pode mexer nela. */
    db.prepare("UPDATE sessao SET saiu_em='2026-01-01 08:00:00' WHERE id=?").run(sIvo.id);
    await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie:ckIvo } });
    eq('sair de novo com o mesmo cookie nao refecha a sessao', ses(sIvo.id).saiu_em, '2026-01-01 08:00:00');

    /* O COOKIE DE ANTES (sem o numero da sessao) CONTINUA VALENDO — a sessao
       dura 1 ano, e os tablets nao passam pela tela de PIN. */
    const SEG = fs.readFileSync(SEGREDO, 'utf8').trim();
    const assinar = v => crypto.createHmac('sha256', SEG).update(v).digest('hex').slice(0, 32);
    const corpoVelho = Buffer.from(JSON.stringify({ id:IVO })).toString('base64');
    const ckVelho = 'sess=' + encodeURIComponent(corpoVelho + '.' + assinar(corpoVelho));
    /* O Ivo trocou o PIN acima, e desde a LOGIN-PESSOAL a troca derruba o
       cookie de antes (secao 12). Aqui ele e a pessoa que nunca trocou. */
    db.prepare('UPDATE usuarios SET pin_trocado_em=NULL WHERE id=?').run(IVO);
    const nSessoes = db.prepare('SELECT COUNT(*) n FROM sessao').get().n;
    eq('o cookie de antes (sem o numero da sessao) continua valendo', (await eu(ckVelho)).nome, 'Ivo');
    eq('   a troca de setor com ele e registrada', await setor(ckVelho, 'padrao'), 200);
    const eVelho = evs(IVO, 'troca_setor').slice(-1)[0] || {};
    ok('   com quem e quando, sem sessao (o passado nao se reconstroi)', eVelho.sessao_id == null && eVelho.usuario_nome === 'Ivo');
    await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie:ckVelho } });
    ok('   o logout dele vira evento, sem sessao', evs(IVO, 'logout').slice(-1)[0].sessao_id == null && evs(IVO, 'logout').length === 2);
    /* (eram 3 ate a fase 3: o segundo "Sair" com o cookie de uma sessao ja fechada
       contava; desde a fase 3 esse cookie nao vale, e o segundo "Sair" nao e de ninguem) */
    eq('   e nenhuma linha de sessao nasce para ele', db.prepare('SELECT COUNT(*) n FROM sessao').get().n, nSessoes);

    /* BLOQUEADO: a sessao de quem saiu do cadastro fecha UMA vez. */
    const KAI = pessoa('Kai', '864200', 'painel');
    const ckKai = sess((await login(KAI, '864200')).cookie);
    const sKai = db.prepare('SELECT * FROM sessao WHERE usuario_id=? ORDER BY id DESC').get(KAI);
    db.prepare('UPDATE usuarios SET ativo=0 WHERE id=?').run(KAI);
    eq('bloqueado, a sessao deixa de valer (como sempre)', (await eu(ckKai)).logado, false);
    await eu(ckKai); await fetch(base + '/api/coisa', { headers:{ cookie:ckKai } });
    const sKai2 = ses(sKai.id);
    ok('   e fecha como "bloqueado"', sKai2.saiu_em != null && sKai2.como_saiu === 'bloqueado', JSON.stringify(sKai2));
    eq('   uma vez so, por mais pedidos que cheguem', evs(KAI, 'bloqueado').length, 1);

    /* EXPIROU: a sessao aberta ha mais de um ano fecha no proximo login. */
    const LIA = pessoa('Lia', '112233', 'painel');
    await login(LIA, '112233');
    const sLia = db.prepare('SELECT * FROM sessao WHERE usuario_id=? ORDER BY id DESC').get(LIA);
    db.prepare("UPDATE sessao SET entrou_em=datetime('now','localtime','-366 days') WHERE id=?").run(sLia.id);
    const sRecente = db.prepare('SELECT id FROM sessao WHERE saiu_em IS NULL AND id<>? ORDER BY id DESC').get(sLia.id);
    await login(ADMIN === undefined ? LIA : LIA, '112233');
    const sLia2 = ses(sLia.id);
    ok('a sessao de mais de 1 ano fecha como "expirou" no proximo login', sLia2.saiu_em != null && sLia2.como_saiu === 'expirou', JSON.stringify(sLia2));
    eq('   com o evento "expirou"', evs(LIA, 'expirou').length, 1);
    await login(LIA, '112233');
    eq('   uma vez so', evs(LIA, 'expirou').length, 1);
    ok('   e a sessao recente continua aberta', !sRecente || ses(sRecente.id).saiu_em == null);

    /* O banco e o modo teste. */
    const cS = db.prepare("SELECT name FROM pragma_table_info('sessao')").all().map(c => c.name).join(',');
    eq('a tabela sessao (com a marca da troca de PIN, a ultima acao e o numero do aparelho no fim, LOGIN-PESSOAL)', cS, 'id,usuario_id,usuario_nome,entrou_em,saiu_em,como_saiu,ip,aparelho,derrubada,ultima_acao,aparelho_id');
    {
      /* O banco que ja tinha a tabela sem a coluna ganha ela no fim, na mesma ordem (§17). */
      const dbS = new Database(path.join(tmp, 'sessao_velha.db'));
      dbS.exec("CREATE TABLE sessao (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, usuario_nome TEXT, entrou_em TEXT, saiu_em TEXT, como_saiu TEXT, ip TEXT, aparelho TEXT)");
      require('./auth')(express(), dbS);
      eq('o banco antigo termina com as mesmas colunas, na mesma ordem', dbS.prepare("SELECT name FROM pragma_table_info('sessao')").all().map(c => c.name).join(','), cS);
      eq('e a tabela usuarios tambem', dbS.prepare("SELECT name FROM pragma_table_info('usuarios')").all().map(c => c.name).pop(), 'varios_aparelhos');
      dbS.close();
    }
    const cE = db.prepare("SELECT name FROM pragma_table_info('sessao_evento')").all().map(c => c.name).join(',');
    eq('a tabela sessao_evento', cE, 'id,sessao_id,usuario_id,usuario_nome,tipo,detalhe,em,ip');
    const tr = fs.readFileSync(path.join(__dirname, 'teste_route.js'), 'utf8');
    ok('as duas ficam FORA do modo teste: o login em modo teste e um login de verdade', !/['"]sessao(_evento)?['"]/.test(tr));

    console.log('\n── 10. pelo HTTPS o cookie ganha Secure; pelo http, nao (fase 5-B) ──');
    /* O Traefik recebe o https e repassa ao PCP em http, avisando pelo
       X-Forwarded-Proto. Com Secure o navegador nunca manda a sessao por
       http — mas na transicao o http://…:3010 continua aberto, e um cookie
       Secure ali faria ninguem conseguir logar pelo endereco velho. */
    const HUGO = pessoa('Hugo', '246810', 'painel');
    const loginVia = async proto => {
      const r = await fetch(base + '/api/auth/login', { method:'POST',
        headers: Object.assign({ 'content-type':'application/json' }, proto ? { 'x-forwarded-proto': proto } : {}),
        body: JSON.stringify({ id: HUGO, pin: '246810' }) });
      return r.headers.get('set-cookie') || '';
    };
    let ck = await loginVia('https');
    ok('entrando por https, o cookie tem Secure', /;\s*Secure/i.test(ck), ck);
    ok('e continua HttpOnly e SameSite=Lax', /HttpOnly/i.test(ck) && /SameSite=Lax/i.test(ck), ck);
    eq('e a sessao vale', (await eu(sess(ck))).nome, 'Hugo');
    ck = await loginVia(null);
    ok('entrando por http (o endereco velho, :3010), sem Secure — senao ninguem loga na transicao', !/Secure/i.test(ck), ck);
    ok('e continua HttpOnly', /HttpOnly/i.test(ck), ck);
    ck = await loginVia('http');
    ok('X-Forwarded-Proto http tambem fica sem Secure', !/Secure/i.test(ck), ck);
    ck = await loginVia('https, http');
    ok('a lista de proxies vale pelo primeiro (https)', /;\s*Secure/i.test(ck), ck);
    const sair = async proto => (await fetch(base + '/api/auth/logout', { method:'POST',
      headers: proto ? { 'x-forwarded-proto': proto } : {} })).headers.get('set-cookie') || '';
    ck = await sair('https');
    ok('sair por https apaga o cookie, com Secure', /^sess=;/.test(ck) && /Max-Age=0/.test(ck) && /Secure/i.test(ck), ck);
    ck = await sair(null);
    ok('sair por http apaga o cookie, sem Secure', /^sess=;/.test(ck) && /Max-Age=0/.test(ck) && !/Secure/i.test(ck), ck);

    console.log('\n── 12. cada um troca o proprio PIN, e a troca derruba as outras sessoes (LOGIN-PESSOAL fase 1) ──');
    /* O PIN e de quem usa (spec LOGIN-PESSOAL, 26/11/2026). Quem desconfia que
       outra pessoa sabe o PIN dela troca, e o tablet onde o login estava aberto
       cai na hora. A sessao de onde a troca foi feita continua. */
    const SEG12 = fs.readFileSync(SEGREDO, 'utf8').trim();
    const cookieAntigo = id => { const c = Buffer.from(JSON.stringify({ id })).toString('base64');
      return 'sess=' + encodeURIComponent(c + '.' + crypto.createHmac("sha256", SEG12).update(c).digest('hex').slice(0, 32)); };
    const trocar2 = async (cookie, atual, novo) => {
      const q = await fetch(base + '/api/auth/trocar-pin', { method:'POST',
        headers: Object.assign({ 'content-type':'application/json' }, cookie ? { cookie } : {}),
        body: JSON.stringify({ atual, novo }) });
      return { status: q.status, body: await q.json(), cookie: q.headers.get('set-cookie') || '' };
    };
    const LIZA = pessoa('Lia', '111222', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(LIZA);
    const cLiaA = sess((await login(LIZA, '111222')).cookie);
    const cLiaB = sess((await login(LIZA, '111222')).cookie);
    const cLiaVelho = cookieAntigo(LIZA);
    eq('a Lia esta logada no tablet A', (await eu(cLiaA)).logado, true);
    eq('e no tablet B', (await eu(cLiaB)).logado, true);
    eq('e o cookie de antes (sem numero de sessao) tambem vale', (await eu(cLiaVelho)).logado, true);
    r = await trocar2(cLiaA, '111222', '111222');
    eq('o PIN novo igual ao de hoje e recusado (400)', r.status, 400);
    ok('dizendo que tem que ser diferente', /diferente/.test(r.body.erro || ''), JSON.stringify(r.body));
    eq('e o tablet B continua logado', (await eu(cLiaB)).logado, true);
    eq('e o PIN de hoje continua valendo', (await login(LIZA, '111222')).status, 200);
    r = await trocar2(cLiaA, '111222', '333444');
    eq('PIN novo diferente: trocado', r.status, 200);
    eq('o tablet de onde ela trocou continua logado', (await eu(cLiaA)).logado, true);
    eq('e usa a API', (await fetch(base + '/api/coisa', { headers:{ cookie: cLiaA } })).status, 200);
    eq('o tablet B caiu', (await eu(cLiaB)).logado, false);
    eq('e a API dele e 401', (await fetch(base + '/api/coisa', { headers:{ cookie: cLiaB } })).status, 401);
    eq('o cookie de antes, sem numero de sessao, caiu tambem', (await eu(cLiaVelho)).logado, false);
    const sB = JSON.parse(Buffer.from(decodeURIComponent(cLiaB.slice(5)).split('.')[0], 'base64').toString('utf8')).s;
    const linhaB = db.prepare('SELECT saiu_em,como_saiu FROM sessao WHERE id=?').get(sB);
    eq('a sessao do tablet B fecha como troca de PIN', linhaB && linhaB.como_saiu, 'troca_pin');
    ok('com a hora', !!(linhaB && linhaB.saiu_em));
    eq('o PIN antigo deixou de entrar', (await login(LIZA, '111222')).status, 401);
    const cLiaC = sess((await login(LIZA, '333444')).cookie);
    eq('o novo entra, e a sessao nova vale', (await eu(cLiaC)).logado, true);
    eq('a sessao aberta depois da troca nao cai por ela', (await eu(cLiaC)).logado, true);
    const OTO = pessoa('Oto', '555777', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(OTO);
    const cOto = sess((await login(OTO, '555777')).cookie);
    await trocar2(cLiaC, '333444', '999000');
    eq('a troca da Lia nao derruba a sessao de outra pessoa', (await eu(cOto)).logado, true);
    eq('mas derruba a outra sessao da propria Lia (o tablet A)', (await eu(cLiaA)).logado, false);
    const cLiaD = sess((await login(LIZA, '999000')).cookie);
    const cLiaLogout = sess((await login(LIZA, '999000')).cookie);
    await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie: cLiaLogout } });

    /* ③ REVISAO: a sessao que ja estava FECHADA por outro motivo (o bloqueio,
       o "Sair") tambem nao volta a valer depois da troca. Sem isso, o tablet
       da pessoa bloqueada voltava a funcionar no nome dela quando o
       administrador a reativava e zerava o PIN. */
    const NEI = pessoa('Nei', '676767', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(NEI);
    const cNeiX = sess((await login(NEI, '676767')).cookie);
    const cNeiY = sess((await login(NEI, '676767')).cookie);
    db.prepare('UPDATE usuarios SET ativo=0 WHERE id=?').run(NEI);
    eq('bloqueado, o tablet X cai (e a sessao dele fecha como bloqueado)', (await eu(cNeiX)).logado, false);
    db.prepare('UPDATE usuarios SET ativo=1 WHERE id=?').run(NEI);
    /* Ate a fase 3 o tablet X voltava ao reativar; desde ela a sessao fechada
       (aqui, pelo bloqueio) nao vale mais, e a pessoa entra de novo. */
    eq('reativado, o tablet X NAO volta: a sessao fechada pelo bloqueio nao vale mais (fase 3)', (await eu(cNeiX)).logado, false);
    await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie: cNeiY } });
    const cNeiZ = sess((await login(NEI, '676767')).cookie);
    eq('o Nei troca o PIN no tablet Z', (await trocar2(cNeiZ, '676767', '898989')).status, 200);
    eq('o tablet X, que tinha caido pelo bloqueio, nao volta depois da troca', (await eu(cNeiX)).logado, false);
    eq('nem o cookie da sessao fechada pelo "Sair"', (await eu(cNeiY)).logado, false);
    eq('e o tablet Z, de onde ele trocou, continua', (await eu(cNeiZ)).logado, true);

    /* Trocar a partir do cookie de antes: a pessoa ganha uma sessao com numero,
       e nao cai do proprio tablet. */
    const MIA = pessoa('Mia', '121212', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(MIA);
    const cMiaVelho = cookieAntigo(MIA);
    r = await trocar2(cMiaVelho, '121212', '343434');
    eq('trocar pelo cookie de antes: trocado', r.status, 200);
    ok('e a resposta traz o cookie novo', /^sess=/.test(r.cookie), r.cookie);
    eq('o cookie novo vale', (await eu(sess(r.cookie))).nome, 'Mia');
    eq('e o de antes nao vale mais', (await eu(cMiaVelho)).logado, false);

    /* O administrador zera o PIN de alguem: as sessoes dessa pessoa caem; a
       dele, nao. */
    const cAdm2 = sess((await login(ADMIN, '975310')).cookie);
    const zerar = async (cookie, body) => (await fetch(base + '/api/usuarios', { method:'POST',
      headers:{ 'content-type':'application/json', cookie }, body: JSON.stringify(body) })).status;
    eq('o administrador zera o PIN da Lia', await zerar(cAdm2, { id:LIZA, nome:'Lia', pin:'202020' }), 200);
    eq('a sessao da Lia caiu', (await eu(cLiaD)).logado, false);
    const sD = JSON.parse(Buffer.from(decodeURIComponent(cLiaD.slice(5)).split('.')[0], 'base64').toString('utf8')).s;
    eq('e fecha como PIN zerado', db.prepare('SELECT como_saiu FROM sessao WHERE id=?').get(sD).como_saiu, 'pin_zerado');
    eq('a sessao do administrador continua', (await eu(cAdm2)).logado, true);
    eq('editar so o nome da pessoa nao derruba ninguem', await zerar(cAdm2, { id:OTO, nome:'Oto Lima' }), 200);
    eq('o Oto continua logado', (await eu(cOto)).logado, true);
    /* O PROPRIO PIN NAO SE TROCA PELA TELA DE ACESSOS (decisao do dono,
       26/11/2026): ali nao se pede o PIN de hoje, e quem pegasse o computador
       aberto trocaria o PIN do administrador e o derrubaria de todo aparelho.
       O caminho e o "Trocar meu PIN". */
    const zr = await fetch(base + '/api/usuarios', { method:'POST',
      headers:{ 'content-type':'application/json', cookie: cAdm2 },
      body: JSON.stringify({ id:ADMIN, nome:'Adm Trocado', pin:'864200' }) });
    eq('o administrador NAO troca o proprio PIN pela tela de Acessos (400)', zr.status, 400);
    ok('e a recusa manda usar o "Trocar meu PIN"', /Trocar meu PIN/.test((await zr.json()).erro || ''));
    eq('nada mudou: o PIN de hoje continua entrando', (await login(ADMIN, '975310')).status, 200);
    eq('nem o nome', db.prepare('SELECT nome FROM usuarios WHERE id=?').get(ADMIN).nome, 'Administrador');
    eq('e ele continua logado', (await eu(cAdm2)).logado, true);
    eq('editar so o proprio nome continua livre', await zerar(cAdm2, { id:ADMIN, nome:'Administrador' }), 200);

    /* A tela: o botao em toda barra, e a tela de PIN no modo de troca. */
    const navPcp = fs.readFileSync(path.join(__dirname, 'public', 'nav.js'), 'utf8');
    const navSm = fs.readFileSync(path.join(__dirname, 'tecido', 'public', 'nav.js'), 'utf8');
    const telaLogin = fs.readFileSync(path.join(__dirname, 'public', 'login.html'), 'utf8');
    ok('a barra da medida padrao tem "Trocar meu PIN"', /Trocar meu PIN/.test(navPcp) && /\/login\?trocar=1/.test(navPcp));
    ok('a barra do sob medida tambem', /Trocar meu PIN/.test(navSm) && /\/login\?trocar=1/.test(navSm));
    ok('a tela de PIN abre a troca para quem pediu (trocar=1), e nao so para o PIN de 4', /voluntaria/.test(telaLogin) && /q\.get\('trocar'\)/.test(telaLogin));
    ok('e a tela recusa o PIN novo igual ao de hoje antes de mandar', /diferente do de hoje/.test(telaLogin));
    {
      /* A guarda do "r", tirada da propria tela e rodada aqui. */
      const m = telaLogin.match(/var destino=(\(function\(r\)\{[\s\S]*?\}\))\(q\.get/);
      ok('a tela tem a guarda do "r"', !!m);
      const location = { origin:'https://pcp.deccorar.com.br' };
      const guarda = m ? eval(m[1]) : (() => 'x');
      eq('o "r" deste sistema passa, com a busca e a ancora', guarda('/operador?x=1#h'), 'https://pcp.deccorar.com.br/operador?x=1#h');
      const fora = ['/.//outro.site','/..//outro.site','/./\\outro.site','/x/..//outro.site','/%2e//outro.site'];
      ok('e o "." e o ".." nao abrem caminho para fora: o que volta e sempre deste sistema',
        fora.every(r => { const v = guarda(r); return v === '' || new URL(v).origin === location.origin; }), fora.map(guarda).join(' | '));
      ok('e nenhum leva para fora: javascript:, https://, //, barra invertida, tab', ['javascript:alert(1)','https://outro.site','//outro.site','/\\outro.site','/\t/outro.site','/\n/outro.site'].every(r => guarda(r) === ''));
    }
    ok('e o teclado para ANTES de mandar a troca (um OK a mais nao conta erro na trava)', /feito=true;\s*fetch\('\/api\/auth\/trocar-pin'/.test(telaLogin) && /\|\|feito\) return/.test(telaLogin));

    /* ③ REVISAO (2a rodada): a linha da sessao tem que ser da pessoa, e a
       consulta que falha nao tranca ninguem. */
    const RUI = pessoa('Rui', '232323', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(RUI);
    const cRui = sess((await login(RUI, '232323')).cookie);
    const cRuiB = sess((await login(RUI, '232323')).cookie);
    const sRuiB = JSON.parse(Buffer.from(decodeURIComponent(cRuiB.slice(5)).split('.')[0], 'base64').toString('utf8')).s;
    db.prepare('UPDATE sessao SET usuario_id=? WHERE id=?').run(OTO, sRuiB);
    await trocar2(cRui, '232323', '454545');
    eq('o cookie cuja linha e de outra pessoa cai depois da troca (julgado como o cookie sem numero)', (await eu(cRuiB)).logado, false);
    db.exec('ALTER TABLE sessao RENAME COLUMN derrubada TO derrubada_x');
    eq('sem a coluna, a sessao nao tranca: a pessoa continua logada', (await eu(cRui)).logado, true);
    db.exec('ALTER TABLE sessao RENAME COLUMN derrubada_x TO derrubada');

    console.log('\n── 13. a sessao cai as 05:00 e com 15 minutos sem uso (LOGIN-PESSOAL fase 2) ──');
    /* O tablet nao fica aberto no nome de ninguem: todo dia, no corte, todo
       mundo entra de novo; e 15 minutos sem a pessoa fazer nada derrubam a
       sessao. A tela que se atualiza sozinha NAO conta como uso. O relogio e o
       do relogio.js (o mesmo da conferencia), trocado aqui. */
    const RELOGIO = require('./relogio');
    const cfg = k => { const x = db.prepare('SELECT valor FROM config WHERE chave=?').get(k); return x ? x.valor : null; };
    const DESDE = cfg('sessao_regra_desde');
    ok('o deploy grava, uma vez, desde quando a regra vale', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(DESDE || ''), DESDE);
    const colsU = db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().map(c => c.name);
    ok('as duas marcas moram no cadastro da pessoa, no fim (§17)', colsU.slice(-3, -1).join(',') === 'sessao_sem_corte,sessao_sem_inativo', colsU.join(','));
    ok('a ultima acao mora na linha da sessao, antes do numero do aparelho (fase 4), no fim (§17)', db.prepare("SELECT name FROM pragma_table_info('sessao')").all().map(c => c.name).slice(-2).join(',') === 'ultima_acao,aparelho_id');
    const D1 = RELOGIO.somarDias(DESDE.slice(0, 10), 2);   // um dia bem depois do deploy
    const em = (dia, h) => RELOGIO.fixar(dia + ' ' + h);
    const idSess = c => JSON.parse(Buffer.from(decodeURIComponent(c.slice(5)).split('.')[0], 'base64').toString('utf8')).s;
    const linha = c => db.prepare('SELECT * FROM sessao WHERE id=?').get(idSess(c));
    const acao = async c => (await fetch(base + '/api/acao', { method:'POST', headers:{ cookie:c, 'content-type':'application/json' }, body:'{}' })).status;
    const ativo = async c => { const q = await fetch(base + '/api/auth/ativo', { method:'POST', headers:{ cookie:c } }); return { status:q.status, body: await q.json() }; };
    const BIA = pessoa('Bia', '246810', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(BIA);
    try{
      em(D1, '09:00:00');
      let cB = sess((await login(BIA, '246810')).cookie);
      eq('a sessao nasce com a hora do relogio', linha(cB).entrou_em, D1 + ' 09:00:00');
      em(D1, '09:05:00');
      let e2 = await eu(cB);
      eq('5 minutos depois, a Bia esta dentro', e2.logado, true);
      eq('e o /eu diz quanto falta para cair sem uso (10 min)', e2.sessao_uso && e2.sessao_uso.restam_seg, 600);
      eq('e quantos minutos sem uso derrubam', e2.sessao_uso && e2.sessao_uso.inatividade_min, 15);
      em(D1, '09:15:01');
      eq('15 minutos sem fazer nada: a sessao caiu', (await eu(cB)).logado, false);
      let l = linha(cB);
      eq('   e a linha fecha como "inativo"', l.como_saiu, 'inativo');
      eq('   marcada como derrubada (o cookie nao volta a valer)', l.derrubada, 1);
      ok('   com o evento', !!db.prepare("SELECT 1 FROM sessao_evento WHERE sessao_id=? AND tipo='inativo'").get(l.id));
      let q = await fetch(base + '/api/coisa', { headers:{ cookie:cB } });
      eq('a API responde 401', q.status, 401);
      eq('   dizendo por que caiu', (await q.json()).sessao_caiu, 'inativo');
      q = await fetch(base + '/painel', { headers:{ cookie:cB }, redirect:'manual' });
      ok('a tela manda ao PIN, voltando para ela, com o motivo', q.status === 302 && /\/login\?r=%2Fpainel&caiu=inativo$/.test(q.headers.get('location') || ''), q.status + ' ' + q.headers.get('location'));
      const antes = escritas;
      eq('o bipe que chega depois de cair e 401', await acao(cB), 401);
      eq('   e nao grava', escritas, antes);

      em(D1, '10:00:00');
      cB = sess((await login(BIA, '246810')).cookie);
      for(const h of ['10:05:00', '10:10:00', '10:14:00']){ em(D1, h); await fetch(base + '/api/coisa', { headers:{ cookie:cB } }); }
      em(D1, '10:15:01');
      eq('a tela que se atualiza sozinha (GET) NAO segura a sessao', (await eu(cB)).logado, false);

      em(D1, '11:00:00');
      cB = sess((await login(BIA, '246810')).cookie);
      em(D1, '11:10:00');
      eq('a escrita (o bipe) conta como uso', await acao(cB), 200);
      em(D1, '11:24:00');
      eq('   14 minutos depois dela, ainda dentro', (await eu(cB)).logado, true);
      em(D1, '11:25:01');
      eq('   15 minutos depois, caiu', (await eu(cB)).logado, false);

      em(D1, '12:00:00');
      cB = sess((await login(BIA, '246810')).cookie);
      em(D1, '12:14:00');
      let a = await ativo(cB);
      eq('o aviso de toque da tela (POST /api/auth/ativo) responde 200', a.status, 200);
      eq('   e renova: faltam 15 minutos de novo', a.body.restam_seg, 900);
      em(D1, '12:28:00');
      eq('   e a sessao segue', (await eu(cB)).logado, true);
      em(D1, '12:29:01');
      a = await ativo(cB);
      eq('o toque que chega depois de cair nao ressuscita a sessao (401)', a.status, 401);
      eq('   e diz por que caiu', a.body.sessao_caiu, 'inativo');
      q = await fetch(base + '/api/auth/ativo', { method:'POST' });
      eq('sem cookie, o aviso de toque e 401', q.status, 401);

      /* o corte das 05:00 */
      db.prepare('UPDATE usuarios SET sessao_sem_inativo=1 WHERE id=?').run(BIA);
      em(D1, '23:00:00');
      cB = sess((await login(BIA, '246810')).cookie);
      const D2 = RELOGIO.somarDias(D1, 1);
      em(D2, '04:59:59');
      e2 = await eu(cB);
      eq('quem nao cai por falta de uso passa a noite sem fazer nada', e2.logado, true);
      eq('   e o /eu nao tem contagem para cair sem uso', e2.sessao_uso && e2.sessao_uso.restam_seg, null);
      em(D2, '05:00:01');
      eq('as 05:00 a sessao cai, mesmo para quem nao cai por falta de uso', (await eu(cB)).logado, false);
      eq('   e a linha fecha como "corte_diario"', linha(cB).como_saiu, 'corte_diario');
      em(D2, '07:00:00');
      cB = sess((await login(BIA, '246810')).cookie);
      em(D2, '18:00:00');
      eq('quem entra depois do corte fica ate o proximo', (await eu(cB)).logado, true);
      db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_corte_hora','06:30')").run();
      em(RELOGIO.somarDias(D2, 1), '06:29:00');
      eq('a hora do corte vem da 906 (06:30): as 06:29 ainda dentro', (await eu(cB)).logado, true);
      em(RELOGIO.somarDias(D2, 1), '06:31:00');
      eq('   e as 06:31 caiu', (await eu(cB)).logado, false);
      db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_corte_hora','99:99')").run();
      const D3 = RELOGIO.somarDias(D2, 2);
      em(D3, '04:00:00'); cB = sess((await login(BIA, '246810')).cookie);
      em(D3, '05:00:01');
      eq('hora gravada impossivel vale como 05:00 (nunca desliga o corte)', (await eu(cB)).logado, false);
      db.prepare("DELETE FROM config WHERE chave='sessao_corte_hora'").run();
      db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_inatividade_min','30')").run();
      db.prepare('UPDATE usuarios SET sessao_sem_inativo=0 WHERE id=?').run(BIA);
      em(D3, '09:00:00'); cB = sess((await login(BIA, '246810')).cookie);
      em(D3, '09:29:00');
      eq('os minutos sem uso vem da 906 (30): aos 29 ainda dentro', (await eu(cB)).logado, true);
      em(D3, '09:30:01');
      eq('   e aos 30 caiu', (await eu(cB)).logado, false);
      db.prepare("DELETE FROM config WHERE chave='sessao_inatividade_min'").run();

      /* a pessoa marcada nas duas (a TV, "Painel da fabrica") nao cai */
      const TV = pessoa('Painel da fabrica', '909090', 'painel');
      db.prepare('UPDATE usuarios SET pin_curto=0, sessao_sem_corte=1, sessao_sem_inativo=1 WHERE id=?').run(TV);
      em(D3, '10:00:00');
      const cTV = sess((await login(TV, '909090')).cookie);
      em(RELOGIO.somarDias(D3, 3), '10:00:00');
      eq('a pessoa marcada nas duas (a TV) passa dias sem cair', (await eu(cTV)).logado, true);

      /* o login de antes do deploy: vale ate o primeiro corte depois dele */
      const corte1 = (DESDE.slice(11) < '05:00:00' ? DESDE.slice(0, 10) : RELOGIO.somarDias(DESDE.slice(0, 10), 1)) + ' 05:00:00';
      const CAIO = pessoa('Caio', '135791', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(CAIO);
      const sAntes = db.prepare("INSERT INTO sessao (usuario_id,usuario_nome,entrou_em) VALUES (?,?,?)").run(CAIO, 'Caio', RELOGIO.somarDias(DESDE.slice(0, 10), -30) + ' 08:00:00').lastInsertRowid;
      const corpoS = Buffer.from(JSON.stringify({ id:CAIO, s:Number(sAntes) })).toString('base64');
      const cAntes = 'sess=' + encodeURIComponent(corpoS + '.' + crypto.createHmac('sha256', SEG12).update(corpoS).digest('hex').slice(0, 32));
      const cSemNumero = cookieAntigo(CAIO);
      const antesDoCorte = corte1.slice(0, 11) + '04:59:59';
      RELOGIO.fixar(antesDoCorte > DESDE ? antesDoCorte : DESDE);
      eq('o login aberto antes do deploy NAO cai na hora do deploy', (await eu(cAntes)).logado, true);
      eq('   nem o cookie de antes, sem numero de sessao', (await eu(cSemNumero)).logado, true);
      RELOGIO.fixar(corte1.slice(0, 11) + '05:00:01');
      eq('no primeiro corte depois do deploy, o login de antes cai', (await eu(cAntes)).logado, false);
      eq('   e o cookie sem numero tambem', (await eu(cSemNumero)).logado, false);
      q = await fetch(base + '/api/coisa', { headers:{ cookie:cSemNumero } });
      eq('   dizendo que foi o corte', (await q.json()).sessao_caiu, 'corte_diario');

      /* a 906: so o Admin Geral muda a hora do corte e os minutos */
      const CHEFE = pessoa('Chefe', '808080', 'admin'); db.prepare('UPDATE usuarios SET pin_curto=0 WHERE id=?').run(CHEFE);
      app.locals.acesso = { ehAdminGeral: id => +id === CHEFE, auditar: () => {} };
      em(D3, '14:00:00');
      const cChefe = sess((await login(CHEFE, '808080')).cookie);
      const cfgPost = async (c, corpo) => { const x = await fetch(base + '/api/config/sessao', { method:'POST', headers:{ cookie:c, 'content-type':'application/json' }, body: JSON.stringify(corpo) }); return { status:x.status, body: await x.json() }; };
      let cBia2; let g = await (await fetch(base + '/api/config/sessao', { headers:{ cookie:cChefe } })).json();
      eq('a 906 le a hora do corte (05:00 de padrao)', g.corte_hora, '05:00');
      eq('   e os minutos sem uso (15 de padrao)', g.inatividade_min, 15);
      em(D3, '14:01:00'); const cBia = sess((await login(BIA, '246810')).cookie);
      eq('quem nao e Admin Geral nao muda (403)', (await cfgPost(cBia, { corte_hora:'04:00' })).status, 403);
      eq('   e nada gravou', cfg('sessao_corte_hora'), null);
      let p = await cfgPost(cChefe, { corte_hora:'25:00', inatividade_min:20 });
      eq('hora impossivel e recusada (400)', p.status, 400);
      ok('   dizendo qual campo', /corte/i.test(p.body.erro || ''), JSON.stringify(p.body));
      eq('   e NADA gravou, nem os minutos certos do mesmo envio', cfg('sessao_inatividade_min'), null);
      for(const v of [0, 2, -5, 2.5, 'abc', '', 481]) eq('minutos impossiveis (' + JSON.stringify(v) + ') sao recusados', (await cfgPost(cChefe, { inatividade_min:v })).status, 400);
      p = await cfgPost(cChefe, { corte_hora:'04:30' });
      eq('o Admin Geral muda a hora: 200', p.status, 200);
      eq('   e grava', cfg('sessao_corte_hora'), '04:30');
      eq('   e o campo que nao veio fica como estava', cfg('sessao_inatividade_min'), null);
      p = await cfgPost(cChefe, { inatividade_min:20 });
      eq('   e os minutos', cfg('sessao_inatividade_min'), '20');
      /* ③ REVISAO: mudar a hora para uma que JA PASSOU hoje nao derruba quem
         esta dentro agora; a hora nova vale do proximo corte em diante. */
      const D4 = RELOGIO.somarDias(D3, 5);
      em(D4, '09:00:00'); cBia2 = sess((await login(BIA, '246810')).cookie);
      db.prepare('UPDATE usuarios SET sessao_sem_inativo=1 WHERE id=?').run(BIA);
      em(D4, '14:00:00'); const cChefe2 = sess((await login(CHEFE, '808080')).cookie);
      p = await cfgPost(cChefe2, { corte_hora:'13:00' });
      eq('mudar o corte para 13:00 as 14:00 grava', p.status, 200);
      em(D4, '14:00:05');
      eq('   e NAO derruba quem entrou as 09:00 (a hora nova vale do proximo corte)', (await eu(cBia2)).logado, true);
      em(RELOGIO.somarDias(D4, 1), '12:59:00');
      eq('   no dia seguinte, antes das 13:00, ainda dentro', (await eu(cBia2)).logado, true);
      em(RELOGIO.somarDias(D4, 1), '13:00:01');
      eq('   e as 13:00 do dia seguinte cai', (await eu(cBia2)).logado, false);
      ok('a tela da 906 diz que a hora nova vale do proximo corte', /pr[oó]ximo corte/.test(fs.readFileSync(path.join(__dirname, 'public', 'parametros.html'), 'utf8')));
      /* ③ REVISAO (2a rodada): a troca da hora nao esquece o corte da hora
         antiga que JA aconteceu: a sessao que devia ter caido nele (e nao
         recebeu pedido desde entao) e o cookie sem numero continuam caidos. */
      const D5 = RELOGIO.somarDias(D4, 3);
      db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_corte_hora','05:00')").run();
      em(D5, '10:00:00'); const cBia5 = sess((await login(BIA, '246810')).cookie);
      db.prepare('UPDATE usuarios SET sessao_sem_inativo=1 WHERE id=?').run(BIA);
      const cVelho5 = cookieAntigo(OTO);
      const D6 = RELOGIO.somarDias(D5, 1);
      em(D6, '14:00:00'); const cChefe6 = sess((await login(CHEFE, '808080')).cookie);
      p = await cfgPost(cChefe6, { corte_hora:'13:00' });
      eq('mudar a hora (05:00 -> 13:00) depois do corte das 05:00 de hoje grava', p.status, 200);
      em(D6, '14:30:00');
      eq('   e a sessao que devia ter caido as 05:00 de hoje continua caida', (await eu(cBia5)).logado, false);
      eq('   e o cookie sem numero tambem', (await eu(cVelho5)).logado, false);
      db.prepare('UPDATE usuarios SET sessao_sem_inativo=0 WHERE id=?').run(BIA);
      db.prepare("DELETE FROM config WHERE chave IN ('sessao_corte_hora','sessao_inatividade_min','sessao_corte_desde','sessao_corte_anterior')").run();
      delete app.locals.acesso;

      /* ③ REVISAO: o login de antes do deploy de quem so "nao cai no corte"
         cai por falta de uso (contada do deploy); e o cookie sem numero cai no
         primeiro corte depois do deploy, mesmo com a marca. */
      const NINA = pessoa('Nina', '575757', 'painel');
      db.prepare('UPDATE usuarios SET pin_curto=0, sessao_sem_corte=1 WHERE id=?').run(NINA);
      const sNina = db.prepare("INSERT INTO sessao (usuario_id,usuario_nome,entrou_em) VALUES (?,?,?)").run(NINA, 'Nina', RELOGIO.somarDias(DESDE.slice(0, 10), -30) + ' 08:00:00').lastInsertRowid;
      const corpoN = Buffer.from(JSON.stringify({ id:NINA, s:Number(sNina) })).toString('base64');
      const cNina = 'sess=' + encodeURIComponent(corpoN + '.' + crypto.createHmac('sha256', SEG12).update(corpoN).digest('hex').slice(0, 32));
      RELOGIO.fixar(DESDE);
      eq('com so "nao cai no corte", o login de antes do deploy nao cai no deploy', (await eu(cNina)).logado, true);
      em(D4, '09:00:00');
      eq('   mas cai por falta de uso (contada desde o deploy), em vez de ficar aberto para sempre', (await eu(cNina)).logado, false);
      const cNinaVelho = cookieAntigo(NINA);
      eq('   e o cookie sem numero dela cai no primeiro corte depois do deploy', (await eu(cNinaVelho)).logado, false);

      /* ③ REVISAO: o sob medida com a sessao caida diz o motivo tambem. */
      em(D4, '20:00:00'); let cSm = sess((await login(BIA, '246810')).cookie);
      em(D4, '20:16:00');
      q = await fetch(base + '/sobmedida/api/eu', { headers:{ cookie:cSm } });
      eq('no sob medida, a API da sessao caida e 401', q.status, 401);
      eq('   dizendo por que caiu', (await q.json()).sessao_caiu, 'inativo');
      em(D4, '21:00:00'); cSm = sess((await login(BIA, '246810')).cookie);
      em(D4, '21:16:00');
      q = await fetch(base + '/sobmedida/corte', { headers:{ cookie:cSm }, redirect:'manual' });
      ok('   e a tela do sob medida manda ao PIN com o motivo', q.status === 302 && /caiu=inativo$/.test(q.headers.get('location') || ''), q.status + ' ' + q.headers.get('location'));

      /* a tela */
      const navTxt = fs.readFileSync(path.join(__dirname, 'public', 'nav.js'), 'utf8');
      const navSm = fs.readFileSync(path.join(__dirname, 'tecido', 'public', 'nav.js'), 'utf8');
      const aviso = fs.readFileSync(path.join(__dirname, 'public', 'sessao_aviso.js'), 'utf8');
      ok('as duas barras carregam o sessao_aviso.js', /\/sessao_aviso\.js/.test(navTxt) && /\/sessao_aviso\.js/.test(navSm));
      ok('ele avisa toque, tecla e bipe ao servidor', /pointerdown/.test(aviso) && /keydown/.test(aviso) && /\/api\/auth\/ativo/.test(aviso));
      ok('   no maximo uma vez por minuto', /60000/.test(aviso));
      ok('ele avisa faltando 1 minuto', /vai encerrar em 1 minuto sem uso/.test(aviso));
      ok('e a resposta "nao logado" (das duas operacoes) leva ao PIN com o motivo', /nao_logado/.test(aviso) && /caiu=/.test(aviso) && /\/login\?r=/.test(aviso));
      ok('a frase do corte nao fala em madrugada (a hora e da 906) e pede para bipar de novo', !/madrugada/.test(telaLogin) && /corte_diario:'[^']*bipe de novo/i.test(telaLogin));
      ok('a 901 trava as duas caixinhas para quem nao e Admin Geral', /pSemCorte[^\n]*SOU_AG/.test(fs.readFileSync(path.join(__dirname, 'views', 'acessos.html'), 'utf8')));
      ok('a tela de PIN explica os dois motivos e pede para bipar de novo', /caiu/.test(telaLogin) && /sem uso/.test(telaLogin) && /bipe de novo/i.test(telaLogin) && /corte/.test(telaLogin));

      console.log('\n── 14. uma sessao por pessoa (LOGIN-PESSOAL fase 3) ──');
      /* Entrar em outro aparelho derruba o anterior; o derrubado vai ao PIN
         dizendo a hora; o novo avisa uma vez. So quem tem a marca "mais de um
         aparelho" (varios_aparelhos, 901, so o Admin Geral) fica nos dois. */
      const loginCom = async (id, pin, cookie) => {
        const r = await fetch(base + '/api/auth/login', { method:'POST',
          headers: Object.assign({ 'content-type':'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify({ id, pin }) });
        return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie') || '' };
      };
      ok('a marca "mais de um aparelho" mora no cadastro, no fim (§17)',
         db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().map(c => c.name).pop() === 'varios_aparelhos');
      const PEDRO = pessoa('Pedro', '313131', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0, varios_aparelhos=0 WHERE id=?').run(PEDRO);
      const D7 = RELOGIO.somarDias(DESDE.slice(0, 10), 40);
      em(D7, '09:00:00');
      let rA = await loginCom(PEDRO, '313131');
      eq('o primeiro aparelho entra sem aviso (ninguem derrubado)', rA.body.derrubou, 0);
      const cPA = sess(rA.cookie);
      em(D7, '09:12:30');
      let rB = await loginCom(PEDRO, '313131');
      eq('entrar no segundo aparelho derruba o primeiro, e a resposta diz quantos', rB.body.derrubou, 1);
      const cPB = sess(rB.cookie);
      let eA = await eu(cPA);
      eq('o primeiro aparelho deixa de valer', eA.logado, false);
      eq('   dizendo que foi outro aparelho', eA.sessao_caiu, 'outro_aparelho');
      eq('   e a hora em que caiu', eA.caiu_em, '09:12');
      eq('   e a linha fecha como "outro_aparelho"', linha(cPA).como_saiu, 'outro_aparelho');
      eq('   marcada como derrubada', linha(cPA).derrubada, 1);
      ok('   com o evento', !!db.prepare("SELECT 1 FROM sessao_evento WHERE sessao_id=? AND tipo='outro_aparelho'").get(linha(cPA).id));
      eq('o segundo aparelho vale', (await eu(cPB)).logado, true);
      q = await fetch(base + '/api/coisa', { headers:{ cookie:cPA } });
      let jA = await q.json();
      eq('a API do aparelho derrubado e 401', q.status, 401);
      ok('   com o motivo e a hora', jA.sessao_caiu === 'outro_aparelho' && jA.caiu_em === '09:12', JSON.stringify(jA));
      const antesA = escritas;
      eq('o bipe no aparelho derrubado e 401', await acao(cPA), 401);
      eq('   e nao grava', escritas, antesA);
      q = await fetch(base + '/painel', { headers:{ cookie:cPA }, redirect:'manual' });
      ok('a tela do aparelho derrubado manda ao PIN com o motivo e a hora', q.status === 302 && /\/login\?r=%2Fpainel&caiu=outro_aparelho&as=09%3A12$/.test(q.headers.get('location') || ''), q.status + ' ' + q.headers.get('location'));
      q = await fetch(base + '/sobmedida/corte', { headers:{ cookie:cPA }, redirect:'manual' });
      ok('   no sob medida tambem', q.status === 302 && /caiu=outro_aparelho&as=09%3A12$/.test(q.headers.get('location') || ''), q.status + ' ' + q.headers.get('location'));

      /* o proprio aparelho nao conta como "outro" */
      em(D7, '09:20:00');
      let rC = await loginCom(PEDRO, '313131', cPB);
      eq('entrar de novo no MESMO aparelho nao conta como outro aparelho', rC.body.derrubou, 0);
      const cPC = sess(rC.cookie);
      eq('   e a sessao antiga desse aparelho fecha calada (sem o motivo de outro aparelho)', linha(cPB).como_saiu, 'novo_login');
      eq('   e nao volta a valer', (await eu(cPB)).logado, false);
      eq('   sem dizer "outro aparelho" a quem guardou o cookie', (await eu(cPB)).sessao_caiu, null);
      eq('   e a sessao nova vale', (await eu(cPC)).logado, true);

      /* outra pessoa entra no tablet onde o Pedro estava */
      const LIA = pessoa('Lia', '424242', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0, varios_aparelhos=0 WHERE id=?').run(LIA);
      em(D7, '09:25:00');
      eq('a Lia entra no tablet onde o Pedro estava: ninguem DELA foi derrubado', (await loginCom(LIA, '424242', cPC)).body.derrubou, 0);
      eq('   e a sessao do Pedro naquele tablet fecha calada', linha(cPC).como_saiu, 'novo_login');
      em(D7, '09:26:00');
      eq('quando o Pedro entra em outro tablet, nao ha aviso falso de "outro aparelho"', (await loginCom(PEDRO, '313131')).body.derrubou, 0);

      /* a sessao que ja tinha caido pela fase 2 nao conta */
      em(D7, '10:00:00');
      const cPX = sess((await loginCom(PEDRO, '313131')).cookie);
      em(D7, '10:20:00');
      eq('a sessao esquecida ha 20 minutos (ja caida por falta de uso) nao conta como outro aparelho', (await loginCom(PEDRO, '313131')).body.derrubou, 0);
      eq('   e fecha pelo motivo dela', linha(cPX).como_saiu, 'inativo');

      /* o "Sair" passa a invalidar o cookie */
      em(D7, '11:00:00');
      const cSair = sess((await loginCom(PEDRO, '313131')).cookie);
      await fetch(base + '/api/auth/logout', { method:'POST', headers:{ cookie:cSair } });
      let eS = await eu(cSair);
      eq('depois do "Sair", o cookie guardado nao vale mais', eS.logado, false);
      eq('   e nao diz que foi derrubado', eS.sessao_caiu, null);
      eq('   a linha fecha como "logout"', linha(cSair).como_saiu, 'logout');

      /* a exceção: mais de um aparelho */
      const LU = pessoa('Lu', '525252', 'admin'); db.prepare('UPDATE usuarios SET pin_curto=0, varios_aparelhos=1 WHERE id=?').run(LU);
      em(D7, '12:00:00');
      const cL1 = sess((await loginCom(LU, '525252')).cookie);
      em(D7, '12:05:00');
      const rL2 = await loginCom(LU, '525252');
      eq('quem tem a marca "mais de um aparelho" nao derruba ninguem', rL2.body.derrubou, 0);
      eq('   e os dois aparelhos valem', (await eu(cL1)).logado && (await eu(sess(rL2.cookie))).logado, true);
      em(D7, '12:06:00');
      eq('   mas entrar de novo no MESMO aparelho fecha a sessao antiga dele', ((await loginCom(LU, '525252', cL1)), linha(cL1).como_saiu), 'novo_login');
      eq('   e as outras regras continuam: 15 minutos sem uso derrubam', (em(D7, '12:21:01'), (await eu(sess(rL2.cookie))).logado), false);

      /* a troca de PIN continua derrubando todos */
      em(D7, '13:00:00');
      const cT1 = sess((await loginCom(LU, '525252')).cookie);
      const cT2 = sess((await loginCom(LU, '525252')).cookie);
      const tp = await fetch(base + '/api/auth/trocar-pin', { method:'POST', headers:{ cookie:cT2, 'content-type':'application/json' }, body: JSON.stringify({ atual:'525252', novo:'626262' }) });
      eq('a troca de PIN continua funcionando', tp.status, 200);
      eq('   e continua derrubando os outros aparelhos, mesmo com a marca', (await eu(cT1)).logado, false);
      eq('   com o motivo dela', (await eu(cT1)).sessao_caiu, 'troca_pin');

      /* ③ REVISÃO: o deploy da fase 3 nao derruba ninguem. Ate a fase 2 entrar
         num aparelho nao fechava as outras linhas, e cada pessoa tem linhas
         velhas abertas de tablets onde ela ja nem esta; antes do primeiro corte
         depois da fase 2 elas ainda "valem". Elas nao contam como outro
         aparelho: ficam ate cair pelo corte, e ai fecham com o motivo delas. */
      const RITA = pessoa('Rita', '616161', 'painel'); db.prepare('UPDATE usuarios SET pin_curto=0, varios_aparelhos=0 WHERE id=?').run(RITA);
      const UMDESDE = cfg('sessao_um_desde');
      ok('o deploy da fase 3 grava, uma vez, desde quando ela vale', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(UMDESDE || ''), UMDESDE);
      const velha = (dia) => db.prepare("INSERT INTO sessao (usuario_id,usuario_nome,entrou_em) VALUES (?,?,?)").run(RITA, 'Rita', RELOGIO.somarDias(UMDESDE.slice(0, 10), dia) + ' 08:00:00').lastInsertRowid;
      const v1 = velha(-29), v2 = velha(-17);
      const corpoV = Buffer.from(JSON.stringify({ id:RITA, s:Number(v2) })).toString('base64');
      const cVelha = 'sess=' + encodeURIComponent(corpoV + '.' + crypto.createHmac('sha256', SEG12).update(corpoV).digest('hex').slice(0, 32));
      const corteF3 = (UMDESDE.slice(11) < '05:00:00' ? UMDESDE.slice(0, 10) : RELOGIO.somarDias(UMDESDE.slice(0, 10), 1)) + ' 05:00:00';
      RELOGIO.fixar(UMDESDE > DESDE ? UMDESDE : DESDE);
      let rR = await loginCom(RITA, '616161');
      eq('no dia do deploy, as sessoes de antes NAO contam como outro aparelho', rR.body.derrubou, 0);
      ok('   e nenhuma fecha como outro aparelho', !db.prepare("SELECT 1 FROM sessao WHERE id IN (?,?) AND como_saiu='outro_aparelho'").get(v1, v2));
      eq('   o tablet que ainda usava uma delas nao cai na hora do deploy', (await eu(cVelha)).logado, true);
      RELOGIO.fixar(corteF3.slice(0, 11) + '05:00:01');
      rR = await loginCom(RITA, '616161', sess(rR.cookie));
      eq('depois do corte, entrar de novo nao avisa', rR.body.derrubou, 0);
      eq('   e as de antes fecham pelo corte, com o motivo delas', db.prepare('SELECT como_saiu c FROM sessao WHERE id=?').get(v1).c, 'corte_diario');
      eq('   o tablet de antes vai ao PIN pelo corte, e nao por outro aparelho', (await eu(cVelha)).sessao_caiu, 'corte_diario');
      /* ③ REVISAO, 2a rodada: quem tem as duas marcas de "nao cai" nunca cai pela
         fase 2 — a sessao de antes do deploy dela so tem graca ate o primeiro
         corte; depois conta como outro aparelho, como qualquer outra. */
      const MARC = pessoa('Marcos', '717171', 'painel');
      db.prepare('UPDATE usuarios SET pin_curto=0, varios_aparelhos=0, sessao_sem_corte=1, sessao_sem_inativo=1 WHERE id=?').run(MARC);
      const vm = db.prepare("INSERT INTO sessao (usuario_id,usuario_nome,entrou_em) VALUES (?,?,?)").run(MARC, 'Marcos', RELOGIO.somarDias(UMDESDE.slice(0, 10), -10) + ' 08:00:00').lastInsertRowid;
      RELOGIO.fixar(UMDESDE > DESDE ? UMDESDE : DESDE);
      let rM = await loginCom(MARC, '717171');
      eq('com as duas marcas, no dia do deploy a sessao de antes tambem nao conta', rM.body.derrubou, 0);
      RELOGIO.fixar(corteF3.slice(0, 11) + '05:00:01');
      rM = await loginCom(MARC, '717171', sess(rM.cookie));
      eq('   mas depois do primeiro corte ela conta como outro aparelho (nao fica aberta para sempre)', rM.body.derrubou, 1);
      eq('   e fecha como outro aparelho', db.prepare('SELECT como_saiu c FROM sessao WHERE id=?').get(vm).c, 'outro_aparelho');

      /* a tela */
      const telaL = fs.readFileSync(path.join(__dirname, 'public', 'login.html'), 'utf8');
      const avisoL = fs.readFileSync(path.join(__dirname, 'public', 'sessao_aviso.js'), 'utf8');
      ok('a tela de PIN diz que o login foi conectado a outro terminal, com a hora', /conectado a outro terminal/.test(telaL) && /q\.get\('as'\)/.test(telaL));
      ok('   e manda avisar e trocar o PIN', /troque seu PIN/.test(telaL));
      ok('   e a hora so passa se for HH:MM (nada mais entra na frase)', /\^\\d\{2\}:\\d\{2\}\$/.test(telaL) || /\^\[0-2\]\\d:\[0-5\]\\d\$/.test(telaL));
      ok('o aparelho novo avisa que o outro foi desconectado', /estava aberto em outro aparelho/.test(telaL) && /derrubou/.test(telaL));
      ok('   e quem entrou com o PIN de 4 ve o aviso depois da troca (③ REVISAO)', /derrubouAntes=r\.j\.derrubou>0/.test(telaL) && /derrubouAntes \? avisarDerrubou/.test(telaL));
      ok('   o login vai uma vez so: o Enter no meio dos 120 ms nao manda de novo (③ REVISAO)', /if\(entrando\) return; entrando=true;/.test(telaL));
      ok('   e a rede pendurada nao trava a tela: o login desiste em 15 s e solta o envio (③ REVISAO)', /ctl\.abort\(\); \},15000\)/.test(telaL) && /clearTimeout\(prazo\); entrando=false;/.test(telaL));
      ok('   a graca das sessoes de antes do deploy olha o corte que vale (com a hora antiga)', /const cv=corteVigente\(agora\), graca=!cv\|\|cv<=UM_DESDE;/.test(fs.readFileSync(path.join(__dirname, 'auth.js'), 'utf8')));
      ok('   o Continuar e um botao de verdade, com o foco', /createElement\('button'\)[^\n]*id='continuar'/.test(telaL) && /b\.focus\(\)/.test(telaL));
      ok('o aviso da tela leva a hora ate o PIN', /caiu_em/.test(avisoL) && /&as=/.test(avisoL));
      ok('a 901 tem a caixinha "mais de um aparelho", travada para quem nao e Admin Geral', /pVarios[^\n]*SOU_AG/.test(fs.readFileSync(path.join(__dirname, 'views', 'acessos.html'), 'utf8')));
    } finally {
      RELOGIO.fixar(null);
    }
  } finally {
    srv.close();
  }
}

main().catch(e => { falhas++; console.log('  FALHOU — o teste estourou: ' + (e && e.stack || e)); })
  .finally(() => {
    Date.now = agoraReal;
    db.close(); fs.rmSync(tmp, { recursive:true, force:true });
    if(!segredoExistia) try{ fs.unlinkSync(SEGREDO); }catch(e){}
    console.log('\n' + (n - falhas) + ' ok, ' + falhas + ' falha(s)\n');
    process.exit(falhas ? 1 : 0);
  });
