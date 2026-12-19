#!/usr/bin/env node
/* QUEM USA O MESMO LOGIN EM MAIS DE UM APARELHO (LOGIN-PESSOAL fase 3) — SÓ LÊ.
 *
 *   node diagnosticar_sessoes.js [--dias N]      (padrão: 7)
 *
 * Copia o banco com db.backup() (nunca abre o de verdade para escrever) e
 * lista, pessoa a pessoa, as vezes em que duas sessões dela ficaram abertas
 * AO MESMO TEMPO nos últimos N dias — é quem, depois do deploy da fase 3, vai
 * derrubar o outro aparelho ao entrar. Rode ANTES do deploy, para avisar essas
 * pessoas e decidir quem ganha a marca "pode ficar aberto em mais de um
 * aparelho" na 901 (a TV, o computador do dono).
 *
 * O fim de uma sessão aberta é quando ela cai pelas regras da fase 2 (o corte,
 * os minutos sem uso — cada um menos para quem tem a marca; a TV conta assim); a de antes da
 * fase 2, esquecida aberta, acaba na última ação — e a fase 3 não a derruba.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');

function proximoCorte(ent, hora){
  const dia = ent.slice(0, 10), h = (hora + ':00').slice(0, 8);
  if(ent.slice(11) < h) return dia + ' ' + h;
  const d = new Date(dia + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10) + ' ' + h;
}

/* o fim de cada sessão: a hora em que fechou; aberta e de depois da fase 2, o
   que vier primeiro entre agora, o próximo corte e os minutos sem uso depois da
   última ação (cada um só para quem não tem a marca dele); aberta e de antes da fase 2, a última ação (ou a entrada): essa é
   linha esquecida, e a fase 3 não a derruba como "outro aparelho". */
function sobreposicoes(db, desde, agora){
  const cols = n => db.prepare("SELECT name FROM pragma_table_info('" + n + "')").all().map(c => c.name);
  const cu = cols('usuarios');
  const cfg = k => { try{ const x = db.prepare('SELECT valor FROM config WHERE chave=?').get(k); return x ? x.valor : null; }catch(e){ return null; } };
  const regra = cfg('sessao_regra_desde') || '9999';
  const hora = /^\d{2}:\d{2}$/.test(cfg('sessao_corte_hora') || '') ? cfg('sessao_corte_hora') : '05:00';
  const min = parseInt(cfg('sessao_inatividade_min'), 10) >= 3 ? parseInt(cfg('sessao_inatividade_min'), 10) : 15;
  const mais = (t, m) => { const d = new Date(t.replace(' ', 'T') + 'Z'); d.setUTCMinutes(d.getUTCMinutes() + m); return d.toISOString().slice(0, 19).replace('T', ' '); };
  agora = agora || db.prepare("SELECT datetime('now','localtime') d").get().d;
  const us = {};
  db.prepare('SELECT id, nome' + (cu.includes('varios_aparelhos') ? ', varios_aparelhos v' : '') +
    (cu.includes('sessao_sem_corte') ? ', sessao_sem_corte sc, sessao_sem_inativo si' : '') + ' FROM usuarios').all().forEach(u => us[u.id] = u);
  const ss = db.prepare('SELECT id, usuario_id, usuario_nome, entrou_em, saiu_em, como_saiu, ultima_acao, aparelho FROM sessao WHERE usuario_id IS NOT NULL ORDER BY usuario_id, entrou_em, id').all()
    .map(x => {
      let fim;
      const caiuPelaRegra = x.como_saiu === 'inativo' || x.como_saiu === 'corte_diario';
      if(x.saiu_em && !caiuPelaRegra) fim = x.saiu_em;
      else if(x.entrou_em >= regra){
        /* aberta, ou fechada pelo corte ou pelo uso: acaba no que vier primeiro
           — a linha fechar, agora, o corte, os minutos sem uso. A vencida só
           ganha `saiu_em` no próximo pedido dela: o PC que dormiu a fecha na
           manhã seguinte (③ REVISAO). */
        const u = us[x.usuario_id] || {};
        fim = x.saiu_em && x.saiu_em < agora ? x.saiu_em : agora;
        if(!u.sc){ const c = proximoCorte(x.entrou_em, hora); if(c < fim) fim = c; }
        if(!u.si){ const b = x.ultima_acao && x.ultima_acao > x.entrou_em ? x.ultima_acao : x.entrou_em; const t = mais(b, min); if(t < fim) fim = t; }
      }
      /* de antes da fase 2, aberta ou fechada tarde pelo corte (③ REVISAO, rodada
         3): não se sabe até quando foi usada; acaba na última ação ou na entrada,
         e o semJulgar a conta */
      else fim = x.ultima_acao && x.ultima_acao > x.entrou_em ? x.ultima_acao : x.entrou_em;
      return Object.assign(x, { fim });
    }).filter(x => x.fim >= desde);
  const pessoas = {};
  for(let i = 0; i < ss.length; i++){
    for(let j = i + 1; j < ss.length && ss[j].usuario_id === ss[i].usuario_id; j++){
      const a = ss[i], b = ss[j];
      if(b.entrou_em < a.fim && a.entrou_em < b.fim){
        const u = us[a.usuario_id] || {};
        const p = pessoas[a.usuario_id] = pessoas[a.usuario_id] || {
          usuario_id:a.usuario_id, nome:u.nome || a.usuario_nome || '?', marca:!!u.v, vezes:0, exemplos:[] };
        p.vezes++;
        if(p.exemplos.length < 3) p.exemplos.push({ a, b });
      }
    }
  }
  return Object.values(pessoas).sort((x, y) => y.vezes - x.vezes || String(x.nome).localeCompare(String(y.nome)));
}

