/* bancada_conferencia.js — DONO UNICO da CONFERENCIA DA BANCADA (spec
 * PRODUCAO-MAPA-E-MOTOR §15, decisao do dono de 29/12/2026): "sempre acontece de
 * ter um acumulo de coisas nas telas seguintes … a lista nao bate 100% com o que
 * de fato existe na prateleira".
 *
 *   local 'revisao'    o carrinho da revisao: as persianas montadas (107)
 *   local 'embalagem'  a mesa da Embalagem: a fila `aguardando`
 *
 *   1. INICIAR  fotografa a lista. So o que esta na foto pode sair: a peca que
 *      chega no meio da conferencia nao e "nao achada".
 *   2. BIPAR    a etiqueta em serie marca aquela persiana; o SKU comum (a peca
 *      antiga, so na Embalagem) conta mais uma do SKU.
 *   3. TERMINAR o que esta na foto, continua na lista e nao foi achado vai para o
 *      Supervisor. Sem nada faltando, fecha sozinha.
 *   4. CONFIRMAR (producao.corrigir, na 401) tira da lista, com motivo — ou
 *      DESCARTAR, e nada muda.
 *
 * ⚠️ NAO MEXE EM SALDO: a peca revisada nunca somou (R-EST-01). A venda que
 *    ainda precisa da peca volta sozinha para as listas, pela conta de sempre.
 * ⚠️ NAO TRAVA NINGUEM: com a conferencia aberta, montar, revisar e embalar
 *    seguem. No confirmar, o que ja andou (ou esta reservado para quem embala)
 *    nao sai.
 * ⚠️ A peca achada que NAO esta na lista nunca entra nela por aqui: vai para a
 *    Revisao (R-EMB-02, sem excecao).
 */
'use strict';
const ETQ = require('./etiqueta_producao');
const MONT = require('./montagem_persiana');
const { Recusa } = ETQ;

const LOCAIS = { revisao:'Carrinho da revisão', embalagem:'Mesa da Embalagem' };
const up = s => String(s == null ? '' : s).trim().toUpperCase();
const pessoa = q => ({ id:q && q.id != null ? q.id : null, nome:(q && q.nome) || null });

function garantirSchema(db){
  MONT.garantirSchema(db);
  /* foto = a lista no inicio: [{ serie, persiana_id, fila_id, codigo }].
     achadas = os ids das persianas bipadas; contadas = { SKU: n } da peca antiga;
     fora = o que foi bipado e nao estava na lista. */
  db.exec(`CREATE TABLE IF NOT EXISTS bancada_conferencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT, local TEXT NOT NULL,
      situacao TEXT NOT NULL DEFAULT 'aberta',
      foto TEXT NOT NULL, achadas TEXT NOT NULL DEFAULT '[]', contadas TEXT NOT NULL DEFAULT '{}', fora TEXT NOT NULL DEFAULT '[]',
      iniciada_em TEXT DEFAULT (datetime('now','localtime')), iniciada_por TEXT, iniciada_por_id INTEGER,
      terminada_em TEXT, terminada_por TEXT, terminada_por_id INTEGER,
      decidida_em TEXT, decidida_por TEXT, decidida_por_id INTEGER, motivo TEXT, retiradas TEXT, faltou TEXT)`);
}
const local = l => { if(!LOCAIS[l]) throw new Recusa('Bancada desconhecida.', 404); return l; };

