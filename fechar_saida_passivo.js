#!/usr/bin/env node
/* Fecha, UMA vez, as caixas de coleta paradas em "esperando o caminhao".
 *
 *   node fechar_saida_passivo.js --ate AAAA-MM-DD             so mostra
 *   node fechar_saida_passivo.js --ate AAAA-MM-DD --aplicar   faz backup e grava
 *
 * DE ONDE VEM O PASSIVO
 * O "Fechar coleta" de 10/09/2026 (foto + numero do motorista) nao foi adotado
 * pela equipe. Um dia deixou de ser fechado, as caixas acumularam no canto como
 * "esperando o caminhao", e dali em diante o numero do sistema nunca mais bateu
 * com o do motorista — porque aquele fechamento comparava TUDO o que estava no
 * canto. O dono confirmou em 25/09/2026 que essas caixas ja sairam (spec
 * SAIDA-E-DUPLA-CONFERENCIA, §5 fase 1 e decisao 8). Sem esta limpeza a fase 3
 * nasceria com o mesmo canto cheio, e o primeiro caminhao ja divergiria.
 *
 * O QUE ELE FAZ
 * Cria UMA linha em `saida` com tipo 'passivo' e os ids, e em cada caixa grava
 * `saida_id`, `saiu_por='coleta'` e `saiu_em` = `retirado_em` = o `carregado_em`
 * DAQUELA caixa. Nunca `now`: e a regra dos scripts de passivo (CLAUDE.md §5) —
 * carimbar hoje criaria um pico falso de saidas num dia em que nao saiu nada.
 * O `carregado_em` e o limite de baixo honesto: a caixa nao saiu antes de ser
 * bipada pro canto. A hora real da retirada nao existe em lugar nenhum.
 *
 * O criterio e o `AGUARDA_CAMINHAO` do carga.js — a MESMA regua do card
 * "esperando o caminhao" da tela. Uma regua propria aqui fecharia uma lista
 * diferente da que a equipe ve.
 *
 * O QUE ELE NAO FAZ
 * - Nao mexe em `lote.modalidade` (o que a etiqueta disse continua dito).
 * - Nao mexe em estoque: a caixa ja foi conferida pro canto, e a conferencia
 *   e onde a baixa acontece (desde 22/10/2026).
 * - Nao toca em volume `embalado` (esta na prateleira), `pendente`, no carro da
 *   agencia, nem em coleta ja retirada. Nem em volume do modo teste.
 * - Nao escreve no `coleta_fechamento`, que fica como historia.
 *
 * E idempotente: depois de aplicado, as caixas ganham `retirado_em` e saem do
 * criterio — rodar de novo nao acha nada.
 *
 * A DATA DE CORTE E OBRIGATORIA (22/10/2026). A primeira rodada (25/09) fechou
 * o canto inteiro, e podia: o canto estava parado. Na segunda (22/10, 281
 * caixas de 05/10 em diante) o canto tinha tambem as caixas bipadas hoje, que
 * ainda esperam o caminhao de hoje. Fecha-se so o que foi bipado ate a data, e
 * quem diz a data e quem viu o caminhao levar — a mesma regra do --nao-bipadas.
 */
const Database = require('better-sqlite3');
const fs = require('fs'), path = require('path');
const { AGUARDA_CAMINHAO } = require('./carga');
const { garantirSaida } = require('./saida_schema');

const PRECISA = ['saida_id', 'saiu_em', 'saiu_por', 'retirado_em', 'carregado_em'];

/* A data de corte das duas limpezas: obrigatoria, no formato do banco e nunca
   depois de hoje. Devolve o hoje, que as duas usam. Com `ateOntem` (o
   --nao-bipadas, que DA BAIXA desde 19/11/2026), hoje tambem e recusado: a
   caixa impressa hoje e trabalho da conferencia (L2 da spec). */
function conferirCorte(db, ate, ateOntem){
  if(!ate) throw new Error('falta a data de corte (--ate AAAA-MM-DD): ate que dia todas as caixas sairam?');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(ate)) throw new Error('data de corte "' + ate + '" fora do formato AAAA-MM-DD');
  const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
  if(ate > hoje) throw new Error('data de corte ' + ate + ' e depois de hoje (' + hoje + ')');
  if(ateOntem && ate === hoje) throw new Error('data de corte ' + ate + ' e hoje: o maximo e ontem —' +
    ' a caixa impressa hoje ainda e trabalho da conferencia');
  return hoje;
}
function dataBR(d){ return d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4); }

