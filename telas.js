/* O MAPA DE TELAS DA MEDIDA PADRÃO — dono único (spec ACESSO-POR-TELA-E-NIVEL,
 * fase 2, 04/11/2026). Uma tela = uma linha (R-TEL-01).
 *
 * Até aqui "que telas existem" estava escrito em quatro lugares: o rodapé
 * (`public/nav.js`), "para onde a pessoa vai" (`destino.js`), a trava do
 * servidor (`permDaRota` no `acesso.js`) e a `/setor`. Tela nova exigia lembrar
 * de todos. Hoje a trava do servidor e o `destino.js` leem daqui; o menu por
 * pessoa (fase 6) e a tela de Acessos (fase 7) também.
 *
 * Cada linha:
 *   n       o NÚMERO. A centena é o módulo onde a tela nasceu; o número NUNCA
 *           muda e NUNCA é reaproveitado — tela que sai deixa o número vago
 *           (R-TEL-02). "Libera a 204 para o Renato" não tem ambiguidade.
 *   nome    como aparece no menu e na tela de Acessos
 *   rota    o endereço
 *   nivel   o nível mínimo da PESSOA para abrir (R-NIV-01)
 *   onde    tablet · computador · TV
 *   perms   as permissões que abrem a tela — passa quem tem QUALQUER UMA.
 *           '@admin' quer dizer "qualquer pessoa de nível Admin" (a regra de
 *           hoje das abas que todo Admin vê: Estoque, Pendências, Problemas).
 *   area    a área-sombra que leva a pessoa até aqui depois do PIN (destino.js)
 *   aba     a aba do Admin antigo (`/admin#<aba>`) que esta tela substitui
 *   valor   AS CHAVES QUE LIBERAM O DINHEIRO DA TELA (R-VAL, spec
 *           ARRUMAR-O-LUGAR, 11/11/2026). Toda tela que mostra valor em reais
 *           declara aqui a chave da caixinha "Ver valores (R$)" — abrir a tela
 *           e ver o valor são duas caixinhas. Sem a chave, a tela abre com "—"
 *           e quem tira o dinheiro é o servidor. A tela de Acessos desenha a
 *           caixinha debaixo da tela, e o `teste_valor.js` reprova tela com
 *           dinheiro sem esta linha (o inventário mora lá).
 *           ⚠️ É A CHAVE DE VER, e uma só por tela. Ação que mexe em dinheiro
 *           (pagar o pedido, dar baixa no reembolso) continua sendo AÇÃO da
 *           tela: na tela de Acessos ela apareceria como "Ver valores" e daria
 *           muito mais que ver (③ REVISÃO da fase 1).
 *
 * ⚠️ TELA NOVA NASCE SÓ PARA O ADMIN GERAL (R-TEL-03, R-ALC-06): a linha entra
 * aqui com uma permissão nova, que nenhum setor tem; o Admin Geral passa por
 * nível, e o dono marca o setor na tela de Acessos depois da entrega. Tela fora
 * do mapa não abre (o `permDaRota` termina em '@negado'), e o `teste_mapa.js`
 * reprova `.html` em `public/` sem linha aqui.
 *
 * ⚠️ OS NÍVEIS SÃO OS DE HOJE, E NÃO OS DA PROPOSTA DA SPEC, onde divergem
 * (§4: "vale o nível de hoje, ninguém perde nada"): 104 Problemas e 204
 * Pendências ficam Admin (a proposta era Supervisor), e o 401 Planejamento fica
 * Admin abrindo com `planilha.importar` (decisão D1 (b) do dono, 04/11/2026).
 */
const MODULOS = {
  100:'Produção', 200:'Expedição', 250:'Devoluções', 300:'Estoque', 400:'Planejamento',
  500:'Compras', 600:'Sob medida', 700:'Frota', 800:'Mercado Livre', 900:'Sistema',
  /* ARRUMAR-O-LUGAR fase 2 (11/11/2026): as primeiras telas que nascem nas
     faixas de 1000 em diante (R-ORG-06). A tela de Acessos agrupa por aqui. */
  1100:'Cadastros', 1200:'Almoxarifado', 1300:'Fiscal'
};