/* O que a lista tem agora. */
function lista(db, l){
  if(l === 'revisao') return db.prepare("SELECT id persiana_id, sku codigo, numero, montada_por, fim em, COALESCE(revisoes,0) v FROM persiana WHERE situacao='montada' ORDER BY id").all()
    .map(p => Object.assign(p, { serie:true, fila_id:null, rotulo:p.codigo + ' Nº ' + p.numero }));
  const col = MONT.ehSerieSql(db, 'f');
  return db.prepare(`SELECT f.id fila_id, UPPER(f.codigo) codigo, f.revisado_em em, f.modo, ${col} s,
      ${col === '0' ? 'NULL' : '(SELECT id FROM persiana WHERE revisao_id=f.revisao_id)'} persiana_id,
      ${col === '0' ? 'NULL' : '(SELECT numero FROM persiana WHERE revisao_id=f.revisao_id)'} numero
    FROM fila f WHERE f.situacao='aguardando' AND COALESCE(f.teste,0)=0 ORDER BY f.id`).all()
    .map(x => ({ serie:!!x.s, fila_id:x.fila_id, persiana_id:x.persiana_id, codigo:x.codigo, numero:x.numero, em:x.em, modo:x.modo,
      rotulo:x.s ? x.codigo + ' Nº ' + x.numero : x.codigo }));
}
/* ⚠️ A NUMERADA QUE ANDOU E VOLTOU NAO E A DA FOTO (③ REVISAO): na mesa, outra
   linha da fila; no carrinho, outra contagem de revisoes. So pelo id da persiana,
   o confirmar retirava a que tinha sido achada, e a linha nova dela somava +2. */
const chave = x => x.serie ? 'p' + x.persiana_id + (x.fila_id != null ? 'f' + x.fila_id : 'v' + (x.v || 0)) : 'f' + x.fila_id;

function abrir(r){ if(!r) return null; for(const k of ['foto','achadas','contadas','fora']) r[k] = JSON.parse(r[k]); return r; }
const pegar = (db, id) => abrir(db.prepare('SELECT * FROM bancada_conferencia WHERE id=?').get(+id));
const aberta = (db, l) => abrir(db.prepare("SELECT * FROM bancada_conferencia WHERE local=? AND situacao='aberta' ORDER BY id DESC LIMIT 1").get(l));

/* As linhas antigas da foto que sairam da fila APAGADAS ("Tirar da fila",
   "Desfazer"), e nao embaladas: a que sai por ali depois do "Terminei" e a
   fantasma, e nao se cobra de novo da peca contada (③ REVISAO, rodada 2). */
function apagadas(db, c){
  const m = {}, q = db.prepare('SELECT 1 FROM fila WHERE id=?');
  c.foto.filter(x => !x.serie).forEach(x => { if(!q.get(x.fila_id)) m[x.codigo] = (m[x.codigo] || 0) + 1; });
  return m;
}
/* O que falta achar: a foto que CONTINUA na lista, menos o achado. Da peca
   antiga nao se sabe qual e qual: sai a mais velha (a recente e a que esta na
   mesa), a regra do ajuste da fila de 04/11/2026. */
function faltando(db, c){
  /* ⚠️ DEPOIS DO "TERMINEI" VALE O QUE FALTOU NAQUELA HORA (③ REVISAO): a
     bancada embala as que contou antes de o Supervisor confirmar, e a conta ao
     vivo dizia "nada falta" com as fantasmas ainda na fila. Da peca antiga se
     guarda QUANTAS por SKU: as embaladas saem pela linha mais velha. */
  const cong = c.faltou ? JSON.parse(c.faltou) : null;
  if(cong){
    const agora = new Set(lista(db, c.local).map(chave)), sum = apagadas(db, c), out = c.foto.filter(x => x.serie && cong.series.indexOf(chave(x)) >= 0 && agora.has(chave(x)));
    for(const k of Object.keys(cong.antigas)) out.push(...c.foto.filter(x => !x.serie && x.codigo === k && agora.has(chave(x))).slice(0, Math.max(0, cong.antigas[k] - ((sum[k] || 0) - (cong.apagadas[k] || 0)))));
    return out;
  }
  const agora = new Set(lista(db, c.local).map(chave)), ach = new Set(c.achadas), antigas = {}, out = [];
  for(const x of c.foto){
    if(!agora.has(chave(x))) continue;
    if(x.serie){ if(!ach.has(x.persiana_id)) out.push(x); }
    else (antigas[x.codigo] = antigas[x.codigo] || []).push(x);
  }
  for(const k of Object.keys(antigas)){ const n = antigas[k].length - (c.contadas[k] || 0); if(n > 0) out.push(...antigas[k].slice(0, n)); }
  return out;
}

