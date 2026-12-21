#!/usr/bin/env node
/* Testes do parse.js — o ponto onde um erro vira peca errada na casa do cliente.
 *
 *   node teste_parse.js
 *
 * A folha de controle e montada AQUI COMO ELA E DE VERDADE: duas colunas, cinco
 * linhas por item, como sai do Mercado Livre.
 *
 *     4BVE2EWNHBN7FGCRMBQPADFXJA Persiana ... 1,60x1,40 Blecaute Cinza
 *     Pack ID: 2000014610097547 SKU: BK160140CINZA
 *     Venda: 2000018016683414 Quantidade: 1
 *     Tiago Sanches Cor: Cinza
 *     Desenho do tecido: Blackout
 *
 * A primeira versao destes testes inventava um layout de um campo por linha —
 * e por isso passava sem provar nada sobre o documento real. Se o Mercado Livre
 * mudar o formato, e aqui que a mudanca tem que ser copiada, do PDF verdadeiro.
 *
 * O caso 2 e o do Abraao Amorim (20/08/2026): ele comprou 3 x BK140140BEGE e
 * recebeu uma BK160140BEGE, porque o item de cima — sem Pack ID — emprestou o
 * SKU dele pro pack do de baixo.
 *
 * Nao toca no banco nem na rede.
 */
const {PDFDocument,StandardFonts}=require('pdf-lib');
const fs=require('fs'), os=require('os'), path=require('path');
const {parsePdf}=require('./parse');

let falhas=0, casos=0, ULTIMO_PDF=null;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pcp-parse-'));

/* Um item da folha, do jeito do ML. `pack` e `venda` sao opcionais: item sem
   Pack ID existe e foi exatamente o que quebrou tudo. */
function item(o){
  const l1=(o.id||'IDENT'+Math.abs(o.sku.length*7))+' Persiana Cortina Rolo Blackout '+o.medida+' Blecaute '+o.cor;
  const l2=(o.pack?('Pack ID: '+o.pack+' '):'')+(!o.pack&&o.venda?('Venda: '+o.venda+' '):'')+'SKU: '+o.sku;
  const q=o.qtd||1;
  const l3=(o.pack&&o.venda)?('Venda: '+o.venda+' Quantidade: '+q):(o.comprador+' Quantidade: '+q);
  const l4=(o.pack&&o.venda)?(o.comprador+' Cor: '+o.cor):('Cor: '+o.cor);
  return [l1,l2,l3,l4,'Desenho do tecido: '+(o.tecido||'Liso')];
}
function etiqueta(o){
  return ['lucas desiderio lucas des #136721278','Rua Jussara 1250 Tamboré',
    (o.pack?('Pack ID: '+o.pack):('Venda: '+o.venda)),(o.despachar||'Despachar: seg 24/ago, antes das 15:00 h'),
    'QUA 26/08/2026 NF: '+o.nf, o.comprador+' (LOJA)',
    'Endereço: Rua Manoel Carvalho 75','Cidade de destino : Campinas, São Paulo'];
}
/* Uma pagina de DANFE. `folha` existe porque nota com muitos itens estoura para
   uma pagina de continuacao, e as duas trazem o MESMO "Numero" — e desse par que
   sai a pagina que vai ser impressa junto com a etiqueta. */
function nota(o){
  return ['DANFE Documento Auxiliar da Nota Fiscal Eletrônica',
    'Série 1 Número '+o.nf+' Folha '+(o.folha||1),
    'Chave de acesso 3526 0812 3456 7890 0001 5500 1000 0'+o.nf+' 1234 5678',
    'DESTINATÁRIO '+(o.comprador||'Cliente')];
}
async function montar(itens, etiquetas, notas){
  const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
  const pag=ls=>{ const p=d.addPage([595,842]); let y=800;
    for(const l of ls){ p.drawText(l,{x:30,y,size:9,font:f}); y-=14; } };
  etiquetas.forEach(e=>pag(etiqueta(e)));            // etiquetas primeiro, como no PDF real
  pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos']
      .concat(itens.map(item).reduce((a,b)=>a.concat(b),[])));
  (notas||[]).forEach(n=>pag(nota(n)));
  const arq=path.join(tmp,'t'+casos+'.pdf');
  fs.writeFileSync(arq, await d.save());
  ULTIMO_PDF=arq;                                    // pro caso 9, que rele a folha
  return parsePdf(new Uint8Array(fs.readFileSync(arq)));
}
function conferir(nome, orders, esperado){
  casos++;
  const erros=[];
  if(orders.length!==Object.keys(esperado).length)
    erros.push('volumes: esperava '+Object.keys(esperado).length+', veio '+orders.length);
  for(const o of orders){
    const chave=o.packId||o.venda;
    if(!(chave in esperado)){ erros.push('volume inesperado: '+chave); continue; }
    if(o.sku!==esperado[chave]) erros.push(chave+': esperava '+esperado[chave]+', veio '+o.sku);
    if(o.conflito) erros.push(chave+': marcou conflito a toa — '+o.conflito);
  }
  if(erros.length){ falhas++; console.log('FALHOU  '+nome); erros.forEach(e=>console.log('        '+e)); }
  else console.log('ok      '+nome);
}

