#!/usr/bin/env node
/* teste_embalagem_coletas.js — o vermelho da 102 na ordem das coletas da 201
 * (spec EMBALAGEM-ORDEM-DAS-COLETAS, 18/12/2026).
 *
 *   node teste_embalagem_coletas.js
 *
 * O que estes casos travam:
 * - R-EOC-01: os grupos na ordem da 201 — atrasada → coletas de hoje pelo
 *   horário → coleta sem horário → agência → próxima saída;
 * - R-EOC-02: o livre cobre os grupos de cima para baixo, e o SKU aparece onde a
 *   falta dele começa;
 * - R-EOC-03: as peças aqui vão para o grupo de cima primeiro; a que sobra desce
 *   para a Reposição;
 * - R-EOC-04: dentro do grupo, mais vendas paradas primeiro;
 * - R-EOC-06: a conta não muda — o total para embalar é o mesmo da lista por SKU;
 * - P1: a coleta cuja janela passou fica no lugar dela, marcada.
 */
const Database = require('better-sqlite3');
const fs = require('fs'), os = require('os'), path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-embcol-'));
process.env.PCP_DIR = tmp;

let falhas = 0, casos = 0;
const ok = (n, c, extra) => { casos++;
  if(c) console.log('  ok  ' + casos + ' — ' + n);
  else { falhas++; console.log('  FALHOU ' + casos + ' — ' + n + (extra ? '\n         ' + extra : '')); } };
const eq = (n, a, e) => ok(n, JSON.stringify(a) === JSON.stringify(e), 'esperado ' + JSON.stringify(e) + ', veio ' + JSON.stringify(a));

const db = new Database(path.join(tmp, 't.db'));
const RELOGIO = require('./relogio');
const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
const ontem = db.prepare("SELECT date('now','localtime','-1 day') d").get().d;
RELOGIO.fixar(hoje + ' 08:00');

const rotas = {};
const app = { get:(p,...h)=>{ rotas['GET '+p]=h[h.length-1]; }, post:(p,...h)=>{ rotas['POST '+p]=h[h.length-1]; },
  delete:(p,...h)=>{ rotas['DELETE '+p]=h[h.length-1]; }, use:()=>{},
  locals:{ acesso:{ auditar(){}, podePermissao(){ return true; } } } };
db.exec(`CREATE TABLE IF NOT EXISTS modelo (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, nome TEXT,
    exige_medida INTEGER DEFAULT 1, sob_medida INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS skus (codigo TEXT PRIMARY KEY, descricao TEXT DEFAULT '', cor TEXT DEFAULT '',
    estoque INTEGER DEFAULT 0, alvo INTEGER DEFAULT 0, modelo_id INTEGER,
    largura_cm INTEGER, altura_cm INTEGER, cor_codigo TEXT, tecido_codigo TEXT, ativo INTEGER DEFAULT 1);
  CREATE TABLE IF NOT EXISTS cor (codigo TEXT PRIMARY KEY, nome TEXT); CREATE TABLE IF NOT EXISTS tecido (codigo TEXT PRIMARY KEY, nome TEXT);
  CREATE TABLE IF NOT EXISTS fila (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT,
    modo TEXT DEFAULT 'hoje', situacao TEXT DEFAULT 'aguardando',
    revisado_em TEXT DEFAULT (datetime('now','localtime')), embalado_em TEXT,
    data TEXT DEFAULT (date('now','localtime')), teste INTEGER DEFAULT 0, revisao_id INTEGER);
  CREATE TABLE IF NOT EXISTS producao (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, qtd INTEGER,
    produzido INTEGER DEFAULT 0, data TEXT DEFAULT (date('now','localtime')),
    origem TEXT DEFAULT 'manual', urgente INTEGER DEFAULT 0, teste INTEGER DEFAULT 0);
  INSERT INTO modelo (id,nome) VALUES (1,'Rolô');`);
const ESTOQUE = { MEL:0, OLIVA:1, CINZA:2, BEGE:0, BRANCO:0, VERDE:0, AZUL:0, ROSA:0, LILAS:0, OURO:0, PRATA:0 };
for(const [c, e] of Object.entries(ESTOQUE))
  db.prepare('INSERT INTO skus (codigo,cor,estoque,modelo_id,largura_cm,altura_cm) VALUES (?,?,?,1,140,140)').run(c, c, e);
