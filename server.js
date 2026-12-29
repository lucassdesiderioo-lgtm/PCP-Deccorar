const express = require('express');
const path = require('path');
const db = require('./db');
const ESTOQUE = require('./estoque_dominio');
const QUEM = require('./quem');
const app = express();
/* A PORTA E 3010, E CONTINUA SENDO. `PCP_PORTA` existe para o teste que sobe o
   servidor de verdade (teste_regras_estoque.js) numa porta livre: rodado no
   servidor, um teste na 3010 falharia ao abrir a porta e conversaria com a
   PRODUCAO. Ninguem configura isto no servidor (§13). */
const PORT = +process.env.PCP_PORTA || 3010;
app.use(express.json({limit:'25mb'}));
require('./auth')(app, db);
/* O Admin virou telas (spec ACESSO-POR-TELA-E-NIVEL, fase 5): a porta `/` e
   as telas `/admin/...` ficam ENTRE o auth e o static (armadilha #3), e o
   static nao entrega mais o index.html no `/` (`index:false`). */
require('./admin_telas')(app, db);
/* A caixinha "Abrir em Pendências" (spec PENDENCIAS-NO-MENU, fase 1): conta as
   linhas da central antes e depois das ações que criam pendência. Tem que vir
   ANTES de qualquer rota — middleware registrado depois não roda para ela. */
require('./pendencias_vigia')(app, db);
/* O tradutor da etiqueta de SKU em serie (PRODUCAO-MAPA-E-MOTOR v7, §14.2):
   ANTES das rotas que bipam SKU, senao nao roda para elas. */
require('./codigo_serie')(app, db);
app.use(express.static(path.join(__dirname, 'public'), { index:false }));

/* O cadastro de SKU (GET, POST e DELETE /api/skus) mora no
   sku_cad_route.js desde 17/09/2026, e o require fica EXATAMENTE onde as
   rotas estavam: mudar o lugar mudaria a ordem de registro no Express.
   Saiu daqui porque este arquivo abre porta e banco real e nenhum teste
   consegue carrega-lo — e aquela e a rota que apagava saldo em silencio
   (divida 15 do §14). Agora ela tem o teste_skus.js atras. */
require('./sku_cad_route')(app, db);

/* ── AJUSTE MANUAL DE ESTOQUE ────────────────────────────────────────────────
 * Era o unico movimento de estoque do sistema SEM registro: um UPDATE direto,
 * sem quem, sem por que, sem o valor anterior. Todos os outros deixam rastro —
 * a embalagem grava em `montagem`, a etiqueta grava `lote.embalado_em`, a
 * contagem grava `contagem_pendente` com contado/sistema_era/contado_por, e o
 * material passa pelo componente_dominio e deixa linha em movimento_componente.
 * Numero que qualquer um muda e ninguem sabe quem mudou e numero em que a
 * equipe para de confiar — e quando param de confiar, voltam pro caderno.
 *
 * O NOME E `ajuste_estoque`, NAO `movimento_estoque`, DE PROPOSITO. Ele guarda
 * so o ajuste feito na mao por esta rota; a embalagem, a etiqueta e a contagem
 * continuam mexendo em skus.estoque por fora (a divida dos nove donos, §14).
 * Uma tabela chamada "movimento" prometeria a historia inteira da coluna e
 * seria lida como tal — e ai o saldo nao fecharia com ela, em silencio. */
db.exec(`CREATE TABLE IF NOT EXISTS ajuste_estoque (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo       TEXT,
  antes        INTEGER,
  depois       INTEGER,
  delta        INTEGER,
  motivo       TEXT,
  obs          TEXT,
  usuario_id   INTEGER,
  usuario_nome TEXT,
  criado_em    TEXT DEFAULT (datetime('now','localtime')),
  data         TEXT DEFAULT (date('now','localtime')),
  teste        INTEGER DEFAULT 0
);`);

/* O AJUSTE MANUAL virou pedido + aprovacao em duas pessoas (fase 3 da
   ESTOQUE-LIVRO-E-CONFERENCIA, 28/09/2026). O `POST /api/estoque` antigo mora
   no ajuste_route.js e so recusa, dizendo o caminho. */
require('./ajuste_route')(app, db);

