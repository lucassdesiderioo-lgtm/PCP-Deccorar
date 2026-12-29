const express=require('express'); const fs=require('fs');
const {parsePdf}=require('./parse'); const {PDFDocument}=require('pdf-lib');
const {futuro,COLETA,VARIAS}=require('./carga');
/* O QUE ESPERA DECISAO NA ABA PENDENCIAS, contado no servidor (central de
   pendencias, fase 3). Sao os seis cards da aba: os quatro motivos de volume
   retido (SKU, divergencia, pacote, modalidade — as quatro rotas abaixo
   repartem o `estagio='bloqueado'` inteiro entre si), a venda da folha sem
   etiqueta e o PDF cuja conta nao fecha. A bancada e a TV leem este numero
   pela central; a aba do admin, tambem — a soma que a tela fazia sozinha
   deixou de ser a regua (#12). */
function bloqueadosPendentes(db){
  const um = sql => db.prepare(sql).get();
  const v = um("SELECT COUNT(*) n, MIN(data) desde FROM lote WHERE estagio='bloqueado'");
  const s = um('SELECT COUNT(*) n, MIN(visto_em) desde FROM venda_sem_etiqueta WHERE resolvida_em IS NULL');
  const c = um('SELECT COUNT(*) n, MIN(visto_em) desde FROM pdf_conta_aberta WHERE resolvida_em IS NULL');
  const datas = [v.desde, s.desde, c.desde].filter(Boolean).map(String).sort();
  return { n: v.n + s.n + c.n, desde: datas[0] || null, sem_etiqueta: s.n };
}
const QUEM = require('./quem');
const URGENCIA = require('./urgencia');
const ETQ_FALHA = require('./etiqueta_falha_dominio');
const ETQ_CAMPOS = require('./etiqueta_campos');
module.exports=function(app,db){
  /* SEM LOGIN NADA GRAVA (QUEM-FEZ-E-REVISAO fase 7, 05/11/2026): toda escrita
     registrada neste modulo passa pelo quem.js antes do handler — a de amanha
     tambem. */
  app = QUEM.portao(app);

  db.exec("CREATE TABLE IF NOT EXISTS lote (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, cor TEXT DEFAULT '', buyer TEXT DEFAULT '', city TEXT DEFAULT '', nf TEXT, packId TEXT, venda TEXT, codes TEXT DEFAULT '[]', srcfile TEXT, labelPage INTEGER, danfePage INTEGER, estagio TEXT DEFAULT 'pendente', embalado_em TEXT, carregado_em TEXT, data TEXT DEFAULT (date('now','localtime')), criado_em TEXT DEFAULT (datetime('now','localtime')), teste INTEGER DEFAULT 0, reimpressoes INTEGER DEFAULT 0, reimpresso_em TEXT, bloqueio TEXT, descricao TEXT, despachar_em TEXT, bloqueio_resolvido TEXT, resolvido_por TEXT, resolvido_em TEXT, modalidade TEXT, retirado_em TEXT, impresso_por TEXT, conferido_por TEXT, conferido_em TEXT, no_carro_em TEXT, no_carro_por TEXT, saida_id INTEGER, saiu_em TEXT, saiu_por TEXT, cancelada_em TEXT, cancelada_origem TEXT, cancelada_estagio TEXT, cancelada_motivo TEXT, cancelada_varias INTEGER DEFAULT 0, cancelada_aviso_em TEXT, cancelada_resolvida_em TEXT, cancelada_resolvida_por TEXT, cancelada_voltou INTEGER, cancelada_por TEXT, baixado_em TEXT, impresso_por_id INTEGER, conferido_por_id INTEGER, no_carro_por_id INTEGER, resolvido_por_id INTEGER, horario_id INTEGER, envio TEXT, carrinho TEXT, carrinho_em TEXT, nao_achada_em TEXT, nao_achada_por TEXT, nao_achada_por_id INTEGER, nao_encontrada_em TEXT, nao_encontrada_por TEXT, nao_encontrada_por_id INTEGER, nao_encontrada_motivo TEXT, nao_encontrada_resolvida_em TEXT, nao_encontrada_resolvida_por TEXT, nao_encontrada_resolvida_por_id INTEGER, nao_encontrada_resposta TEXT);");
  // Reimpressao (impressora enroscou, etiqueta saiu borrada). As duas colunas
  // sao so historia: quantas vezes o volume voltou pra impressora e quando foi a
  // ultima. O ALTER mora aqui, no dono da tabela (§17 do CLAUDE.md), com a
  // coluna no fim — que e onde o SQLite a coloca, mantendo a ordem igual a de
  // producao. Sem default dinamico em reimpresso_em: ALTER nao aceita.
  try{ db.exec("ALTER TABLE lote ADD COLUMN reimpressoes INTEGER DEFAULT 0"); }catch(e){}
  try{ db.exec("ALTER TABLE lote ADD COLUMN reimpresso_em TEXT"); }catch(e){}
  /* QUEM DESEMPATOU, E QUAL ERA A DUVIDA. Resolver uma divergencia apaga o
     `bloqueio`, e com ele o unico registro de que uma peca errada quase foi
     despachada. Sem estas tres colunas o volume resolvido fica indistinguivel
     do volume que nunca teve problema — e a trava passa a nao deixar rastro
     nenhum de quantas vezes ela salvou (ou de quem a destravou com pressa). */
  try{ db.exec("ALTER TABLE lote ADD COLUMN bloqueio_resolvido TEXT"); }catch(e){}
  try{ db.exec("ALTER TABLE lote ADD COLUMN resolvido_por TEXT"); }catch(e){}
  try{ db.exec("ALTER TABLE lote ADD COLUMN resolvido_em TEXT"); }catch(e){}
  // POR QUE o volume foi bloqueado. Ate aqui so havia um motivo possivel (SKU
  // fora do cadastro) e ele se lia do proprio codigo; com a divergencia de
  // leitura da folha sao dois, e eles se resolvem de formas diferentes — um
  // cadastrando o SKU, o outro escolhendo qual leitura vale.
  try{ db.exec("ALTER TABLE lote ADD COLUMN bloqueio TEXT"); }catch(e){}
  // A descricao do anuncio, como o ML escreveu. Guardada porque e dela que sai
  // a familia do produto na conferencia 5, e porque ter o texto original ajuda
  // a entender uma divergencia meses depois.
  try{ db.exec("ALTER TABLE lote ADD COLUMN descricao TEXT"); }catch(e){}
  /* A DATA LIMITE DE DESPACHO que a etiqueta traz ("Despachar: qua 26/ago").
     Nem todo volume de um lote sai no mesmo dia — no PDF de 25/08 as 14
     etiquetas tinham CINCO datas, so 6 para o dia seguinte. Sem esta coluna a
     fila "Faltam imprimir" cobra hoje a etiqueta que so vence em tres semanas.
     Fica NULL quando a linha nao deu pra ler: volume sem data conhecida conta
     como de hoje, porque some da fila e pior que aparecer cedo demais. */
  try{ db.exec("ALTER TABLE lote ADD COLUMN despachar_em TEXT"); }catch(e){}
  /* COMO O VOLUME SAI DA FABRICA: 'agencia' (a gente leva) ou 'coleta' (o
     caminhao do Mercado Livre vem buscar, desde 10/09/2026). Lido da etiqueta
     pelo parse.js (modalidadeDespacho): a de coleta vem SEM hora na linha
     "Despachar:". NULL e o que nao deu pra ler — e todo volume anterior a
     coluna — e conta como agencia em todo lugar (carga.js), que e o que sempre
     existiu. `retirado_em` e quando o caminhao levou: so a coleta preenche,
     no fechamento da conferencia com o motorista (carreg_route.js). */
  try{ db.exec("ALTER TABLE lote ADD COLUMN modalidade TEXT"); }catch(e){}
  try{ db.exec("ALTER TABLE lote ADD COLUMN retirado_em TEXT"); }catch(e){}
  /* QUEM FEZ, E POR ONDE SAIU (spec SAIDA-E-DUPLA-CONFERENCIA, 25/09/2026).
     A dupla conferencia sao duas contagens por logins que podem ser diferentes:
     `impresso_por` e o bipe 1 (a PRIMEIRA impressao da etiqueta de venda — a
     reimpressao nao mexe nele) e `conferido_por`/`conferido_em` o bipe 2. Sem
     o nome de quem fez nao ha "sem segunda pessoa" para marcar, nem a quem
     perguntar pela caixa que ficou para tras.
     `no_carro_*` e o bipe ao entrar no carro da agencia (fase 4), e
     `saida_id`/`saiu_em`/`saiu_por` dizem em qual saida (tabela `saida`,
     saida_schema.js) a caixa foi embora e por qual porta — que pode nao ser a
     da etiqueta: `modalidade` e o que a etiqueta disse, `saiu_por` e o que
     aconteceu, e uma coluna nao escreve na outra. */
  for(const c of ['impresso_por TEXT','conferido_por TEXT','conferido_em TEXT','no_carro_em TEXT',
                  'no_carro_por TEXT','saida_id INTEGER','saiu_em TEXT','saiu_por TEXT'])
    try{ db.exec("ALTER TABLE lote ADD COLUMN "+c); }catch(e){}
  /* QUEM IMPRIMIU, PELO ID (QUEM-FEZ-E-REVISAO fase 3, 05/11/2026). O id manda;
     o `impresso_por` (nome) fica ao lado, porque e por ele que o carregamento
     compara (R-SEG-01) e porque a linha antiga so tem ele. */
  try{ db.exec("ALTER TABLE lote ADD COLUMN impresso_por_id INTEGER"); }catch(e){}
  /* Quem conferiu e quem pôs no carro, pelo id (fase 4, 05/11/2026). */
  try{ db.exec("ALTER TABLE lote ADD COLUMN conferido_por_id INTEGER"); }catch(e){}
  try{ db.exec("ALTER TABLE lote ADD COLUMN no_carro_por_id INTEGER"); }catch(e){}
  /* Quem decidiu o bloqueado (pacote, modalidade, divergencia), pelo id
     (fase 7, 05/11/2026). O nome (`resolvido_por`) fica, como retrato. */
  try{ db.exec("ALTER TABLE lote ADD COLUMN resolvido_por_id INTEGER"); }catch(e){}
  /* CADA REIMPRESSAO, COM QUEM E QUANDO (mesma fase). Uma linha por vez: uma
     coluna "ultimo que reimprimiu" apagaria quem reimprimiu antes. O contador
     `reimpressoes` continua sendo o que as telas leem. */
  db.exec(`CREATE TABLE IF NOT EXISTS lote_reimpressao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lote_id INTEGER NOT NULL,
    usuario_id INTEGER,
    usuario_nome TEXT,
    em TEXT DEFAULT (datetime('now','localtime')),
    teste INTEGER DEFAULT 0);`);
  /* A VENDA CANCELADA NO ML (spec VENDAS-E-MEDIA, fase 2, 26/09/2026). Quem
     escreve aqui e so o cancelada_dominio.js, pelo import da planilha. O
     volume cancelado ganha `estagio='cancelado'`, e o estagio de antes fica em
     `cancelada_estagio` — historia, como `bloqueio_resolvido`. A caixa de
     varias persianas nunca e cancelada sozinha: ganha `cancelada_varias=1` e
     vai para o card, com a frase do ML em `cancelada_motivo`. */
  for(const c of ['cancelada_em TEXT','cancelada_origem TEXT','cancelada_estagio TEXT','cancelada_motivo TEXT',
                  'cancelada_varias INTEGER DEFAULT 0','cancelada_aviso_em TEXT'])
    try{ db.exec("ALTER TABLE lote ADD COLUMN "+c); }catch(e){}
  /* A DECISAO SOBRE A CANCELADA (Mesa de correcoes, fase 1, 02/10/2026). O card
     de Bloqueados so MOSTRAVA (decisao D3): sem uma marca de "decidido", ele
     nunca esvaziaria, e numero que nao zera vira paisagem. Quem escreve aqui e
     o `correcoes.js`, e o `cancelada_dominio.listar` tira da lista quem tem a
     marca. `cancelada_voltou` guarda QUAL das duas saidas foi — e o que o
     desfazer precisa para saber se ha movimento a inverter. */
  for(const c of ['cancelada_resolvida_em TEXT','cancelada_resolvida_por TEXT','cancelada_voltou INTEGER'])
    try{ db.exec("ALTER TABLE lote ADD COLUMN "+c); }catch(e){}
  /* A RECUSA DO MOTORISTA (spec RECUSA-DO-MOTORISTA, 02/10/2026). Quando quem
     cancela e uma pessoa da expedicao, e nao o relatorio do ML, o nome dela
     fica aqui — o relatorio nunca tem nome, e a marcacao a mao tem que ter. */
  try{ db.exec("ALTER TABLE lote ADD COLUMN cancelada_por TEXT"); }catch(e){}
  /* A SAIDA DO PDF (spec HORARIOS-DE-COLETA, D4, 05/11/2026): a coleta (ou a
     agencia) que quem subiu o PDF disse ser a destas vendas. Aponta para
     `saida_horario`; vazia e "sem coleta marcada". No fim e por ALTER (§17). */
  try{ db.exec("ALTER TABLE lote ADD COLUMN horario_id INTEGER"); }catch(e){}
  /* O NUMERO DO ENVIO (12/11/2026). A etiqueta so com "Envio: 485023 18254"
     nao traz Pack ID nem Venda: o numero do envio (o do codigo de barras) e a
     unica chave dela, e e por ele que o upload sabe que a venda ja entrou.
     Gravado em toda caixa nova que o tiver. No CREATE e aqui, no fim (§17). */
  try{ db.exec("ALTER TABLE lote ADD COLUMN envio TEXT"); }catch(e){}
  /* O carrinho da 202 (spec CONFERENCIA-CARRINHOS, 25/11/2026): o destino da
     caixa conferida e a marca da recontagem. No CREATE e no ALTER (§17), DEPOIS do
     envio, que e a ordem do CREATE (o teste_quem confere a ordem); o carrinho_dominio repete o ALTER para subir sozinho. */
  for(const c of ['carrinho TEXT','carrinho_em TEXT','nao_achada_em TEXT','nao_achada_por TEXT','nao_achada_por_id INTEGER'])
    try{ db.exec('ALTER TABLE lote ADD COLUMN '+c); }catch(e){}
  try{ db.exec('CREATE INDEX IF NOT EXISTS lote_carrinho ON lote(carrinho)'); }catch(e){}
  /* A trava da 201 (CONFERENCIA-CARRINHOS fase 3, 25/11/2026): a "caixa nao
     encontrada" que solta a trava, e a decisao dela. Depois do carrinho, na
     ordem do CREATE (§17); o trava_dominio repete o ALTER para subir sozinho. */
  require('./trava_dominio').garantirSchema(db);
  try{ db.exec("CREATE INDEX IF NOT EXISTS ix_lote_envio ON lote(envio)"); }catch(e){}
  const SAIDAS=require('./coleta_horario'); SAIDAS.garantirSchema(db);
  /* A BAIXA NA CONFERENCIA (spec CONFERENCIA-E-BAIXA, fase 2-A, 22/10/2026):
     `baixado_em` diz se a caixa ja saiu do estoque. A coluna e a VIRADA (que
     marca como baixado o que foi impresso antes do deploy) moram no
     baixa_dominio.js; chamados aqui porque este modulo e o dono do `lote`. */
  require('./baixa_dominio').garantirSchema(db);

  /* ── AS PECAS DENTRO DA CAIXA (§5-B, desde 15/09/2026) ─────────────────────
     Ate aqui uma etiqueta era uma persiana, e por isso `lote.codigo` bastava.
     Em 15/09/2026 o Mercado Livre despachou UMA etiqueta com TRES persianas de
     DOIS SKUs (NF 6585, Fabiano Pereira) — o "Pacote de 2 produtos" do painel.

     ⚠️ ISTO NAO E "JUNTAR ETIQUETA". A regra do dono continua inteira: cada
     etiqueta de venda e UMA, e o volume segue sendo UMA linha em `lote`, um
     carregamento, um bipe na porta do carro. O que faltava era o sistema saber
     O QUE VAI DENTRO dessa caixa — e era isso que sumia em silencio: o parse
     gravava so o item de cima, e as outras duas persianas nao viravam volume,
     nao baixavam estoque e nao apareciam em tela nenhuma.

     Por que uma TABELA e nao N linhas em `lote`: tres linhas para um envio que
     o ML despachou como um so criariam duas etiquetas de venda que nao existem,
     e o volume nunca fecharia no carregamento (§5, armadilha #8). O grao de
     `lote` e a ETIQUETA; o grao daqui e a PECA.

     O bipe da bancada antes de imprimir mora em `conferidos`: sem ele a peca a
     mais depende de alguem lembrar, e lembrar nao e processo.

     ⚠️ `conferidos` E UM CONTADOR, NAO UM SIM/NAO — regra do dono (15/09/2026):
     **um bipe por PERSIANA**, nao por linha. A linha que diz `qtd=2` so fecha
     com dois bipes, e a tela mostra "1 de 2". Uma peca conferida e a outra
     esquecida na prateleira e exatamente o erro que a caixa de varias pecas
     traz de novo — e um bipe so por SKU nao separa os dois casos.
     `conferido_em`/`conferido_por` marcam quando a LINHA fechou (a ultima
     unidade), que e o que interessa pra auditoria. */
  db.exec(`CREATE TABLE IF NOT EXISTS lote_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lote_id INTEGER NOT NULL,
    codigo TEXT,
    qtd INTEGER DEFAULT 1,
    cor TEXT,
    descricao TEXT,
    origem TEXT DEFAULT 'folha',
    conferido_em TEXT,
    conferido_por TEXT,
    criado_em TEXT DEFAULT (datetime('now','localtime')),
    teste INTEGER DEFAULT 0,
    conferidos INTEGER DEFAULT 0,
    conferidos_carga INTEGER DEFAULT 0,
    conferido_por_id INTEGER);`);
  /* No fim e por ALTER, como manda o §17: e onde o SQLite poe a coluna nova, e
     e o que mantem a ordem igual a do banco de producao. */
  try{ db.exec("ALTER TABLE lote_item ADD COLUMN conferidos INTEGER DEFAULT 0"); }catch(e){}
  /* Quantas persianas desta linha foram bipadas NO CARREGAMENTO (spec
     CARREGAMENTO-SEGUNDA-PESSOA, fase 2). Coluna propria, e nao o `conferidos`:
     aquele e o bipe da Etiqueta de Venda, de outra pessoa e outro momento. */
  try{ db.exec("ALTER TABLE lote_item ADD COLUMN conferidos_carga INTEGER DEFAULT 0"); }catch(e){}
  /* Quem bipou a persiana na Etiqueta de Venda, pelo id (QUEM-FEZ-E-REVISAO
     fase 3). O `conferidos_carga` entrou no CREATE junto, porque o banco novo
     tem de ter as colunas na mesma ordem do de producao (§17). */
  try{ db.exec("ALTER TABLE lote_item ADD COLUMN conferido_por_id INTEGER"); }catch(e){}
  try{ db.exec("CREATE INDEX IF NOT EXISTS ix_lote_item_lote ON lote_item(lote_id)"); }catch(e){}
  /* A venda da planilha acha a caixa pela venda ou pelo pack (demanda_dominio,
     R-PLN-06, 09/11/2026) — e a conta roda a cada 3 s na tela azul de cada
     tablet. Sem indice era uma varredura do lote por venda futura (③ REVISAO:
     13 → 55 ms com 5.000 caixas, segurando o servidor inteiro). */
  try{ db.exec("CREATE INDEX IF NOT EXISTS ix_lote_venda ON lote(venda)"); }catch(e){}
  try{ db.exec("CREATE INDEX IF NOT EXISTS ix_lote_pack ON lote(packId)"); }catch(e){}

  /* ── O QUE O SISTEMA APRENDE SOBRE FAMILIA x PREFIXO DE SKU ────────────────
     Medida e cor nao separam duas pecas que so diferem no TECIDO — e elas
     existem no catalogo: BK160140BEGE ("Cortina Rolo Blackout") e
     SCREEN3-160140BEGE ("Toucher Rolo Evolux") tem a mesma medida e a mesma cor.
     Se um cliente comprar as duas e o vinculo falhar entre elas, nenhuma das
     quatro conferencias acusa.

     A ligacao existe no documento — a familia da descricao sempre anda com o
     mesmo prefixo de SKU — mas uma folha sozinha nao prova nada: SCREEN3 apareceu
     UMA vez em 47 volumes. Entao o sistema acumula o par entre uploads e passa a
     acusar quando um par consolidado e contrariado. Aprende do proprio historico
     em vez de uma tabela escrita a mao, que envelheceria calada. */
  db.exec(`CREATE TABLE IF NOT EXISTS familia_sku (
    familia TEXT, prefixo TEXT, vezes INTEGER DEFAULT 0,
    visto_em TEXT DEFAULT (datetime('now','localtime')),
    PRIMARY KEY (familia,prefixo));`);
  const familiaDe=d=>String(d||'').replace(/\d[,.]\d{2}\s*[xX].*/,'')
    .toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z ]/g,' ')
    .replace(/\s+/g,' ').trim();
  const prefixoDe=s=>{ const m=String(s||'').toUpperCase().match(/^([A-Z0-9-]*?)(?=\d{3})/);
    return m?m[1].replace(/[-\s]+$/,''):''; };
  /* Quantas vezes um par precisa ter sido visto pra virar regra. Abaixo disso o
     sistema ainda esta aprendendo e nao acusa ninguem — produto novo entrando no
     catalogo nao pode parar a expedicao. */
  const APRENDIZADO=5;
  const LOTES=require('./caminhos').LOTES;
  try{ fs.mkdirSync(LOTES,{recursive:true}); }catch(e){}
  const bigJson=express.json({limit:'25mb'});
  app.post('/api/lote/upload', bigJson, async (req,res)=>{
    try{
      const b64=((req.body&&req.body.pdf)||'').replace(/^data:[^,]*,/,'');
      if(!b64) return res.status(400).json({erro:'sem pdf'});
      /* PARA QUAL SAIDA SAO ESTAS VENDAS (spec HORARIOS-DE-COLETA, D4). Quem
         escolhe e quem SOBE O PDF (esta rota ja pede pdf.subir) — corrigir o
         horario e que e de Supervisor e Admin (AJUSTE de 05/11/2026). Saida que
         nao existe ou nao e de hoje e RECUSADA antes de ler o PDF — nada
         gravado. Sem escolha, passa (D1). */
      let saida=null;
      const pedida=req.body&&req.body.saida;
      if(pedida!=null && pedida!==''){
        try{ saida=SAIDAS.saidaDeHoje(db,pedida); }catch(e){ return res.status(e.status||400).json({erro:e.message, motivo:'saida'}); }
      }
      /* A SAÍDA É OBRIGATÓRIA (COLETA-EM-SEQUENCIA, R-SEQ-01, D3, 12/12/2026).
         São três caminhos: uma saída de hoje (`saida`), a coleta nova lançada
         antes pelo quadro (que vira `saida`), ou `dia_seguinte` — o PDF de vendas
         do dia seguinte, que ainda não têm horário no ML. Sem nenhum, recusa
         antes de ler o PDF. A exceção é o dia em que não há saída para escolher
         (avisaram que o horário mudou e ninguém corrigiu, ou "sem coleta" sem
         agência): aí sobe sem saída, como antes, para a bancada não parar. */
      const diaSeguinte=!!(req.body&&req.body.dia_seguinte===true);
      if(!saida && !diaSeguinte){
        let semSaidaPossivel=false;
        try{ const d=SAIDAS.dia(db,require('./relogio').hoje());
          semSaidaPossivel = !!d.mudou || (d.sem_coleta && !(d.agencia && !d.rascunho)); }catch(e){}
        if(!(semSaidaPossivel && req.body && req.body.sem_saida===true))
          return res.status(400).json({motivo:'saida_obrigatoria',
            erro:'Diga para qual saída são estas vendas: escolha a coleta de hoje, lance a coleta nova que o ML mostra, ou marque "Vendas do dia seguinte".'});
      }
      const marca={marcadas:0,outro_dia:0,outra_modalidade:0};
      const marcar=saida?db.prepare('UPDATE lote SET horario_id=? WHERE id=?'):null;
      const buf=Buffer.from(b64,'base64');
      const orders=await parsePdf(new Uint8Array(buf));
      /* a caixinha "Abrir em Pendências" (pendencias_vigia.js) conta daqui:
         do fim da leitura até a resposta tudo é síncrono, e o que outra pessoa
         fez enquanto o PDF era lido não entra na conta deste upload */
      if(req.recontarPendencias) req.recontarPendencias();
      /* "VENDAS DO DIA SEGUINTE" COM VENDA DE HOJE NO PDF É RECUSADO (③ REVISÃO):
         a opção que nunca falha viraria o jeito de não escolher a coleta, e a
         venda de hoje entraria sem bloco na 201. Escolher a coleta é sempre
         seguro: ela só marca a venda de hoje, e a do dia seguinte fica sem marca
         do mesmo jeito. Nada foi gravado até aqui. */
      if(diaSeguinte){
        const hj=require('./relogio').hoje();
        /* ⚠️ SÓ A DE HOJE: a atrasada e a sem data passam (③ REVISÃO, rodada 2).
           Recusar a atrasada travaria o PDF antigo subido de novo (é como entra a
           venda que faltou, §5), num dia sem coleta lançada para escolher. */
        const deHoje=(orders||[]).filter(o=>o&&o.despacharEm===hj).length;
        if(deHoje) return res.status(400).json({motivo:'dia_seguinte_com_hoje', de_hoje:deHoje,
          erro:deHoje+(deHoje===1?' venda deste PDF é para hoje':' vendas deste PDF são para hoje')+
            ': escolha a coleta. A coleta só marca as de hoje; as do dia seguinte ficam sem marca do mesmo jeito.'});
      }
      const fname=require('path').join(LOTES,Date.now()+'.pdf'); fs.writeFileSync(fname,buf);
      /* A DEDUPLICACAO OLHA O HISTORICO INTEIRO, NAO SO O DIA.
         Pack ID e Venda sao numeros do Mercado Livre: cada volume tem o seu, e
         ele nunca se repete em outra venda. Entao "ja existe" e resposta
         definitiva, nao "ja existe hoje".
         Enquanto ela olhava so o dia, resubir um PDF de ontem — ou um PDF que
         repete vendas de dias anteriores, que e o normal quando o lote e
         reemitido — reinseria tudo como PENDENTE de hoje. O volume ja tinha
         sido impresso e carregado; voltava para a fila "Faltam imprimir" como
         se faltasse. Em 25/08 foram 94 volumes fantasmas num dia so, e os
         montes orfaos de 21, 19 e 18/08 mostram que vinha acontecendo ha
         semanas. Uma fila que mostra o que nao existe e uma fila que a equipe
         aprende a ignorar — e ai o volume que falta de verdade some junto. */
      /* ⚠️ A ETIQUETA SO COM "Envio:" (12/11/2026) nao tem pack nem venda: a
         chave dela e o numero do envio. Sem esta terceira chave, cada upload do
         mesmo PDF gravava essas vendas de novo.
         ⚠️ E O ENVIO VALE NOS DOIS SENTIDOS (③ REVISAO). O numero e o do codigo
         de barras, e a etiqueta de sempre tambem o traz: a mesma venda pode
         subir num formato e voltar no outro. Por isso toda etiqueta com envio
         confere o `e:`, e o volume de antes do deploy (lote.envio vazio) entra
         no `seen` pelo numero de 10 a 12 digitos que ja esta nos `codes` dele —
         a mesma regua do envioDaEtiqueta (pack e venda tem 16).
         ⚠️ ENVIO IGUAL COM PACK OU VENDA DIFERENTES NAO E A MESMA ETIQUETA (③
         REVISAO r2): e a regua do religar (R-PDF-07). Recusar faria a venda
         nova sumir calada, so como "+1 repetida". Por isso cada envio guarda
         o pack e a venda do volume dono, e so recusa quando nao divergem. */
      const seen=new Set(), donoEnvio=new Map();
      const marcaEnvio=(d,dono)=>{ if(!donoEnvio.has(d)) donoEnvio.set(d,{packId:dono.packId||null, venda:dono.venda||null}); };
      db.prepare("SELECT packId,venda,envio,codes FROM lote").all().forEach(r=>{
        if(r.packId)seen.add('p:'+r.packId); if(r.venda)seen.add('v:'+r.venda); if(r.envio)marcaEnvio(r.envio,r);
        else { let cs=[]; try{ cs=JSON.parse(r.codes||'[]'); }catch(e){}
          (Array.isArray(cs)?cs:[]).forEach(c=>{ const d=String(c||''); if(/^\d{10,12}$/.test(d)) marcaEnvio(d,r); }); }
      });
      const chaveEnvio=o=>o.envio||null;
      const envioRepetido=o=>{
        const d=o.envio && donoEnvio.get(o.envio); if(!d) return false;
        if(o.packId && d.packId && o.packId!==d.packId) return false;
        if(o.venda && d.venda && o.venda!==d.venda) return false;
        return true;
      };
      const ins=db.prepare("INSERT INTO lote (codigo,cor,buyer,city,nf,packId,venda,codes,srcfile,labelPage,danfePage,estagio,bloqueio,descricao,despachar_em,modalidade,envio) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
      const existe=db.prepare('SELECT 1 FROM skus WHERE codigo=?');
      const famVista=db.prepare('SELECT prefixo,vezes FROM familia_sku WHERE familia=?');
      const famGrava=db.prepare(`INSERT INTO familia_sku (familia,prefixo,vezes) VALUES (?,?,1)
        ON CONFLICT(familia,prefixo) DO UPDATE SET vezes=vezes+1, visto_em=datetime('now','localtime')`);
      const insItem=db.prepare(`INSERT INTO lote_item (lote_id,codigo,qtd,cor,descricao,origem)
        VALUES (?,?,?,?,?,'folha')`);
      /* A VENDA REPETIDA CUJO PDF SUMIU VOLTA A TER PDF (27/10/2026). O cron
         apaga os PDFs em 7 dias, e a reimpressao manda "suba o PDF de novo" —
         mas a dedup pulava a venda sem religar o arquivo, e subir de novo nao
         destravava nada. Religar e SO apontar o arquivo e as paginas: a venda
         continua repetida (nao volta pra fila, nao ganha linha, nao mexe em
         estoque), e quem ja tem PDF no disco nao troca de papel.
         Pack e venda tem que bater os dois, quando os dois existem: a mesma
         venda com outro pack e outra etiqueta, e religar trocaria o papel da
         caixa. */
      const achaRepetida=db.prepare(`SELECT id,packId,venda,srcfile FROM lote
        WHERE (? IS NOT NULL AND packId=?) OR (? IS NOT NULL AND venda=?)
           OR (? IS NOT NULL AND (envio=? OR codes LIKE ?))`);
      const religa=db.prepare('UPDATE lote SET srcfile=?, labelPage=?, danfePage=? WHERE id=?');
      const pdfNoDisco=a=>{ try{ return !!a && fs.existsSync(a); }catch(e){ return false; } };
      function religar(o){
        if(o.labelPage==null) return 0;
        let n=0;
        const e=chaveEnvio(o);
        for(const v of achaRepetida.all(o.packId||null,o.packId||null,o.venda||null,o.venda||null,e,e,e?'%"'+e+'"%':null)){
          if(pdfNoDisco(v.srcfile)) continue;
          if(o.packId && v.packId && o.packId!==v.packId) continue;
          if(o.venda && v.venda && o.venda!==v.venda) continue;
          religa.run(fname,o.labelPage,o.danfePage==null?null:o.danfePage,v.id); n++;
        }
        return n;
      }
      /* AS CAIXAS DAS VENDAS REPETIDAS (15/12/2026): subir de novo o PDF que
         foi marcado na coleta errada, na caixa da coleta certa, é o jeito mais
         simples de trocar a coleta dele. Aqui só se guarda QUAIS caixas já
         existiam — com a mesma régua do religar (pack e venda batendo) —; o
         upload pergunta antes de mover, e só move com `mover_repetidas`. */
      const repIds=new Set(), novosIds=[];
      function guardarRepetida(o){
        const e=chaveEnvio(o);
        for(const v of achaRepetida.all(o.packId||null,o.packId||null,o.venda||null,o.venda||null,e,e,e?'%"'+e+'"%':null)){
          if(o.packId && v.packId && o.packId!==v.packId) continue;
          if(o.venda && v.venda && o.venda!==v.venda) continue;
          repIds.add(v.id);
        }
      }
      let qtdDuvida=0;
      let novos=0,rep=0,religadas=0,semsku=0,bloq=0,divs=0,coleta=0,modal=0,pacotes=0,naoFecha=0,variasPecas=0; const desconhecidos={};
      db.transaction(()=>{ for(const o of orders){
        if((o.packId&&seen.has('p:'+o.packId))||(o.venda&&seen.has('v:'+o.venda))||envioRepetido(o)){ rep++; if(religar(o)) religadas++; guardarRepetida(o); continue; }
        if(o.packId)seen.add('p:'+o.packId); if(o.venda)seen.add('v:'+o.venda); if(o.envio)marcaEnvio(o.envio,o);
        const sku=(o.sku||'').trim().toUpperCase();
        const ok = sku && existe.get(sku);
        let est='pendente', motivo=null, conflito=o.conflito;

        /* CONFERENCIA 5 — a familia do anuncio contra o prefixo do SKU.
           Acusa so quando ha regra consolidada: a familia ja foi vista >= 5
           vezes com OUTRO prefixo e nunca com este. Familia nova, prefixo novo
           ou pouca historia nao param ninguem — o sistema aprende primeiro. */
        const fam=familiaDe(o.descricao), pre=prefixoDe(sku);
        if(fam && pre){
          const vistos=famVista.all(fam);
          const desteAqui=vistos.find(v=>v.prefixo===pre);
          const consolidado=vistos.find(v=>v.prefixo!==pre && v.vezes>=APRENDIZADO);
          if(!desteAqui && consolidado)
            conflito=(conflito?conflito+' · ':'')+
              'o anuncio "'+String(o.descricao||'').slice(0,40)+'" sempre foi '+consolidado.prefixo+', e o SKU e '+sku;
          else famGrava.run(fam,pre);
        }

        /* A divergencia vem PRIMEIRO: um volume em que as leituras da folha
           discordam nao pode ser liberado por cadastro de SKU, porque nao e o
           cadastro que esta em duvida — e qual peca o cliente comprou. */
        if(conflito){ est='bloqueado'; bloq++; divs++; motivo='divergencia: '+conflito; }
        /* A ETIQUETA COM MAIS DE UM PRODUTO (§5-B, armadilha #23).
           Vem logo DEPOIS da divergencia e ANTES de tudo o mais porque a
           pergunta e sobre o CONTEUDO DA CAIXA, e nenhuma das travas seguintes
           responde por ele: cadastrar SKU nao diz quantas persianas vao dentro,
           e escolher agencia ou coleta muito menos.
           Ate 15/09/2026 este volume passava com conflito NULL e as pecas dos
           irmaos sumiam sem uma linha de aviso. Reter e o que a regra do dono
           manda fazer com etiqueta que o sistema nao conhece (§8-B): a gestao
           abre o pedido no ML, confere os SKUs e assina. */
        /* ⚠️ SO O PACOTE DE VARIOS SKUs RETEM — a caixa de N unidades do MESMO
           SKU nao. As duas levam mais de uma persiana, mas a PERGUNTA e outra:

             2 SKUs  o sistema leu a peca a mais por AUSENCIA de campos (§5-B).
                     Sinal fraco, leitura que pode estar errada → a gestao assina.
             1 SKU   a folha ESCREVEU `Quantidade: 2` no proprio item. Nao ha o
                     que assinar: reter seria parar a venda para alguem clicar
                     "confirmo o que o documento ja diz".

           E venda de 2 unidades e rotina, nao excecao. Trava que dispara no caso
           normal vira desvio que a equipe aprende a fazer (armadilha #6) — e ai
           o pacote de verdade passa junto, no meio do que se destrava sem olhar.

           A protecao do caso de 1 SKU mora onde ela morde: as pecas vao pro
           `lote_item` logo abaixo, a Etiqueta de Venda nao imprime sem o bipe de
           TODAS (§5-B, passo 3) e o estoque baixa por peca. */
        else if(o.itens && o.itens.length>1){
          est='bloqueado'; bloq++; pacotes++;
          const pecas=o.itens.reduce((s,i)=>s+(i.qtd||1),0);
          motivo='pacote: esta etiqueta leva '+pecas+' pecas de '+o.itens.length+' SKUs — '
            +o.itens.map(i=>i.qtd+'x '+i.sku).join(' + ')
            /* O irmao que entrou sem a licenca do pdfFecha (NF 8196): a mesma
               caixa, com a duvida escrita para quem assina. */
            +(o.duvidaQuantidade?' · '+o.duvidaQuantidade:'');
          if(o.duvidaQuantidade) qtdDuvida++;
        }
        /* A QUANTIDADE EM DUVIDA (27/10/2026, spec CONFERENCIA-DA-QUANTIDADE).
           As leituras da folha discordam sobre quantas persianas vao nesta
           caixa. Vai para o MESMO card do pacote, e nao para um prefixo novo:
           a pergunta e a mesma ("o que vai nesta caixa?"), quem responde e a
           mesma pessoa (`pacote.assinar`, decisao do dono) e o card ja sabe
           mostrar e corrigir as pecas — que vao pre-preenchidas com o MAIOR
           numero lido. */
        else if(o.duvidaQuantidade){
          est='bloqueado'; bloq++; qtdDuvida++;
          motivo='pacote: quantidade em duvida — '+o.duvidaQuantidade
            +' — confira o pedido no Mercado Livre';
        }
        /* A FOLHA TEM ITEM SEM DONO E O PDF NAO FECHA (§5-B).
           Aqui o sistema NAO SABE se aquele item e peca a mais nesta caixa ou
           item legitimo que perdeu pack, venda e comprador na leitura — as duas
           tem a mesma cara, e levam a caixas diferentes. Inventar um pacote
           juntaria duas vendas separadas; ignorar o item deixaria peca sumir de
           novo. Entao retem e conta o que viu.

           VAI COMO `divergencia:` DE PROPOSITO, e nao com prefixo proprio: e
           literalmente uma duvida de LEITURA da folha — a mesma familia da
           conferencia 1 —, e o card vermelho que ja existe sabe resolve-la
           (escolher o SKU, com campo que aceita bipe). Prefixo novo custaria
           mais uma tela, mais um resolvedor e mais uma guarda no server.js pra
           responder a mesma pergunta que o de sempre. */
        else if(o.folhaNaoFecha){
          est='bloqueado'; bloq++; divs++; naoFecha++;
          motivo='divergencia: '+o.folhaNaoFecha
            +' — confira o pedido no Mercado Livre, ou suba o PDF de novo';
        }
        /* A ETIQUETA EM FORMATO QUE O SISTEMA NAO CONHECE (§8-B, armadilha #21).
           A modalidade e lida da linha "Despachar:", e so os dois formatos
           conhecidos decidem. Linha diferente, ou sem linha, e o Mercado Livre
           mudando a etiqueta — e ai NINGUEM adivinha se a caixa vai pro carro
           ou pro caminhao da coleta: regra do dono, vai pra Bloqueados e a
           gestao decide (POST /api/modalidade/resolver). Fica com modalidade
           NULL ate la; o texto cru vai no motivo, pra pessoa ver o que o ML
           escreveu. Vem DEPOIS da divergencia (a peca errada e mais grave) e
           ANTES do SKU (cadastrar SKU nao responde esta pergunta). */
        else if(o.modalidade==null || o.modalidade==='desconhecida'){
          est='bloqueado'; bloq++; modal++;
          motivo='modalidade: '+(o.modalidade==null ? 'a etiqueta veio SEM a linha "Despachar:"'
            : 'a linha "Despachar:" veio num formato novo — "'+String(o.despachoLinha||'').slice(0,80)+'"');
        }
        else if(!ok){ est='bloqueado'; bloq++; motivo='sku_nao_cadastrado';
          const k=sku||'(sem SKU na folha)'; desconhecidos[k]=(desconhecidos[k]||0)+1; }
        if(!o.sku) semsku++;
        if(o.modalidade==='coleta') coleta++;
        const modGravada=(o.modalidade==='agencia'||o.modalidade==='coleta')?o.modalidade:null;
        const r=ins.run(sku||null,o.cor,o.buyer,o.city,o.nf,o.packId,o.venda,JSON.stringify(o.codes||[]),fname,o.labelPage,o.danfePage,est,motivo,o.descricao||null,o.despacharEm||null,modGravada,o.envio||null); novos++; novosIds.push(Number(r.lastInsertRowid));
        if(saida){
          const m=SAIDAS.motivoSemMarca(saida,{despacharEm:o.despacharEm||null, modalidade:modGravada});
          if(m) marca[m]++; else { marcar.run(saida.id, r.lastInsertRowid); marca.marcadas++; }
        }
        /* AS PECAS DA CAIXA SAO GRAVADAS MESMO COM O VOLUME RETIDO — ou melhor,
           JUSTAMENTE por ele estar retido: e esta lista que a gestao vai ler na
           tela pra assinar os SKUs. `origem='folha'` marca que quem disse isso
           foi o documento, e nao uma pessoa; a decisao da gestao reescreve com
           `origem='gestao'`, e as duas se distinguem depois. */
        if(o.itens){
          for(const it of o.itens)
            insItem.run(r.lastInsertRowid, String(it.sku||'').toUpperCase()||null,
                        it.qtd||1, it.cor||null, it.descricao||null);
          variasPecas++;
        }
      }})();
      /* A VENDA DA FOLHA SEM ETIQUETA FICA GRAVADA (fase 1-B da spec
         CONFERENCIA-DA-QUANTIDADE, 27/10/2026). Ela nao vira caixa — sem
         etiqueta nao ha o que imprimir —, mas tambem nao pode sumir: a NF 8301
         ficou fora de tela nenhuma, ATRASOU no Mercado Livre e saiu impressa
         por fora, sem conferencia e com o saldo 1 acima. */
      /* quem subiu este PDF numa saída: é quem pode trocar a coleta dele depois
         (coleta_horario.moverPdf). Falhar aqui não derruba o upload. */
      /* desde 15/12/2026 TODO PDF fica registrado, também o que não trouxe venda
         nova (o mesmo PDF subido de novo), com as vendas que ele trazia: é a
         conta do arquivo que a 103 mostra ("N vendas nesta coleta"). */
      /* as repetidas que estão em outra coleta: pergunta (`repetidas_fora`), ou
         move, se a pessoa já confirmou (`mover_repetidas`). Falhar aqui não
         derruba o upload: a resposta diz o motivo. */
      let repetidasFora=null, repetidasMovidas=null;
      if(saida && saida.tipo==='coleta' && repIds.size){
        try{
          if(req.body && req.body.mover_repetidas===true)
            repetidasMovidas=SAIDAS.moverCaixas(db,[...repIds],saida.id,Object.assign({origem:'upload'},QUEM.pessoa(req)));
          else repetidasFora=SAIDAS.repetidasFora(db,[...repIds],saida);
        }catch(e){ repetidasMovidas={erro:e.message}; }
      }
      /* desde 15/12/2026 TODO PDF fica registrado, também o que não trouxe venda
         nova (o mesmo PDF subido de novo), com as vendas que ele trazia: é a
         conta do arquivo que a 103 mostra ("N vendas nesta coleta"). De quem é
         cada venda (as `proprias`) o registro decide pelo que ficou na saída
         dele (③ REVISÃO). */
      try{
        SAIDAS.registrarUpload(db, fname, saida, QUEM.pessoa(req), { vendas:[...novosIds, ...repIds], novas:novos, no_arquivo:orders.length,
          confirmacao: !!(req.body && req.body.mover_repetidas===true), pergunta: req.body && req.body.arquivo_pergunta });
      }catch(e){ console.error('[upload] registrar quem subiu: '+e.message); }
      /* a conta do arquivo, depois de mover: onde está cada venda dele agora */
      let noPdf=null;
      try{ noPdf=Object.assign({no_arquivo:orders.length, novas:novos},
        SAIDAS.contaDoPdf(db,[...novosIds,...repIds], saida ? saida.id : null)); }
      catch(e){ console.error('[upload] a conta do arquivo: '+e.message); }
      const se=gravarSemEtiqueta((orders.conta&&orders.conta.semEtiqueta)||[], fname);
      /* E A CONTA QUE NAO FECHA SEM EXPLICACAO TAMBEM FICA (central de
         pendencias, fase 2): o aviso do upload aparecia uma vez e sumia. */
      const ca=gravarContaAberta(orders.conta, fname, orders);
      /* O QUE A ETIQUETA TRAZ E NAO SE LEU (spec AVISO-ETIQUETA-DIFERENTE,
         21/12/2026): o aviso vai na resposta, e a pendencia fica gravada ate
         alguem de nivel Admin resolver. Falhar aqui nao derruba o upload. */
      let etqFalhas=orders.falhas||[], etqNovas=0, etqAberta=null;
      try{ etqNovas=ETQ_FALHA.gravar(db, etqFalhas, fname, orders);
            etqAberta=ETQ_FALHA.abertasDosCampos(db, etqFalhas.map(f=>f.campo)); }
      catch(e){ console.error('[upload] gravar a falha da etiqueta: '+e.message); }
      /* A URGÊNCIA ENTRA SOZINHA (spec PRODUCAO-SO-DO-PDF, D1, 05/11/2026,
         R-PRD-01): a venda sem estoque deste PDF vira ordem do dia agora, para
         quem quer que suba. Até ali só entrava quando um Admin clicava
         "Lançar N urgentes", e quem é Operação nem via o botão. É o mesmo
         recálculo idempotente da rota (R-URG-02). Falhar aqui não derruba o
         upload — as vendas já estão gravadas —, mas vai para o log e a
         resposta diz `urgentes:null`. */
      let urgentes=null;
      try{ urgentes=db.transaction(()=>URGENCIA.aplicar(db))().urgentes; }
      catch(e){ console.error('[upload] aplicar a urgência falhou: '+e.message); }
      /* `coleta` vai na resposta pra quem subiu o PDF ver na hora quantos
         volumes o caminhao vai buscar — e estranhar se der zero num PDF de
         coleta, ou o lote inteiro num PDF de agencia (a marca e fraca).
         `modalidade_duvida` e o que ficou retido por formato desconhecido. */
      /* `conta_pdf`: as persianas que a folha declara contra as que o sistema
         gravou para este PDF (leitura L4). Nao retem ninguem — quando nao
         fecha, nao da para dizer qual caixa ficou com menos —, mas a tela
         mostra em vermelho, para alguem olhar antes de imprimir. */
      res.json({ok:true,total:orders.length,novos,repetidas:rep,religadas,urgentes,
                quantidade_duvida:qtdDuvida, conta_pdf:orders.conta||null,
                sem_etiqueta_novas:se.novas, sem_etiqueta_resolvidas:se.resolvidas,
                conta_aberta_nova:ca,
                etiqueta_falhas:etqFalhas.map(f=>Object.assign({},f,{frase:ETQ_CAMPOS.frase(f)})),
                etiqueta_falha_nova:etqNovas,
                /* null = nao consegui registrar a pendencia (o log diz) */
                etiqueta_falha_aberta:etqAberta,
                sem_sku:semsku,bloqueados:bloq,divergencias:divs,coleta,modalidade_duvida:modal,
                pacotes, folha_nao_fecha:naoFecha, varias_pecas:variasPecas,
                saida: saida ? Object.assign({id:saida.id, tipo:saida.tipo, rotulo:SAIDAS.rotulo(saida),
                         arquivo:require('path').basename(fname)}, marca)
                     : {sem_saida:true, dia_seguinte:diaSeguinte},
                repetidas_fora:repetidasFora, repetidas_movidas:repetidasMovidas, no_pdf:noPdf,
                desconhecidos:Object.keys(desconhecidos).map(k=>({sku:k,qtd:desconhecidos[k]}))});
    }catch(e){ console.error(e); res.status(500).json({erro:String(e.message||e)}); }
  });
  /* Duas listas, porque sao dois problemas com solucoes diferentes: SKU fora do
     cadastro se resolve cadastrando (e o §6 libera sozinho), divergencia de
     leitura se resolve escolhendo qual peca o cliente comprou. Misturar as duas
     numa contagem so esconderia a segunda, que e a grave. */
  app.get('/api/bloqueados',(req,res)=>{
    res.json(db.prepare(`SELECT codigo, COUNT(*) qtd, GROUP_CONCAT(DISTINCT buyer) compradores
      FROM lote WHERE estagio='bloqueado' AND COALESCE(bloqueio,'') NOT LIKE 'divergencia%'
        AND COALESCE(bloqueio,'') NOT LIKE 'modalidade%'
        AND COALESCE(bloqueio,'') NOT LIKE 'pacote%'
      GROUP BY codigo ORDER BY qtd DESC`).all());
  });

  /* ── A VENDA DA FOLHA SEM ETIQUETA (fase 1-B, 27/10/2026) ────────────────
     O ML pos a venda na folha e a etiqueta dela nao veio no PDF. O sistema
     nunca cria a caixa, a venda fica fora de tela nenhuma e atrasa no ML —
     ate alguem imprimir por fora (a NF 8301). A lista fica em Admin →
     Bloqueados, o lugar unico das pendencias (decisao do dono), e a Etiqueta
     de Venda mostra so uma linha apontando para la.
     Sai da lista de dois jeitos: SOZINHA, quando um PDF traz a etiqueta (a
     caixa entra em `lote` com a venda ou o pack), ou por uma PESSOA, com
     motivo: cancelada no ML, ou saiu por fora do sistema. */
  db.exec(`CREATE TABLE IF NOT EXISTS venda_sem_etiqueta (
    id INTEGER PRIMARY KEY AUTOINCREMENT, venda TEXT, packId TEXT, sku TEXT,
    qtd INTEGER DEFAULT 1, pdf TEXT,
    visto_em TEXT DEFAULT (datetime('now','localtime')), ultimo_visto_em TEXT,
    resolvida_em TEXT, resolucao TEXT, resolvida_por TEXT, motivo TEXT,
    teste INTEGER DEFAULT 0, resolvida_por_id INTEGER)`);
  // Quem resolveu, pelo id (QUEM-FEZ-E-REVISAO fase 7). No fim (§17).
  try{ db.exec("ALTER TABLE venda_sem_etiqueta ADD COLUMN resolvida_por_id INTEGER"); }catch(e){}
  function gravarSemEtiqueta(lista, arquivo){
    let novas=0, resolvidas=0;
    /* Preparadas AQUI, e nao no carregamento do modulo: os testes de outras
       rotas montam um `lote` reduzido (sem `venda`), e uma consulta preparada
       no `require` derrubaria o modulo inteiro antes de existir rota. */
    const temCaixa=db.prepare(`SELECT 1 FROM lote WHERE (? IS NOT NULL AND venda=?) OR (? IS NOT NULL AND packId=?) LIMIT 1`);
    const abertaDe=db.prepare(`SELECT id FROM venda_sem_etiqueta WHERE resolvida_em IS NULL
      AND ((? IS NOT NULL AND venda=?) OR (? IS NOT NULL AND packId=?))`);
    db.transaction(()=>{
      for(const v of lista){
        const ve=v.venda||null, pk=v.packId||null;
        if(temCaixa.get(ve,ve,pk,pk)) continue;      // a etiqueta ja entrou por outro PDF
        const a=abertaDe.get(ve,ve,pk,pk);
        if(a){ db.prepare("UPDATE venda_sem_etiqueta SET ultimo_visto_em=datetime('now','localtime') WHERE id=?").run(a.id); continue; }
        db.prepare('INSERT INTO venda_sem_etiqueta (venda,packId,sku,qtd,pdf) VALUES (?,?,?,?,?)')
          .run(ve, pk, v.sku||null, Math.max(1,v.qtd||1), arquivo?require('path').basename(arquivo):null);
        novas++;
      }
      /* A etiqueta chegou: a caixa existe em `lote` com a venda ou o pack. */
      resolvidas=db.prepare(`UPDATE venda_sem_etiqueta SET resolvida_em=datetime('now','localtime'),
          resolucao='etiqueta', resolvida_por='sistema'
        WHERE resolvida_em IS NULL AND EXISTS (SELECT 1 FROM lote l WHERE
          (venda_sem_etiqueta.venda IS NOT NULL AND l.venda=venda_sem_etiqueta.venda)
          OR (venda_sem_etiqueta.packId IS NOT NULL AND l.packId=venda_sem_etiqueta.packId))`).run().changes;
    })();
    return {novas, resolvidas};
  }
  app.get('/api/semetiqueta',(req,res)=>{
    res.json(db.prepare(`SELECT id,venda,packId,sku,qtd,pdf,visto_em,ultimo_visto_em,
        CAST(julianday(date('now','localtime')) - julianday(date(visto_em)) AS INTEGER) dias
      FROM venda_sem_etiqueta WHERE resolvida_em IS NULL ORDER BY visto_em, id`).all());
  });
  /* ── O PDF CUJA CONTA NAO FECHA (central de pendencias, fase 2, 27/10/2026)
     A conta do PDF (leitura L4) compara as persianas da folha com as que o
     sistema gravou. A diferenca que uma venda sem etiqueta explica ja tem o
     card dela; o `resto` — o que nenhuma explicacao cobre, para mais ou para
     menos — aparecia so no aviso do upload e sumia quando a tela fechava, o
     mesmo modo de falhar da NF 8301. Agora ele fica gravado ate uma PESSOA
     resolver: quem julga se o PDF veio estranho ou se faltou peca e o dono,
     olhando o papel e o pedido no Mercado Livre (decisao de 27/10/2026). O
     sistema nao decide nada sozinho.
     Uma linha por PDF, e o que identifica o PDF sao as VENDAS dele (pack ou
     venda de cada etiqueta) e a conta, e nao os bytes do arquivo: o mesmo PDF
     baixado de novo do ML vem com outra data de criacao dentro, e abriria
     outra linha. Assim, subir de novo nao abre outra, e o que ja foi
     resolvido nao reabre. */
  db.exec(`CREATE TABLE IF NOT EXISTS pdf_conta_aberta (
    id INTEGER PRIMARY KEY AUTOINCREMENT, hash TEXT, pdf TEXT, nfs TEXT, etiquetas INTEGER,
    folha INTEGER, sistema INTEGER, resto INTEGER,
    visto_em TEXT DEFAULT (datetime('now','localtime')), ultimo_visto_em TEXT,
    resolvida_em TEXT, resolucao TEXT, resolvida_por TEXT, motivo TEXT,
    teste INTEGER DEFAULT 0, resolvida_por_id INTEGER)`);
  // Quem resolveu, pelo id (QUEM-FEZ-E-REVISAO fase 7). No fim (§17).
  try{ db.exec("ALTER TABLE pdf_conta_aberta ADD COLUMN resolvida_por_id INTEGER"); }catch(e){}
  /* As NFs do PDF, em faixa: e por elas que se acha o papel. O nome do arquivo
     gravado e um numero de relogio, que nao diz nada a quem procura. */
  function faixaDeNfs(orders){
    const n=[...new Set((orders||[]).map(o=>String(o.nf||'').trim()).filter(Boolean))]
      .sort((a,b)=>(+a||0)-(+b||0)||a.localeCompare(b));
    if(!n.length) return null;
    return n.length===1 ? 'NF '+n[0] : 'NFs '+n[0]+' a '+n[n.length-1]+' ('+n.length+')';
  }
  function gravarContaAberta(conta, arquivo, orders){
    if(!conta || conta.fecha || !conta.resto) return 0;
    const vendas=(orders||[]).map(o=>String(o.packId||o.venda||o.nf||'?')).sort().join(',');
    const hash=require('crypto').createHash('sha1')
      .update(vendas+'|'+conta.folha+'|'+conta.sistema).digest('hex');
    const ja=db.prepare('SELECT id, resolvida_em FROM pdf_conta_aberta WHERE hash=? ORDER BY id DESC LIMIT 1').get(hash);
    if(ja){
      if(!ja.resolvida_em) db.prepare("UPDATE pdf_conta_aberta SET ultimo_visto_em=datetime('now','localtime') WHERE id=?").run(ja.id);
      return 0;
    }
    db.prepare(`INSERT INTO pdf_conta_aberta (hash,pdf,nfs,etiquetas,folha,sistema,resto) VALUES (?,?,?,?,?,?,?)`)
      .run(hash, arquivo?require('path').basename(arquivo):null, faixaDeNfs(orders), (orders||[]).length,
           conta.folha, conta.sistema, conta.resto);
    return 1;
  }
  /* A ETIQUETA DO ML COM CAMPO QUE NAO SE LE (AVISO-ETIQUETA-DIFERENTE):
     o card da 204 lista e resolve, com motivo. */
  ETQ_FALHA.criar(db);
  app.get('/api/etiquetafalha',(req,res)=>res.json(ETQ_FALHA.abertas(db)));
  app.post('/api/etiquetafalha/resolver',(req,res)=>{
    const b=req.body||{};
    const r=ETQ_FALHA.resolver(db, b.id, String(b.resolucao||''), b.motivo, QUEM.pessoa(req));
    if(!r.ok) return res.status(r.status).json({erro:r.erro});
    try{ app.locals.acesso.auditar(req,'expedicao','resolver_etiqueta_falha',r.linha.id,
      (ETQ_CAMPOS.CAMPOS[r.linha.campo]||r.linha.campo)+' — '+ETQ_FALHA.RESOLUCAO[String(b.resolucao)]+' — '+String(b.motivo||'').trim()); }catch(e){}
    res.json({ok:true});
  });
  app.get('/api/contaaberta',(req,res)=>{
    res.json(db.prepare(`SELECT id,pdf,nfs,etiquetas,folha,sistema,resto,visto_em,ultimo_visto_em,
        CAST(julianday(date('now','localtime')) - julianday(date(visto_em)) AS INTEGER) dias
      FROM pdf_conta_aberta WHERE resolvida_em IS NULL ORDER BY visto_em, id`).all());
  });
  const RESOLUCAO_CONTA={conferido:'conferi, o sistema está certo', corrigido:'corrigi o que faltava'};
  app.post('/api/contaaberta/resolver',(req,res)=>{
    const b=req.body||{};
    const id=Number(b.id), resolucao=String(b.resolucao||''), motivo=String(b.motivo||'').trim();
    if(!id) return res.status(400).json({erro:'informe o PDF'});
    if(!RESOLUCAO_CONTA[resolucao]) return res.status(400).json({erro:'escolha: conferi, o sistema está certo — ou corrigi o que faltava'});
    if(!motivo) return res.status(400).json({erro:'escreva o motivo — o que você conferiu, ou o que corrigiu e como'});
    const c=db.prepare('SELECT * FROM pdf_conta_aberta WHERE id=?').get(id);
    if(!c) return res.status(404).json({erro:'PDF não encontrado. Atualize a lista.'});
    if(c.resolvida_em) return res.status(409).json({erro:'este PDF já foi resolvido em '+c.resolvida_em});
    const quem=QUEM.nomeDe(req), quemId=QUEM.idDe(req);
    db.prepare(`UPDATE pdf_conta_aberta SET resolvida_em=datetime('now','localtime'), resolucao=?,
      resolvida_por=?, resolvida_por_id=?, motivo=? WHERE id=?`).run(resolucao, quem, quemId, motivo, id);
    try{ app.locals.acesso.auditar(req,'expedicao','resolver_conta_aberta',id,
      (c.nfs||c.pdf||'')+': folha '+c.folha+' × sistema '+c.sistema+' — '+RESOLUCAO_CONTA[resolucao]+' — '+motivo); }catch(e){}
    res.json({ok:true});
  });

  const RESOLUCAO={cancelada:'cancelada no Mercado Livre', por_fora:'saiu por fora do sistema'};
  app.post('/api/semetiqueta/resolver',(req,res)=>{
    const b=req.body||{};
    const id=Number(b.id), resolucao=String(b.resolucao||''), motivo=String(b.motivo||'').trim();
    if(!id) return res.status(400).json({erro:'informe a venda'});
    if(!RESOLUCAO[resolucao]) return res.status(400).json({erro:'escolha: cancelada no Mercado Livre, ou saiu por fora do sistema'});
    if(!motivo) return res.status(400).json({erro:'escreva o motivo — é o registro de por que esta venda saiu da lista'});
    const v=db.prepare('SELECT * FROM venda_sem_etiqueta WHERE id=?').get(id);
    if(!v) return res.status(404).json({erro:'venda nao encontrada'});
    if(v.resolvida_em) return res.status(409).json({erro:'esta venda ja foi resolvida em '+v.resolvida_em});
    const quem=QUEM.nomeDe(req), quemId=QUEM.idDe(req);
    db.prepare(`UPDATE venda_sem_etiqueta SET resolvida_em=datetime('now','localtime'), resolucao=?,
      resolvida_por=?, resolvida_por_id=?, motivo=? WHERE id=?`).run(resolucao, quem, quemId, motivo, id);
    try{ app.locals.acesso.auditar(req,'expedicao','resolver_sem_etiqueta',id,
      'venda '+(v.venda||v.packId)+' ('+v.sku+'): '+RESOLUCAO[resolucao]+' — '+motivo); }catch(e){}
    /* A caixa que saiu por fora nunca foi conferida, entao nunca baixou: o
       saldo ficou alto. Quem corrige e o ajuste em duas pessoas (R-EST-20). */
    res.json({ok:true, aviso: resolucao==='por_fora'
      ? 'A caixa saiu sem conferência: o estoque de '+(v.sku||'')+' ficou '+(v.qtd||1)+' acima. Peça o ajuste em Admin → Estoque, com este motivo.'
      : null});
  });

  /* ── A ETIQUETA COM MAIS DE UM PRODUTO: A GESTAO ASSINA OS SKUs (§5-B) ────
     O volume retido por `pacote:` nao esta em duvida sobre QUAL peca — esta em
     duvida sobre QUANTAS, e quais. O documento ja disse (os itens vem gravados
     em `lote_item` com origem='folha'), mas a folha e justamente o papel que
     acabou de mudar de formato: quem assina e a gestao, com o pedido aberto no
     Mercado Livre.
     A lista vai com o que a peca E (as colunas de `skus`, §7) e nao so o
     codigo — e a mesma informacao que a bancada le pra conferir a persiana. */
  app.get('/api/pacote/pendentes',(req,res)=>{
    const vols=db.prepare(`SELECT id,codigo,buyer,city,nf,packId,venda,envio,data,despachar_em,bloqueio,descricao,modalidade
      FROM lote WHERE estagio='bloqueado' AND bloqueio LIKE 'pacote%'
      ORDER BY data DESC, id DESC`).all();
    const itens=db.prepare(`SELECT i.id,i.codigo,i.qtd,i.cor,i.descricao,i.origem,
        s.largura_cm,s.altura_cm, COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome,
        COALESCE(t.nome,s.tecido_codigo) tecido_nome, m.nome modelo_nome,
        COALESCE(m.exige_medida,1) exige_medida,
        CASE WHEN s.codigo IS NULL THEN 0 ELSE 1 END cadastrado
      FROM lote_item i
      LEFT JOIN skus s ON s.codigo=UPPER(i.codigo)
      LEFT JOIN cor c ON c.codigo=s.cor_codigo
      LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
      LEFT JOIN modelo m ON m.id=s.modelo_id
      WHERE i.lote_id=? ORDER BY i.id`);
    res.json(vols.map(v=>Object.assign({},v,{
      motivo:String(v.bloqueio||'').replace(/^pacote:\s*/,''),
      itens:itens.all(v.id)
    })));
  });

  /* Resolver = alguem ABRIU O PEDIDO NO ML e disse o que vai na caixa.
     A lista mandada SUBSTITUI a da folha: e por isso que o item errado da folha
     tem conserto, e e por isso que a origem passa a ser 'gestao'. */
  app.post('/api/pacote/resolver',(req,res)=>{
    const b=req.body||{};
    const id=Number(b.id);
    const itens=Array.isArray(b.itens)?b.itens:[];
    if(!id) return res.status(400).json({erro:'informe o volume'});
    if(!itens.length) return res.status(400).json({erro:'informe as pecas que vao na caixa'});
    const o=db.prepare('SELECT * FROM lote WHERE id=?').get(id);
    if(!o) return res.status(404).json({erro:'volume nao encontrado'});
    if(!/^pacote/.test(String(o.bloqueio||''))) return res.json({erro:'esse volume nao esta retido por pacote'});

    /* A TRAVA DO §6 CONTINUA DE PE, E AGORA VALE PARA CADA PECA. Antes ela
       olhava so o `lote.codigo`; uma caixa com tres persianas em que a segunda
       nao esta no cadastro passaria com duas conferidas e uma cega. */
    const existe=db.prepare('SELECT 1 FROM skus WHERE codigo=?');
    const limpos=[];
    for(const it of itens){
      const sku=String(it.codigo||'').trim().toUpperCase();
      const qtd=Math.max(1, parseInt(it.qtd,10)||1);
      if(!sku) return res.json({erro:'uma das pecas veio sem SKU'});
      if(!existe.get(sku)) return res.json({erro:'SKU nao cadastrado: '+sku+
        '. Cadastre em Cadastro de SKU e volte aqui — a trava do §6 recusaria a etiqueta de qualquer jeito.'});
      limpos.push({sku,qtd,cor:it.cor||null,descricao:it.descricao||null});
    }
    const quem=QUEM.nomeDe(req), quemId=QUEM.idDe(req);
    /* O `lote.codigo` fica sendo o da PRIMEIRA peca. Ele nao descreve mais a
       caixa inteira — quem descreve e o `lote_item` —, mas continua sendo por
       onde o bipe do SKU acha esta venda na Etiqueta de Venda, e toda tela
       antiga que le `codigo` segue funcionando. */
    db.transaction(()=>{
      db.prepare('DELETE FROM lote_item WHERE lote_id=?').run(id);
      const ins=db.prepare(`INSERT INTO lote_item (lote_id,codigo,qtd,cor,descricao,origem)
        VALUES (?,?,?,?,?,'gestao')`);
      for(const it of limpos) ins.run(id,it.sku,it.qtd,it.cor,it.descricao);
      db.prepare(`UPDATE lote SET codigo=?, estagio='pendente', bloqueio=NULL,
        bloqueio_resolvido=?, resolvido_por=?, resolvido_por_id=?, resolvido_em=datetime('now','localtime')
        WHERE id=?`).run(limpos[0].sku, o.bloqueio, quem, quemId, id);
    })();
    const pecas=limpos.reduce((s,i)=>s+i.qtd,0);
    try{ app.locals.acesso.auditar(req,'expedicao','resolver_pacote',id,
      String(o.bloqueio||'')+'  ->  '+limpos.map(i=>i.qtd+'x '+i.sku).join(' + ')+'  ('+pecas+' pecas)'); }catch(e){}
    res.json({ok:true,id,pecas,itens:limpos});
  });

  /* ── ETIQUETA EM FORMATO DESCONHECIDO: A GESTAO DECIDE (§8-B) ─────────────
     O volume retido por `modalidade:` nao e duvida de peca nem de cadastro — e
     o Mercado Livre tendo mudado a etiqueta. A pergunta e uma so: esta caixa
     vai pro carro (agencia) ou pro caminhao (coleta)? Quem responde e a gestao,
     olhando o pedido no ML. A decisao grava a modalidade E o rastro (o
     bloqueio vira `bloqueio_resolvido`, com quem e quando), e o volume so vira
     `pendente` se o SKU estiver cadastrado — senao continua bloqueado, agora
     pelo §6, que e a proxima trava da fila. */
  app.get('/api/modalidade/pendentes',(req,res)=>{
    res.json(db.prepare(`SELECT id,codigo,buyer,city,nf,packId,venda,envio,data,despachar_em,bloqueio,descricao
      FROM lote WHERE estagio='bloqueado' AND bloqueio LIKE 'modalidade%'
      ORDER BY data DESC, id DESC`).all()
      .map(r=>Object.assign({},r,{motivo:String(r.bloqueio||'').replace(/^modalidade:\s*/,'')})));
  });
  app.post('/api/modalidade/resolver',(req,res)=>{
    const b=req.body||{};
    const mod=String(b.modalidade||'').toLowerCase();
    if(mod!=='agencia' && mod!=='coleta') return res.status(400).json({erro:'modalidade tem que ser agencia ou coleta'});
    const ids=(Array.isArray(b.ids)?b.ids:[b.id]).map(Number).filter(n=>n>0);
    if(!ids.length) return res.status(400).json({erro:'informe o(s) volume(s)'});
    const quem=QUEM.nomeDe(req), quemId=QUEM.idDe(req);
    const existe=db.prepare('SELECT 1 FROM skus WHERE codigo=?');
    let liberados=0, aindaSemSku=0, ignorados=0;
    db.transaction(()=>{ for(const id of ids){
      const o=db.prepare('SELECT id,codigo,bloqueio,estagio FROM lote WHERE id=?').get(id);
      if(!o || o.estagio!=='bloqueado' || !/^modalidade/.test(String(o.bloqueio||''))){ ignorados++; continue; }
      const cadastrado = o.codigo && existe.get(String(o.codigo).toUpperCase());
      db.prepare(`UPDATE lote SET modalidade=?, estagio=?, bloqueio=?,
          bloqueio_resolvido=?, resolvido_por=?, resolvido_por_id=?, resolvido_em=datetime('now','localtime') WHERE id=?`)
        .run(mod, cadastrado?'pendente':'bloqueado', cadastrado?null:'sku_nao_cadastrado', o.bloqueio, quem, quemId, id);
      if(cadastrado) liberados++; else aindaSemSku++;
      try{ app.locals.acesso.auditar(req,'expedicao','resolver_modalidade',id,
        String(o.bloqueio||'')+'  ->  '+mod+(cadastrado?'':'  (segue bloqueado: SKU sem cadastro)')); }catch(e){}
    }})();
    res.json({ok:true,modalidade:mod,liberados,ainda_sem_sku:aindaSemSku,ignorados});
  });
  /* CONFERENCIA DO QUE JA FOI IMPRESSO.
     A trava do upload so vale pro que entra dali pra frente. Esta rota olha pra
     tras: rele a folha de cada PDF do periodo e compara com o SKU que ficou
     gravado em cada volume. Serve pro dia em que o PDF subiu antes de uma
     correcao, e pro erro que ainda ninguem imaginou — a folha e a unica fonte
     independente que existe do que o cliente comprou.
     E cara (abre e le PDFs), entao roda sob demanda, nunca em intervalo. */
  app.get('/api/auditoria/skus', async (req,res)=>{
    try{
      let dias=parseInt(req.query.dias,10); if(!(dias>=1)) dias=1; if(dias>30) dias=30;
      const {lerFolha,mapasDaFolha,skuDaFolha,itemDaFolha,travasAtivas}=require('./folha');
      const arqs=db.prepare(`SELECT DISTINCT srcfile FROM lote
        WHERE srcfile IS NOT NULL AND data >= date('now','localtime','-'||?||' day')`).all(dias-1)
        .map(r=>r.srcfile).filter(a=>{ try{ return fs.existsSync(a); }catch(e){ return false; } });
      let conferidos=0, semFolha=0; const divergencias=[]; const ilegiveis=[];
      /* Cobertura das travas: quantos volumes cada conferencia do §5 conseguiu
         de fato olhar. Uma trava que para de acusar porque o dado sumiu nao faz
         barulho nenhum — o silencio dela e igual ao silencio de "esta tudo
         certo". Este contador e o que separa os dois. */
      const cobertura={medida:0,cor:0,comprador:0,familia:0};
      const famConsolidada=db.prepare('SELECT 1 FROM familia_sku WHERE familia=? AND vezes>=? LIMIT 1');
      for(const arq of arqs){
        let f; try{ f=await lerFolha(arq); }catch(e){ ilegiveis.push(arq); continue; }
        const mapas=mapasDaFolha(f.blocos);
        const cores=new Set(f.blocos.map(b=>String(b.cor||'').toUpperCase()
          .normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9]/g,'')).filter(c=>c.length>2));
        for(const v of db.prepare('SELECT * FROM lote WHERE srcfile=? ORDER BY id').all(arq)){
          const esperado=skuDaFolha(v,mapas);
          if(!esperado){ semFolha++; continue; }
          conferidos++;
          const t=travasAtivas(v, itemDaFolha(v,f.blocos), cores);
          if(t.medida)cobertura.medida++; if(t.cor)cobertura.cor++; if(t.comprador)cobertura.comprador++;
          /* A conferencia 5 so age quando a familia daquele anuncio ja virou
             regra. Enquanto for produto novo ela nao protege — e isso precisa
             aparecer, senao um catalogo que muda de nomenclatura toda semana
             ficaria eternamente sem essa trava, em silencio. */
          const fam=familiaDe(v.descricao);
          if(fam && famConsolidada.get(fam,APRENDIZADO)) cobertura.familia++;
          if(String(v.codigo||'').toUpperCase()!==String(esperado).toUpperCase())
            divergencias.push({id:v.id,buyer:v.buyer,nf:v.nf,data:v.data,estagio:v.estagio,
                               gravado:v.codigo,folha:esperado,packId:v.packId,venda:v.venda});
        }
      }
      res.json({dias,pdfs:arqs.length,conferidos,sem_folha:semFolha,
                ilegiveis:ilegiveis.length,cobertura,divergencias});
    }catch(e){ console.error(e); res.status(500).json({erro:String(e.message||e)}); }
  });

  /* AS OPCOES SAEM DO CADASTRO, NAO DO TEXTO DO BLOQUEIO.
     A tela montava os botoes dando split("/") no motivo, e isso so devolve SKU
     quando o motivo e "leituras divergem: A / B". Nos outros quatro o botao
     saia com a frase inteira dentro ("descricao diz 160x140 e o SKU e BK...") e
     o resolver recusava, porque aquilo nao e codigo nenhum. Na pratica quatro
     dos cinco motivos retinham o volume PARA SEMPRE — a trava sabia acusar e
     nao sabia liberar, que e o jeito mais rapido de ensinar a equipe a
     desconfiar dela.

     Agora o candidato e conferido contra `skus`: varre o cadastro e fica com os
     codigos que aparecem no texto do motivo. Acha SKU com espaco ("ROLO SOB
     MEDIDA 137x212", §7), que nenhuma quebra por token acharia, e nunca oferece
     um codigo que nao existe — o resolver ia recusar dois cliques depois. */
  const skusParaEscolha=()=>db.prepare(`SELECT s.codigo, s.largura_cm, s.altura_cm,
      COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome,
      COALESCE(t.nome,s.tecido_codigo) tecido_nome,
      m.nome modelo_nome, COALESCE(m.exige_medida,1) exige_medida
    FROM skus s
    LEFT JOIN cor c ON c.codigo=s.cor_codigo
    LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
    LEFT JOIN modelo m ON m.id=s.modelo_id`).all();

  app.get('/api/divergencias',(req,res)=>{
    const rows=db.prepare(`SELECT id,codigo,buyer,city,nf,packId,venda,envio,data,bloqueio,descricao
      FROM lote WHERE estagio='bloqueado' AND bloqueio LIKE 'divergencia%'
      ORDER BY data DESC, id DESC`).all();
    if(!rows.length) return res.json([]);
    const cad=skusParaEscolha();
    res.json(rows.map(r=>{
      const texto=String(r.bloqueio||'').toUpperCase();
      let cand=cad.filter(s=>texto.includes(String(s.codigo).toUpperCase()));
      /* O codigo mais longo manda: achar "KIT32" dentro de "KIT320" ofereceria
         uma peca que o motivo nunca citou. */
      cand=cand.filter(s=>!cand.some(o=>o!==s &&
        String(o.codigo).toUpperCase().includes(String(s.codigo).toUpperCase())));
      /* O QUE ESTA GRAVADO E SEMPRE UMA OPCAO, e vem primeiro. Nas conferencias
         3, 4 e 5 a duvida e entre o codigo e o ANUNCIO — e quem abriu o pedido
         no ML pode muito bem concluir que o codigo estava certo desde o inicio.
         Sem esta opcao, concordar com o sistema era a unica resposta que a tela
         nao aceitava. */
      const atual=cad.find(s=>String(s.codigo).toUpperCase()===String(r.codigo||'').toUpperCase());
      if(atual) cand=[atual].concat(cand.filter(s=>s!==atual));
      return Object.assign({},r,{
        motivos:String(r.bloqueio||'').replace(/^divergencia:\s*/,'').split(' · ').filter(Boolean),
        gravado:r.codigo||null,
        gravado_cadastrado: !!atual,
        opcoes:cand
      });
    }));
  });
  /* Resolver = alguem OLHOU o pedido no Mercado Livre e disse qual e o SKU.
     Nao ha escolha automatica possivel aqui: se houvesse, nao teria bloqueado. */
  app.post('/api/divergencias/resolver',(req,res)=>{
    const b=req.body||{};
    const id=b.id, sku=String(b.codigo||'').trim().toUpperCase();
    if(!id||!sku) return res.status(400).json({erro:'informe o volume e o SKU'});
    const o=db.prepare('SELECT * FROM lote WHERE id=?').get(id);
    if(!o) return res.status(404).json({erro:'volume nao encontrado'});
    if(!/^divergencia/.test(String(o.bloqueio||''))) return res.json({erro:'esse volume nao esta em divergencia'});
    if(!db.prepare('SELECT 1 FROM skus WHERE codigo=?').get(sku))
      return res.json({erro:'SKU nao cadastrado: '+sku+'. Cadastre em Cadastro de SKU e volte aqui — '+
        'a trava do §6 recusaria a etiqueta de qualquer jeito.'});
    /* A DUVIDA VIRA HISTORIA, NAO SOME. O `bloqueio` e apagado porque e ele que
       retem o volume; o texto dele fica guardado ao lado de quem desempatou.
       Volume resolvido as pressas e volume resolvido com o pedido aberto na
       tela sao a mesma linha no banco se ninguem gravar a diferenca. */
    const quem=QUEM.nomeDe(req), quemId=QUEM.idDe(req);
    db.prepare(`UPDATE lote SET codigo=?, estagio='pendente', bloqueio=NULL,
      bloqueio_resolvido=?, resolvido_por=?, resolvido_por_id=?, resolvido_em=datetime('now','localtime')
      WHERE id=?`).run(sku,o.bloqueio,quem,quemId,id);
    try{ app.locals.acesso.auditar(req,'expedicao','resolver_divergencia',id,
      String(o.bloqueio||'')+'  ->  '+sku+(String(o.codigo||'').toUpperCase()===sku?'  (confirmou o que estava gravado)':'')); }catch(e){}
    res.json({ok:true,id:id,codigo:sku,manteve:String(o.codigo||'').toUpperCase()===sku});
  });
  /* A FILA E POR DATA DE DESPACHO, NAO POR DATA DE ENTRADA.
     O que decide se a etiqueta sai hoje e o prazo que o Mercado Livre carimbou
     na etiqueta, nao o dia em que o PDF foi subido: um lote traz volumes de
     varias datas ao mesmo tempo (no PDF de 25/08, cinco datas em 14 etiquetas).
     Entra na fila o que vence hoje, o que ja venceu — atraso tem que gritar,
     nao sumir — e o que nao tem data lida, porque volume invisivel e pior que
     volume cedo demais.
     O filtro por `data` sai: um volume de ontem que vence hoje e trabalho de
     hoje, e era justamente ele que desaparecia. */
  const {filaDoDia}=require('./fila_dia');
  const FILA_HOJE=filaDoDia();
  /* A LISTA E O ROTEIRO DE BUSCA, NAO UM PLACAR.
     Quem esta na expedicao le esta lista e vai PROCURAR as caixas no estoque.
     So o codigo ("BK160140BEGE") serve para quem decorou o catalogo — e a tela
     e usada por gente diferente a cada dia. Por isso vao junto as colunas de
     `skus` (§7): medida, cor, tecido e modelo, que e o que se le na prateleira.
     O JOIN e por UPPER(codigo) porque o lote guarda o codigo como veio da
     folha; skus.codigo e a chave. */
  /* UMA LINHA POR SKU E POR PORTA DE SAIDA (§8-B). A tela mostra duas listas
     lado a lado — Agencia (vai no carro) e Coleta (o caminhao busca) — e o
     mesmo SKU pode estar nas duas, cada um com a sua conta. `modalidade` vem
     ja resolvida ('agencia' | 'coleta') pela regua do carga.js: NULL e
     agencia, a tela nao precisa saber disso. */
  /* ⚠️ A LINHA DA LISTA DO DIA E A DO PAINEL "DEPOIS" SAO A MESMA LINHA — e o
     SELECT e um so desde 23/09/2026. Ate ali o painel do depois tinha consulta
     PROPRIA, com tres colunas (data, codigo, COUNT): sem medida, sem cor, sem
     modelo e **sem estoque**. Duas consequencias, e a segunda e a cara:
       - so o codigo, que serve a quem decorou o catalogo — a mesma coisa que o
         comentario logo acima diz que nao se faz;
       - o painel PROMETE "bipe o SKU e a etiqueta sai, se tiver peca na
         prateleira" e nao dizia quais tinham peca. Convite feito, resposta
         adiada pro bipe: a pessoa ia a prateleira descobrir.
     `porData` e a unica diferenca: o painel quebra por dia, a lista do dia nao.

     `pecas` conta PERSIANA; `qtd` conta CAIXA. Eles sao iguais no dia normal e
     divergem exatamente na venda de varias unidades — e e essa divergencia que
     a tela escreve em ambar. Sem ela a lista dizia "1" para uma caixa de tres
     persianas, e a bancada saia da prateleira com UMA: o erro so aparecia no
     bipe, com a caixa ja montada (o defeito da NF 6490, 16/09/2026).
     Volume sem linha em `lote_item` vale 1 — e o volume de sempre. */
  /* ⚠️ A CAIXA DE VARIAS PERSIANAS NAO ENTRA AQUI (25/09/2026, opcao B do
     dono). Ela aparecia duas vezes na tela — no quadro de cima, por cliente, e
     nesta linha, por SKU — e o dono leu as duas como duas vendas (NF 7044).
     Hoje ela vem inteira do `caixasDeVarias` e a tela a desenha DENTRO da
     coluna da porta de saida dela. Aqui fica so a caixa comum; `pecas` segue na
     resposta (vale `qtd` agora) para tablet com a pagina antiga em cache.
     A regua "mais de uma persiana" e a MESMA do `caixasDeVarias` (SUM(qtd) > 1):
     com duas reguas a caixa sumiria das duas listas, ou apareceria nas duas. */
  // a regua mora no carga.js desde 02/10/2026: o Carregamento faz a mesma pergunta
  /* A COLETA DE HOJE DA CAIXA (COLETA-EM-SEQUENCIA, R-SEQ-02): a marca do
     upload que ainda vale — uma coleta lançada para hoje e de pé. A de outro dia
     ou tirada conta como "sem horário marcado". A 201 desenha um bloco por
     coleta a partir disto. */
  const HOR=a=>`(SELECT h.id FROM saida_horario h WHERE h.id=${a}.horario_id AND h.removido_em IS NULL
      AND h.tipo='coleta' AND h.data=date('now','localtime'))`;
  /* A ATRASADA É A DO `fila_dia.ATRASADA` (COLETA-ATRASADAS-NA-201, R-SEQ-05,
     21/12/2026): o prazo do ML vencido, ou, sem data, a coleta de dia anterior
     ou a venda sem coleta que subiu antes do último dia de coleta. `origem` diz
     de onde ela veio, e a tela a agrupa por isso. Até 21/12/2026 só o prazo
     vencido contava, e a venda de coleta passada sem data caía em "sem horário
     marcado", com cara de venda de hoje. */
  const anteriorHoje=()=>require('./prioridade_dia').saidaAnterior(db);
  const ATRASO=(a,ant)=>`CASE WHEN ${require('./fila_dia').ATRASADA(a,ant)} THEN 1 ELSE 0 END`;
  const ORIG=(a,ant)=>`CASE WHEN ${require('./fila_dia').ATRASADA(a,ant)} THEN ${require('./fila_dia').ORIGEM(a)} ELSE NULL END`;
  const linhasDeSku=(filtro,porData,ant=(porData?null:anteriorHoje()))=>db.prepare(`SELECT l.codigo, COUNT(*) qtd,
      ${porData?'l.despachar_em,':HOR('l')+' horario_id, '+ATRASO('l',ant)+' atrasada, '+ORIG('l',ant)+' origem,'}
      SUM(COALESCE((SELECT SUM(i.qtd) FROM lote_item i WHERE i.lote_id=l.id),1)) pecas,
      CASE WHEN ${COLETA('l')} THEN 'coleta' ELSE 'agencia' END modalidade,
      MIN(l.despachar_em) vence_em,
      SUM(CASE WHEN l.despachar_em IS NOT NULL AND l.despachar_em<date('now','localtime') THEN 1 ELSE 0 END) atrasados,
      s.largura_cm, s.altura_cm,
      COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome,
      COALESCE(t.nome,s.tecido_codigo) tecido_nome,
      m.nome modelo_nome, COALESCE(m.exige_medida,1) exige_medida,
      s.estoque
    FROM lote l
    LEFT JOIN skus s ON s.codigo=UPPER(l.codigo)
    LEFT JOIN cor c ON c.codigo=s.cor_codigo
    LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
    LEFT JOIN modelo m ON m.id=s.modelo_id
    WHERE ${filtro} AND NOT COALESCE(${VARIAS('l')},0)
    GROUP BY ${porData?'l.despachar_em, ':HOR('l')+', '+ATRASO('l',ant)+', '+ORIG('l',ant)+', '}l.codigo, CASE WHEN ${COLETA('l')} THEN 'coleta' ELSE 'agencia' END
    ORDER BY ${porData?'l.despachar_em, ':'atrasados DESC, '}qtd DESC`).all();
  /* O LIVRE, e nao o saldo (CONFERENCIA-E-BAIXA, fase 2-A, 22/10/2026): a peca
     da caixa impressa e nao conferida continua no saldo, e a lista diria "tem"
     de uma peca que a impressao vai recusar. Sob medida fica como esta. */
  function livre(linhas){
    const resv=require('./baixa_dominio').reservados(db);
    linhas.forEach(l=>{ if(l.estoque!=null) l.estoque=l.estoque-(resv[String(l.codigo||'').toUpperCase()]||0); });
    return linhas;
  }
  /* A TARJA "SEM ESTOQUE" CONTA A FILA INTEIRA DO SKU (CONSERTO de 06/11/2026,
     dívida 21): cada linha leva `pedido_hoje` e `falta`, do tarja_estoque.js.
     O JOIN acima passou a usar UPPER, como o da caixa de várias: o código
     escrito em minúscula no lote deixava a linha sem número e sem tarja nunca. */
  /* Desde 26/11/2026 a tarja conta também a venda da próxima saída
     (PRIORIDADE-PROXIMA-SAIDA); a lista continua só com a de hoje. */
  app.get('/api/pendentes',(req,res)=>{ const T=require('./tarja_estoque');
    res.json(T.marcar(db, livre(linhasDeSku(filaDoDia('l'),false)), T.pedidoPrioridade(db))); });
  /* ⚠️ AS CAIXAS DE VARIAS PERSIANAS TEM CARD PROPRIO, E POR UM MOTIVO FISICO.
     A coleta ganhou card proprio porque e um LUGAR diferente (§8-B); esta ganha
     porque e uma EMBALAGEM diferente — saco maior, as pecas juntas com fita, em
     vez do saco preto de uma peca so. E trabalho de outra natureza, com outro
     tempo, e quem monta precisa saber disso ANTES de ir na prateleira.

     Agrupa por VOLUME (uma caixa, um cliente), nunca por SKU: o que a pessoa
     monta e uma caixa para uma pessoa, e agrupar por SKU desmontaria justamente
     a informacao que ela precisa — quais pecas vao juntas. E o contrario da
     lista de baixo, que agrupa por SKU porque ali a pergunta e o que buscar na
     prateleira. Duas perguntas, dois recortes, e nenhum serve para as duas. */
  /* "ISTO VENCE DEPOIS DE HOJE?" — o avesso do `filaDoDia`, e escrito uma vez
     so pelo mesmo motivo que ele: as duas consultas do painel "Pra despachar
     depois" (a lista por SKU e as caixas de varias persianas) fazem a mesma
     pergunta, e regua divergente aqui e volume que aparece numa e some na
     outra.
     ⚠️ O contador `futuros` do `/api/fila/resumo` NAO passa por aqui, e a
     diferenca e real: ele nao exige `codigo IS NOT NULL`, entao conta tambem o
     volume sem SKU lido — que nenhuma das duas listas mostra. Alinhar muda um
     numero em tela e fica para uma tarefa propria. */
  const DEPOIS=alias=>{ const p=alias?alias+'.':'';
    return `${p}estagio='pendente' AND ${p}codigo IS NOT NULL `
         + `AND ${p}despachar_em IS NOT NULL AND ${p}despachar_em>date('now','localtime')`; };
  /* ⚠️ DOIS PAINEIS FAZEM ESTA PERGUNTA, E POR ISSO ELA TEM UM LUGAR SO.
     O card de hoje pergunta "quais caixas de varias persianas vencem hoje?"; o
     painel do "depois" pergunta a mesma coisa sobre as que ainda vao vencer. O
     que muda entre os dois e UMA clausula. Escrita duas vezes, a copia que some
     e sempre a do "depois" — ninguem a olha todo dia, e o defeito dorme ali.
     `SUM(i.qtd)` e nao `COUNT(*)`: uma linha com `qtd:2` e UMA linha e DUAS
     persianas (§5, armadilha #23), e contar linha foi exatamente o que deixou a
     NF 6490 sair com uma de duas. */
  const caixasDeVarias=(filtro)=>{
    const ant=anteriorHoje();
    const vols=db.prepare(`SELECT l.id, l.codigo, l.buyer, l.nf, l.despachar_em, ${HOR('l')} horario_id,
        ${ATRASO('l',ant)} atrasada, ${ORIG('l',ant)} origem,
        CASE WHEN ${COLETA('l')} THEN 'coleta' ELSE 'agencia' END modalidade,
        (SELECT SUM(i.qtd) FROM lote_item i WHERE i.lote_id=l.id) pecas
      FROM lote l
      WHERE ${filtro}
        AND ${VARIAS('l')}
      ORDER BY l.despachar_em IS NULL DESC, l.despachar_em, l.id`).all();
    if(!vols.length) return [];
    /* A peca vem com o que ela E (`pecaTexto`, o mesmo formatador da embalagem e
       da revisao): so o codigo serve a quem decorou o catalogo, e esta tela e
       usada por gente diferente a cada dia. */
    const itens=db.prepare(`SELECT i.codigo, i.qtd,
        s.largura_cm, s.altura_cm, COALESCE(c.nome,s.cor_codigo,s.cor) cor_nome,
        COALESCE(t.nome,s.tecido_codigo) tecido_nome, m.nome modelo_nome,
        COALESCE(m.exige_medida,1) exige_medida, s.estoque
      FROM lote_item i
      LEFT JOIN skus s ON s.codigo=UPPER(i.codigo)
      LEFT JOIN cor c ON c.codigo=s.cor_codigo
      LEFT JOIN tecido t ON t.codigo=s.tecido_codigo
      LEFT JOIN modelo m ON m.id=s.modelo_id
      WHERE i.lote_id=? ORDER BY i.id`);
    return vols.map(v=>Object.assign({},v,{itens:livre(itens.all(v.id))}));
  };
  /* ⚠️ `?quando=depois` EM VEZ DE UMA ROTA NOVA, e nao e economia de linha.
     A pergunta e a mesma ("quais caixas levam mais de uma persiana?"); o que
     muda e a janela. Rota nova pediria mais uma linha no `permDaRota()` (§10) e
     seria mais um lugar para a regra do `SUM(qtd)` ficar para tras. E o
     parametro AUSENTE devolve o de hoje, igual a sempre: tablet com a pagina em
     cache continua chamando sem ele e recebe exatamente o que recebia. */
  app.get('/api/pendentes/varias',(req,res)=>{
    const depois=String((req.query&&req.query.quando)||'').toLowerCase()==='depois';
    const cxs=caixasDeVarias(depois ? DEPOIS('l') : filaDoDia('l'));
    /* As peças da caixa de HOJE levam a mesma conta da fila (tarja_estoque.js);
       o painel do "depois" fica com a regra de antes. */
    /* Desde 26/11/2026 (PRIORIDADE-PROXIMA-SAIDA) a caixa da próxima saída, no
       painel do "depois", ganha a mesma tarja; a de mais adiante fica com a
       regra de antes. */
    { const T=require('./tarja_estoque'), ped=T.pedidoPrioridade(db);
      cxs.forEach(v=>{ if(!depois || (v.despachar_em && v.despachar_em<=ped.ate)) T.marcar(db, v.itens, ped); }); }
    res.json(cxs);
  });
  /* O GROUP BY repete a expressao em vez de usar o apelido `modalidade`: com o
     apelido, o SQLite agrupava pela COLUNA l.modalidade e o NULL (= agencia)
     saia numa linha separada da agencia. Ha caso travando (teste_divergencia). */
  /* OS NUMEROS DA TELA, NUM LUGAR SO.
     A tela mostrava "15 PENDENTES" no topo e "Nada pendente" na lista logo
     abaixo — duas respostas opostas para a mesma pergunta, na mesma tela. Nao
     era divergencia de opiniao: eram tres consultas com reguas diferentes
     (/api/lote contava tudo que ENTROU hoje, a lista filtrava por PRAZO, e o
     relogio de despacho tinha uma terceira). Quando o operador ve dois numeros
     que se contradizem, ele para de confiar em todos.
     Daqui pra frente a tela pergunta uma vez so, e a regua e a do fila_dia. */
  app.get('/api/fila/resumo',(req,res)=>{
    const hoje=db.prepare(`SELECT COUNT(*) c FROM lote WHERE ${FILA_HOJE}`).get().c;
    const atras=db.prepare(`SELECT COUNT(*) c FROM lote WHERE estagio='pendente'
      AND despachar_em IS NOT NULL AND despachar_em<date('now','localtime')`).get().c;
    const fut=db.prepare(`SELECT COUNT(*) c FROM lote WHERE estagio='pendente'
      AND despachar_em IS NOT NULL AND despachar_em>date('now','localtime')`).get().c;
    /* Impressas HOJE conta por embalado_em, nao por `data`: um volume que
       entrou ontem e foi impresso hoje e trabalho de hoje. Pelo criterio antigo
       ele nao aparecia, e o placar do dia saia menor do que o dia rendeu. */
    const imp=db.prepare(`SELECT COUNT(*) c FROM lote
      WHERE embalado_em IS NOT NULL AND date(embalado_em)=date('now','localtime')`).get().c;
    /* Quantas das de hoje o caminhao vem buscar. E parte do `hoje`, nao soma a
       ele: a etiqueta sai igual, so a caixa vai pro canto da coleta. */
    const col=db.prepare(`SELECT COUNT(*) c FROM lote WHERE ${FILA_HOJE} AND ${COLETA()}`).get().c;
    res.json({hoje,atrasados:atras,futuros:fut,impressas_hoje:imp,coleta_hoje:col});
  });
  /* O QUE VEM PELA FRENTE — venda ja faturada com prazo de despacho futuro.
     Fica fora da fila do dia de proposito: cobrar hoje o que so vence em tres
     semanas e o que ensina a equipe a ignorar a fila inteira. Mas nao pode
     sumir, senao ninguem planeja a producao — entao aparece em painel proprio,
     agrupado por data. */
  /* ⚠️ E ELE CONTAVA VOLUME ONDE HA PERSIANA — a armadilha #23 pela quarta
     porta. Uma caixa com 2 persianas de 2 SKUs saia aqui como `BK130130BEGE
     ×1`: o numero mentia e o segundo SKU nao aparecia em lugar nenhum, porque
     ele mora no `lote_item` e esta consulta nunca olhou pra la.
     E isto nao e painel de leitura passiva: o proprio painel convida a
     adiantar ("bipe o SKU e a etiqueta sai"), e o `/api/proximo/:sku` NAO
     filtra por prazo (§8) — entao a pessoa bipava, ia buscar UMA peca na
     prateleira e so na volta a tela ambar dizia que eram duas. E exatamente a
     descoberta-no-bipe que o card de hoje existe para impedir (§5, #23): "ali a
     caixa ja esta montada".
     `qtd` continua sendo CAIXA e `pecas` e PERSIANA — os dois nomes, nunca um
     so, e eles nao se somam (mesma regra do `faltaHoje` x `precisa`, §18). */
  /* A linha da próxima saída ganha a tarja com a conta da prioridade
     (PRIORIDADE-PROXIMA-SAIDA, 26/11/2026); a de mais adiante, a de antes. */
  app.get('/api/pendentes/futuros',(req,res)=>{ const T=require('./tarja_estoque'), ped=T.pedidoPrioridade(db);
    const l=livre(linhasDeSku(DEPOIS('l'),true));
    T.marcar(db, l.filter(x=>x.despachar_em && x.despachar_em<=ped.ate), ped);
    res.json(l); });
  app.get('/api/lote',(req,res)=> res.json(db.prepare("SELECT id,codigo,cor,buyer,city,nf,estagio FROM lote WHERE data=date('now','localtime') ORDER BY id").all()));

  // ── Reimpressao ───────────────────────────────────────────────────────────
  // O PDF de origem some de lotes/ depois de 7 dias (limpeza por cron). Sem essa
  // guarda o reimprimir estoura 500 com "ENOENT" na cara do operador, que nao
  // tem como saber que a saida e subir o PDF de novo.
  const PDF_SUMIU='O PDF de origem nao esta mais no servidor (os arquivos saem depois de 7 dias). Suba de novo o PDF do Mercado Livre que tem esta venda: ela nao entra duplicada, so volta a ter o papel, e ai reimprime.';
  const pecasDaCaixa=require('./pecas_caixa')(db);
  const temPdf=o=>{ try{ return !!o.srcfile && fs.existsSync(o.srcfile); }catch(e){ return false; } };

  // Notas e clientes ja impressos. Serve a UMA pergunta: "a impressora enroscou,
  // qual era mesmo aquela venda?" — por isso vem do mais recente pro mais
  // antigo, que e a ordem em que o operador procura.
  /* ⚠️ COM BUSCA, O HISTORICO INTEIRO (27/10/2026). Sem busca a lista e a do
     periodo, com teto de 400 — e saindo ~57 caixas por dia, as 400 eram uns 7
     dias. A busca era feita no NAVEGADOR, so dentro delas: "30 dias" nao
     trazia 30 dias, e a NF de uma semana e meia atras dava "Nada com esse
     termo", calado. Hoje a busca e no banco, sem periodo; e quando qualquer
     das duas bate no teto, o cabecalho `X-Cortado` diz, e a tela avisa. */
  const TETO_LISTA=400, TETO_BUSCA=60;
  const sem=s=>"REPLACE(REPLACE(REPLACE(REPLACE(REPLACE("+s+",' ',''),'-',''),'.',''),'/',''),'_','')";
  const alvoBusca="(COALESCE(buyer,'')||' '||COALESCE(nf,'')||' '||COALESCE(codigo,'')||' '||COALESCE(city,'')||' '||COALESCE(packId,'')||' '||COALESCE(venda,'')||' '||COALESCE(envio,''))";
  /* O ENVIO entra na busca (16/11/2026): a etiqueta so com "Envio:" nao tem
     pack nem venda, e o numero do envio e o que se acha no Mercado Livre. O
     "tira o que nao e letra nem numero" ja faz "484623 56937" achar o gravado. */
  const comoLike=s=>'%'+s.replace(/[\\%_]/g,c=>'\\'+c)+'%';
  app.get('/api/impressos',(req,res)=>{
    let dias=parseInt(req.query.dias,10); if(!(dias>=1)) dias=1; if(dias>30) dias=30;
    const q=String(req.query.q||'').trim().slice(0,60);
    /* O mesmo "tira o que nao e letra nem numero" da tela, pra "BK 160" achar
       "BK160" e a NF com ponto achar a sem. */
    const qs=q.toLowerCase().replace(/[^a-z0-9]/g,'');
    const hoje=db.prepare("SELECT date('now','localtime') d").get().d;
    /* `adiantada` = a etiqueta saiu antes do prazo de despacho dela. Vem
       marcada daqui, pela MESMA funcao que a tela de carregamento usa
       (carga.js): a lista de reimpressao e uma terceira tela perguntando "esta
       venda e de hoje?", e a terceira regua seria a que discorda das outras
       duas. */
    /* ⚠️ `pecas` AQUI É O ÚLTIMO LUGAR EM QUE A CAIXA DE VÁRIAS APARECE, e até
       23/09/2026 ele não existia. Depois de impressa, a caixa sai do card e da
       lista por SKU (as duas listam o que FALTA), e o banner "FECHE A CAIXA COM
       N PERSIANAS" some no bipe seguinte. Daí em diante o volume ficava
       indistinguível de qualquer venda — e esta lista existe justamente para
       alguém voltar e conferir, e para REIMPRIMIR: tirar de novo a etiqueta de
       uma caixa de duas sem saber que são duas é a descoberta tardia um passo
       adiante. Soma das `qtd`, nunca `COUNT(*)` (§5, #23). */
    const cols=`SELECT id,codigo,cor,buyer,city,nf,packId,venda,envio,estagio,data,despachar_em,
        embalado_em,carregado_em,COALESCE(reimpressoes,0) reimpressoes,reimpresso_em,srcfile,
        COALESCE((SELECT SUM(i.qtd) FROM lote_item i WHERE i.lote_id=lote.id),1) pecas,
        CASE WHEN ${COLETA()} THEN 1 ELSE 0 END coleta
      FROM lote
      WHERE estagio IN ('embalado','carregado')`;
    const ordem=` ORDER BY COALESCE(embalado_em,criado_em) DESC, id DESC LIMIT ?`;
    let linhas, teto;
    if(q){
      teto=TETO_BUSCA;
      linhas=db.prepare(cols+`
        AND ( ${alvoBusca} LIKE ? ESCAPE '\\'
           OR (? <> '' AND ${sem('LOWER('+alvoBusca+')')} LIKE ? ESCAPE '\\')
           OR EXISTS (SELECT 1 FROM lote_item i WHERE i.lote_id=lote.id
                AND (i.codigo LIKE ? ESCAPE '\\' OR (? <> '' AND ${sem('LOWER(i.codigo)')} LIKE ? ESCAPE '\\'))) )`+ordem)
        .all(comoLike(q), qs, comoLike(qs), comoLike(q), qs, comoLike(qs), teto);
    } else {
      teto=TETO_LISTA;
      linhas=db.prepare(cols+` AND data >= date('now','localtime','-'||?||' day')`+ordem).all(dias-1, teto);
    }
    if(linhas.length>=teto) res.set('X-Cortado', String(teto));
    res.json(linhas
      /* E AS PECAS, NAO SO A CONTA (05/10/2026, NF 7449). A tarja dizia "2
         persianas" ao lado de UM codigo — o `lote.codigo`, que e o primeiro
         item —, e numa caixa de dois SKUs diferentes quem voltou pra conferir
         leu uma persiana repetida. So a caixa de varias leva a lista.
         `tem_pdf`: a tela diz ANTES do clique que o PDF saiu do servidor. O
         caminho do arquivo fica aqui — e do disco do servidor, nao da tela. */
      .map(({srcfile,...v})=>Object.assign(v,{adiantada: futuro(v,hoje)?1:0,
        tem_pdf: temPdf({srcfile})?1:0,
        itens: v.pecas>1 ? pecasDaCaixa(v.id) : []})));
  });

  // Reimprimir NAO mexe no estoque. A baixa (-1) acontece uma unica vez, no
  // POST /api/embalar; a etiqueta saindo pela segunda vez e o MESMO volume indo
  // pro MESMO cliente. Somar de novo aqui furaria o estoque a cada papel preso.
  app.post('/api/reimprimir',(req,res)=>{
    /* QUEM REIMPRIMIU (QUEM-FEZ-E-REVISAO fase 3): pelo `quem.js`, e sem login
       nada grava — nem o papel, nem o contador. */
    const q=require('./quem').exigir(req,res); if(!q) return;
    const id=(req.body&&req.body.id);
    if(!id) return res.status(400).json({erro:'sem id'});
    const o=db.prepare('SELECT id,codigo,buyer,nf,estagio,srcfile FROM lote WHERE id=?').get(id);
    if(!o) return res.status(404).json({erro:'venda nao encontrada'});
    if(o.estagio==='bloqueado') return res.json({erro:'Volume bloqueado: SKU fora do cadastro.'});
    // VENDAS-E-MEDIA fase 2: papel de venda cancelada no ML e caixa indo pro cliente errado.
    if(o.estagio==='cancelado') return res.json({erro:'Venda cancelada no Mercado Livre — não imprimir. Separe a caixa e avise o admin.'});
    if(o.estagio==='pendente') return res.json({erro:'Essa venda ainda nao foi impressa. Bipe o SKU pra imprimir a primeira vez.'});
    if(!temPdf(o)) return res.json({erro:PDF_SUMIU});
    let reimpressa=null;
    db.transaction(()=>{
      /* A REIMPRESSAO NUNCA TRAVA (R-TRV-02), mas a da caixa que ESTA travando a
         201 abre a pendencia da caixa reimpressa no dia seguinte (§7, D6): pode
         haver uma persiana perdida. O trava_dominio decide e grava. */
      reimpressa=require('./trava_dominio').registrarReimpressa(db,{lote_id:o.id, quem:q});
      db.prepare("UPDATE lote SET reimpressoes=COALESCE(reimpressoes,0)+1, reimpresso_em=datetime('now','localtime') WHERE id=?").run(o.id);
      db.prepare('INSERT INTO lote_reimpressao (lote_id,usuario_id,usuario_nome) VALUES (?,?,?)').run(o.id,q.usuario_id,q.usuario_nome);
    })();
    const n=db.prepare('SELECT COALESCE(reimpressoes,0) v FROM lote WHERE id=?').get(o.id);
    // As pecas da caixa de varias vao junto: o papel repetido e da caixa INTEIRA.
    res.json({ok:true,id:o.id,codigo:o.codigo,buyer:o.buyer,nf:o.nf,vezes:n?n.v:1,reimpressa_dia_seguinte:!!reimpressa,
      itens:pecasDaCaixa(o.id)});
  });

  app.get('/api/print/:id', async (req,res)=>{
    try{
      const o=db.prepare('SELECT * FROM lote WHERE id=?').get(req.params.id);
      if(!o) return res.status(404).send('nao encontrado');
      if(o.estagio==='bloqueado') return res.status(409).send('BLOQUEADO: o SKU "'+(o.codigo||'(vazio)')+'" nao esta no cadastro. Cadastre no Admin antes de imprimir.');
      if(o.estagio==='cancelado') return res.status(409).send('CANCELADA: esta venda foi cancelada no Mercado Livre. Nao imprimir — separe a caixa e avise o admin.');
      /* ⚠️ ETIQUETA DE VENDA SO DEPOIS DA BAIXA (divida 13, 17/09/2026).
         Esta rota imprimia a etiqueta de QUALQUER volume, inclusive o
         'pendente' — e era ela que punha etiqueta na mao do operador sem que o
         estoque tivesse baixado. Dali a caixa ia pro carro, o bipe do
         carregamento aceitava (ele so recusava 'bloqueado' e 'carregado') e o
         saldo ficava alto pra sempre, sem sinal em lugar nenhum.
         Quem baixa a peca e o POST /api/embalar, na bancada da Etiqueta de
         Venda — e a tela chama esta rota logo DEPOIS dele, entao o fluxo
         normal nao muda. O que sai e o segundo caminho: o botao "imprimir" da
         lista de lote, que pulava a bancada. E a licao do upload da etiqueta
         do kit (§4): dois caminhos para o mesmo papel e o que faz um deles
         sair errado sem ninguem saber que ele existia. */
      if(o.estagio==='pendente') return res.status(409).send(
        'AINDA NAO EMBALADO: imprima esta etiqueta pela tela ETIQUETA DE VENDA, bipando o SKU. '+
        'E la que a peca fica reservada para esta venda — imprimindo por aqui a caixa sairia sem reserva e sem a conferencia.');
      if(!temPdf(o)) return res.status(410).send(PDF_SUMIU);
      const src=await PDFDocument.load(fs.readFileSync(o.srcfile));
      const out=await PDFDocument.create();
      const idx=[o.labelPage]; if(o.danfePage!=null) idx.push(o.danfePage);
      const pgs=await out.copyPages(src,idx); pgs.forEach(p=>out.addPage(p));
      res.setHeader('Content-Type','application/pdf'); res.send(Buffer.from(await out.save()));
    }catch(e){ console.error(e); res.status(500).send(String(e.message||e)); }
  });
};
module.exports.bloqueados = bloqueadosPendentes;
