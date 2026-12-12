// O MODULO SOB MEDIDA DENTRO DO PCP.
//
// Ate 02/09/2026 este modulo era um segundo servidor: outra porta, outro PIN,
// outro cadastro de pessoas. Custou tres defeitos em producao no primeiro dia
// (o iframe do admin, a porta fechada no firewall e — o pior — um beco sem
// saida: liberar alguem exigia uma sessao que so existia depois de liberado).
//
// Agora ele MONTA dentro do PCP, sob '/sobmedida'. O que muda de verdade:
//
//   entrada     um PIN so, na tela que a equipe ja conhece
//   liberacao   uma area em Admin -> Acessos, junto de todas as outras
//   bloqueio    desligar a pessoa no PCP tira os dois lados de uma vez
//   deploy      um processo, um pm2, uma porta
//
// O que NAO muda, de proposito: banco proprio (tecido.db), dominio proprio,
// migracoes numeradas, testes proprios. A juncao e de PORTA, nao de miolo —
// misturar os dois esquemas seria trocar um problema de acesso por um de
// dados, e o schema deste modulo e o unico do projeto que se reconstroi
// sozinho num banco novo.
const path=require('path');
const express=require('express');

const db=require('./nucleo/db');
const schema=require('./nucleo/schema');
const registro=require('./nucleo/registro');
const acesso=require('./nucleo/acesso');
const {TELAS}=require('./nucleo/telas');
const {pode}=require('./nucleo/permissoes');
const pessoas=require('./nucleo/pessoas');
const materiais=require('./nucleo/materiais');

/* A LISTA DE MODULOS DE ROTA, e ela e EXPORTADA de proposito.
   O `teste/acesso_operador.js` conferia "toda rota declara permissao" por uma
   copia escrita a mao desta lista — e a copia ja tinha envelhecido: './rotas/
   planos' nao estava nela, entao as rotas do plano de corte nao eram
   conferidas por ninguem. E a mesma doenca da poda por lista literal e da
   TODAS_ROTAS do PCP (CLAUDE.md secao 10, armadilha #29): lista mantida a mao
   nao acompanha o codigo, e o furo e silencioso dos dois lados.
   Agora ha uma lista so, e ela e esta. */
const MODULOS=[
  './rotas/eu','./rotas/cadastros','./rotas/parametros','./rotas/sobras',
  './rotas/rolos','./rotas/planos','./rotas/painel','./rotas/catalogo_sm',
  './rotas/revenda','./rotas/pedido','./rotas/etiqueta_producao',
  './rotas/producao','./rotas/kanban','./rotas/indicadores',
  './rotas/boleto'
];

// A pessoa esta logada no PCP mas ninguem marcou a area dela. A mensagem diz
// ONDE se resolve: sem isso ela abriria chamado, ou pior, tentaria um segundo
// PIN que nao existe mais.
const semAcesso=(res,nome)=>res.status(403).send(
  '<body style="font-family:system-ui;background:#0e1217;color:#eef1f6;padding:40px;max-width:34em">'+
  '<h2 style="color:#ffb800">Sob medida — acesso nao liberado</h2>'+
  '<p><b>'+String(nome||'').replace(/[<>&]/g,'')+'</b> esta logado, mas nao tem acesso ao sob medida.</p>'+
  '<p>Quem libera e quem tem permissao para gerenciar pessoas, em <b>Admin &rarr; Acessos</b>, pondo a pessoa num<br>'+
  'setor <b>Sob medida /</b> (Bancada, Cadastros, Venda ou uma bancada da producao)<br>'+
  'ou marcando as permissoes do grupo <b>Sob medida</b>.</p>'+
  '<p><a href="/" style="color:#ffb800">Voltar</a></p></body>');

const negaTela=res=>res.status(403).send(
  '<body style="font-family:system-ui;background:#0e1217;color:#eef1f6;padding:40px">'+
  '<h2>Sem permissao</h2><p>Seu acesso ao sob medida nao alcanca esta tela.</p>'+
  '<p><a href="/sobmedida" style="color:#ffb800">Voltar ao sob medida</a></p></body>');

// O TEMA VEM DO SERVIDOR, nao do arquivo.
//
// `telas.js` diz se a tela e de bancada (clara) ou de escritorio (escura), e
// aqui esse dado e carimbado no <html> antes de a pagina sair. Deixar cada
// arquivo declarar o proprio tema garantiria que, mais cedo ou mais tarde,
// uma tela nova nascesse no tema errado — e tela escura na bancada, sob a
// lampada de inspecao, vira espelho (docs/DESIGN.md secao 1).
const fs=require('fs');
const cache=new Map();
function servir(tela){
  const arq=path.join(__dirname,'public',tela.arquivo);
  const chave=arq+'|'+tela.contexto;
  let html=cache.get(chave);
  if(html===undefined){
    html=fs.readFileSync(arq,'utf8')
      .replace('<html lang="pt-BR">','<html lang="pt-BR" data-contexto="'+tela.contexto+'">');
    if(process.env.NODE_ENV!=='dev') cache.set(chave,html);
  }
  return html;
}