/* O historico de um SKU — e o que transforma o ajuste em algo conferivel. */
app.get('/api/estoque/ajustes',(req,res)=>{
  const cod=(req.query.codigo||'').trim();
  const q=`SELECT id,codigo,antes,depois,delta,motivo,obs,usuario_nome,criado_em
    FROM ajuste_estoque `+(cod?'WHERE UPPER(codigo)=UPPER(?) ':'')+
    'ORDER BY id DESC LIMIT 100';
  res.json(cod ? db.prepare(q).all(cod) : db.prepare(q).all());
});

/* O LANÇAMENTO À MÃO SAIU (spec PRODUCAO-SO-DO-PDF, 05/11/2026, decisão do
   dono — "não usamos mais"): a ordem do dia nasce da urgência do PDF, aplicada
   no upload, e a reposição é a tela azul (planilha). O POST /api/producao não
   existe mais (nasce negado, #29); as ordens manuais antigas ficam no banco. */
app.get('/api/producao',(req,res)=> res.json(db.prepare(`SELECT p.*, s.estoque, s.alvo, s.cor FROM producao p
  LEFT JOIN skus s ON s.codigo=p.codigo WHERE p.data=date('now','localtime') ORDER BY p.id DESC`).all()));

/* A revisao (POST /api/revisao) mora no revisao_route.js desde 20/10/2026, e
   o require fica EXATAMENTE onde a rota estava, pela mesma razao do
   sku_cad_route: a ordem de registro no Express nao muda. Saiu daqui so para
   ter teste atras (teste_revisao.js) — e a rota da armadilha #1 do CLAUDE.md:
   revisar NAO mexe no estoque. */
require('./revisao_route')(app, db);   // e o GET /api/revisao/hoje, que saiu daqui em 04/11/2026 (QUEM-FEZ-E-REVISAO)

app.get('/operador',(req,res)=> res.sendFile(path.join(__dirname,'public','operador.html')));
require('./painel_route')(app, db);
require('./exp_route')(app, db);
/* A 203 Subir PDF SAIU (05/11/2026, D2): o upload é só na 103. O endereço antigo
   (favorito, ícone de tablet) leva à 103, que o portão julga. */
/* uma linha por caminho: registrado como lista, o caminho aparece para a
   varredura do boot como "/expedicao,/expedicao.html" e vira um aviso falso de
   rota sem permissão (AJUSTE de 05/11/2026) */
app.get('/expedicao',(req,res)=>res.redirect('/admin/producao'));
app.get('/expedicao.html',(req,res)=>res.redirect('/admin/producao'));
require('./mont_route')(app, db);
app.get('/montagem',(req,res)=>res.sendFile(require('path').join(__dirname,'public','montagem.html')));
app.get('/painel',(req,res)=>res.sendFile(path.join(__dirname,'public','painel.html')));
app.get('/embalagem',(req,res)=>res.sendFile(path.join(__dirname,'public','embalagem.html')));
require('./carreg_route')(app, db);
require('./saida_route')(app, db);   // a saida do caminhao da coleta (fase 3 da SAIDA-E-DUPLA-CONFERENCIA)
require('./carrinho_route')(app, db);   // o carrinho e a entrega da 202 (spec CONFERENCIA-CARRINHOS)
require('./trava_route')(app, db);
app.get('/carregamento',(req,res)=>res.sendFile(path.join(__dirname,'public','carregamento.html')));
require('./backup_route')(app, db);
require('./rel_route')(app, db);
app.get('/relatorios',(req,res)=>res.sendFile(path.join(__dirname,'public','relatorios.html')));
app.get('/minha-producao',(req,res)=>res.sendFile(path.join(__dirname,'public','minha-producao.html')));   // 905 (RELATORIOS-UNIFICADOS)
require('./alvo_route')(app, db);
/* A aba Estoque do admin. Depois do CREATE de `ajuste_estoque` la em cima —
   a rota le a tabela, e num banco novo ela precisa existir antes. */
