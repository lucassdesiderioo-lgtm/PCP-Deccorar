#!/usr/bin/env node
/* ONDE ESTÁ CADA VENDA DE UM PDF — SÓ LÊ (15/12/2026).
 *
 *   node diagnosticar_pdf_coleta.js                 o PDF mais novo de lotes/
 *   node diagnosticar_pdf_coleta.js 1765790000000.pdf
 *
 * Para quando a 103 diz "0 vendas novas, 37 repetidas" e a caixa da coleta
 * mostra outro número. A caixa conta as vendas pelo PDF em que ELAS ENTRARAM
 * (`lote.srcfile`), e não pelo conteúdo do PDF subido de novo: o PDF do ML
 * traz também vendas que já entraram por outro PDF (de hoje ou de outro dia).
 *
 * Copia o banco com db.backup() (nunca abre o de verdade para escrever), relê
 * o PDF com o mesmo leitor do upload (parse.js), acha cada venda pela mesma
 * régua da duplicidade (pack, venda ou envio) e diz, venda a venda: em qual
 * coleta está, por qual PDF entrou, se já foi impressa, conferida ou saiu, e
 * se o "subir de novo na caixa certa" a moveria — pela mesma régua do upload
 * (coleta_horario.repetidasFora / podeAndar).
 */
const Database = require('better-sqlite3');
const fs = require('fs'), os = require('os'), path = require('path');
const caminhos = require('./caminhos');

(async () => {
  let arq = process.argv[2];
  if(!arq){
    const pdfs = fs.existsSync(caminhos.LOTES) ? fs.readdirSync(caminhos.LOTES).filter(f => /^\d{10,16}\.pdf$/.test(f)).sort() : [];
    if(!pdfs.length){ console.log('nenhum PDF em ' + caminhos.LOTES); process.exit(1); }
    arq = pdfs[pdfs.length - 1];
  }
  const cam = path.isAbsolute(arq) ? arq : path.join(caminhos.LOTES, path.basename(arq));
  if(!fs.existsSync(cam)){ console.log('PDF não encontrado: ' + cam); process.exit(1); }
  if(!fs.existsSync(caminhos.BANCO)){ console.log('banco não encontrado em ' + caminhos.BANCO); process.exit(1); }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pcp-pdf-diag-'));
  const copia = path.join(tmp, 'copia.db');
  const orig = new Database(caminhos.BANCO, { readonly:true, fileMustExist:true });
  await orig.backup(copia); orig.close();
  const db = new Database(copia);

  const { parsePdf } = require('./parse');
  const S = require('./coleta_horario');
  const R = require('./relogio');
  const orders = await parsePdf(new Uint8Array(fs.readFileSync(cam)));

  const hora = n => { const t = new Date(Number(String(n).replace('.pdf', ''))); return isNaN(t) ? '?' :
    t.toLocaleDateString('pt-BR') + ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
  const coletas = new Map(db.prepare('SELECT * FROM saida_horario').all().map(c => [c.id, c]));
  const nomeColeta = id => { const c = coletas.get(id); if(!c) return 'sem coleta marcada';
    return (c.tipo === 'coleta' ? 'Coleta ' + c.ordem + ' (' + c.inicio + '–' + c.fim + ')' : 'Agência') +
      (c.data !== R.hoje() ? ' de ' + c.data : '') + (c.removido_em ? ' — tirada' : ''); };
  const acha = db.prepare(`SELECT * FROM lote WHERE (? IS NOT NULL AND packId=?) OR (? IS NOT NULL AND venda=?)
      OR (? IS NOT NULL AND (envio=? OR codes LIKE ?))`);

  console.log('\nPDF: ' + path.basename(cam) + ' (subido em ' + hora(path.basename(cam)) + ') · ' + orders.length + ' vendas lidas\n');
  const grupos = {};
  const vistos = new Set();
  for(const o of orders){
    const e = o.envio || null;
    const achados = acha.all(o.packId || null, o.packId || null, o.venda || null, o.venda || null, e, e, e ? '%"' + e + '"%' : null)
      .filter(v => !(o.packId && v.packId && o.packId !== v.packId) && !(o.venda && v.venda && o.venda !== v.venda));
    if(!achados.length){ (grupos['NÃO ESTÁ NO SISTEMA'] = grupos['NÃO ESTÁ NO SISTEMA'] || []).push((o.venda || o.packId || e || '?') + '  ' + (o.sku || '')); continue; }
    for(const v of achados){
      if(vistos.has(v.id)) continue; vistos.add(v.id);
      const anda = S.repetidasFora(db, [v.id], { tipo:'coleta', id:-1, fim:'23:59', ordem:0, inicio:'00:00' });
      let onde = nomeColeta(v.horario_id);
      if(v.modalidade !== 'coleta') onde = 'Agência (etiqueta de agência)';
      const est = v.estagio === 'cancelado' ? 'cancelada' : (v.saida_id || v.saiu_em || v.retirado_em) ? 'já saiu' :
        v.conferido_em ? 'conferida' : (v.estagio === 'pendente' || v.estagio === 'bloqueado') ? 'não impressa' : 'impressa';
      let motivo = '';
      if(!anda){
        if(est === 'cancelada') motivo = 'não anda: cancelada';
        else if(est === 'já saiu') motivo = 'não anda: já saiu da fábrica';
        else if(v.modalidade !== 'coleta') motivo = 'não anda: é de agência';
        else if(v.despachar_em && v.despachar_em > R.hoje()) motivo = 'não anda: despacho em ' + v.despachar_em;
        else if(Number(v.teste || 0)) motivo = 'não anda: venda de teste';
        else motivo = 'não anda: coleta de outro dia, venda antiga ou conferida numa coleta que passou';
      } else motivo = 'pode trocar de coleta';
      const g = onde;
      (grupos[g] = grupos[g] || []).push('#' + v.id + '  ' + (v.codigo || '') + '  NF ' + (v.nf || '—') +
        '  · ' + est + (v.despachar_em ? ' · despacho ' + v.despachar_em : '') +
        '  · entrou pelo PDF de ' + hora(path.basename(String(v.srcfile || ''))) + '  · ' + motivo);
    }
  }
  Object.keys(grupos).sort().forEach(g => {
    console.log(g + ': ' + grupos[g].length);
    grupos[g].forEach(l => console.log('   ' + l));
    console.log('');
  });
  db.close();
  try{ fs.rmSync(tmp, { recursive:true, force:true }); }catch(e){}
})().catch(e => { console.error('falhou: ' + (e && e.message || e)); process.exit(1); });