function resumo(db, c){
  const falta = faltando(db, c), fk = new Set(falta.map(chave)), porSku = {};
  for(const x of c.foto){ if(x.serie) continue; const o = porSku[x.codigo] = porSku[x.codigo] || { codigo:x.codigo, lista:0, contadas:c.contadas[x.codigo] || 0 }; o.lista++; }
  return { id:c.id, local:c.local, nome:LOCAIS[c.local], situacao:c.situacao, iniciada_em:c.iniciada_em, iniciada_por:c.iniciada_por,
    terminada_em:c.terminada_em, terminada_por:c.terminada_por,
    na_lista:c.foto.length, achadas:c.achadas.length + Object.keys(c.contadas).reduce((s, k) => s + c.contadas[k], 0),
    series:c.foto.filter(x => x.serie).map(x => ({ rotulo:x.rotulo, achada:c.achadas.indexOf(x.persiana_id) >= 0, saiu:c.achadas.indexOf(x.persiana_id) < 0 && !fk.has(chave(x)) })),
    antigas:Object.values(porSku), fora:c.fora,
    faltando:falta.map(x => ({ rotulo:x.rotulo, codigo:x.codigo, serie:x.serie, em:x.em })) };
}

/* O que a tela da bancada mostra: a aberta, a que espera o Supervisor, e ha
   quantos dias foi a ultima (nunca trava: so informa). */
function situacao(db, l){
  local(l); garantirSchema(db);
  const a = aberta(db, l), e = db.prepare("SELECT COUNT(*) n FROM bancada_conferencia WHERE local=? AND situacao='aguardando'").get(l).n;
  const u = db.prepare(`SELECT terminada_em em, terminada_por por, CAST(julianday(date('now','localtime')) - julianday(date(terminada_em)) AS INTEGER) dias
    FROM bancada_conferencia WHERE local=? AND situacao IN ('fechada','aguardando') ORDER BY terminada_em DESC, id DESC LIMIT 1`).get(l);
  return { aberta:a ? resumo(db, a) : null, aguardando:e, ultima:u || null, na_lista:lista(db, l).length };
}

function iniciar(db, l, quem){
  local(l); garantirSchema(db);
  const p = pessoa(quem);
  if(aberta(db, l)) throw new Recusa('Já há uma conferência aberta aqui: continue nela.', 409);
  if(db.prepare("SELECT 1 FROM bancada_conferencia WHERE local=? AND situacao='aguardando'").get(l))
    throw new Recusa('A última conferência ainda espera o Supervisor (401 Planejamento, aba Etiquetas da produção). Comece outra depois.', 409);
  const f = lista(db, l);
  if(!f.length) throw new Recusa('A lista está vazia: não há o que conferir.', 409);
  db.prepare('INSERT INTO bancada_conferencia (local, foto, iniciada_por, iniciada_por_id) VALUES (?,?,?,?)').run(l, JSON.stringify(f), p.nome, p.id);
  return situacao(db, l);
}

const gravar = (db, c) => db.prepare('UPDATE bancada_conferencia SET achadas=?, contadas=?, fora=? WHERE id=?')
  .run(JSON.stringify(c.achadas), JSON.stringify(c.contadas), JSON.stringify(c.fora), c.id);

/* A peca bipada que nao esta na foto: diz para onde levar. */
function ondeLevar(db, l, t){
  const p = db.prepare('SELECT situacao FROM persiana WHERE etiqueta_id=?').get(t.id), s = p && p.situacao;
  if(!p || s === 'montando') return 'a montagem dela não foi terminada; leve para a Montagem.';
  if(s === 'embalada') return 'já foi embalada: leve para o estoque.';
  if(s === 'revisada' && l === 'revisao') return 'já foi revisada: leve para a Embalagem.';
  if(s === 'revisada') return 'chegou depois do começo da conferência, ou já saiu da fila: confira na lista.';
  if(s === 'montada' && l === 'revisao') return 'chegou depois do começo da conferência: já está na lista.';
  return 'não passou pela Revisão: leve para a Revisão.';
}

