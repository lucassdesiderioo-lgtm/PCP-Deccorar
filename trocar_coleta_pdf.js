/* trocar_coleta_pdf.js — troca a coleta de um PDF de HOJE subido na coleta
 * errada (15/12/2026). É o mesmo `coleta_horario.moverPdf` do "mover para…"
 * da 103: andam as caixas ainda na fábrica (impressas ou não), só para uma
 * coleta de hoje cuja janela não passou, e nada mexe em estoque nem em estágio
 * — só na marca da coleta (`lote.horario_id`).
 *
 *   node trocar_coleta_pdf.js                          lista os PDFs de hoje e as coletas
 *   node trocar_coleta_pdf.js --pdf ARQ --para ID      simula a troca (não grava)
 *   node trocar_coleta_pdf.js --pdf ARQ --para ID --aplicar   backup e grava
 *
 * O ARQ é o nome que a lista mostra (ex.: 1765800123456.pdf); o ID é o número
 * da coleta de destino, também da lista. A troca fica na história da 206
 * (acao 'mover_pdf', origem 'terminal').
 */
const fs = require('fs'), path = require('path');
const C = require('./caminhos');

function arg(n){ const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }

async function main(){
  const Database = require('better-sqlite3');
  console.log('banco:', C.BANCO);
  if(!fs.existsSync(C.BANCO)){ console.error('o banco ' + C.BANCO + ' não existe: confira a pasta (PCP_DIR / PCP_DB)'); process.exit(1); }
  const db = new Database(C.BANCO, { fileMustExist:true });
  const D = require('./coleta_horario');
  D.garantirSchema(db);
  const P = D.painelUpload(db, null, true);
  const linhas = (rot, x) => {
    console.log('\n' + rot + ' — ' + x.vendas + ' venda(s), ' + x.impressas + ' impressa(s), ' + x.entregues + ' entregue(s)');
    x.pdfs.forEach(p => console.log('  ' + p.arquivo + '  (subido às ' + (p.hora || '?') + (p.subiu ? ', por ' + p.subiu : '') + ') · '
      + p.vendas + ' venda(s), ' + p.podem_andar + ' ainda na fábrica'));
  };
  console.log('\nCOLETAS DE HOJE (o ID é o destino)');
  if(!P.coletas.length) console.log('  nenhuma coleta lançada hoje');
  P.coletas.forEach(c => console.log('  #' + c.id + '  ' + c.rotulo + (c.estado === 'passou' ? '  (a janela já passou: não recebe)' : '')));
  P.coletas.forEach(c => linhas(c.rotulo, c));
  if(P.sem_marca.vendas) linhas('Sem coleta marcada', P.sem_marca);

  const arq = arg('--pdf'), para = arg('--para');
  if(!arq || !para){ console.log('\nPara trocar: node trocar_coleta_pdf.js --pdf ARQ --para ID  (e --aplicar para gravar)'); db.close(); return; }

  const pessoa = { id:null, nome:'terminal', origem:'terminal' };
  if(!process.argv.includes('--aplicar')){
    /* simula numa transação desfeita: a mesma conta, nada gravado */
    let r = null, falha = null;
    try{ db.transaction(() => { r = D.moverPdf(db, arq, para, pessoa, true); throw new Error('__simula__'); })(); }
    catch(e){ if(e.message !== '__simula__') falha = e.message; }
    if(falha){ console.log('\nNÃO DÁ PARA TROCAR: ' + falha); db.close(); process.exit(1); }
    console.log('\nO QUE VOU FAZER (simulação, nada gravado)');
    Object.keys(r.de).forEach(k => console.log('  ' + r.de[k] + ' caixa(s) de ' + k + ' → ' + r.para));
    if(r.impressas) console.log('  ' + r.impressas + ' delas já impressa(s): a caixa não muda, só a coleta');
    if(r.ficaram) console.log('  ' + r.ficaram + ' caixa(s) já saíram da fábrica e ficam onde estão');
    console.log('\nPara gravar, rode de novo com --aplicar.');
    db.close(); return;
  }
  fs.mkdirSync(C.BACKUPS, { recursive:true });
  const bkp = path.join(C.BACKUPS, 'dados-antes-trocar-coleta-' + new Date().toISOString().replace(/[:.]/g, '-') + '.db');
  await db.backup(bkp);   // assíncrono: sem o await o backup não existe (§15)
  console.log('\nbackup: ' + bkp);
  try{
    const r = D.moverPdf(db, arq, para, pessoa, true);
    console.log('GRAVADO: ' + r.movidas + ' caixa(s) → ' + r.para + (r.ficaram ? ' · ' + r.ficaram + ' já tinham saído e ficaram' : ''));
  }catch(e){ console.log('NÃO DÁ PARA TROCAR: ' + e.message); db.close(); process.exit(1); }
  db.close();
}
if(require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { main };
