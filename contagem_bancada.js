/* contagem_bancada.js — DONO UNICO da CONTAGEM DA MESA DA EMBALAGEM (spec
 * CONTAGEM-DA-BANCADA, decisao do dono de 30/12/2026, R-BAN-04): "preciso fazer
 * com que apareça toda a lista de SKU que trabalhamos e lançar a quantidade de
 * cada uma que tem, e o admin ou supervisor aprovar".
 *
 * Substitui, na 102, a conferencia por bipe (bancada_conferencia.js), que so
 * sabia TIRAR o que nao existe. O carrinho da Revisao (101) continua nela.
 *
 *   1. CONTAR    todos os SKUs de persiana, sem o numero do sistema (cega).
 *   2. TERMINAR  o branco vale zero, com confirmacao. O SKU que nao bate e tem
 *                peca numerada pede o bipe das numeradas dele.
 *   3. APROVAR   (producao.corrigir, 401) SKU a SKU: a peca a menos sai da fila e
 *                a peca a mais entra. Quem contou nao aprova.
 *
 * ⚠️ NAO MEXE EM SALDO: o +1 e do ultimo bipe da embalagem (R-EST-02).
 * ⚠️ APLICA A DIFERENCA contado − lista NA HORA EM QUE SE DIGITOU, nunca o numero
 *    contado: a bancada continua embalando ate a aprovacao.
 * ⚠️ A NUMERADA NUNCA REVISADA NAO ENTRA (vai para a Revisao), E A JA EMBALADA
 *    TAMBEM NAO: somaria +2. A sem numero entra pela aprovacao — e a unica
 *    excecao da R-EMB-02.
 */
'use strict';
const ETQ = require('./etiqueta_producao');
const MONT = require('./montagem_persiana');
const QUEM = require('./quem');
const { Recusa } = ETQ;

const up = s => String(s == null ? '' : s).trim().toUpperCase();
const pessoa = q => ({ id:q && q.id != null ? q.id : null, nome:(q && q.nome) || null });
const AGORA = "datetime('now','localtime')";
const J = JSON.parse, S = JSON.stringify;

function garantirSchema(db){
  require('./bancada_conferencia').garantirSchema(db);   // e a montagem_persiana, por ela
  /* `foto` = as linhas da fila de cada SKU no comeco; `pessoas` = quem digitou,
     bipou ou terminou (nenhuma delas aprova). */
  db.exec(`CREATE TABLE IF NOT EXISTS bancada_contagem (
      id INTEGER PRIMARY KEY AUTOINCREMENT, situacao TEXT NOT NULL DEFAULT 'aberta', parcial INTEGER NOT NULL DEFAULT 0,
      foto TEXT NOT NULL, pessoas TEXT NOT NULL DEFAULT '[]',
      iniciada_em TEXT DEFAULT (${AGORA}), iniciada_por TEXT, iniciada_por_id INTEGER,
      terminada_em TEXT, terminada_por TEXT, terminada_por_id INTEGER);
    CREATE TABLE IF NOT EXISTS bancada_contagem_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT, contagem_id INTEGER NOT NULL, codigo TEXT NOT NULL,
      contado INTEGER, foto TEXT, bipadas TEXT NOT NULL DEFAULT '[]', pede_bipe INTEGER NOT NULL DEFAULT 0, bipado INTEGER NOT NULL DEFAULT 0,
      estado TEXT NOT NULL DEFAULT 'aberto', aviso TEXT, diferenca TEXT,
      contado_por TEXT, contado_por_id INTEGER, contado_em TEXT,
      decidido_por TEXT, decidido_por_id INTEGER, decidido_em TEXT, motivo TEXT, resultado TEXT,
      UNIQUE (contagem_id, codigo))`);
  /* De qual contagem veio a peca que entrou sem revisao (§17: no fim). */
  try{ if(!db.prepare("SELECT 1 FROM pragma_table_info('fila') WHERE name='contagem_id'").get()) db.exec('ALTER TABLE fila ADD COLUMN contagem_id INTEGER'); }
  catch(e){ if(!/no such table/.test(e.message)) throw e; }
}

