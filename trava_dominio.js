/* A TRAVA DA 201 (spec CONFERENCIA-CARRINHOS, fase 3, R-TRV-01 a 04 e §7).
 *
 * DONO ÚNICO de "a Etiqueta de Venda pode imprimir etiqueta nova?". A
 * /api/embalar, o bipe do SKU, a tela e a central de pendências perguntam
 * aqui; ninguém escreve a régua de novo.
 *
 * TRAVA = caixa impressa num dia ANTERIOR e ainda sem conferência, fora de
 * qualquer saída — ADIANTADA OU NÃO (D18; o dono, 25/11/2026: "se essas 15
 * peças tivessem ficado sem a conferência, a tela precisa travar"), e o sob
 * medida igual (D19). Vale para todo mundo (D11).
 *
 * ⚠️ O QUE SOLTA (R-TRV-03): o bipe na 202 (`conferido_em`), separar como
 * venda cancelada (`estagio='cancelado'`), ou um Supervisor marcar "caixa não
 * encontrada" (`nao_encontrada_em`, com motivo) — que vira pendência na 204.
 *
 * ⚠️ A REIMPRESSÃO NUNCA TRAVA (R-TRV-02), mas reimprimir uma caixa que ESTÁ
 * travando abre a pendência da "caixa reimpressa no dia seguinte" (§7, D6): a
 * reimpressão não pede motivo, e é assim que o sistema reconhece sozinho a
 * persiana que pode ter sumido. "Perdida" abre o PEDIDO de ajuste −1 por peça
 * — outra pessoa aprova (R-EST-20); nada aqui mexe em saldo.
 *
 * ⚠️ NENHUMA FUNÇÃO DAQUI ABRE TRANSAÇÃO, menos `decidirReimpressa`, que
 * precisa desfazer os pedidos de ajuste se um deles for recusado.
 */
const AJUSTE = require('./ajuste_dominio');
const R = require('./relogio');