const TELAS = [
  // ── 100 · Produção ──
  { n:101, nome:'Revisão',               rota:'/operador',      nivel:'operacao',   onde:'tablet',     perms:['revisao.executar'],      area:'operador',
    modulo:'producao', bloco:'medida_padrao', liga:[401, 102, 'skus'] },
  { n:102, nome:'Embalagem',             rota:'/montagem',      nivel:'operacao',   onde:'tablet',     perms:['embalagem.executar'],    area:'montagem',
    modulo:'producao', bloco:'medida_padrao', liga:[101, 201, 'skus', 'estoque de peça'] },
  /* A 103 é o LUGAR ÚNICO de subir o PDF desde 05/11/2026 (decisão do dono,
     D1 (a) e D2): abre com `pdf.subir` também, e por isso é de nível Operação;
     herdou da 203 a área de chegada `expedicao`. A lista "Lançar para produção"
     continua escondida de quem não tem `producao.lancar` (data-perm).
     Desde 05/11/2026 (spec PRODUCAO-SO-DO-PDF, D3) ela se chama "Subir PDF de
     vendas": a lista de lançar à mão saiu. `producao.lancar` continua abrindo
     a tela (tirá-la mudaria quem abre — #13), sem lista nenhuma.
     Desde 15/12/2026 abre também com `coleta.horario` (decisão do dono): quem
     corrige horário corrige a coleta e troca o PDF ali mesmo, nas caixas. */
  { n:103, nome:'Subir PDF de vendas',   rota:'/admin/producao', nivel:'operacao',  onde:'computador', perms:['producao.lancar','pdf.subir','coleta.horario'], area:'expedicao', aba:'prod',
    modulo:'comercial', bloco:'mercado_livre', liga:[201, 401, 'lote (vendas do PDF)'] },
  /* A PRODUCAO DA MEDIDA PADRAO (PRODUCAO-MAPA-E-MOTOR v7, §14.4, 25/11/2026):
     as bancadas no formato da 101 (a lista hoje → proximos dias → alvo). A rota
     /montagem e da Embalagem (102); a montagem da persiana e /montagem-persiana. */
  { n:107, nome:'Montagem',              rota:'/montagem-persiana', nivel:'operacao', onde:'tablet',   perms:['producao.montar'],   area:'montagem_persiana',
    modulo:'producao', bloco:'medida_padrao', liga:[108, 110, 101, 404, 401] },
  { n:108, nome:'Corte de tecido',       rota:'/corte-tecido',  nivel:'operacao',   onde:'tablet',     perms:['producao.cortar_tecido'], area:'corte_tecido',
    modulo:'producao', bloco:'medida_padrao', liga:[401, 404, 107] },
  { n:110, nome:'Serralheria',           rota:'/serralheria',   nivel:'operacao',   onde:'tablet',     perms:['producao.cortar_tubo'], area:'serralheria',
    modulo:'producao', bloco:'medida_padrao', liga:[401, 404, 107] },
  { n:104, nome:'Problemas',             rota:'/admin/problemas', nivel:'admin',    onde:'computador', perms:['@admin'],                aba:'pb',
    modulo:'producao', bloco:'medida_padrao', liga:[101] },
  /* A 106 (FICHAS-NO-CADASTRO-UNICO §3-G, 11/11/2026): o Supervisor decide se a
     peca com problema (101) ou recusada no sob medida (613) usou material.
     As duas operacoes, por isso bloco Comum. */
  { n:106, nome:'Material extra',        rota:'/material-extra', nivel:'supervisor', onde:'computador', perms:['material.extra'],
    modulo:'producao', bloco:'comum', liga:[101, 613, 1101, 204] },
  { n:105, nome:'Painel da TV',          rota:'/painel',        nivel:'operacao',   onde:'TV',         perms:['painel.ver'],            area:'painel',
    modulo:'producao', bloco:'medida_padrao', liga:[101, 102, 201, 401] },
  // ── 200 · Expedição ──
  { n:201, nome:'Etiqueta de Venda',     rota:'/embalagem',     nivel:'operacao',   onde:'tablet',     perms:['etiqueta.emitir','expedicao.caixa_nao_encontrada'],       area:'embalagem',
    modulo:'expedicao', bloco:'comum', liga:[103, 102, 202, 'lote'] },
  { n:202, nome:'Conferência',           rota:'/carregamento',  nivel:'operacao',   onde:'tablet',     perms:['carregamento.executar'], area:'carregamento',
    modulo:'expedicao', bloco:'comum', liga:[201, 'estoque de peça', 'saida'] },
  // 203 Subir PDF (/expedicao) SAIU em 05/11/2026: o upload é só na 103 (D2). O número fica vago.
  { n:204, nome:'Pendências',            rota:'/admin/pendencias', nivel:'admin',   onde:'computador', perms:['@admin'],                aba:'blq',
    modulo:'expedicao', bloco:'comum', liga:[103, 205, 253, 301, 302] },
  { n:205, nome:'Correções',             rota:'/admin/correcoes', nivel:'admin',    onde:'computador', perms:['correcao.executar'],     aba:'cor',
    modulo:'expedicao', bloco:'comum', liga:[201, 202, 204] },
  /* A 206 abre também com horarios.editar desde 11/11/2026 (AJUSTE, decisão do
     dono): o "Horário padrão da semana" (corte e despacho por dia da semana,
     o que vale quando o dia não tem horário lançado) mora aqui, ao lado das
     semanas. Quem só tem horarios.editar vê o padrão, e não as semanas. E todo
     nível Admin a abre para LER o padrão (decisão do dono, ③ REVISÃO): era o
     que ele lia na 906, e ninguém perde a leitura. */
  { n:206, nome:'Horários de coleta',    rota:'/coleta-horarios', nivel:'supervisor', onde:'computador', perms:['coleta.horario','horarios.editar','@admin'],
    modulo:'expedicao', bloco:'comum', liga:[101, 103, 201, 202] },   // Operação não edita horário (05/11/2026)
  // ── 250 · Devoluções (bloco dentro da Expedição; a porta é /devolucoes) ──
  { n:251, nome:'Devoluções — receber',  rota:'/devolucao',     nivel:'operacao',   onde:'tablet',     perms:['devolucao.registrar'],   area:'devolucao',
    modulo:'posvenda', bloco:'mercado_livre', liga:[252, 253, 102] },
  { n:252, nome:'Devoluções — em andamento', rota:'/devolucao-casos', nivel:'supervisor', onde:'computador',
    perms:['devolucao.acompanhar','devolucao.lancar','devolucao.dinheiro'], area:'devolucao_casos',
    valor:['devolucao.valores'],
    modulo:'posvenda', bloco:'mercado_livre', liga:[251, 253, 'lote'] },
  { n:253, nome:'Devoluções — baixa',    rota:'/admin/devolucoes', nivel:'admin',   onde:'computador', perms:['devolucao.baixar'],      aba:'dv',
    modulo:'posvenda', bloco:'mercado_livre', liga:[251, 252] },
  // ── 300 · Estoque ──
  { n:301, nome:'Estoque',               rota:'/admin/estoque', nivel:'admin',      onde:'computador', perms:['@admin'],                aba:'est',
    valor:['custo.ver'],
    modulo:'estoque', bloco:'medida_padrao', liga:[102, 202, 302, 'skus'] },
  { n:302, nome:'Contagem',              rota:'/admin/contagem', nivel:'admin',     onde:'computador',
    perms:['contagem.planejar','contagem.resolver','contagem.relatorio','contagem.ajustar','contagem.aprovar'], aba:'ct',
    valor:['custo.ver'],
    modulo:'estoque', bloco:'medida_padrao', liga:[303, 301, 504] },
    /* a parte de material (a aprovação da contagem por almoxarifado e os ajustes
       antigos de material) foi para a 504 em 11/11/2026 (ARRUMAR-O-LUGAR fase 2,
       decisão do dono "a") */
  { n:303, nome:'Inventário',            rota:'/inventario',    nivel:'operacao',   onde:'tablet',     perms:['contagem.contar','contagem.desempatar'], area:'inventario',
    modulo:'estoque', bloco:'medida_padrao', liga:[302, 301] },
  // ── 400 · Planejamento ──
  /* A 401 abre tambem para o Supervisor com `producao.etiqueta`, que ve SO a aba
     "Etiquetas da producao" (PRODUCAO-MAPA-E-MOTOR v7, §14.3, 25/11/2026). As
     outras abas continuam de nivel Admin: as rotas delas recusam. */
  { n:401, nome:'Planejamento',          rota:'/planejamento',  nivel:'supervisor', onde:'computador', perms:['planilha.importar','producao.etiqueta'], area:'necessidade', aba:'plan',
    modulo:'planejamento', bloco:'medida_padrao', liga:[101, 404, 107, 108, 110, 'venda_futura (planilha do ML)'] },
  { n:402, nome:'Cadastro de SKU',       rota:'/admin/skus',    nivel:'admin',      onde:'computador', perms:['sku.cadastrar','sku.excluir','modelo.cadastrar'], aba:'cad',
    modulo:'cadastros', bloco:'medida_padrao', liga:[403, 404, 'skus'] },
  { n:403, nome:'SKU incompleto',        rota:'/admin/sku-incompleto', nivel:'admin', onde:'computador', perms:['sku.cadastrar'],      aba:'pend',
    modulo:'cadastros', bloco:'medida_padrao', liga:[402] },
  { n:404, nome:'Catálogo e ficha técnica', rota:'/admin/ficha',   nivel:'admin',      onde:'computador', perms:['modelo.cadastrar','custo.ver','compras.ver'], aba:'ficha',
    valor:['custo.ver'],
    modulo:'cadastros', bloco:'medida_padrao', liga:[402, 401, 501, 'componente'] },
  // ── 500 · Compras ──
  { n:501, nome:'Compras',               rota:'/admin/compras', nivel:'admin',      onde:'computador',
    perms:['compras.ver','fornecedor.cadastrar','preco.lancar','pedido.criar','pedido.pagar','componente.cadastrar','almoxarifado.cadastrar','certificado.gerenciar'], aba:'compras',
    valor:['compras.valores'],
    modulo:'compras', bloco:'comum', liga:[404, 502, 'componente', 'fornecedor'],
    abas:[
      { id:'lista',        nome:'Lista de compras',   modulo:'compras' },
      { id:'pedidos',      nome:'Pedidos',            modulo:'compras' },
      { id:'rapida',       nome:'Compra rápida',      modulo:'compras' },
      { id:'programada',   nome:'Compra programada',  modulo:'compras' }] },
  /* ⚠️ AS OUTRAS SEIS ABAS DA 501 VIRARAM TELAS (ARRUMAR-O-LUGAR fase 2,
     11/11/2026): 1101, 1102, 1103, 1201, 1301 e 1302, no fim deste mapa. O
     perms de cada uma é a regra que MOSTRAVA a aba (o `le`, quando havia, senão
     o `perms` do registrar do compras_abas.js): ninguém ganha nem perde. */
  { n:502, nome:'Recebimento',           rota:'/recebimento',   nivel:'operacao',   onde:'tablet',     perms:['pedido.receber'],        area:'recebimento',
    modulo:'almoxarifado', bloco:'comum', liga:[501, 503, 'componente'] },
  // COMPRAS-E-RECEBIMENTO fase 5: guardar, mover e abrir volume por bipe (a chave nasce só para o Admin Geral, R-ALC-06)
  { n:503, nome:'Almoxarifado',          rota:'/almoxarifado',  nivel:'operacao',   onde:'tablet',     perms:['volume.movimentar'],  area:'almoxarifado',
    modulo:'almoxarifado', bloco:'comum', liga:[502, 504, 'almoxarifado (endereços)'] },
  // COMPRAS-E-RECEBIMENTO fase 6: a contagem de material por almoxarifado (as chaves de contagem que ja existem)
  /* Desde 11/11/2026 (ARRUMAR-O-LUGAR fase 2, decisão do dono "a") a 504 abre
     também com a chave de APROVAR a contagem de material e a de AJUSTAR (os
     ajustes antigos de material, que só se rejeitam): a aprovação saiu da 302.
     O bloco de aprovar só aparece para quem tem a chave — o operador que conta
     não o vê, e a rota continua recusando. */
  { n:504, nome:'Contagem de material',  rota:'/contagem-material', nivel:'operacao', onde:'tablet',  perms:['contagem.contar','contagem.aprovar','contagem.ajustar'],
    modulo:'almoxarifado', bloco:'comum', liga:[503, 302, 'componente'] },
  // ── 600 · Sob medida: as telas moram em tecido/nucleo/telas.js (numero e nivel la) ──
  // ── 700 · Frota e 800 · Mercado Livre: reservados para as specs deles ──
  // ── 900 · Sistema ──
  { n:901, nome:'Acessos',               rota:'/acessos',       nivel:'admin_geral', onde:'computador', perms:['pessoas.gerenciar'],    aba:'acs',
    modulo:'administracao', bloco:'comum', liga:['usuarios', 'setores'] },
  { n:902, nome:'Cadastros',             rota:'/admin/cadastros', nivel:'admin',    onde:'computador', perms:['listas.editar','kit.editar','kit.imprimir'], aba:'cd',
    modulo:'cadastros', bloco:'comum', liga:[102, 'listas'] },
  /* ARRUMAR-O-LUGAR fase 3 (11/11/2026): os ajustes que governam a fábrica, num
     lugar só — o segundo bipe (era da 902), os horários de corte e despacho
     (a rota existia sem tela), e os parâmetros do corte, os números do prazo e
     os feriados do sob medida (eram da 606 e da 610). Nível Supervisor (decisão
     do dono): as chaves do sob medida são de Supervisor (R-SMA-02). Cada parte
     aparece para quem tem a chave dela; o segundo bipe muda quem é nível Admin.
     Os horários de corte e despacho saíram daqui em 11/11/2026 (AJUSTE): moram
     na 206, que é o assunto deles. */
  { n:906, nome:'Parâmetros',            rota:'/parametros',    nivel:'supervisor', onde:'computador', perms:['sobmedida.parametro.ler','sobmedida.parametro.editar','producao.corrigir','@admin'],
    modulo:'administracao', bloco:'comum', liga:[202, 401, 602, 609, 610, 611] },
  /* A 907 MANUAL (spec MANUAL-DO-SISTEMA, fase 1, 21/11/2026): a ficha de cada
     tela, em língua de fábrica, lida pelo "?" de toda tela e por esta. Cada
     pessoa vê só as telas que opera (D7); "ver todas" é a chave
     `manual.ver_todas` (D8). Nível Operação: é da bancada. Nasce só para o
     Admin Geral (R-ALC-06): o dono marca `manual.ler` nos setores na fase 2. A
     ficha mora em docs/manual/, e o `teste_manual.js` reprova tela sem ficha. */
  { n:907, nome:'Manual',                rota:'/manual',        nivel:'operacao',   onde:'computador', perms:['manual.ler'],
    modulo:'administracao', bloco:'comum', liga:['todas as telas, pelo "?" de cada uma', 'docs/manual (as fichas)', 'config (o valor de hoje dos parâmetros)'] },
  // 903 Modo teste SAIU em 11/11/2026 (aposentado, decisao do dono): o numero
  // fica vago para sempre (R-TEL-02).
  { n:904, nome:'Relatórios',            rota:'/relatorios',    nivel:'supervisor', onde:'computador', perms:['relatorios.ver'],        area:'relatorios', aba:'rel',
    modulo:'relatorios', bloco:'comum', liga:[401, 301, 252, 615, 'pendencias_dia'] },
  // RELATORIOS-UNIFICADOS (08/11/2026): o que a pessoa logada fez. Nível Operação, do tablet ou do computador (D4).
  { n:905, nome:'Minha produção',        rota:'/minha-producao', nivel:'operacao',  onde:'tablet',     perms:['produtividade.propria'],
    modulo:'relatorios', bloco:'medida_padrao', liga:[101, 102, 201, 202] },
  /* ── ARRUMAR-O-LUGAR fase 2 (11/11/2026): as abas da 501 que não eram compra ──
     Cada uma é o mesmo index.html do Admin (como as outras /admin/), servido
     com a aba de Compras e o `cmp` dela: o compras_abas.js desenha só aquela
     aba, sem a faixa. Abrem com a regra que mostrava a aba na 501. */
  { n:1101, nome:'Materiais',            rota:'/admin/materiais', nivel:'admin',    onde:'computador', perms:['compras.ver'],           cmp:'materiais',
    modulo:'cadastros', bloco:'comum', liga:[501, 404, 502, 503, 504, 'componente'] },
  { n:1102, nome:'Fornecedores',         rota:'/admin/fornecedores', nivel:'admin', onde:'computador', perms:['compras.ver'],           cmp:'fornecedores',
    modulo:'cadastros', bloco:'comum', liga:[501, 502, 604, 'fornecedor'] },
  { n:1103, nome:'Almoxarifados e endereços', rota:'/admin/almoxarifados', nivel:'admin', onde:'computador', perms:['almoxarifado.cadastrar','componente.cadastrar','compras.ver'], cmp:'almox',
    modulo:'cadastros', bloco:'comum', liga:[503, 504, 603, 604, 'almoxarifado'] },
  { n:1201, nome:'Recebimento retido',   rota:'/admin/recebimento-retido', nivel:'admin', onde:'computador', perms:['recebimento.liberar','compras.ver'], cmp:'retidos',
    modulo:'almoxarifado', bloco:'comum', liga:[502, 'recebimento'] },
  { n:1301, nome:'Notas fiscais de compra', rota:'/admin/notas',   nivel:'admin',    onde:'computador', perms:['nota.lancar','custo.ver'], cmp:'notas',
    valor:['compras.valores'],
    modulo:'fiscal', bloco:'comum', liga:[501, 502, 'componente (custo médio)'] },
  { n:1302, nome:'Certificado digital',  rota:'/admin/certificado', nivel:'admin_geral', onde:'computador', perms:['certificado.gerenciar'], cmp:'certificado',
    modulo:'fiscal', bloco:'comum', liga:[1301] }
];