function fecharPassivo(db, opcoes){
  const o = opcoes || {};
  const aplicar = !!o.aplicar, ate = o.ate;
  const hoje = conferirCorte(db, ate);
  const tem = db.prepare("SELECT name FROM pragma_table_info('lote')").all().map(c => c.name);
  const faltam = PRECISA.filter(c => !tem.includes(c));
  if(faltam.length) throw new Error('o banco ainda nao tem as colunas ' + faltam.join(', ') +
    ' — suba o servidor com o codigo novo (git pull + restart) antes de rodar este script');
  const caixas = db.prepare(`SELECT id, codigo, buyer, nf, despachar_em, carregado_em FROM lote
    WHERE ${AGUARDA_CAMINHAO} AND COALESCE(teste,0)=0 AND carregado_em IS NOT NULL
      AND date(carregado_em) <= ?
    ORDER BY carregado_em, id`).all(ate);
  if(!aplicar || !caixas.length) return { caixas, saida_id: null };

  garantirSaida(db);
  let saida_id = null;
  db.transaction(() => {
    saida_id = db.prepare(`INSERT INTO saida (tipo, fechada_em, fechado_por, qtd_sistema, ids, motivo)
      VALUES ('passivo', datetime('now','localtime'), 'fechar_saida_passivo.js', ?, ?, ?)`)
      .run(caixas.length, JSON.stringify(caixas.map(c => c.id)),
           'limpeza de ' + dataBR(hoje) + ': caixas da coleta bipadas para o canto até ' + dataBR(ate) +
           ' e nunca fechadas com o motorista; confirmado que todas já saíram')
      .lastInsertRowid;
    /* `retirado_em IS NULL` na guarda: duas rodadas ao mesmo tempo nao fecham
       a mesma caixa duas vezes. */
    const up = db.prepare(`UPDATE lote SET saida_id=?, saiu_por='coleta', saiu_em=carregado_em,
      retirado_em=carregado_em WHERE id=? AND retirado_em IS NULL`);
    for(const c of caixas) up.run(saida_id, c.id);
  })();
  return { caixas, saida_id };
}

