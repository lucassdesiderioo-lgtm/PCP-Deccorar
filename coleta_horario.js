/* coleta_horario.js — DONO ÚNICO dos horários de saída (spec HORARIOS-DE-COLETA,
 * fases 1 e 2, 05/11/2026).
 *
 * Responde três perguntas:
 *   - que saídas tem um dia (as coletas do caminhão do ML e a agência), com a
 *     janela e o corte ("vendido até");
 *   - para qual saída é a venda que entrou no PDF (`marcavel`, usado pelo upload);
 *   - quanto falta para a próxima coleta e quantas caixas dela faltam (`status`).
 *
 * Regras (cartões R-HCO no docs/regras/carregamento.md):
 *   - o horário é da DATA, e não do dia da semana: o ML muda durante a semana
 *     (R-HCO-01). A agência sem horário lançado continua no `config` de sempre;
 *   - de 0 a 3 coletas por dia, janela início < fim, corte opcional e no máximo
 *     no início (R-HCO-02); a Coleta 1 é a mais cedo;
 *   - lançar de novo substitui, e o antes e o depois ficam na história, com
 *     quem e por onde (R-HCO-03). A coleta corrigida mantém o id: as caixas
 *     marcadas continuam ligadas a ela. A coleta tirada fica com `removido_em`,
 *     e as caixas dela passam a contar como "sem coleta marcada";
 *   - vazio não é "sem coleta": "sem coleta" é uma marcação (R-HCO-04);
 *   - campo `corte` AUSENTE preserva o que está gravado; a janela mudada sem
 *     corte novo deixa o corte "a conferir" (R-HCO-07). Vazio de propósito apaga;
 *   - dia que já passou não se edita (R-HCO-08).
 *
 * Fase 3 (§12 da spec, 05/11/2026):
 *   - a semana nasce copiada da anterior como RASCUNHO, só nos dias vazios, no
 *     primeiro pedido de segunda a sábado (`garantirSemana`, sem cron); o
 *     "sem coleta" (o feriado) é da data e não se copia (R-HCO-12);
 *   - o rascunho NÃO vale: a faixa, a agência e a saída do upload o ignoram
 *     (R-HCO-13). Lançar o dia, conferir o dia ou confirmar a semana o tira;
 *   - o primeiro upload do dia confere ("certo" ou "mudou", `conferir`); a
 *     saída do upload só vale com o dia conferido (R-HCO-14). O "mudou" de
 *     quem não corrige não trava nada: o PDF sobe sem saída, e quem corrige
 *     recebe a tarefa até lançar o dia (R-HCO-15);
 *   - "sem coleta" ganha motivo: feriado (com o nome) ou outro (R-HCO-16).
 *
 * O relógio é o `relogio.js` (em produção, só o relógio do servidor).
 */
const R = require('./relogio');

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_COLETAS = 3;

