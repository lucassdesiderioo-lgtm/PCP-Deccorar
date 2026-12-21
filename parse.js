const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
pdfjs.GlobalWorkerOptions.workerSrc = 'pdfjs-dist/legacy/build/pdf.worker.js';
/* A leitura crua do PDF mora toda no folha.js — inclusive "que pagina e esta" e
   "qual o numero desta nota". Aqui elas gravam; na auditoria elas conferem. */
const {tipoDaPagina,nfDaNota,itensDaFolha,irmaosDe,irmaosDoPacote,etiquetasSemItem,
       pecasDaCaixa,pecasCruas,pecasDaFolhaInteira,envioDaEtiqueta,ufDaNota,ufDaEtiqueta} = require('./folha');
/* "Estes dois nomes sao a mesma pessoa?" e do nome.js, dono unico: a conferencia
   de NF faz a MESMA pergunta, e duas reguas discordariam sobre o mesmo cliente. */
const {mesmoCliente} = require('./nome');
const CAMPOS_ETQ = require('./etiqueta_campos');

/* A DATA LIMITE DE DESPACHO, QUE A ETIQUETA SEMPRE TRAZ.
 *
 *     Despachar: qua 26/ago, antes das 15:00 h
 *
 * Nem todo volume de um lote sai no mesmo dia: no PDF de 25/08 as 14 etiquetas
 * traziam CINCO datas diferentes — 6 para o dia seguinte e 8 espalhadas por
 * duas semanas. Sem ler esta linha o sistema entra com todas como se fossem de
 * hoje, e a fila "Faltam imprimir" cobra etiqueta de venda que so vence daqui a
 * tres semanas. Fila que mostra o que nao e pra agora e fila que a equipe
 * aprende a ignorar — a mesma doenca dos volumes fantasmas, por outra porta.
 *
 * O ANO NAO VEM NA LINHA, e por isso ele e inferido — dos DOIS lados da virada,
 * que e onde isso erra:
 *   28/dez lendo "05/jan"  -> ano seguinte (a data cairia 357 dias atras)
 *   05/jan lendo "20/dez"  -> ano anterior (a data cairia 349 dias a frente)
 * A janela vai de 60 dias no passado a 180 no futuro. Assimetrica de proposito:
 * atraso de despacho e curto (dias), enquanto envio programado legitimo chega a
 * semanas — entao o limite do futuro tem que ser folgado e o do passado, nao.
 */
/* ⚠️ O MES VEM EM PORTUGUES OU EM INGLES (CONSERTO de 21/12/2026). Desde
 * 01/12/2026 a etiqueta escreve "Despachar: segunda 21/dec": so "dez" era
 * conhecido, e a data de TODA venda de dezembro entrou vazia, calada, por 20
 * dias — a coleta e a agencia continuavam certas, e nada na tela acusava. Os
 * dois idiomas valem; mes que nao existe em nenhum continua sem data. */
const MESES={jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,
             set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};
function dataDespacho(texto, hoje){
  const m=String(texto||'').match(/Despachar:[^\n]*?(\d{1,2})\s*\/\s*([a-zç]{3,})/i);
  if(!m) return null;
  const dia=+m[1], mes=MESES[m[2].slice(0,3).toLowerCase()];
  if(!mes||dia<1||dia>31) return null;
  const ref=hoje||new Date();
  const iso=a=>a+'-'+String(mes).padStart(2,'0')+'-'+String(dia).padStart(2,'0');
  let ano=ref.getFullYear();
  const hojeISO=ref.getFullYear()+'-'+String(ref.getMonth()+1).padStart(2,'0')+'-'+String(ref.getDate()).padStart(2,'0');
  const dias=(new Date(iso(ano)+'T12:00:00') - new Date(hojeISO+'T12:00:00'))/86400000;
  if(dias < -60) ano++;        // 28/dez lendo "05/jan"
  else if(dias > 180) ano--;   // 05/jan lendo "20/dez", despacho atrasado
  const d=new Date(iso(ano)+'T12:00:00');
  if(isNaN(d.getTime()) || d.getUTCDate()!==dia) return null;   // 31/fev e afins
  return iso(ano);
}
/* COLETA OU AGENCIA — a etiqueta diz, e diz por AUSENCIA.
 *
 * Desde 10/09/2026 o Mercado Livre tem duas formas de retirar o volume da
 * fabrica, e as duas saem no mesmo PDF, com a mesma etiqueta, a mesma rota
 * ("XSP1 > SMG6 > EGO18") e a mesma folha de controle. A UNICA diferenca esta
 * na caixa "Despachar":
 *
 *     agencia   Despachar: qua 9/set, antes das 15:45 h     (a gente leva)
 *     coleta    Despachar: quinta 10/set                     (o caminhao busca)
 *
 * Faz sentido: na agencia o limite e a hora de entregar la; na coleta quem
 * manda no horario e o caminhao, entao a etiqueta traz so o dia. Foi conferido
 * nos dois PDFs de 09/09/2026 — 47 etiquetas de agencia, todas com hora; 8 de
 * coleta, nenhuma — e tambem na imagem renderizada: nao ha icone nem marca
 * grafica de coleta, so essa linha.
 *
 * E uma marca FRACA — uma hora que falta — e por isso ela nao decide sozinha
 * nada que cause dano: a coleta so muda ONDE o volume aparece (lista propria
 * no carregamento, tarja na Etiqueta de Venda). Se o ML um dia tirar a hora de
 * todo mundo, o sintoma e todo volume virar "coleta" de uma vez, e isso a tela
 * do carregamento mostra no mesmo minuto.
 *
 * SO OS DOIS FORMATOS CONHECIDOS DECIDEM. Regra do dono (09/09/2026): qualquer
 * modificacao na etiqueta vai para Bloqueados, e a gestao decide. Entao a
 * linha e conferida contra os dois formatos EXATOS acima; o que nao casa com
 * nenhum vira 'desconhecida', e a etiqueta sem a linha vira null — os dois
 * retem o volume no upload (exp_route.js) ate alguem escolher agencia ou
 * coleta em Admin -> Bloqueados. Um "quase igual" que passasse como coleta
 * mandaria pro canto do caminhao uma caixa que era do carro, em silencio.
 * A hora pode ter quebrado para a linha de baixo (pdf.js faz isso): a linha
 * seguinte e emendada quando comeca com "antes das". */