function garantirSchema(db){
  const cols = ['nao_encontrada_em TEXT','nao_encontrada_por TEXT','nao_encontrada_por_id INTEGER',
    'nao_encontrada_motivo TEXT','nao_encontrada_resolvida_em TEXT','nao_encontrada_resolvida_por TEXT',
    'nao_encontrada_resolvida_por_id INTEGER','nao_encontrada_resposta TEXT'];
  for(const c of cols){ try{ db.exec('ALTER TABLE lote ADD COLUMN ' + c); }catch(e){} }
  db.exec(`CREATE TABLE IF NOT EXISTS caixa_reimpressa (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    lote_id           INTEGER,
    reimpressa_em     TEXT DEFAULT (datetime('now','localtime')),
    reimpresso_por    TEXT,
    reimpresso_por_id INTEGER,
    status            TEXT DEFAULT 'pendente',
    decidido_em       TEXT,
    decidido_por      TEXT,
    decidido_por_id   INTEGER,
    ajustes           TEXT,
    teste             INTEGER DEFAULT 0
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS ix_caixa_reimpressa ON caixa_reimpressa(status, lote_id)');
  /* COLETA-EM-SEQUENCIA: o "a coleta não passou" (fim_dia) solta a caixa da trava
     de entrega e da esquecida; e a data a partir da qual a caixa esquecida trava
     (uma vez só: a do deploy). Sem ela, o passivo antigo de caixa conferida que
     ninguém deu saída travaria a 201 no primeiro dia. */
  try{ require('./fim_dia').garantir(db); }catch(e){}
  db.exec('CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT);');
  /* ⚠️ O DIA SEGUINTE AO DEPLOY (③ REVISÃO): o deploy é à noite, e as caixas
     devidas nesse dia, conferidas e sem a entrega fechada, travariam a 201 na
     manhã seguinte — antes de alguém ter visto a regra. */
  try{ db.prepare("INSERT INTO config (chave,valor) VALUES ('seq_desde',?) ON CONFLICT(chave) DO NOTHING").run(R.somarDias(R.hoje(), 1)); }catch(e){}
}

function erro(status, mensagem, extra){
  const e = new Error(mensagem); e.status = status; if(extra) Object.assign(e, { extra }); return e;
}

/* A RÉGUA, numa frase só. `embalado` e sem `conferido_em` é a caixa impressa
   esperando o bipe (a conferida de coleta vira `carregado`; a de agência fica
   `embalado` COM `conferido_em`). */
const ESPERANDO_BIPE = `l.estagio='embalado' AND l.conferido_em IS NULL AND l.embalado_em IS NOT NULL
  AND date(l.embalado_em) < date('now','localtime')
  AND l.saida_id IS NULL AND l.saiu_em IS NULL AND l.retirado_em IS NULL
  AND COALESCE(l.teste,0)=0
  AND COALESCE(l.cancelada_varias,0)=0`;
/* ⚠️ A CAIXA DE VÁRIAS COM ITEM CANCELADO FICA FORA (decisão do dono,
   25/11/2026): ela não é cancelada sozinha e espera decisão no card "Canceladas
   depois da etiqueta"; travar a 201 por ela obrigaria a bipá-la (baixando a
   peça cancelada) ou a marcá-la "não encontrada" com ela na mão. É a mesma
   régua do passivo das nunca conferidas. */
const TRAVA = ESPERANDO_BIPE + ' AND l.nao_encontrada_em IS NULL';

/* ── COLETA-EM-SEQUENCIA (R-SEQ-03, D2, D6, D7) ───────────────────────────
   CONFERIDA E AINDA NA FÁBRICA: a caixa bipada que ninguém entregou (carrinho
   ou Carro da agência, sem saída). É a régua do `carrinho_dominio.NA_FABRICA`,
   com o apelido. */
const CONF_NA_FABRICA = `l.conferido_em IS NOT NULL AND l.saida_id IS NULL AND l.saiu_em IS NULL
  AND l.retirado_em IS NULL AND l.estagio IN ('carregado','embalado')
  AND COALESCE(l.teste,0)=0 AND COALESCE(l.cancelada_varias,0)=0`;
/* O dia em que a caixa tinha de sair: a data de despacho, ou o dia da impressão. */
const DEVIDA = "COALESCE(l.despachar_em, date(l.embalado_em))";
/* D6: o "🚚 A coleta não passou" solta a caixa ESQUECIDA quando ela está na
   marcação do ÚLTIMO dia marcado antes de hoje (o caminhão não veio; hoje ela
   espera o de hoje e volta à trava de entrega se ninguém a entregar). Marca
   antiga, com outro dia marcado depois sem ela, não solta (③ REVISÃO). */
const SOLTA_ONTEM = `EXISTS (SELECT 1 FROM fim_dia f, json_each(f.ids) j
  WHERE CAST(j.value AS INTEGER)=l.id AND COALESCE(f.teste,0)=0 AND f.dia >= ${DEVIDA}
    AND f.dia=(SELECT MAX(f2.dia) FROM fim_dia f2 WHERE f2.dia < ? AND COALESCE(f2.teste,0)=0))`;
/* A caixa marcada "não encontrada" e depois achada e bipada volta às travas. */
const NAO_PERDIDA = `(l.nao_encontrada_em IS NULL OR l.conferido_em > l.nao_encontrada_em)`;
/* A marcação de HOJE da caixa (para a trava de entrega): a hora em que foi feita
   decide se vale para a coleta dela. */
function marcadaHoje(db, hoje){
  const m = new Map();
  try{
    db.prepare("SELECT * FROM fim_dia WHERE dia=? AND COALESCE(teste,0)=0").all(hoje).forEach(f => {
      let ids = [], em = {}; try{ ids = JSON.parse(f.ids || '[]'); }catch(e){}
      try{ em = JSON.parse(f.ids_em || '{}') || {}; }catch(e){}
      /* a hora em que ESTA caixa foi marcada; a linha de antes da coluna, a da linha */
      ids.forEach(i => m.set(Number(i), String(em[i] || f.em || '').slice(11, 16)));
    });
  }catch(e){}
  return m;
}
function desde(db){
  try{ const r = db.prepare("SELECT valor FROM config WHERE chave='seq_desde'").get(); return r ? r.valor : R.hoje(); }
  catch(e){ return R.hoje(); }
}
/* D7 — A CAIXA ESQUECIDA: CONFERIDA num dia anterior, devida num dia anterior e
   ainda na fábrica (sem entrega, sem "a coleta não passou" no último dia marcado,
   sem "caixa não encontrada"). Trava a 201 inteira, como a não conferida de
   ontem. A conferida HOJE (a atrasada impressa hoje) não é esquecida: é da trava
   de entrega (③ REVISÃO). Só a devida a partir do deploy (`seq_desde`). */
function esquecidas(db, op){
  const hoje = R.hoje(), todas = !!(op && op.todas);   // todas: sem o corte do deploy (o diagnóstico)
  return db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.envio, l.carrinho, l.modalidade, l.despachar_em,
      l.embalado_em, l.conferido_em, ${DEVIDA} devida
    FROM lote l WHERE ${CONF_NA_FABRICA} AND ${NAO_PERDIDA}
      AND date(l.conferido_em) < ? AND ${DEVIDA} < ? AND ${DEVIDA} >= ? AND NOT ${SOLTA_ONTEM}
    ORDER BY ${DEVIDA}, l.id`).all(hoje, hoje, todas ? '0000-00-00' : desde(db), hoje);
}
const ehEsquecida = (db, id) => esquecidas(db).some(c => c.id === Number(id));

