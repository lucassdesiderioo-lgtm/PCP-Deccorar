const {VENCE_HOJE,ORDEM_BIPE,ATRASADA,ORIGEM}=require('./fila_dia');
const {ehColeta,COLETA,AGENCIA}=require('./carga');
const BAIXA=require('./baixa_dominio');
const QUEM=require('./quem');
module.exports=function(app,db){
  /* SEM LOGIN NADA GRAVA (QUEM-FEZ-E-REVISAO fase 7, 05/11/2026): toda escrita
     registrada neste modulo passa pelo quem.js antes do handler — a de amanha
     tambem. */
  app = QUEM.portao(app);

  /* QUEM FEZ (QUEM-FEZ-E-REVISAO fase 3, 05/11/2026): as colunas do id moram no
     exp_route, o dono do `lote`; o ALTER guardado fica aqui tambem porque e
     esta rota que grava nelas, e um banco que subiu sem o exp_route (um
     teste, um script) estouraria na primeira impressao. */
  try{ db.exec('ALTER TABLE lote ADD COLUMN impresso_por_id INTEGER'); }catch(e){}
  /* a coleta da caixa (HORARIOS-DE-COLETA); o bipe ordena por ela desde a
     COLETA-EM-SEQUENCIA — o ALTER guardado, como o de cima */
  try{ db.exec('ALTER TABLE lote ADD COLUMN horario_id INTEGER'); }catch(e){}
  try{ db.exec('ALTER TABLE lote_item ADD COLUMN conferido_por_id INTEGER'); }catch(e){}
  /* A coluna `baixado_em` (e a virada, uma vez so) e do baixa_dominio. O
     exp_route ja chama no boot; chamar aqui tambem e o modulo nao depender da
     ordem de `require` — carregado sozinho, num script ou num teste, a baixa
     bateria numa coluna que nao existe (§10, o `config` do acesso.js). */
  BAIXA.garantirSchema(db);
  /* A trava da 201 (fase 3) le colunas e a tabela do trava_dominio: o modulo
     garante o schema para subir sozinho, como a baixa. */
  require('./trava_dominio').garantirSchema(db);
  /* O bipe ordena pela coleta de hoje (COLETA-EM-SEQUENCIA): a tabela dos
     horários tem de existir mesmo com este módulo subindo sozinho. */
  require('./coleta_horario').garantirSchema(db);
  const pecasDaCaixa=require('./pecas_caixa')(db);
  app.get('/api/proximo/:sku',(req,res)=>{
    const sku=(req.params.sku||'').trim().toUpperCase();
    /* O FILTRO DA TELA: Todas / Agencia / Coleta (§8-B). A Etiqueta de Venda
       mostra as duas listas lado a lado e o operador escolhe em qual esta
       trabalhando — o caminhao da coleta chega numa hora, o carro da agencia
       sai em outra. Com o filtro, o bipe pega a venda mais urgente DAQUELA
       lista, e nao a mais urgente do SKU em geral; sem filtro (Todas) e o
       comportamento de sempre. A regua de "isto e coleta?" e a do carga.js. */
    const modo=String((req.query&&req.query.modo)||'').toLowerCase();
    /* Com o modo teste ligado o bipe so acha venda de TESTE: a de verdade nao
       pode ser impressa nele (BAIXA.travaTeste). */
    const FM = (modo==='coleta' ? ' AND '+COLETA() : (modo==='agencia' ? ' AND '+AGENCIA() : ''))
      + (BAIXA.emTeste(db) ? ' AND COALESCE(teste,0)=1' : '');
    /* O QUE A PECA E, nao so o codigo dela. O leitor de codigo de barras le a
       ETIQUETA, nunca a persiana: se a peca dentro da caixa nao for o que a
       etiqueta diz, nenhum bipe no mundo percebe. Estas quatro informacoes sao
       a unica conferencia possivel contra isso — o operador olha a peca e olha
       a tela. Vem das colunas de `skus` (§7), nunca do texto do codigo. */
    const s=db.prepare(`SELECT s.codigo,s.estoque,s.largura_cm,s.altura_cm,
        COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome, COALESCE(t.nome,s.tecido_codigo) tecido_nome,
        m.nome modelo_nome, COALESCE(m.exige_medida,1) exige_medida,
        COALESCE(m.sob_medida,0) sob_medida
      FROM skus s
      LEFT JOIN cor c ON c.codigo=s.cor_codigo
      LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
      LEFT JOIN modelo m ON m.id=s.modelo_id
      WHERE s.codigo=?`).get(sku);
    if(!s) return res.json({cadastrado:false});
    /* MESMA REGUA DA LISTA "Faltam imprimir" (fila_dia.js): o que manda e a
       data de despacho da etiqueta, nao o dia em que o PDF entrou. Se estas
       consultas filtrassem por `data` enquanto a lista filtra por prazo, a tela
       cobraria um volume que o bipe nao acha — e o operador bipa um codigo que
       a propria tela diz que existe. */
    const total=db.prepare(`SELECT COUNT(*) c FROM lote WHERE codigo=? AND `+VENCE_HOJE+FM).get(sku).c;
    const pend=db.prepare(`SELECT COUNT(*) c FROM lote WHERE codigo=? AND estagio='pendente' AND `+VENCE_HOJE+FM).get(sku).c;
    /* Quantas vendas desse SKU ainda vao vencer. Elas nao entram no `pendentes`
       (que e a cobranca do dia) mas precisam ser contadas, porque sao o trabalho
       que da pra adiantar quando sobra peca na prateleira. */
    const fut=db.prepare(`SELECT COUNT(*) c FROM lote
      WHERE codigo=? AND estagio='pendente' AND despachar_em IS NOT NULL
        AND despachar_em>date('now','localtime')`+FM).get(sku).c;
    /* O PROXIMO VOLUME E O MAIS URGENTE — E VENDA FUTURA TAMBEM E VOLUME.
       A busca nao filtra por prazo: quem decide e a ordem. Sem data e vencido
       vem primeiro, depois hoje, e so entao o futuro. Assim o operador nunca
       adianta uma venda de setembro enquanto existe uma atrasada do mesmo SKU
       esperando — e, esgotadas as do dia, o bipe segue trabalhando em vez de
       dizer que nao ha nada.
       O que impede adiantar o que nao pode e a trava de estoque, que ja existe
       logo abaixo: sem peca na prateleira nada e impresso. E exatamente a regra
       "so se tiver estoque disponivel". */
    /* A COLETA MAIS CEDO PRIMEIRO (COLETA-EM-SEQUENCIA, R-SEQ-02): dentro da
       mesma data, a venda da 1ª coleta de hoje vem antes da 2ª, depois a coleta
       sem horário marcado, e a agência por último. A data continua mandando
       antes (o atrasado e o sem data na frente; o futuro no fim). */
    /* A ATRASADA ANTES DE TUDO (COLETA-ATRASADAS-NA-201, decisão B, 21/12/2026):
       a mesma régua da tela (`fila_dia.ATRASADA`), inclusive a venda de coleta
       de dia anterior sem data, que antes ia para o fim. */
    const ant=require('./prioridade_dia').saidaAnterior(db);
    const p=db.prepare(`SELECT id,codigo,cor,buyer,city,nf,packId,venda,envio,despachar_em,modalidade,horario_id,data,
        CASE WHEN ${ATRASADA('',ant)} THEN 1 ELSE 0 END atrasada, ${ORIGEM('')} origem
      FROM lote WHERE codigo=? AND estagio='pendente'`+FM+`
      ORDER BY `+ORDEM_BIPE('',ant)+` LIMIT 1`).get(sku);
    /* Quando o filtro nao acha nada, a tela precisa saber se e porque NAO HA
       venda desse SKU ou porque ha, mas na OUTRA lista — sao dois avisos
       diferentes ("nenhuma de coleta; tem 3 na agencia" x "SKU nao esta no
       lote"). */
    const outra = (!p && FM) ? db.prepare(`SELECT COUNT(*) c FROM lote WHERE codigo=? AND estagio='pendente'`).get(sku).c : 0;
    const hoje=db.prepare("SELECT date('now','localtime') d").get().d;
    /* Adiantado = tem prazo, e o prazo e depois de hoje. A tela usa isto pra
       avisar que a entrega nao e do dia — sem isso o operador nao teria como
       distinguir, e uma venda de setembro pareceria urgente. */
    const adiantado = !!(p && p.despachar_em && p.despachar_em>hoje);
    /* Medida so entra quando o modelo cobra medida — acessorio nao tem, e
       exibir "null x null" ensinaria o operador a ignorar a linha inteira. */
    const peca={
      medida:(s.exige_medida && s.largura_cm && s.altura_cm)?(s.largura_cm+' × '+s.altura_cm):null,
      cor:s.cor_nome||null, tecido:s.tecido_nome||null, modelo:s.modelo_nome||null
    };
    /* A tela precisa saber que e sob medida para nao anunciar "Estoque: 0"
       como se fosse falta. Zero ali e o normal, nao um alarme — e um numero
       que aparece como problema todo dia ensina a equipe a ignora-lo. */
    /* COLETA: a etiqueta sai igual, mas a caixa vai pro canto reservado e NAO
       pro carro — o caminhao do Mercado Livre vem buscar. A tela precisa dizer
       isso ANTES de imprimir, porque e quem cola a etiqueta que decide onde a
       caixa vai parar. Regua unica em carga.js. */
    const coleta = ehColeta(p);
    /* ESTA CAIXA LEVA MAIS DE UMA PERSIANA? (§5-B)
       Quando leva, a tela NAO pode imprimir direto: quem cola a etiqueta tem
       que bipar cada SKU que entra na caixa. O leitor le a etiqueta, nunca a
       persiana (§4) — e aqui sao varias persianas atras de uma etiqueta so, que
       e o lugar em que mandar a peca errada fica mais facil, nao mais dificil.
       A peca de cada item vem junto, das colunas de `skus`: e o que a bancada
       compara com o que tem na mao antes de bipar. */
    const itens = p ? db.prepare(`SELECT i.id,i.codigo,i.qtd,i.conferido_em,COALESCE(i.conferidos,0) conferidos,
        s.largura_cm,s.altura_cm, COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome,
        COALESCE(t.nome,s.tecido_codigo) tecido_nome, m.nome modelo_nome,
        COALESCE(m.exige_medida,1) exige_medida
      FROM lote_item i
      LEFT JOIN skus s ON s.codigo=UPPER(i.codigo)
      LEFT JOIN cor c ON c.codigo=s.cor_codigo
      LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
      LEFT JOIN modelo m ON m.id=s.modelo_id
      WHERE i.lote_id=? ORDER BY i.id`).all(p.id) : [];
    /* O LIVRE, e nao o saldo (CONFERENCIA-E-BAIXA, fase 2-A): a peca que ja esta
       numa caixa etiquetada continua no saldo ate a conferencia, e a tela que
       mostrasse o saldo deixaria bipar o que o servidor vai recusar. */
    /* A trava vai junto (R-TRV-01): a tela avisa no bipe, antes de oferecer o
       "Imprimir" que o servidor vai recusar. */
    let trava=null; try{ const t=require('./trava_dominio').travada(db); trava={n:t.n, esquecidas:(t.esquecidas||[]).length}; }catch(e){}
    /* A TRAVA DE ENTREGA vai junto quando a venda é do dia seguinte: a tela diz
       "Não imprimi" no bipe, sem oferecer o "Imprimir" que o servidor recusa. */
    let trava_entrega=null;
    if(p && p.despachar_em && p.despachar_em>hoje){
      try{ const TD=require('./trava_dominio'), te=TD.travaEntrega(db);
        if(te.travada) trava_entrega={travada:true, n:te.n, frase:TD.fraseEntrega(te), destinos:te.destinos}; }catch(e){}
    }
    /* FORA DA VEZ (R-SEQ-02): a venda é de uma coleta de hoje que não é a da vez,
       e a da vez ainda tem o que imprimir. Só avisa: imprime igual. */
    let fora_da_vez=null;
    if(p && p.horario_id && !p.atrasada && !(p.despachar_em && p.despachar_em>hoje)){
      try{ const B=require('./coleta_horario').blocos(db); const v=B.coletas.find(c=>c.da_vez);
        if(v && v.id!==p.horario_id && v.por_imprimir>0 && B.coletas.some(c=>c.id===p.horario_id))
          fora_da_vez={coleta:v.inicio+'–'+v.fim, faltam:v.por_imprimir}; }catch(e){}
    }
    /* A ATRASADA DIZ DE ONDE VEIO: quem bipa confere no Mercado Livre se ela
       ainda não saiu por fora (o aviso da decisão B). Só avisa: imprime igual. */
    let atrasada=null;
    /* só na COLETA: a agência fica como estava (decisão do dono), sem aviso novo */
    if(p && p.atrasada && ehColeta(p)){ try{ const o=require('./coleta_horario').rotuloOrigem(db,{origem:p.origem,subiu:p.data,subiu_ate:p.data});
      atrasada={rotulo:o.rotulo, sub:o.sub, tipo:o.tipo}; }catch(e){ atrasada={rotulo:'venda atrasada', sub:'', tipo:''}; } }
    if(p){ delete p.atrasada; delete p.origem; delete p.data; }
    let coleta_da_venda=null;
    if(p && p.horario_id){ try{ const h=db.prepare("SELECT inicio,fim,ordem,data FROM saida_horario WHERE id=? AND removido_em IS NULL").get(p.horario_id);
      if(h && h.data===hoje) coleta_da_venda={ordem:h.ordem, inicio:h.inicio, fim:h.fim}; }catch(e){} }
    res.json({trava,trava_entrega,fora_da_vez,atrasada,coleta_da_venda,cadastrado:true,estoque:s.sob_medida?s.estoque:BAIXA.disponivel(db,s.codigo),total,pendentes:pend,futuros:fut,
              pedido:p||null,peca,sob_medida:!!s.sob_medida,adiantado,coleta,
              /* SOBMEDIDA-VENDA-ML fase 1: o pedido do sob medida ligado a esta
                 venda (ou o motivo de nao haver). So mostra; nao trava. */
              pedido_sm:(s.sob_medida&&p)?require('./sobmedida_venda').pedidoDoVolume(p,db):null,
              /* ⚠️ O CRITERIO E PERSIANA, NAO LINHA. Uma caixa com 2 unidades do
                 MESMO SKU tem UMA linha em `lote_item` — com `itens.length>1`
                 ela devolvia lista vazia, a tela seguia o fluxo normal, imprimia
                 e baixava uma persiana de duas. Foi a NF 6490.
                 Lista vazia continua sendo o caso normal (uma etiqueta, uma
                 persiana), e ai a tela nao muda em nada. */
              itens: itens.reduce((s,i)=>s+Math.max(1,i.qtd||1),0)>1 ? itens : [],
              modo:(modo==='coleta'||modo==='agencia')?modo:'todas', na_outra_lista:outra});
  });

  /* O BIPE DE CADA PECA DA CAIXA, ANTES DE IMPRIMIR (§5-B).
     Um bipe por LINHA de item, nao por unidade: duas persianas iguais tem a
     mesma etiqueta de SKU, e bipar o mesmo codigo duas vezes nao prova nada a
     mais. A quantidade a tela mostra ao lado, pra conferir na mao.

     ⚠️ AQUI A LISTA APARECE, e nao e contradicao com a conferencia cega do
     carregamento (§5). La a caixa ja esta fechada e o bipe confere o que
     entrou; aqui a caixa esta sendo MONTADA, e sem a lista a bancada nao sabe
     o que buscar na prateleira. E roteiro de separacao, como a "Faltam
     imprimir" — esconder viraria adivinhacao, nao rigor. O que o sistema nao
     faz e dar a peca por conferida sem o bipe. */
  app.post('/api/lote/conferir',(req,res)=>{
    const q=QUEM.exigir(req,res); if(!q) return;
    const b=req.body||{};
    const id=Number(b.id), sku=String(b.codigo||'').trim().toUpperCase();
    if(!id||!sku) return res.status(400).json({erro:'sem volume ou sem codigo'});
    const o=db.prepare('SELECT id,estagio FROM lote WHERE id=?').get(id);
    if(!o) return res.status(404).json({erro:'venda nao encontrada'});
    if(o.estagio!=='pendente') return res.json({erro:'Esta venda ja foi processada ('+o.estagio+').'});
    const itens=db.prepare(`SELECT id,codigo,qtd,COALESCE(conferidos,0) conferidos
      FROM lote_item WHERE lote_id=? ORDER BY id`).all(id);
    /* Conta PERSIANA, nao linha: a caixa de 2 unidades do mesmo SKU tem uma
       linha so, e recusar o bipe dela deixava a segunda peca na prateleira. */
    if(itens.reduce((s,i)=>s+Math.max(1,i.qtd||1),0)<2)
      return res.json({erro:'Esta caixa leva uma peca so — nao ha o que conferir.'});
    /* UM BIPE POR PERSIANA: o alvo e a primeira linha deste SKU que ainda tem
       unidade faltando. Duas persianas iguais tem a mesma etiqueta de SKU, e e
       por isso que a conta e de UNIDADE e nao de linha — conferir uma e deixar
       a irma na prateleira e justamente o erro que a caixa de varias pecas
       traz de volta. */
    const falta=i=>Math.max(0,(i.qtd||1)-(i.conferidos||0));
    const restantes=()=>itens.reduce((s,i)=>s+falta(i),0);
    const alvo=itens.find(i=>String(i.codigo||'').toUpperCase()===sku && falta(i)>0);
    if(!alvo){
      const jaFoi=itens.some(i=>String(i.codigo||'').toUpperCase()===sku);
      return res.json({erro: jaFoi
        ? 'Todas as peças desse SKU já foram conferidas nesta caixa.'
        : 'Esse SKU não é desta caixa.', faltam:restantes()});
    }
    alvo.conferidos=(alvo.conferidos||0)+1;
    const fechou = alvo.conferidos >= (alvo.qtd||1);
    /* `conferido_em` marca quando a LINHA fechou — a ultima unidade. E o que a
       auditoria quer saber: quando aquela peca parou de faltar. */
    db.prepare(`UPDATE lote_item SET conferidos=?, conferido_por=?, conferido_por_id=?,
        conferido_em=CASE WHEN ? THEN datetime('now','localtime') ELSE conferido_em END
      WHERE id=?`).run(alvo.conferidos, q.usuario_nome, q.usuario_id, fechou?1:0, alvo.id);
    res.json({ok:true, codigo:alvo.codigo, qtd:alvo.qtd,
      /* `conferidos` e `qtd` juntos deixam a tela escrever "1 de 2" sem contar
         por fora — e `faltam` e a conta da CAIXA, em persianas. */
      conferidos:alvo.conferidos, faltam:restantes()});
  });

  app.post('/api/embalar',(req,res)=>{
    /* QUEM IMPRIMIU vem do `quem.js`, e sem login nada grava (QUEM-FEZ-E-
       REVISAO fase 3). Ate 05/11/2026 a impressao sem login passava com o nome
       vazio. O 401 vem antes de olhar a caixa. */
    const q=QUEM.exigir(req,res); if(!q) return;
    const id=(req.body&&req.body.id);
    if(!id) return res.status(400).json({erro:'sem id'});
    const o=db.prepare('SELECT * FROM lote WHERE id=?').get(id);
    if(!o) return res.status(404).json({erro:'venda nao encontrada'});
    if(o.estagio==='bloqueado') return res.json({erro:'Volume bloqueado: SKU fora do cadastro.'});
    if(o.estagio!=='pendente') return res.json({erro:'Esta venda ja foi processada ('+o.estagio+').'});
    const tt=BAIXA.travaTeste(db,o);
    if(tt) return res.json({erro:tt.aviso, motivo:tt.motivo});
    /* A TRAVA DO DIA SEGUINTE (CONFERENCIA-CARRINHOS fase 3, R-TRV-01): com
       caixa impressa num dia anterior e sem conferencia — adiantada ou nao
       (D18), sob medida igual (D19) —, nenhuma etiqueta NOVA sai, para ninguem
       (D11). A reimpressao nao passa por aqui (R-TRV-02). A regua e do
       trava_dominio, dono unico. */
    const TD=require('./trava_dominio');
    const TRV=TD.travada(db);
    /* D7 (COLETA-EM-SEQUENCIA): a caixa CONFERIDA num dia anterior que ninguém
       entregou também trava a 201 inteira. */
    if(TRV.travada) return res.status(409).json({erro:TD.frase(TRV.n,(TRV.esquecidas||[]).length),
      motivo:'trava_dia', caixas:TRV.caixas, esquecidas:TRV.esquecidas||[]});
    /* A TRAVA DE ENTREGA (COLETA-EM-SEQUENCIA, R-SEQ-03): a venda do DIA
       SEGUINTE só imprime com o dia de hoje entregue. A venda de hoje passa
       sempre. Ninguém passa por cima (D4). A conta que falhar não trava. */
    const hojeE=require('./relogio').hoje();
    if(o.despachar_em && o.despachar_em>hojeE){
      let TE=null; try{ TE=TD.travaEntrega(db); }catch(e){ console.log('[trava] não consegui conferir a trava de entrega: '+e.message); }
      if(TE && TE.travada) return res.status(409).json({erro:TD.fraseEntrega(TE), motivo:'trava_entrega', trava_entrega:TE});
    }

    /* ── A CAIXA COM MAIS DE UMA PERSIANA (§5-B) ────────────────────────────
       Uma etiqueta, varias pecas. O que muda aqui e tudo o que depende de
       "quantas": a trava de estoque, a baixa e a conferencia por bipe.
       A lista sai do `lote_item`; menos de duas PERSIANAS e o caso normal, e
       dali pra baixo nada muda em relacao ao que sempre existiu.

       ⚠️ O CRITERIO E PERSIANA, NAO LINHA, e esta e a terceira porta da mesma
       doenca: `itens.length>1` deixava passar a caixa de 2 unidades do MESMO
       SKU, que tem uma linha so. Ela nao pedia o bipe, nao travava o estoque e
       baixava UMA peca de duas — a NF 6490. O resto deste bloco ja contava em
       persiana; era so o portao que contava em linha. */
    const itens=db.prepare(`SELECT id,codigo,qtd,COALESCE(conferidos,0) conferidos
      FROM lote_item WHERE lote_id=? ORDER BY id`).all(id);
    const pacote = itens.reduce((s,i)=>s+Math.max(1,i.qtd||1),0) > 1;

    /* SEM O BIPE DE TODAS AS PECAS, NAO IMPRIME. E o mesmo desenho do kit na
       embalagem (§4): o bipe que falta recusa o passo seguinte, em vez de
       avisar e deixar passar. Aviso numa caixa com tres persianas e aviso que
       se aprende a fechar.
       A conta e em PERSIANAS, nao em linhas: a linha de `qtd=2` com um bipe so
       ainda deve uma peca, e e essa que ficaria na prateleira. */
    if(pacote){
      const total=itens.reduce((s,i)=>s+(i.qtd||1),0);
      const faltam=itens.reduce((s,i)=>s+Math.max(0,(i.qtd||1)-(i.conferidos||0)),0);
      if(faltam) return res.json({erro:'⚠ FALTA CONFERIR '+faltam+' de '+total+
        ' persiana(s) desta caixa. Bipe o SKU de CADA uma antes de imprimir.', faltam});
    }

    /* A TRAVA DE ESTOQUE VALE PARA CADA PECA, E A BAIXA TAMBEM. Cobrar so o
       `lote.codigo` numa caixa de tres persianas deixaria duas saindo da
       prateleira sem baixar — o furo silencioso que a armadilha #23 descreve. */
    const linhas = pacote ? itens.map(i=>({codigo:String(i.codigo||'').toUpperCase(), qtd:Math.max(1,i.qtd||1)}))
                          : [{codigo:o.codigo, qtd:1}];
    const dados=db.prepare(`SELECT s.codigo, s.estoque, COALESCE(m.sob_medida,0) sob_medida
      FROM skus s LEFT JOIN modelo m ON m.id=s.modelo_id WHERE s.codigo=?`);
    for(const l of linhas){
      const d=dados.get(l.codigo);
      if(!d) return res.json({erro:'SKU nao cadastrado: '+l.codigo});
      l.sob_medida=!!d.sob_medida; l.estoque=d.estoque;
    }
    const s=linhas.find(l=>l.codigo===o.codigo)||linhas[0];
    /* SOB MEDIDA NAO PASSA PELA TRAVA DE ESTOQUE — nem pela baixa.
       A peca e feita contra o pedido: nao existe antes da venda, nao sobra
       depois, e por isso o saldo dela e sempre zero. Cobrar estoque aqui
       recusava TODA venda sob medida, e o que a operacao fazia era imprimir
       a etiqueta pelo PDF do ML e despachar por fora — sem registro, sem
       conferencia no carregamento, e com o volume preso em `pendente` para
       sempre. A trava so protegia no papel.
       A baixa tambem sai: sem +1 na embalagem nao pode haver -1 aqui, senao
       cada venda sob medida abriria um buraco de uma peca no SKU. */
    /* A recusa nomeia O SKU que faltou: numa caixa de tres, "sem estoque" sem
       dizer de que peca manda a bancada procurar no escuro.
       ⚠️ A TRAVA OLHA O LIVRE (CONFERENCIA-E-BAIXA, fase 2-A, 22/10/2026). A
       impressao nao baixa mais: a peca da caixa impressa e nao conferida
       continua no saldo. Comparar com o saldo deixaria a mesma persiana sair em
       duas etiquetas. O pedido e somado por SKU: a caixa com duas linhas do
       mesmo codigo precisa das duas pecas livres. */
    const resv=BAIXA.reservados(db), precisa={};
    for(const l of linhas) if(!l.sob_medida) precisa[l.codigo]=(precisa[l.codigo]||0)+l.qtd;
    for(const c of Object.keys(precisa)){
      const livre=(linhas.find(l=>l.codigo===c).estoque||0)-(resv[c]||0);
      if(livre < precisa[c]){
        /* A RECUSA FICA GRAVADA (ESTOQUE-LIVRO-E-CONFERENCIA v2, §6.1): o SKU
           que travou aqui entra no topo da lista de contagem do dia seguinte
           (degrau 1). Ate 04/11/2026 ela so respondia para a tela. Falhar em
           gravar nao muda a recusa: a bancada continua sabendo que faltou. */
        try{ require('./inventario_dominio').registrarRecusa(db, { codigo:c,
          usuario_id:q.usuario_id, usuario_nome:q.usuario_nome, lote_id:id }); }
        catch(e){ console.log('[etiqueta] recusa sem estoque nao gravada: '+e.message); }
        return res.json({erro: linhas.length>1
          ? ('Sem estoque livre de '+c+' (precisa de '+precisa[c]+', livre '+livre+
             (resv[c]?' — '+resv[c]+' já em caixa impressa':'')+').')
          : ('Sem estoque desse SKU'+(resv[c]?' — a peça do saldo já está numa caixa impressa, esperando a conferência':'')+'.')});
      }
    }
    db.transaction(()=>{
      /* O BIPE 1 DA DUPLA CONFERENCIA: quem imprimiu (spec SAIDA-E-DUPLA-
         CONFERENCIA). So aqui, na primeira impressao — o /api/reimprimir nao
         toca neste campo, porque papel repetido nao e outra contagem. Sem
         ninguem logado fica vazio: nome inventado mentiria no fechamento. */
      db.prepare("UPDATE lote SET estagio='embalado', embalado_em=datetime('now','localtime'), impresso_por=?, impresso_por_id=? WHERE id=?")
        .run(q.usuario_nome, q.usuario_id, id);
      /* ⚠️ A IMPRESSAO NAO BAIXA MAIS (CONFERENCIA-E-BAIXA, fase 2-A,
         22/10/2026). Ate aqui saia daqui uma linha de livro `etiqueta` por SKU
         da caixa; hoje a caixa so RESERVA as pecas (`estagio='embalado'` sem
         `baixado_em`), e o −1 acontece quando a conferencia bate com a
         etiqueta (baixa_dominio.js). */
    })();
    /* O numero que a tela escreve no "Impresso ✓" e o LIVRE depois desta
       caixa — o saldo nao mudou, e escreve-lo faria a impressao parecer nao ter
       acontecido. */
    const e={estoque:BAIXA.disponivel(db,o.codigo)};
    /* Depois de imprimir, a tela diz pra onde a caixa vai. Sai daqui, e nao
       do que a tela guardou do bipe: e o volume gravado que manda. */
    res.json({ok:true,estoque:e?e.estoque:0,coleta:ehColeta(o),
      /* `pecas` so vem quando a caixa leva mais de uma: e o numero que a tela
         escreve no "Impresso ✓", pra quem fecha a caixa conferir na mao. */
      pecas: pacote ? linhas.reduce((t,l)=>t+l.qtd,0) : undefined,
      /* E QUAIS sao (05/10/2026, NF 7449): o numero sozinho, ao lado do
         `lote.codigo`, deixava a caixa de dois SKUs diferentes parecer duas
         persianas iguais. */
      itens: pacote ? pecasDaCaixa(id) : []});
  });
};