require('./est_route')(app, db);
/* A tela /necessidade (curva ABC) saiu em 01/09/2026. Ela lia a tabela `demanda`,
   que era semeada UMA VEZ no codigo do nec_route e nunca mais atualizada — entao
   mostrava a demanda de um mes ja passado com cara de numero atual. Pior: o
   botao dela sobrescrevia `skus.alvo` com esse numero congelado, brigando com o
   Planejamento pela MESMA coluna, e criava SKU deduzindo a cor do texto do
   codigo (o que o §7 aposentou quando medida e cor viraram coluna).
   O Planejamento a absorveu: mesmo calculo, alimentado pela planilha do ML.
   A tabela `demanda` fica no banco como historia; o demanda_dominio le dela
   dentro de try/catch, entao instalacao limpa nao quebra sem ela. */
require('./plan_route')(app, db);
app.get('/planejamento',(req,res)=>res.sendFile(path.join(__dirname,'public','planejamento.html')));
app.get('/setor',(req,res)=> res.sendFile(path.join(__dirname,'public','setor.html')));
app.get('/status',(req,res)=> res.json({ok:true,hora:new Date().toISOString()}));
// '/admin' e a porta do Admin desde a fase 5 da ACESSO-POR-TELA-E-NIVEL (admin_telas.js).
require('./modo_route')(app, db);
require('./cruz_route')(app, db);
require('./cont_route')(app, db);
/* A conferencia de estoque em tres papeis (fase 2 da ESTOQUE-LIVRO-E-CONFERENCIA,
   26/09/2026): contar cego, recontar por outra pessoa, aprovar por quem nao
   contou. A tela e de tablet, em /inventario. */
require('./inventario_route')(app, db);
app.get('/inventario',(req,res)=> res.sendFile(path.join(__dirname,'public','inventario.html')));
require('./etq_route')(app, db);
/* A MESA DE CORRECOES (fase 1, 02/10/2026). Depois do `exp_route`, que e o dono
   da tabela `lote` e cria as colunas da decisao da cancelada — carregada antes,
   a Mesa leria uma coluna que ainda nao existe (§17, a licao do ALTER de
   `contagem_pendente` guardado no modulo errado). */
require('./correcao_route')(app, db);
require('./dev_route')(app, db);
app.get('/devolucao',(req,res)=> res.sendFile(path.join(__dirname,'public','devolucao.html')));
/* As devolucoes EM ANDAMENTO (spec DEVOLUCOES-ACOMPANHAMENTO): o caso nasce
   antes de a peca chegar. Depois do dev_route, que e o dono da `devolucao`, e
   antes do teste_route, que poe o trigger em cima das tabelas novas. */
require('./devcaso_route')(app, db);
app.get('/devolucao-casos',(req,res)=> res.sendFile(path.join(__dirname,'public','devolucao-casos.html')));
require('./cad_route')(app, db);
// Antes do acesso.js: as rotas de cor/modelo/pendencias precisam existir quando
// a cobertura de permissoes for montada.
require('./sku_route')(app, db);
require('./compras_route')(app, db);
require('./ficha_route')(app, db);
require('./pedido_route')(app, db);
require('./receb_route')(app, db);
/* COMPRAS-E-RECEBIMENTO (07/11/2026): o almoxarifado e as opcoes do cadastro
   de material (fase 1). Depois do compras_route, dono do `componente`. */
require('./material_route')(app, db);
require('./compra_route')(app, db);   // comprar, alcada, parcelas, anexos, compra rapida (fase 2)
require('./recebimento_route')(app, db);   // retidos, decidir, ciencia, prazo medido (fase 3)
require('./nota_route')(app, db);   // a nota fiscal de compra, o regime e a tabela de credito (fase 4)
require('./almox_route')(app, db);   // enderecos, volumes e a 503 Almoxarifado (fase 5)
require('./contagem_material_route')(app, db);   // a 504 Contagem de material e o consumo (fase 6)
require('./programada_route')(app, db);   // a compra programada (fase 7)
require('./dfe_route')(app, db);   // o certificado e as notas baixadas da Receita (fase 11)
app.get('/recebimento',(req,res)=>res.sendFile(path.join(__dirname,'public','recebimento.html')));
require('./ger_route')(app, db);
require('./st_route')(app, db);
/* Os horarios de saida do dia e a tela 206 (spec HORARIOS-DE-COLETA, 05/11/2026). */
require('./coleta_horario_route')(app, db);
app.get('/coleta-horarios',(req,res)=> res.sendFile(path.join(__dirname,'public','coleta-horarios.html')));
/* A 106 Material extra (FICHAS-NO-CADASTRO-UNICO §3-G, 11/11/2026). */
require('./material_extra_route')(app, db);
/* A producao da medida padrao (PRODUCAO-MAPA-E-MOTOR v7, §14): a 107
   Montagem, a 108 Corte de tecido, a 110 Serralheria e a aba de etiquetas da
   401. As rotas /montagem e /api/montagem sao da EMBALAGEM (102) e nao mudam. */