const RE_AGENCIA=/^[a-zçãáéíóú.-]+\s+\d{1,2}\/[a-zç]{3,}\s*,\s*antes\s+das\s+\d{1,2}\s*[:h]\s*\d{2}\s*h?\.?$/i;
const RE_COLETA =/^[a-zçãáéíóú.-]+\s+\d{1,2}\/[a-zç]{3,}$/i;
function linhaDespacho(texto){
  const lines=String(texto||'').split('\n');
  const i=lines.findIndex(l=>/Despachar:/i.test(l));
  if(i<0) return null;
  let s=lines[i].replace(/^.*?Despachar:\s*/i,'');
  if(lines[i+1] && /^\s*antes\s+das/i.test(lines[i+1])) s+=' '+lines[i+1];
  return s.replace(/\s+/g,' ').trim();
}
/* ⚠️ A ETIQUETA "Etiqueta válida para envíos" (04/11/2026, NF 9124) NAO TRAZ
 * A LINHA "Despachar:" — nem rota, nem endereco. Decisao do dono: *"pode
 * deixar como padrao coleta, e se a coleta nao receber saberemos e vamos levar
 * ate a agencia"* (a caixa que o caminhao nao leva fica no canto, o "A coleta
 * nao passou" lhe da nome, e o carro pode leva-la — R-VIA-03).
 *
 * A marca e POSITIVA, a frase, e nao a falta da linha: a etiqueta comum que so
 * perdeu o "Despachar:" na leitura continua null e continua retida (#21). E se
 * a frase vier junto com um "Despachar:", quem decide e a linha, como sempre. */
const RE_ETIQUETA_ENVIOS=/Etiqueta\s+v[áa]lida\s+para\s+env[íi]os/i;
function modalidadeDespacho(texto){
  const s=linhaDespacho(texto);
  if(s===null) return RE_ETIQUETA_ENVIOS.test(String(texto||'')) ? 'coleta' : null;
  if(RE_AGENCIA.test(s)) return 'agencia';
  if(RE_COLETA.test(s)) return 'coleta';
  return 'desconhecida';
}
/* O NOME DE QUEM COMPROU, LIDO DA ETIQUETA.
 *
 * E o dado mais importante da etiqueta: e o unico que liga o volume ao item da
 * folha sem depender do Pack ID — justamente o numero que desalinha. Se ele vem
 * errado, a conferencia 2 para de proteger E passa a acusar inocente, que sao
 * os dois piores resultados ao mesmo tempo.
 *
 * O nome fica na linha ACIMA do "Endereço:", e vem seguido do papel do
 * comprador entre parenteses ("Dona Lizete (CONTADOR)"). O pdf.js quebra essa
 * linha em duas quando os pedacos caem em alturas diferentes, e ai o que sobra
 * na linha de cima do endereco e so o rabo do parentetico.
 *
 * Havia so UMA forma de remontar: quando o pedaco comecava com "(". O pedaco
 * que chega como "CONTADOR)" — sem o "(", que ficou na linha anterior — nao
 * era remontado, e o comprador do volume virava a palavra "CONTADOR)". Em
 * 31/08/2026 foram tres volumes da Dona Lizete: os tres acusados de "comprador
 * nao bate", os tres corretos. Uma trava que acusa o inocente ensina a equipe a
 * destravar sem olhar — e ai ela nao protege mais ninguem.
 */
function nomeDaEtiqueta(lines){
  const ei=(lines||[]).findIndex(l=>/^Endere[çc]o:/.test(l));
  if(ei<=0) return nomeDoDestinatario(lines);
  let nome=lines[ei-1]||'';
  const orfao=s=>s.indexOf(')')>=0 && s.indexOf('(')<0;   // rabo de parentetico
  if(ei>1 && (/^\(/.test(nome) || orfao(nome))) nome=(lines[ei-2]||'')+' '+nome;
  nome=nome.replace(/\s*\([^)]*\)?\s*$/,'').trim();       // "(LOJA)" e "(LOJA"
  /* Sobrou ")" sem abertura: o parentetico veio partido de um jeito que o passo
     acima nao alcanca. Corta do ")" para tras, junto com a palavra que o carrega. */
  if(orfao(nome)) nome=nome.slice(0,nome.indexOf(')')).replace(/[\s(]+\S*$/,'').trim();
  return nome;
}

/* O COMPRADOR NA ETIQUETA NOVA (04/11/2026, NF 9124): sem "Endereço:", o nome
   vem DEBAIXO de "Destinatario:" (ou na mesma linha), com o apelido entre
   parenteses: "Elaine Cristina Régis (ELAINE REGIS)". Sem isto o volume entrava
   "(sem nome)" e a conferencia do comprador (§5) parava calada. */
function nomeDoDestinatario(lines){
  const L=lines||[];
  const di=L.findIndex(l=>/^Destinat[aá]rio\s*:/i.test(String(l||'').trim()));
  if(di<0) return '';
  let nome=String(L[di]).replace(/^\s*Destinat[aá]rio\s*:\s*/i,'').trim();
  if(!nome) nome=String(L[di+1]||'').trim();
  nome=nome.replace(/\s*\([^)]*\)?\s*$/,'').trim();
  return /[:0-9]/.test(nome) ? '' : nome;
}
/* A NF DA ETIQUETA: "NF: 8809" na de sempre, "Nota fiscal #9124" na nova — e o
   pdf.js le "fiiscal" (a ligadura "fi" vira duas letras, como no
   "Identifiicação" da folha). */