/* O SEGUNDO PASSIVO (01/10/2026): CAIXAS NUNCA BIPADAS.
 *
 *   node fechar_saida_passivo.js --nao-bipadas --ate 2026-09-30             so mostra
 *   node fechar_saida_passivo.js --nao-bipadas --ate 2026-09-30 --aplicar   backup e grava
 *
 * A primeira rodada (26/09) fechou 399 caixas que tinham ido pro canto. Ficaram
 * para tras as que pararam UM PASSO ANTES: etiqueta impressa (`embalado`) e
 * nenhum bipe depois — 460 de coleta e 26 de agencia, de 04/09 a 30/09. A equipe
 * imprimia e o caminhao levava sem ninguem bipar pro canto. O dono confirmou em
 * 01/10/2026 que todas sairam ate 30/09.
 *
 * A DATA DE CORTE E OBRIGATORIA. "Etiqueta impressa e sem bipe" tambem descreve a
 * caixa impressa hoje cedo, que esta na pilha esperando o caminhao de hoje. Quem
 * sabe ate quando tudo saiu e quem viu sair — nao ha heuristica aqui.
 *
 * O CARIMBO: o dia do despacho da caixa as 15:00 (a convencao dos scripts de
 * passivo, §5), nunca hoje. Duas guardas: se o despacho e ANTERIOR a impressao
 * (etiqueta impressa atrasada), vale o dia da impressao — a caixa nao saiu antes
 * de ter etiqueta; e o carimbo nunca fica antes do proprio `embalado_em`. Sem
 * despacho lido, o dia da impressao. Com isso a caixa nao conta como "saiu
 * adiantado": saiu no dia dela, que e o que se sabe.
 *
 * FICAM DE FORA: despacho depois de hoje (venda futura nao foi despachada, §5),
 * a agencia ja conferida na area ou no carro (essa tem bipe, e o lugar dela e a
 * viagem), caixa ja ligada a uma saida, e o modo teste.
 *
 * `retirado_em` so na coleta, como a viagem e o caminhao fazem: para ela e o
 * que diz que o caminhao levou. `conferido_em` fica vazio — ninguem conferiu.
 * A modalidade nao se mexe.
 *
 * A BAIXA (19/11/2026, spec LIMPEZA-SAIU-SEM-CONFERENCIA, muda a R-PAS-02).
 * Ate 22/10/2026 a baixa era na impressao, e este modo so fechava a caixa.
 * Desde entao ela e na conferencia: a caixa impressa e nunca conferida NUNCA
 * baixou, e fecha-la sem baixar deixava o saldo alto para sempre — e o livre
 * subia, porque a caixa fechada deixa de reservar. Agora cada caixa que nunca
 * baixou recebe a baixa pelo dono unico (`baixa_dominio.baixar`, o mesmo
 * caminho do "foi no caminhao"): −1 por persiana, uma linha por SKU, sob
 * medida nao move saldo. `baixado_em` recebe o CARIMBO de saida da caixa, nunca
 * a hora da rodada; a linha do livro fica com a hora real e o motivo. A que ja
 * tinha baixado (antes de 22/10) so e fechada. O saldo negativo fica negativo
 * (R-EST-08), e a simulacao diz quais SKUs.
 *
 * --ja-ajustado SKU1,SKU2 (28/12/2026): O AJUSTE QUE JA DESCONTOU A CAIXA. Com a
 * caixa impressa la fora sem bipe, alguem acertou o saldo pela prateleira (ajuste
 * da 301): a peca ja saiu do numero, e baixa-la aqui a tiraria duas vezes. O SKU
 * NOMEADO que teve ajuste para baixo DEPOIS da impressao nao baixa de novo, e a
 * caixa so e fechada; o nomeado que nao esta no cadastro tambem so fecha (nao ha
 * saldo). Os SKUs se nomeiam porque o sistema nao sabe se quem ajustou contou a
 * caixa impressa: quem roda e que sabe, SKU a SKU.
 * ⚠️ A CONTAGEM DO INVENTARIO NAO DISPENSA A BAIXA: ela compara com o LIVRE
 * (R-EST-17), e o saldo que deixa JA SOMA as caixas impressas. Por isso so vale o
 * ajuste feito depois da ultima contagem. */
/* ⚠️ A caixa de varias com um item cancelado pelo ML continua `embalado`, com
   `cancelada_varias=1`, esperando uma pessoa no card "Canceladas depois da
   etiqueta" (§3): ela NUNCA entra aqui (L6) — fecha-la tiraria a caixa do card
   e daria baixa na persiana que o cliente cancelou. */
const NAO_BIPADA = "estagio='embalado' AND conferido_em IS NULL AND no_carro_em IS NULL" +
  " AND saida_id IS NULL AND COALESCE(teste,0)=0 AND COALESCE(cancelada_varias,0)=0";

function carimbo(c){
  const impresso = String(c.embalado_em || c.data || '').slice(0, 10);
  let d = String(c.despachar_em || impresso).slice(0, 10);
  if(d < impresso) d = impresso;
  let t = d + ' 15:00:00';
  if(c.embalado_em && t < c.embalado_em) t = c.embalado_em;
  return t;
}

const MOTIVO_BAIXA = 'passivo: caixa saiu sem conferencia (fechar_saida_passivo.js --nao-bipadas)';

/* A hora da ULTIMA contagem de cada SKU no Inventario. O `conferencias()` do
   dono da a hora da 1ª (a idade da conferencia); aqui um ajuste feito entre a 1ª
   e a 3ª contagem ja esta no saldo que ela confirmou. */
function ultimaContagem(db){
  const m = {};
  try{ db.prepare(`SELECT UPPER(codigo) codigo, MAX(COALESCE(em3, em2, em1)) em FROM inventario_item
    WHERE status IN ('confirmado','aprovado','aplicado') AND COALESCE(teste,0)=0 GROUP BY UPPER(codigo)`)
    .all().forEach(r => { if(r.em) m[r.codigo] = r.em; }); }
  catch(e){ if(!/no such table/.test(e.message)) throw e; }
  return m;
}