/* As linhas `aguardando`, por SKU: [{ f:fila_id, p:persiana_id, r:rotulo }]. */
function lista(db){
  const col = MONT.ehSerieSql(db, 'f'), m = {};
  db.prepare(`SELECT f.id f, UPPER(f.codigo) c, ${col === '0' ? 'NULL' : '(SELECT id FROM persiana WHERE revisao_id=f.revisao_id)'} p,
      ${col === '0' ? 'NULL' : '(SELECT numero FROM persiana WHERE revisao_id=f.revisao_id)'} n
    FROM fila f WHERE f.situacao='aguardando' AND COALESCE(f.teste,0)=0 ORDER BY f.id`).all()
    .forEach(x => { (m[x.c] = m[x.c] || []).push(x.p != null ? { f:x.f, p:x.p, r:x.c + ' Nº ' + x.n } : { f:x.f }); });
  return m;
}
/* ⚠️ QUEM ESTAVA COM PECA NA MAO NA HORA DE DIGITAR FICA NA FOTO (③ REVISAO): so
   pelas reservas do "Terminei", a peca que voltou a mesa (embalagem cancelada)
   era tirada da lista, e a pega depois escondia a fantasma. */
const fotografar = (linhas, presasDe) => { const m = new Set(presasDe(linhas).map(x => x.f)); return linhas.map(x => m.has(x.f) ? Object.assign({ m:1 }, x) : x); };
const igual = (a, b) => a.map(x => x.f).join() === b.map(x => x.f).join();
/* As linhas do SKU presas por quem esta embalando agora. */
function presas(db){ const m = require('./embalagem_reserva').mapa(db); return linhas => linhas.filter(x => m.has(x.f)); }

const aberta = db => db.prepare("SELECT * FROM bancada_contagem WHERE situacao='aberta' ORDER BY id DESC LIMIT 1").get() || null;
const itens = (db, id) => db.prepare('SELECT * FROM bancada_contagem_item WHERE contagem_id=?').all(id);
const item = (db, id, c) => db.prepare('SELECT * FROM bancada_contagem_item WHERE contagem_id=? AND codigo=?').get(id, up(c));
function exigirAberta(db){ const c = aberta(db); if(!c) throw new Recusa('Nenhuma contagem aberta aqui. Toque em Começar.', 409); return c; }

/* O que a 102 recebe. ⚠️ CONTAGEM CEGA (a R-EST-17 na mesa): nenhum numero do
   sistema, nem no JSON — so o que a pessoa digitou e bipou. */
function situacao(db){
  garantirSchema(db);
  const a = aberta(db), sk = {};
  const u = db.prepare(`SELECT terminada_em em, terminada_por por, CAST(julianday(date('now','localtime')) - julianday(date(terminada_em)) AS INTEGER) dias
    FROM bancada_contagem WHERE terminada_em IS NOT NULL AND parcial=0 AND situacao<>'cancelada' ORDER BY terminada_em DESC, id DESC LIMIT 1`).get();
  const base = { aberta:null, ultima:u || null, aguardando:db.prepare("SELECT COUNT(*) n FROM bancada_contagem_item WHERE estado='aguardando'").get().n };
  if(!a) return base;
  db.prepare(`SELECT UPPER(s.codigo) c, s.codigo, s.descricao, s.largura_cm l, s.altura_cm a, COALESCE(c.nome, s.cor_codigo, s.cor) cor
    FROM skus s LEFT JOIN cor c ON c.codigo=s.cor_codigo`).all().forEach(s => { sk[s.c] = s; });
  base.aberta = { id:a.id, parcial:!!a.parcial, iniciada_em:a.iniciada_em, iniciada_por:a.iniciada_por,
    itens:itens(db, a.id).map(i => { const s = sk[i.codigo] || {}; return { codigo:s.codigo || i.codigo, descricao:s.descricao || '', largura_cm:s.l, altura_cm:s.a, cor:s.cor || '',
        contado:i.contado, aviso:i.aviso || null, pede_bipe:!!i.pede_bipe && !i.bipado, bipado:!!i.bipado, bipadas:J(i.bipadas).map(x => x.r),
        sem_numero:i.pede_bipe ? Math.max(0, i.contado - J(i.bipadas).length) : 0 }; })
      .sort((x, y) => (x.largura_cm || 9999) - (y.largura_cm || 9999) || (x.altura_cm || 9999) - (y.altura_cm || 9999) || x.cor.localeCompare(y.cor) || x.codigo.localeCompare(y.codigo)) };
  return base;
}