require('./estoque_dominio').garantirSchema(db);
require('./exp_route')(app, db);
require('./baixa_dominio').garantirSchema(db);
require('./coleta_horario_route')(app, db);
require('./mont_route')(app, db);
const H = require('./coleta_horario'), P = require('./prioridade_dia'), EP = require('./embalagem_prioridade');
const ANA = { id:1, nome:'Ana' };

H.lancar(db, hoje, { coletas:[{ inicio:'10:15', fim:'11:30' }, { inicio:'15:00', fim:'16:30' }] }, ANA, 'tela');
const col = H.dia(db, hoje).coletas;
const c1 = col.find(c => c.inicio === '10:15').id, c2 = col.find(c => c.inicio === '15:00').id;
const ate = P.proximaSaida(db);

let k = 0;
const venda = (sku, o) => { k++;
  return db.prepare(`INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id)
      VALUES (?,?,?,?,?,'pendente',?,?,?,?)`)
    .run(sku, 'Cli' + k, String(9000 + k), 'P' + k, JSON.stringify(['P' + k]), hoje,
      o.desp === undefined ? hoje : o.desp, o.mod || 'coleta', o.hor || null).lastInsertRowid; };
const vendas = (sku, n, o) => { for(let i = 0; i < n; i++) venda(sku, o); };
const fila = (sku, n) => { for(let i = 0; i < n; i++) db.prepare("INSERT INTO fila (codigo,modo) VALUES (?,'hoje')").run(sku); };

/* O dia (às 08:00; a coleta das 10:15 é a da vez):
   CINZA  livre 2 · 2 na das 10:15, 3 na das 15:00 · 5 aqui  → o livre cobre a das 10:15; 3 para a das 15:00; 2 sobram
   BEGE   livre 0 · 2 na das 10:15                 · 2 aqui  → 2 para a das 10:15
   BRANCO livre 0 · 5 na das 15:00                 · 5 aqui  → 5 para a das 15:00
   VERDE  livre 0 · 1 na das 10:15, 2 na das 15:00 · 1 aqui  → 1 para a das 10:15 (a das 15:00 sem peça aqui)
   AZUL   livre 0 · 1 na das 10:15, 1 na das 15:00 · 3 aqui  → 1 e 1; 1 sobra
   LILAS  coleta sem horário marcado               · 1 aqui
   ROSA   agência de hoje                          · 1 aqui
   OURO   atrasada (ontem)                         · 1 aqui
   PRATA  da próxima saída                         · 1 aqui */
vendas('CINZA', 2, { hor:c1 }); vendas('CINZA', 3, { hor:c2 }); fila('CINZA', 5);
vendas('BEGE', 2, { hor:c1 }); fila('BEGE', 2);
vendas('BRANCO', 5, { hor:c2 }); fila('BRANCO', 5);
vendas('VERDE', 1, { hor:c1 }); vendas('VERDE', 2, { hor:c2 }); fila('VERDE', 1);
vendas('AZUL', 1, { hor:c1 }); vendas('AZUL', 1, { hor:c2 }); fila('AZUL', 3);
venda('LILAS', {}); fila('LILAS', 1);
venda('ROSA', { mod:'agencia' }); fila('ROSA', 1);
venda('OURO', { desp:ontem }); fila('OURO', 1);
venda('PRATA', { desp:ate }); fila('PRATA', 1);
/* A mesma hora de revisão para todas: o desempate do grupo é "a revisada há
   mais tempo", e o relógio virando de segundo entre dois INSERTs trocava a
   ordem (o teste falhava uma vez em muitas). Empatadas, vale o código. */
db.prepare("UPDATE fila SET revisado_em=?").run(hoje + ' 07:00:00');

console.log('\n── 1. a ordem dos grupos é a da 201 (R-EOC-01) ──');
let p = EP.montar(db, { usuario_id:1 });
const G = p.dia.grupos;
eq('atrasada → 10:15 → 15:00 → sem horário → agência → próxima saída',
  G.map(g => g.tipo === 'coleta' ? 'coleta ' + g.inicio : g.tipo),
  ['atrasada', 'coleta 10:15', 'coleta 15:00', 'coleta_sem', 'agencia', 'proxima']);
const g1 = G[1], g2 = G[2];
ok('a das 10:15 é a da vez, e a janela não passou', g1.da_vez === true && g1.passou === false, JSON.stringify(g1));
eq('a próxima saída vem com a data', G[5].data, ate);