/* Os ajustes que acertaram o saldo do SKU pela prateleira com a caixa ja
   impressa: os de depois da impressao e da ultima contagem do Inventario. O que
   se anula (ou sobe) nao descontou nada. A "persiana perdida" fica de fora: e o
   -1 de UMA peca sumida, e nao um acerto do saldo (trava_dominio.js). */
function ajusteDepois(db, codigo, embalado_em, contagens){
  if(!embalado_em) return null;
  const cont = contagens[codigo];
  const desde = cont && cont > embalado_em ? cont : embalado_em;
  const l = db.prepare(`SELECT criado_em, delta, saldo_depois, motivo, usuario_nome FROM movimento_estoque
    WHERE codigo=? AND tipo='ajuste' AND criado_em > ? AND COALESCE(teste,0)=0
      AND COALESCE(motivo,'') NOT LIKE 'Persiana perdida%' ORDER BY id`).all(codigo, desde);
  const soma = l.reduce((a, m) => a + m.delta, 0);
  return soma < 0 ? { soma, linhas:l } : null;
}

function fecharNaoBipadas(db, opcoes){
  const BAIXA = require('./baixa_dominio');
  const ESTOQUE = require('./estoque_dominio');
  const o = opcoes || {};
  const aplicar = !!o.aplicar, ate = o.ate, jaAjustado = (o.jaAjustado || []).map(c => String(c).trim().toUpperCase()).filter(Boolean);
  const contagens = jaAjustado.length ? ultimaContagem(db) : {};
  const hoje = conferirCorte(db, ate, true);
  const tem = db.prepare("SELECT name FROM pragma_table_info('lote')").all().map(c => c.name);
  const faltam = PRECISA.concat(['conferido_em', 'no_carro_em', 'embalado_em']).filter(c => !tem.includes(c));
  if(faltam.length) throw new Error('o banco ainda nao tem as colunas ' + faltam.join(', ') +
    ' — suba o servidor com o codigo novo (git pull + restart) antes de rodar este script');

  const caixas = db.prepare(`SELECT id, codigo, buyer, nf, data, despachar_em, embalado_em, baixado_em,
      ${require('./carga').COLETA()} AS coleta FROM lote
    WHERE ${NAO_BIPADA} AND date(COALESCE(embalado_em, data)) <= ?
      AND (despachar_em IS NULL OR despachar_em <= ?)
    ORDER BY COALESCE(embalado_em, data), id`).all(ate, hoje)
    .map(c => Object.assign(c, { coleta: !!c.coleta, saida: carimbo(c), ja_baixou: !!c.baixado_em }));

  /* O QUADRO POR SKU: as pecas que vao baixar (a regua do dono da baixa, que
     conta PERSIANA), o saldo antes e depois e o livre — que nao muda. */
  const reserva = BAIXA.reservados(db), por = {};
  for(const c of caixas){
    c.pecas = c.ja_baixou ? [] : BAIXA.pecas(db, c).filter(p => !p.sob_medida);
    c.puladas = [];
    c.pecas = c.pecas.filter(p => {
      if(!jaAjustado.includes(p.codigo)) return true;
      if(ESTOQUE.saldo(db, p.codigo) === null) c.puladas.push({ codigo:p.codigo, qtd:p.qtd, sem_cadastro:true });
      else{
        const a = ajusteDepois(db, p.codigo, c.embalado_em, contagens);
        if(!a) return true;
        c.puladas.push({ codigo:p.codigo, qtd:p.qtd, ajuste:a });
      }
      return false;
    });
    for(const p of c.pecas) por[p.codigo] = (por[p.codigo] || 0) + p.qtd;
  }
  /* SKU fora do cadastro aparece como tal, e nao com saldo 0: o movimentar o
     recusaria dentro da transacao (que desfaria tudo): a recusa vem antes,
     dizendo qual SKU. */
  const quadro = Object.keys(por).sort().map(codigo => {
    const s = ESTOQUE.saldo(db, codigo);
    if(s === null || s === undefined)
      return { codigo, pecas: por[codigo], saldo_antes: null, saldo_depois: null, livre: null,
               negativo: false, sem_cadastro: true };
    const depois = s - por[codigo];
    return { codigo, pecas: por[codigo], saldo_antes: s, saldo_depois: depois,
             livre: BAIXA.disponivel(db, codigo, reserva), negativo: depois < 0 };
  });
  const vazio = { caixas, saida_id: null, quadro, fechadas: 0, baixadas: 0, pecas_baixadas: 0 };
  if(!aplicar || !caixas.length) return vazio;
  const semCad = quadro.filter(q => q.sem_cadastro).map(q => q.codigo);
  if(semCad.length) throw new Error('SKU fora do cadastro: ' + semCad.join(', ') +
    ' — cadastre (ou confira a caixa) antes; nada foi gravado');

  garantirSaida(db);
  let saida_id = null, fechadas = 0, baixadas = 0, pecas_baixadas = 0;
  db.transaction(() => {
    saida_id = db.prepare(`INSERT INTO saida (tipo, fechada_em, fechado_por, qtd_sistema, ids, motivo)
      VALUES ('passivo', datetime('now','localtime'), 'fechar_saida_passivo.js --nao-bipadas', ?, ?, ?)`)
      .run(caixas.length, JSON.stringify(caixas.map(c => c.id)),
           'passivo: caixas com etiqueta impressa e nunca conferidas, ate ' + ate +
           '; quem rodou confirmou que todas ja sairam' +
           (jaAjustado.length ? ' (--ja-ajustado ' + jaAjustado.join(',') + ': ja descontados por ajuste, nao baixaram de novo)' : '')).lastInsertRowid;
    /* A guarda repete o criterio: duas rodadas ao mesmo tempo nao fecham a
       mesma caixa duas vezes, e uma caixa bipada no meio nao e atropelada. */
    const up = db.prepare(`UPDATE lote SET estagio='carregado', carregado_em=@t, saida_id=@s,
        saiu_em=@t, saiu_por=@por, retirado_em=CASE WHEN @col THEN @t ELSE retirado_em END
      WHERE id=@id AND ${NAO_BIPADA}`);
    const ids = [];
    for(const c of caixas){
      if(!up.run({ t: c.saida, s: saida_id, por: c.coleta ? 'coleta' : 'agencia', col: c.coleta ? 1 : 0, id: c.id }).changes) continue;
      ids.push(c.id); fechadas++;
      /* A baixa so na que nunca baixou; o `baixar` confere de novo. A conta e
         do que moveu DE FATO, e nao da previsao da simulacao. */
      const antes = db.prepare('SELECT baixado_em FROM lote WHERE id=?').get(c.id).baixado_em;
      const moveu = BAIXA.baixar(db, { id: c.id }, null, { em: c.saida, motivo: MOTIVO_BAIXA,
        pular: c.puladas.map(p => p.codigo) });
      if(!antes && (moveu.length || !c.puladas.length)){ baixadas++; pecas_baixadas += moveu.reduce((a, m) => a - m.delta, 0); }
    }
    /* A saida guarda so o que fechou: a caixa conferida no meio nao saiu aqui.
       Se nenhuma fechou, a saida nao fica de pe vazia. */
    if(!ids.length){ db.prepare('DELETE FROM saida WHERE id=?').run(saida_id); saida_id = null; }
    else db.prepare('UPDATE saida SET qtd_sistema=?, ids=? WHERE id=?').run(ids.length, JSON.stringify(ids), saida_id);
  })();
  return { caixas, saida_id, quadro, fechadas, baixadas, pecas_baixadas };
}

