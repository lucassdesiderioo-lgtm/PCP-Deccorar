/* teste_aviso_etiqueta.js — spec AVISO-ETIQUETA-DIFERENTE, fase 1 (21/12/2026).
 *
 * O sistema avisa quando a etiqueta do ML traz um campo que ele nao consegue
 * ler: aviso na resposta do upload (a 103) e pendencia gravada (a 204), uma
 * por campo, ate alguem resolver com motivo. Nada trava (D6).
 *
 * Os PDFs sao os do caderno de casos reais (casos/), montados como o
 * teste_casos_reais.js monta. Nenhum deles pode dar alarme falso.
 *
 *   node teste_aviso_etiqueta.js
 */
const {PDFDocument,StandardFonts}=require('pdf-lib');
const Database=require('better-sqlite3');
const express=require('express');
const fs=require('fs'), os=require('os'), path=require('path');

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pcp-aviso-etq-'));
process.env.PCP_DIR=tmp;

const CAMPOS=require('./etiqueta_campos');
const FALHA=require('./etiqueta_falha_dominio');
const {parsePdf}=require('./parse');

let casos=0, falhas=0;
function ok(desc, cond, detalhe){
  casos++;
  if(cond) console.log('  ok  '+casos+' — '+desc);
  else { falhas++; console.log('  FALHOU '+casos+' — '+desc+(detalhe?'\n         '+detalhe:'')); }
}
const latino=s=>String(s).replace(/[^\x20-\x7e\u00a0-\u00ff]/g,'?');
async function montarPdf(paginas){
  const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
  for(const linhas of paginas){
    const p=d.addPage([595,Math.max(842,40+linhas.length*14)]); let y=p.getHeight()-40;
    for(const l of linhas){ p.drawText(latino(l),{x:30,y,size:9,font:f}); y-=14; }
  }
  return Buffer.from(await d.save());
}
const DIR=path.join(__dirname,'casos');
const caso=f=>JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'));
/* troca o mes do "Despachar:" por um mes que nao existe: e a etiqueta que mudou */
const mesInventado=(c,de,para)=>c.paginas.map(p=>p.map(l=>/Despachar:/.test(l)?l.replace(de,para):l));