function bipar(db, l, codigo){
  local(l);
  const c = aberta(db, l);
  if(!c) throw new Recusa('Nenhuma conferência aberta aqui.', 409);
  const t = ETQ.traduzir(db, codigo);
  if(t && (t.desconhecida || t.tipo !== 'PS')) throw new Recusa(t.desconhecida ? 'Etiqueta não reconhecida: ' + t.codigo + '.' : ETQ.rotulo(t) + ' é etiqueta de ' + (t.tipo === 'TC' ? 'tecido' : 'tubo') + ': bipe a etiqueta de SKU da persiana.');
  let msg, bom = true;
  if(t){
    const p = db.prepare('SELECT id FROM persiana WHERE etiqueta_id=?').get(t.id), rot = ETQ.rotulo(t);
    const x = p && c.foto.find(y => y.serie && y.persiana_id === p.id);
    if(!x){ bom = false; msg = rot + ' não está nesta lista: ' + ondeLevar(db, l, t); if(!c.fora.some(y => y.rotulo === rot)) c.fora.push({ rotulo:rot, texto:msg }); }
    else if(c.achadas.indexOf(p.id) >= 0){ bom = false; msg = rot + ' já foi bipada nesta conferência.'; }
    else { c.achadas.push(p.id); msg = rot + ' está aqui ✓'; }
  } else {
    const s = db.prepare('SELECT codigo FROM skus WHERE UPPER(codigo)=?').get(up(codigo));
    if(!s) throw new Recusa('Código não reconhecido: ' + up(codigo) + '.', 404);
    const k = up(s.codigo), tem = c.foto.filter(x => !x.serie && x.codigo === k).length, n = c.contadas[k] || 0;
    if(l === 'revisao'){ throw new Recusa('No carrinho só entram persianas com etiqueta numerada: bipe a etiqueta por fora da persiana. A peça sem número se revisa pelo SKU, e não se confere aqui.'); }
    if(n >= tem){ bom = false; msg = tem ? k + ': a lista só tem ' + tem + ' sem número, e as ' + tem + ' já foram contadas. Esta a mais vai para a Revisão.' : k + ' não está nesta lista: leve para a Revisão.'; c.fora.push({ rotulo:k, texto:msg }); }
    else { c.contadas[k] = n + 1; msg = k + ': ' + (n + 1) + ' de ' + tem + ' ✓'; }
  }
  gravar(db, c);
  return { bom, msg, situacao:situacao(db, l) };
}

/* A quantidade da peca antiga, digitada (0 ate o que a lista tem). */
function contar(db, l, codigo, qtd){
  local(l);
  const c = aberta(db, l), k = up(codigo), n = Number(qtd);
  if(!c) throw new Recusa('Nenhuma conferência aberta aqui.', 409);
  const tem = c.foto.filter(x => !x.serie && x.codigo === k).length;
  if(!tem) throw new Recusa(k + ' não está nesta lista.', 404);
  if(!Number.isInteger(n) || n < 0 || n > tem) throw new Recusa('A quantidade de ' + k + ' tem que ser um número de 0 a ' + tem + '. A peça a mais vai para a Revisão.');
  c.contadas[k] = n; gravar(db, c);
  return situacao(db, l);
}

function terminar(db, l, quem){
  local(l);
  const c = aberta(db, l), p = pessoa(quem);
  if(!c) throw new Recusa('Nenhuma conferência aberta aqui.', 409);
  const f = faltando(db, c);
  const cong = { series:f.filter(x => x.serie).map(chave), antigas:{}, apagadas:apagadas(db, c) };
  f.filter(x => !x.serie).forEach(x => { cong.antigas[x.codigo] = (cong.antigas[x.codigo] || 0) + 1; });
  db.prepare(`UPDATE bancada_conferencia SET faltou=?, situacao=?, terminada_em=datetime('now','localtime'), terminada_por=?, terminada_por_id=? WHERE id=?`)
    .run(JSON.stringify(cong), f.length ? 'aguardando' : 'fechada', p.nome, p.id, c.id);
  return { faltando:f.length, situacao:situacao(db, l) };
}
function cancelar(db, l){
  local(l);
  const c = aberta(db, l);
  if(!c) throw new Recusa('Nenhuma conferência aberta aqui.', 409);
  db.prepare("UPDATE bancada_conferencia SET situacao='cancelada', terminada_em=datetime('now','localtime') WHERE id=?").run(c.id);
  return situacao(db, l);
}