// `prefixo` e parametro e nao constante porque os testes montam o modulo num
// app de mentira para provar a traducao de area sem subir o PCP inteiro.
/* `opcoes.pessoas` e A PORTA por onde a lista de gente do PCP entra neste
   modulo — ela alimenta a escolha do vendedor da carteira (fase 2). Quem a
   liga e o server.js, e o modulo nao guarda cadastro de pessoas proprio: dois
   cadastros de gente sao dois lugares para lembrar de desligar alguem, e foi
   por isso que este modulo deixou de ter o dele em 02/09/2026.

   Sem a porta o modulo sobe igual — so a escolha do vendedor e que RECUSA,
   dizendo onde se liga. Lista vazia em silencio faria a tela afirmar que a
   fabrica nao tem ninguem. */
function montar(app, prefixo, opcoes){
  const pre=prefixo||'/sobmedida';
  pessoas.ligar(opcoes&&opcoes.pessoas);
  /* `opcoes.materiais` e a porta do material de compra do PCP (fase 4-C): o
     tubo da persiana sob medida e o MESMO da medida padrao, e Compras e um
     so. Ela entra para o cadastro poder apontar; o caminho de VOLTA e o
     `consumoDeMaterial` devolvido la embaixo. */
  materiais.ligar(opcoes&&opcoes.materiais);
  /* COMPRAS-E-RECEBIMENTO fase 10: a porta dos ENDERECOS do PCP (o dono deles);
     sem ela, o endereco migrado fica como estava e a tela diz "sem atualizacao". */
  require('./nucleo/enderecos_pcp').ligar(opcoes&&opcoes.enderecos);
  /* FICHAS-NO-CADASTRO-UNICO (11/11/2026): o custo, a baixa pela ficha e o
     material extra do material do PCP (nucleo/material_pcp.js). */
  require('./nucleo/material_pcp').ligar(opcoes);
  /* SOBMEDIDA-VENDA-ML (12/12/2026): a porta da VENDA do Mercado Livre — o
     pedido do canal ML pergunta ao PCP se a venda ja chegou no PDF. Sem ela, a
     tela do pedido diz "sem consulta" e nada trava. */
  require('./nucleo/vendas_pcp').ligar(opcoes&&opcoes.vendasMl);
  /* `opcoes.permissoes(uid)` e a PORTA do acesso: devolve as chaves do PCP que
     a pessoa tem (o mesmo `permissoesDe` que decide as telas de la). Sem ela
     — num teste — vale a lista que vier em `req.usuario.permissoes`; sem as
     duas, ninguem entra: fechado por padrao. */
  const permissoesDoPcp=opcoes&&typeof opcoes.permissoes==='function' ? opcoes.permissoes : null;
  schema.aplicar(db);

  // ── O PORTAO ──────────────────────────────────────────────────────────
  // Roda ANTES das rotas e do static deste modulo. Pergunta ao PCP quais
  // chaves `sobmedida.*` a pessoa tem (fase 2 da ACESSOS-UNIFICADOS), monta
  // o usuario deste dominio com elas, e barra quem nao tem nenhuma de entrar.
  //
  // ⚠️ A RESPOSTA VEM DO RESOLVEDOR DO PCP (`opcoes.permissoes`, ligado no
  // server.js), e nao da coluna `usuarios.areas`. A coluna e sombra, so e
  // recalculada quando alguem mexe em setor, e foi lendo ela que o acesso
  // sumiu em silencio tres vezes (#13, #28, #34). Quem passa a lista pronta
  // em `req.usuario.permissoes` sao os testes, que nao sobem o PCP.
  //
  // Ele NAO autentica: quem faz isso e o auth.js do PCP, que ja rodou. Aqui
  // so se decide o que a pessoa pode. Autenticacao la, autorizacao aqui —
  // com a diferenca de que agora as duas moram no mesmo processo, e nao ha
  // ponte HTTP nenhuma para cair.
  app.use(pre,(req,res,next)=>{
    const doPcp=req.usuario;
    if(!doPcp) return req.path.startsWith('/api/')
      ? res.status(401).json({ok:false,motivo:'nao_logado',mensagem:'Sessao expirada. Entre de novo.'})
      : res.redirect('/login?r='+encodeURIComponent(req.originalUrl));

    const chaves=Array.isArray(doPcp.permissoes) ? doPcp.permissoes
      : (permissoesDoPcp ? permissoesDoPcp(doPcp.id) : []);
    const u=acesso.daSessaoDoPcp(doPcp, chaves);
    if(!u) return req.path.startsWith('/api/')
      ? res.status(403).json({ok:false,motivo:'sem_acesso',
          mensagem:'Voce nao tem acesso ao sob medida. Ele se libera em Admin -> Acessos.'})
      : semAcesso(res,doPcp.nome);

    req.usuario=u;

    // Nenhum .html sai do disco por caminho direto — a armadilha #3 do
    // CLAUDE.md por dentro deste modulo. As telas so abrem pelo caminho
    // declarado em TELAS, e e la que a permissao e conferida.
    if(req.path.endsWith('.html')) return negaTela(res);

    const tela=TELAS[req.path];
    if(tela){
      if(!pode(u,tela.permissao)) return negaTela(res);
      return res.type('html').send(servir(tela));
    }
    next();
  });

  registro.montar(app,db,MODULOS.map(m=>require(m)),pre);

  app.use(pre,express.static(path.join(__dirname,'public')));

  // Criterio 13 da secao 10: a soma dos movimentos tem que dar o saldo de cada
  // rolo. Nao trava o boot — reclama alto no log.
  try{ require('./dominio/rolo').conferirSaldos(); }catch(e){
    console.error('[sobmedida] conferencia de saldos falhou:',e.message);
  }

  console.log('[sobmedida] montado em '+pre+' — banco '+db.arquivo);

  /* ── O CAMINHO DE VOLTA (fase 4-C) ──────────────────────────────────────
     Quanto de cada material do PCP ja esta vendido aqui e ainda nao foi
     produzido. Quem a recebe e o `sobmedida_material.js` do PCP, e e ele que
     decide o que fazer quando ela falha — a lista de compras nao pode cair
     porque o tecido.db tropecou, mas tambem nao pode calar sobre isso.

     Sai como RETORNO do montar(), e nao como um require direto do outro
     lado: este modulo sobe dentro de um try/catch justamente para que uma
     falha aqui nao derrube a expedicao (o comentario do topo). Um require
     desfaria isso em silencio. */
  return { consumoDeMaterial: ()=>require('./dominio/consumo').materialDeCompra(),
    /* SOBMEDIDA-VENDA-ML: a pergunta de volta da 201 — qual pedido de pe tem
       esta venda (ou pack), e quantas persianas ja terminaram a embalagem. */
    pedidoDaVendaMl: numeros=>require('./dominio/pedido').daVendaMl(numeros),
    /* COMPRAS-E-RECEBIMENTO fase 9: o rolo nasce aqui pelo Recebimento do PCP
       (a porta de volta e o `sobmedida_rolo.js` de la), e a lista de tecidos
       para o cadastro de material do PCP apontar. */
    criarRolosDoRecebimento: a=>require('./dominio/recebimento_pcp').criarRolos(a),
    tecidosParaCompras: ()=>require('./dominio/recebimento_pcp').tecidos(),
    /* fase 10: o que este modulo guarda em cada endereco do PCP */
    estoqueParaPcp: ()=>require('./dominio/estoque_pcp').estoque(),
    /* FICHAS-NO-CADASTRO-UNICO: as linhas da lista de material (o "usado em"
       da 1101) e o material das pecas embaladas num periodo (o consumido por
       operacao). Nada em reais. */
    fichaMaterial: ()=>require('./dominio/ficha_material').linhasParaPcp(),
    materialEmbalado: (desde,ate)=>require('./dominio/ficha_material').embaladoNoPeriodo(desde,ate),
    /* fase 5: os produtos para o catalogo unico da 404 (so nome e ativo) */
    produtosParaPcp: ()=>require('./dominio/ficha_material').produtosParaPcp(),
    /* item 1 (11/11/2026): a lista de um produto numa medida, com o custo,
       para a 404 do PCP (quem poda o custo e a rota de la) */
    materialNaMedida: (id,l,a)=>require('./dominio/ficha_material').naMedida(id,l,a),
    /* PENDENCIAS-NO-MENU fase 3: as filas que esperam decisão aqui, para a
       central de Pendências do PCP — só número e data (dominio/pendencias_pcp.js) */
    pendenciasParaPcp: (tipo,usuario)=>require('./dominio/pendencias_pcp').contar(tipo,usuario) };
}

module.exports={montar, MODULOS, PREFIXO:'/sobmedida'};