(async()=>{
  console.log('\n1. Cada campo que nao se le vira uma falha (etiqueta_campos.js)');
  const boa={texto:'Despachar: quinta 12/nov', despachoLinha:'quinta 12/nov', despacharEm:'2026-11-12',
    modalidade:'coleta', nf:'9738', buyer:'Cliente A', city:'Barueri', packId:'1', venda:null, envio:null};
  ok('etiqueta lida inteira: nenhuma falha', CAMPOS.falhasDaEtiqueta(boa).length===0);
  const so=(m)=>CAMPOS.falhasDaEtiqueta(Object.assign({},boa,m)).map(x=>x.campo).join(',');
  ok('data que nao se le', so({despacharEm:null,despachoLinha:'segunda 21/xyz'})==='despacho');
  ok('modalidade desconhecida', so({modalidade:'desconhecida'})==='modalidade');
  ok('sem a linha Despachar e fora do formato envios', so({modalidade:null,despachoLinha:null,despacharEm:null})==='modalidade');
  ok('sem NF', so({nf:null})==='nf');
  ok('sem comprador', so({buyer:''})==='comprador');
  ok('sem cidade', so({city:''})==='cidade');
  ok('sem Pack ID, Venda e Envio', so({packId:null})==='chave');
  ok('a etiqueta "Etiqueta válida para envíos" sem cidade NAO e falha (nao tem endereco por formato)',
    so({city:'', texto:'Etiqueta válida para envíos'})==='');
  const ex=CAMPOS.falhasDaEtiqueta(Object.assign({},boa,{despacharEm:null,despachoLinha:'segunda 21/xyz',buyer:'',city:''}));
  ok('o exemplo guardado nunca e nome nem cidade de cliente',
    ex.every(x=>!/Cliente|Barueri/.test(x.texto)), JSON.stringify(ex));
  const r=CAMPOS.resumir([ex,ex,[]],3);
  ok('o resumo junta por campo e conta etiquetas', r.length===3 && r[0].campo==='despacho' && r[0].n===2 && r[0].total===3
    && r[0].exemplos.length===1, JSON.stringify(r));
  ok('a frase diz quantas, qual campo e o texto do ML',
    /Em 2 de 3 etiquetas não consegui ler: data de despacho\. O que está escrito: "segunda 21\/xyz"/.test(CAMPOS.frase(r[0])), CAMPOS.frase(r[0]));

  console.log('\n2. Os PDFs reais do caderno nao dao alarme falso');
  for(const f of fs.readdirSync(DIR).filter(f=>/\.json$/.test(f)).sort()){
    const o=await parsePdf(new Uint8Array(await montarPdf(caso(f).paginas)));
    ok(f+': nenhuma falha ('+o.length+' etiquetas)', Array.isArray(o.falhas) && o.falhas.length===0, JSON.stringify(o.falhas));
  }

  console.log('\n3. O upload avisa e grava a pendencia');
  const db=new Database(':memory:');
  db.exec(`CREATE TABLE skus (codigo TEXT PRIMARY KEY, largura_cm INT, altura_cm INT,
      cor_codigo TEXT, cor TEXT, tecido_codigo TEXT, modelo_id INT, estoque INT DEFAULT 0);
    CREATE TABLE cor (codigo TEXT PRIMARY KEY, nome TEXT);
    CREATE TABLE tecido (codigo TEXT PRIMARY KEY, nome TEXT);
    CREATE TABLE modelo (id INTEGER PRIMARY KEY, codigo TEXT, nome TEXT, exige_medida INT DEFAULT 1, sob_medida INT DEFAULT 0);`);
  const ins=db.prepare('INSERT OR IGNORE INTO skus (codigo) VALUES (?)');
  const c1=caso('2026-11-12-nf-9738.json'), c2=caso('2026-10-29-nf-8828.json');
  [c1,c2].forEach(c=>c.paginas.forEach(p=>p.forEach(l=>{ const m=String(l).match(/SKU:\s*(\S+)/); if(m) ins.run(m[1].toUpperCase()); })));
  const app=express(); app.use(express.json({limit:'25mb'}));
  const auditado=[];
  app.locals.acesso={auditar:(req,a,b,id,txt)=>auditado.push(txt)};
  app.use((req,res,next)=>{ req.usuario={id:7,nome:'Quem Resolve'}; next(); });
  require('./exp_route')(app, db);
  const srv=app.listen(0); await new Promise(r=>srv.once('listening',r));
  const base='http://127.0.0.1:'+srv.address().port;
  const post=async(u,b)=>{ const r=await fetch(base+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}); return {st:r.status, j:await r.json()}; };
  const subir=async paginas=>post('/api/lote/upload',{pdf:'data:application/pdf;base64,'+(await montarPdf(paginas)).toString('base64'), dia_seguinte:true});
  try{
    const pdfA=mesInventado(c1,/\/nov/,'/xyz');
    const etqA=c1.paginas.filter(p=>p.some(l=>/Despachar:/.test(l))).length;
    let u=await subir(pdfA);
    const fA=(u.j.etiqueta_falhas||[]).find(f=>f.campo==='despacho');
    ok('a resposta do upload traz a falha da data, com a frase', u.st===200 && fA && fA.n===etqA && /12\/xyz/.test(fA.frase),
      JSON.stringify(u.j.etiqueta_falhas));
    ok('o upload nao travou nada: as vendas entraram', u.j.novos===etqA, 'novos '+u.j.novos);
    ok('uma pendencia nova abriu', u.j.etiqueta_falha_nova===1);
    let ab=(await (await fetch(base+'/api/etiquetafalha')).json());
    ok('a pendencia e UMA, do campo da data, com o texto do ML', ab.length===1 && ab[0].campo==='despacho' && ab[0].etiquetas===etqA
      && ab[0].exemplos.some(t=>/12\/xyz/.test(t)) && ab[0].nome==='data de despacho', JSON.stringify(ab));
    ok('a central conta a pendencia', FALHA.contar(db).n===1);
    ok('a linha da central existe e mora na 204',
      fs.readFileSync(path.join(__dirname,'pendencias_dominio.js'),'utf8').includes("chave:'etiqueta_falha', tela:204"));

    u=await subir(pdfA);
    ab=(await (await fetch(base+'/api/etiquetafalha')).json());
    ok('o MESMO PDF subido de novo nao abre outra nem soma', u.j.etiqueta_falha_nova===0 && ab.length===1 && ab[0].etiquetas===etqA && ab[0].pdfs===1,
      JSON.stringify(ab));

    const pdfB=mesInventado(c2,/\/[a-z]{3}\b/,'/xyz');
    const etqB=c2.paginas.filter(p=>p.some(l=>/Despachar:/.test(l))).length;
    u=await subir(pdfB);
    ab=(await (await fetch(base+'/api/etiquetafalha')).json());
    ok('outro PDF com a mesma falha soma na pendencia aberta', u.j.etiqueta_falha_nova===0 && ab.length===1 && ab[0].pdfs===2
      && ab[0].etiquetas===etqA+etqB, JSON.stringify(ab));

    const id=ab[0].id;
    let r=await post('/api/etiquetafalha/resolver',{id, resolucao:'suporte', motivo:''});
    ok('resolver sem motivo e recusado (400)', r.st===400);
    r=await post('/api/etiquetafalha/resolver',{id, resolucao:'qualquer', motivo:'x'});
    ok('resolucao fora da lista e recusada (400)', r.st===400);
    r=await post('/api/etiquetafalha/resolver',{id:999, resolucao:'suporte', motivo:'x'});
    ok('pendencia que nao existe e 404', r.st===404);
    r=await post('/api/etiquetafalha/resolver',{id, resolucao:'suporte', motivo:'mandei o PDF ao suporte'});
    const lin=db.prepare('SELECT * FROM etiqueta_falha WHERE id=?').get(id);
    ok('resolver grava quem, pelo id, e o motivo', r.st===200 && lin.resolvida_por_id===7 && lin.resolvida_por==='Quem Resolve'
      && lin.resolucao==='suporte' && lin.motivo==='mandei o PDF ao suporte');
    ok('a resolucao vai para a auditoria', auditado.some(t=>/data de despacho/.test(t) && /suporte/.test(t)));
    r=await post('/api/etiquetafalha/resolver',{id, resolucao:'suporte', motivo:'de novo'});
    ok('resolver de novo e 409', r.st===409);
    ab=(await (await fetch(base+'/api/etiquetafalha')).json());
    ok('resolvida, sai da lista e da central', ab.length===0 && FALHA.contar(db).n===0);

    u=await subir(pdfB);
    ok('o mesmo PDF de antes, subido depois de resolver, NAO reabre', u.j.etiqueta_falha_nova===0 && FALHA.contar(db).n===0);

    const pdfC=mesInventado(c1,/\/nov/,'/abc');
    /* outro PDF: as mesmas vendas dariam o mesmo hash; troca as vendas */
    const pdfC2=pdfC.map(p=>p.map(l=>l.replace(/(Envio:\s*)485/,'$1999').replace(/^485/,'999')));
    u=await subir(pdfC2);
    ok('depois de "avisei o suporte", a falha num PDF novo NAO reabre: soma na linha resolvida (spec §2 item 2)',
      u.j.etiqueta_falha_nova===0 && FALHA.contar(db).n===0
      && db.prepare('SELECT pdfs FROM etiqueta_falha WHERE id=?').get(id).pdfs===3, JSON.stringify(u.j.etiqueta_falhas));
    ok('e a 103 nao diz que ficou pendencia aberta', u.j.etiqueta_falha_aberta===0);

    const n0=db.prepare('SELECT COUNT(*) n FROM etiqueta_falha').get().n;
    u=await subir(c2.paginas);
    ok('um PDF normal nao abre nada', (u.j.etiqueta_falhas||[]).length===0 && u.j.etiqueta_falha_nova===0
      && db.prepare('SELECT COUNT(*) n FROM etiqueta_falha').get().n===n0);
  } finally { srv.close(); }

  console.log('\n5. As regras da linha (③ REVISAO)');
  {
    const db2=new Database(':memory:'); FALHA.criar(db2);
    const f=[{campo:'despacho',n:40,exemplos:['segunda 21/xyz'],total:40}];
    const A=[{packId:'1'}], B=[{packId:'2'}], C=[{packId:'3'}], D=[{packId:'4'}];
    FALHA.gravar(db2,f,'a.pdf',A); FALHA.gravar(db2,f,'b.pdf',B); FALHA.gravar(db2,f,'a.pdf',A);
    let l=db2.prepare('SELECT * FROM etiqueta_falha').all();
    ok('A, B e A de novo: o A nao conta duas vezes', l.length===1 && l[0].pdfs===2 && l[0].etiquetas===80, JSON.stringify(l));
    FALHA.resolver(db2,l[0].id,'corrigido','deploy',{id:1,nome:'X'});
    ok('o PDF A subido de novo depois de "corrigido" NAO reabre', FALHA.gravar(db2,f,'a.pdf',A)===0 && FALHA.contar(db2).n===0);
    ok('a falha num PDF novo depois de "corrigido" REABRE', FALHA.gravar(db2,f,'c.pdf',C)===1 && FALHA.contar(db2).n===1);
    ok('a 103 sabe que ha pendencia aberta do campo', FALHA.abertasDosCampos(db2,['despacho'])===1 && FALHA.abertasDosCampos(db2,['nf'])===0);
    /* ③ REVISAO rodada 2: etiquetas sem nenhuma chave lida (a falha que o campo
       "chave" existe para pegar) nao podem dar o mesmo hash em PDFs diferentes. */
    const fc=[{campo:'chave',n:1,exemplos:['(sem Pack ID, Venda e Envio)'],total:1}];
    FALHA.gravar(db2,fc,'x1.pdf',[{sku:'A',codes:['111']}]);
    FALHA.resolver(db2,FALHA.abertas(db2).find(x=>x.campo==='chave').id,'corrigido','deploy',{id:1,nome:'X'});
    ok('PDF novo sem chave lida, pelo codigo de barras: REABRE', FALHA.gravar(db2,fc,'x2.pdf',[{sku:'B',codes:['222']}])===1);
    FALHA.resolver(db2,FALHA.abertas(db2).find(x=>x.campo==='chave').id,'corrigido','deploy',{id:1,nome:'X'});
    ok('PDF novo sem chave nem codigo: o arquivo distingue, REABRE', FALHA.gravar(db2,fc,'x3.pdf',[{sku:'C'}])===1);
    const ab=FALHA.abertas(db2).find(x=>x.campo==='despacho'); FALHA.resolver(db2,ab.id,'suporte','avisei',{id:1,nome:'X'});
    ok('depois de "avisei o suporte", PDF novo nao reabre', FALHA.gravar(db2,f,'d.pdf',D)===0 && FALHA.abertasDosCampos(db2,['despacho'])===0
      && db2.prepare('SELECT pdfs FROM etiqueta_falha WHERE id=?').get(ab.id).pdfs===2);

    /* A nota existe, mas a R-CONF-07 a recusou (UF diferente): a caixa ja esta retida
       em Bloqueados, e o aviso "sem a nota" seria falso. */
    const pg=caso('2026-11-12-nf-9738.json').paginas.map(p=>p.slice());
    let iE=-1;
    for(let i=0;i+1<pg.length;i++){
      const t=pg[i].join('\n'), prox=pg[i+1].join('\n');
      if(/Cidade de destino/i.test(t) && !/NF:/i.test(t) && /DANFE|DESTINAT/i.test(prox)){ iE=i; break; }
    }
    ok('o caso tem etiqueta sem "NF:" com a nota na pagina seguinte', iE>=0);
    if(iE>=0){
      pg[iE]=pg[iE].map(l=>/Cidade de destino/i.test(l)?'Cidade de destino : Aparecida de Goiania, Goias':l);
      const k=pg[iE+1].findIndex(l=>/DESTINAT/i.test(l));
      pg[iE+1].splice(k+1,0,'UF: SP');
      const o=await parsePdf(new Uint8Array(await montarPdf(pg)));
      const retida=o.some(x=>/destinatario de SP/.test(x.conflito||''));
      ok('a nota de outra UF fica retida (R-CONF-07)', retida);
      ok('e NAO vira falha de NF: a nota estava la', !(o.falhas||[]).some(x=>x.campo==='nf'), JSON.stringify(o.falhas));
    }
  }

  console.log('\n4. A permissao das rotas');
  const ac=fs.readFileSync(path.join(__dirname,'acesso.js'),'utf8');
  const VIG=require('./pendencias_vigia');
  ok('o upload vigia a linha nova: a caixinha "Abrir em Pendencias" aparece quando ela abre',
    (VIG.vigiaDe('/api/lote/upload')||[]).indexOf('etiqueta_falha')>=0);
  ok('as rotas da pendencia sao de nivel Admin (D3)', /pre\('\/api\/etiquetafalha'\)\) return '@admin'/.test(ac));

  fs.rmSync(tmp,{recursive:true,force:true});
  console.log('\n'+casos+' ok/total, '+falhas+' falha(s)');
  if(falhas){ console.log('FALHOU'); process.exit(1); }
  console.log('tudo certo: '+casos+' casos');
})().catch(e=>{ console.error(e); process.exit(1); });