function criar(db, parcial, codigos, quem){
  const p = pessoa(quem), l = lista(db), pr = presas(db);
  Object.keys(l).forEach(k => { l[k] = fotografar(l[k], pr); });
  const id = db.prepare('INSERT INTO bancada_contagem (parcial, foto, iniciada_por, iniciada_por_id) VALUES (?,?,?,?)').run(parcial ? 1 : 0, S(l), p.nome, p.id).lastInsertRowid;
  const ins = db.prepare('INSERT INTO bancada_contagem_item (contagem_id, codigo, aviso) VALUES (?,?,?)');
  [...new Set(codigos.map(up))].forEach(c => ins.run(id, c, parcial ? 'Recontar: a contagem anterior não foi aprovada.' : null));
  return id;
}
/* Todo SKU de persiana ativo da medida padrao (o sem modelo conta como persiana,
   R-EMB-02) e qualquer outro que esteja na lista: nada vira zero sem ser visto. */
function iniciar(db, quem){
  garantirSchema(db);
  return db.transaction(() => {
    if(aberta(db)) throw new Recusa('Já há uma contagem aberta: continue nela.', 409);
    /* ⚠️ `skus` NAO tem a coluna `ativo` no banco que o db.js cria (la, tirar um SKU e
       DELETE); o banco que a tiver e respeitado (③ REVISAO, 30/12/2026). */
    const at = db.prepare("SELECT 1 FROM pragma_table_info('skus') WHERE name='ativo'").get() ? 'COALESCE(s.ativo,1)=1 AND ' : '';
    const c = db.prepare(`SELECT s.codigo FROM skus s LEFT JOIN modelo m ON m.id=s.modelo_id
      WHERE ${at}COALESCE(m.exige_medida,1)=1 AND COALESCE(m.sob_medida,0)=0`).all().map(s => s.codigo);
    criar(db, false, c.concat(Object.keys(lista(db))), quem);
    return situacao(db);
  })();
}
function anotar(db, c, quem){
  const p = pessoa(quem), l = J(db.prepare('SELECT pessoas FROM bancada_contagem WHERE id=?').get(c.id).pessoas);
  if(!l.some(x => QUEM.mesmaPessoa(x, p))) db.prepare('UPDATE bancada_contagem SET pessoas=? WHERE id=?').run(S(l.concat([p])), c.id);
}

/* Digitar a quantidade. A foto da lista e a DESTA hora, e os bipes recomecam. */
function contar(db, codigo, qtd, quem){
  garantirSchema(db);
  return db.transaction(() => {
    const c = exigirAberta(db), i = item(db, c.id, codigo), p = pessoa(quem);
    if(!i) throw new Recusa(up(codigo) + ' não está nesta contagem.', 404);
    if(typeof qtd !== 'number' || !Number.isInteger(qtd) || qtd < 0 || qtd > 999) throw new Recusa('A quantidade de ' + i.codigo + ' tem que ser um número inteiro, de 0 a 999.');
    db.prepare(`UPDATE bancada_contagem_item SET contado=?, foto=?, bipadas='[]', pede_bipe=0, bipado=0, aviso=NULL, contado_por=?, contado_por_id=?, contado_em=${AGORA} WHERE id=?`)
      .run(qtd, S(fotografar(lista(db)[i.codigo] || [], presas(db))), p.nome, p.id, i.id);
    anotar(db, c, quem);
    return situacao(db);
  })();
}