/* as sessões de antes da fase 2 não têm a última ação, e a aberta delas não se
   sabe até quando foi usada: o diagnóstico não as julga, e diz quantas são
   (as abertas, e as fechadas tarde pelo corte ou pelo uso dentro da janela). */
function semJulgar(db, desde){
  let regra = null; try{ const x = db.prepare("SELECT valor FROM config WHERE chave='sessao_regra_desde'").get(); regra = x ? x.valor : null; }catch(e){}
  if(!regra) return { n:0, desde:null };
  const n = db.prepare("SELECT COUNT(*) n FROM sessao WHERE usuario_id IS NOT NULL AND entrou_em < ? AND (saiu_em IS NULL OR (saiu_em >= ? AND como_saiu IN ('inativo','corte_diario')))").get(regra, desde).n;
  return { n, desde:regra };
}

module.exports = { sobreposicoes, proximoCorte, semJulgar };

if(require.main === module) (async () => {
  const Database = require('better-sqlite3');
  const caminhos = require('./caminhos');
  const i = process.argv.indexOf('--dias');
  const dias = i > 0 ? parseInt(process.argv[i + 1], 10) : 7;
  if(!(dias > 0)){ console.log('--dias precisa ser um número maior que zero'); process.exit(1); }
  if(!fs.existsSync(caminhos.BANCO)){ console.log('banco não encontrado em ' + caminhos.BANCO); process.exit(1); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-sessoes-diag-'));
  const copia = path.join(tmp, 'copia.db');
  const orig = new Database(caminhos.BANCO, { readonly:true, fileMustExist:true });
  await orig.backup(copia); orig.close();
  const db = new Database(copia, { readonly:true });
  const desde = db.prepare("SELECT datetime('now','localtime',?) d").get('-' + dias + ' days').d;
  const lista = sobreposicoes(db, desde);
  console.log('\nPESSOAS COM O LOGIN ABERTO EM DOIS LUGARES AO MESMO TEMPO (desde ' + desde + '): ' + lista.length + '\n');
  lista.forEach(p => {
    console.log(p.nome + ' — ' + p.vezes + ' vez(es)' +
      (p.marca ? ' · JÁ TEM a marca "mais de um aparelho": não vai cair' : ' · vai derrubar o outro aparelho ao entrar'));
    p.exemplos.forEach(e => console.log('   sessão #' + e.a.id + ' ' + e.a.entrou_em + ' → ' + e.a.fim + ' (' + (e.a.aparelho || 'aparelho ?') + ')' +
      '  ×  #' + e.b.id + ' ' + e.b.entrou_em + ' → ' + e.b.fim + ' (' + (e.b.aparelho || 'aparelho ?') + ')'));
  });
  if(!lista.length) console.log('Ninguém nesta janela.');
  const sj = semJulgar(db, desde);
  if(sj.desde) console.log('\nAs regras da sessão (fase 2) valem desde ' + sj.desde + '. Antes disso a sessão não guardava a última ação: ' +
    sj.n + ' sessão(ões) daquela época (abertas, ou fechadas só pelo corte ou pelo uso) não dá para julgar — com poucos dias de fase 2, rode de novo depois de uma semana.');
  console.log('\nO IP é o da fábrica para todo mundo, e o "aparelho" é só o navegador: dois iPads iguais aparecem iguais.' +
    '\nSó não cai quem entra de novo pelo MESMO navegador (o Safari e o app da Tela de Início do mesmo iPad contam como dois).');
  db.close(); fs.rmSync(tmp, { recursive:true, force:true });
})().catch(e => { console.error(e); process.exit(1); });