(async()=>{
  // ── 1. o caso comum ────────────────────────────────────────────────────────
  conferir('folha normal — cada item com seu pack',
    await montar([
      {pack:'111',venda:'901',sku:'BK160160BRANCO',medida:'1,60x1,60',cor:'Branco',comprador:'Joao Silva'},
      {pack:'222',venda:'902',sku:'BK140140BEGE',  medida:'1,40x1,40',cor:'Bege',  comprador:'Maria Souza'},
    ],[
      {pack:'111',nf:'1',comprador:'Joao Silva'},
      {pack:'222',nf:'2',comprador:'Maria Souza'},
    ]),
    {'111':'BK160160BRANCO','222':'BK140140BEGE'});

  // ── 2. Abraao Amorim: item SEM Pack ID em cima do item dele ───────────────
  conferir('item sem Pack ID nao empresta o SKU pro vizinho (caso Abraao)',
    await montar([
      {venda:'2000018008570820',sku:'BK160140BEGE',medida:'1,60x1,40',cor:'Bege',comprador:'Vizinho De Cima'},
      {pack:'2000014596231011',venda:'2000018002409801',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Abraao Amorim'},
      {pack:'2000014596273015',venda:'2000018002409854',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Abraao Amorim'},
      {pack:'2000014596231013',venda:'2000018002409874',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Abraao Amorim'},
    ],[
      {venda:'2000018008570820',nf:'5400',comprador:'Vizinho De Cima'},
      {pack:'2000014596231011',nf:'5416',comprador:'Abraao Amorim'},
      {pack:'2000014596273015',nf:'5397',comprador:'Abraao Amorim'},
      {pack:'2000014596231013',nf:'5407',comprador:'Abraao Amorim'},
    ]),
    {'2000018008570820':'BK160140BEGE','2000014596231011':'BK140140BEGE',
     '2000014596273015':'BK140140BEGE','2000014596231013':'BK140140BEGE'});

  // ── 3. acessorio (sem medida na descricao) no meio da folha ───────────────
  conferir('acessorio no meio nao desloca os itens seguintes',
    await montar([
      {pack:'111',venda:'901',sku:'BK160160BRANCO',medida:'1,60x1,60',cor:'Branco',comprador:'Joao Silva'},
      {pack:'222',venda:'902',sku:'ACESSORIOSPERSIANAS',medida:'',cor:'Branco',comprador:'Maria Souza',tecido:'—'},
      {pack:'333',venda:'903',sku:'BK150150CINZA',medida:'1,50x1,50',cor:'Cinza',comprador:'Ana Costa'},
    ],[
      {pack:'111',nf:'1',comprador:'Joao Silva'},
      {pack:'222',nf:'2',comprador:'Maria Souza'},
      {pack:'333',nf:'3',comprador:'Ana Costa'},
    ]),
    {'111':'BK160160BRANCO','222':'ACESSORIOSPERSIANAS','333':'BK150150CINZA'});

  // ── 4. etiqueta que traz Venda em vez de Pack ID ──────────────────────────
  conferir('volume casado pela Venda quando a etiqueta nao traz Pack ID',
    await montar([
      {venda:'901',sku:'BK160140BRANCO',medida:'1,60x1,40',cor:'Branco',comprador:'Joao Silva'},
      {pack:'222',venda:'902',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Maria Souza'},
    ],[
      {venda:'901',nf:'1',comprador:'Joao Silva'},
      {pack:'222',nf:'2',comprador:'Maria Souza'},
    ]),
    {'901':'BK160140BRANCO','222':'BK140140BEGE'});

  /* ── 5. A DESCRICAO acusa o SKU trocado ────────────────────────────────────
        A folha escreve a medida por extenso ao lado do codigo. Se as duas
        discordarem, o item esta corrompido e o volume tem que ficar retido —
        nao adianta as leituras concordarem sobre um SKU que o proprio anuncio
        desmente. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK160140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Joao Silva'},
    ],[{pack:'111',nf:'1',comprador:'Joao Silva'}]);
    const v=os_[0]||{};
    if(v.conflito && /140x140/.test(v.conflito)) console.log('ok      a descricao do anuncio acusa o SKU trocado');
    else { falhas++; console.log('FALHOU  a descricao do anuncio acusa o SKU trocado');
      console.log('        conflito veio: '+JSON.stringify(v.conflito)); }
  }

  /* ── 6. O COMPRADOR acusa a etiqueta casada com o item errado ──────────────
        A conferencia que nao depende do Pack ID: se o volume foi parar no item
        de outra pessoa, o nome da etiqueta nao bate com o da folha. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK160160BRANCO',medida:'1,60x1,60',cor:'Branco',comprador:'Joao Silva'},
    ],[{pack:'111',nf:'1',comprador:'Outra Pessoa Completamente'}]);
    const v=os_[0]||{};
    if(v.conflito && /comprador/.test(v.conflito)) console.log('ok      o comprador acusa o volume casado com outro item');
    else { falhas++; console.log('FALHOU  o comprador acusa o volume casado com outro item');
      console.log('        conflito veio: '+JSON.stringify(v.conflito)); }
  }

  /* ── 7. A COR acusa quando a medida nao separa ─────────────────────────────
        Dois itens do MESMO cliente, mesma medida, cores diferentes (o caso
        Carlos Henrique no PDF de 24/08). Aqui o nome nao desempata e a medida
        tambem nao — so a cor do anuncio contra a cor do codigo. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK160160CINZA',medida:'1,60x1,60',cor:'Cinza',comprador:'Carlos Henrique'},
      {pack:'222',venda:'902',sku:'BK160160BEGE', medida:'1,60x1,60',cor:'Bege', comprador:'Carlos Henrique'},
      // o terceiro tem a cor do anuncio brigando com a cor do codigo
      {pack:'333',venda:'903',sku:'BK160160BEGE', medida:'1,60x1,60',cor:'Cinza',comprador:'Outro Cliente'},
    ],[
      {pack:'111',nf:'1',comprador:'Carlos Henrique'},
      {pack:'222',nf:'2',comprador:'Carlos Henrique'},
      {pack:'333',nf:'3',comprador:'Outro Cliente'},
    ]);
    const bons=os_.filter(o=>['111','222'].includes(o.packId));
    const ruim=os_.find(o=>o.packId==='333')||{};
    const erros=[];
    bons.forEach(o=>{ if(o.conflito) erros.push('acusou a toa em '+o.packId+': '+o.conflito); });
    if(!ruim.conflito || !/cor/.test(ruim.conflito)) erros.push('nao acusou a cor trocada: '+JSON.stringify(ruim.conflito));
    if(erros.length){ falhas++; console.log('FALHOU  a cor do anuncio acusa quando a medida nao separa');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      a cor do anuncio acusa quando a medida nao separa');
  }

  // ── 8. a cor sobrevive (a tela de carregamento usa) ───────────────────────
  casos++;
  {
    const cs=await montar([{pack:'111',venda:'901',sku:'BK160160BRANCO',medida:'1,60x1,60',cor:'Branco',comprador:'Joao Silva'}],
      [{pack:'111',nf:'1',comprador:'Joao Silva'}]);
    if(/branco/i.test((cs[0]||{}).cor||'')) console.log('ok      a cor da folha continua chegando no volume');
    else { falhas++; console.log('FALHOU  a cor da folha continua chegando no volume — veio '+JSON.stringify((cs[0]||{}).cor)); }
  }

  /* ── 9. UM ITEM, TRES PECAS, UM VOLUME ────────────────────────────────────
        O item que diz "Quantidade: 3" tem UMA etiqueta e por isso vira UM
        volume — e quem contou as persianas na folha achou tres. Nao e erro de
        leitura: e a diferenca entre contar peca e contar volume, e foi ela que
        fez o PDF de 41 aparecer como 35 na tela.

        O teste trava as duas metades: a folha tem que ENTREGAR o 3 (senao o
        `--lote` nao consegue explicar a diferenca a ninguem) e o parse tem que
        continuar gravando UM volume (senao nasceria uma etiqueta de venda que
        o Mercado Livre nao emitiu). */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Abraao Amorim',qtd:3},
      {pack:'222',venda:'902',sku:'BK160160CINZA',medida:'1,60x1,60',cor:'Cinza',comprador:'Maria Souza'},
    ],[
      {pack:'111',nf:'1',comprador:'Abraao Amorim'},
      {pack:'222',nf:'2',comprador:'Maria Souza'},
    ]);
    const {lerFolha}=require('./folha');
    const insp=await lerFolha(ULTIMO_PDF);
    const b=insp.blocos.find(x=>x.sku==='BK140140BEGE')||{};
    const pecas=insp.blocos.reduce((a,x)=>a+(x.qtd||1),0);
    const erros=[];
    if(b.qtd!==3) erros.push('a folha nao entregou a Quantidade: veio '+JSON.stringify(b.qtd));
    if(pecas!==4) erros.push('pecas da folha: esperava 4, veio '+pecas);
    if(os_.length!==2) erros.push('volumes: esperava 2 (uma etiqueta por item), veio '+os_.length);
    if(os_.some(o=>o.conflito)) erros.push('marcou conflito a toa: '+os_.map(o=>o.conflito).filter(Boolean).join(' / '));
    /* ⚠️ A OUTRA METADE, QUE FALTAVA ATE 16/09/2026. O volume continua UM — e
       as tres persianas tem que CHEGAR nele, em `itens`. Ate aqui elas paravam
       na folha: a lista so era montada quando havia irmao de outro SKU, e a
       venda de N unidades do MESMO SKU passava limpa. Imprimia uma etiqueta,
       baixava UMA persiana, e o cliente recebia uma de tres (NF 6490). */
    const tres=os_.find(o=>o.packId==='111')||{};
    const um  =os_.find(o=>o.packId==='222')||{};
    const its=tres.itens||[];
    if(its.length!==1) erros.push('o volume de 3 pecas devia trazer 1 item, veio '+its.length);
    else if((its[0].qtd||1)!==3) erros.push('o item devia trazer qtd 3, veio '+its[0].qtd);
    /* E o volume normal NAO pode ganhar lista de pecas: uma venda de 1 persiana
       que virasse "pacote" cobraria bipe a mais e abriria card na tela toda vez. */
    if(um.itens) erros.push('a venda de 1 peca virou pacote: '+JSON.stringify(um.itens));
    if(erros.length){ falhas++; console.log('FALHOU  item com Quantidade 3 e 3 pecas em 1 volume');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      item com Quantidade 3 e 3 pecas em 1 volume');
  }

  /* ── 12. O NOME PARTIDO PELO PDF NAO VIRA O COMPRADOR ─────────────────────
        "Dona Lizete (CONTADOR)" quebrado em duas linhas deixava "CONTADOR)" na
        linha de cima do endereco, e era ISSO que virava o comprador do volume.
        Em 31/08/2026 acusou os tres volumes da Dona Lizete, todos corretos. */
  casos++;
  {
    const {nomeDaEtiqueta}=require('./parse');
    const layouts=[
      [['Dona Lizete (CONTADOR)','Endereço: Rua X'],'Dona Lizete','tudo numa linha'],
      [['Dona Lizete','CONTADOR)','Endereço: Rua X'],'Dona Lizete','o ")" ficou orfao — o caso real'],
      [['Dona Lizete (','CONTADOR)','Endereço: Rua X'],'Dona Lizete','quebrou no meio do parentese'],
      [['Dona Lizete','(CONTADOR)','Endereço: Rua X'],'Dona Lizete','o parentetico inteiro embaixo'],
      [['Tiago Sanches','Endereço: Rua X'],'Tiago Sanches','nome sem papel nenhum'],
    ];
    const erros=[];
    layouts.forEach(([ls,esperado,quando])=>{
      const veio=nomeDaEtiqueta(ls);
      if(veio!==esperado) erros.push(quando+': esperava "'+esperado+'", veio "'+veio+'"');
    });
    if(erros.length){ falhas++; console.log('FALHOU  o nome partido pelo PDF e remontado');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o nome partido pelo PDF e remontado');
  }

  /* ── 13. COR COM NOME COMERCIAL NAO E DIVERGENCIA ─────────────────────────
        "Tóquio 004 - Cinza com acabamento branco" e um SKU CINZA dizem a mesma
        coisa. Em 31/08/2026 cinco volumes seguidos foram retidos por isso.
        O caso REAL (anuncio de uma cor, codigo de outra) tem que continuar
        sendo acusado — e a segunda metade deste caso. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK180150CINZA',medida:'1,80x1,50',cor:'Tóquio 004 - Cinza com acabamento branco',comprador:'Marcelo Sousa'},
      {pack:'222',venda:'902',sku:'BK180150BEGE', medida:'1,80x1,50',cor:'Bege claro - Tóquio 002',comprador:'Monica Gusmao'},
      {pack:'333',venda:'903',sku:'BK150150BEGE', medida:'1,50x1,50',cor:'Cinza',comprador:'Outro Cliente'},
      // um item de cor simples, para "BEGE" existir entre as cores da folha
      {pack:'444',venda:'904',sku:'BK150150BEGE', medida:'1,50x1,50',cor:'Bege',comprador:'Mais Um Cliente'},
    ],[
      {pack:'111',nf:'1',comprador:'Marcelo Sousa'},
      {pack:'222',nf:'2',comprador:'Monica Gusmao'},
      {pack:'333',nf:'3',comprador:'Outro Cliente'},
      {pack:'444',nf:'4',comprador:'Mais Um Cliente'},
    ]);
    const erros=[];
    ['111','222','444'].forEach(k=>{ const v=os_.find(o=>o.packId===k)||{};
      if(v.conflito) erros.push('reteve a toa em '+k+': '+v.conflito); });
    const real=os_.find(o=>o.packId==='333')||{};
    if(!real.conflito || !/cor/.test(real.conflito))
      erros.push('parou de acusar a cor trocada de verdade: '+JSON.stringify(real.conflito));
    if(erros.length){ falhas++; console.log('FALHOU  cor com nome comercial passa, cor trocada continua retida');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      cor com nome comercial passa, cor trocada continua retida');
  }

  /* ── 14. DUAS LETRAS NO NOME NAO SAO OUTRO CLIENTE ────────────────────────
        "Rufiino" x "Rufino" e digitacao do ML. Mas a tolerancia nao pode virar
        porta: nomes de pessoas diferentes tem que continuar acusando, e e isso
        que a segunda metade cobre — e a unica conferencia que nao depende do
        Pack ID. */
  casos++;
  {
    /* A regua vem do nome.js, dono unico \u2014 a mesma que o conferir_nf.js usa pra
       decidir se os volumes de uma NF sao do mesmo cliente. Uma copia da
       normalizacao aqui testaria uma regra que o sistema nao aplica. */
    const {mesmoCliente}=require('./nome');
    const mesma=(x,y)=>mesmoCliente(x,y)===true;
    const erros=[];
    if(!mesma('Ryta de Kassia Andrade Rufiino','Ryta De Kassia Andrade Rufino'))
      erros.push('nao reconheceu a mesma pessoa com a letra dobrada (caso Ryta)');
    /* O que NAO pode passar: letra TROCADA e outra pessoa, por mais parecida
       que seja. Marcelo/Marcela esta a duas letras e sao dois clientes. */
    [['Silvia Carolina Souza','Evandro Pereira Lima'],
     ['Ana Paula Ayres Serpa','Ana Paula Ayres Costa'],
     ['Marcelo Sousa Silva','Marcela Sousa Silvo'],
     ['Marcelo Sousa Silva','Marcela Sousa Silva'],
     ['Joao Pedro Lima','Joana Pedro Lima']].forEach(([x,y])=>{
      if(mesma(x,y)) erros.push('tratou como a mesma pessoa: "'+x+'" e "'+y+'"');
    });
    /* Nome abreviado de um lado e a mesma pessoa: a etiqueta corta o nome que a
       folha escreve inteiro, e reter por isso seria acusar quem esta certo. */
    if(!mesma('Tiago Sanches','Tiago Sanches de Oliveira'))
      erros.push('nao reconheceu o nome abreviado como a mesma pessoa');
    /* SEM OS DOIS LADOS NAO DA PRA DIZER, e "nao da pra dizer" nunca e "outra
       pessoa": quem chama compara com ===false, entao null tem que sair null. */
    if(mesmoCliente('','Tiago Sanches')!==null || mesmoCliente('Tiago Sanches',null)!==null)
      erros.push('nome que nao deu pra ler virou resposta em vez de null');
    if(erros.length){ falhas++; console.log('FALHOU  erro de digitacao passa, cliente diferente nao');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      erro de digitacao passa, cliente diferente nao');
  }

  /* ── 15. COLETA x AGENCIA: a etiqueta diz por AUSENCIA DA HORA ─────────────
        Desde 10/09/2026 o caminhao do ML busca parte das vendas na fabrica. A
        unica diferenca na etiqueta e a caixa "Despachar": agencia traz
        "qua 9/set, antes das 15:45 h"; coleta traz so "quinta 10/set". Os dois
        formatos sao copiados dos PDFs reais de 09/09/2026. A data tem que
        continuar sendo lida nos dois — e sem a linha, a resposta e null (nao se
        sabe), que todo lugar trata como agencia. */
  casos++;
  {
    const {modalidadeDespacho}=require('./parse');
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK150150BEGE',medida:'1,50x1,50',cor:'Bege',comprador:'Julia Souza'},
      {pack:'222',venda:'902',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Leandro Costa'},
      {pack:'333',venda:'903',sku:'BK160160BEGE',medida:'1,60x1,60',cor:'Bege',comprador:'Sem Linha'},
    ],[
      {pack:'111',nf:'6259',comprador:'Julia Souza',  despachar:'Despachar: quinta 10/set'},
      {pack:'222',nf:'6232',comprador:'Leandro Costa',despachar:'Despachar: qua 9/set, antes das 15:45 h'},
      {pack:'333',nf:'6001',comprador:'Sem Linha',    despachar:'XSP1 > SSP30 >'},
    ]);
    const por={}; os_.forEach(o=>por[o.packId]=o);
    const erros=[];
    if((por['111']||{}).modalidade!=='coleta') erros.push('etiqueta sem hora nao virou coleta: '+JSON.stringify((por['111']||{}).modalidade));
    if((por['222']||{}).modalidade!=='agencia') erros.push('etiqueta com hora nao virou agencia: '+JSON.stringify((por['222']||{}).modalidade));
    if((por['333']||{}).modalidade!==null) erros.push('etiqueta sem a linha tinha que dar null: '+JSON.stringify((por['333']||{}).modalidade));
    if(!/-09-10$/.test((por['111']||{}).despacharEm||'')) erros.push('a data da coleta nao foi lida: '+JSON.stringify((por['111']||{}).despacharEm));
    if(!/-09-09$/.test((por['222']||{}).despacharEm||'')) erros.push('a data da agencia nao foi lida: '+JSON.stringify((por['222']||{}).despacharEm));
    os_.forEach(o=>{ if(o.conflito) erros.push('reteve a toa '+o.packId+': '+o.conflito); });
    /* A hora quebrada pelo pdf.js na linha de baixo continua sendo agencia. */
    if(modalidadeDespacho('XSP1 Despachar: qua 9/set,\nantes das 15:45 h')!=='agencia') erros.push('hora na linha de baixo deixou de ser agencia');
    if(modalidadeDespacho('Despachar: qua 9/set, antes das 15h45')!=='agencia') erros.push('"15h45" nao foi lido como hora');
    /* QUALQUER MODIFICACAO vai pra Bloqueados (regra do dono): so os dois
       formatos exatos decidem. Linha parecida mas diferente e 'desconhecida'. */
    [['Despachar: quinta 10/set — retirada no local','coleta com texto a mais'],
     ['Despachar: 10/09/2026','data em outro formato'],
     ['Despachar: quinta 10/set, ate as 15:45','"ate as" no lugar de "antes das"'],
     ['Despachar: hoje','sem data']].forEach(([l,por])=>{
      const m=modalidadeDespacho('XSP1 '+l);
      if(m!=='desconhecida') erros.push('formato novo ('+por+') passou como '+m+': "'+l+'"');
    });
    if(erros.length){ falhas++; console.log('FALHOU  coleta e agencia se separam pela hora da linha Despachar');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      coleta e agencia se separam pela hora da linha Despachar');
  }

  /* ── 15-B. O MES EM INGLES (CONSERTO de 21/12/2026) ───────────────────────
        Desde 01/12/2026 a etiqueta do ML escreve "Despachar: segunda 21/dec":
        o mes em ingles. So "dez" era conhecido, e a data de toda venda de
        dezembro entrou vazia, calada, por 20 dias. Os dois idiomas valem, e
        a virada do ano continua valendo com o mes em ingles. */
  casos++;
  {
    const erros=[];
    const {dataDespacho}=require('./parse');
    const ref=new Date('2026-12-21T12:00:00');
    [['segunda 21/dec','2026-12-21'],['terca 5/jan','2027-01-05'],['qua 3/feb','2027-02-03'],
     ['qua 3/fev','2027-02-03'],['qui 9/apr','2027-04-09'],['sex 7/may','2027-05-07'],
     ['seg 9/aug','2027-08-09'],['ter 9/sep','2027-09-09'],['qua 7/oct','2027-10-07'],
     ['qui 22/dez','2026-12-22'],['Dec 23','x']].forEach(([l,esp])=>{
      const d=dataDespacho('Despachar: '+l, ref);
      if(esp==='x'){ if(d!==null) erros.push('"'+l+'" sem barra virou data: '+d); return; }
      if(d!==esp) erros.push('"'+l+'" deu '+JSON.stringify(d)+', esperado '+esp);
    });
    /* o mes que nao existe em lingua nenhuma continua sem data */
    if(dataDespacho('Despachar: seg 21/xyz', ref)!==null) erros.push('mes inventado virou data');
    /* e pela leitura do PDF inteiro, como o upload le */
    const os_=await montar([{pack:'777',venda:'977',sku:'BK150150BEGE',medida:'1,50x1,50',cor:'Bege',comprador:'Julia Souza'}],
      [{pack:'777',nf:'6777',comprador:'Julia Souza',despachar:'Despachar: segunda 21/dec'}]);
    const o=os_.find(x=>x.packId==='777')||{};
    if(!/-12-21$/.test(o.despacharEm||'')) erros.push('o PDF com "21/dec" nao trouxe a data: '+JSON.stringify(o.despacharEm));
    if(o.modalidade!=='coleta') erros.push('"21/dec" deixou de ser coleta: '+JSON.stringify(o.modalidade));
    if(o.conflito) erros.push('reteve a toa: '+o.conflito);
    if(erros.length){ falhas++; console.log('FALHOU  o mes da etiqueta vale em portugues e em ingles');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o mes da etiqueta vale em portugues e em ingles');
  }

  /* ── 16. A NOTA DE DUAS FOLHAS: imprime a PRIMEIRA, nunca a continuacao ────
        Cliente que leva duas persianas na mesma NF tem uma nota so, e ela pode
        estourar para uma pagina de continuacao — as duas com o mesmo "Numero".
        Enquanto o mapa NF->pagina nao tinha guarda, a ultima vencia e a
        impressao saia com a folha 2: sem cabecalho, sem chave de acesso, sem
        canhoto. Quem cola a etiqueta nao tem como perceber, porque a nota certa
        nunca aparece do lado pra comparar.
        Os dois volumes da mesma NF apontam para a MESMA nota, e isso esta
        certo: a nota e uma so — o que muda e a etiqueta colada em cada caixa. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK160160BEGE',medida:'1,60x1,60',cor:'Bege',comprador:'Marta Ribeiro'},
      {pack:'222',venda:'902',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Marta Ribeiro'},
      {pack:'333',venda:'903',sku:'BK150150BEGE',medida:'1,50x1,50',cor:'Bege',comprador:'Outro Cliente'},
    ],[
      {pack:'111',nf:'7001',comprador:'Marta Ribeiro'},
      {pack:'222',nf:'7001',comprador:'Marta Ribeiro'},
      {pack:'333',nf:'7002',comprador:'Outro Cliente'},
    ],[
      {nf:'7001',folha:1,comprador:'Marta Ribeiro'},
      {nf:'7001',folha:2,comprador:'Marta Ribeiro'},   // a continuacao
      {nf:'7002',folha:1,comprador:'Outro Cliente'},
    ]);
    const por={}; os_.forEach(o=>por[o.packId]=o);
    const erros=[];
    const p1=(por['111']||{}).danfePage, p2=(por['222']||{}).danfePage, p3=(por['333']||{}).danfePage;
    if(p1==null||p2==null) erros.push('volume da NF 7001 ficou sem nota: '+JSON.stringify([p1,p2]));
    if(p1!==p2) erros.push('os dois volumes da mesma NF apontam para notas diferentes: '+p1+' / '+p2);
    /* danfePage e 0-based; a folha 1 da NF 7001 e a primeira pagina de nota do
       PDF, logo a de indice menor entre as tres. */
    if(p3!=null && p1!=null && !(p1<p3)) erros.push('a nota escolhida nao foi a primeira folha: '+p1+' (a outra NF esta em '+p3+')');
    if(p3!=null && p1!=null && p3-p1!==2) erros.push('a continuacao entrou no lugar da folha 1: '+p1+' / '+p3);
    os_.forEach(o=>{ if(o.conflito) erros.push('reteve a toa '+o.packId+': '+o.conflito); });
    if(erros.length){ falhas++; console.log('FALHOU  nota de duas folhas: imprime a primeira, e a NF repetida e a mesma nota');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      nota de duas folhas: imprime a primeira, e a NF repetida e a mesma nota');
  }

  /* ── 17. O PACOTE: UMA ETIQUETA, MAIS DE UM PRODUTO (§5-B, #23) ───────────
        PDF real de 15/09/2026 — NF 6585, Fabiano Pereira, pack
        2000015040457349. O painel do ML chamou de "Pacote de 2 produtos ·
        3 unidades"; a folha traz o item irmão SEM Pack ID, SEM Venda e SEM
        comprador, logo abaixo do item completo:

            Cortina Rolo Blackout 1,40x1,40 Persiana Blecaute Bege
            SKU: BK140140BEGE
            Quantidade: 2
            Cor: Bege
            Desenho do tecido: Liso

        Até aqui o parse gravava só o item de cima, com conflito NULL, e as
        duas persianas do irmão sumiam sem uma linha de aviso.

        ⚠️ O CASO 2 (Abraão) É O CONTRÁRIO DISTO, e os dois têm que continuar
        passando juntos: lá o item sem Pack ID trazia Venda e comprador, e
        herdar o pack do vizinho mandou a peça errada pro cliente. Aqui os três
        campos faltam de uma vez. É essa diferença que separa "item irmão" de
        "item que o PDF desalinhou", e ela está no documento, não num palpite. */
  casos++;
  {
    const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
    const pag=ls=>{ const p=d.addPage([595,842]); let y=800;
      for(const l of ls){ p.drawText(l,{x:30,y,size:9,font:f}); y-=14; } };
    pag(etiqueta({pack:'2000015040457349',nf:'6585',comprador:'Fabiano Pereira',
                  despachar:'Despachar: terça 15/set'}));
    /* A folha COMO ELA VEIO: o item completo e, logo abaixo, o irmão com
       quatro linhas e nenhum identificador. */
    pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'RZ3OQY65HJJ3DJLW6PE4Z2J3OQ Cortina Rolo Blackout 1,20x1,20 Blecaute Persiana Bege',
      'Pack ID: 2000015040457349 SKU: BK120120BEGE',
      'Venda: 2000018468081338 Quantidade: 1',
      'Fabiano Pereira Cor: Bege',
      'Desenho do tecido: Liso',
      'Cortina Rolo Blackout 1,40x1,40 Persiana Blecaute Bege',
      'SKU: BK140140BEGE',
      'Quantidade: 2',
      'Cor: Bege',
      'Desenho do tecido: Liso']);
    const arq=path.join(tmp,'t'+casos+'.pdf');
    fs.writeFileSync(arq, await d.save());
    const os_=await parsePdf(new Uint8Array(fs.readFileSync(arq)));
    const erros=[];
    if(os_.length!==1) erros.push('era pra ser UM volume (uma etiqueta), veio '+os_.length);
    const v=os_[0]||{};
    if(v.sku!=='BK120120BEGE') erros.push('o SKU do volume mudou: '+v.sku);
    const it=v.itens||[];
    if(it.length!==2) erros.push('esperava 2 itens na caixa, veio '+it.length+' — '+JSON.stringify(it));
    else{
      if(it[0].sku!=='BK120120BEGE'||it[0].qtd!==1) erros.push('item 1 errado: '+JSON.stringify(it[0]));
      if(it[1].sku!=='BK140140BEGE'||it[1].qtd!==2) erros.push('item 2 errado: '+JSON.stringify(it[1]));
      const pecas=it.reduce((s,i)=>s+i.qtd,0);
      if(pecas!==3) erros.push('a caixa tem 3 persianas, a conta deu '+pecas);
    }
    /* O irmão não é divergência: não há dúvida sobre qual peça, há peça a mais.
       Marcar como conflito mandaria o volume pro resolvedor errado. */
    if(v.conflito) erros.push('marcou divergência num pacote: '+v.conflito);
    if(erros.length){ falhas++; console.log('FALHOU  o pacote de 2 produtos: uma etiqueta, tres persianas');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o pacote de 2 produtos: uma etiqueta, tres persianas');
  }

  /* ── 18. E A ETIQUETA NORMAL CONTINUA SEM ITENS ───────────────────────────
        `itens` null é o caso de todo dia, e é ele que garante que nada mudou
        para as centenas de vendas que não são pacote. */
  casos++;
  {
    const os_=await montar([
      {pack:'111',venda:'901',sku:'BK160160BEGE',medida:'1,60x1,60',cor:'Bege',comprador:'Joao Silva'},
      {pack:'222',venda:'902',sku:'BK140140BEGE',medida:'1,40x1,40',cor:'Bege',comprador:'Maria Souza'},
    ],[
      {pack:'111',nf:'1',comprador:'Joao Silva'},
      {pack:'222',nf:'2',comprador:'Maria Souza'},
    ]);
    const erros=[];
    os_.forEach(o=>{ if(o.itens) erros.push(o.packId+' virou pacote sem ser: '+JSON.stringify(o.itens)); });
    if(erros.length){ falhas++; console.log('FALHOU  venda normal nao vira pacote');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      venda normal nao vira pacote');
  }

  /* ── 19. O PDF TEM QUE FECHAR PRA AUSENCIA VALER COMO PACOTE ─────────────
        O caso 17 lê ausência (sem pack, sem venda, sem comprador) como "peça a
        mais na mesma caixa". Só que o pdf.js COME CAMPO — a armadilha #10
        inteira é sobre isso —, e um item LEGÍTIMO cujos três identificadores
        ficaram ilegíveis tem exatamente a mesma cara do irmão.

        A evidência que separa os dois está na conta do documento:

          pacote     1 etiqueta, 2 itens — toda etiqueta achou o seu item
          quebrado   2 etiquetas, 2 itens — uma etiqueta ficou SEM item

        Sem esta guarda, duas vendas separadas viravam "um pacote de 2 peças" e
        a gestão assinaria uma caixa que não existe — o erro contrário ao que o
        pacote veio consertar. Com ela, o volume também para, mas dizendo a
        verdade: a folha não casa com as etiquetas. */
  casos++;
  {
    const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
    const pag=ls=>{ const p=d.addPage([595,842]); let y=800;
      for(const l of ls){ p.drawText(l,{x:30,y,size:9,font:f}); y-=14; } };
    pag(etiqueta({pack:'111',nf:'1',comprador:'Fabiano Pereira'}));
    pag(etiqueta({pack:'222',nf:'2',comprador:'Maria Souza'}));
    /* O segundo item perdeu Pack ID, Venda E comprador na leitura — mas a
       etiqueta dele existe, e é isso que denuncia. */
    pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'X Cortina Rolo Blackout 1,20x1,20 Blecaute Persiana Bege',
      'Pack ID: 111 SKU: BK120120BEGE','Venda: 901 Quantidade: 1',
      'Fabiano Pereira Cor: Bege','Desenho do tecido: Liso',
      'Y Cortina Rolo Blackout 1,40x1,40 Persiana Blecaute Bege',
      'SKU: BK140140BEGE','Quantidade: 1','Cor: Bege','Desenho do tecido: Liso']);
    const arq=path.join(tmp,'t'+casos+'.pdf');
    fs.writeFileSync(arq, await d.save());
    const os_=await parsePdf(new Uint8Array(fs.readFileSync(arq)));
    const erros=[];
    if(os_.length!==2) erros.push('esperava 2 volumes (2 etiquetas), veio '+os_.length);
    /* ⚠️ MUDOU EM 27/10/2026 (NF 8196, spec CONFERENCIA-DA-QUANTIDADE).
       Até aqui este caso exigia que o 111 NÃO ganhasse o item de baixo e
       passasse limpo: a ausência, com o PDF sem fechar, era lida como leitura
       quebrada da OUTRA etiqueta. Foi exatamente esse caminho que deixou o
       Roberto com uma de duas persianas — o item de baixo ERA dele.
       O papel não diz de quem é o item. Então nenhum dos dois passa: o 111
       fica com o item de baixo como DÚVIDA (retido no card do pacote, dizendo
       que pode ser de outra caixa), e o 222 continua retido por não achar
       item. Quem assina abre os dois pedidos no ML e decide. */
    const a111=os_.find(v=>v.packId==='111')||{};
    if(!a111.itens || a111.itens.length!==2)
      erros.push('111 perdeu o item de baixo calado — é o caminho do Roberto: '+JSON.stringify(a111.itens));
    if(!/nao fecha/.test(a111.duvidaQuantidade||''))
      erros.push('111 não diz que o item de baixo é dúvida: '+JSON.stringify(a111.duvidaQuantidade));
    /* ⚠️ A RETENÇÃO É DO VOLUME COM DÚVIDA, NÃO DO PDF INTEIRO (23/09/2026).
       A primeira versão retinha todo volume do arquivo, porque a condição era
       global. Num PDF real de 28 etiquetas com 5 leituras quebradas isso
       retinha os 28 — 23 deles com pack, venda e comprador lidos e sem dúvida
       nenhuma. Retenção em massa é a armadilha #6 na escala em que ela mais
       machuca, e ainda escondia da Etiqueta de Venda as caixas de várias
       persianas do mesmo lote.
       Aqui: o pack 111 achou o seu item na folha e segue; o 222 não achou, e é
       só ele que para. */
    const v111=os_.find(v=>v.packId==='111')||{};
    const v222=os_.find(v=>v.packId==='222')||{};
    if(v111.folhaNaoFecha)
      erros.push('111 foi retido sem ter dúvida — ele achou o item dele na folha');
    if(!v222.folhaNaoFecha)
      erros.push('222 passou limpo — não achou item na folha e ninguém foi avisado');
    /* A mensagem tem que carregar a CONTA, não só "deu ruim": é ela que a
       gestão lê pra decidir se sobe o PDF de novo ou abre o pedido no ML. E os
       dois números têm que contar a MESMA história — etiqueta órfã de um lado,
       item sem identificação do outro. */
    const m=v222.folhaNaoFecha||'';
    if(!/2 etiqueta\(s\)/.test(m) || !/1 etiqueta\(s\) sem item/.test(m)
       || !/1 item\(ns\) sem identificacao/.test(m))
      erros.push('a mensagem não diz a conta: '+JSON.stringify(m));
    if(erros.length){ falhas++; console.log('FALHOU  ausencia so vira pacote quando o PDF fecha');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      ausencia so vira pacote quando o PDF fecha');
  }

  /* ── 20. O TITULO DO ANUNCIO SAI INTEIRO, E A MEDIDA VOLTA A CONFERIR ─────
        O ML escreve o titulo com "Persiana" NO FIM:

            RZ3OQY... Cortina Rolo Blackout 1,50x1,50 Blecaute Persiana Cinza

        O recorte antigo (`/(Persiana[^|]*)$/`) devolvia "Persiana Cinza" — o
        titulo decapitado. Nos testes daqui isso nunca apareceu porque o helper
        `item()` monta "Persiana" logo depois do identificador, e ai o recorte
        pegava a linha toda por acaso. Este caso monta a folha como o PDF real.

        Sao TRES coisas na mesma linha, e as tres se perdiam juntas:
          - a tela de Bloqueados mostra o anuncio pra pessoa reconhecer a venda
            no Mercado Livre — "Persiana Cinza" nao identifica anuncio nenhum;
          - a conferencia 3 le a MEDIDA do texto do anuncio, e sem ela parava
            de acusar em silencio (§5, armadilha #10);
          - a conferencia 5 aprende a FAMILIA dessa linha, e "PERSIANA CINZA"
            muda com a cor.
        O identificador da coluna da esquerda nao entra: ele nao e o anuncio. */
  casos++;
  {
    const folha=(ident,titulo,pack,venda,sku,cor,comprador)=>[
      ident+' '+titulo,
      'Pack ID: '+pack+' SKU: '+sku,
      'Venda: '+venda+' Quantidade: 1',
      comprador+' Cor: '+cor,
      'Desenho do tecido: Blackout'];
    const monta=async (sku)=>{
      const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
      const pag=ls=>{ const p=d.addPage([595,842]); let y=800;
        for(const l of ls){ p.drawText(l,{x:30,y,size:9,font:f}); y-=14; } };
      pag(etiqueta({pack:'2000015068684269',nf:'6659',comprador:'Georgia Tavares Ignacio'}));
      pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos'].concat(
        folha('RZ3OQY65HJJ3DJLW6PE4Z2J3OQ','Cortina Rolo Blackout 1,50x1,50 Blecaute Persiana Cinza',
              '2000015068684269','2000018468081999',sku,'Cinza','Georgia Tavares Ignacio')));
      const arq=path.join(tmp,'t'+casos+'-'+sku+'.pdf');
      fs.writeFileSync(arq, await d.save());
      return (await parsePdf(new Uint8Array(fs.readFileSync(arq))))[0]||{};
    };
    const erros=[];
    const v=await monta('BK150150CINZA');
    if(v.descricao!=='Cortina Rolo Blackout 1,50x1,50 Blecaute Persiana Cinza')
      erros.push('o anuncio veio decapitado: '+JSON.stringify(v.descricao));
    if(v.conflito) erros.push('reteve a toa: '+v.conflito);
    /* A prova de que a medida voltou a ser lida: com o SKU trocado, a
       conferencia 3 tem que acusar neste mesmo formato de titulo. */
    const w=await monta('BK160140CINZA');
    if(!(w.conflito && /150x150/.test(w.conflito)))
      erros.push('a medida do anuncio nao acusou o SKU trocado: '+JSON.stringify(w.conflito));
    if(erros.length){ falhas++; console.log('FALHOU  o anuncio sai inteiro quando "Persiana" vem no fim do titulo');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o anuncio sai inteiro quando "Persiana" vem no fim do titulo');
  }

  /* ── caso 21: O LOTE GRANDE NAO PARA POR CAUSA DE POUCAS LEITURAS QUEBRADAS
        Copiado do PDF real de 23/09/2026: 28 etiquetas, 5 itens que perderam
        pack/venda/comprador na leitura, e — no meio delas — uma venda de 2
        unidades do MESMO SKU. Em escala menor, a mesma forma.

        Este e o caso que a condicao global quebrava: as 5 leituras ruins
        retinham o lote inteiro, inclusive a caixa de 2 persianas, que entao
        nem chegava na Etiqueta de Venda. */
  casos++;
  {
    const d=await PDFDocument.create();
    const pag=linhas=>{ const p=d.addPage([600,900]); let y=860;
      linhas.forEach(l=>{ p.drawText(String(l).slice(0,90),{x:20,y,size:9}); y-=14; }); };
    /* 4 etiquetas: tres normais e uma cujo item perdeu os identificadores. */
    ['111','222','333','444'].forEach((pk,i)=>
      pag(etiqueta({pack:pk,nf:String(i+1),comprador:'Cliente '+pk})));
    pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'A Cortina Rolo Blackout 1,60x1,60 Blecaute Persiana Bege',
      'Pack ID: 111 SKU: BK160160BEGE','Venda: 901 Quantidade: 1',
      'Cliente 111 Cor: Bege','Desenho do tecido: Liso',
      /* a venda de DUAS unidades iguais, no meio do lote */
      'B Cortina Rolo Blackout 1,00x1,00 Blecaute Persiana Cinza',
      'Pack ID: 222 SKU: BK100100CINZA','Venda: 902 Quantidade: 2',
      'Cliente 222 Cor: Cinza','Desenho do tecido: Liso',
      'C Cortina Rolo Blackout 1,50x1,50 Blecaute Persiana Bege',
      'Pack ID: 333 SKU: BK150150BEGE','Venda: 903 Quantidade: 1',
      'Cliente 333 Cor: Bege','Desenho do tecido: Liso',
      /* o item do pack 444 perdeu os tres identificadores */
      'D Cortina Rolo Blackout 1,80x1,50 Blecaute Persiana Bege',
      'SKU: BK180150BEGE','Quantidade: 1','Cor: Bege','Desenho do tecido: Liso']);
    const arq=path.join(tmp,'t'+casos+'.pdf');
    fs.writeFileSync(arq, await d.save());
    const os_=await parsePdf(new Uint8Array(fs.readFileSync(arq)));
    const erros=[];
    const retidos=os_.filter(v=>v.folhaNaoFecha);
    if(os_.length!==4) erros.push('esperava 4 volumes, veio '+os_.length);
    if(retidos.length!==1)
      erros.push('retidos: esperava 1 (so o que nao achou item), veio '+retidos.length
        +' ['+retidos.map(v=>v.packId).join(',')+']');
    if(retidos.length===1 && retidos[0].packId!=='444')
      erros.push('reteve o volume errado: '+retidos[0].packId);
    /* E A LINHA QUE IMPORTA PRA BANCADA: a caixa de 2 persianas atravessa o
       lote quebrado e chega inteira na Etiqueta de Venda. */
    const dois=os_.find(v=>v.packId==='222')||{};
    if(!dois.itens || dois.itens.length!==1 || dois.itens[0].qtd!==2)
      erros.push('a venda de 2 unidades iguais nao sobreviveu: '+JSON.stringify(dois.itens));
    if(dois.folhaNaoFecha) erros.push('a caixa de 2 persianas foi retida a toa — nao chegaria na etiqueta');
    /* O 111 nao tem orfao embaixo: segue limpo. */
    const v111=os_.find(x=>x.packId==='111')||{};
    if(v111.itens) erros.push('111 virou pacote sem orfao embaixo: '+JSON.stringify(v111.itens));
    if(v111.duvidaQuantidade) erros.push('111 ficou em duvida sem motivo: '+v111.duvidaQuantidade);
    /* ⚠️ O 333 TEM O ORFAO LOGO ABAIXO, e desde 27/10/2026 (NF 8196) ele fica
       em DUVIDA em vez de passar: o papel nao diz se o item e dele (como foi
       com o Roberto) ou do 444, que perdeu os identificadores. Uma caixa a
       mais retida por leitura quebrada, e nunca o lote inteiro: o 111 e o
       222 seguem. */
    const v333=os_.find(x=>x.packId==='333')||{};
    if(!/nao fecha/.test(v333.duvidaQuantidade||''))
      erros.push('333 passou calado com o orfao embaixo — o caminho do Roberto: '+JSON.stringify(v333.itens));
    if(dois.duvidaQuantidade) erros.push('a caixa de 2 persianas ficou em duvida a toa: '+dois.duvidaQuantidade);
    if(erros.length){ falhas++; console.log('FALHOU  o lote grande nao para por 1 leitura quebrada');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o lote grande nao para por 1 leitura quebrada');
  }

  /* ── caso 22: O IDENTIFICADOR QUE FICOU ACIMA DO SKU (produtos "Tóquio") ───
        Copiado linha a linha do PDF real de 23/09/2026. A descricao longa
        quebra em duas e desfaz o pareamento das colunas: a venda sobe pra linha
        de cima do `SKU:`, e o comprador cai sozinho na de baixo.
        A folha TEM os dados; era a leitura que nao pareava. */
  casos++;
  {
    const {itensDaFolha}=require('./folha');
    const folha=[
      'Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'JTI4BDYZH5M4XMTGQRGEZUKA34 Cortina Rolo Blackout 1,60x1,40 Persiana Bege',
      'Venda: 2000018594751248 SKU: BK160140BEGE',
      'Biel Monteiro Quantidade: 1','Cor: Bege','Desenho do tecido: Liso',
      /* o Tóquio: descricao transborda, venda ACIMA, comprador SOZINHO */
      'VESVB5C3WNIZDI6OHWDAUYCWVY Cortina Rolo Blackout Medida L 1,80 X A 1,50 Blecaute Roller Cor Bege Claro -',
      'Venda: 2000018596292056 Tóquio 002',
      'SKU: BK180150BEGE',
      'Paula Cristine Lupepso',
      'Quantidade: 1','Cor: Bege claro - Tóquio 002','Desenho do tecido: Liso'];
    const its=itensDaFolha(folha);
    const erros=[];
    const t=its.find(x=>x.sku==='BK180150BEGE')||{};
    const n=its.find(x=>x.sku==='BK160140BEGE')||{};
    if(its.length!==2) erros.push('esperava 2 itens, veio '+its.length);
    if(t.venda!=='2000018596292056') erros.push('nao recuperou a venda de cima: '+JSON.stringify(t.venda));
    if(t.comprador!=='Paula Cristine Lupepso') erros.push('nao leu o comprador sozinho na linha: '+JSON.stringify(t.comprador));
    /* "Tóquio 002" tem digito e nao pode virar nome de gente. */
    if(/Tóquio/.test(t.comprador||'')) erros.push('o nome comercial da cor virou comprador: '+t.comprador);
    /* E o vizinho nao pode ter perdido nem ganhado nada com a segunda passada. */
    if(n.venda!=='2000018594751248' || n.comprador!=='Biel Monteiro')
      erros.push('o item normal mudou: '+JSON.stringify({v:n.venda,c:n.comprador}));
    if(erros.length){ falhas++; console.log('FALHOU  o identificador acima do SKU volta pro item dele');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o identificador acima do SKU volta pro item dele');
  }

  /* ── caso 23: AS TRES GUARDAS DA SEGUNDA PASSADA ──────────────────────────
        Olhar para tras e o que mandou a peca errada pro Abraao (caso 2). O que
        torna esta passada segura e a palavra REIVINDICADO: so sobra pro item
        de baixo o numero que NENHUM outro pegou. */
  casos++;
  {
    const {itensDaFolha}=require('./folha');
    const erros=[];
    /* (a) CASO ABRAAO: o pack de cima e do vizinho — esta reivindicado, e o
           item sem pack NAO pode herda-lo. */
    const abraao=itensDaFolha([
      'X Cortina Rolo Blackout 1,60x1,40 Persiana Bege',
      'Pack ID: 2000014610097547 SKU: BK160140BEGE',
      'Venda: 2000018016683414 Quantidade: 1',
      'Tiago Sanches Cor: Bege','Desenho do tecido: Blackout',
      'Y Cortina Rolo Blackout 1,40x1,40 Persiana Bege',
      'SKU: BK140140BEGE','Venda: 2000018999999999 Quantidade: 3',
      'Abraao Amorim Cor: Bege','Desenho do tecido: Blackout']);
    const ab=abraao.find(x=>x.sku==='BK140140BEGE')||{};
    if(ab.packId) erros.push('o item do Abraao herdou o pack do vizinho: '+ab.packId);
    /* (b) DUAS LIVRES NAO DESEMPATAM: ambiguidade nao se resolve por chute. */
    const doisLivres=itensDaFolha([
      'A descricao que transborda Cor Bege Claro -',
      'Venda: 111 Tóquio 002','Venda: 222 sobra','SKU: BK180150BEGE','Quantidade: 1']);
    if((doisLivres[0]||{}).venda)
      erros.push('escolheu uma entre duas vendas livres: '+doisLivres[0].venda);
    /* (c) O IRMAO DE PACOTE NAO GANHA VENDA: ele nao tem uma em lugar nenhum,
           entao nao ha o que reivindicar e ele segue sendo peca a mais (§5-B). */
    const pacote=itensDaFolha([
      'X Cortina Rolo Blackout 1,20x1,20 Persiana Bege',
      'Pack ID: 2000015040457349 SKU: BK120120BEGE',
      'Venda: 2000018468081338 Quantidade: 1',
      'Fabiano Pereira Cor: Bege','Desenho do tecido: Liso',
      'Y Cortina Rolo Blackout 1,40x1,40 Persiana Bege',
      'SKU: BK140140BEGE','Quantidade: 2','Cor: Bege','Desenho do tecido: Liso']);
    const irmao=pacote.find(x=>x.sku==='BK140140BEGE')||{};
    if(irmao.venda || irmao.packId || irmao.comprador)
      erros.push('o irmao de pacote deixou de ser orfao: '+JSON.stringify(
        {v:irmao.venda,p:irmao.packId,c:irmao.comprador}));
    if(erros.length){ falhas++; console.log('FALHOU  a segunda passada nao reabre o caso Abraao');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      a segunda passada nao reabre o caso Abraao');
  }

  /* ── caso 20: a licenca do pacote tem DONO UNICO, e o backfill le por ele ──
     O `pdfFecha` nasceu dentro do parse.js. O backfill_pacote.js chamava o
     `irmaosDoPacote` direto, SEM a licenca — e gravava como peca a mais o
     orfao que o upload teria retido. Ali o erro e mais caro que na tela: com
     `--baixar` ele tira do estoque uma persiana que nunca saiu da prateleira.
     Este caso trava as duas pontas: a conta em si, e que nao ha segunda copia. */
  {
    casos++;
    const FOLHA=require('./folha');
    const erros=[];
    /* Uma etiqueta, dois itens, e o de baixo e orfao: o PDF FECHA. */
    const fecha=[{packId:'111',venda:'222',sku:'A',comprador:'Fulano'},{sku:'B'}];
    if(FOLHA.etiquetasSemItem([{packId:'111',venda:'222'}], fecha).length!==0)
      erros.push('pacote de verdade foi acusado de nao fechar');
    if(FOLHA.pdfFecha([{packId:'111',venda:'222'}], fecha)!==true)
      erros.push('pdfFecha disse false num PDF que fecha');
    /* Duas etiquetas, dois itens, e o de baixo perdeu os campos: NAO fecha —
       a segunda etiqueta fica sem item, e o orfao e ela, nao peca a mais. */
    const quebra=[{packId:'111',venda:'222',sku:'A',comprador:'Fulano'},{sku:'B'}];
    const semItem=FOLHA.etiquetasSemItem(
      [{packId:'111',venda:'222'},{packId:'333',venda:'444'}], quebra);
    if(semItem.length!==1) erros.push('leitura quebrada passou como pacote: '+semItem.length+' orfa(s)');
    if(FOLHA.pdfFecha([{packId:'111',venda:'222'},{packId:'333',venda:'444'}], quebra)!==false)
      erros.push('pdfFecha disse true num PDF que nao fecha');
    /* E ninguem pode ter a sua propria copia da conta. */
    const src=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
    ['parse.js','backfill_pacote.js'].forEach(f=>{
      if(!/etiquetasSemItem/.test(src(f))) erros.push(f+' nao usa a regua do folha.js');
    });
    if(erros.length){ falhas++; console.log('FALHOU  a licenca do pacote tem dono unico');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      a licenca do pacote tem dono unico');
  }

  /* ── caso 24: O ANUNCIO DE CATALOGO — "Medida L 1,80 X A 1,50" ────────────
        Copiado linha a linha do PDF de 23/09/2026. O titulo de catalogo do ML
        tem duas coisas que o layout normal nao tem, e cada uma derrubava a
        leitura por um caminho:

          a) a medida vem com ROTULO no meio — `L 1,80 X A 1,50` —, e o regex
             antigo parava no espaco antes do `A`. Sem medida e sem a palavra
             "Persiana", a linha nem era reconhecida como titulo;
          b) o identificador do envio vem em LINHA PROPRIA, o que empurra o
             titulo para tres linhas acima do `SKU:` — fora da janela de duas.

        As duas juntas deixavam o anuncio vazio nesses volumes, e a conferencia
        3 (a que compara a medida do titulo com a do SKU) parava de acusar SEM
        AVISAR — o silencio da armadilha #10. Eram 5 em 28. */
  casos++;
  {
    const {itensDaFolha,medidaDoTitulo}=require('./folha');
    const erros=[];
    /* Os tres formatos que o ML usa para a MESMA medida. */
    [['1,80x1,50',180,150],['1,80 X 1,50',180,150],
     ['Medida L 1,80 X A 1,50',180,150],['1,00x1,00',100,100]].forEach(([txt,l,a])=>{
      const m=medidaDoTitulo(txt);
      if(!m || m.larg!==l || m.alt!==a)
        erros.push('nao leu a medida de '+JSON.stringify(txt)+': '+JSON.stringify(m));
    });
    /* E o bloco inteiro, como o PDF real o entrega. */
    const its=itensDaFolha([
      'Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'JTI4BDYZH5M4XMTGQRGEZUKA34 Cortina Rolo Blackout 1,60x1,40 Persiana Bege',
      'Venda: 2000018594751248 SKU: BK160140BEGE',
      'Biel Monteiro Quantidade: 1','Cor: Bege','Desenho do tecido: Liso',
      /* o catalogo: titulo com rotulo, identificador em linha propria, e a
         continuacao do titulo numa terceira linha */
      'Cortina Rolo Blackout Medida L 1,80 X A 1,50 Blecaute Roller Cor Bege Claro -',
      'E4M2YZZCLZMRDKXC6QUEAE7FSI',
      'Tóquio 002',
      'Venda: 2000018578029006',
      'SKU: BK180150BEGE',
      'Marcelo Da Silva Gomes',
      'Quantidade: 1','Cor: Bege claro - Tóquio 002','Desenho do tecido: Liso']);
    const t=its.find(x=>x.sku==='BK180150BEGE')||{};
    const n=its.find(x=>x.sku==='BK160140BEGE')||{};
    if(its.length!==2) erros.push('esperava 2 itens, veio '+its.length);
    if(t.larg!==180 || t.alt!==150)
      erros.push('a medida do anuncio de catalogo nao foi lida: '+t.larg+'x'+t.alt);
    /* O titulo sai INTEIRO, com a continuacao — e a tela de Bloqueados que o
       usa para a pessoa reconhecer a venda no Mercado Livre. */
    if(!/Medida L 1,80 X A 1,50/.test(t.desc||''))
      erros.push('o titulo veio truncado: '+JSON.stringify(t.desc));
    if(!/Tóquio 002/.test(t.desc||''))
      erros.push('a continuacao do titulo nao foi emendada: '+JSON.stringify(t.desc));
    /* O identificador do envio NAO e anuncio: ninguem o reconhece na tela do ML. */
    if(/E4M2YZZ/.test(t.desc||''))
      erros.push('o identificador do envio entrou no titulo: '+JSON.stringify(t.desc));
    /* E a janela larga nao pode ter roubado o titulo do vizinho de cima. */
    if(!/1,60x1,40/.test(n.desc||'') || n.larg!==160 || n.alt!==140)
      erros.push('o item normal perdeu o titulo dele: '+JSON.stringify(n.desc));
    if(/Tóquio|Roller/.test(n.desc||''))
      erros.push('o item normal herdou o titulo do vizinho: '+JSON.stringify(n.desc));
    if(erros.length){ falhas++; console.log('FALHOU  o anuncio de catalogo entrega medida e titulo inteiros');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o anuncio de catalogo entrega medida e titulo inteiros');
  }

  /* ── caso 25: AS PECAS DA CAIXA TEM DONO UNICO, E O BACKFILL SO CONHECIA
        METADE (23/09/2026) ──────────────────────────────────────────────────
     A caixa de varias persianas tem DUAS formas (§5): dois SKUs com o de baixo
     orfao, e UM SKU com `Quantidade: N` escrito nele. O commit de 16/09
     consertou os quatro portoes do fluxo ao vivo para contarem PERSIANA em vez
     de linha — e o `backfill_pacote.js` ficou para tras, varrendo so
     `irmaosDoPacote`. Resultado em producao: a NF 6986 (Silvio, `Quantidade: 2`
     de BK100100CINZA) entrou as 06:40, antes do deploy das 08:32, ficou com
     ZERO peca gravada, e o unico script que existe para consertar isso nao a
     enxergava.
     A pergunta "quais pecas vao nesta caixa?" passou a ter dono unico
     (`folha.js -> pecasDaCaixa`), e o parse e o backfill leem por ele — duas
     copias divergem no dia em que uma das formas mudar, e a que fica para tras
     e sempre a do script, que ninguem roda todo dia. */
  {
    casos++;
    const FOLHA=require('./folha');
    const erros=[];
    const f=FOLHA.pecasDaCaixa;
    if(typeof f!=='function') erros.push('folha.js nao exporta pecasDaCaixa');
    else{
      /* 1. O caso normal: uma etiqueta, uma persiana. `null`, e a tela nao muda
            em nada — card, tarja e bipe so existem acima de uma peca. */
      if(f({sku:'BK140140BEGE',qtd:1},[])!==null)
        erros.push('venda comum virou caixa de varias');
      if(f({sku:'BK140140BEGE'},[])!==null)
        erros.push('item sem qtd lida virou caixa de varias');
      /* 2. A forma do Silvio: UM SKU, `Quantidade: 2`. Uma linha e DUAS
            persianas — contar `length` aqui foi o defeito da NF 6490. */
      const so=f({sku:'BK100100CINZA',qtd:2,cor:'Cinza',desc:'Rolo'},[]);
      if(!so || so.length!==1 || so[0].qtd!==2 || so[0].sku!=='BK100100CINZA')
        erros.push('1 SKU com Quantidade 2 nao virou caixa de varias: '+JSON.stringify(so));
      /* 3. A forma do Fabiano: dois SKUs, o de baixo orfao. O pai entra
            primeiro, e a quantidade de cada um e respeitada. */
      const irm=f({sku:'BK120120BEGE',qtd:1},[{sku:'BK140140BEGE',qtd:2}]);
      if(!irm || irm.length!==2 || irm[0].sku!=='BK120120BEGE' || irm[1].qtd!==2)
        erros.push('o pacote de 2 SKUs saiu errado: '+JSON.stringify(irm));
      /* 4. As duas formas juntas: pai com 2 unidades E um irmao. A soma e 3. */
      const dois=f({sku:'A',qtd:2},[{sku:'B',qtd:1}]);
      if(!dois || dois.reduce((s,i)=>s+i.qtd,0)!==3)
        erros.push('pai com qtd>1 e irmao nao somou 3: '+JSON.stringify(dois));
      /* 5. Sem item casado nao ha caixa — nao se inventa peca sem bloco. */
      if(f(null,[{sku:'B',qtd:2}])!==null) erros.push('inventou caixa sem item pai');
    }
    /* E ninguem pode ter a sua propria copia da conta — e a mesma trava do
       caso 20, agora sobre a pergunta que o backfill errava. */
    const src=x=>fs.readFileSync(path.join(__dirname,x),'utf8');
    ['parse.js','backfill_pacote.js'].forEach(x=>{
      if(!/pecasDaCaixa/.test(src(x))) erros.push(x+' nao usa a regua do folha.js');
    });
    if(erros.length){ falhas++; console.log('FALHOU  as pecas da caixa tem dono unico, nas DUAS formas');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      as pecas da caixa tem dono unico, nas DUAS formas');
  }

  /* ── caso 26: O PACK QUE FICOU ACIMA DO SKU, COM A VENDA EMBAIXO (29/10/2026)
        Copiado linha a linha do PDF real de 29/10/2026 (NF 8827 e 8828). O
        titulo "Tóquio 004 - Cinza Com Acabamento Branco" quebra em duas, e o
        Pack ID fica numa linha SO DELE, acima do `SKU:`. A venda vem embaixo,
        entao o item se identificava "sozinho" pela venda — e a segunda passada
        nem olhava. Mas a ETIQUETA desse tipo de venda traz so o pack: sem ele
        a folha e a etiqueta nao tinham numero em comum, e as duas vendas
        cairam em "venda na folha sem etiqueta" com a etiqueta dentro do PDF.
        Caderno: casos/2026-10-29-nf-8828.json. */
  casos++;
  {
    const {itensDaFolha}=require('./folha');
    const erros=[];
    const its=itensDaFolha([
      'Despachem as suas vendas o quanto antes.','Identifiicação Produtos',
      'JF6EK6AUTNOSHJQNXPPFT2UVOY Cortina Rolô Blackout 1,60x1,60 Quarto Bege',
      'Pack ID: 2000015739279681 SKU: BK160160BEGE',
      'Venda: 2000019206213048 Quantidade: 1',
      'Daniela Souza Siqueira Cor: Bege','Desenho do tecido: Liso',
      'VJ64D2VYLVPJFFDWBCHEGWYMW4 Cortina Rolo Blackout Medida L 1,80 X A 1,50 Blecaute Roller Cor Tóquio 004 - Cinza',
      'Com Acabamento Branco',
      'Pack ID: 2000015735133241',
      'SKU: BK180150CINZA',
      'Venda: 2000019201782254',
      'Quantidade: 1','Fabiana Taborda','Cor: Tóquio 004 - Cinza com acabamento branco','Desenho do tecido: Liso',
      'RIGBPY2O4FO77FYOWMYOJAWPQU Cortina Rolô Blackout 1,30x1,30 Quarto 0% Luz Persiana Cinza',
      'Venda: 2000019185354834 SKU: BK130130CINZA',
      'Maria Eduarda Costa Quantidade: 1','Cor: Cinza','Desenho do tecido: Liso']);
    const t=its.find(x=>x.sku==='BK180150CINZA')||{};
    const viz=its.find(x=>x.sku==='BK160160BEGE')||{};
    const sem=its.find(x=>x.sku==='BK130130CINZA')||{};
    if(its.length!==3) erros.push('esperava 3 itens, veio '+its.length);
    if(t.packId!=='2000015735133241') erros.push('nao recuperou o pack de cima: '+JSON.stringify(t.packId));
    if(t.venda!=='2000019201782254') erros.push('perdeu a venda de baixo: '+JSON.stringify(t.venda));
    if(viz.packId!=='2000015739279681') erros.push('o vizinho de cima mudou de pack: '+viz.packId);
    /* A venda sem pack de verdade (o ML nao deu pack) continua sem pack: o
       pack do item de cima esta FORA da janela dela, e alem disso reivindicado. */
    if(sem.packId) erros.push('a venda sem pack ganhou um: '+sem.packId);
    /* As guardas de sempre: dois packs livres na janela nao desempatam, e o
       pack que o vizinho ja pegou nao e oferecido. */
    const dois=itensDaFolha([
      'A descricao que transborda Cor Tóquio 004 - Cinza','Pack ID: 111','Pack ID: 222',
      'SKU: BK180150CINZA','Venda: 999','Quantidade: 1']);
    if((dois[0]||{}).packId) erros.push('escolheu um entre dois packs livres: '+dois[0].packId);
    const dono=itensDaFolha([
      'X Cortina Rolo Blackout 1,60x1,40 Persiana Bege',
      'Pack ID: 333 SKU: BK160140BEGE','Venda: 444 Quantidade: 1',
      'Pack ID: 333',
      'SKU: BK180150CINZA','Venda: 555','Quantidade: 1']);
    if((dono[1]||{}).packId) erros.push('pegou o pack que o vizinho ja tinha: '+dono[1].packId);
    if(erros.length){ falhas++; console.log('FALHOU  o pack acima do SKU volta pro item que ja tinha a venda');
      erros.forEach(e=>console.log('        '+e)); }
    else console.log('ok      o pack acima do SKU volta pro item que ja tinha a venda');
  }

  /* ── A ETIQUETA SO COM "Envio:" (12/11/2026, NFs 9718 a 9744) ───────────
     O ML mandou etiqueta sem Pack ID e sem Venda: no lugar, "Envio: 485023
     18254". O PDF real esta no caderno (casos/2026-11-12-nf-9738.json); aqui
     ficam as bordas que ele nao tem. */
  casos++;
  {
    const F=require('./folha');
    const {envioDaEtiqueta}=require('./parse');
    const erros=[];
    if(F.tipoDaPagina('Envio: 485023 18254\nDespachar: quinta 12/nov\nNF: 9738')!=='label')
      erros.push('a pagina so com "Envio:" nao foi lida como etiqueta');
    if(F.tipoDaPagina('Despachar: quinta 12/nov\nNF: 9738')!=='other')
      erros.push('pagina sem pack, venda nem envio virou etiqueta');
    if(envioDaEtiqueta(['Envio: 485023 18254','Despachar: quinta 12/nov','485023 18254'])!=='48502318254')
      erros.push('nao leu o numero do envio da etiqueta');
    if(envioDaEtiqueta(['Envio: 485023 18254'])!=='48502318254')
      erros.push('sem a linha so de digitos, nao leu o numero da linha "Envio:"');
    const linhas=[
      'AAA111 Cortina Rolo Blackout 1,50x1,50 Persiana Branco',
      'Pack ID: 2000015985224319 SKU: BK150150BRANCO','Venda: 2000019474843354 Quantidade: 1',
      'Vanessa Lins Cor: Branco','Desenho do tecido: Liso',
      'BBB222 Cortina Rolo Blackout 1,50x1,50 Persiana Branco',
      'Envio: 48491219717 SKU: BK150150BRANCO','Silvia Souza Quantidade: 1','Cor: Branco','Desenho do tecido: Liso',
      'CCC333 Cortina Rolo Blackout Medida L 1,80 X A 1,50 Blecaute Roller Cor Bege Claro -',
      'Tóquio 002','Envio: 48495222827','SKU: BK180150BEGE','Jucelaine Sebold','Quantidade: 1',
      'Cor: Bege claro - Tóquio 002','Desenho do tecido: Liso',
      /* o pacote de varios produtos neste formato: o segundo item nao tem
         envio nem comprador — e irmao do de cima, como sempre */
      'DDD444 Cortina Rolo Blackout 1,40x1,40 Persiana Cinza',
      'Envio: 48400000001 SKU: BK140140CINZA','Pedro Alves Quantidade: 1','Cor: Cinza','Desenho do tecido: Liso',
      'Cortina Rolo Blackout 1,30x1,30 Persiana Cinza','SKU: BK130130CINZA','Quantidade: 2','Cor: Cinza','Desenho do tecido: Liso'];
    const its=F.itensDaFolha(linhas);
    const [a,b,c,d,e]=its;
    if(its.length!==5) erros.push('esperava 5 itens, veio '+its.length);
    if((b||{}).envio!=='48491219717') erros.push('nao leu o envio da linha do SKU: '+JSON.stringify((b||{}).envio));
    if((c||{}).envio!=='48495222827') erros.push('nao recuperou o envio que subiu acima do SKU: '+JSON.stringify((c||{}).envio));
    if((c||{}).venda || (c||{}).packId) erros.push('o item do envio pegou venda ou pack do vizinho');
    if((b||{}).comprador!=='Silvia Souza') erros.push('perdeu o comprador do item do envio: '+JSON.stringify((b||{}).comprador));
    /* A folha crua: cada venda do formato novo e uma caixa de 1, e a de cima
       continua com 1 (antes ela levava as de baixo: NF 9700 gravou 7). */
    const cr=F.pecasCruas(linhas, its);
    if(!cr.get(a) || cr.get(a).total!==1) erros.push('a caixa de cima levou as de baixo: '+(cr.get(a)||{}).total);
    if(!cr.get(b) || cr.get(b).total!==1) erros.push('a venda do envio nao abriu caixa na folha crua');
    if(!cr.get(c) || cr.get(c).total!==1) erros.push('a venda do envio que subiu nao abriu caixa na folha crua');
    if(!cr.get(d) || cr.get(d).total!==3) erros.push('o pacote do envio nao contou o irmao: '+(cr.get(d)||{}).total);
    const g=F.irmaosDoPacote(its);
    if(g.length!==1 || g[0].pai!==d || g[0].irmaos[0]!==e) erros.push('o irmao do pacote nao ficou com o item do envio de cima');
    /* Dois envios livres acima do SKU nao desempatam. */
    const dois=F.itensDaFolha(['Titulo longo 1,80 X A 1,50 Tóquio','Envio: 111111111111','Envio: 222222222222','SKU: BK180150BEGE','Quantidade: 1']);
    if((dois[0]||{}).envio) erros.push('escolheu um entre dois envios livres: '+dois[0].envio);
    /* A auditoria acha o volume pelo envio, so quando ele nao tem pack nem venda. */
    if(F.itemDaFolha({envio:'48491219717'},its)!==b) erros.push('itemDaFolha nao achou o volume pelo envio');
    if(F.itemDaFolha({venda:'999',envio:'48491219717'},its)) erros.push('itemDaFolha usou o envio num volume que tem venda');
    if(erros.length){ falhas++; console.log('FALHOU  a etiqueta so com "Envio:" vira volume, com a sua caixa');
      erros.forEach(x=>console.log('        '+x)); }
    else console.log('ok      a etiqueta so com "Envio:" vira volume, com a sua caixa');
  }

  /* ── A NOTA DA ETIQUETA SEM "NF:" (12/11/2026, R-CONF-07) ─────────────────
     A etiqueta da rota JADLOG nao traz a linha "NF:", e a nota dela e a pagina
     seguinte do PDF. Antes, sem conferir nada. Agora: o numero dessa nota nao
     pode ser a NF lida noutra etiqueta, e a UF da nota tem que bater com o
     estado da "Cidade de destino". Nome do destinatario NAO retem: em 85 notas
     reais, 27 estavam em nome de parente, empresa ou condominio. O PDF aqui
     segue a ordem do real: etiqueta, nota, etiqueta, nota... */
  casos++;
  {
    const etq=(o)=>['lucas desiderio lucas des #136721278','Rua Jussara 1250 Tamboré',
      'Pack ID: '+o.pack,'Despachar: quinta 12/nov','XSP1','484901 '+o.pack.slice(-5),'JADLOG']
      .concat(o.nf?['SEX 13/11/2026 NF: '+o.nf]:[])
      .concat([o.comprador,'(APELIDO)','Endereço: Rua X 1,'])
      .concat(o.cidade?['Cidade de destino: '+o.cidade]:[]).concat(['Complemento: casa']);
    const danfe=(o)=>['1 - Saida Chave de acesso','3526114011947700010555002000000'+o.nf+'1',
      'Número '+o.nf+'/Serie 2','Remetente: LUCAS','CNPJ: 40119477000105 INSCRIÇÃO ESTADUAL: 1 UF: SP',
      'DESTINATARIO: '+(o.dest||'Cliente Qualquer'),'UF: '+o.uf,'DANFE SIMPLIFICADO'];
    const V=[
      {pack:'2000015000000101', sku:'BK160160BEGE', comprador:'Ana Lima', cidade:'Campinas, São Paulo', nota:{nf:'101',uf:'SP',dest:'Empresa Ltda'}},
      {pack:'2000015000000102', sku:'BK150150BEGE', comprador:'Beto Reis', cidade:'Salvador, Bahia', nota:{nf:'102',uf:'SP'}},
      {pack:'2000015000000103', sku:'BK140140BEGE', comprador:'Caio Melo', cidade:'Niterói, Rio de', cidade2:'Janeiro', nota:{nf:'104',uf:'RJ'}},
      {pack:'2000015000000104', sku:'BK130130BEGE', comprador:'Dora Paz', nf:'104', cidade:'Niterói, Rio de Janeiro', nota:{nf:'105',uf:'RJ'}},
      {pack:'2000015000000105', sku:'BK120120BEGE', comprador:'Eva Luz', cidade:null, nota:{nf:'106',uf:'RJ'}},
      {pack:'2000015000000106', sku:'BK100100BEGE', comprador:'Fabio Sa', nf:'107', cidade:'Recife, Pernambuco', nota:{nf:'107',uf:'SP'}},
      {pack:'2000015000000107', sku:'BK180150BEGE', comprador:'Gil Rosa', cidade:'Belém, Pará', nota:{nf:'108',uf:'PA'}}];
    const d=await PDFDocument.create(), f=await d.embedFont(StandardFonts.Helvetica);
    const pag=ls=>{ const pg=d.addPage([595,842]); let y=800; for(const l of ls){ pg.drawText(l.replace(/[^\x20-\xff]/g,'?'),{x:30,y,size:9,font:f}); y-=14; } };
    for(const v of V){
      const e=etq(v); if(v.cidade2){ const k=e.findIndex(l=>/^Cidade/.test(l)); e.splice(k+1,0,v.cidade2); }
      pag(e); pag(danfe(v.nota));
    }
    pag(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos'].concat(
      V.map(v=>['X'+v.pack.slice(-3)+'ABC Cortina Rolo Blackout '+v.sku.slice(2,3)+','+v.sku.slice(3,5)+'x'+v.sku.slice(5,6)+','+v.sku.slice(6,8)+' Persiana Bege','Pack ID: '+v.pack+' SKU: '+v.sku,
        'Venda: 20000190'+v.pack.slice(-8)+' Quantidade: 1',v.comprador+' Cor: Bege','Desenho do tecido: Liso']).reduce((a,b)=>a.concat(b),[])));
    const os_=await parsePdf(new Uint8Array(await d.save()));
    const por=k=>os_.find(o=>o.packId===k)||{};
    const erros=[];
    const a=por('2000015000000101'), b=por('2000015000000102'), c=por('2000015000000103'),
          dd=por('2000015000000104'), e=por('2000015000000105'), g=por('2000015000000106'), h=por('2000015000000107');
    if(a.conflito) erros.push('UF igual com nome diferente reteve: '+a.conflito);
    if(a.nf!=='101') erros.push('a nota conferida nao gravou a NF: '+JSON.stringify(a.nf));
    if(a.danfePage==null) erros.push('a nota conferida nao foi ligada a etiqueta');
    if(!/SP.*BA/.test(b.conflito||'')) erros.push('UF diferente (BA × SP) nao reteve: '+JSON.stringify(b.conflito));
    if(b.danfePage!=null || b.nf) erros.push('a nota de UF diferente continuou ligada: nf '+b.nf+', pagina '+b.danfePage);
    if(!/104/.test(c.conflito||'')) erros.push('a nota que e de outra etiqueta (NF 104) nao reteve: '+JSON.stringify(c.conflito));
    if(c.danfePage!=null || c.nf) erros.push('a nota de outra etiqueta continuou ligada: nf '+c.nf);
    if(dd.conflito || dd.nf!=='104' || dd.danfePage==null) erros.push('a etiqueta com "NF:" mudou: '+JSON.stringify({c:dd.conflito,nf:dd.nf,p:dd.danfePage}));
    if(e.conflito) erros.push('estado ilegivel na etiqueta votou: '+e.conflito);
    if(e.nf!=='106') erros.push('com o estado ilegivel e a nota livre, a NF nao foi gravada: '+JSON.stringify(e.nf));
    if(g.conflito) erros.push('a etiqueta com "NF:" passou a conferir UF: '+g.conflito);
    if(h.conflito || h.nf!=='108') erros.push('Pará (o estado curto) nao casou com PA: '+JSON.stringify({c:h.conflito,nf:h.nf}));
    /* ③ REVISAO: a pagina seguinte que e a CONTINUACAO de uma nota ja ligada a
       outra etiqueta nao e nota desta caixa (R-PDF-04), nem a nota cujo numero
       outra etiqueta sem "NF:" ja pegou. */
    {
      const d2=await PDFDocument.create(), f2=await d2.embedFont(StandardFonts.Helvetica);
      const pg2=ls=>{ const pg=d2.addPage([595,842]); let y=800; for(const l of ls){ pg.drawText(l.replace(/[^\x20-\xff]/g,'?'),{x:30,y,size:9,font:f2}); y-=14; } };
      const A={pack:'2000015000000201', sku:'BK160160BEGE', comprador:'Ana Lima', cidade:'Campinas, São Paulo'};
      const B={pack:'2000015000000202', sku:'BK150150BEGE', comprador:'Beto Reis', cidade:'Salvador, Bahia'};
      const C={pack:'2000015000000203', sku:'BK140140BEGE', comprador:'Caio Melo', cidade:'Santos, São Paulo'};
      pg2(etq(A)); pg2(danfe({nf:'301',uf:'SP'}));
      pg2(etq(B)); pg2(['DANFE continuação','Número 301/Serie 2','Folha 2']);   // a continuacao da 301, sem destinatario
      pg2(danfe({nf:'302',uf:'BA'}));
      pg2(etq(C)); pg2(['1 - Saida Chave de acesso','Número 301/Serie 2','DESTINATARIO: Outro','UF: SP']); // a 301 de novo
      pg2(['Despachem as suas vendas o quanto antes.','Identifiicação Produtos'].concat(
        [A,B,C].map(v=>['X'+v.pack.slice(-3)+'ABC Cortina Rolo Blackout '+v.sku.slice(2,3)+','+v.sku.slice(3,5)+'x'+v.sku.slice(5,6)+','+v.sku.slice(6,8)+' Persiana Bege','Pack ID: '+v.pack+' SKU: '+v.sku,
          'Venda: 20000190'+v.pack.slice(-8)+' Quantidade: 1',v.comprador+' Cor: Bege','Desenho do tecido: Liso']).reduce((x,y)=>x.concat(y),[])));
      const o2=await parsePdf(new Uint8Array(await d2.save()));
      const q=k=>o2.find(o=>o.packId===k)||{};
      if(q(A.pack).nf!=='301' || q(A.pack).conflito) erros.push('a primeira etiqueta perdeu a sua nota: '+JSON.stringify({nf:q(A.pack).nf,c:q(A.pack).conflito}));
      if(q(B.pack).nf==='301' || q(B.pack).danfePage!=null) erros.push('a continuacao da nota de outra caixa foi ligada: nf '+q(B.pack).nf+', pagina '+q(B.pack).danfePage);
      if(!q(B.pack).conflito) erros.push('a continuacao da nota de outra caixa nao reteve');
      /* ③ REVISAO r3: a via repetida da 301 depois da etiqueta de OUTRO cliente
         do mesmo estado (Caio, de Santos; a 301 e da Ana, de Campinas) nao pode
         ligar — o nome da nota nao separa os dois. Fica retida, sem a nota. */
      if(q(C.pack).nf==='301' || !q(C.pack).conflito || q(C.pack).danfePage!=null) erros.push('a via repetida da nota de outro cliente foi ligada: '+JSON.stringify({nf:q(C.pack).nf,c:q(C.pack).conflito}));
      if(!/outra folha ou outra via da nota 301/.test(q(B.pack).conflito||'')) erros.push('a continuacao nao disse o que e: '+JSON.stringify(q(B.pack).conflito));
      /* a UF lida tem que ser uma UF, e na mesma linha */
      const F=require('./folha');
      if(F.ufDaNota('DESTINATARIO: Fulano\nUF:\nIE: 123')!==null) erros.push('"UF:" vazio leu a linha de baixo: '+F.ufDaNota('DESTINATARIO: Fulano\nUF:\nIE: 123'));
      if(F.ufDaNota('DESTINATARIO: Fulano\nUF: XX')!==null) erros.push('aceitou uma UF que nao existe');
      if(F.ufDaNota('DESTINATARIO: Fulano\nUF: go')!=='GO') erros.push('nao leu a UF em minuscula');
    }
    if(erros.length){ falhas++; console.log('FALHOU  a nota da etiqueta sem "NF:" e conferida pela UF e pelo numero');
      erros.forEach(x=>console.log('        '+x)); }
    else console.log('ok      a nota da etiqueta sem "NF:" e conferida pela UF e pelo numero');
  }

  try{ fs.rmSync(tmp,{recursive:true,force:true}); }catch(e){}
  console.log('');
  console.log(falhas? (falhas+' de '+casos+' FALHARAM') : ('todos os '+casos+' casos passaram'));
  process.exit(falhas?1:0);
})();