/* A numerada bipada: o que ela e para esta contagem. `entra` = ja foi revisada e
   nao tem linha viva na fila (saiu numa conferencia ou pela Mesa). */
function classificar(db, p){
  if(p.situacao === 'embalada') return { msg:'já foi embalada: leve para o estoque. Ela não entra na lista.' };
  const f = MONT.linhaDaFila(db, p);
  if(p.situacao === 'revisada' && f && f.situacao === 'aguardando') return { lista:true };
  if(f && f.situacao === 'embalado') return { msg:'já foi embalada: leve para o estoque. Ela não entra na lista.' };
  if(p.revisao_id != null && !f && (p.situacao === 'revisada' || p.situacao === 'retirada')) return { entra:true };
  return { msg:(p.situacao === 'montando' ? 'não terminou a montagem: leve para a Montagem.' : 'não passou pela Revisão: leve para a Revisão.') + ' Ela não entra na lista.' };
}
function bipar(db, codigo, quem){
  garantirSchema(db);
  return db.transaction(() => {
    const c = exigirAberta(db), t = ETQ.traduzir(db, codigo);
    if(!t || t.desconhecida) throw new Recusa('Código não reconhecido: ' + up(codigo) + '.', 404);
    if(t.tipo !== 'PS') throw new Recusa(ETQ.rotulo(t) + ' é etiqueta de ' + (t.tipo === 'TC' ? 'tecido' : 'tubo') + ': bipe a etiqueta de SKU da persiana.');
    const rot = ETQ.rotulo(t), i = item(db, c.id, t.sku), nao = m => ({ bom:false, msg:rot + ' ' + m, codigo:t.sku, situacao:situacao(db) });
    if(!i) return nao('não é desta contagem.');
    if(!i.pede_bipe) return nao('conta junto com as outras: digite a quantidade de ' + t.sku + '. O bipe só é pedido se não bater.');
    const p = db.prepare('SELECT * FROM persiana WHERE etiqueta_id=?').get(t.id), b = J(i.bipadas);
    if(!p) return nao('não passou pela Montagem: leve para a Montagem.');
    if(b.some(x => x.p === p.id)) return nao('já foi bipada.');
    const k = classificar(db, p);
    b.push({ p:p.id, r:rot, entra:!!k.entra, lista:!!k.lista });
    db.prepare('UPDATE bancada_contagem_item SET bipadas=?, bipado=0 WHERE id=?').run(S(b), i.id);
    anotar(db, c, quem);
    if(k.msg) return nao(k.msg);
    return { bom:true, msg:rot + ' ✓', codigo:t.sku, situacao:situacao(db) };
  })();
}
/* "Bipei todas as numeradas deste SKU." O que sobra do contado e peca SEM numero,
   e a pessoa confirma quantas sao (③ REVISAO): a numerada esquecida no bipe
   virava "peca sem numero", e a verdadeira era retirada. */
function bipadas(db, codigo, semNumero, quem){
  garantirSchema(db);
  const c = exigirAberta(db), i = item(db, c.id, codigo);
  if(!i || !i.pede_bipe) throw new Recusa(up(codigo) + ' não está esperando bipe.', 409);
  const sem = i.contado - J(i.bipadas).length;
  if(sem > 0 && semNumero !== sem){
    const e = new Recusa('Você contou ' + i.contado + ' de ' + i.codigo + ' e bipou ' + J(i.bipadas).length + '. Há mesmo ' + sem + (sem === 1 ? ' persiana' : ' persianas') + ' SEM número na mesa? Se faltou bipar, bipe agora.', 409);
    e.extra = { motivo:'sem_numero', sem_numero:sem }; throw e;
  }
  db.prepare('UPDATE bancada_contagem_item SET bipado=1 WHERE id=?').run(i.id); anotar(db, c, quem);
  return situacao(db);
}

