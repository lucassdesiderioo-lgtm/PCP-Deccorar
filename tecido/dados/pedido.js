// SQL do pedido sob medida. Sem regra nenhuma aqui — quem decide o que pode
// virar o que e o dominio/pedido.js.
//
// ⚠️ O QUE ESTE ARQUIVO NAO FAZ: ele nao le catalogo e nao calcula preco.
// O pedido congelado e feito de COLUNAS, e quem as preenche e o dominio, uma
// vez so, no envio e na aprovacao. Uma consulta aqui que fosse buscar o preco
// de hoje na colecao seria a releitura que a secao 4.8 da spec proibe — e ela
// nao apareceria em tela nenhuma ate o dia de um reajuste.
const db=require('../nucleo/db');

const CAMPOS=`p.*,
  r.nome_fantasia AS revenda_nome,
  r.vendedor_usuario_id, r.vendedor_nome,
  r.entrega AS revenda_entrega, r.canal AS revenda_canal`;
const DE='FROM sm_pedido p JOIN sm_revenda r ON r.id=p.revenda_id';

const porId=id=>db.prepare('SELECT '+CAMPOS+' '+DE+' WHERE p.id=?').get(id);
const porNumero=n=>db.prepare('SELECT '+CAMPOS+' '+DE+' WHERE p.numero=?').get(n);

function listar(f){
  const filtro=f||{}, onde=[], v=[];
  if(filtro.marco){ onde.push('p.marco=?'); v.push(filtro.marco); }
  if(filtro.tipo){ onde.push('p.tipo=?'); v.push(filtro.tipo); }
  if(filtro.revenda_id){ onde.push('p.revenda_id=?'); v.push(filtro.revenda_id); }
  if(filtro.vendedor_usuario_id){ onde.push('r.vendedor_usuario_id=?'); v.push(filtro.vendedor_usuario_id); }
  return db.prepare('SELECT '+CAMPOS+' '+DE+
    (onde.length?' WHERE '+onde.join(' AND '):'')+
    ' ORDER BY p.id DESC').all(...v);
}

/* ⚠️ O MAIOR NUMERO JA USADO, e nao a contagem de pedidos. Numero nao se
   reaproveita: um pedido cancelado guarda o dele, porque ele ja foi dito a
   revenda por escrito — e porque o plano de corte agrupa o tom pelo TEXTO do
   pedido e olha para tras (secao 4.18). */
const maiorNumero=()=>db.prepare('SELECT MAX(numero) v FROM sm_pedido').get().v||0;

const COLUNAS=['revenda_id','tipo','marco','numero','enviado_em','enviado_por',
  'tabela_id','tabela_nome','tabela_desconto_centesimos','desconto_centesimos',
  'valor_total_centavos','prazo_prometido','prazo_atual',
  'aprovado_em','aprovado_por','endereco_entrega_id','entrega','observacao','sem_tecido','cliente_final',
  'cancelado_em','cancelado_por','cancelado_motivo','ml_venda'];

/* A VENDA DO ML EM PEDIDO DE PE (SOBMEDIDA-VENDA-ML): o cancelado solta a venda. */
const porVendaMl=(venda,fora)=>db.prepare("SELECT id, numero, marco FROM sm_pedido "+
  "WHERE ml_venda=? AND marco<>'cancelado' AND id<>? ORDER BY id DESC LIMIT 1").get(venda,fora||0);
/* a 201: o pedido de pe, de revenda do canal ML. O rascunho vem COM o marco, e
   a tela o mostra em ambar (③ REVISAO: some-lo dizia "sem pedido" a um pedido
   reaberto, que nao se lanca de novo). */
const daVendasMl=vendas=>vendas.length?db.prepare("SELECT "+CAMPOS+" "+DE+
  " WHERE p.ml_venda IN ("+vendas.map(()=>'?').join(',')+") AND p.marco<>'cancelado' "+
  " AND r.canal='mercado_livre' ORDER BY (p.marco='rascunho'), p.id DESC LIMIT 1")
  .get(...vendas):null;
