#!/usr/bin/env node
/* Preenche `lote.despachar_em` nos volumes que entraram ANTES de o parse ler
 * essa linha da etiqueta.
 *
 *   node backfill_despacho.js              so mostra
 *   node backfill_despacho.js --aplicar    faz backup e grava
 *
 * POR QUE E OBRIGATORIO RODAR JUNTO COM O DEPLOY
 * A fila "Faltam imprimir" passou a filtrar por prazo de despacho em vez de dia
 * de importacao (fila_dia.js), e volume sem data conta como "vence hoje" — de
 * proposito, porque volume invisivel e pior que volume cedo demais.
 *
 * So que TODO volume ja gravado esta sem data. Sem este backfill, os pendentes
 * antigos — que hoje ficam fora da tela porque nao sao do dia — apareceriam
 * todos de uma vez na fila do dia do deploy. O contrario do que a mudanca
 * existe para fazer.
 *
 * O DADO NAO PRECISA SER ADIVINHADO: o PDF original de cada lote fica salvo em
 * /opt/expedicao/lotes e o volume guarda o caminho em `srcfile`. Este script
 * reabre esses PDFs e le a linha "Despachar:" de cada etiqueta, casando pelo
 * Pack ID e pela Venda — as mesmas chaves que o parse usa.
 *
 * O que nao der para ler continua NULL, e continua entrando na fila. Volume sem
 * PDF salvo, ou de um layout antigo, tem que aparecer para alguem decidir — nao
 * sumir por falta de dado.
 *
 * ⚠️ RODOU DE NOVO EM 21/12/2026 (CONSERTO do mes em ingles): desde 01/12/2026 a
 * etiqueta escreve "21/dec", e a data de toda venda de dezembro entrou vazia.
 * Desde entao o script:
 *   - acha a etiqueta pela PAGINA gravada no volume (labelPage), conferindo que
 *     a pagina e mesmo da venda (pack, venda ou envio); sem isso, pela chave;
 *   - acha tambem a etiqueta so com "Envio:" (R-PDF-11), pelo numero do envio;
 *   - so grava a data VAZIA, e rodar de novo nao grava nada;
 *   - recusa banco que nao existe (abrir criaria um vazio).
 * O PDF fica 7 dias em lotes/: o volume mais antigo fica sem data, e a tela o
 * trata como sempre (a 201 o poe em ATRASADAS se a saida dele ja passou).
 */
const Database=require('better-sqlite3');
const fs=require('fs'); const path=require('path');
const {dataDespacho}=require('./parse');
const {pageLines,tipoDaPagina,envioDaEtiqueta}=require('./folha');

/* A data e lida com o PDF na mao, hoje, mas a etiqueta fala de um prazo que era
   futuro QUANDO O LOTE ENTROU. Um "20/dez" num lote de dezembro lido em marco
   cairia no ano errado pela regra da virada. Por isso a referencia de tempo e a
   data de entrada do volume, nao o relogio de agora. */
function refDoLote(dataEntrada){
  const d=new Date(String(dataEntrada||'')+'T12:00:00');
  return isNaN(d.getTime())? new Date() : d;
}
const so=s=>String(s||'').replace(/\D/g,'');

/* Pasta errada e recusada: o better-sqlite3 criaria um banco vazio e o script
   diria "nada a fazer" sobre um banco que nao e o da fabrica. */
function abrir(arq){ return new Database(arq,{fileMustExist:true}); }

/* As etiquetas de um PDF: pagina -> {texto, pack, venda, envio}. */
async function lerEtiquetas(arq){
  const pdfjs=require('pdfjs-dist/legacy/build/pdf.js');
  const pdf=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync(arq)), isEvalSupported:false}).promise;
  const pags={};
  for(let p=1;p<=pdf.numPages;p++){
    const lines=pageLines(await (await pdf.getPage(p)).getTextContent());
    const t=lines.join('\n');
    if(tipoDaPagina(t)!=='label') continue;
    const g=re=>{ const m=t.match(re); return m?so(m[1]):null; };
    pags[p]={texto:t, pack:g(/Pack ID:\s*([\d ]+)/), venda:g(/Venda:\s*([\d ]+)/), envio:envioDaEtiqueta(lines)};
  }
  return pags;
}
/* A pagina e desta venda? Nenhuma chave que os DOIS lados tem pode divergir, e
   pelo menos uma tem que bater. So o pack em comum nao basta quando a pagina
   traz outra venda: um pack pode ter mais de uma etiqueta (③ REVISAO). */
function daVenda(pg, v){
  const pares=[[pg.pack,so(v.packId)],[pg.venda,so(v.venda)],[pg.envio,so(v.envio)]];
  if(pares.some(([a,b])=>a&&b&&a!==b)) return false;
  return pares.some(([a,b])=>a&&b&&a===b);
}
/* ⚠️ O upload grava `labelPage` a partir de ZERO (parse.js, `labelPage:p-1`), e
   o pdf.js conta a partir de 1: a pagina do volume e a labelPage + 1. Contar
   igual pegava a etiqueta ANTERIOR (③ REVISAO). Sem pagina que confira, a busca
   e pela chave, a venda primeiro, e so quando ela acha UMA etiqueta. */