console.log('\n── 2. o livre e as peças aqui cobrem de cima para baixo (R-EOC-02 e 03) ──');
const lin = g => g.linhas.map(d => [d.codigo, d.paradas, d.para_embalar]);
eq('10:15: BEGE (2), AZUL (1), VERDE (1) — e a CINZA não, o livre cobriu', lin(g1), [['BEGE', 2, 2], ['AZUL', 1, 1], ['VERDE', 1, 1]]);
eq('15:00: BRANCO (5), CINZA (3), AZUL (1) — mais paradas primeiro (R-EOC-04)', lin(g2), [['BRANCO', 5, 5], ['CINZA', 3, 3], ['AZUL', 1, 1]]);
ok('VERDE não aparece na das 15:00: a única peça aqui foi para a das 10:15', !g2.linhas.some(d => d.codigo === 'VERDE'));
eq('a sobra da CINZA (2) e da AZUL (1) desce para a Reposição',
  p.reposicao.filter(x => ['CINZA', 'AZUL'].includes(x.codigo)).map(x => [x.codigo, x.aqui]).sort(), [['AZUL', 1], ['CINZA', 2]]);
eq('os quadradinhos do grupo são o que embalar nele', g2.linhas.find(d => d.codigo === 'CINZA').quadros, { amarelo:3, listrado:0 });
eq('a venda de hoje do grupo conta como de hoje', [g2.linhas[0].paradas_hoje, g2.linhas[0].paradas_proxima], [5, 0]);
const gp = G[5].linhas[0];
eq('a da próxima saída conta como da próxima', [gp.codigo, gp.paradas_hoje, gp.paradas_proxima, gp.para_proxima], ['PRATA', 0, 1, 1]);

console.log('\n── 3. a conta não muda (R-EOC-06) ──');
const somaG = G.reduce((s, g) => s + g.faltam_embalar, 0);
eq('a soma dos grupos é o "faltam embalar" do topo', somaG, p.dia.faltam_embalar);
eq('…que é a soma da lista por SKU', p.dia.linhas.reduce((s, d) => s + d.para_embalar, 0), p.dia.faltam_embalar);
eq('…e o número de antes: 1+2+3+5+1+2+1+1+1 = 17', p.dia.faltam_embalar, 17);
eq('cada grupo diz o que embalar nele', G.map(g => g.faltam_embalar), [1, 4, 9, 1, 1, 1]);
eq('a lista por SKU (o aviso do bipe) na ordem do primeiro grupo de cada um',
  p.dia.linhas.map(d => d.codigo), ['OURO', 'BEGE', 'AZUL', 'VERDE', 'BRANCO', 'CINZA', 'LILAS', 'ROSA', 'PRATA']);
const Cz = p.dia.linhas.find(d => d.codigo === 'CINZA');
eq('a linha da CINZA continua com a falta inteira dela', [Cz.paradas, Cz.para_embalar, Cz.grupo], [3, 3, 'coleta:' + c2]);

console.log('\n── 3-B. a venda sem data lida pega a peça livre primeiro, como no bipe da 201 (③ REVISÃO) ──');
/* OLIVA: livre 1 · 1 venda sem data (agência) e 1 da coleta das 10:15 · 1 aqui.
   O bipe da 201 (`ORDEM_BIPE`, despachar_em vazio primeiro) imprime a sem data
   e gasta a peça livre: quem fica sem peça é a das 10:15. */
venda('OLIVA', { desp:null, mod:'agencia' }); venda('OLIVA', { hor:c1 }); fila('OLIVA', 1);
p = EP.montar(db, { usuario_id:1 });
const gOl = p.dia.grupos.filter(g => g.linhas.some(d => d.codigo === 'OLIVA')).map(g => g.chave);
eq('a OLIVA vai para a coleta das 10:15, e não para a agência', gOl, ['coleta:' + c1]);
eq('o total sobe 1 (18)', p.dia.faltam_embalar, 18);

console.log('\n── 3-C. sem a divisão, o grupo é "hoje", e não o da agência nem o da atrasada ──');
const orig = P.pedidoPorGrupo;
P.pedidoPorGrupo = () => { throw new Error('teste'); };
p = EP.montar(db, { usuario_id:1 });
P.pedidoPorGrupo = orig;
eq('com a conta falhando: hoje e a próxima saída', p.dia.grupos.map(g => g.tipo), ['hoje', 'proxima']);
eq('…e o total é o mesmo', p.dia.faltam_embalar, 18);

