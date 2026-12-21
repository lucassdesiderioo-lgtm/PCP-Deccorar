#!/usr/bin/env node
/* Testes do backfill_despacho.js — a data de despacho das vendas que entraram
 * sem ela (CONSERTO de 21/12/2026: o mes em ingles, "21/dec", deixou vazia a
 * data de toda venda de dezembro).
 *
 *   node teste_backfill_despacho.js
 *
 * Monta um banco e PDFs numa pasta temporaria. Nao toca no banco de verdade.
 */
const {PDFDocument,StandardFonts}=require('pdf-lib');
const fs=require('fs'), os=require('os'), path=require('path');
const Database=require('better-sqlite3');

let falhas=0, casos=0;
function caso(nome, erros){ casos++;
  if(erros.length){ falhas++; console.log('FALHOU  '+nome); erros.forEach(e=>console.log('        '+e)); }
  else console.log('ok      '+nome); }

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pcp-backfill-'));

async function pdf(arq, paginas){
  const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
  for(const ls of paginas){ const p=d.addPage([595,842]); let y=800;
    for(const l of ls){ p.drawText(l,{x:30,y,size:9,font:f}); y-=14; } }
  fs.writeFileSync(arq, await d.save());
}
const etq=(chave,desp)=>['lucas desiderio #136721278','Rua Jussara 1250',chave,desp,
  'NF: 9001','Fulano Silva (LOJA)','Endereço: Rua A 1','Cidade de destino : Campinas, São Paulo'];

function banco(){
  const arq=path.join(tmp,'dados-'+Math.random().toString(36).slice(2)+'.db');
  const db=new Database(arq);
  db.exec(`CREATE TABLE lote (id INTEGER PRIMARY KEY, codigo TEXT, nf TEXT, packId TEXT, venda TEXT,
    envio TEXT, srcfile TEXT, labelPage INTEGER, estagio TEXT, data TEXT, despachar_em TEXT, teste INTEGER DEFAULT 0)`);
  return {db, arq};
}

