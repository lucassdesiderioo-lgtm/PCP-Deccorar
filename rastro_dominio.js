/* rastro_dominio.js — LOGIN-PESSOAL fase 4 (R-LOG-05, 21/12/2026): o rastro na
   904, aba Por pessoa, so para quem tem "Ver producao com nome".

   SO LE. Nao trava nada e nao decide quem fez: mostra.

   Duas listas do periodo:
     - os logins DERRUBADOS POR OUTRO APARELHO (sessao.como_saiu='outro_aparelho',
       fase 3): quem e a hora;
     - as CONFERENCIAS SUSPEITAS: a caixa impressa por A e conferida por B (pessoas
       diferentes) ate N minutos depois da impressao, com a sessao de B, na hora da
       conferencia, no MESMO aparelho em que A estava logado na hora da impressao —
       o PIN de B entrou no tablet onde A trabalhava.

   O "aparelho" e o numero que o auth.js da a cada navegador no login (cookie
   `apar`, sessao.aparelho_id, desde config.sessao_aparelho_desde). A sessao de
   antes disso nao tem o numero e nunca entra: a conta vale dali para frente.

   ⚠️ "A e B trabalhando nos mesmos minutos em estacoes diferentes" (a outra
   metade da frase da spec) NAO entrou, por decisao do dono no PLANO de
   21/12/2026: com uma sessao por pessoa, dois aparelhos com dois logins
   trabalhando ao mesmo tempo e o normal da bancada.

   ⚠️ A diferenca e em SEGUNDOS INTEIROS (strftime('%s')), e nao em julianday:
   a conta em dia fracionario da 600,0000001 s para 10 min cravados, e a caixa do
   limite ficava de fora (o teste pegou).

   Os minutos sao config.rastro_conferencia_min (padrao 10, de 1 a 120), que so o
   Admin Geral muda na 906 (auth.js, /api/config/sessao). Nenhum valor em reais.
*/
const PADRAO = 10, MIN = 1, MAX = 120;

function cfg(db, k){ try{ const r = db.prepare('SELECT valor FROM config WHERE chave=?').get(k); return r ? r.valor : null; }catch(e){ return null; } }

function minutos(db){
  const t = String(cfg(db, 'rastro_conferencia_min') || '').trim(), v = Number(t);
  return /^[0-9]+$/.test(t) && Number.isSafeInteger(v) && v >= MIN && v <= MAX ? v : PADRAO;
}
function desde(db){ return cfg(db, 'sessao_aparelho_desde'); }
/* Os logins derrubados existem desde a fase 3 (uma sessao por pessoa), e nao
   dependem do numero do aparelho: a data deles e outra (③ REVISAO). */
function derrubadasDesde(db){ return cfg(db, 'sessao_um_desde'); }

/* As sessoes do periodo, carregadas UMA VEZ (③ REVISAO, 21/12/2026): duas
   consultas em sessao por caixa davam 96 s num ano, e o better-sqlite3 e
   sincrono — enquanto a conta roda, nenhum bipe e atendido. Agora le-se uma vez
   a sessao com numero de aparelho que cruza o periodo, e cada caixa pergunta a
   memoria. A sessao curta (ate JANELA) se acha pela busca binaria na hora de
   entrada; a longa (quem nao cai no corte) e a aberta ficam numa lista a parte,
   que se olha inteira — sao poucas. A comparacao de hora e a de sempre (texto
   'AAAA-MM-DD HH:MM:SS'): entrou_em <= t <= saiu_em, ou saiu_em vazio. */
const JANELA = 30 * 3600 * 1000;
const ms = t => Date.parse(String(t).replace(' ', 'T') + 'Z');

function indiceDeSessoes(db, de, ate){
  const rows = db.prepare(`SELECT usuario_id u, entrou_em e, saiu_em s, aparelho_id a FROM sessao
      WHERE aparelho_id IS NOT NULL AND usuario_id IS NOT NULL AND entrou_em<=? AND (saiu_em IS NULL OR saiu_em>=?)`).all(ate, de);
  const por = new Map();
  for(const r of rows){
    let p = por.get(r.u); if(!p){ p = { curtas:[], longas:[] }; por.set(r.u, p); }
    const e = ms(r.e), sa = r.s == null ? NaN : ms(r.s);
    if(Number.isFinite(e) && Number.isFinite(sa) && sa - e <= JANELA) p.curtas.push({ e:r.e, s:r.s, a:r.a, em:e });
    else p.longas.push({ e:r.e, s:r.s, a:r.a });
  }
  for(const p of por.values()) p.curtas.sort((x, y) => x.em - y.em);
  return por;
}