/* A TRAVA DE ENTREGA (R-SEQ-03, D2): a venda do DIA SEGUINTE só imprime com o
   dia de hoje entregue. Trava quando existe, de hoje:
   (a) caixa impressa hoje, devida até hoje, e não conferida;
   (b) caixa conferida de uma COLETA cuja janela já terminou, ainda no carrinho;
   (c) caixa de AGÊNCIA conferida, passado o horário de despacho, sem a viagem.
   A conferida de uma coleta que ainda não passou NÃO trava (opção a do dono).
   O "a coleta não passou" (D6) solta (b) e (c). Ninguém passa por cima (D4). */
const DIAS = ['dom','seg','ter','qua','qui','sex','sab'];
const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
function travaEntrega(db){
  const hoje = R.hoje(), agora = hm(R.hora());
  const H = require('./coleta_horario');
  let d; try{ d = H.dia(db, hoje); }catch(e){ d = { coletas:[], rascunho:false, sem_coleta:false, agencia:null }; }
  const coletas = d.rascunho ? [] : d.coletas;
  const porId = new Map(coletas.map(c => [c.id, c]));
  const ultima = coletas.length ? coletas.reduce((a, c) => hm(c.fim) > hm(a.fim) ? c : a) : null;
  let despacho = d.agencia && !d.rascunho ? d.agencia.fim : null;
  if(!despacho){ try{ const r = db.prepare('SELECT valor FROM config WHERE chave=?').get('despacho_' + DIAS[R.diaSemana(hoje)]); despacho = r && r.valor || '15:00'; }catch(e){ despacho = '15:00'; } }
  const naoConf = db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.modalidade, l.horario_id FROM lote l
    WHERE l.estagio='embalado' AND l.conferido_em IS NULL AND date(l.embalado_em)=? AND ${DEVIDA} <= ?
      AND l.saida_id IS NULL AND l.saiu_em IS NULL AND l.retirado_em IS NULL
      AND COALESCE(l.teste,0)=0 AND COALESCE(l.cancelada_varias,0)=0 AND l.nao_encontrada_em IS NULL
    ORDER BY l.id`).all(hoje, hoje);
  /* a conferida devida até hoje — a atrasada conferida hoje e a que ficou de
     ontem com "a coleta não passou" esperam o caminhão de HOJE (③ REVISÃO) */
  /* ③ REVISÃO, rodada 2: a conferida de antes do deploy (`seq_desde`) só conta
     se foi devida ou conferida HOJE — o passivo antigo não trava a entrega. */
  const conf = db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.modalidade, l.horario_id, l.carrinho FROM lote l
    WHERE ${CONF_NA_FABRICA} AND ${NAO_PERDIDA} AND ${DEVIDA} <= ?
      AND (${DEVIDA} = ? OR date(l.conferido_em) = ? OR ${DEVIDA} >= ?) ORDER BY l.id`).all(hoje, hoje, hoje, desde(db));
  const marca = marcadaHoje(db, hoje);
  const parado = [];
  for(const c of conf){
    if(c.modalidade === 'coleta'){
      if(d.sem_coleta) continue;
      const h = porId.get(c.horario_id) || ultima;   // sem coleta marcada: a última do dia
      if(!h || hm(h.fim) > agora) continue;
      /* D6: "a coleta não passou" de hoje solta, se marcado depois do fim da
         janela da coleta dela (marcar cedo não desliga a tarde, ③ REVISÃO) */
      if(marca.has(c.id) && hm(marca.get(c.id)) >= hm(h.fim)) continue;
      parado.push(Object.assign(c, { coleta: h.inicio + '–' + h.fim }));
    }
    /* a agência: o "a coleta não passou" marcado depois do despacho também solta
       (R-SEQ-03 lista o D6 entre o que solta as três; o verificador não
       confirmou a mudança disso na ③ REVISÃO) */
    else if(hm(despacho) <= agora){
      if(marca.has(c.id) && hm(marca.get(c.id)) >= hm(despacho)) continue;
      parado.push(Object.assign(c, { coleta: null, agencia: despacho }));
    }
  }
  /* agrupa a conferida parada por destino, para a frase dizer "Carrinho B" */
  const destinos = {};
  parado.forEach(c => { const k = c.carrinho || '(sem carrinho)'; (destinos[k] = destinos[k] || []).push(c); });
  const n = naoConf.length + parado.length;
  return { travada: n > 0, n, nao_conferidas: naoConf, paradas: parado,
    destinos: Object.keys(destinos).map(k => ({ carrinho:k, n:destinos[k].length,
      coleta: destinos[k][0].coleta, agencia: destinos[k][0].agencia || null })) };
}
function fraseEntrega(t){
  if(!t || !t.travada) return null;
  const p = [];
  t.destinos.forEach(x => p.push(x.n + (x.n === 1 ? ' caixa' : ' caixas') + ' no ' +
    (x.carrinho === 'AG' ? 'Carro da agência' : x.carrinho === '(sem carrinho)' ? 'canto, sem carrinho' : 'Carrinho ' + x.carrinho) +
    (x.coleta ? ' (coleta ' + x.coleta + ', já passou)' : x.agencia ? ' (agência, passou das ' + x.agencia + ')' : '')));
  if(t.nao_conferidas.length) p.push(t.nao_conferidas.length + (t.nao_conferidas.length === 1 ? ' caixa impressa hoje e ainda não bipada' : ' caixas impressas hoje e ainda não bipadas'));
  return 'Antes de adiantar, termine o dia de hoje: ' + p.join(' · ') +
    '. Na Conferência, feche a entrega (ou marque "a coleta não passou") e bipe o que falta.';
}