/* As persianas de pe do pedido, e quantas ja terminaram a EMBALAGEM. A regua e
   a do `faltamEmbalar` (dados/producao.js): so a linha de embalagem que GERA
   etiqueta — o kit que vai dentro e outra linha do setor embalagem, nunca e
   bipado e nunca termina (③ REVISAO: contado, nenhuma persiana ficava pronta). */
const prontasDoPedido=pedido_id=>db.prepare(
  "SELECT COUNT(*) AS persianas, "+
  "  SUM(CASE WHEN EXISTS(SELECT 1 FROM sm_pedido_componente c WHERE c.item_id=i.id AND c.setor='embalagem' AND c.gera_etiqueta=1) "+
  "       AND NOT EXISTS(SELECT 1 FROM sm_pedido_componente c WHERE c.item_id=i.id AND c.setor='embalagem' AND c.gera_etiqueta=1 AND c.terminado_em IS NULL) "+
  "      THEN 1 ELSE 0 END) AS prontas "+
  "FROM sm_pedido_item i WHERE i.pedido_id=? AND i.cancelado_em IS NULL").get(pedido_id);

function criar(d){
  const cols=COLUNAS.filter(c=>d[c]!==undefined);
  const info=db.prepare('INSERT INTO sm_pedido('+cols.concat('criado_por').join(',')+') VALUES('+
    cols.map(()=>'?').concat('?').join(',')+')').run(...cols.map(c=>d[c]),d.criado_por||null);
  return porId(info.lastInsertRowid);
}

function atualizar(id,d){
  const cols=COLUNAS.filter(c=>d[c]!==undefined);
  if(!cols.length) return porId(id);
  db.prepare('UPDATE sm_pedido SET '+cols.map(c=>c+'=?').join(', ')+' WHERE id=?')
    .run(...cols.map(c=>d[c]),id);
  return porId(id);
}

// ── Os itens ──────────────────────────────────────────────────────────────
/* O nome do produto vem junto (Rolô, Romana, Painel): com mais de um produto
   no catalogo, a folha e a tela precisam dizer QUAL — o degrau so dizia isso
   enquanto so havia o Rolo. */
const itens=pedido_id=>db.prepare('SELECT i.*, m.nome AS modelo_nome FROM sm_pedido_item i '+
  'LEFT JOIN sm_modelo m ON m.id=i.modelo_id WHERE i.pedido_id=? ORDER BY i.n').all(pedido_id);
const item=(pedido_id,id)=>db.prepare('SELECT * FROM sm_pedido_item WHERE pedido_id=? AND id=?').get(pedido_id,id);
const proximoN=pedido_id=>(db.prepare('SELECT MAX(n) v FROM sm_pedido_item WHERE pedido_id=?').get(pedido_id).v||0)+1;

const COL_ITEM=['pedido_id','n','modelo_id','abertura_id','cor_tecido_id','tecido_id',
  'cor_acessorio_id','largura_mm','altura_mm','comando','rolamento','adicional','reducao',
  'acionamento','sentido','lado_corrente','folhas','gomos','gomo_decimo_mm','folha_mm','vias','lados',
  'degrau_nome','m2_real_mm2','m2_cobrado_mm2','valor_subtotal_centavos','valor_final_centavos',
  'resumo','sem_tecido','sem_tecido_motivo','cancelado_em','cancelado_por','cancelado_motivo'];

function criarItem(d){
  const cols=COL_ITEM.filter(c=>d[c]!==undefined);
  const info=db.prepare('INSERT INTO sm_pedido_item('+cols.join(',')+') VALUES('+
    cols.map(()=>'?').join(',')+')').run(...cols.map(c=>d[c]));
  return db.prepare('SELECT * FROM sm_pedido_item WHERE id=?').get(info.lastInsertRowid);
}

function atualizarItem(id,d){
  const cols=COL_ITEM.filter(c=>d[c]!==undefined&&c!=='pedido_id'&&c!=='n');
  if(!cols.length) return;
  db.prepare('UPDATE sm_pedido_item SET '+cols.map(c=>c+'=?').join(', ')+' WHERE id=?')
    .run(...cols.map(c=>d[c]),id);
}