/* A ORDEM DE CHEGADA depois do PIN (destino.js): a primeira tela que a pessoa
   alcança decide. É a ordem que existia no `PADRAO`, e mudá-la mudaria para
   onde cada pessoa vai de manhã — por isso ela é uma lista própria, e não a
   ordem do mapa. O Admin (a porta '/admin') vem primeiro, como sempre. */
const CHEGADA = [105, 101, 102, 201, 202, 103, 904, 401, 502, 303, 251, 252, 503, 107, 108, 110];   // as bancadas da producao no fim (PRODUCAO-MAPA-E-MOTOR v7, ③): quem so tem a chave delas chega nelas   // a 503 no fim: quem só tem volume.movimentar (revisão do PR #305)   // a 103 no lugar da 203 (05/11/2026)

const NIVEIS = ['operacao', 'supervisor', 'admin', 'admin_geral'];
const NOME_NIVEL = { operacao:'Operação', supervisor:'Supervisor', admin:'Admin', admin_geral:'Admin Geral' };
const ordemNivel = n => NIVEIS.indexOf(n);

function porNumero(n){ return TELAS.find(t => t.n === +n) || null; }
function porRota(r){ return TELAS.find(t => t.rota === r) || null; }
function moduloDe(n){ const c = Math.floor(+n / 100) * 100; return (+n >= 250 && +n < 300) ? 250 : c; }