/* A diferenca de um SKU: { ok } bateu · { recontar } · { bipar } · { dif }. */
function julgar(db, i, foto, agora, presasDe){
  const n = i.contado, tem = foto.length;
  if(n === tem) return { ok:true };
  const mexeu = !igual(foto, agora), emMao = presasDe(agora).length || foto.some(x => x.m);
  /* A que alguem esta embalando se conta JUNTO (a tela diz). Nao bateu com peca
     na mao, antes ou agora: nao se sabe se ela foi contada. */
  if(mexeu || emMao) return { recontar:'Mexeram neste SKU durante a contagem. Conte de novo' + (emMao ? ', junto com a que está sendo embalada, ou espere terminar' : '') + '.' };
  const b = J(i.bipadas), haSerie = !!db.prepare('SELECT 1 FROM persiana WHERE UPPER(sku)=? LIMIT 1').get(i.codigo);
  if(haSerie && n > 0 && !i.bipado) return { bipar:true };
  /* As numeradas bipadas estao dentro do contado — inclusive a que nao pode entrar. */
  const antigas = n - b.length;
  if(antigas < 0) return { recontar:'Foram bipadas mais persianas numeradas do que a quantidade digitada. Conte de novo.' };
  const viva = new Set(agora.map(x => x.f));
  const series_saem = foto.filter(x => x.p != null && viva.has(x.f) && !b.some(y => y.p === x.p));
  const series_entram = b.filter(x => x.entra);
  if(b.some(x => x.lista && !foto.some(y => y.p === x.p))) return { recontar:'Mexeram neste SKU durante a contagem. Conte de novo.' };
  const d = antigas - foto.filter(x => x.p == null).length;
  if(!d && !series_saem.length && !series_entram.length) return { ok:true };
  return { dif:{ lista:tem, contado:n, antigas:d, antigas_foto:foto.filter(x => x.p == null).map(x => x.f), series_saem, series_entram, fora:b.filter(x => !x.lista && !x.entra).map(x => x.r) } };
}