console.log('\n── 4. a coleta cuja janela passou fica no lugar, marcada (P1) ──');
RELOGIO.fixar(hoje + ' 12:00');
p = EP.montar(db, { usuario_id:1 });
const g1b = p.dia.grupos.find(g => g.chave === 'coleta:' + c1);
ok('às 12:00 a das 10:15 passou e continua acima da das 15:00',
  g1b && g1b.passou === true && p.dia.grupos.indexOf(g1b) < p.dia.grupos.findIndex(g => g.chave === 'coleta:' + c2), JSON.stringify(p.dia.grupos.map(g => [g.chave, g.passou])));

console.log('\n── 5. um dia sem coleta lançada: tudo de coleta é "sem horário" ──');
db.prepare('UPDATE lote SET horario_id=NULL').run();
p = EP.montar(db, { usuario_id:1 });
const sem = p.dia.grupos.find(g => g.tipo === 'coleta_sem');
eq('BRANCO (5), CINZA (3), VERDE (3)… num grupo só, mais paradas primeiro', sem && sem.linhas.slice(0, 3).map(d => [d.codigo, d.paradas]), [['BRANCO', 5], ['CINZA', 3], ['VERDE', 3]]);
eq('e o total continua 18', p.dia.faltam_embalar, 18);

console.log('\n── 5-B. a peça com outra pessoa não some do desenho (③ REVISÃO, rodada 2) ──');
/* MEL: 1 venda na das 10:15 e 1 na das 15:00 · 1 aqui e 1 reservada pelo Rui. */
venda('MEL', { hor:c1 }); venda('MEL', { hor:c2 });
fila('MEL', 2);
const filaMel = db.prepare("SELECT id FROM fila WHERE codigo='MEL' ORDER BY id DESC").get().id;
require('./embalagem_reserva').garantirSchema && require('./embalagem_reserva').garantirSchema(db);
db.prepare("INSERT INTO embalagem_reserva (fila_id,codigo,usuario_id,usuario_nome,ultimo_bipe) VALUES (?,?,?,?,datetime('now','localtime'))").run(filaMel, 'MEL', 2, 'Rui');
p = EP.montar(db, { usuario_id:1 });
const mel = p.dia.grupos.flatMap(g => g.linhas.filter(d => d.codigo === 'MEL'));
eq('a MEL aparece uma vez (a peça aqui cobre a das 10:15)…', mel.map(d => d.para_embalar), [1]);
eq('…e o quadradinho listrado da peça do Rui continua nela', mel[0] && mel[0].quadros, { amarelo:1, listrado:1 });

console.log('\n── 6. o texto da tela: o topo e os títulos (testador de tela) ──');
{
  const html = fs.readFileSync(path.join(__dirname, 'public', 'montagem.html'), 'utf8');
  const fn = nome => { const i = html.indexOf('function ' + nome + '('); let d = 0, j = html.indexOf('{', i);
    for(; j < html.length; j++){ if(html[j] === '{') d++; else if(html[j] === '}' && !--d) break; } return html.slice(i, j + 1); };
  const T = new Function('esc', 'proxRot', 'plural', fn('tituloGrupo') + fn('paraGrupo') + fn('topoGrupos') + 'return { tituloGrupo, paraGrupo, topoGrupos };')(
    x => String(x), () => 'amanhã', (n, a, b) => n + ' ' + (n === 1 ? a : b));
  const at = { tipo:'atrasada', faltam_embalar:1 }, co = { tipo:'coleta', inicio:'10:15', fim:'11:30', faltam_embalar:4, da_vez:true },
        px = { tipo:'proxima', rotulo:'seg 21/12', faltam_embalar:3 };
  const sem = h => String(h).replace(/<[^>]+>/g, '');
  eq('o topo diz o grupo de cima, com o plural certo', sem(T.topoGrupos([at, co, px], 3)), ' · 1 atrasada · 3 para seg 21/12');
  eq('com uma coleta só, o topo também diz a coleta', sem(T.topoGrupos([co], 0)), ' · 4 para a coleta das 10:15');
  eq('só a próxima saída: o topo diz uma vez', sem(T.topoGrupos([px], 3)), ' · 3 para seg 21/12');
  ok('a próxima saída tem título com nome', /Próxima saída/.test(sem(T.tituloGrupo(px, {}))), T.tituloGrupo(px, {}));
}