/* Os numeros de aparelho em que a pessoa estava logada na hora t (com "mais de um
   aparelho", pode ser mais de um). */
function aparelhosEm(idx, uid, t){
  const p = idx.get(uid); if(!p) return [];
  const out = new Set(), tm = ms(t), aberta = x => x.e <= t && (x.s == null || x.s >= t);
  for(const x of p.longas) if(aberta(x)) out.add(x.a);
  const c = p.curtas;
  if(Number.isFinite(tm)){
    let lo = 0, hi = c.length;                       // a primeira com em > tm
    while(lo < hi){ const m = (lo + hi) >> 1; if(c[m].em <= tm) lo = m + 1; else hi = m; }
    for(let i = lo - 1; i >= 0 && c[i].em >= tm - JANELA; i--) if(aberta(c[i])) out.add(c[i].a);
  } else { for(const x of c) if(aberta(x)) out.add(x.a); }
  return [...out];
}

function derrubadas(db, de, ate){
  return db.prepare(`SELECT usuario_id, usuario_nome nome, saiu_em em FROM sessao
      WHERE como_saiu='outro_aparelho' AND date(saiu_em) BETWEEN ? AND ?
      ORDER BY saiu_em DESC, id DESC`).all(de, ate);
}

function suspeitas(db, de, ate){
  const lim = minutos(db), seg = lim * 60;
  const caixas = db.prepare(`SELECT id lote_id, codigo, nf, venda, buyer comprador,
        impresso_por, impresso_por_id, embalado_em impresso_em,
        conferido_por, conferido_por_id, conferido_em,
        (CAST(strftime('%s',conferido_em) AS INTEGER) - CAST(strftime('%s',embalado_em) AS INTEGER)) seg
      FROM lote
      WHERE COALESCE(teste,0)=0 AND conferido_em IS NOT NULL AND embalado_em IS NOT NULL
        AND impresso_por_id IS NOT NULL AND conferido_por_id IS NOT NULL
        AND impresso_por_id<>conferido_por_id
        AND date(conferido_em) BETWEEN ? AND ?
        AND (CAST(strftime('%s',conferido_em) AS INTEGER) - CAST(strftime('%s',embalado_em) AS INTEGER)) BETWEEN 0 AND ?
      ORDER BY conferido_em DESC, id DESC`).all(de, ate, seg);
  const out = [];
  if(!caixas.length) return out;
  let de2 = caixas[0].impresso_em, ate2 = caixas[0].conferido_em;
  for(const c of caixas){ if(c.impresso_em < de2) de2 = c.impresso_em; if(c.conferido_em > ate2) ate2 = c.conferido_em; }
  const idx = indiceDeSessoes(db, de2, ate2);
  for(const c of caixas){
    const doA = aparelhosEm(idx, c.impresso_por_id, c.impresso_em);
    if(!doA.length) continue;
    const doB = aparelhosEm(idx, c.conferido_por_id, c.conferido_em);
    if(!doB.some(a => doA.includes(a))) continue;
    out.push({ lote_id:c.lote_id, codigo:c.codigo, nf:c.nf, venda:c.venda, comprador:c.comprador,
      impresso_por:c.impresso_por, impresso_por_id:c.impresso_por_id, impresso_em:c.impresso_em,
      conferido_por:c.conferido_por, conferido_por_id:c.conferido_por_id, conferido_em:c.conferido_em,
      minutos:Math.round(c.seg / 60), sinal:'mesmo_aparelho' });
  }
  return out;
}

function montar(db, de, ate){
  return { de, ate, desde:desde(db), derrubadas_desde:derrubadasDesde(db), minutos:minutos(db), derrubadas:derrubadas(db, de, ate), suspeitas:suspeitas(db, de, ate) };
}

module.exports = { montar, suspeitas, derrubadas, minutos, desde, PADRAO, MIN, MAX };
