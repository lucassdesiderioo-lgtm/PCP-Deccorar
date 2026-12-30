/* embalagem_prioridade.js — DONO ÚNICO de "o que a 102 embala primeiro"
 * (spec EMBALAGEM-PRIORIDADE §2 e §3, decisão do dono de 22–23/11/2026).
 *
 * Três blocos:
 *   1 vermelho  DO DIA      SKU com venda de hoje OU DA PRÓXIMA SAÍDA sem peça
 *                           livre (a `falta` do tarja_estoque.js, pela régua do
 *                           prioridade_dia.js; hoje em cima). Toda peça
 *                           aguardando do SKU conta aqui, de qualquer modo.
 *   2 âmbar     PEDIDO DE HOJE   fila modo `hoje` de SKU fora do bloco 1
 *   3 azul      REPOSIÇÃO        fila modo `estoque` E `devolucao` de SKU fora
 *                                do bloco 1, somadas: na mesa são a mesma peça.
 *                                `devolucoes` diz quantas vieram de devolução.
 *                                (O bloco 4, roxo, saiu em 30/12/2026.)
 * Kit, acessório e sob medida (modelo sem medida) ficam fora dos blocos.
 *
 * ⚠️ NENHUMA CONTA PRÓPRIA (#12): a falta e o "pedido de hoje" são do
 * `tarja_estoque.js` (que usa o `fila_dia.js`), o livre é saldo − o
 * `baixa_dominio.reservados`, a reserva é do `embalagem_reserva.js`, a ordem
 * do dia é a tabela `producao`, e o abaixo do alvo é o `precisa` do
 * `demanda_dominio`. Aqui só se junta e se ordena. A tela só desenha.
 */
'use strict';
const TARJA   = require('./tarja_estoque');
const BAIXA   = require('./baixa_dominio');
const RESERVA = require('./embalagem_reserva');

const up = s => String(s == null ? '' : s).trim().toUpperCase();

function medida(s){
  if(!s || !s.largura_cm || !s.altura_cm) return '';
  const m = v => (v / 100).toFixed(2).replace('.', ',');
  return m(s.largura_cm) + ' × ' + m(s.altura_cm);
}

function infoSku(db){
  let q;
  try{ q = db.prepare(`SELECT s.codigo, s.cor, s.largura_cm, s.altura_cm, s.estoque,
      COALESCE(m.exige_medida,1) exige_medida, COALESCE(m.sob_medida,0) sob_medida
      FROM skus s LEFT JOIN modelo m ON m.id=s.modelo_id WHERE s.codigo=?`); }
  catch(e){ q = db.prepare(`SELECT codigo, cor, largura_cm, altura_cm, estoque, 1 exige_medida, 0 sob_medida FROM skus WHERE codigo=?`); }
  const cache = new Map();
  return c => { c = up(c); if(!cache.has(c)) cache.set(c, q.get(c) || null); return cache.get(c); };
}

/* O que falta para o alvo, por SKU (o `precisa`). Sem a conta, nulo: a tela
   escreve só "reposição", e a fila continua saindo. */
function precisaPorSku(db){
  const m = new Map();
  try{ for(const l of require('./demanda_dominio').calcular(db).linhas) m.set(up(l.codigo), l.precisa); }
  catch(e){ return null; }
  return m;
}

/* opcoes: { emTeste:0|1, usuario_id } — quem pergunta: a reserva dele conta
   como "aqui" para ele, e a dos outros como "sendo embalada". */