console.log('\n── 7. a atrasada é a mesma da 201 (fila_dia.ATRASADA, R-SEQ-05, 29/12/2026) ──');
{
  const anterior = P.saidaAnterior(db), antesDela = P.addDias(anterior, -1);
  const hOntem = db.prepare("INSERT INTO saida_horario (data,tipo,ordem,inicio,fim) VALUES (?,'coleta',1,'10:00','11:00')").run(ontem).lastInsertRowid;
  for(const c of ['ROXO','LARANJA','VINHO','CREME','GRAFITE','AREIA'])
    db.prepare('INSERT INTO skus (codigo,cor,estoque,modelo_id,largura_cm,altura_cm) VALUES (?,?,0,1,140,140)').run(c, c);
  const v = (sku, o) => { k++;
    db.prepare(`INSERT INTO lote (codigo,buyer,nf,packId,codes,estagio,data,despachar_em,modalidade,horario_id)
        VALUES (?,?,?,?,?,'pendente',?,?,?,?)`).run(sku, 'Cli' + k, String(9000 + k), 'P' + k, JSON.stringify(['P' + k]),
        o.data || hoje, o.desp || null, o.mod || 'coleta', o.hor || null); };
  v('ROXO',    { hor:hOntem });                  // coleta de ontem, sem data → atrasada
  v('LARANJA', { data:antesDela });              // sem coleta, sem data, subiu antes da última coleta → atrasada
  v('VINHO',   {});                              // sem coleta, sem data, subiu hoje → coleta sem horário
  v('CREME',   { hor:c1, desp:ontem });          // marcada na coleta de hoje, prazo vencido → é da coleta
  v('GRAFITE', { mod:'agencia', data:antesDela });// agência sem data antiga → agência (só pela data)
  v('AREIA',   { mod:'agencia', desp:ontem });   // agência de prazo vencido → atrasada
  const PG = P.pedidoPorGrupo(db);
  const onde = c => [...(PG.porSku.get(c) || new Map()).keys()];
  eq('coleta de dia anterior sem data vai para a atrasada, como na 201', onde('ROXO'), ['atrasada']);
  eq('sem coleta e sem data, subida antes da última coleta: atrasada', onde('LARANJA'), ['atrasada']);
  eq('sem coleta e sem data, subida hoje: coleta sem horário', onde('VINHO'), ['coleta_sem']);
  eq('marcada numa coleta de hoje, de prazo vencido, é dessa coleta', onde('CREME'), ['coleta:' + c1]);
  eq('a agência sem data continua na agência (só a data a atrasa)', onde('GRAFITE'), ['agencia']);
  eq('a agência de prazo vencido é atrasada', onde('AREIA'), ['atrasada']);
  const ped = P.pedido(db);
  for(const c of ['ROXO','LARANJA','VINHO','CREME','GRAFITE','AREIA'])
    eq('a conta não muda: ' + c + ' soma o pedido de hoje', [...PG.porSku.get(c).values()].reduce((a, b) => a + b, 0), ped.get(c).hoje);
  /* a 201 diz o mesmo: o grupo de cada venda bate com o ATRASADA da fila */
  const F = require('./fila_dia');
  const atr = db.prepare(`SELECT codigo FROM lote WHERE codigo IN ('ROXO','LARANJA','VINHO','CREME','GRAFITE','AREIA')
      AND ${F.ATRASADA('', anterior)} ORDER BY codigo`).all().map(r => r.codigo);
  eq('as atrasadas da 102 são as atrasadas da 201', atr, ['AREIA','LARANJA','ROXO']);
  /* o título do grupo não pode dizer "prazo do ML" para a venda sem data (③ REVISÃO) */
  for(const f of ['public/montagem.html', 'public/grupo_titulo.js'])
    ok('o título da atrasada em ' + f + ' diz que a saída passou, e não o prazo do ML',
      !/Atrasada — o prazo do ML/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')) &&
      /Atrasada — a saída já passou/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
}

console.log('\n' + (falhas ? 'FALHARAM ' + falhas + ' de ' + casos : 'todos os ' + casos + ' casos passaram'));
process.exit(falhas ? 1 : 0);