const apagarItem=id=>{
  db.prepare('DELETE FROM sm_pedido_item_preco WHERE item_id=?').run(id);
  db.prepare('DELETE FROM sm_pedido_componente WHERE item_id=?').run(id);
  db.prepare('DELETE FROM sm_pedido_material WHERE item_id=?').run(id);
  db.prepare('DELETE FROM sm_pedido_item WHERE id=?').run(id);
};

// ── As linhas de preco e a ficha explodida ────────────────────────────────
const linhas=item_id=>db.prepare(
  'SELECT * FROM sm_pedido_item_preco WHERE item_id=? ORDER BY ordem, id').all(item_id);
const apagarLinhas=item_id=>db.prepare('DELETE FROM sm_pedido_item_preco WHERE item_id=?').run(item_id);
const criarLinha=d=>db.prepare(`INSERT INTO sm_pedido_item_preco
  (item_id,ordem,chave,nome,unidade,preco_unitario_centavos,base,valor_centavos)
  VALUES(@item_id,@ordem,@chave,@nome,@unidade,@preco_unitario_centavos,@base,@valor_centavos)`).run(d);

const componentes=item_id=>db.prepare(
  'SELECT * FROM sm_pedido_componente WHERE item_id=? ORDER BY ordem, id').all(item_id);
const apagarComponentes=item_id=>db.prepare('DELETE FROM sm_pedido_componente WHERE item_id=?').run(item_id);
const criarComponente=d=>db.prepare(`INSERT INTO sm_pedido_componente
  (item_id,ordem,chave,nome,setor,quantidade,gera_etiqueta,eh_kit,codigo_barras,suportes,
   largura_corte_mm,altura_corte_mm,consumo_largura_mm,consumo_altura_mm,
   unidade_k,unidade_n,material_id,material_nome,material_marca,material_modelo,etiqueta_extras,libera)
  VALUES(@item_id,@ordem,@chave,@nome,@setor,@quantidade,@gera_etiqueta,@eh_kit,@codigo_barras,
   @suportes,@largura_corte_mm,@altura_corte_mm,@consumo_largura_mm,@consumo_altura_mm,
   @unidade_k,@unidade_n,@material_id,@material_nome,@material_marca,@material_modelo,@etiqueta_extras,@libera)`)
  .run(Object.assign({unidade_k:1,unidade_n:1,material_id:null,material_nome:null,
    material_marca:null,material_modelo:null,etiqueta_extras:null,libera:null},d));

// ── Os tres registros ─────────────────────────────────────────────────────
const marcos=pedido_id=>db.prepare(
  'SELECT * FROM sm_pedido_marco WHERE pedido_id=? ORDER BY id').all(pedido_id);
const criarMarco=d=>db.prepare(
  'INSERT INTO sm_pedido_marco(pedido_id,marco,detalhe,usuario_nome) VALUES(@pedido_id,@marco,@detalhe,@usuario_nome)').run(d);

const prazos=pedido_id=>db.prepare(
  'SELECT * FROM sm_pedido_prazo WHERE pedido_id=? ORDER BY id DESC').all(pedido_id);
const criarPrazo=d=>db.prepare(
  'INSERT INTO sm_pedido_prazo(pedido_id,de,para,motivo,usuario_nome) VALUES(@pedido_id,@de,@para,@motivo,@usuario_nome)').run(d);

const alteracoes=pedido_id=>db.prepare(
  'SELECT * FROM sm_pedido_alteracao WHERE pedido_id=? ORDER BY id').all(pedido_id);
const criarAlteracao=d=>db.prepare(`INSERT INTO sm_pedido_alteracao
  (pedido_id,item_id,o_que,antes,depois,motivo,usuario_nome)
  VALUES(@pedido_id,@item_id,@o_que,@antes,@depois,@motivo,@usuario_nome)`).run(d);

module.exports={porVendaMl,daVendasMl,prontasDoPedido,porId,porNumero,listar,maiorNumero,criar,atualizar,
  itens,item,proximoN,criarItem,atualizarItem,apagarItem,
  linhas,apagarLinhas,criarLinha,
  componentes,apagarComponentes,criarComponente,
  marcos,criarMarco,prazos,criarPrazo,alteracoes,criarAlteracao};