function terminar(db, confirmaBrancos, quem){
  garantirSchema(db);
  return db.transaction(() => {
    const c = exigirAberta(db), p = pessoa(quem), its = itens(db, c.id), ini = J(c.foto);
    const brancos = its.filter(i => i.contado == null);
    if(brancos.length && c.parcial) throw new Recusa('Falta contar: ' + brancos.map(i => i.codigo).join(', ') + '.');
    if(brancos.length && !confirmaBrancos){
      const e = new Recusa(brancos.length + (brancos.length === 1 ? ' SKU ficou em branco e conta' : ' SKUs ficaram em branco e contam') + ' como zero. Confirma?', 409);
      e.extra = { motivo:'brancos', brancos:brancos.map(i => i.codigo) }; throw e;
    }
    const l = lista(db), pr = presas(db), bipar = [], recontar = [], difs = [];
    for(const i of its){
      const branco = i.contado == null, agora = l[i.codigo] || [];
      const foto = branco ? (ini[i.codigo] || []) : J(i.foto);
      const v = branco ? Object.assign({}, i, { contado:0 }) : i;
      const r = julgar(db, v, foto, agora, pr);
      if(r.recontar){ recontar.push(i.codigo);
        db.prepare("UPDATE bancada_contagem_item SET contado=NULL, foto=NULL, bipadas='[]', pede_bipe=0, bipado=0, aviso=? WHERE id=?").run(r.recontar, i.id); }
      else if(r.bipar){ bipar.push(i.codigo); db.prepare('UPDATE bancada_contagem_item SET pede_bipe=1, aviso=NULL WHERE id=?').run(i.id); }
      else difs.push({ i, dif:r.dif || null, foto });
    }
    /* O SKU a recontar perde a foto do comeco: em branco outra vez, a lista que
       vale e a de agora, senao ele pediria recontagem para sempre. */
    if(recontar.length){ recontar.forEach(k => { ini[k] = fotografar(l[k] || [], pr); }); db.prepare('UPDATE bancada_contagem SET foto=? WHERE id=?').run(S(ini), c.id); }
    anotar(db, c, quem);
    if(bipar.length || (recontar.length && !difs.length)) return { aguardando:0, bipar, recontar, situacao:situacao(db) };
    /* ⚠️ SO O QUE FALTA RECONTAR FICA ABERTO (③ REVISAO, rodada 2): um SKU sendo
       embalado sem parar prendia a contagem inteira. O decidido vai para uma
       contagem propria, terminada agora; esta continua so com o resto. */
    const era = c.parcial;
    if(recontar.length){
      const novo = db.prepare(`INSERT INTO bancada_contagem (parcial, foto, pessoas, iniciada_em, iniciada_por, iniciada_por_id)
        SELECT parcial, foto, pessoas, iniciada_em, iniciada_por, iniciada_por_id FROM bancada_contagem WHERE id=?`).run(c.id).lastInsertRowid;
      difs.forEach(x => db.prepare('UPDATE bancada_contagem_item SET contagem_id=? WHERE id=?').run(novo, x.i.id));
      db.prepare('UPDATE bancada_contagem SET parcial=1 WHERE id=?').run(c.id);
      c.id = novo;
    }

    let ag = 0;
    for(const { i, dif } of difs){
      db.prepare('UPDATE bancada_contagem_item SET contado=COALESCE(contado,0), estado=?, diferenca=?, aviso=NULL WHERE id=?').run(dif ? 'aguardando' : 'bateu', dif ? S(dif) : null, i.id);
      if(dif) ag++;
      /* A contagem nova vale no lugar da que esperava, SKU a SKU (dono, 30/12/2026). */
      db.prepare("UPDATE bancada_contagem_item SET estado='substituido' WHERE contagem_id<>? AND codigo=? AND estado IN ('aguardando','recontar')").run(c.id, i.codigo);
    }
    db.prepare(`UPDATE bancada_contagem SET situacao=?, terminada_em=${AGORA}, terminada_por=?, terminada_por_id=? WHERE id=?`).run(ag ? 'aguardando' : 'fechada', p.nome, p.id, c.id);
    db.prepare("SELECT id FROM bancada_contagem WHERE situacao='aguardando' AND id<>?").all(c.id).forEach(x => fecharSe(db, x.id, 'substituida'));
    /* A conferencia antiga, por bipe, que esperava decisao: confirmada depois
       desta, tiraria a mesma peca duas vezes. */
    if(!era) db.prepare("UPDATE bancada_conferencia SET situacao='substituida' WHERE local='embalagem' AND situacao='aguardando'").run();
    return { aguardando:ag, bipar, recontar, situacao:situacao(db) };
  })();
}
function fecharSe(db, id, como){
  if(!db.prepare("SELECT 1 FROM bancada_contagem_item WHERE contagem_id=? AND estado IN ('aguardando','recontar')").get(id))
    db.prepare("UPDATE bancada_contagem SET situacao=? WHERE id=? AND situacao='aguardando'").run(como || 'fechada', id);
}
function cancelar(db){
  garantirSchema(db);
  return db.transaction(() => {
    const c = exigirAberta(db);
    db.prepare("UPDATE bancada_contagem SET situacao='cancelada' WHERE id=?").run(c.id);
    if(c.parcial) itens(db, c.id).forEach(i => db.prepare("UPDATE bancada_contagem_item SET estado='aguardando' WHERE codigo=? AND estado='recontar'").run(i.codigo));
    return situacao(db);
  })();
}