require('./producao_route')(app, db);
require('./bancada_conferencia_route')(app, db);   // conferir a bancada (PRODUCAO-MAPA-E-MOTOR §15)
app.get('/montagem-persiana',(req,res)=> res.sendFile(path.join(__dirname,'public','montagem-persiana.html')));
app.get('/corte-tecido',(req,res)=> res.sendFile(path.join(__dirname,'public','corte-tecido.html')));
app.get('/serralheria',(req,res)=> res.sendFile(path.join(__dirname,'public','serralheria.html')));
app.get('/material-extra',(req,res)=> res.sendFile(path.join(__dirname,'public','material-extra.html')));
app.get('/parametros',(req,res)=> res.sendFile(path.join(__dirname,'public','parametros.html')));   // 906 Parâmetros (ARRUMAR-O-LUGAR fase 3)
/* A 907 Manual (spec MANUAL-DO-SISTEMA, fase 1, 21/11/2026): a ficha de cada
   tela, lida pelo "?" e pela tela. Só leitura; as fichas são lidas no boot. */
require('./manual_route')(app, db);
app.get('/manual',(req,res)=> res.sendFile(path.join(__dirname,'public','manual.html')));
// A central de pendencias (fase 1): so le, e pergunta a funcao de cada tela
// dona — por isso depois de todas elas.
require('./pendencias_route')(app, db);
// Controle de Acesso — Fase 1 (roda em paralelo; NAO decide acesso ainda).
// Depois do auth (precisa da tabela usuarios) e antes do teste_route.
require('./acesso')(app, db);
// teste_route por ULTIMO: ele cria os triggers de modo teste em cima das
// tabelas dos outros modulos (fila, devolucao, rejeicao, contagem,
// foto_estoque). Se subir antes, as tabelas ainda nao existem e os triggers
// sao pulados em silencio — o teste passaria a sujar dados reais.
require('./teste_route')(app, db);

/* ── SOB MEDIDA ────────────────────────────────────────────────────────────
 * A segunda operacao da fabrica (corte de tecido contra o pedido do cliente)
 * mora em tecido/, com banco e dominio proprios, e se monta aqui em
 * /sobmedida. Ate 02/09/2026 era um servidor separado na porta 3020 — o que
 * significava dois PINs, dois cadastros de pessoas e dois lugares para
 * lembrar de bloquear alguem.
 *
 * Depois do teste_route de proposito: aquele require tem que ser o ultimo a
 * tocar o banco do PCP, e este nao toca nele — usa o tecido.db.
 *
 * O TRY/CATCH NAO E PREGUICA. Este modulo tem migracoes que rodam no boot; um
 * banco de tecido corrompido ou um disco cheio derrubaria, sem ele, a
 * expedicao inteira junto — e a expedicao e quem despacha o dia. O sob medida
 * ficar fora do ar para tres pessoas e um problema; a expedicao ficar fora do
 * ar para a fabrica toda e outro. O erro grita no log e /sobmedida responde
 * 503 dizendo o que houve, em vez de 404 fingindo que a tela nao existe. */