module.exports = { fecharPassivo, fecharNaoBipadas, carimbo };

async function rodarNaoBipadas(){
  const APLICAR = process.argv.includes('--aplicar');
  const i = process.argv.indexOf('--ate');
  const ate = i >= 0 ? process.argv[i + 1] : null;
  const iJa = process.argv.indexOf('--ja-ajustado');
  const nomes = iJa >= 0 ? process.argv[iJa + 1] : '';
  if(iJa >= 0 && (!nomes || nomes.startsWith('--')))
    throw new Error('diga quais SKUs o ajuste ja descontou: --ja-ajustado SKU1,SKU2');
  /* "A1, A2" sem aspas deixaria o A2 de fora calado, e ele baixaria em dobro. */
  if(iJa >= 0 && process.argv[iJa + 2] && !process.argv[iJa + 2].startsWith('--'))
    throw new Error('nao entendi "' + process.argv[iJa + 2] + '" depois do --ja-ajustado: ponha a lista entre aspas, "SKU1,SKU2"');
  const jaAjustado = nomes ? nomes.split(',').map(c => c.trim().toUpperCase()).filter(Boolean) : [];
  const CAMINHOS = require('./caminhos');
  const db = new Database(CAMINHOS.BANCO);
  const { caixas, quadro } = fecharNaoBipadas(db, {aplicar:false, ate, jaAjustado});
  const col = caixas.filter(c => c.coleta).length;
  console.log('Caixas com etiqueta impressa e nunca bipadas, ate ' + ate + ': ' + caixas.length +
    '  (coleta ' + col + ' · agencia ' + (caixas.length - col) + ')');
  const porDia = {};
  for(const c of caixas){ const d = String(c.embalado_em || c.data).slice(0,10); (porDia[d] = porDia[d] || []).push(c); }
  for(const d of Object.keys(porDia).sort()){
    console.log('\n  impressas em ' + d + ' — ' + porDia[d].length + ' caixa(s)');
    for(const c of porDia[d])
      console.log('    #' + String(c.id).padEnd(6) + (c.coleta ? 'coleta  ' : 'agencia ') + 'NF ' +
        String(c.nf || '—').padEnd(7) + ' ' + String(c.codigo || '').padEnd(18) + ' ' +
        String(c.buyer || '').padEnd(28) + ' sai em ' + c.saida +
        (c.ja_baixou ? '  (ja tinha baixado: so fecha)' :
         c.puladas.length ? c.puladas.map(p => '  (' + p.codigo + ' NAO baixa: ' + (p.sem_cadastro ? 'fora do cadastro' :
           'o ajuste ja descontou') + ')').join('') :
         c.pecas.length ? '' : '  (sob medida: nao mexe em saldo)'));
  }
  const ja = caixas.filter(c => c.ja_baixou).length;
  const pul = caixas.filter(c => c.puladas.length && !c.pecas.length).length;
  console.log('\n  ' + (caixas.length - ja - pul) + ' caixa(s) recebem a baixa agora · ' + ja + ' ja tinham baixado (so fecham)' +
    (jaAjustado.length ? ' · ' + pul + ' so fecham (ajuste ja descontou, ou SKU fora do cadastro)' : ''));
  const semBaixa = {};
  caixas.forEach(c => c.puladas.forEach(p => { semBaixa[p.codigo] = (semBaixa[p.codigo] || 0) + p.qtd; }));
  if(Object.keys(semBaixa).length){
    console.log('\n  NAO BAIXAM DE NOVO (o saldo fica como esta, e a peca deixa de estar reservada)');
    const BAIXA = require('./baixa_dominio'), reserva = BAIXA.reservados(db);
    for(const k of Object.keys(semBaixa).sort()){
      const sd = require('./estoque_dominio').saldo(db, k);
      if(sd === null){ console.log('    ' + k + ': ' + semBaixa[k] + ' peca(s) · fora do cadastro, sem saldo'); continue; }
      const lv = BAIXA.disponivel(db, k, reserva);
      console.log('    ' + k + ': ' + semBaixa[k] + ' peca(s) · saldo continua ' + sd + ' · livre ' + lv + ' -> ' + (lv + semBaixa[k]));
      const vistos = new Map();
      caixas.forEach(c => c.puladas.forEach(p => { if(p.codigo === k) p.ajuste.linhas.forEach(m => vistos.set(m.criado_em + m.delta, m)); }));
      vistos.forEach(m => console.log('        ajuste ' + m.criado_em.slice(0, 16) + '  ' + (m.delta > 0 ? '+' : '') + m.delta +
        ' -> ' + m.saldo_depois + '  ' + (m.motivo || '') + ' (' + (m.usuario_nome || '—') + ')'));
    }
  }
  const sobrou = jaAjustado.filter(k => quadro.some(q => q.codigo === k));
  if(sobrou.length) console.log('\n  ⚠ nomeado(s) no --ja-ajustado, mas com caixa que BAIXA assim mesmo (sem ajuste para baixo depois da' +
    ' impressao e da ultima contagem): ' + sobrou.join(', '));
  const semUso = jaAjustado.filter(k => !semBaixa[k] && !sobrou.includes(k));
  if(semUso.length) console.log('\n  ⚠ nomeado(s) no --ja-ajustado e sem caixa nesta lista: ' + semUso.join(', '));
  let reimp = [];
  try{ reimp = db.prepare("SELECT lote_id FROM caixa_reimpressa WHERE status='pendente'").all().map(x => x.lote_id); }catch(e){}
  const comPend = caixas.filter(c => c.puladas.length && reimp.includes(c.id)).map(c => '#' + c.id);
  if(comPend.length) console.log('\n  ⚠ ' + comPend.join(', ') + ' tem a pendencia "caixa reimpressa" aberta: se o ajuste ja descontou as' +
    ' duas pecas, nao decida "persiana perdida" nela (tiraria a peca de novo)');
  if(quadro.length){
    console.log('\n  BAIXA POR SKU (o livre nao muda: a peca ja nao estava na prateleira)');
    console.log('    ' + 'SKU'.padEnd(22) + 'pecas'.padStart(6) + 'saldo antes'.padStart(13) +
      'saldo depois'.padStart(14) + 'livre'.padStart(7));
    for(const q of quadro)
      console.log('    ' + q.codigo.padEnd(22) + String(q.pecas).padStart(6) +
        (q.sem_cadastro ? '   ⛔ SKU FORA DO CADASTRO — o --aplicar recusa' :
          String(q.saldo_antes).padStart(13) + String(q.saldo_depois).padStart(14) + String(q.livre).padStart(7) +
          (q.negativo ? '   ⚠ fica negativo' : '')));
    const sc = quadro.filter(q => q.sem_cadastro).length;
    if(sc) console.log('\n  ⛔ ' + sc + ' SKU(s) fora do cadastro: cadastre antes de gravar (o --aplicar recusa sem gravar nada)');
    const neg = quadro.filter(q => q.negativo).length;
    if(neg) console.log('\n  ⚠ ' + neg + ' SKU(s) ficam com saldo negativo — fica negativo (R-EST-08); confira no Inventario');
  }
  const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
  const futuras = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${NAO_BIPADA}
    AND date(COALESCE(embalado_em, data)) <= ? AND despachar_em > ?`).get(ate, hoje).n;
  if(futuras) console.log('\n  (' + futuras + ' caixa(s) com despacho depois de hoje ficam de fora — estao na fabrica)');
  const depois = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${NAO_BIPADA}
    AND date(COALESCE(embalado_em, data)) > ?`).get(ate).n;
  if(depois) console.log('  (' + depois + ' caixa(s) impressas depois de ' + ate + ' ficam de fora — sao trabalho, bipe-as)');
  /* A caixa de varias com item cancelado: o mesmo criterio, sem o filtro dela.
     A que ainda nao foi decidida espera no card; a ja decidida na Mesa nao
     esta mais no card, e fica de fora deste script do mesmo jeito. */
  const MESMO = NAO_BIPADA.replace(' AND COALESCE(cancelada_varias,0)=0', '') +
    ' AND COALESCE(cancelada_varias,0)=1 AND date(COALESCE(embalado_em, data)) <= ?' +
    ' AND (despachar_em IS NULL OR despachar_em <= ?)';
  const cancV = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${MESMO} AND cancelada_resolvida_em IS NULL`).get(ate, hoje).n;
  const cancD = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${MESMO} AND cancelada_resolvida_em IS NOT NULL`).get(ate, hoje).n;
  if(cancV) console.log('  (' + cancV + ' caixa(s) de varias com item cancelado ficam de fora — esperam decisao no card' +
    ' "Canceladas depois da etiqueta", em Admin → Pendencias)');
  if(cancD) console.log('  (' + cancD + ' caixa(s) de varias com item cancelado, ja decididas na Mesa, ficam de fora — este' +
    ' script nao sabe qual peca o ML cancelou: confira na Conferencia ou acerte o saldo por Admin → Estoque)');
  if(!caixas.length){ console.log('\nNada a fechar.'); db.close(); return; }
  if(!APLICAR){
    console.log('\nSIMULACAO — nada foi gravado. Confira a lista antes de gravar.');
    console.log('Para gravar: node fechar_saida_passivo.js --nao-bipadas --ate ' + ate + (jaAjustado.length ? ' --ja-ajustado "' + jaAjustado.join(',') + '"' : '') + ' --aplicar');
    db.close(); return;
  }
  if(sobrou.length || semUso.length)
    throw new Error('o --ja-ajustado nomeia SKU que nao da para pular (' + sobrou.concat(semUso).join(', ') +
      '): tire-o da lista ou confira o codigo; nada foi gravado');
  fs.mkdirSync(CAMINHOS.BACKUPS, {recursive:true});
  const arq = path.join(CAMINHOS.BACKUPS, 'antes-nao-bipadas-' + new Date().toISOString().replace(/[:.]/g,'-') + '.db');
  await db.backup(arq);
  console.log('\nbackup -> ' + arq);
  const r = fecharNaoBipadas(db,{aplicar:true, ate, jaAjustado});
  console.log('saida #' + r.saida_id + ' (passivo): ' + r.fechadas + ' caixa(s) fechada(s), ' +
    r.baixadas + ' com baixa · ' + r.pecas_baixadas + ' peca(s) baixada(s)');
  db.close();
}