const pendentes = db => { garantirSchema(db); return db.prepare("SELECT id FROM bancada_conferencia WHERE situacao='aguardando' ORDER BY id").all().map(x => resumo(db, pegar(db, x.id))); };
function contarPendentes(db){
  garantirSchema(db);
  const r = db.prepare("SELECT COUNT(*) n, MIN(terminada_em) desde FROM bancada_conferencia WHERE situacao='aguardando'").get();
  return { n:r.n, desde:r.desde || null };
}

/* O Supervisor confirma: o que continua faltando sai da lista. A linha da fila
   sai como no "Tirar da fila" da Mesa, com a copia inteira em `retiradas`; a
   persiana em serie fica `retirada` — se aparecer, revisa-se de novo. */
function confirmar(db, id, motivo, quem){
  garantirSchema(db);
  const m = String(motivo || '').trim().slice(0, 300), p = pessoa(quem);
  if(!m) throw new Recusa('Diga o motivo.');
  return db.transaction(() => {
    const c = pegar(db, id);
    if(!c || c.situacao !== 'aguardando') throw new Recusa('Esta conferência já foi decidida.', 409);
    const R = require('./embalagem_reserva'), presas = c.local === 'embalagem' ? R.mapa(db) : new Map(), sai = [], ficou = [];
    for(const x of faltando(db, c)){
      if(x.fila_id != null && presas.has(x.fila_id)){ ficou.push(x.rotulo); continue; }
      const copia = x.fila_id != null ? db.prepare('SELECT * FROM fila WHERE id=?').get(x.fila_id) : null;
      if(x.fila_id != null) db.prepare("DELETE FROM fila WHERE id=? AND situacao='aguardando'").run(x.fila_id);
      if(x.persiana_id != null) db.prepare("UPDATE persiana SET situacao='retirada' WHERE id=?").run(x.persiana_id);
      sai.push({ rotulo:x.rotulo, codigo:x.codigo, persiana_id:x.persiana_id, fila:copia });
    }
    db.prepare(`UPDATE bancada_conferencia SET situacao='fechada', decidida_em=datetime('now','localtime'), decidida_por=?, decidida_por_id=?, motivo=?, retiradas=? WHERE id=?`)
      .run(p.nome, p.id, m, JSON.stringify(sai), c.id);
    return { retiradas:sai.map(x => x.rotulo), ficaram:ficou };
  })();
}
function descartar(db, id, quem){
  const p = pessoa(quem);
  const r = db.prepare(`UPDATE bancada_conferencia SET situacao='descartada', decidida_em=datetime('now','localtime'), decidida_por=?, decidida_por_id=? WHERE id=? AND situacao='aguardando'`).run(p.nome, p.id, +id);
  if(!r.changes) throw new Recusa('Esta conferência já foi decidida.', 409);
  return true;
}

/* As montagens e os cortes abertos (de qualquer pessoa), o mais velho em cima. */
function lotesAbertos(db){
  garantirSchema(db);
  const H = "CAST((julianday('now','localtime') - julianday(inicio)) * 1440 AS INTEGER) ha_min";
  return db.prepare(`SELECT 'montagem' tipo, id, sku descricao, quantidade, usuario_nome por, inicio, ${H} FROM montagem_lote WHERE situacao='aberto'
    UNION ALL SELECT 'corte', id, COALESCE(descricao,item), quantidade, usuario_nome, inicio, ${H} FROM corte_lote WHERE situacao='aberto' ORDER BY inicio`).all();
}
function cancelarLote(db, tipo, id){
  if(tipo === 'montagem') return MONT.cancelarLote(db, id);
  if(tipo === 'corte') return require('./corte_bancada').cancelarLote(db, id);
  throw new Recusa('Tipo desconhecido.');
}

module.exports = { Recusa, LOCAIS, garantirSchema, situacao, iniciar, bipar, contar, terminar, cancelar, pendentes, contarPendentes, confirmar, descartar, lotesAbertos, cancelarLote };