function caixas(db){
  return db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.envio, l.impresso_por, l.embalado_em,
      l.despachar_em, l.modalidade,
      CASE WHEN l.despachar_em > date(l.embalado_em) THEN 1 ELSE 0 END adiantada,
      COALESCE((SELECT SUM(COALESCE(i.qtd,1)) FROM lote_item i WHERE i.lote_id=l.id),1) pecas,
      (SELECT COUNT(*) FROM caixa_reimpressa c WHERE c.lote_id=l.id) reimpressa
    FROM lote l WHERE ` + TRAVA + ` ORDER BY l.embalado_em, l.id`).all();
}
function estaTravando(db, id){
  return !!db.prepare('SELECT 1 FROM lote l WHERE l.id=? AND ' + TRAVA).get(id);
}
/* A conta que falhar (banco sem as colunas — só um banco de teste mínimo; o de
   produção sempre as tem, o exp_route as cria) NÃO derruba a bancada: vai ao log
   e a resposta diz `erro`, nunca "zero caixas" calado. */
function travada(db){
  let c;
  try{ c = caixas(db); }
  catch(e){ console.log('[trava] não consegui conferir a trava da 201: ' + e.message);
    return { travada:false, n:0, caixas:[], erro:'não consegui conferir a trava' }; }
  let e = [];
  try{ e = esquecidas(db); }catch(x){ console.log('[trava] não consegui conferir as caixas esquecidas: ' + x.message); }
  return { travada: c.length + e.length > 0, n: c.length, caixas: c, esquecidas: e };
}
function frase(n, nEsq){
  const p = [];
  if(n) p.push(n + (n === 1 ? ' caixa impressa num dia anterior ainda não foi conferida'
    : ' caixas impressas em dias anteriores ainda não foram conferidas'));
  if(nEsq) p.push(nEsq + (nEsq === 1 ? ' caixa conferida num dia anterior ainda não saiu da fábrica'
    : ' caixas conferidas em dias anteriores ainda não saíram da fábrica'));
  return p.join(', e ') + '. ' + (n ? 'Bipe essas caixas na Conferência' + (nEsq ? ' e feche a entrega' : '') :
    'Feche a entrega delas na Conferência (ou marque "a coleta não passou")') + ' para liberar.';
}

/* "CAIXA NÃO ENCONTRADA" (R-TRV-03): sem persiana para repor, um Supervisor
   solta a trava com motivo. A caixa não muda de estágio nem de saldo — a venda
   está parada e vira pendência na 204 (decidir com o ML). Se ela aparecer e for
   bipada, sai da pendência sozinha (a conta pede `conferido_em IS NULL`). */
function marcarNaoEncontrada(db, { id, motivo, quem }){
  const m = String(motivo || '').trim();
  if(!m) throw erro(400, 'escreva o motivo');
  const o = db.prepare('SELECT id, nao_encontrada_em FROM lote WHERE id=?').get(Number(id));
  if(!o) throw erro(404, 'caixa não encontrada no sistema');
  const o2 = db.prepare('SELECT conferido_em FROM lote WHERE id=?').get(o.id) || {};
  if(o.nao_encontrada_em && !(o2.conferido_em && o2.conferido_em > o.nao_encontrada_em))
    throw erro(409, 'esta caixa já foi marcada como não encontrada');
  /* além da caixa de dia anterior sem bipe: a esquecida (conferida e não saiu)
     e a impressa hoje e não bipada da trava de entrega (③ REVISÃO) */
  const travaHoje = () => { try{ const t = travaEntrega(db); return t.nao_conferidas.concat(t.paradas).some(c => c.id === o.id); }catch(e){ return false; } };
  if(!estaTravando(db, o.id) && !ehEsquecida(db, o.id) && !travaHoje()) throw erro(409, 'esta caixa não está travando a Etiqueta de Venda');
  /* ③ REVISÃO, rodada 3: a caixa que não se acha SAI do carrinho (como o "não
     achei" da recontagem, R-CRR-04) — senão a entrega do carrinho a levava como
     se tivesse ido, e a pendência sumia calada; e marcar de novo REABRE a
     pendência que já tinha sido resolvida. */
  db.prepare(`UPDATE lote SET nao_encontrada_em=datetime('now','localtime'), nao_encontrada_por=?,
      nao_encontrada_por_id=?, nao_encontrada_motivo=?, carrinho=NULL,
      nao_encontrada_resolvida_em=NULL, nao_encontrada_resolvida_por=NULL,
      nao_encontrada_resolvida_por_id=NULL, nao_encontrada_resposta=NULL WHERE id=?`)
    .run(quem.nome || '', quem.id != null ? quem.id : null, m, o.id);
  return { ok:true, id:o.id };
}
/* a pendência vale também para a caixa CONFERIDA que não saiu (a esquecida,
   COLETA-EM-SEQUENCIA): ela some quando sai da fábrica. A marcada antes de
   conferida continua saindo da pendência no bipe, como sempre. */
const NAO_ENCONTRADA = `l.nao_encontrada_em IS NOT NULL AND l.nao_encontrada_resolvida_em IS NULL
  AND ((l.conferido_em IS NULL AND l.estagio='embalado') OR (l.conferido_em IS NOT NULL AND l.conferido_em < l.nao_encontrada_em AND l.estagio IN ('carregado','embalado')
       AND l.saida_id IS NULL AND l.retirado_em IS NULL))
  AND l.saiu_em IS NULL AND COALESCE(l.teste,0)=0`;
function naoEncontradas(db){
  try{
    return db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.envio, l.nao_encontrada_em, l.nao_encontrada_por,
        l.nao_encontrada_motivo FROM lote l WHERE ` + NAO_ENCONTRADA + ' ORDER BY l.nao_encontrada_em').all();
  }catch(e){ return []; }
}
function resolverNaoEncontrada(db, { id, resposta, quem }){
  const t = String(resposta || '').trim();
  if(!t) throw erro(400, 'escreva o que foi decidido');
  const o = db.prepare('SELECT l.id FROM lote l WHERE l.id=? AND ' + NAO_ENCONTRADA).get(Number(id));
  if(!o) throw erro(409, 'esta caixa não está esperando decisão');
  db.prepare(`UPDATE lote SET nao_encontrada_resolvida_em=datetime('now','localtime'), nao_encontrada_resolvida_por=?,
      nao_encontrada_resolvida_por_id=?, nao_encontrada_resposta=? WHERE id=?`)
    .run(quem.nome || '', quem.id != null ? quem.id : null, t, o.id);
  return { ok:true };
}