/* O MÓDULO DE HOJE (spec ORGANIZACAO-DO-SISTEMA): o módulo em que a tela
   aparece no menu. Na fase 2 era a centena (`moduloDe`) traduzida; desde a
   fase 3 (menu único, 10/11/2026) o menu agrupa pelo `modulo` declarado, e o
   módulo de hoje É o declarado, nas duas operações. O `teste_lugar.js` usa
   isto para achar o que está fora do lugar: desde a fase 3, só aba e parte de
   outro assunto (`modulos.js`). `moduloDe` continua para a tela de Acessos,
   que ainda agrupa pela centena. */
function moduloHoje(n){
  const t = porNumero(n); if(t) return t.modulo || null;
  const s = telasSobMedida().find(x => x.n === +n); return s ? s.modulo || null : null;
}

/* As telas do sob medida, com o número e o nível delas (tecido/nucleo/telas.js). */
function telasSobMedida(){
  let T = {};
  try{ T = require('./tecido/nucleo/telas').TELAS; }catch(e){ return []; }
  const out = [];
  for(const [rota, t] of Object.entries(T)){
    if(t.apelido) continue;
    out.push({ n:t.numero, nome:t.nome, rota:'/sobmedida' + (rota === '/' ? '' : rota), nivel:t.nivel, modulo:t.modulo, bloco:t.bloco,
      onde:t.contexto === 'operacao' ? 'tablet' : 'computador', perms:['sobmedida.' + t.permissao], sobmedida:true,
      // a chave do valor, com o prefixo da lista do PCP (R-VAL)
      valor:(Array.isArray(t.valor) ? t.valor : (t.valor ? [t.valor] : [])).map(c => 'sobmedida.' + c) });
  }
  return out.sort((a, b) => a.n - b.n);
}

module.exports = { TELAS, MODULOS, CHEGADA, NIVEIS, NOME_NIVEL, ordemNivel, porNumero, porRota, moduloDe, moduloHoje, telasSobMedida };