if(require.main === module && process.argv.includes('--nao-bipadas')){
  rodarNaoBipadas().catch(e => { console.error('erro:', e.message); process.exit(1); });
}else if(require.main === module){
  const APLICAR = process.argv.includes('--aplicar');
  const i = process.argv.indexOf('--ate');
  const ate = i >= 0 ? process.argv[i + 1] : null;
  (async () => {
    const CAMINHOS = require('./caminhos');
    const db = new Database(CAMINHOS.BANCO);
    const { caixas } = fecharPassivo(db, {aplicar:false, ate});
    console.log('Caixas de coleta esperando o caminhao (a regua da tela), bipadas ate ' + ate + ': ' + caixas.length);
    const porDia = {};
    for(const c of caixas){ const d = String(c.carregado_em).slice(0,10); (porDia[d] = porDia[d] || []).push(c); }
    for(const d of Object.keys(porDia).sort()){
      console.log('\n  bipadas pro canto em ' + d + ' — ' + porDia[d].length + ' caixa(s)');
      for(const c of porDia[d])
        console.log('    #' + String(c.id).padEnd(6) + ' NF ' + String(c.nf || '—').padEnd(7) + ' ' +
          String(c.codigo || '').padEnd(18) + ' ' + String(c.buyer || '') +
          (c.despachar_em ? '  (despacho ' + c.despachar_em + ')' : ''));
    }
    const teste = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${AGUARDA_CAMINHAO} AND COALESCE(teste,0)=1`).get().n;
    if(teste) console.log('\n  (' + teste + ' caixa(s) do modo teste ficam de fora — o modo teste cuida delas)');
    const depois = db.prepare(`SELECT COUNT(*) n FROM lote WHERE ${AGUARDA_CAMINHAO} AND COALESCE(teste,0)=0
      AND date(carregado_em) > ?`).get(ate).n;
    if(depois) console.log('  (' + depois + ' caixa(s) bipadas pro canto depois de ' + ate +
      ' ficam de fora — ainda esperam o caminhao)');
    if(!caixas.length){ console.log('\nNada a fechar.'); db.close(); return; }
    if(!APLICAR){
      console.log('\nSIMULACAO — nada foi gravado. Cada caixa sairia com a data do bipe dela, nunca hoje.');
      console.log('Para gravar: node fechar_saida_passivo.js --ate ' + ate + ' --aplicar');
      db.close(); return;
    }
    /* Backup ANTES de tocar em qualquer linha, pelo db.backup() — `cp dados.db`
       copia 4 KB e deixa os dados no -wal (§12). E com await: sem ele o backup
       estoura depois do close, com o relatorio de sucesso ja impresso. */
    fs.mkdirSync(CAMINHOS.BACKUPS, {recursive:true});
    const arq = path.join(CAMINHOS.BACKUPS, 'antes-saida-passivo-' + new Date().toISOString().replace(/[:.]/g,'-') + '.db');
    await db.backup(arq);
    console.log('\nbackup -> ' + arq);
    const r = fecharPassivo(db,{aplicar:true, ate});
    console.log('saida #' + r.saida_id + ' (passivo): ' + r.caixas.length + ' caixa(s) fechada(s)');
    db.close();
  })().catch(e => { console.error('erro:', e.message); process.exit(1); });
}