function acharPagina(pags, v){
  const pg=v.labelPage!=null? pags[Number(v.labelPage)+1] : null;
  if(pg && daVenda(pg,v)) return pg;
  const todas=Object.values(pags).filter(x=>daVenda(x,v));
  for(const [k,c] of [['venda',so(v.venda)],['envio',so(v.envio)],['pack',so(v.packId)]]){
    if(!c) continue;
    const cands=todas.filter(x=>x[k]===c);
    if(cands.length===1) return cands[0];
    if(cands.length>1) return null;      // mais de uma: nao adivinha
  }
  return null;
}

async function rodar(db, opt){
  opt=opt||{};
  const log=opt.silencioso? ()=>{} : console.log;
  const alvo=db.prepare(`SELECT id,data,codigo,nf,packId,venda,envio,srcfile,labelPage,estagio
    FROM lote WHERE despachar_em IS NULL ORDER BY id`).all();
  log('volumes sem data de despacho:',alvo.length);
  const achados=[], naoAchados=[];
  if(!alvo.length){ log('Nada a fazer.'); return {achados,naoAchados,backup:null}; }

  /* Um PDF por vez: um lote tem dezenas de volumes no mesmo arquivo. */
  const porArquivo={};
  for(const v of alvo){
    if(!v.srcfile || !fs.existsSync(v.srcfile)){ naoAchados.push({v,por:'PDF do lote nao esta mais no disco'}); continue; }
    (porArquivo[v.srcfile]=porArquivo[v.srcfile]||[]).push(v);
  }
  const arquivos=Object.keys(porArquivo);
  let n=0;
  for(const arq of arquivos){
    n++;
    let pags;
    try{ pags=await lerEtiquetas(arq); }
    catch(e){ log('  !! nao deu pra ler '+path.basename(arq)+': '+e.message);
      porArquivo[arq].forEach(v=>naoAchados.push({v,por:'PDF ilegivel'})); continue; }
    for(const v of porArquivo[arq]){
      const pg=acharPagina(pags, v);
      if(!pg){ naoAchados.push({v,por:'etiqueta nao encontrada no PDF'}); continue; }
      const d=dataDespacho(pg.texto, refDoLote(v.data));
      if(!d){ naoAchados.push({v,por:/Despachar:/i.test(pg.texto)?'linha Despachar: sem data que se leia':'sem a linha Despachar:'}); continue; }
      achados.push({v,data:d});
    }
    if(!opt.silencioso) process.stdout.write('\r  lendo PDFs: '+n+'/'+arquivos.length+'   ');
  }
  log(''); log('');
  log('COM DATA LIDA:',achados.length);
  const porData={}; achados.forEach(a=>porData[a.data]=(porData[a.data]||0)+1);
  Object.keys(porData).sort().forEach(d=>log('  '+d+'  ->  '+porData[d]));
  if(naoAchados.length){
    log(''); log('SEM DATA (continuam NULL, e continuam aparecendo na fila):',naoAchados.length);
    const porMotivo={}; naoAchados.forEach(x=>porMotivo[x.por]=(porMotivo[x.por]||0)+1);
    Object.keys(porMotivo).forEach(m=>log('  '+String(porMotivo[m]).padStart(4)+'x  '+m));
  }
  /* O numero que importa: o que muda na fila de quem ainda nao imprimiu. */
  const hoje=db.prepare("SELECT date('now','localtime') d").get().d;
  const pend=a=>a.v.estagio==='pendente'||a.v.estagio==='bloqueado';
  log(''); log('DOS AINDA SEM ETIQUETA DE VENDA (pendente ou bloqueado):');
  log('  '+achados.filter(a=>pend(a)&&a.data<hoje).length+' ganham prazo VENCIDO (vao para ATRASADAS, "Prazo do ML venceu")');
  log('  '+achados.filter(a=>pend(a)&&a.data===hoje).length+' vencem hoje');
  log('  '+achados.filter(a=>pend(a)&&a.data>hoje).length+' saem da fila de hoje e vao para "Pra despachar depois"');

  if(!opt.aplicar){ log(''); log('SIMULACAO — nada foi gravado. Para gravar: node backfill_despacho.js --aplicar'); return {achados,naoAchados,backup:null}; }
  if(!achados.length){ log(''); log('Nada a gravar.'); return {achados,naoAchados,backup:null}; }
  const dest=opt.backups||require('./caminhos').BACKUPS;
  fs.mkdirSync(dest,{recursive:true});
  const bkp=path.join(dest,'antes-backfill-'+new Date().toISOString().replace(/[:.]/g,'-')+'.db');
  await db.backup(bkp);
  log(''); log('backup ->',bkp);
  const up=db.prepare('UPDATE lote SET despachar_em=? WHERE id=? AND despachar_em IS NULL');
  let gravados=0;
  db.transaction(()=>{ achados.forEach(a=>{ gravados+=up.run(a.data,a.v.id).changes; }); })();
  log('gravados:',gravados);
  return {achados,naoAchados,backup:bkp,gravados};
}

module.exports={rodar, abrir, acharPagina, refDoLote};

if(require.main===module){
  (async()=>{
    const DB=require('./caminhos').BANCO;
    const db=abrir(DB);
    console.log('banco:',DB);
    try{ await rodar(db,{aplicar:process.argv.includes('--aplicar')}); }
    finally{ db.close(); }
  })().catch(e=>{ console.error('erro:',e.message); process.exit(1); });
}