function nfDaEtiqueta(texto){
  const t=String(texto||'');
  const m=t.match(/NF:\s*(\d+)/) || t.match(/Nota\s+fi+scal\s*#\s*(\d+)/i);
  return m?m[1]:null;
}
/* O numero do codigo de barras da etiqueta (`envioDaEtiqueta`) mora no
   folha.js desde 12/11/2026: a auditoria (lerFolha) tambem precisa dele, e o
   folha.js nao pode depender deste arquivo. Ele continua exportado daqui. */
function pageLines(tc){
  const items=tc.items.filter(it=>it.str&&it.str.trim()!=='');
  const rows={};
  for(const it of items){ const yb=Math.round(it.transform[5]/3)*3; (rows[yb]=rows[yb]||[]).push({x:it.transform[4],s:it.str}); }
  return Object.keys(rows).map(Number).sort((a,b)=>b-a).map(y=>rows[y].sort((a,b)=>a.x-b.x).map(o=>o.s).join(' ').replace(/\s+/g,' ').trim());
}
async function parsePdf(uint8){
  const pdf=await pdfjs.getDocument({data:uint8, isEvalSupported:false}).promise;
  const N=pdf.numPages, pages=[], controlLines=[];
  for(let p=1;p<=N;p++){
    const lines=pageLines(await (await pdf.getPage(p)).getTextContent());
    const text=lines.join('\n');
    /* A regua de "o que e esta pagina" mora no folha.js, com a leitura crua do
       PDF. Aqui ela GRAVA (e decide qual pagina de nota vai ser impressa); no
       rastrear.js e no conferir_nf.js ela CONFERE. Duas copias conferiam a
       impressao olhando um papel diferente do que a impressao usa. */
    const type=tipoDaPagina(text);
    pages[p]={type,lines,text};
    if(type==='control') controlLines.push.apply(controlLines,lines);
  }
  const controlText=controlLines.join('\n');
  /* AS DUAS LEITURAS FICAM SEPARADAS, DE PROPOSITO.
     Antes elas se misturavam num mapa so e a primeira a escrever mandava — foi
     assim que o SKU errado chegou no cliente sem ninguem perceber. Separadas,
     uma vira TESTEMUNHA da outra: quando discordam sobre o mesmo volume, o
     upload nao escolhe — bloqueia e manda alguem conferir (§6: melhor reter
     que adivinhar). O SKU de um registro nunca e sobrescrito; a cor pode ser
     completada, mas so quando o SKU e o mesmo. */
  const leitura1={pack:{},venda:{}};   // por BLOCO — a que manda
  const leitura2={pack:{},venda:{}};   // item a item (tokenizer) — a testemunha
  const guardar=(onde,rec)=>{
    const grava=(mapa,chave)=>{
      if(!chave) return;
      if(!mapa[chave]) mapa[chave]=rec;
      else if(!mapa[chave].cor && rec.cor && mapa[chave].sku===rec.sku) mapa[chave].cor=rec.cor;
    };
    grava(onde.pack,rec.packId); grava(onde.venda,rec.venda);
  };
  const put=rec=>guardar(leitura1,rec);
  const byPack=leitura1.pack, byVenda=leitura1.venda;

  /* LEITURA 1 (a que manda): UM BLOCO POR ITEM.
     A folha do Mercado Livre monta cada item em cinco linhas fixas:

        <identificacao>  Persiana ... 1,60x1,40 Blecaute Cinza
        Pack ID: 2000014610097547   SKU: BK160140CINZA
        Venda: 2000018016683414     Quantidade: 1
        Tiago Sanches               Cor: Cinza
                                    Desenho do tecido: Blackout

     Entao o item nao precisa de separador nenhum: ele E a janela de linhas em
     volta do seu proprio "SKU:". Tudo que sai dali — pack, venda, comprador,
     cor, descricao — e do MESMO item, e nao ha como herdar campo do vizinho.
     Era exatamente essa heranca que mandava a peca errada.

     De quebra, o bloco traz duas coisas que nenhuma leitura anterior via: o
     COMPRADOR (que tambem esta na etiqueta, e por isso liga uma na outra sem
     depender do Pack ID) e a DESCRICAO com a medida escrita por extenso (que
     confere o proprio SKU). Ambas viram conferencia la embaixo. */
  /* A montagem do bloco mora no folha.js — o mesmo codigo que a auditoria usa
     pra reler o PDF depois. Se fossem duas copias, a conferencia poderia
     "confirmar" um volume com uma regua diferente da que o gravou. */
  const itensFolha=itensDaFolha(controlLines);
  itensFolha.forEach(put);
  /* As cores que a propria folha usa, para a conferencia 4 la embaixo. Sai do
     documento e nao de uma lista no codigo: cor nova do catalogo entra sozinha,
     sem ninguem lembrar de vir aqui. */
  const semAcento=s=>String(s||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9]/g,'');
  const coresDaFolha=new Set(itensFolha.map(i=>semAcento(i.cor)).filter(c=>c && c.length>2));

  /* LEITURA 2 (a testemunha): o tokenizer, que percorre a folha inteira e fecha
     cada "SKU:" com o Pack ID e a Venda que vieram antes dele. Ele NAO decide
     nada — existe para discordar. Le por um caminho diferente do bloco, entao
     quando os dois chegam ao mesmo SKU para o mesmo volume, a chance de ambos
     errarem igual e pequena; quando discordam, o volume e retido. */
  /* ⚠️ A TESTEMUNHA TAMBEM LE A QUANTIDADE (27/10/2026, spec
     CONFERENCIA-DA-QUANTIDADE, leitura L2). Ate aqui ela so lia o SKU: quando a
     leitura por bloco nao casava o item com a etiqueta e a testemunha casava,
     o volume entrava com o SKU dela e a quantidade ia embora, calada. O
     `Quantidade:` vem DEPOIS do `SKU:` no layout do ML, entao ele e do ultimo
     SKU lido — e so do primeiro `Quantidade:` que aparecer. */
  { const tok=/(Pack ID:\s*([\d ]+))|(Venda:\s*([\d ]+))|(SKU:\s*(\S+))|(Cor:\s*([^\n]+))|(Quantidade:\s*(\d+))/g; let m,pk=null,vd=null,last=null;
    while((m=tok.exec(controlText))){
      if(m[2])pk=m[2].replace(/\s+/g,'');
      else if(m[4])vd=m[4].replace(/\s+/g,'');
      else if(m[6]){ last={packId:pk,venda:vd,sku:m[6].trim(),cor:null,qtd:null}; guardar(leitura2,last); pk=null;vd=null; }
      else if(m[8]&&last&&!last.cor) last.cor=m[8].trim();
      else if(m[10]&&last&&last.qtd==null) last.qtd=Math.max(1,parseInt(m[10],10)||1);
    } }
  /* A NOTA DE CADA NF, E A PRIMEIRA PAGINA DELA.
     Uma nota com muitos itens estoura para uma pagina de continuacao, e as duas
     trazem o mesmo "Numero". Enquanto este mapa era `[nf]=p` sem guarda, a
     ULTIMA vencia: o volume apontava para a continuacao, e a impressao saia com
     a folha 2 da nota — sem cabecalho, sem chave de acesso, sem canhoto. Quem
     cola a etiqueta nao tem como perceber, porque a nota certa nunca aparece
     pra comparar. A primeira pagina e a nota; as demais sao continuacao dela. */
  const danfeByNf={};
  for(let p=1;p<=N;p++){
    if(pages[p].type!=='danfe')continue;
    const nfPag=nfDaNota(pages[p].text);
    if(nfPag && danfeByNf[nfPag]==null) danfeByNf[nfPag]=p;
  }
  /* ── O PDF FECHA? A CONTA DAS ETIQUETAS CONTRA OS ITENS (§5-B) ────────────
     O item irmao do pacote se reconhece por AUSENCIA — sem pack, sem venda,
     sem comprador (folha.js -> irmaosDoPacote). Só que o pdf.js come campo: a
     armadilha #10 inteira e sobre isso, e um item LEGITIMO cujos tres
     identificadores ficaram ilegiveis tem exatamente a mesma cara do irmao.
     Tratar esse como peca a mais juntaria duas vendas separadas numa caixa
     que nao existe — o erro contrario ao que o pacote veio consertar.

     A evidencia POSITIVA que separa os dois esta na conta do documento:

       pacote de verdade   1 etiqueta, 2 itens — TODA etiqueta achou o seu item
       leitura quebrada    2 etiquetas, 2 itens — uma etiqueta ficou SEM item

     Entao o orfao so vale como irmao quando nenhuma etiqueta ficou orfa. Se
     sobrou etiqueta sem item, o PDF nao fecha, e o sistema NAO inventa um
     pacote: retem dizendo o que viu, que e a regra do dono pra documento em
     formato que ele nao conhece (§8-B, #21). */
  const etiquetasDoPdf=[];
  for(let p=1;p<=N;p++){
    if(pages[p].type!=='label')continue;
    const t=pages[p].text;
    const g=re=>{ const mm=t.match(re); return mm?mm[1].replace(/\s+/g,''):null; };
    etiquetasDoPdf.push({packId:g(/Pack ID:\s*([\d ]+)/), venda:g(/Venda:\s*([\d ]+)/),
      envio:envioDaEtiqueta(pages[p].lines)});
  }
  /* A conta sai do `folha.js` — a MESMA que o backfill_pacote.js usa. Duas
     copias significaria o backfill gravar peca que o upload teria retido. */
  const semItem = etiquetasSemItem(etiquetasDoPdf, itensFolha);
  const pdfFecha = semItem.length===0;
  /* A folha crua (L3) e a conta do PDF (L4) — spec CONFERENCIA-DA-QUANTIDADE.
     Calculadas uma vez: as duas olham a folha inteira. */
  const cruas = pecasCruas(controlLines, itensFolha);
  const pecasNaFolha = controlLines.length ? pecasDaFolhaInteira(controlLines) : null;

  /* As NFs que as etiquetas DIZEM (a linha "NF:"): a nota da pagina seguinte
     de uma etiqueta sem "NF:" nao pode ser uma delas (R-CONF-07). */
  const nfsDasEtiquetas=new Set();
  for(let p=1;p<=N;p++){ if(pages[p].type==='label'){ const x=nfDaEtiqueta(pages[p].text); if(x) nfsDasEtiquetas.add(x); } }
  const orders=[], seen=new Map(), falhasPorEtiqueta=[];
  for(let p=1;p<=N;p++){
    if(pages[p].type!=='label')continue;
    const t=pages[p].text, lines=pages[p].lines;
    const grab=re=>{ const mm=t.match(re); return mm?mm[1].replace(/\s+/g,''):null; };
    const packId=grab(/Pack ID:\s*([\d ]+)/), venda=grab(/Venda:\s*([\d ]+)/);
    const nf=nfDaEtiqueta(t);
    const envio=envioDaEtiqueta(lines);
    const despacharEm=dataDespacho(t);
    const modalidade=modalidadeDespacho(t);
    const despachoLinha=linhaDespacho(t);   // o texto cru, pro bloqueio dizer o que o ML escreveu
    const city=((t.match(/Cidade de destino\s*:\s*(.+)/)||[])[1]||'').trim();
    const buyer=nomeDaEtiqueta(lines);
    /* A etiqueta so com "Envio:" (12/11/2026) nao tem pack nem venda: a
       chave dela e o numero do envio. E ele e uma etiqueta fisica nos dois
       formatos (o do codigo de barras), entao vale para toda etiqueta — mas
       so quando o pack e a venda nao divergem (a regua do upload e do religar:
       envio igual com pack diferente e outra etiqueta, ③ REVISAO r2). */
    const donoE=envio?seen.get('e:'+envio):null;
    const envioRep=!!donoE && !(packId&&donoE.packId&&packId!==donoE.packId) && !(venda&&donoE.venda&&venda!==donoE.venda);
    if((packId&&seen.has('p:'+packId))||(venda&&seen.has('v:'+venda))||envioRep) continue;
    if(packId)seen.set('p:'+packId,true); if(venda)seen.set('v:'+venda,true);
    if(envio && !donoE) seen.set('e:'+envio,{packId:packId||null,venda:venda||null});
    const codes=new Set(); if(packId)codes.add(packId); if(venda)codes.add(venda);
    for(const ln of lines){ const c=ln.replace(/\s+/g,'');
      if(/^[0-9]{8,}$/.test(c)) codes.add(c);
      else if(/^[0-9]{8,}\$[0-9]+$/.test(c)) codes.add(c.replace(/\D/g,'')); }
    /* O VOLUME SO PASSA SE TUDO CONCORDAR. Sao tres conferencias independentes,
       e qualquer uma delas segura a peca — o preco de reter um volume e uma
       conversa; o de mandar a peca errada e a reputacao no Mercado Livre. */
    const busca=(L)=>(venda&&L.venda[venda])||(packId&&L.pack[packId])||null;
    let r1=busca(leitura1);
    const r2=busca(leitura2);
    const motivos=[];
    /* ── FORMA 6: O NUMERO DO CODIGO DE BARRAS NO MEL DA FOLHA (04/11/2026) ──
       Os itens da folha cujo MEL traz o numero desta etiqueta. So a folha da
       etiqueta nova o tem; na antiga a lista e vazia e nada muda.
       Ela faz tres coisas, e nenhuma solta caixa que outra leitura reteve:
         a. ACHA o item quando pack e venda nao acharam — mas so se o item nao
            tiver pack ou venda DIFERENTES dos da etiqueta (seria outra venda);
         b. RETEM quando pack/venda apontam um item e o numero aponta OUTRO;
         c. CONTA as pecas (leitura L5, logo abaixo). */
    const porEnvio = envio ? itensFolha.filter(i=>i.envio===envio) : [];
    const rE = porEnvio[0]||null;
    if(!r1 && !r2 && rE
       && !(rE.packId && packId && rE.packId!==packId)
       && !(rE.venda && venda && rE.venda!==venda)) r1=rE;
    if(r1 && rE && !porEnvio.includes(r1))
      motivos.push('o codigo de barras da etiqueta ('+envio+') aparece na folha no item '
        +rE.sku+(rE.comprador?' de '+rE.comprador:'')+', e o pack/venda aponta o item '+r1.sku);
    const rec=r1||r2;

    /* ESTA ETIQUETA LEVA MAIS DE UM PRODUTO? (§5-B)
       Os irmaos saem do `itensFolha` pela regua do folha.js, e o pai tem que
       ser o `r1`: a leitura 1 guarda os PROPRIOS objetos do itensFolha, entao
       e ela que sabe qual bloco e este volume. O tokenizer monta objetos novos
       e nao serve de ancora aqui.
       A LISTA COMECA PELO PAI porque ele tambem e peca da caixa: a conta de
       "quantas persianas vao aqui" e a soma dos dois lados, e uma lista que
       comecasse nos irmaos leria como "1 + 2" em vez de "3". */
    /* ⚠️ O IRMAO NAO SOME MAIS QUANDO O PDF NAO FECHA (27/10/2026, NF 8196).
       Ate aqui era `(r1 && pdfFecha) ? irmaosDe(...) : []`: bastava UMA
       etiqueta de outro cliente sem item na folha para o irmao ser descartado
       de TODAS as caixas do PDF — e a caixa que casou certinho passava com 1
       peca, sem reter e sem aviso, porque a retencao do "nao fecha" (logo
       abaixo) so pega a etiqueta que nao achou item (`!r1`). Foi assim que o
       Roberto recebeu uma de duas persianas.
       A licenca do pdfFecha continua valendo para o que ela protege — ler
       ausencia como peca a mais SEM duvida. Sem ela, o irmao entra na caixa
       como DUVIDA: a caixa e retida com as pecas escritas, e quem assina o
       pacote decide com o pedido do ML aberto. Juntar duas vendas numa caixa
       que nao existe e erro; perder a peca calado e erro maior, porque so
       aparece na casa do cliente. */
    const irmaos = r1 ? irmaosDe(itensFolha, r1) : [];
    const irmaoSemLicenca = !pdfFecha && irmaos.length>0;
    /* ⚠️ A CAIXA DE VARIAS PECAS TEM DUAS FORMAS, E A SEGUNDA E A MAIS COMUM.
       Ate 15/09/2026 so a primeira era vista:

         2 SKUs   dois itens na folha, o de baixo orfao      (caso Fabiano)
         1 SKU    UM item, com `Quantidade: 2` escrito nele  (NF 6490)

       A segunda passava limpo — imprimia uma etiqueta, baixava UMA persiana, e
       o cliente recebia uma de duas. O dado sempre esteve aqui: o `folha.js` le
       o `Quantidade:` e grava em `qtd`. O que faltava era ligar os dois.

       Nao confundir com a armadilha #8: a quantidade NAO multiplica o VOLUME
       (uma etiqueta continua sendo uma linha em `lote`, senao nascem etiquetas
       que o ML nao despachou). Ela conta a PECA, que e o grao do `lote_item` —
       e e essa separacao que esta tabela existe para carregar.

       O `pdfFecha` nao entra aqui, e de proposito: ele e a licenca para ler
       AUSENCIA como peca a mais (§5-B), e o irmao depende dele. A quantidade do
       proprio item nao e lida por ausencia — esta escrita, com todas as letras,
       no bloco daquele item. Exigir o documento fechar para acreditar num numero
       que o documento afirma seria recusar a evidencia mais forte que existe. */
    const pecasDoPai = r1 ? Math.max(1, r1.qtd||1) : 1;
    let itensDoVolume = pecasDaCaixa(r1, irmaos);
    /* ── AS LEITURAS DA QUANTIDADE SE CONFEREM (spec CONFERENCIA-DA-QUANTIDADE)
       L1 e a leitura por bloco (o `itensDoVolume` acima). L2 e a testemunha,
       L3 a folha crua. Qualquer uma dizendo MAIS do que L1 retem a caixa — o
       sistema nunca escolhe o numero menor para deixar passar — e a caixa vai
       com o MAIOR numero ja escrito, para quem assina so conferir. Leitura que
       nao conseguiu ler nao vota (armadilha #10). */
    const lido = itensDoVolume ? itensDoVolume.reduce((s,i)=>s+(i.qtd||1),0) : 1;
    const crua = r1 ? cruas.get(r1) : null;
    const l2 = (r2 && rec && r2.sku===rec.sku && r2.qtd) ? r2.qtd : null;
    const duvidas=[];
    if(irmaoSemLicenca)
      duvidas.push('o PDF nao fecha ('+semItem.length+' etiqueta(s) sem item na folha) e esta etiqueta tem '
        +irmaos.length+' peca(s) logo abaixo sem identificacao — confira se vao nesta caixa ou em outra');
    if(crua && crua.total>lido)
      duvidas.push('a folha lida por bloco diz '+lido+' peca(s) e a folha inteira diz '+crua.total);
    if(l2 && l2>pecasDoPai)
      duvidas.push('a folha lida item a item diz '+l2+' peca(s) e a leitura por bloco '
        +(r1?'diz '+pecasDoPai:'nao achou o item'));
    /* L5 — AS PECAS PELO NUMERO DO ENVIO. Todo item da folha com o MEL desta
       etiqueta viaja nesta caixa, e o irmao de cada um tambem. E a unica
       leitura que ve o pacote cujo segundo item traz venda e comprador
       proprios (e por isso nao e "irmao" pela ausencia). Dizendo MAIS, retem,
       como as outras (R-VOL-09). Sem MEL, nao vota. */
    let l5=null;
    if(r1 && porEnvio.includes(r1)){
      const grupo=[];
      porEnvio.forEach(i=>{ [i].concat(irmaosDe(itensFolha,i)).forEach(x=>{ if(!grupo.includes(x)) grupo.push(x); }); });
      l5={itens:grupo, total:grupo.reduce((s,i)=>s+Math.max(1,i.qtd||1),0)};
      if(l5.total>lido)
        duvidas.push('o codigo de barras da etiqueta ('+envio+') aparece em '+porEnvio.length
          +' item(ns) da folha, com '+l5.total+' peca(s), e a leitura por bloco diz '+lido);
    }
    const duvidaQuantidade = duvidas.length ? duvidas.join(' · ') : null;
    if(duvidaQuantidade && !irmaoSemLicenca){
      /* A caixa vai com o MAIOR numero lido ja escrito. */
      const opcoes=[];
      if(itensDoVolume) opcoes.push(itensDoVolume);
      if(crua && crua.pecas.length) opcoes.push(crua.pecas.map((p,n)=>({sku:p.sku, qtd:p.qtd,
        cor:n===0&&r1?(r1.cor||null):null, descricao:n===0&&r1?(r1.desc||null):null})));
      if(l2) opcoes.push([{sku:rec.sku, qtd:l2, cor:rec.cor||null, descricao:rec.desc||null}]);
      if(l5 && l5.total>lido) opcoes.push(l5.itens.map(b=>({sku:b.sku, qtd:Math.max(1,b.qtd||1),
        cor:b.cor||null, descricao:b.desc||null})));
      const soma=l=>l.reduce((s,i)=>s+(i.qtd||1),0);
      itensDoVolume = opcoes.sort((a,b)=>soma(b)-soma(a))[0] || itensDoVolume;
    }
    /* O PDF NAO FECHOU E AINDA HA ITEM SEM DONO: nao da pra dizer se e peca a
       mais ou item que perdeu os identificadores na leitura. As duas respostas
       levam a caixas diferentes, entao o sistema nao escolhe — retem e conta o
       que viu. E a mesma regra da modalidade desconhecida (#21).

       ⚠️ A DUVIDA E DESTE VOLUME, NAO DO PDF INTEIRO — e `!r1` e o que diz isso.
       A primeira versao (15/09/2026) olhava so `!pdfFecha`, que e uma condicao
       GLOBAL: um PDF com 28 etiquetas e 5 leituras quebradas retinha os 28.
       Vinte e tres deles tinham pack, venda e comprador lidos e nao tinham
       duvida nenhuma — retencao em massa e a armadilha #6 na escala em que ela
       mais machuca, e ainda esconderia da Etiqueta de Venda as caixas de varias
       persianas do mesmo lote, que e justamente o que a trava veio proteger.

       Quem tem duvida e a etiqueta que NAO ACHOU ITEM na folha (`!r1`): essa
       nao sabe que peca leva, e um dos orfaos provavelmente e ela. As outras
       casaram por pack ou por venda e seguem o caminho normal. */
    /* `irmaosDoPacote` devolve GRUPOS, nao itens — no PDF de 23/09 eram 3 grupos
       com 5 orfaos dentro, e escrever "3 itens" num motivo que a gestao vai ler
       ao lado de "5 etiquetas sem item" faria os dois numeros brigarem. O que
       importa para quem confere e quantos ITENS ficaram sem dono, porque e esse
       que casa (ou nao) com as etiquetas orfas. */
    const orfaosDaFolha = irmaosDoPacote(itensFolha).reduce((s,g)=>s+g.irmaos.length,0);
    const folhaNaoFecha = !pdfFecha && !r1 && orfaosDaFolha
      ? 'esta etiqueta nao achou item na folha de controle — '
        +etiquetasDoPdf.length+' etiqueta(s), '+itensFolha.length+' item(ns), '
        +semItem.length+' etiqueta(s) sem item e '+orfaosDaFolha
        +' item(ns) sem identificacao no PDF'
        /* O QUE "SEM ITEM" QUER DIZER, escrito na propria mensagem. Sem esta
           frase o numero se le como quantidade de pecas faltando — foi a
           primeira pergunta de quem viu a tarja. Nao e peca: e etiqueta cujo
           Pack ID / Venda nao aparece em item nenhum da folha, ou seja, o PDF
           traz o papel do envio e nao traz a linha que diz que peca e aquela. */
        +' (o Pack ID/Venda dessas etiquetas nao aparece em item nenhum da folha'
        +' — nao e quantidade de pecas)'
      : null;

    // 1. as duas leituras da folha discordam sobre o SKU deste volume
    if(r1&&r2&&r1.sku!==r2.sku) motivos.push('leituras divergem: '+r1.sku+' / '+r2.sku);

    /* 2. O COMPRADOR DA ETIQUETA NAO E O DO ITEM.
       A etiqueta traz o nome de quem comprou e o bloco da folha tambem. Se o
       volume foi casado com o item errado, o Pack ID pode ate coincidir, mas o
       NOME nao vai — e essa e a unica conferencia que nao depende do numero que
       justamente desalinha.
       A regra de "sao a mesma pessoa?" e do nome.js: nome abreviado e letra
       dobrada sao digitacao do proprio ML, letra TROCADA nunca. E `mesmoCliente`
       devolve NULL quando falta um dos lados — por isso a comparacao e com
       `===false`, e nao com `!`: nome que nao deu pra ler nao vira acusacao. */
    if(rec && rec.comprador && buyer && mesmoCliente(buyer,rec.comprador)===false)
      motivos.push('comprador nao bate: etiqueta "'+buyer+'" / folha "'+rec.comprador+'"');

    /* 3. A DESCRICAO DO ANUNCIO NAO BATE COM O SKU.
       A folha escreve a medida por extenso ("1,60x1,40") ao lado do SKU
       (BK160140...). Sao a mesma informacao por dois caminhos: o codigo e o
       texto do anuncio. Discordaram, alguma das duas esta trocada. Vale so
       quando o codigo carrega medida no formato antigo — SKU e etiqueta livre
       (§7), e ausencia de medida no codigo nunca vira acusacao. */
    if(rec && rec.larg && rec.alt){
      const m=String(rec.sku||'').match(/(\d{3})(\d{3})/);
      if(m && (+m[1]!==rec.larg || +m[2]!==rec.alt))
        motivos.push('descricao diz '+rec.larg+'x'+rec.alt+' e o SKU e '+rec.sku);
    }

    /* 4. A COR DO ANUNCIO NAO BATE COM A COR NO CODIGO.
       Medida sozinha nao separa duas pecas do mesmo cliente que so diferem na
       cor — e cliente com dois itens de SKUs diferentes existe (1 em 46 no PDF
       de 24/08: BK160160CINZA e BK160160BEGE, mesma medida). Sem esta, um
       vinculo trocado entre esses dois passaria por todas as outras.
       A lista de cores sai da PROPRIA folha (os campos "Cor:"), nunca de uma
       lista fixa no codigo: cor nova entra sozinha. So acusa quando da pra ler
       cor nos DOIS lados — SKU e etiqueta livre (§7), e codigo sem cor nao e
       acusacao. */
    if(rec && rec.cor && coresDaFolha.size>1){
      const cod=semAcento(rec.sku), corItem=semAcento(rec.cor);
      if(corItem && !cod.includes(corItem)){
        const outra=[...coresDaFolha].find(c=>c!==corItem && c.length>2 && cod.includes(c));
        /* A COR DO ANUNCIO PODE SER UM NOME COMERCIAL QUE CARREGA A COR BASE
           DENTRO: "Tóquio 004 - Cinza com acabamento branco" e um SKU CINZA
           dizem a MESMA coisa — o codigo so nao contem a frase inteira. Sem
           esta linha, todo produto de nome comercial era retido: em 31/08/2026
           foram 5 volumes seguidos (Tóquio 004 e Tóquio 002), todos corretos.
           Acusar so quando a cor do codigo NAO aparece no texto do anuncio
           mantem o caso real — anuncio "Bege" contra SKU CINZA continua retido. */
        if(outra && !corItem.includes(outra))
          motivos.push('anuncio diz cor '+rec.cor+' e o SKU e '+rec.sku);
      }
    }
    /* 5. A NOTA DA ETIQUETA SEM "NF:" (12/11/2026, R-CONF-07, decisao do
       dono). A etiqueta da rota JADLOG nao traz a linha "NF:", e a nota dela e
       a PAGINA SEGUINTE do PDF — uma ligacao pela ordem, que ate aqui ninguem
       conferia: se o ML mudasse a ordem, a caixa saia com a nota de outro
       cliente. Tres conferencias, e qualquer uma retem (a da primeira folha,
       logo abaixo, veio da ③ REVISAO):
         a. o numero dessa nota nao pode ser a NF que OUTRA etiqueta do PDF diz;
         b. a UF do destinatario da nota tem que bater com o estado da "Cidade
            de destino" da etiqueta (lado ilegivel nao vota, #10).
       O NOME nao confere: 27 de 85 notas reais estavam em nome de parente,
       empresa ou condominio — reter por ele seria a armadilha #6.
       Retida, a nota NAO vai junto (danfePage null): nota errada na caixa e
       pior que nota faltando, e quem confere no ML imprime a certa de la.
       Passando, o volume grava o numero da nota, que a etiqueta nao trazia. */
    let danfePage=null, nfGravada=nf, notaRecusada=false;
    if(nf&&danfeByNf[nf]) danfePage=danfeByNf[nf];
    else if(pages[p+1]&&pages[p+1].type==='danfe'){
      const nfNota=nf?null:nfDaNota(pages[p+1].text);
      const ufN=ufDaNota(pages[p+1].text), ufE=ufDaEtiqueta(lines);
      const motivoNota=[];
      if(!nf && nfNota && nfsDasEtiquetas.has(nfNota))
        motivoNota.push('a etiqueta nao traz NF, e a nota da pagina seguinte (NF '+nfNota
          +') e a de outra etiqueta deste PDF');
      /* ③ REVISAO: a pagina seguinte tem que ser a PRIMEIRA folha daquele
         numero. Se nao e, ou e a continuacao da nota de outra caixa (R-PDF-04),
         ou uma via repetida — e a via repetida pode ser a nota de OUTRO cliente
         do mesmo estado (a 3a rodada da revisao achou isso, e o nome da nota
         nao serve para separar). Na duvida, retem: nota faltando e melhor que
         nota de outro cliente. O pedido de varias caixas com a via repetida
         (R-PDF-05) ficaria retido — nunca aconteceu em 120+ notas reais. */
      else if(!nf && nfNota && danfeByNf[nfNota]!==p+1)
        motivoNota.push('a etiqueta nao traz NF, e a pagina seguinte e outra folha ou outra via da nota '+nfNota
          +', que ja aparece antes, junto de outra caixa')
      if(!nf && ufN && ufE && ufN!==ufE)
        motivoNota.push('a etiqueta nao traz NF, e a nota da pagina seguinte'+(nfNota?' (NF '+nfNota+')':'')
          +' e de um destinatario de '+ufN+', mas a etiqueta vai para '+ufE);
      if(motivoNota.length){
        notaRecusada=true;   /* a nota esta la: o aviso de etiqueta nao acusa NF (a caixa ja fica retida) */
        motivos.push(motivoNota.join(' · ')+' — confira a nota no Mercado Livre: ela nao sai junto na impressao');
      } else {
        danfePage=p+1;
        if(!nf && nfNota) nfGravada=nfNota;
      }
    }
    const conflito=motivos.length?motivos.join(' · '):null;
    orders.push({sku:rec?rec.sku:null,cor:(rec&&rec.cor)||'',conflito,
      /* A descricao do anuncio vai junto: e ela que diz a LINHA do produto
         ("Cortina Rolo Blackout" x "Toucher Rolo Evolux"), a unica dimensao que
         medida e cor nao separam. O upload guarda e aprende com ela. */
      descricao:(rec&&rec.desc)||null, despacharEm, modalidade, despachoLinha,
      /* `itens` so vem preenchido quando a etiqueta leva MAIS DE UM produto —
         null e o caso normal, uma etiqueta uma persiana. Ele NAO entra no
         `conflito`: a duvida ali e sobre QUAL peca o cliente comprou, e o
         pacote nao tem duvida nenhuma, tem peca a mais. Sao dois motivos de
         retencao diferentes, com telas e resolvedores diferentes. */
      itens: itensDoVolume,
      /* Preenchido só quando a folha traz item sem dono E o PDF não fecha — o
         upload retém por ele, e a mensagem diz a conta que não bateu. */
      folhaNaoFecha,
      /* A quantidade em duvida: as leituras discordam (ou o irmao entrou sem a
         licenca do pdfFecha). O upload retem a caixa no card do pacote. */
      duvidaQuantidade,
      /* O que cada leitura achou (null = nao conseguiu ler). A auditoria usa
         a MESMA conta para medir a cobertura de cada uma e para achar caixa ja
         gravada com menos pecas do que a folha diz (rastrear.js --auditar). */
      leituras:{ bloco: r1?lido:null, item: (r2&&r2.qtd)?r2.qtd:null, crua: crua?crua.total:null },
      buyer:buyer||'(sem nome)',city,nf:nfGravada,packId,venda,envio,codes:[...codes],labelPage:p-1,danfePage:danfePage!=null?danfePage-1:null});
    /* O QUE ESTA ETIQUETA TRAZ E NAO SE LEU (spec AVISO-ETIQUETA-DIFERENTE,
       21/12/2026): so conta, nao muda nada do que foi lido acima. Quem decide
       o que e falha e o etiqueta_campos.js. */
    falhasPorEtiqueta.push(CAMPOS_ETQ.falhasDaEtiqueta({texto:t, despachoLinha, despacharEm, modalidade,
      nf:nfGravada, notaRecusada, buyer, city, packId, venda, envio}));
  }
  orders.falhas=CAMPOS_ETQ.resumir(falhasPorEtiqueta, falhasPorEtiqueta.length);
  /* A CONTA DO PDF (leitura L4): quantas persianas a folha declara contra
     quantas o sistema decidiu gravar. Etiqueta sem item conta 1 — e o que ela
     vira. Vai pendurada no array para o upload mostrar; nao retem ninguem,
     porque quando ela nao fecha nao da para dizer QUAL caixa ficou com menos. */
  if(pecasNaFolha!=null){
    const sistema=orders.reduce((s,o)=>s+(o.itens?o.itens.reduce((a,i)=>a+(i.qtd||1),0):1),0);
    /* ⚠️ A CONTA DIZ QUAL VENDA SOBROU (27/10/2026). O primeiro PDF real que
       nao fechou (1792590414811: 50 na folha, 49 gravadas) era uma venda da
       folha cuja etiqueta nao veio no PDF e nunca entrou no sistema — e a
       venda NAO estava cancelada. O aviso generico mandava procurar uma caixa
       com peca a menos, que nao existia. Agora a venda com pack ou venda na
       folha e SEM etiqueta neste PDF sai pelo numero; `resto` e so o que
       nenhuma explicacao cobre, e so ele fica no aviso generico. */
    const temEtiqueta=i=>etiquetasDoPdf.some(e=>(i.packId&&e.packId===i.packId)||(i.venda&&e.venda===i.venda)
      ||(i.envio&&e.envio===i.envio));
    const semEtiqueta=itensFolha.filter(i=>(i.packId||i.venda) && !temEtiqueta(i))
      .map(i=>({venda:i.venda||null, packId:i.packId||null, sku:i.sku, qtd:Math.max(1,i.qtd||1)}));
    const explicadas=semEtiqueta.reduce((a,i)=>a+i.qtd,0);
    orders.conta={folha:pecasNaFolha, sistema, fecha:pecasNaFolha===sistema,
      semEtiqueta, resto:pecasNaFolha-sistema-explicadas};
  }
  return orders;
}
/* A comparacao de nomes NAO sai por aqui: ela e do nome.js, e reexportar criaria
   uma segunda porta pra mesma regua — quem importasse pelo parse carregaria o
   pdf.js inteiro atras de uma comparacao de string. */
module.exports={parsePdf,dataDespacho,modalidadeDespacho,linhaDespacho,nomeDaEtiqueta,
  nfDaEtiqueta,envioDaEtiqueta};