/* ── A APROVACAO (401, producao.corrigir) ── */
const tot = d => ({ saem:Math.max(0, -d.antigas) + d.series_saem.length, entram:Math.max(0, d.antigas) + d.series_entram.length });
const contou = (c, quem) => J(c.pessoas).some(x => QUEM.mesmaPessoa(x, pessoa(quem)));
function pendentes(db, quem){
  garantirSchema(db);
  let rev = null; try{ rev = db.prepare('SELECT COUNT(*) n FROM revisao WHERE UPPER(codigo)=? AND criado_em>?'); }catch(e){}
  return db.prepare("SELECT * FROM bancada_contagem WHERE situacao='aguardando' ORDER BY id").all().map(c => ({
    id:c.id, terminada_em:c.terminada_em, terminada_por:c.terminada_por, contaram:J(c.pessoas).map(x => x.nome), pode_aprovar:!contou(c, quem),
    itens:itens(db, c.id).filter(i => i.estado === 'aguardando').sort((a, b) => a.codigo.localeCompare(b.codigo)).map(i => { const d = J(i.diferenca), t = tot(d);
      return { codigo:i.codigo, lista:d.lista, contado:d.contado, saem:t.saem, entram:t.entram, sem_numero_entram:Math.max(0, d.antigas),
        series_saem:d.series_saem.map(x => x.r), series_entram:d.series_entram.map(x => x.r), fora:d.fora,
        /* peca "sem numero" num SKU com numerada esperando a Revisao: pode ser ela */
        por_revisar:d.antigas > 0 ? Math.max(0, MONT.porRevisar(db, i.codigo) - d.series_entram.length) : 0,
        /* a peca a mais levada a Revisao no meio-tempo entraria duas vezes */
        revisadas_depois:t.entram && rev ? rev.get(i.codigo, c.terminada_em).n : 0 }; }) })).filter(c => c.itens.length);
}
function contarPendentes(db, quem){
  garantirSchema(db);
  const l = db.prepare("SELECT * FROM bancada_contagem c WHERE situacao='aguardando' AND EXISTS (SELECT 1 FROM bancada_contagem_item i WHERE i.contagem_id=c.id AND i.estado='aguardando') ORDER BY terminada_em").all()
    .filter(c => !quem || !contou(c, quem));
  return { n:l.length, desde:l.length ? l[0].terminada_em : null };
}
function escolher(db, id, codigos, quem){
  const c = db.prepare('SELECT * FROM bancada_contagem WHERE id=?').get(+id);
  const cs = [...new Set((Array.isArray(codigos) ? codigos : []).map(up))];
  if(!c || !cs.length) throw new Recusa('Escolha o SKU.');
  if(contou(c, quem)) throw new Recusa('Quem contou não aprova: outra pessoa decide esta contagem.', 403);
  return cs.map(k => { const i = item(db, c.id, k); if(!i || i.estado !== 'aguardando') throw new Recusa(k + ' já foi decidido.', 409); return i; });
}
function aprovar(db, id, codigos, motivo, quem){
  garantirSchema(db);
  const m = String(motivo || '').trim().slice(0, 300), p = pessoa(quem);
  if(!m) throw new Recusa('Diga o motivo.');
  return db.transaction(() => {
    const its = escolher(db, id, codigos, quem), aprovados = [], ficaram = [], tot2 = { saem:0, entram:0 };
    const ehS = MONT.ehSerieSql(db, 'f');
    for(const i of its){
      const d = J(i.diferenca), pr = presas(db), sai = [], entrou = [];
      /* As linhas a tirar, antes de tirar qualquer uma. Da peca sem numero nao se
         sabe qual e qual: sai a mais antiga. Conta QUANTAS, e nao as da foto: a
         bancada pode ter embalado as de verdade nesse meio. A que ja saiu apagada
         (a Mesa, o "Desfazer") nao se cobra de novo. */
      if(d.antigas < 0){
        const q = db.prepare('SELECT 1 FROM fila WHERE id=?'), apag = d.antigas_foto.filter(f => !q.get(f)).length, falta = Math.max(0, -d.antigas - apag);
        const vivas = db.prepare(`SELECT f.id f FROM fila f WHERE UPPER(f.codigo)=? AND f.situacao='aguardando' AND COALESCE(f.teste,0)=0 AND NOT ${ehS} ORDER BY f.id`).all(i.codigo);
        const presa = new Set(pr(vivas).map(x => x.f)), livres = vivas.filter(x => !presa.has(x.f));
        if(livres.length < falta && presa.size){ ficaram.push(i.codigo); continue; }
        sai.push(...livres.slice(0, falta));
      }
      const vivasS = d.series_saem.filter(x => { const f = db.prepare("SELECT situacao s FROM fila WHERE id=?").get(x.f); return f && f.s === 'aguardando'; });
      if(pr(vivasS).length){ ficaram.push(i.codigo); continue; }
      sai.push(...vivasS);
      const copias = sai.map(x => db.prepare('SELECT * FROM fila WHERE id=?').get(x.f));
      sai.forEach(x => { db.prepare('DELETE FROM fila WHERE id=?').run(x.f); if(x.p != null) db.prepare("UPDATE persiana SET situacao='retirada' WHERE id=?").run(x.p); });
      /* A peca a mais entra como reposicao: nao se sabe de qual ordem do dia ela
         e, e so a fila 'hoje' abate a ordem (R-EMB-03; o precedente de 04/11/2026). */
      const ins = db.prepare("INSERT INTO fila (codigo,modo,revisao_id,contagem_id) VALUES (?,'estoque',?,?)");
      for(let k = 0; k < d.antigas; k++) entrou.push({ f:ins.run(i.codigo, null, i.contagem_id).lastInsertRowid });
      d.series_entram.forEach(x => {
        const ps = db.prepare('SELECT * FROM persiana WHERE id=?').get(x.p);
        if(!ps || !classificar(db, ps).entra) return;   // andou nesse meio
        entrou.push({ f:ins.run(i.codigo, ps.revisao_id, i.contagem_id).lastInsertRowid, r:x.r });
        db.prepare("UPDATE persiana SET situacao='revisada' WHERE id=?").run(x.p);
      });
      db.prepare(`UPDATE bancada_contagem_item SET estado='aprovado', decidido_por=?, decidido_por_id=?, decidido_em=${AGORA}, motivo=?, resultado=? WHERE id=?`)
        .run(p.nome, p.id, m, S({ sairam:copias, entraram:entrou }), i.id);
      aprovados.push(i.codigo); tot2.saem += sai.length; tot2.entram += entrou.length;
    }
    fecharSe(db, +id);
    return { aprovados, ficaram, sairam:tot2.saem, entraram:tot2.entram };
  })();
}
/* Volta para a 102, so esses SKUs. Com uma contagem aberta, entra nela. */
function recontar(db, id, codigos, quem){
  garantirSchema(db);
  return db.transaction(() => {
    const its = escolher(db, id, codigos, quem), a = aberta(db);
    if(a && !a.parcial) throw new Recusa('Já há uma contagem nova aberta na 102: ela vai substituir esta.', 409);
    its.forEach(i => db.prepare("UPDATE bancada_contagem_item SET estado='recontar' WHERE id=?").run(i.id));
    if(!a) criar(db, true, its.map(i => i.codigo), quem);
    else its.forEach(i => db.prepare('INSERT OR IGNORE INTO bancada_contagem_item (contagem_id, codigo, aviso) VALUES (?,?,?)').run(a.id, i.codigo, 'Recontar: a contagem anterior não foi aprovada.'));
    return { recontar:its.map(i => i.codigo) };
  })();
}

module.exports = { Recusa, garantirSchema, situacao, iniciar, contar, bipar, bipadas, terminar, cancelar, pendentes, contarPendentes, aprovar, recontar };