/* A CAIXA REIMPRESSA NO DIA SEGUINTE (§7, D6). Chamada pela /api/reimprimir
   DENTRO da transação dela, e ANTES de gravar: depois da reimpressão a caixa
   continua travando do mesmo jeito, então a pergunta é a mesma. Uma pendência
   aberta por caixa. */
/* ⚠️ A "NÃO ENCONTRADA" TAMBÉM CONTA (③ REVISÃO, 25/11/2026): ela saiu da trava,
   mas continua sendo a caixa de um dia anterior sem bipe — e é a mais provável de
   ser reposta e reimpressa. Pela régua da trava ela escapava, e a persiana
   perdida não deixava rastro. */
function registrarReimpressa(db, { lote_id, quem }){
  if(!db.prepare('SELECT 1 FROM lote l WHERE l.id=? AND ' + ESPERANDO_BIPE).get(lote_id)) return null;
  if(db.prepare("SELECT 1 FROM caixa_reimpressa WHERE lote_id=? AND status='pendente'").get(lote_id)) return null;
  return db.prepare('INSERT INTO caixa_reimpressa (lote_id,reimpresso_por,reimpresso_por_id) VALUES (?,?,?)')
    .run(lote_id, quem.usuario_nome || quem.nome || '', quem.usuario_id != null ? quem.usuario_id : (quem.id != null ? quem.id : null)).lastInsertRowid;
}
function reimpressas(db){
  try{
    return db.prepare(`SELECT c.id, c.lote_id, c.reimpressa_em, c.reimpresso_por, l.codigo, l.buyer, l.nf, l.envio,
        CASE WHEN l.conferido_em IS NOT NULL OR l.baixado_em IS NOT NULL THEN 1 ELSE 0 END conferida
      FROM caixa_reimpressa c JOIN lote l ON l.id=c.lote_id
      WHERE c.status='pendente' AND COALESCE(c.teste,0)=0 ORDER BY c.reimpressa_em`).all();
  }catch(e){ return []; }
}
const DECISOES = { achei:'achei a caixa velha', perdida:'persiana perdida', so_etiqueta:'foi só a etiqueta' };