(async()=>{
  const B=require('./backfill_despacho');
  if(typeof B.rodar!=='function'){
    caso('o script exporta rodar()', ['backfill_despacho.js nao exporta rodar(db, opcoes)']);
    console.log(''); console.log(falhas+' de '+casos+' FALHARAM'); process.exit(1);
  }
  const P1=path.join(tmp,'lote1.pdf');
  await pdf(P1, [
    etq('Pack ID: 2000015000000001','Despachar: segunda 21/dec'),            // p1
    etq('Venda: 2000019000000002','Despachar: qua 23/dec, antes das 15:00 h'), // p2
    etq('Envio: 485023 18254','Despachar: terca 22/dec'),                      // p3: so Envio
    etq('Pack ID: 2000015000000004','XSP1 > SSP30 >'),                         // p4: sem a linha
    /* p5 e p6: o MESMO pack, duas vendas, datas diferentes (③ REVISAO: a pagina
       anterior e de outra venda do mesmo pack, e a data dela nao pode valer) */
    ['lucas #1','Pack ID: 2000015000000555','Venda: 2000019000000511','Despachar: segunda 21/dec','NF: 9005','Fulano Silva (LOJA)','Endereço: Rua A 1'],
    ['lucas #1','Pack ID: 2000015000000555','Venda: 2000019000000512','Despachar: terca 29/dec','NF: 9006','Fulano Silva (LOJA)','Endereço: Rua A 1'],
  ]);
  const {db, arq}=banco();
  const ins=db.prepare('INSERT INTO lote (id,codigo,packId,venda,envio,srcfile,labelPage,estagio,data,despachar_em) VALUES (?,?,?,?,?,?,?,?,?,?)');
  /* labelPage como o UPLOAD grava: a partir de ZERO (parse.js, labelPage:p-1) */
  ins.run(1,'BK1','2000015000000001',null,null,P1,0,'pendente','2026-12-20',null);
  ins.run(2,'BK2',null,'2000019000000002',null,P1,1,'pendente','2026-12-20',null);
  ins.run(3,'BK3',null,null,'48502318254',P1,2,'pendente','2026-12-20',null);
  ins.run(4,'BK4','2000015000000004',null,null,P1,3,'pendente','2026-12-20',null);
  ins.run(5,'BK5','2000015000000001',null,null,P1,0,'embalado','2026-12-20','2026-12-19');   // ja tinha data
  ins.run(6,'BK6','2000015000000099',null,null,path.join(tmp,'sumiu.pdf'),1,'pendente','2026-12-05',null);
  /* a pagina gravada e de OUTRA venda: nao se aceita a data dela */
  ins.run(7,'BK7','2000015000000777',null,null,P1,0,'pendente','2026-12-20',null);
  ins.run(8,'BK8','2000015000000555','2000019000000511',null,P1,4,'pendente','2026-12-20',null);
  ins.run(9,'BK9','2000015000000555','2000019000000512',null,P1,5,'pendente','2026-12-20',null);
  /* sem pagina gravada: acha pela VENDA, mesmo com o pack em duas etiquetas */
  ins.run(10,'BK10','2000015000000555','2000019000000512',null,P1,null,'pendente','2026-12-20',null);
  /* sem pagina e so com o pack repetido: nao adivinha qual das duas */
  ins.run(11,'BK11','2000015000000555',null,null,P1,null,'pendente','2026-12-20',null);
  /* a pagina gravada traz o pack certo mas OUTRA venda: nao vale */
  ins.run(12,'BK12','2000015000000555','2000019000000512',null,P1,4,'pendente','2026-12-20',null);

  const bk=path.join(tmp,'backups');
  const sim=await B.rodar(db,{aplicar:false, backups:bk, silencioso:true});
  const datas=()=>Object.fromEntries(db.prepare('SELECT id,despachar_em FROM lote').all().map(r=>[r.id,r.despachar_em]));
  {
    const e=[];
    const d=datas();
    if(d[1]!==null||d[2]!==null||d[3]!==null) e.push('a simulacao gravou: '+JSON.stringify(d));
    if(fs.existsSync(bk)) e.push('a simulacao fez backup');
    const ach=Object.fromEntries((sim.achados||[]).map(a=>[a.v.id,a.data]));
    if(ach[1]!=='2026-12-21') e.push('pack com "21/dec": '+JSON.stringify(ach[1]));
    if(ach[2]!=='2026-12-23') e.push('venda com "23/dec": '+JSON.stringify(ach[2]));
    if(ach[3]!=='2026-12-22') e.push('etiqueta so com "Envio:": '+JSON.stringify(ach[3]));
    if(ach[4]!==undefined) e.push('a etiqueta sem a linha ganhou data: '+ach[4]);
    if(ach[5]!==undefined) e.push('a que ja tinha data entrou na lista');
    if(ach[7]!==undefined) e.push('a pagina de outra venda deu a data: '+ach[7]);
    caso('a simulacao acha a data pelo pack, pela venda e pelo envio, e nao grava', e);
    const e2=[];
    if(ach[8]!=='2026-12-21') e2.push('venda 511 (pagina 5): '+JSON.stringify(ach[8]));
    if(ach[9]!=='2026-12-29') e2.push('venda 512 (pagina 6) levou outra data: '+JSON.stringify(ach[9]));
    if(ach[10]!=='2026-12-29') e2.push('sem pagina, a venda 512 nao foi achada pela venda: '+JSON.stringify(ach[10]));
    if(ach[11]!==undefined) e2.push('so com o pack repetido adivinhou: '+ach[11]);
    if(ach[12]!=='2026-12-29') e2.push('a pagina gravada de OUTRA venda do mesmo pack deu: '+JSON.stringify(ach[12]));
    caso('duas vendas no mesmo pack: cada uma fica com a data da sua etiqueta', e2);
  }
  {
    const e=[];
    const por=Object.fromEntries((sim.naoAchados||[]).map(x=>[x.v.id,x.por]));
    if(!/Despachar/.test(por[4]||'')) e.push('a sem linha nao disse o motivo: '+JSON.stringify(por[4]));
    if(!/disco/.test(por[6]||'')) e.push('a de PDF apagado nao disse o motivo: '+JSON.stringify(por[6]));
    if(!por[7]) e.push('a da pagina trocada nao apareceu entre as sem data');
    caso('o que nao der para ler aparece com o motivo', e);
  }
  const ap=await B.rodar(db,{aplicar:true, backups:bk, silencioso:true});
  {
    const e=[]; const d=datas();
    if(d[1]!=='2026-12-21'||d[2]!=='2026-12-23'||d[3]!=='2026-12-22') e.push('nao gravou: '+JSON.stringify(d));
    if(d[5]!=='2026-12-19') e.push('sobrescreveu a data que ja estava: '+d[5]);
    if(d[4]!==null||d[6]!==null||d[7]!==null) e.push('gravou o que nao leu: '+JSON.stringify(d));
    if(!ap.backup || !fs.existsSync(ap.backup)) e.push('aplicar sem backup');
    caso('o --aplicar grava so a data vazia, com backup antes', e);
  }
  {
    const e=[];
    const de_novo=await B.rodar(db,{aplicar:true, backups:bk, silencioso:true});
    if((de_novo.achados||[]).length) e.push('rodar de novo achou '+de_novo.achados.length);
    caso('rodar de novo nao grava nada', e);
  }
  {
    /* ③ REVISAO r2: a pagina gravada comeca em ZERO. Duas paginas da mesma
       venda (o mesmo PDF com a etiqueta repetida): so a conta certa da pagina
       escolhe a de labelPage+1; sem o "+1" vinha a anterior. */
    const e=[];
    const pags={1:{texto:'A',venda:'5'},2:{texto:'B',venda:'5'}};
    const r=B.acharPagina(pags,{venda:'5',labelPage:1});
    if(!r || r.texto!=='B') e.push('labelPage 1 deu a pagina '+(r&&r.texto)+' (esperado a 2 do pdf.js)');
    const r0=B.acharPagina(pags,{venda:'5',labelPage:0});
    if(!r0 || r0.texto!=='A') e.push('labelPage 0 deu a pagina '+(r0&&r0.texto)+' (esperado a 1 do pdf.js)');
    caso('a pagina gravada conta a partir de zero, como o upload grava', e);
  }
  {
    const e=[];
    let erro=null;
    try{ B.abrir(path.join(tmp,'nao-existe','dados.db')); }catch(x){ erro=x; }
    if(!erro) e.push('abriu (e criaria) um banco numa pasta errada');
    caso('banco que nao existe e recusado, sem criar um vazio', e);
  }
  db.close();
  try{ fs.rmSync(tmp,{recursive:true,force:true}); }catch(e){}
  console.log('');
  console.log(falhas? (falhas+' de '+casos+' FALHARAM') : ('todos os '+casos+' casos passaram'));
  process.exit(falhas?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