function garantirSchema(db){
  db.exec(`CREATE TABLE IF NOT EXISTS saida_horario (
      id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, tipo TEXT NOT NULL,
      ordem INTEGER NOT NULL, inicio TEXT, fim TEXT NOT NULL, corte TEXT,
      corte_conferir INTEGER DEFAULT 0, removido_em TEXT, origem TEXT,
      usuario_id INTEGER, usuario_nome TEXT,
      criado_em TEXT DEFAULT (datetime('now','localtime')), atualizado_em TEXT,
      rascunho INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS ix_saida_horario_data ON saida_horario(data);
    CREATE TABLE IF NOT EXISTS saida_dia (
      data TEXT PRIMARY KEY, sem_coleta INTEGER DEFAULT 0,
      usuario_id INTEGER, usuario_nome TEXT, em TEXT,
      motivo TEXT, motivo_texto TEXT,
      conferido_em TEXT, conferido_por_id INTEGER, conferido_por TEXT,
      mudou_em TEXT, mudou_por_id INTEGER, mudou_por TEXT);
    CREATE TABLE IF NOT EXISTS saida_horario_evento (
      id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, antes TEXT, depois TEXT,
      origem TEXT, usuario_id INTEGER, usuario_nome TEXT,
      em TEXT DEFAULT (datetime('now','localtime')), acao TEXT);
    CREATE TABLE IF NOT EXISTS saida_upload (
      arquivo TEXT PRIMARY KEY, horario_id INTEGER, usuario_id INTEGER, usuario_nome TEXT,
      em TEXT DEFAULT (datetime('now','localtime')), vendas TEXT, novas INTEGER, no_arquivo INTEGER, proprias TEXT);
    CREATE TABLE IF NOT EXISTS saida_semana (
      segunda TEXT PRIMARY KEY, copiada_em TEXT,
      confirmada_em TEXT, confirmada_por_id INTEGER, confirmada_por TEXT);`);
  /* o ALTER guardado do banco que já tinha as tabelas da fase 1 (§17) */
  const cols = t => db.prepare(`SELECT name FROM pragma_table_info('${t}')`).all().map(c => c.name);
  const add = (t, c, tipo) => { if(!cols(t).includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${tipo}`); };
  add('saida_horario', 'rascunho', 'INTEGER DEFAULT 0');
  ['motivo TEXT', 'motivo_texto TEXT', 'conferido_em TEXT', 'conferido_por_id INTEGER', 'conferido_por TEXT',
   'mudou_em TEXT', 'mudou_por_id INTEGER', 'mudou_por TEXT'].forEach(x => { const [c, t] = x.split(' '); add('saida_dia', c, t); });
  add('saida_horario_evento', 'acao', 'TEXT');
  /* a conta do arquivo (15/12/2026): as vendas que o PDF trazia (ids do lote,
     novas e repetidas), quantas eram novas e quantas o arquivo tinha */
  add('saida_upload', 'vendas', 'TEXT');
  add('saida_upload', 'novas', 'INTEGER');
  add('saida_upload', 'no_arquivo', 'INTEGER');
  /* as vendas que são DESTE PDF: as que ele deixou na saída dele (③ REVISÃO) */
  add('saida_upload', 'proprias', 'TEXT');
  db.exec('CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT);');
  /* Uma vez só: as coletas de hoje em diante ganham o corte calculado
     (R-SEQ-00). O dia que passou fica como estava. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seq_cortes_1'").get()){
      db.transaction(() => {
        regravarCortes(db, preparacao(db));
        db.prepare("INSERT INTO config (chave,valor) VALUES ('seq_cortes_1',datetime('now','localtime'))").run();
      })();
    }
  }catch(e){ console.log('[saidas] não regravei os cortes calculados: ' + e.message); }
}
const MOTIVOS = ['feriado', 'outro'];

function erro(msg){ const e = new Error(msg); e.status = 400; return e; }
const min = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };

/* ── O TEMPO DE PREPARAÇÃO (COLETA-EM-SEQUENCIA, R-SEQ-00, D8) ───────────
   O tempo que a fábrica combinou com o ML para preparar a coleta: o corte de
   cada coleta é o início da janela menos ele. É CADASTRO (config
   `preparacao_horas`), não número no código — o dono: "amanhã podemos mudar
   para 4". Horas inteiras ou meias, de 1 a 12. */
const PREP_PADRAO = 5;
function preparacao(db){
  try{
    const r = db.prepare("SELECT valor FROM config WHERE chave='preparacao_horas'").get();
    const n = r ? Number(String(r.valor).replace(',', '.')) : NaN;
    return Number.isFinite(n) && n >= 1 && n <= 12 ? n : PREP_PADRAO;
  }catch(e){ return PREP_PADRAO; }
}
/* O corte de uma janela que começa em `inicio`. Antes da meia-noite, é o
   mesmo horário do dia anterior (`vespera`). */
function corteDe(inicio, prep){
  let m = min(inicio) - Math.round(prep * 60);
  const vespera = m < 0;
  if(vespera) m += 24 * 60;
  return { corte: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), vespera };
}
/* Muda o tempo de preparação (`coleta.horario`, pela rota). Vale na hora para
   hoje e os dias seguintes: o corte gravado deles é refeito, e o dia que passou
   fica com o que tinha. A troca vai para a história dos horários. */
function mudarPreparacao(db, valor, pessoa){
  const txt = String(valor == null ? '' : valor).trim().replace(',', '.');
  const n = Number(txt);
  if(txt === '' || !Number.isFinite(n)) throw erro('O tempo de preparação tem que ser um número de horas.');
  if(n < 1 || n > 12) throw erro('O tempo de preparação vai de 1 a 12 horas.');
  if(Math.round(n * 2) !== n * 2) throw erro('O tempo de preparação é em horas inteiras ou meias (4 · 4,5 · 5).');
  const antes = preparacao(db);
  const pid = pessoa ? pessoa.id : null, pnome = pessoa ? pessoa.nome : null;
  db.transaction(() => {
    db.prepare("INSERT INTO config (chave,valor) VALUES ('preparacao_horas',?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor").run(String(n));
    regravarCortes(db, n);
    if(antes !== n)
      db.prepare("INSERT INTO saida_horario_evento (data,antes,depois,origem,usuario_id,usuario_nome,acao) VALUES (?,?,?,'tela',?,?,'preparacao')")
        .run(R.hoje(), JSON.stringify({ preparacao_horas:antes }), JSON.stringify({ preparacao_horas:n }), pid, pnome);
  })();
  return { preparacao_horas:n, antes };
}
/* Grava o corte calculado nas coletas de hoje em diante (a história do dia que
   passou não se mexe). */
function regravarCortes(db, prep){
  const up = db.prepare('UPDATE saida_horario SET corte=?, corte_conferir=0 WHERE id=?');
  db.prepare("SELECT id, inicio FROM saida_horario WHERE tipo='coleta' AND removido_em IS NULL AND inicio IS NOT NULL AND data>=?")
    .all(R.hoje()).forEach(r => up.run(corteDe(r.inicio, prep).corte, r.id));
}

/* O dia como a tela o lê. `lancado` diz se alguém lançou alguma coisa. */
function dia(db, data){
  const rows = db.prepare(`SELECT id,tipo,ordem,inicio,fim,corte,corte_conferir,rascunho FROM saida_horario
    WHERE data=? AND removido_em IS NULL ORDER BY tipo, ordem`).all(data);
  rows.forEach(r => { r.rascunho = r.rascunho ? 1 : 0; });
  /* O CORTE É CALCULADO (COLETA-EM-SEQUENCIA, R-SEQ-00): início da janela menos
     o tempo de preparação. Hoje e os dias seguintes leem o tempo de AGORA; o
     dia que passou fica com o corte gravado (é história). */
  const prep = data >= R.hoje() ? preparacao(db) : null;
  rows.forEach(r => {
    if(r.tipo !== 'coleta') return;
    if(prep != null && r.inicio){ const c = corteDe(r.inicio, prep); r.corte = c.corte; r.corte_vespera = c.vespera; r.corte_conferir = 0; }
    else r.corte_vespera = false;
  });
  const d = db.prepare('SELECT * FROM saida_dia WHERE data=?').get(data) || {};
  const coletas = rows.filter(r => r.tipo === 'coleta');
  const agencia = rows.find(r => r.tipo === 'agencia') || null;
  const sem = !!d.sem_coleta;
  const lancado = coletas.length > 0 || sem || !!agencia;
  const conferido = d.conferido_em ? { em:d.conferido_em, por_id:d.conferido_por_id, por:d.conferido_por } : null;
  const mudou = d.mudou_em ? { em:d.mudou_em, por_id:d.mudou_por_id, por:d.mudou_por } : null;
  return { data, coletas, agencia, sem_coleta: sem, preparacao_horas: prep,
    motivo: sem ? (d.motivo || null) : null, motivo_texto: sem ? (d.motivo_texto || null) : null,
    lancado, passado: data < R.hoje(),
    rascunho: rows.some(r => r.rascunho === 1),
    conferido, mudou,
    precisa_conferir: lancado && !conferido && !mudou };
}

/* Para a história: só o que se lê, sem id interno de linha removida. */
const retrato = x => ({ sem_coleta: x.sem_coleta, motivo: x.motivo || null, motivo_texto: x.motivo_texto || null,
  coletas: x.coletas.map(c => ({ ordem:c.ordem, inicio:c.inicio, fim:c.fim, corte:c.corte })),
  agencia: x.agencia ? { fim: x.agencia.fim } : null });

/* Lança (ou corrige) o dia. `corpo`:
     coletas    [{id?, inicio, fim, corte?}]  — ausente: as coletas não mudam
     agencia    {fim} | null                  — ausente: não muda; null tira
     sem_coleta true|false                    — ausente: não muda
     motivo     'feriado'|'outro'|null e motivo_texto — só com "sem coleta" (R-HCO-16)
   Lançar o dia tira o rascunho dele; lançar o dia de HOJE conta como a
   conferência do dia e fecha o "mudou" (R-HCO-14, R-HCO-15).
   `pessoa` = {id, nome}; `origem` = 'tela' | 'upload'. */
function lancar(db, data, corpo, pessoa, origem){
  corpo = corpo || {};
  if(!DATA.test(String(data || ''))) throw erro('Data inválida.');
  if(data < R.hoje()) throw erro('Esse dia já passou: o horário dele fica só como registro.');
  origem = origem === 'upload' ? 'upload' : 'tela';
  const tem = k => Object.prototype.hasOwnProperty.call(corpo, k);
  const antes = dia(db, data);

  let coletas = null;
  if(tem('coletas')){
    if(!Array.isArray(corpo.coletas)) throw erro('As coletas vieram num formato que não dá para ler.');
    if(corpo.coletas.length > MAX_COLETAS) throw erro('No máximo ' + MAX_COLETAS + ' coletas por dia.');
    coletas = corpo.coletas.map((c, i) => {
      c = c || {};
      const n = 'Coleta ' + (i + 1);
      if(!HM.test(String(c.inicio || '')) || !HM.test(String(c.fim || ''))) throw erro(n + ': a janela tem que ser HH:MM às HH:MM.');
      if(min(c.inicio) >= min(c.fim)) throw erro(n + ': o fim da janela tem que ser depois do início.');
      /* O corte não se digita desde a COLETA-EM-SEQUENCIA (R-SEQ-00): é o início
         menos o tempo de preparação. O campo `corte` que vier é ignorado. */
      const corte = corteDe(String(c.inicio), preparacao(db)).corte;
      const id = c.id == null || c.id === '' ? null : +c.id;
      if(id != null && !antes.coletas.some(x => x.id === id)) throw erro(n + ': essa coleta não é deste dia.');
      return { id, inicio:String(c.inicio), fim:String(c.fim), corte };
    }).sort((a, b) => min(a.inicio) - min(b.inicio));
    for(let i = 1; i < coletas.length; i++)
      if(coletas[i].inicio === coletas[i - 1].inicio) throw erro('Duas coletas começando no mesmo horário.');
  }
  let agencia;
  if(tem('agencia')){
    if(corpo.agencia == null) agencia = null;
    else {
      const f = String((corpo.agencia || {}).fim || '');
      if(!HM.test(f)) throw erro('Agência: o horário tem que ser HH:MM.');
      agencia = { fim:f };
    }
  }
  let sem;
  if(tem('sem_coleta')) sem = !!corpo.sem_coleta;
  const coletasFinal = coletas || antes.coletas;
  const semFinal = sem === undefined ? antes.sem_coleta : sem;
  if(semFinal && coletasFinal.length)
    throw erro('"Hoje não tem coleta" junto com uma coleta lançada: escolha um dos dois.');
  /* o motivo: ausente preserva; sem "sem coleta" ele não existe */
  let motivo = antes.motivo, motivoTexto = antes.motivo_texto;
  if(tem('motivo')){
    motivo = corpo.motivo == null || corpo.motivo === '' ? null : String(corpo.motivo);
    motivoTexto = String(corpo.motivo_texto == null ? '' : corpo.motivo_texto).trim().slice(0, 60) || null;
    if(motivo != null && !MOTIVOS.includes(motivo)) throw erro('Motivo: escolha Feriado ou Outro.');
    if(motivo != null && !semFinal) throw erro('O motivo é do dia sem coleta: marque "não tem coleta" junto.');
    if(motivo != null && !motivoTexto) throw erro(motivo === 'feriado' ? 'Diga o nome do feriado.' : 'Diga o motivo de não ter coleta.');
    if(motivo == null) motivoTexto = null;
  }
  if(!semFinal){ motivo = null; motivoTexto = null; }

  const pid = pessoa ? pessoa.id : null, pnome = pessoa ? pessoa.nome : null;
  db.transaction(() => {
    if(coletas){
      const ficam = new Set(coletas.filter(c => c.id != null).map(c => c.id));
      const rem = db.prepare("UPDATE saida_horario SET removido_em=datetime('now','localtime'), atualizado_em=datetime('now','localtime'), usuario_id=?, usuario_nome=?, origem=? WHERE id=?");
      antes.coletas.forEach(c => { if(!ficam.has(c.id)) rem.run(pid, pnome, origem, c.id); });
      coletas.forEach((c, i) => {
        const ordem = i + 1;
        if(c.id != null){
          const v = antes.coletas.find(x => x.id === c.id);
          const janelaMudou = v.inicio !== c.inicio || v.fim !== c.fim;
          const corte = c.corte, conferir = 0;
          if(v.ordem !== ordem || janelaMudou || corte !== v.corte || conferir !== v.corte_conferir)
            db.prepare(`UPDATE saida_horario SET ordem=?, inicio=?, fim=?, corte=?, corte_conferir=?, origem=?,
              usuario_id=?, usuario_nome=?, atualizado_em=datetime('now','localtime') WHERE id=?`)
              .run(ordem, c.inicio, c.fim, corte, conferir, origem, pid, pnome, c.id);
        } else {
          db.prepare(`INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,corte,corte_conferir,origem,usuario_id,usuario_nome,atualizado_em)
            VALUES (?,'coleta',?,?,?,?,0,?,?,?,datetime('now','localtime'))`)
            .run(data, ordem, c.inicio, c.fim, c.corte, origem, pid, pnome);
        }
      });
    }
    if(agencia !== undefined){
      const v = antes.agencia;
      if(agencia === null){
        if(v) db.prepare("UPDATE saida_horario SET removido_em=datetime('now','localtime'), atualizado_em=datetime('now','localtime'), usuario_id=?, usuario_nome=?, origem=? WHERE id=?").run(pid, pnome, origem, v.id);
      } else if(v){
        if(v.fim !== agencia.fim) db.prepare("UPDATE saida_horario SET fim=?, origem=?, usuario_id=?, usuario_nome=?, atualizado_em=datetime('now','localtime') WHERE id=?").run(agencia.fim, origem, pid, pnome, v.id);
      } else {
        db.prepare(`INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,origem,usuario_id,usuario_nome,atualizado_em)
          VALUES (?,'agencia',1,NULL,?,?,?,?,datetime('now','localtime'))`).run(data, agencia.fim, origem, pid, pnome);
      }
    }
    if((sem !== undefined && sem !== antes.sem_coleta) || motivo !== antes.motivo || motivoTexto !== antes.motivo_texto)
      db.prepare(`INSERT INTO saida_dia (data,sem_coleta,motivo,motivo_texto,usuario_id,usuario_nome,em) VALUES (?,?,?,?,?,?,datetime('now','localtime'))
        ON CONFLICT(data) DO UPDATE SET sem_coleta=excluded.sem_coleta, motivo=excluded.motivo, motivo_texto=excluded.motivo_texto,
          usuario_id=excluded.usuario_id, usuario_nome=excluded.usuario_nome, em=excluded.em`)
        .run(data, semFinal ? 1 : 0, motivo, motivoTexto, pid, pnome);
    /* quem lança olhou: o rascunho do dia acaba (R-HCO-13) */
    db.prepare('UPDATE saida_horario SET rascunho=0 WHERE data=? AND rascunho=1').run(data);
    /* o dia de HOJE lançado conta como conferido, e fecha o "mudou" (R-HCO-14/15) */
    if(data === R.hoje()){
      db.prepare("INSERT INTO saida_dia (data) VALUES (?) ON CONFLICT(data) DO NOTHING").run(data);
      db.prepare(`UPDATE saida_dia SET conferido_em=COALESCE(conferido_em, datetime('now','localtime')),
          conferido_por_id=CASE WHEN conferido_em IS NULL THEN ? ELSE conferido_por_id END,
          conferido_por=CASE WHEN conferido_em IS NULL THEN ? ELSE conferido_por END,
          mudou_em=NULL, mudou_por_id=NULL, mudou_por=NULL WHERE data=?`).run(pid, pnome, data);
    }
    const depois = dia(db, data);
    const a = JSON.stringify(retrato(antes)), b = JSON.stringify(retrato(depois));
    const marcas = x => JSON.stringify(x.coletas.map(c => c.corte_conferir));
    if(a !== b || marcas(antes) !== marcas(depois))
      db.prepare('INSERT INTO saida_horario_evento (data,antes,depois,origem,usuario_id,usuario_nome) VALUES (?,?,?,?,?,?)')
        .run(data, a, b, origem, pid, pnome);
  })();
  return dia(db, data);
}

/* A segunda da semana (de segunda a sábado) que contém `data`; o domingo é da
   semana que começa no dia seguinte. */
function segundaDe(data){
  const ds = R.diaSemana(data);
  return R.somarDias(data, ds === 0 ? 1 : 1 - ds);
}
function semana(db, data){
  if(!DATA.test(String(data || ''))) data = R.hoje();
  const seg = segundaDe(data);
  return [0, 1, 2, 3, 4, 5].map(i => dia(db, R.somarDias(seg, i)));
}
function infoSemana(db, data){
  const seg = segundaDe(DATA.test(String(data || '')) ? data : R.hoje());
  const s = db.prepare('SELECT * FROM saida_semana WHERE segunda=?').get(seg) || {};
  return { segunda:seg, copiada_em:s.copiada_em || null, confirmada_em:s.confirmada_em || null,
    confirmada_por_id:s.confirmada_por_id || null, confirmada_por:s.confirmada_por || null };
}

/* ── A SEMANA COMO TAREFA (fase 3) ─────────────────────────────────────
   No primeiro pedido de segunda a sábado, cada dia de hoje em diante SEM
   NADA LANÇADO recebe, como rascunho, as coletas e a agência do mesmo dia da
   semana anterior. O "sem coleta" (o feriado) não se copia: o dia nasce
   vazio. Roda uma vez por semana (`saida_semana.copiada_em`). */
function garantirSemana(db){
  const hoje = R.hoje();
  if(R.diaSemana(hoje) === 0) return;
  const seg = segundaDe(hoje);
  const ja = db.prepare('SELECT copiada_em FROM saida_semana WHERE segunda=?').get(seg);
  if(ja && ja.copiada_em) return;
  db.transaction(() => {
    db.prepare("INSERT INTO saida_semana (segunda) VALUES (?) ON CONFLICT(segunda) DO NOTHING").run(seg);
    const marcou = db.prepare("UPDATE saida_semana SET copiada_em=datetime('now','localtime') WHERE segunda=? AND copiada_em IS NULL").run(seg);
    if(!marcou.changes) return;                       // outro pedido copiou junto
    for(let i = 0; i < 6; i++){
      const data = R.somarDias(seg, i);
      if(data < hoje) continue;
      const alvo = dia(db, data);
      if(alvo.lancado) continue;
      const fonte = dia(db, R.somarDias(data, -7));
      if(fonte.sem_coleta || (!fonte.coletas.length && !fonte.agencia)) continue;
      const ins = db.prepare(`INSERT INTO saida_horario (data,tipo,ordem,inicio,fim,corte,corte_conferir,origem,rascunho,atualizado_em)
        VALUES (?,?,?,?,?,?,?,'copia',1,datetime('now','localtime'))`);
      fonte.coletas.forEach(c => ins.run(data, 'coleta', c.ordem, c.inicio, c.fim, corteDe(c.inicio, preparacao(db)).corte, 0));
      if(fonte.agencia) ins.run(data, 'agencia', 1, null, fonte.agencia.fim, null, 0);
      db.prepare("INSERT INTO saida_horario_evento (data,antes,depois,origem,acao) VALUES (?,?,?,'copia','copia')")
        .run(data, JSON.stringify(retrato(alvo)), JSON.stringify(retrato(dia(db, data))));
    }
  })();
}

/* "Confirmar semana" (`coleta.horario`): tira o rascunho da semana inteira. */
function confirmarSemana(db, data, pessoa){
  const seg = segundaDe(DATA.test(String(data || '')) ? data : R.hoje());
  if(R.somarDias(seg, 5) < R.hoje()) throw erro('Essa semana já passou.');
  const pid = pessoa ? pessoa.id : null, pnome = pessoa ? pessoa.nome : null;
  db.transaction(() => {
    const fim = R.somarDias(seg, 5);
    const dias = db.prepare('SELECT DISTINCT data FROM saida_horario WHERE data BETWEEN ? AND ? AND rascunho=1 AND removido_em IS NULL').all(seg, fim).map(r => r.data);
    db.prepare('UPDATE saida_horario SET rascunho=0 WHERE data BETWEEN ? AND ? AND rascunho=1').run(seg, fim);
    db.prepare("INSERT INTO saida_semana (segunda) VALUES (?) ON CONFLICT(segunda) DO NOTHING").run(seg);
    db.prepare("UPDATE saida_semana SET confirmada_em=datetime('now','localtime'), confirmada_por_id=?, confirmada_por=? WHERE segunda=?").run(pid, pnome, seg);
    const ev = db.prepare("INSERT INTO saida_horario_evento (data,antes,depois,origem,usuario_id,usuario_nome,acao) VALUES (?,NULL,NULL,'tela',?,?,'confirmou_semana')");
    dias.forEach(d => ev.run(d, pid, pnome));
  })();
  return infoSemana(db, seg);
}

/* A conferência do primeiro upload do dia (R-HCO-14/15). `resposta`:
   'certo' — o horário de hoje bate com o ML: confere o dia e tira o rascunho;
   'mudou' — quem não corrige avisa: nada trava, e quem corrige recebe a tarefa.
   O dia já conferido (ou avisado) não muda: vale a primeira resposta. */
function conferir(db, resposta, pessoa){
  if(resposta !== 'certo' && resposta !== 'mudou') throw erro('Responda "Está certo" ou "Mudou".');
  const hoje = R.hoje();
  const d = dia(db, hoje);
  if(!d.lancado) throw erro('O horário de hoje ainda não foi lançado: não há o que conferir. O PDF sobe sem saída.');
  if(!d.precisa_conferir) return d;
  const pid = pessoa ? pessoa.id : null, pnome = pessoa ? pessoa.nome : null;
  db.transaction(() => {
    db.prepare("INSERT INTO saida_dia (data) VALUES (?) ON CONFLICT(data) DO NOTHING").run(hoje);
    if(resposta === 'certo'){
      db.prepare("UPDATE saida_dia SET conferido_em=datetime('now','localtime'), conferido_por_id=?, conferido_por=? WHERE data=?").run(pid, pnome, hoje);
      db.prepare('UPDATE saida_horario SET rascunho=0 WHERE data=? AND rascunho=1').run(hoje);
    } else {
      db.prepare("UPDATE saida_dia SET mudou_em=datetime('now','localtime'), mudou_por_id=?, mudou_por=? WHERE data=?").run(pid, pnome, hoje);
    }
    db.prepare("INSERT INTO saida_horario_evento (data,antes,depois,origem,usuario_id,usuario_nome,acao) VALUES (?,NULL,NULL,'upload',?,?,?)")
      .run(hoje, pid, pnome, resposta === 'certo' ? 'conferiu' : 'mudou');
  })();
  return dia(db, hoje);
}

/* As tarefas dos horários, para quem CORRIGE horário (a rota filtra):
   'semana' — a semana de hoje não foi confirmada (atrasada depois das 12:00
              de segunda); 'mudou' — alguém avisou que o de hoje mudou;
   'hoje'   — nada lançado para hoje (nem "sem coleta"). */
function tarefas(db){
  const hoje = R.hoje(), ds = R.diaSemana(hoje);
  if(ds === 0) return [];
  const out = [];
  const d = dia(db, hoje);
  if(d.mudou) out.push({ tipo:'mudou', atrasada:true,
    texto:'Horário de hoje mudou no ML — avisado por ' + (d.mudou.por || '?') + ' às ' + String(d.mudou.em).slice(11, 16) + ': corrija' });
  else if(!d.lancado) out.push({ tipo:'hoje', atrasada:true, texto:'Horário da coleta de hoje não lançado: lance' });
  const s = infoSemana(db, hoje);
  if(!s.confirmada_em) out.push({ tipo:'semana', atrasada: ds > 1 || min(R.hora()) >= 12 * 60,
    texto:'Tarefa semanal: confira e confirme os horários de coleta desta semana' });
  return out;
}

function historia(db, data){
  return db.prepare('SELECT id,data,antes,depois,origem,usuario_id,usuario_nome,em,acao FROM saida_horario_evento WHERE data=? ORDER BY id')
    .all(data).map(e => Object.assign(e, { antes: JSON.parse(e.antes || 'null'), depois: JSON.parse(e.depois || 'null') }));
}

/* ── O UPLOAD ────────────────────────────────────────────────────────────
   A saída escolhida tem de existir, estar de pé e ser de HOJE. */
function saidaDeHoje(db, id){
  const s = db.prepare('SELECT * FROM saida_horario WHERE id=?').get(+id);
  if(!s || s.removido_em) throw erro('Essa saída não está lançada. Confira os horários de hoje e escolha de novo.');
  if(s.data !== R.hoje()) throw erro('Essa saída não é de hoje. Escolha uma das saídas de hoje.');
  if(s.rascunho) throw erro('O horário de hoje veio copiado da semana passada e ninguém conferiu: responda "Está certo" antes.');
  const d = dia(db, s.data);
  if(d.mudou) throw erro('Avisaram que o horário de hoje mudou no ML: até alguém corrigir, o PDF sobe sem saída.');
  if(!d.conferido) throw erro('Confira o horário de hoje antes ("Está certo" ou "Mudou").');
  return s;
}
/* Por que a venda NÃO ganha a marca: 'outro_dia' (a etiqueta é de outro dia,
   e vai em outro caminhão) ou 'outra_modalidade' (a etiqueta diz agência num
   PDF de coleta, ou o contrário — a modalidade continua a da etiqueta,
   R-MOD-01). null = marca. */
function motivoSemMarca(saida, venda){
  if(venda.despacharEm && venda.despacharEm > saida.data) return 'outro_dia';
  if(venda.modalidade !== saida.tipo) return 'outra_modalidade';
  return null;
}
function rotulo(s){
  if(!s) return '';
  return s.tipo === 'agencia' ? 'Agência até ' + s.fim : 'Coleta ' + s.inicio + '–' + s.fim;
}

/* ── O RELÓGIO (fase 2) ───────────────────────────────────────────────── */
const ATIVA = "SELECT id FROM saida_horario WHERE removido_em IS NULL";
function contar(db, onde, ...p){
  const q = s => db.prepare('SELECT COUNT(*) n FROM lote WHERE ' + s + ' AND ' + onde).get(...p).n;
  return { por_imprimir: q("estagio IN ('pendente','bloqueado')"),
           por_conferir: q("estagio='embalado' AND conferido_em IS NULL") };
}
function status(db){
  garantirSemana(db);
  const hoje = R.hoje(), agora = min(R.hora());
  const d = dia(db, hoje);
  /* o rascunho não vale (R-HCO-13): para o relógio, o dia é "não lançado" */
  const valeColetas = d.rascunho ? [] : d.coletas;
  const coletas = valeColetas.map(c => {
    const ini = min(c.inicio), fim = min(c.fim);
    const estado = agora < ini ? 'antes' : agora < fim ? 'janela' : 'passou';
    return Object.assign({ id:c.id, ordem:c.ordem, inicio:c.inicio, fim:c.fim, corte:c.corte,
      corte_conferir:!!c.corte_conferir, corte_vespera:!!c.corte_vespera, estado, minutos: ini - agora }, contar(db, 'horario_id=?', c.id));
  });
  const proxima = coletas.find(c => c.estado !== 'passou') || null;
  const sem_marca = contar(db, `COALESCE(modalidade,'agencia')='coleta'
      AND (despachar_em IS NULL OR despachar_em<=?) AND (horario_id IS NULL OR horario_id NOT IN (${ATIVA}))`, hoje);
  return { data:hoje, agora:R.hora(), lancado:d.lancado && !d.rascunho, rascunho:d.rascunho,
    mudou:d.mudou, motivo:d.motivo, motivo_texto:d.motivo_texto, sem_coleta:d.sem_coleta, coletas, proxima,
    encerradas: coletas.length > 0 && !proxima, sem_marca,
    agencia: d.agencia && !d.rascunho ? { id:d.agencia.id, fim:d.agencia.fim, minutos: min(d.agencia.fim) - agora } : null };
}

/* O horário da agência lançado para hoje, ou null (aí vale o config). */
function agenciaDeHoje(db){
  try{ const d = dia(db, R.hoje()); return d.agencia && !d.rascunho ? d.agencia.fim : null; }catch(e){ return null; }
}

/* A PRÓXIMA COLETA DEPOIS DE UMA HORA (09/11/2026, decisão do dono, opção (a)).
   O relatório do ML diz "entregue o pacote na próxima coleta", sem dia; o
   planejamento pergunta aqui qual é. Só vale o horário LANÇADO (o rascunho da
   semana copiada não vale, R-HCO-13), e o dia "sem coleta" é pulado.
   - no dia do relatório, a coleta que ainda vai COMEÇAR depois da hora dele →
     esse dia; a que está com a janela ABERTA → esse dia, "a confirmar" (o
     caminhão pode não ter passado, e pode ser a que o ML diz que passou — na
     dúvida, mais cedo; ③ REVISÃO). Sem hora lida, a coleta do dia vale, mas
     "a confirmar";
   - senão, o próximo dia com coleta lançada → esse dia;
   - o próximo dia sem nada lançado → esse dia, "a confirmar" (o domingo, que
     a 206 não tem, é pulado);
   - o dia do relatório sem nada lançado → null: quem pergunta decide (o
     planejamento põe no dia do relatório, a confirmar) — menos no DOMINGO,
     que não tem coleta: aí a busca segue para os dias seguintes. */
function proximaColeta(db, data, hora){
  if(!DATA.test(String(data || ''))) return null;
  let coletas, semColeta;
  try{
    const q1 = db.prepare(`SELECT inicio, fim FROM saida_horario WHERE data=? AND tipo='coleta'
      AND removido_em IS NULL AND COALESCE(rascunho,0)=0 ORDER BY inicio`);
    const q2 = db.prepare('SELECT sem_coleta FROM saida_dia WHERE data=?');
    coletas = d => q1.all(d);
    semColeta = d => { const r = q2.get(d); return !!(r && r.sem_coleta); };
  }catch(e){ return null; }
  const mais = (d, n) => { const [a, m, x] = d.split('-').map(Number); const t = new Date(a, m - 1, x + n);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const domingo = d => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x).getDay() === 0; };
  const deHoje = coletas(data);
  if(!deHoje.length && !semColeta(data) && !domingo(data)) return null;
  const temHora = HM.test(String(hora || ''));
  if(!semColeta(data)){
    /* A coleta que ainda vai COMEÇAR é certeza; a que está com a janela aberta
       vale, mas "a confirmar" — pode ser a que o ML diz que passou (③ REVISÃO). */
    if(temHora && deHoje.some(c => min(c.inicio || c.fim) > min(hora))) return { data, confirmar:0 };
    if(deHoje.some(c => !temHora || min(c.fim || c.inicio) > min(hora))) return { data, confirmar:1 };
  }
  for(let i = 1; i <= 14; i++){
    const d = mais(data, i);
    if(semColeta(d)) continue;
    if(coletas(d).length) return { data:d, confirmar:0 };
    if(domingo(d)) continue;
    return { data:d, confirmar:1 };
  }
  return { data: mais(data, 1), confirmar:1 };
}

/* ── A COLETA NOVA PELO UPLOAD (COLETA-EM-SEQUENCIA, D5) ──────────────────
   Quem sobe o PDF (nível Operação) lança a coleta nova que o ML mostra, com a
   janela; o corte é calculado. Só ACRESCENTA: mudar ou tirar uma coleta que já
   existe continua com quem corrige horário (`coleta.horario`). Devolve a coleta
   criada, já valendo como saída do upload. */
function acrescentarColeta(db, corpo, pessoa){
  corpo = corpo || {};
  const hoje = R.hoje();
  const d = dia(db, hoje);
  if(d.rascunho) throw erro('O horário de hoje veio copiado da semana passada: confira ("Está certo") antes de acrescentar uma coleta.');
  if(d.sem_coleta) throw erro('Hoje está marcado como "sem coleta": quem corrige horário tira a marcação na 206 antes.');
  if(d.mudou) throw erro('Avisaram que o horário de hoje mudou no ML: até alguém corrigir na 206, não dá para acrescentar coleta.');
  const ini = String(corpo.inicio || ''), fim = String(corpo.fim || '');
  if(!HM.test(ini) || !HM.test(fim)) throw erro('A coleta nova: a janela tem que ser HH:MM às HH:MM.');
  if(d.coletas.some(c => c.inicio === ini)) throw erro('Já existe uma coleta de hoje começando às ' + ini + ': escolha ela.');
  if(min(fim) <= min(ini)) throw erro('A coleta nova: o fim da janela tem que ser depois do início.');
  /* a janela que já passou não é a coleta que o ML mostra agora (③ REVISÃO) */
  if(min(fim) <= min(R.hora())) throw erro('Essa janela (' + ini + ' às ' + fim + ') já passou: confira no Envios do ML o horário da coleta.');
  const coletas = d.coletas.map(c => ({ id:c.id, inicio:c.inicio, fim:c.fim }));
  coletas.push({ inicio:ini, fim });
  const depois = lancar(db, hoje, { coletas }, pessoa, 'upload');
  return depois.coletas.find(c => c.inicio === ini);
}

/* ── OS BLOCOS DA 201 (COLETA-EM-SEQUENCIA, R-SEQ-02) ─────────────────────
   As coletas de HOJE na ordem do horário, cada uma com o que falta imprimir,
   conferir, o que está no carrinho e o que saiu — pela marca da caixa
   (`lote.horario_id`). A "da vez" é a primeira que ainda não foi entregue. Só
   vale o horário lançado (o rascunho não, R-HCO-13). */
function blocos(db){
  const hoje = R.hoje(), agora = min(R.hora());
  const d = dia(db, hoje);
  const valem = d.rascunho ? [] : d.coletas;
  /* A RÉGUA DO QUE FALTA IMPRIMIR (COLETA-ATRASADAS-NA-201, R-SEQ-05): a venda
     de coleta sem etiqueta que vence até hoje — a da fila do dia (`fila_dia`),
     e também a BLOQUEADA, que espera etiqueta igual (decisão do dono). Cada uma
     cai num grupo só: atrasada · uma coleta de hoje · sem coleta marcada. O
     topo da 201 é a soma dos grupos. */
  const F = require('./fila_dia');
  const anterior = require('./prioridade_dia').saidaAnterior(db, hoje);
  const ATR = F.ATRASADA('', anterior);
  const FALTA = `((estagio='pendente' AND codigo IS NOT NULL) OR estagio='bloqueado')
    AND ${require('./carga').COLETA()} AND ${F.VENCE_HOJE} AND COALESCE(teste,0)=0`;
  const q = db.prepare(`SELECT
      SUM(CASE WHEN ${FALTA} AND NOT ${ATR} THEN 1 ELSE 0 END) por_imprimir,
      SUM(CASE WHEN ${FALTA} AND NOT ${ATR} AND estagio='bloqueado' THEN 1 ELSE 0 END) bloqueadas,
      SUM(CASE WHEN estagio IN ('pendente','bloqueado') THEN 1 ELSE 0 END) sem_etiqueta,
      SUM(CASE WHEN estagio='embalado' AND conferido_em IS NULL AND saida_id IS NULL AND saiu_em IS NULL AND retirado_em IS NULL THEN 1 ELSE 0 END) por_conferir,
      SUM(CASE WHEN conferido_em IS NOT NULL AND saida_id IS NULL AND saiu_em IS NULL AND retirado_em IS NULL
               AND estagio IN ('carregado','embalado') THEN 1 ELSE 0 END) no_destino,
      SUM(CASE WHEN saida_id IS NOT NULL OR saiu_em IS NOT NULL OR retirado_em IS NOT NULL THEN 1 ELSE 0 END) saiu,
      COUNT(*) total
    FROM lote WHERE horario_id=? AND estagio<>'cancelado' AND COALESCE(teste,0)=0`);
  let vez = null;
  const out = valem.map(c => {
    const n = q.get(c.id) || {};
    const k = x => +(x || 0);
    const b = { id:c.id, ordem:c.ordem, inicio:c.inicio, fim:c.fim, corte:c.corte, corte_vespera:!!c.corte_vespera,
      estado: agora < min(c.inicio) ? 'antes' : agora < min(c.fim) ? 'janela' : 'passou',
      por_imprimir:k(n.por_imprimir), bloqueadas:k(n.bloqueadas), por_conferir:k(n.por_conferir), no_destino:k(n.no_destino), saiu:k(n.saiu), total:k(n.total) };
    b.vazia = b.total === 0;
    /* "entregue" olha TODA venda marcada aqui ainda sem etiqueta (③ REVISÃO):
       uma venda de outro dia marcada à mão não deixa a coleta verde */
    b.entregue = b.total > 0 && b.por_imprimir === 0 && k(n.sem_etiqueta) === 0 && b.por_conferir === 0 && b.no_destino === 0;
    return b;
  });
  /* A DA VEZ (③ REVISÃO): a primeira com o que imprimir e cuja janela ainda não
     passou; senão, a primeira com o que imprimir; senão, a primeira com caixa
     ainda na fábrica. A coleta vazia nunca é a da vez, e a que passou com uma
     venda presa (sem estoque, bloqueada) não esconde a seguinte (D1: é ordem). */
  vez = out.find(b => b.por_imprimir > 0 && b.estado !== 'passou')
     || out.find(b => b.por_imprimir > 0)
     || out.find(b => !b.vazia && !b.entregue) || null;
  out.forEach(b => { b.da_vez = vez === b; });
  /* AS ATRASADAS, por onde vieram (a coleta de dia anterior, o dia em que
     subiram sem coleta, o prazo do ML que venceu), e a SEM COLETA MARCADA: o
     que não é atrasada nem de uma coleta que vale hoje. */
  const ids = valem.map(c => c.id);
  const naColeta = ids.length ? `COALESCE(horario_id IN (${ids.map(Number).join(',')}),0)` : '0';
  const origens = db.prepare(`SELECT ${F.ORIGEM('')} origem, COUNT(*) n,
      SUM(CASE WHEN estagio='bloqueado' THEN 1 ELSE 0 END) bloqueadas, MIN(data) subiu, MAX(data) subiu_ate
    FROM lote WHERE ${FALTA} AND ${ATR} GROUP BY origem ORDER BY MIN(COALESCE(despachar_em,data)), origem`).all()
    .map(o => Object.assign(o, rotuloOrigem(db, o)));
  const sem = db.prepare(`SELECT COUNT(*) n, SUM(CASE WHEN estagio='bloqueado' THEN 1 ELSE 0 END) bloqueadas
    FROM lote WHERE ${FALTA} AND NOT ${ATR} AND NOT ${naColeta}`).get() || {};
  const atrasadas = { total:origens.reduce((t, o) => t + o.n, 0), bloqueadas:origens.reduce((t, o) => t + (o.bloqueadas || 0), 0), origens };
  const sem_coleta = { total:+(sem.n || 0), bloqueadas:+(sem.bloqueadas || 0) };
  const total = atrasadas.total + out.reduce((t, b) => t + b.por_imprimir, 0) + sem_coleta.total;
  return { data:hoje, agora:R.hora(), preparacao_horas:preparacao(db), lancado:d.lancado && !d.rascunho,
    rascunho:d.rascunho, sem_coleta:d.sem_coleta, coletas:out, vez: vez ? vez.id : null,
    a_imprimir:{ total, atrasadas, sem_coleta, saida_anterior:anterior } };
}
/* O nome do grupo da atrasada, para a pessoa ir conferir no Mercado Livre. */
function rotuloOrigem(db, o){
  const br = d => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] : String(d || '—'); };
  const subiu = o.subiu === o.subiu_ate ? 'subiu em ' + br(o.subiu) : 'subiram de ' + br(o.subiu) + ' a ' + br(o.subiu_ate);
  const k = String(o.origem || '');
  if(k.startsWith('h:')){
    const h = db.prepare('SELECT data,inicio,fim,removido_em FROM saida_horario WHERE id=?').get(+k.slice(2));
    if(h) return { tipo:'coleta', data:h.data, rotulo:'Coleta de ' + br(h.data) + ' · ' + h.inicio + '–' + h.fim + (h.removido_em ? ' (tirada)' : ''), sub:subiu };
  }
  if(k.startsWith('p:')) return { tipo:'prazo', data:k.slice(2), rotulo:'Prazo do ML venceu em ' + br(k.slice(2)), sub:subiu };
  return { tipo:'sem_coleta', data:o.subiu, rotulo:'Subiu sem coleta marcada', sub:subiu };
}

/* ── AS COLETAS DE HOJE NA 103: SUBIR, TROCAR E SUBIR DE NOVO (15/12/2026) ──
   A coleta escolhida no upload grava `lote.horario_id` em cada caixa. O PDF
   marcado na coleta errada tem volta por dois caminhos, que são a MESMA régua
   (`caixasQueAndam`):
   - o "mover para…" da linha do PDF (`moverPdf`): quem subiu aquele PDF, ou
     quem corrige horário (`qualquer`);
   - subir o MESMO PDF de novo na caixa da coleta certa: as vendas dele já
     existem, e o upload pergunta antes de mover (`moverCaixas`, com
     `mover_repetidas`). Quem tem o PDF na mão pode mover (decisão do dono,
     15/12/2026: "algo que possamos subir os pdfs novamente e colocar o
     horário certo").
   Anda a caixa de COLETA ainda NA FÁBRICA (impressa ou não, conferida ou no
   carrinho — decisão do dono, 15/12/2026), de despacho até hoje, cuja marca é
   de uma coleta de hoje, de coleta tirada, ou nenhuma. A que saiu, a cancelada,
   a de outro dia e a do dia seguinte ficam. O destino é uma coleta de hoje que
   vale no upload (`saidaDeHoje`) e cuja janela ainda não passou. Nada disso
   mexe em estoque nem em estágio: só na marca da coleta.
   `saida_upload` guarda quem subiu cada PDF; o PDF de antes desta tabela só
   se troca por quem corrige horário (ou pelo script, ou subindo de novo). */
const ARQ = /^\d{10,16}\.pdf$/;
const arqDe = s => require('path').basename(String(s || ''));
/* `conta` (15/12/2026): { vendas:[ids do lote], novas, no_arquivo }. O PDF que
   não trouxe venda nova (o mesmo PDF subido de novo) também fica registrado:
   é ele que diz "N vendas nesta coleta". O mesmo arquivo subido duas vezes
   seguidas na mesma saída (a pergunta e a confirmação) fica uma vez só. */
function registrarUpload(db, caminho, saida, pessoa, conta){
  const arq = arqDe(caminho);
  if(!ARQ.test(arq)) return;
  const ids = conta && Array.isArray(conta.vendas)
    ? [...new Set(conta.vendas.map(Number).filter(Number.isInteger))].sort((a, b) => a - b) : null;
  const hid = saida ? saida.id : null;
  /* as vendas que são deste PDF: as que, depois do upload (e da troca, se a
     pessoa confirmou), estão marcadas na saída dele. O PDF do dia seguinte, o
     que perguntou e ficou sem resposta e o que não conseguiu mover não tomam
     a venda de quem a trouxe (③ REVISÃO). A conta mostra o arquivo inteiro. */
  const marcadasAqui = lista => (hid == null || !lista || !lista.length) ? [] :
    db.prepare(`SELECT id FROM lote WHERE horario_id=? AND id IN (${lista.map(() => '?').join(',')})`).all(hid, ...lista).map(x => x.id).sort((a, b) => a - b);
  db.transaction(() => {
    /* a CONFIRMAÇÃO do "Mover" reenvia o mesmo arquivo: ela completa o envio
       que perguntou (o último da mesma pessoa, na mesma saída, hoje, com vendas
       contidas nestas), em vez de virar um "enviado de novo" que ninguém
       enviou (③ REVISÃO, testador de tela) */
    /* o envio que perguntou é o que a tela diz (`pergunta`, o nome que a
       resposta da pergunta trouxe), da mesma pessoa e na mesma saída. A
       confirmação vale como AGORA (`em`): é ela que trocou as vendas, e o PDF
       subido entre a pergunta e a confirmação não fica dono delas (③ REVISÃO,
       rodada 3). Sem o nome (a página antiga em cache), vira uma linha nova. */
    if(ids && conta.confirmacao && ARQ.test(String(conta.pergunta || ''))){
      const ant = db.prepare('SELECT * FROM saida_upload WHERE arquivo=? AND horario_id IS ? AND usuario_id IS ? AND arquivo<>?')
        .get(conta.pergunta, hid, (pessoa && pessoa.id) || null, arq);
      if(ant){
        const todos = [...new Set([...(idsDoUpload(ant) || []), ...ids])].sort((a, b) => a - b);
        db.prepare("UPDATE saida_upload SET vendas=?, no_arquivo=?, proprias=?, em=datetime('now','localtime') WHERE arquivo=?")
          .run(JSON.stringify(todos), conta.no_arquivo != null ? conta.no_arquivo : ant.no_arquivo, JSON.stringify(marcadasAqui(todos)), ant.arquivo);
        return;
      }
    }
    if(ids && conta.novas === 0){
      db.prepare(`DELETE FROM saida_upload WHERE novas=0 AND vendas=? AND horario_id IS ? AND date(em)=?
          AND arquivo<>? AND usuario_id IS ?`)
        .run(JSON.stringify(ids), hid, R.hoje(), arq, (pessoa && pessoa.id) || null);
    }
    db.prepare('INSERT OR REPLACE INTO saida_upload (arquivo,horario_id,usuario_id,usuario_nome,vendas,novas,no_arquivo,proprias) VALUES (?,?,?,?,?,?,?,?)')
      .run(arq, hid, (pessoa && pessoa.id) || null, (pessoa && pessoa.nome) || null,
        ids ? JSON.stringify(ids) : null, conta && Number.isInteger(conta.novas) ? conta.novas : null,
        conta && Number.isInteger(conta.no_arquivo) ? conta.no_arquivo : null, ids ? JSON.stringify(marcadasAqui(ids)) : null);
  })();
}
function idsDoUpload(u){ try{ const v = JSON.parse(u && u.vendas || 'null'); return Array.isArray(v) ? v : null; }catch(e){ return null; } }
/* De que PDF é cada venda: do ÚLTIMO PDF que a trouxe (③ REVISÃO, 15/12/2026).
   O "trazer" e o "mover para…" de um PDF não puxam de volta a venda que um PDF
   mais novo levou para outra coleta. */
function donos(db){
  const m = new Map();
  db.prepare('SELECT arquivo, proprias FROM saida_upload WHERE proprias IS NOT NULL ORDER BY em, arquivo').all()
    .forEach(u => (idsDoUpload({ vendas:u.proprias }) || []).forEach(i => m.set(i, u.arquivo)));
  return m;
}
const deOutroPdf = (dn, id, arq) => dn.has(id) && dn.get(id) !== arq;
/* a venda que o PDF só TRAZ (não entrou por ele): ele não a leva se ela é de
   outro PDF, nem se, sem dono, está marcada noutra coleta de hoje — essa só
   anda subindo o PDF de novo na caixa certa, que pergunta antes */
function doPdfLeva(c, arq, dn, deHoje, hPdf){
  if(deOutroPdf(dn, c.id, arq)) return false;
  if(arqDe(c.srcfile) === arq || dn.get(c.id) === arq) return true;
  return !(c.horario_id != null && deHoje.has(c.horario_id) && c.horario_id !== hPdf);
}
/* a venda sem coleta que o PDF traz: só dos últimos 7 dias, o tempo de vida do
   PDF e a mesma régua da linha "Sem coleta, de dias anteriores" da 103 */
function limiteAnteriores(hoje){
  const d = new Date(hoje + 'T12:00:00'); d.setDate(d.getDate() - 7);
  return d.toISOString().slice(0, 10);
}
const DO_PDF = "(srcfile = ? OR srcfile LIKE ?)";
const doPdf = arq => [arq, '%/' + arq];
const NA_FABRICA = "estagio<>'cancelado' AND saida_id IS NULL AND saiu_em IS NULL AND retirado_em IS NULL";
const saiu = c => c.saida_id != null || c.saiu_em != null || c.retirado_em != null;
const impressa = c => !(c.estagio === 'pendente' || c.estagio === 'bloqueado');
function coletasDeHoje(db){
  return db.prepare("SELECT * FROM saida_horario WHERE data=? AND tipo='coleta' AND removido_em IS NULL ORDER BY inicio").all(R.hoje());
}
function idsAtivos(db){
  return new Set(db.prepare('SELECT id FROM saida_horario WHERE removido_em IS NULL').all().map(r => r.id));
}
/* A régua única: esta caixa pode mudar de coleta hoje?
   `pdf`: a caixa veio no PDF que a pessoa está movendo (subido de novo, ou o
   "mover para…" do PDF). O PDF é a prova de que a venda é daquela coleta, e a
   venda SEM coleta marcada anda mesmo sendo de outro dia (decisão do dono,
   15/12/2026: o PDF de "vendas do dia seguinte" deixava as vendas sem coleta
   e sem data, e nenhum caminho as trazia). */
function podeAndar(c, hoje, deHoje, ativos, pdf){
  if(!c || c.estagio === 'cancelado' || saiu(c) || COALESCE0(c.teste)) return false;
  if(c.modalidade !== 'coleta') return false;
  if(c.despachar_em && c.despachar_em > hoje) return false;
  const daHoje = c.horario_id != null && deHoje.has(c.horario_id);
  /* sem coleta marcada (ou de coleta tirada): só a venda de HOJE — a de
     despacho hoje ou subida hoje. O passivo antigo, que nunca saiu, não entra
     aqui como se fosse venda do dia (③ REVISÃO). */
  if(!daHoje){
    if(c.horario_id != null && ativos.has(c.horario_id)) return false;   // coleta de outro dia
    const criado = String(c.criado_em || '').slice(0, 10);
    if(c.despachar_em !== hoje && criado !== hoje && !(pdf && criado >= limiteAnteriores(hoje))) return false;
  }
  /* A CONFERIDA NÃO SAI DE UMA COLETA QUE JÁ PASSOU (③ REVISÃO): é a caixa
     que a trava de entrega (R-SEQ-03) segura, e trocá-la de coleta soltaria a
     trava sem nenhuma das três portas (D4). Ela está no carrinho da coleta
     dela. A conferida SEM coleta anda: a trava a julga pela última coleta do
     dia, e qualquer coleta de hoje que ainda vai passar termina até ela — a
     troca só adianta a trava, nunca a solta. */
  if(presa(c, deHoje)) return false;
  return true;
}
function presa(c, deHoje){
  if(!c.conferido_em || c.horario_id == null || !deHoje.has(c.horario_id)) return false;
  const h = deHoje.get(c.horario_id);
  return !!(h && h.fim && min(h.fim) <= min(R.hora()));
}
function COALESCE0(x){ return +(x || 0) !== 0; }
const LINHA = 'id, srcfile, horario_id, estagio, modalidade, despachar_em, saida_id, saiu_em, retirado_em, teste, conferido_em, criado_em';
function destino(db, paraId){
  const para = saidaDeHoje(db, paraId);
  if(para.tipo !== 'coleta') throw erro('Escolha uma coleta de hoje. A agência tem saída única e não precisa de troca.');
  if(min(para.fim) <= min(R.hora())) throw erro('A janela da ' + rotulo(para) + ' já passou: escolha uma coleta que ainda vai passar.');
  return para;
}
/* Move as caixas `cands` (linhas do lote) para `para`, numa transação, com a
   linha na história da 206. Devolve o que andou e o que ficou. */
function mover(db, cands, para, pessoa, extra){
  const hoje = R.hoje(), deHoje = new Map(coletasDeHoje(db).map(c => [c.id, c])), ativos = idsAtivos(db);
  const andam = cands.filter(c => podeAndar(c, hoje, deHoje, ativos, true) && c.horario_id !== para.id);
  const ja = cands.filter(c => c.horario_id === para.id && podeAndar(c, hoje, deHoje, ativos, true)).length;
  /* "ficaram" é a caixa de coleta que já saiu da fábrica: a cancelada, a de
     agência e a do dia seguinte nunca andam, e não entram na conta */
  const ficaram = cands.filter(c => c.modalidade === 'coleta' && c.estagio !== 'cancelado' && saiu(c)).length;
  /* a conferida que ficou presa na coleta que já passou (a trava de entrega) */
  const presas = cands.filter(c => c.modalidade === 'coleta' && c.estagio !== 'cancelado' && !saiu(c) && presa(c, deHoje)).length;
  const porId = new Map(db.prepare('SELECT * FROM saida_horario').all().map(c => [c.id, c]));
  const de = {};
  andam.forEach(c => { const s = c.horario_id != null && deHoje.has(c.horario_id) ? porId.get(c.horario_id) : null;
    const r = s ? rotulo(s) : 'sem coleta marcada'; de[r] = (de[r] || 0) + 1; });
  if(andam.length) db.transaction(() => {
    const up = db.prepare('UPDATE lote SET horario_id=? WHERE id=?');
    andam.forEach(c => up.run(para.id, c.id));
    if(extra && extra.arquivo){
      /* o PDF movido passa a ser o dono das vendas que levou */
      const u = db.prepare('SELECT proprias FROM saida_upload WHERE arquivo=?').get(extra.arquivo);
      const ja = (u && idsDoUpload({ vendas:u.proprias })) || [];
      /* as que já eram dele continuam (a que saiu e a presa também: são a
         conta dele), e as que andaram passam a ser dele */
      const dn = [...new Set([...ja, ...andam.map(c => c.id)])].sort((a, b) => a - b);
      db.prepare('UPDATE saida_upload SET horario_id=?, proprias=? WHERE arquivo=?').run(para.id, JSON.stringify(dn), extra.arquivo);
    }
    db.prepare("INSERT INTO saida_horario_evento (data,antes,depois,origem,usuario_id,usuario_nome,acao) VALUES (?,?,?,?,?,?,'mover_pdf')")
      .run(hoje, JSON.stringify(Object.assign({ de }, extra || {})),
        JSON.stringify(Object.assign({ para:rotulo(para), caixas:andam.length, impressas:andam.filter(impressa).length, ficaram, presas }, extra || {})),
        (pessoa && pessoa.origem) || 'upload', (pessoa && pessoa.id) || null, (pessoa && pessoa.nome) || null);
  })();
  return { movidas:andam.length, impressas:andam.filter(impressa).length, ja_estavam:ja, ficaram, presas, de, para:rotulo(para), para_id:para.id };
}
function moverPdf(db, arquivo, paraId, pessoa, qualquer){
  const arq = String(arquivo || '');
  if(!ARQ.test(arq)) throw erro('Não achei esse PDF. Escolha de novo na lista dos PDFs de hoje.');
  const para = destino(db, paraId);
  if(!qualquer){
    const u = db.prepare('SELECT usuario_id FROM saida_upload WHERE arquivo=?').get(arq);
    if(!u || !pessoa || !pessoa.id || u.usuario_id !== pessoa.id){
      const e = new Error('Só quem subiu este PDF, ou quem corrige horário (nível Supervisor), troca a coleta dele. Você também pode subir o mesmo PDF de novo na coleta certa.');
      e.status = 403; throw e;
    }
  }
  /* as caixas do PDF: as que entraram por ele e, desde 15/12/2026, as que ele
     trazia repetidas (o PDF subido de novo) */
  const ids = idsDoUpload(db.prepare('SELECT vendas FROM saida_upload WHERE arquivo=?').get(arq)) || [];
  const dn = donos(db);
  const todas = db.prepare(`SELECT ${LINHA} FROM lote WHERE ${DO_PDF}
      ${ids.length ? 'OR id IN (' + ids.map(() => '?').join(',') + ')' : ''}`).all(...doPdf(arq), ...ids);
  const uH = db.prepare('SELECT horario_id FROM saida_upload WHERE arquivo=?').get(arq);
  const deHojeM = new Map(coletasDeHoje(db).map(x => [x.id, x]));
  const cands = todas.filter(c => doPdfLeva(c, arq, dn, deHojeM, uH ? uH.horario_id : null));
  const r = mover(db, cands, para, pessoa, { arquivo:arq });
  if(!r.movidas && !cands.length && todas.length)
    throw erro('As vendas deste PDF foram trazidas por um PDF mais novo: para trocar a coleta delas, use a linha do PDF mais novo (ou solte o mesmo PDF de novo na caixa certa).');
  if(!r.movidas){
    if(r.ja_estavam) throw erro('Este PDF já está todo na ' + rotulo(para) + '.');
    if(r.presas) throw erro('As caixas deste PDF que ainda estão na fábrica já foram conferidas para uma coleta que passou: elas ficam no carrinho dela e não trocam de coleta. Entregue o carrinho (ou, se o caminhão não veio, marque "a coleta não passou" na Conferência: isso solta a trava, não a troca).');
    throw erro('As caixas deste PDF já saíram da fábrica (ou não são de coleta de hoje): elas ficam onde estão.');
  }
  return r;
}
/* O upload que achou vendas repetidas: as caixas delas (ids) vão para a
   coleta escolhida — só quando a pessoa confirmou (`mover_repetidas`). */
function moverCaixas(db, ids, paraId, pessoa){
  const para = destino(db, paraId);
  const lista = [...new Set((ids || []).map(Number).filter(Number.isInteger))];
  if(!lista.length) return { movidas:0, impressas:0, ja_estavam:0, ficaram:0, de:{}, para:rotulo(para), para_id:para.id };
  const cands = db.prepare(`SELECT ${LINHA} FROM lote WHERE id IN (${lista.map(() => '?').join(',')})`).all(...lista);
  return mover(db, cands, para, pessoa, { repetidas:true });
}
/* As caixas repetidas de um upload que estão em OUTRA coleta (ou sem coleta)
   e podem andar para `para` — o que o upload pergunta antes de mover. */
function repetidasFora(db, ids, para){
  const lista = [...new Set((ids || []).map(Number).filter(Number.isInteger))];
  if(!lista.length || !para || para.tipo !== 'coleta') return null;
  const hoje = R.hoje(), deHoje = new Map(coletasDeHoje(db).map(c => [c.id, c])), ativos = idsAtivos(db);
  const porId = new Map(db.prepare('SELECT * FROM saida_horario').all().map(c => [c.id, c]));
  const cands = db.prepare(`SELECT ${LINHA} FROM lote WHERE id IN (${lista.map(() => '?').join(',')})`).all(...lista)
    .filter(c => podeAndar(c, hoje, deHoje, ativos, true) && c.horario_id !== para.id);
  if(!cands.length) return null;
  const de = {};
  cands.forEach(c => { const s = c.horario_id != null && deHoje.has(c.horario_id) ? porId.get(c.horario_id) : null;
    const r = s ? rotulo(s) : 'sem coleta marcada'; de[r] = (de[r] || 0) + 1; });
  return { caixas:cands.length, impressas:cands.filter(impressa).length, de, para:rotulo(para), para_id:para.id,
    janela_passou: min(para.fim) <= min(R.hora()) };
}

/* A CONTA DE UM PDF, AO VIVO (15/12/2026): onde está agora cada venda que o
   arquivo trazia, em relação à saída `saidaId`. É a mesma régua da troca
   (`podeAndar`, com o PDF como prova): `podem_vir` é o que o "trazer para cá"
   (o PDF subido de novo, ou o "mover para…") traria. A tela só escreve. */
function contaDoPdf(db, ids, saidaId, ctx){
  const lista = [...new Set((ids || []).map(Number).filter(Number.isInteger))];
  const c = ctx || {};
  const hoje = c.hoje || R.hoje();
  const deHoje = c.deHoje || new Map(coletasDeHoje(db).map(x => [x.id, x]));
  const ativos = c.ativos || idsAtivos(db);
  const porId = c.porId || new Map(db.prepare('SELECT * FROM saida_horario').all().map(x => [x.id, x]));
  const r = { aqui:0, outras:{}, sem_coleta:0, saiu:0, cancelada:0, agencia:0, outro_dia:0, dia_seguinte:0, podem_vir:0 };
  if(!lista.length) return r;
  const linhas = db.prepare(`SELECT ${LINHA} FROM lote WHERE id IN (${lista.map(() => '?').join(',')})`).all(...lista);
  for(const l of linhas){
    if(l.estagio === 'cancelado') r.cancelada++;
    else if(saiu(l)) r.saiu++;
    else if(saidaId != null && l.horario_id === saidaId) r.aqui++;
    else if(l.modalidade !== 'coleta') r.agencia++;
    else if(l.despachar_em && l.despachar_em > hoje) r.dia_seguinte++;
    else if(l.horario_id != null && deHoje.has(l.horario_id)){ const k = rotulo(porId.get(l.horario_id)); r.outras[k] = (r.outras[k] || 0) + 1; }
    else if(l.horario_id != null && ativos.has(l.horario_id)) r.outro_dia++;
    else r.sem_coleta++;
    if(saidaId != null && deHoje.has(saidaId) && l.horario_id !== saidaId && podeAndar(l, hoje, deHoje, ativos, true)) r.podem_vir++;
  }
  return r;
}

/* O QUADRO DA 103: uma caixa por saída de hoje (as coletas na ordem do
   horário e a agência), cada uma com o que entrou nela — as vendas, as
   impressas, as entregues e os PDFs —, mais "sem coleta marcada" e "vendas do
   dia seguinte". `pode_mover` em cada PDF segue a régua do `moverPdf`. */
function painelUpload(db, pessoa, qualquer){
  const hoje = R.hoje(), agora = min(R.hora());
  const d = dia(db, hoje);
  const saidas = [...d.coletas, ...(d.agencia ? [d.agencia] : [])];
  const idsHoje = new Set(saidas.map(s => s.id)), deHoje = new Map(d.coletas.map(c => [c.id, c])), ativos = idsAtivos(db);
  const marcadas = saidas.length ? saidas.map(() => '?').join(',') : 'NULL';
  const linhas = db.prepare(`SELECT ${LINHA} FROM lote
      WHERE estagio<>'cancelado' AND COALESCE(teste,0)=0 AND srcfile IS NOT NULL AND (
        horario_id IN (${marcadas}) OR date(criado_em)=?
        OR (modalidade='coleta' AND (despachar_em IS NULL OR despachar_em<=?) AND ${NA_FABRICA}
            AND (horario_id IS NULL OR horario_id NOT IN (SELECT id FROM saida_horario WHERE removido_em IS NULL))))`)
    .all(...saidas.map(s => s.id), hoje, hoje);
  const quem = db.prepare('SELECT * FROM saida_upload WHERE arquivo=?');
  const porId = new Map(db.prepare('SELECT * FROM saida_horario').all().map(x => [x.id, x]));
  const ctx = { hoje, deHoje, ativos, porId };
  /* os dias anteriores olham até 7 dias para trás: o tempo de vida do PDF */
  const limite = limiteAnteriores(hoje);
  const dn = donos(db);
  const nova = () => ({ vendas:0, impressas:0, entregues:0, na_fabrica:0, pdfs:new Map() });
  const caixas = new Map(saidas.map(s => [s.id, nova()]));
  const semMarca = nova(), diaSeg = nova(), anteriores = nova();
  const horaDe = arq => {
    const t = new Date(Number(arq.replace('.pdf', '')));
    if(isNaN(t)) return '';
    const p2 = x => String(x).padStart(2, '0');
    const d = t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate());
    return (d === hoje ? '' : p2(t.getDate()) + '/' + p2(t.getMonth() + 1) + ' ') + p2(t.getHours()) + ':' + p2(t.getMinutes());
  };
  const linhaPdf = (alvo, arq, u0) => {
    if(!alvo.pdfs.has(arq)){
      const u = u0 || quem.get(arq) || null;
      const ids = idsDoUpload(u);
      alvo.pdfs.set(arq, { arquivo:arq, hora:horaDe(arq),
        subiu: u ? u.usuario_nome : null, meu: !!(u && pessoa && pessoa.id && u.usuario_id === pessoa.id),
        vendas:0, podem_andar:0, ids, horario: u ? u.horario_id : null,
        no_arquivo: u && u.no_arquivo != null ? u.no_arquivo : null, novas: u && u.novas != null ? u.novas : null,
        de_novo: !!(u && u.novas === 0) });
    }
    return alvo.pdfs.get(arq);
  };
  for(const l of linhas){
    let alvo = null;
    if(l.horario_id != null && idsHoje.has(l.horario_id)) alvo = caixas.get(l.horario_id);
    else if(l.despachar_em && l.despachar_em > hoje){ if(String(l.criado_em || '').slice(0, 10) === hoje) alvo = diaSeg; }
    else if(podeAndar(l, hoje, deHoje, ativos)) alvo = semMarca;
    /* a venda sem coleta de um dia anterior (o PDF de "vendas do dia
       seguinte" de ontem): fica numa linha própria, e vem com o PDF dela */
    else if(l.modalidade === 'coleta' && !saiu(l) && podeAndar(l, hoje, deHoje, ativos, true)
      && String(l.criado_em || '').slice(0, 10) >= limite) alvo = anteriores;
    if(!alvo) continue;
    alvo.vendas++; if(impressa(l)) alvo.impressas++; if(saiu(l)) alvo.entregues++; else alvo.na_fabrica++;
    const arq = arqDe(l.srcfile);
    if(!ARQ.test(arq)) continue;
    const p = linhaPdf(alvo, arq); p.vendas++;
    if(!p.ids && !deOutroPdf(dn, l.id, arq) && podeAndar(l, hoje, deHoje, ativos, true)) p.podem_andar++;
  }
  /* o PDF subido HOJE numa coleta que não trouxe venda nova (o mesmo PDF
     subido de novo) também aparece na caixa dela, com a conta do arquivo */
  db.prepare("SELECT * FROM saida_upload WHERE date(em)=? AND horario_id IS NOT NULL AND vendas IS NOT NULL").all(hoje)
    .forEach(u => { const alvo = caixas.get(u.horario_id); if(alvo && ARQ.test(u.arquivo)) linhaPdf(alvo, u.arquivo, u); });
  const fechar = (x, mover, saidaId) => ({ vendas:x.vendas, impressas:x.impressas, entregues:x.entregues, na_fabrica:x.na_fabrica,
    pdfs: [...x.pdfs.values()].sort((a, b) => a.arquivo.localeCompare(b.arquivo))
      .map(p => {
        /* a conta do arquivo, ao vivo, quando o upload a guardou; o PDF de
           antes desta melhoria só diz quantas entraram */
        if(p.ids){
          p.conta = contaDoPdf(db, p.ids, saidaId, ctx);
          p.podem_andar = db.prepare(`SELECT ${LINHA} FROM lote WHERE ${DO_PDF}
              ${p.ids.length ? 'OR id IN (' + p.ids.map(() => '?').join(',') + ')' : ''}`).all(...doPdf(p.arquivo), ...p.ids)
            .filter(l => doPdfLeva(l, p.arquivo, dn, deHoje, p.horario) && podeAndar(l, hoje, deHoje, ativos, true)).length;
        }
        delete p.ids; delete p.horario;
        return Object.assign(p, { pode_mover: !!mover && p.podem_andar > 0 && (qualquer || p.meu) });
      }) });
  const vale = !d.rascunho && !!d.conferido && !d.mudou;
  /* o que o Mercado Livre diz desta coleta: as vendas dos PDFs subidos HOJE
     nela que guardaram a conta, juntas (a mesma venda em dois PDFs conta uma
     vez). Cada venda é da coleta do ÚLTIMO PDF de hoje que a trouxe: o PDF
     solto na caixa errada e depois na certa conta só na certa. */
  const upPor = new Map(), saidaDoArq = new Map();
  db.prepare('SELECT arquivo, horario_id FROM saida_upload WHERE proprias IS NOT NULL').all().forEach(u => saidaDoArq.set(u.arquivo, u.horario_id));
  db.prepare("SELECT * FROM saida_upload WHERE horario_id IS NOT NULL AND vendas IS NOT NULL AND date(em)=? ORDER BY em, arquivo").all(hoje)
    .forEach(u => upPor.set(u.arquivo, u));
  /* cada venda dos PDFs de hoje da coleta vai para o último deles que a
     trouxe, menos a que é de um PDF de OUTRA saída (que a deixou lá) */
  const ultimoArq = new Map(), horarioDe = new Map();
  { const todosHoje = [...new Set([].concat(...[...upPor.values()].map(u => idsDoUpload(u) || [])))];
    if(todosHoje.length) db.prepare(`SELECT id, horario_id FROM lote WHERE id IN (${todosHoje.map(() => '?').join(',')})`).all(...todosHoje)
      .forEach(x => horarioDe.set(x.id, x.horario_id)); }
  upPor.forEach((u, arq) => (idsDoUpload(u) || []).forEach(i => ultimoArq.set(i + '|' + u.horario_id, arq)));
  const mlDa = id => {
    const porArq = new Map();
    ultimoArq.forEach((arq, chave) => {
      const [i, h] = chave.split('|'); if(Number(h) !== id) return;
      const n = Number(i);
      if(dn.has(n) && saidaDoArq.get(dn.get(n)) !== id) return;
      const h0 = horarioDe.get(n);
      if(!dn.has(n) && h0 != null && deHoje.has(h0) && h0 !== id) return;   // sem dono, marcada noutra coleta
      if(!porArq.has(arq)) porArq.set(arq, []); porArq.get(arq).push(n);
    });
    if(!porArq.size) return null;
    const todos = [].concat(...porArq.values());
    const k = contaDoPdf(db, todos, id, ctx);
    const arqs = [...porArq.keys()].sort((a, b) => String(upPor.get(a).em).localeCompare(String(upPor.get(b).em)) || a.localeCompare(b));
    const ult = upPor.get(arqs[arqs.length - 1]);
    /* o botão "trazer" é o "mover para…" de UM PDF: o número dele é o que
       aquele PDF leva (③ REVISÃO, rodada 3); depois do clique, o próximo */
    const leva = arqs.map(a => ({ u:upPor.get(a), k:contaDoPdf(db, porArq.get(a), id, ctx) }))
      .filter(x => x.k.podem_vir > 0).sort((a, b) => b.k.podem_vir - a.k.podem_vir)[0] || null;
    return { arquivo: leva ? leva.u.arquivo : ult.arquivo, hora:horaDe(ult.arquivo), pdfs:arqs.length,
      no_arquivo:todos.length, aqui:k.aqui, sem_coleta: leva ? leva.k.sem_coleta : 0, podem_vir: leva ? leva.k.podem_vir : 0,
      pode_trazer: !!leva && (qualquer || !!(pessoa && pessoa.id && leva.u.usuario_id === pessoa.id)) };
  };
  const coletas = d.coletas.map(c => {
    const estado = agora < min(c.inicio) ? 'antes' : agora < min(c.fim) ? 'janela' : 'passou';
    return Object.assign({ id:c.id, ordem:c.ordem, inicio:c.inicio, fim:c.fim, corte:c.corte, corte_vespera:!!c.corte_vespera,
      rotulo:rotulo(c), estado, aceita: vale && estado !== 'passou' }, fechar(caixas.get(c.id), true, c.id), { ml: mlDa(c.id) });
  });
  const agencia = d.agencia ? Object.assign({ id:d.agencia.id, fim:d.agencia.fim, rotulo:rotulo(d.agencia), aceita: vale },
    fechar(caixas.get(d.agencia.id), false, d.agencia.id)) : null;
  /* o dia sem saída para escolher: sobe "sem saída", como o upload aceita */
  const semSaida = !!d.mudou || (d.sem_coleta && !(d.agencia && !d.rascunho));
  return { data:hoje, agora:R.hora(), preparacao_horas:d.preparacao_horas, pode_editar:!!qualquer,
    lancado:d.lancado, rascunho:d.rascunho, conferido:d.conferido, mudou:d.mudou, precisa_conferir:d.precisa_conferir,
    sem_coleta:d.sem_coleta, motivo:d.motivo, motivo_texto:d.motivo_texto, max_coletas:MAX_COLETAS,
    coletas, agencia, sem_saida_aceita: semSaida,
    sem_marca: fechar(semMarca, true, null), dia_seguinte: fechar(diaSeg, false, null), anteriores: fechar(anteriores, true, null),
    destinos: coletas.filter(c => c.aceita).map(c => ({ id:c.id, rotulo:c.rotulo })) };
}

module.exports = { registrarUpload, contaDoPdf, painelUpload, moverPdf, moverCaixas, repetidasFora, garantirSchema, preparacao, corteDe, mudarPreparacao, acrescentarColeta, blocos, rotuloOrigem, dia, lancar, semana, infoSemana, historia, saidaDeHoje, motivoSemMarca, rotulo,
  status, agenciaDeHoje, garantirSemana, confirmarSemana, conferir, tarefas, proximaColeta, MAX_COLETAS };