/* As peças da caixa por SKU, para o pedido de ajuste: a caixa de várias pelo
   `lote_item` (persiana, §5 #23); o sob medida não usa estoque (§7) e fica fora. */
function pecasPorSku(db, lote_id){
  const l = db.prepare('SELECT codigo FROM lote WHERE id=?').get(lote_id);
  let itens = db.prepare('SELECT UPPER(codigo) codigo, COALESCE(qtd,1) qtd FROM lote_item WHERE lote_id=?').all(lote_id);
  if(!itens.length) itens = [{ codigo:String(l.codigo || '').toUpperCase(), qtd:1 }];
  const sob = db.prepare('SELECT COALESCE(m.sob_medida,0) s FROM skus s LEFT JOIN modelo m ON m.id=s.modelo_id WHERE s.codigo=?');
  const por = {};
  for(const i of itens){ const r = sob.get(i.codigo); if(r && r.s) continue; por[i.codigo] = (por[i.codigo] || 0) + i.qtd; }
  return por;
}

function decidirReimpressa(db, { id, decisao, quem }){
  if(!DECISOES[decisao]) throw erro(400, 'escolha: achei a caixa velha, persiana perdida ou foi só a etiqueta');
  const c = db.prepare('SELECT c.*, l.nf, l.conferido_em, l.baixado_em FROM caixa_reimpressa c JOIN lote l ON l.id=c.lote_id WHERE c.id=?').get(Number(id));
  if(!c) throw erro(404, 'pendência não encontrada');
  if(c.status !== 'pendente') throw erro(409, 'esta caixa já foi decidida (' + (DECISOES[c.status] || c.status) + ')');
  /* ⚠️ "PERDIDA" SÓ DEPOIS DO BIPE (③ REVISÃO, 25/11/2026): a perda é a SEGUNDA
     persiana — a reposição, que baixou ao ser bipada. Com a caixa ainda sem bipe
     a reposição pode nem acontecer, e mais tarde o passivo das nunca conferidas
     daria a baixa dela: o −1 do ajuste baixaria a mesma peça de novo. */
  /* A régua é "a caixa reimpressa já BAIXOU?" (③ REVISÃO, rodada 2): o bipe da
     Conferência baixa, e o passivo das nunca conferidas também (com
     `conferido_em` vazio, R-PAS-02) — pelo `conferido_em` só, a pendência da
     caixa que saiu pelo passivo nunca aceitaria "perdida". */
  if(decisao === 'perdida' && !c.conferido_em && !c.baixado_em)
    throw erro(409, 'bipe a caixa reimpressa na Conferência antes: a persiana só está perdida depois que a reposta saiu');
  return db.transaction(() => {
    const feitos = [];
    if(decisao === 'perdida'){
      const por = pecasPorSku(db, c.lote_id);
      for(const cod of Object.keys(por).sort()){
        const p = AJUSTE.pedir(db, { codigo:cod, delta:-por[cod],
          motivo:'Persiana perdida (caixa da NF ' + (c.nf || '—') + ' reimpressa no dia seguinte)',
          quem:{ id:quem.id, nome:quem.nome } });
        feitos.push({ id:p.id, codigo:cod, delta:p.delta });
      }
    }
    db.prepare(`UPDATE caixa_reimpressa SET status=?, decidido_em=datetime('now','localtime'), decidido_por=?,
        decidido_por_id=?, ajustes=? WHERE id=?`)
      .run(decisao, quem.nome || '', quem.id != null ? quem.id : null, feitos.length ? JSON.stringify(feitos) : null, c.id);
    return { ok:true, decisao, ajustes:feitos };
  })();
}

/* As duas linhas da central (pendencias_dominio): número e há quanto tempo. */
function contarNaoEncontradas(db){
  const r = naoEncontradas(db); return { n:r.length, desde:r.length ? r[0].nao_encontrada_em : null };
}
function contarReimpressas(db){
  const r = reimpressas(db); return { n:r.length, desde:r.length ? r[0].reimpressa_em : null };
}

module.exports = { garantirSchema, TRAVA, ESPERANDO_BIPE, caixas, travada, esquecidas, travaEntrega, fraseEntrega, estaTravando, frase, marcarNaoEncontrada,
  naoEncontradas, resolverNaoEncontrada, registrarReimpressa, reimpressas, decidirReimpressa, DECISOES,
  contarNaoEncontradas, contarReimpressas, erro };