function montar(db, opcoes){
  opcoes = opcoes || {};
  const t = opcoes.emTeste ? 1 : 0, eu = opcoes.usuario_id == null ? null : opcoes.usuario_id;
  const sku = infoSku(db);
  const resv = RESERVA.mapa(db);

  // A fila que espera, por SKU, separada por modo e com quem está embalando.
  const porSku = new Map(), outros = new Map();
  for(const f of db.prepare(`SELECT id, codigo, modo, revisado_em FROM fila WHERE situacao='aguardando' AND COALESCE(teste,0)=? ORDER BY id`).all(t)){
    const c = up(f.codigo), s = sku(c);
    if(s && s.exige_medida === 0){
      const o = outros.get(c) || { codigo:c, cor:s.cor || '', aqui:0, desde:f.revisado_em };
      o.aqui++; outros.set(c, o); continue;
    }
    const g = porSku.get(c) || { codigo:c, aqui:0, sendo:[], minha:false, modos:{hoje:0, estoque:0, devolucao:0}, desde:null, ids:[] };
    g.ids.push(f.id);
    const r = resv.get(f.id);
    if(r && r.usuario_id !== eu){ g.sendo.push(r.usuario_nome || 'outra pessoa'); }
    else {
      g.aqui++;
      const md = f.modo === 'estoque' || f.modo === 'devolucao' ? f.modo : 'hoje';
      g.modos[md]++;
      if(r) g.minha = true;
      if(!g.desde || (f.revisado_em && f.revisado_em < g.desde)) g.desde = f.revisado_em;
    }
    porSku.set(c, g);
  }

  /* A falta do dia: os pedaços são os SKUs que a prioridade pede e os da fila.
     ⚠️ "DO DIA" É HOJE E A PRÓXIMA SAÍDA (PRIORIDADE-PROXIMA-SAIDA, decisão do
     dono de 26/11/2026): o PDF de amanhã sobe no fim do dia, e a venda dele
     sem peça é vermelha já — atrás da de hoje, que usa o livre primeiro. */
  const ped = TARJA.pedidoPrioridade(db);
  const rv = BAIXA.reservados(db);
  const codigos = new Set([...ped.keys(), ...porSku.keys()]);
  const pedacos = [...codigos].map(c => { const s = sku(c);
    return { codigo:c, estoque:s ? (+s.estoque || 0) - (rv[c] || 0) : null }; });
  TARJA.marcar(db, pedacos, ped);
  const falta = new Map(pedacos.map(p => [p.codigo, p]));

  // A barra do dia: M = peças que a fila de hoje pede (fora o sob medida e o kit).
  let m = 0, mProx = 0, faltaTotal = 0;
  for(const p of pedacos){
    const s = sku(p.codigo);
    if(p.sob_medida || (s && s.exige_medida === 0) || !(p.pedido_hoje + p.pedido_proxima)) continue;
    m += p.pedido_hoje + p.pedido_proxima; mProx += p.pedido_proxima; faltaTotal += p.falta;
  }

  // Bloco 1.
  /* ⚠️ O CARTÃO MOSTRA SÓ O TRABALHO DA EMBALAGEM (decisão do dono, 24/11/2026:
     "a pessoa tem que focar no que precisa ser feito"). Nada de "com peça"
     (estoque) nem de "na produção": o número é o que embalar agora para
     destravar venda de hoje — o menor entre as peças aqui e as vendas paradas.
     O SKU do dia SEM peça aqui sai do vermelho (não há o que embalar), e a peça
     que passa das vendas paradas desce para a Reposição. */
  /* ⚠️ NA ORDEM DAS COLETAS DA 201 (EMBALAGEM-ORDEM-DAS-COLETAS, 18/12/2026,
     decisão do dono: "a mesma sequência da falta da tela de etiqueta de
     venda"). O pedido de cada SKU vem dividido nos grupos da 201 (atrasada →
     coletas de hoje pelo horário → sem horário → agência → próxima saída,
     `prioridade_dia.pedidoPorGrupo`). O livre cobre os grupos de cima para
     baixo, e a falta de cada grupo é o que sobra; a soma é a `falta` de
     sempre. Depois as peças AQUI cobrem as faltas na mesma ordem: o SKU
     aparece no grupo onde há o que embalar para ele. */
  let PG = null;
  try{ PG = require('./prioridade_dia').pedidoPorGrupo(db); }catch(e){ PG = null; }
  /* Sem a divisão (a conta falhou, ou não bate), um grupo neutro "Hoje" e a
     próxima saída — nunca o título de outro grupo sobre a venda de hoje. */
  const NEUTROS = [{ chave:'hoje', tipo:'hoje' }, { chave:'proxima', tipo:'proxima', data:ped.ate, rotulo:ped.rotulo }];
  const GRUPOS = PG ? PG.grupos : NEUTROS;
  const ehHoje = k => k !== 'proxima';
  /* As faltas de um SKU por grupo, na ordem. Sem a divisão (a conta falhou),
     hoje e próxima saída, como antes. A soma bate com `p.falta` por construção
     (o livre cobre na ordem); se não bater, fica a divisão antiga. */
  function faltasPorGrupo(p){
    /* a conta é do prioridade_dia.faltaPorGrupo (dono único desde 29/12/2026) */
    const F = require('./prioridade_dia').faltaPorGrupo;
    const m = PG && PG.porSku.get(p.codigo);
    if(m && [...m.values()].reduce((s, n) => s + n, 0) === p.pedido_hoje + p.pedido_proxima) return F(PG, p.codigo, p.estoque);
    return F({ grupos:NEUTROS, semData:new Map(), porSku:new Map([[p.codigo, new Map([['hoje', p.pedido_hoje], ['proxima', p.pedido_proxima]])]]) }, p.codigo, p.estoque);
  }

  const dia = [], doDiaSet = new Set(), excesso = new Map(), soReservadas = [];
  const porGrupo = new Map();
  for(const p of pedacos){
    if(!(p.falta > 0)) continue;
    const s = sku(p.codigo); if(s && s.exige_medida === 0) continue;
    doDiaSet.add(p.codigo);
    const g = porSku.get(p.codigo) || { aqui:0, sendo:[], minha:false, desde:null, ids:[] };
    /* ⚠️ Todas as peças com outra pessoa (③ REVISÃO): não há o que embalar,
       mas o SKU tem peça na fila — a tela precisa saber, senão o bipe diz "não
       passou pela Revisão" e a peça é revisada de novo. */
    if(!(g.aqui > 0)){ if(g.sendo.length) soReservadas.push({ codigo:p.codigo, sendo:g.sendo, ids:g.ids }); continue; }
    const para = Math.min(g.aqui, p.falta), listrado = Math.min(g.sendo.length, p.falta - para);
    const paraHoje = Math.min(g.aqui, p.falta_hoje);
    if(g.aqui > para) excesso.set(p.codigo, g.aqui - para);
    const base = { codigo:p.codigo, medida:medida(s), cor:s ? s.cor || '' : '', aqui:g.aqui, minha:g.minha,
      sendo:g.sendo, desde:g.desde, ids:g.ids };
    const linha = Object.assign({}, base, {
      paradas:p.falta, paradas_hoje:p.falta_hoje, paradas_proxima:p.falta - p.falta_hoje,
      para_embalar:para, para_proxima:para - paraHoje, quadros:{ amarelo:para, listrado }, grupo:null });
    /* as peças aqui e as sendo embaladas cobrem os grupos de cima para baixo */
    let resta = g.aqui, restaSendo = g.sendo.length, ultima = null;
    for(const f of faltasPorGrupo(p)){
      const pg = Math.min(resta, f.falta); resta -= pg;
      const ls = Math.min(restaSendo, f.falta - pg); restaSendo -= ls;
      /* a peça com outra pessoa num grupo sem peça aqui fica listrada na
         última linha que aparece (③ REVISÃO, rodada 2): senão sumia do desenho */
      if(!(pg > 0)){ if(ls && ultima) ultima.quadros.listrado += ls; continue; }
      if(!linha.grupo) linha.grupo = f.g.chave;
      const hoje = ehHoje(f.g.chave);
      const lg = porGrupo.get(f.g.chave) || []; porGrupo.set(f.g.chave, lg);
      lg.push(Object.assign({}, base, { paradas:f.falta, paradas_hoje:hoje ? f.falta : 0, paradas_proxima:hoje ? 0 : f.falta,
        para_embalar:pg, para_proxima:hoje ? 0 : pg, quadros:{ amarelo:pg, listrado:ls } }));
      ultima = lg[lg.length - 1];
    }
    dia.push(linha);
  }
  /* Dentro de cada grupo, mais vendas paradas primeiro; depois a revisada há
     mais tempo (R-EOC-04, a ordem de antes). */
  const ordGrupo = (a, b) => (b.paradas - a.paradas)
    || String(a.desde || '9').localeCompare(String(b.desde || '9')) || a.codigo.localeCompare(b.codigo);
  const grupos = [];
  for(const g of GRUPOS){
    const ls = porGrupo.get(g.chave); if(!ls || !ls.length) continue;
    ls.sort(ordGrupo);
    grupos.push(Object.assign({}, g, { linhas:ls, faltam_embalar:ls.reduce((s, d) => s + d.para_embalar, 0) }));
  }
  /* A lista por SKU (o aviso do bipe, a trava da Revisão, a página antiga em
     cache) na ordem do primeiro grupo em que o SKU aparece. */
  const pos = new Map(); grupos.forEach((g, i) => g.linhas.forEach(l => { if(!pos.has(l.codigo)) pos.set(l.codigo, [i, g.linhas.indexOf(l)]); }));
  dia.sort((a, b) => { const x = pos.get(a.codigo) || [99, 0], y = pos.get(b.codigo) || [99, 0];
    return (x[0] - y[0]) || (x[1] - y[1]) || a.codigo.localeCompare(b.codigo); });
  /* Todo SKU do dia fica fora dos outros blocos — o que sobra dele entra na
     Reposição pelo `excesso`, logo abaixo. */
  const noDia = doDiaSet;

  // A ordem do dia (bloco 2) e o abaixo do alvo (bloco 3).
  const ordem = new Map();
  try{ for(const r of db.prepare(`SELECT UPPER(codigo) c, SUM(qtd) q, SUM(produzido) p FROM producao
      WHERE data=date('now','localtime') AND COALESCE(teste,0)=? GROUP BY UPPER(codigo)`).all(t)) ordem.set(r.c, r); }
  catch(e){}
  const precisa = precisaPorSku(db);

  const blocoDe = (modos, extra) => {
    const out = [];
    for(const g of porSku.values()){
      const aqui = modos.reduce((t, k) => t + g.modos[k], 0);
      if(noDia.has(g.codigo) || !(aqui > 0)) continue;
      const s = sku(g.codigo);
      out.push(Object.assign({ codigo:g.codigo, medida:medida(s), cor:s ? s.cor || '' : '',
        aqui, minha:g.minha, sendo:g.sendo, desde:g.desde, ids:g.ids }, extra(g.codigo, g)));
    }
    out.sort((a, b) => ((b.falta || 0) - (a.falta || 0)) || String(a.desde || '9').localeCompare(String(b.desde || '9')));
    return out;
  };
  const hoje = blocoDe(['hoje'], c => { const o = ordem.get(c);
    return o ? { ordem_pede:o.q || 0, falta:Math.max(0, (o.q || 0) - (o.p || 0)) } : { ordem_pede:0, falta:0 }; });
  const reposicao = blocoDe(['estoque', 'devolucao'], (c, g) => ({ falta:precisa ? (precisa.get(c) || 0) : null, devolucoes:g.modos.devolucao }));

  /* A peça do dia que passa das vendas paradas (17 aqui para 9 vendas) é reposição. */
  for(const [c, n] of excesso){
    const g = porSku.get(c), s = sku(c);
    reposicao.push({ codigo:c, medida:medida(s), cor:s ? s.cor || '' : '', aqui:n, minha:false, sendo:[],
      devolucoes:Math.min(n, g.modos.devolucao),          // entre as peças SEM número, o bipe consome a devolução por último; com numerada misturada o número é aproximado
      desde:g.desde, ids:g.ids, falta:precisa ? (precisa.get(c) || 0) : null });
  }
  reposicao.sort((a, b) => ((b.falta || 0) - (a.falta || 0)) || String(a.desde || '9').localeCompare(String(b.desde || '9')));

  // Os SKUs que só têm peça com outra pessoa (fora do vermelho) aparecem junto.
  for(const g of porSku.values()){
    if(noDia.has(g.codigo) || g.aqui > 0 || !g.sendo.length) continue;
    const s = sku(g.codigo);
    reposicao.push({ codigo:g.codigo, medida:medida(s), cor:s ? s.cor || '' : '', aqui:0, minha:false, sendo:g.sendo, devolucoes:0,
      desde:null, ids:g.ids, falta:precisa ? (precisa.get(g.codigo) || 0) : null });
  }

  return {
    dia:{ linhas:dia, grupos, m, m_proxima:mProx, n:m - faltaTotal, todas:m > 0 && faltaTotal === 0,
      proxima:{ data:ped.ate, rotulo:ped.rotulo },
      faltam_embalar_proxima:dia.reduce((s, d) => s + d.para_proxima, 0),
      aqui:dia.reduce((s, d) => s + d.aqui, 0),
      /* a barra do topo: quantas peças do dia faltam embalar (decisão 1b, 24/11/2026) */
      faltam_embalar:dia.reduce((s, d) => s + d.para_embalar, 0) },
    hoje, reposicao,
    devolucao:[],          // vazia de propósito: o tablet com a página antiga em cache ainda lê o campo
    outros:[...outros.values()],
    so_reservadas:soReservadas,
    reserva_min:RESERVA.minutos(db)
  };
}

/* "Este SKU é do bloco 1?" e qual peça do dia está esperando — para o aviso do
   bipe fora da prioridade (§4). */
function doDia(p, codigo){
  const c = up(codigo);
  return p.dia.linhas.some(d => d.codigo === c);
}

module.exports = { montar, doDia, medida };