try{
  /* A PORTA DE PESSOAS (fase 2 da SOBMEDIDA-PEDIDO-REVENDA). O sob medida
     precisa saber quem sao as pessoas do PCP para a revenda apontar o
     vendedor da carteira — e nao guarda cadastro de gente proprio, que seria
     um segundo lugar para lembrar de desligar alguem (CLAUDE.md §19).

     Sai daqui, e nao de uma consulta la dentro, porque o banco e outro: o
     modulo abre o tecido.db e nunca o dados.db. Uma porta so, com id e nome
     — o `nucleo/pessoas.js` remapeia o que recebe, entao PIN, salt e areas
     nao atravessam nem por engano. */
  /* A PORTA DE MATERIAL (fase 4-C da mesma spec) vai nos DOIS sentidos, e as
     duas metades se ligam aqui, numa chamada so.

     IDA: a lista de material de compra do PCP entra no sob medida, para o
     cadastro apontar qual tubo cada degrau da escada usa. So id, nome e
     unidade atravessam — preco, estoque e fornecedor sao assunto daqui.

     VOLTA: o `consumoDeMaterial` diz quanto de cada material ja esta vendido
     la e ainda nao foi produzido, e entra na lista de compras pelo mesmo
     gatilho 2 da medida padrao. O tubo e o MESMO material dos dois lados, e
     Compras e um so — decisao do dono, 24/09/2026. */
  /* A PORTA DO ACESSO (fase 2 da ACESSOS-UNIFICADOS, 26/10/2026): o portao do
     modulo pergunta aqui quais chaves a pessoa tem — o MESMO resolvedor que
     decide as telas do PCP. Antes ele lia a sombra `usuarios.areas` e
     traduzia em papel, e foi assim que o acesso sumiu em silencio (#13, #28,
     #34). */
  const sm = require('./tecido/montar').montar(app, null, {
    permissoes: uid => [...app.locals.acesso.permissoesDe(uid)],
    pessoas: () => db.prepare('SELECT id,nome FROM usuarios WHERE ativo=1 ORDER BY nome').all(),
    /* SOBMEDIDA-VENDA-ML (12/12/2026): o pedido do canal ML pergunta pela venda */
    vendasMl: n => require('./sobmedida_venda').consultar(db, n),
    materiais: () => db.prepare('SELECT id,nome,unidade,marca,modelo,vai_ficha FROM componente WHERE ativo=1 ORDER BY nome').all()
      .map(m => Object.assign(m, { codigo_cadastro:require('./material_dominio').codigoCadastro(m.id) })),
    /* FICHAS-NO-CADASTRO-UNICO (11/11/2026): o custo, a baixa pela ficha e o
       material extra do sob medida — as tres portas moram no porta_material_sm.js
       (com o modo teste do PCP, a baixa da peca de verdade de la e adiada). */
    ...require('./porta_material_sm')(db),
    /* COMPRAS-E-RECEBIMENTO fase 10 (R-CMP-50): o PCP e dono do ENDERECO; o sob
       medida le a arvore, cria o buraco novo da bancada e pergunta se um volume
       do PCP ocupa o nivel — tudo por aqui. */
    enderecos: { niveis: id => require('./almox_dominio').paraSobMedida(db, id),
                 criar: b => require('./almox_dominio').criarParcial(db, b),
                 ocupado: id => require('./almox_dominio').ocupadoPorVolume(db, id) }
  });
  require('./sobmedida_material').ligar(sm && sm.consumoDeMaterial);
  require('./sobmedida_material').ligarFicha(sm && { linhas:sm.fichaMaterial, embalado:sm.materialEmbalado, produtos:sm.produtosParaPcp, naMedida:sm.materialNaMedida });
  /* A PORTA DO ROLO (COMPRAS-E-RECEBIMENTO fase 9): o recebimento do tecido do
     sob medida cria o rolo la, e o cadastro de material do PCP aponta o tecido. */
  require('./sobmedida_rolo').ligar(sm && { criarRolos:sm.criarRolosDoRecebimento, tecidos:sm.tecidosParaCompras });
  require('./sobmedida_almox').ligar(sm && { estoque:sm.estoqueParaPcp });   // o saldo numa lista so (fase 10)
  require('./sobmedida_pendencias').ligar(sm && sm.pendenciasParaPcp);   // as filas do sob medida na central (PENDENCIAS-NO-MENU fase 3)
  require('./sobmedida_venda').ligar(sm && sm.pedidoDaVendaMl);         // a 201 pergunta o pedido ligado (SOBMEDIDA-VENDA-ML)
}catch(e){
  console.error('[sobmedida] NAO SUBIU:',e);
  app.use('/sobmedida',(req,res)=>res.status(503).send(
    '<body style="font-family:system-ui;background:#0e1217;color:#eef1f6;padding:40px">'+
    '<h2>Sob medida fora do ar</h2><p>O modulo nao subiu neste boot. '+
    'O resto do PCP esta funcionando normalmente.</p>'+
    '<p>Chame o suporte e diga: falha no boot do sob medida.</p></body>'));
}

app.listen(PORT,()=> console.log('Servidor na porta '+PORT));
