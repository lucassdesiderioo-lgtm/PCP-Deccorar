// SOBMEDIDA-VENDA-ML, fase 1 (12/12/2026): a venda sob medida do Mercado Livre
// ligada ao pedido do sob medida pelo numero da venda. Escrito ANTES do codigo.
//
// O que trava:
//   - o canal da revenda ("revenda" | "mercado_livre"), sem limite e sem boleto no ML;
//   - o campo "Venda do ML": so no canal ML, obrigatorio no envio, uma venda por
//     pedido de pe, guardada so com os digitos;
//   - o pedido do ML ENVIA SEM PRECO (decisao do dono, P-B): os valores vazios,
//     nunca zero, e nenhum "falta lancar preco";
//   - a conferencia com o PCP (pela porta) so AVISA, e o comprador vem para o
//     cliente final;
//   - a pergunta de volta (a 201): qual pedido esta ligado a venda, e quantas
//     persianas estao prontas.
const pedido=require('../dominio/pedido');
const revendas=require('../dominio/revenda');
const boleto=require('../dominio/boleto');
const catalogo=require('../dominio/catalogo_sm');
const tecido=require('../dominio/tecido');
const config=require('../nucleo/config');
const pessoas=require('../nucleo/pessoas');
const vendas=require('../nucleo/vendas_pcp');

const DIRETOR={id:1, nome:'Lucas', papel:'diretor'};

let base=null;
function cena(){
  if(base) return base;
  pessoas.ligar(()=>[{id:1,nome:'Lucas'},{id:7,nome:'Renato'}]);
  config.gravar('pedidoNumeroInicial','4272',DIRETOR.nome);
  const l=tecido.criarLinha({nome:'Rolô'});
  const ab=tecido.criarAbertura({nome:'Blackout',linha_id:l.id});
  const cor=tecido.criarCor({nome:'Bege'});
  tecido.criarTecido({linha_id:l.id,abertura_id:ab.id,cor_id:cor.id});
  const m=catalogo.modeloPorNome('Rolô');
  catalogo.ligarColecao({modelo_id:m.id, abertura_id:ab.id, preco_m2_centavos:11000, largura_max_mm:2800});
  catalogo.ligarCorAcessorio({modelo_id:m.id, cor_id:cor.id});
  const t=revendas.tabelas()[0];
  revendas.definirDescontoTabela(t.id,1000,{nome:'teste'});
  const comum=revendas.criar({razao_social:'Revenda LTDA', nome_fantasia:'Revenda',
    tabela_id:t.id, desconto_centesimos:500},DIRETOR);
  // ⚠️ a revenda do ML NAO tem tabela de preco: o pedido dela nao tem preco
  const ml=revendas.criar({razao_social:'Mercado Livre', nome_fantasia:'Mercado Livre',
    canal:'mercado_livre'},DIRETOR);
  revendas.definirVendedor(comum.id,1,DIRETOR);
  revendas.definirVendedor(ml.id,1,DIRETOR);
  base={m,ab,cor,comum,ml};
  return base;
}

function item(p){
  const b=cena();
  pedido.acrescentarItem(p.id,{modelo_id:b.m.id, abertura_id:b.ab.id,
    cor_tecido_id:b.cor.id, cor_acessorio_id:b.cor.id, largura_mm:1370, altura_mm:2120,
    comando:'direito', rolamento:'frente', adicional:'nenhum', reducao:'nao'},DIRETOR);
}
function pedidoMl(venda,n){
  const b=cena();
  const p=pedido.criar({revenda_id:b.ml.id, tipo:'pedido', ml_venda:venda},DIRETOR);
  for(let i=0;i<(n||1);i++) item(p);
  return p;
}

module.exports=[

{nome:'o canal nasce "revenda", e a revenda do ML se marca "mercado_livre"',
 executar({igual,recusa}){
  const b=cena();
  igual(revendas.porId(b.comum.id).canal,'revenda','a revenda de sempre');
  igual(revendas.porId(b.ml.id).canal,'mercado_livre','a do ML');
  recusa(()=>revendas.criar({razao_social:'X', nome_fantasia:'X', canal:'shopee'},DIRETOR),
    'canal_invalido','canal fora da lista');
}},

{nome:'a revenda do ML nao tem limite de credito nem boleto',
 executar({recusa}){
  const b=cena();
  recusa(()=>revendas.definirLimite(b.ml.id,100000,DIRETOR),'canal_sem_credito','limite no ML');
  recusa(()=>boleto.lancar({revenda_id:b.ml.id, valor_centavos:1000, vencimento:'2027-01-10',
    numero:'1'},DIRETOR),'canal_sem_boleto','boleto no ML');
}},

{nome:'"Venda do ML" so existe no canal ML, e guarda so os digitos',
 executar({igual,recusa}){
  const b=cena();
  recusa(()=>pedido.criar({revenda_id:b.comum.id, ml_venda:'2000012345678901'},DIRETOR),
    'venda_ml_fora_do_canal','venda do ML numa revenda comum');
  const p=pedido.criar({revenda_id:b.ml.id, ml_venda:' 2000 0123 4567 8901 '},DIRETOR);
  igual(pedido.porId(p.id).ml.venda,'2000012345678901','sem os espacos do leitor');
  recusa(()=>pedido.editar(p.id,{ml_venda:'abc'},DIRETOR),'venda_ml_invalida','letras');
}},

{nome:'uma venda so pode estar num pedido de pe; o cancelado a solta',
 executar({igual,recusa}){
  cena();
  const a=pedidoMl('2000099990000001');
  const e=recusa(()=>pedidoMl('2000099990000001'),'venda_ml_repetida','a segunda');
  igual(/pedido/i.test(e.message||e.mensagem||''),true,'a recusa diz qual pedido ja tem a venda');
  pedido.cancelar(a.id,'cliente desistiu',DIRETOR);
  const c=pedidoMl('2000099990000001');
  igual(!!c.id,true,'cancelado o primeiro, a venda pode ir para outro pedido');
}},

{nome:'o pedido do ML nao envia sem a venda',
 executar({recusa}){
  const b=cena();
  const p=pedido.criar({revenda_id:b.ml.id, tipo:'pedido'},DIRETOR);
  item(p);
  recusa(()=>pedido.enviar(p.id,DIRETOR),'venda_ml_obrigatoria','sem a venda');
}},

{nome:'⚠️ o pedido do ML ENVIA SEM PRECO: valores vazios, nunca zero, e nenhum "falta lancar"',
 executar({igual}){
  cena();
  const p=pedidoMl('2000077770000001',2);
  const antes=pedido.porId(p.id);
  igual(antes.preco.sem_preco.length,0,'o rascunho do ML nao cobra preco');
  igual(antes.itens[0].valor_subtotal_centavos,null,'nem mostra preco no rascunho');
  const e=pedido.enviar(p.id,DIRETOR);
  igual(e.marco,'enviado','enviou');
  igual(e.numero>4272,true,'com numero');
  igual(e.preco.valor_total_centavos,null,'total vazio');
  igual(e.preco.valor_enviado_centavos,null,'o congelado vazio, e nao zero');
  igual(e.itens.every(i=>i.valor_subtotal_centavos==null&&i.valor_final_centavos==null),true,'pecas sem valor');
  igual(e.itens[0].linhas.length,0,'sem linhas de preco');
  igual(e.marcos.some(m=>/R\$/.test(m.detalhe||'')),false,'o marco do envio nao escreve R$');
  igual(e.sem_preco_canal,true,'o pedido diz que e sem preco por canal');
  const a=pedido.aprovar(p.id,DIRETOR);
  igual(a.marco,'aprovado','aprova sem preco');
}},

{nome:'a revenda comum continua com preco no envio',
 executar({igual}){
  const b=cena();
  const p=pedido.criar({revenda_id:b.comum.id, tipo:'pedido'},DIRETOR);
  item(p);
  const e=pedido.enviar(p.id,DIRETOR);
  igual(e.preco.valor_total_centavos>0,true,'com total');
  igual(!!e.sem_preco_canal,false,'nao e sem preco');
}},

{nome:'a conferencia com o PCP: sem porta, nao chegou, chegou, so avisa',
 executar({igual}){
  cena();
  vendas.ligar(null);
  const p=pedidoMl('2000055550000001');
  igual(pedido.porId(p.id).ml.situacao,'sem_consulta','sem a porta, nao sabe');
  const pdf={};
  vendas.ligar(n=>pdf[n]||null);
  igual(pedido.porId(p.id).ml.situacao,'nao_chegou','venda ainda nao chegou no PDF');
  pdf['2000055550000001']={venda:'2000055550000001', pack:null, sob_medida:true, persianas:2, comprador:'Ana Souza', nf:'9001'};
  const r=pedido.porId(p.id).ml;
  igual(r.situacao,'persianas_diferentes','a caixa tem 2 e o pedido 1: avisa');
  igual(r.persianas_venda,2,'quantas a venda tem');
  pdf['2000055550000001'].persianas=1;
  igual(pedido.porId(p.id).ml.situacao,'ok','bate');
  pdf['2000055550000001'].sob_medida=false;
  igual(pedido.porId(p.id).ml.situacao,'nao_sob_medida','venda que nao e sob medida: avisa');
  vendas.ligar(()=>{ throw new Error('caiu'); });
  igual(pedido.porId(p.id).ml.situacao,'sem_consulta','a porta que falha nao derruba a leitura');
  vendas.ligar(null);
}},

{nome:'o comprador vem do PDF para o cliente final, sem apagar o digitado',
 executar({igual}){
  const b=cena();
  vendas.ligar(n=>n==='2000044440000001'?{venda:n, sob_medida:true, persianas:1, comprador:'Bruno Lima'}:null);
  const p=pedido.criar({revenda_id:b.ml.id, ml_venda:'2000044440000001'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,'Bruno Lima','preenchido pelo PDF');
  const q=pedido.criar({revenda_id:b.ml.id, ml_venda:'2000044440000002', cliente_final:'Carla'},DIRETOR);
  vendas.ligar(n=>({venda:n, sob_medida:true, persianas:1, comprador:'Outro Nome'}));
  pedido.editar(q.id,{observacao:'x'},DIRETOR);
  igual(pedido.porId(q.id).cliente_final,'Carla','o digitado fica');
  vendas.ligar(null);
}},

{nome:'a pergunta da 201: qual pedido tem esta venda, e quantas persianas estao prontas',
 executar({igual}){
  cena();
  const p=pedidoMl('2000033330000001',2);
  pedido.enviar(p.id,DIRETOR);
  const r=pedido.daVendaMl(['999','2000033330000001']);
  igual(!!r,true,'acha pela venda ou pelo pack');
  igual(r.numero,pedido.porId(p.id).numero,'o numero do pedido');
  igual(r.persianas,2,'duas persianas');
  igual(r.prontas,0,'nenhuma pronta');
  igual(r.marco,'enviado','e em que passo esta');
  igual(pedido.daVendaMl(['123']),null,'venda sem pedido: nada');
  pedido.cancelar(p.id,'x',DIRETOR);
  igual(pedido.daVendaMl(['2000033330000001']),null,'o cancelado nao conta');
}},

{nome:'a etiqueta de producao leva a venda do ML',
 executar({igual}){
  cena();
  const p=pedidoMl('2000022220000123');
  pedido.enviar(p.id,DIRETOR);
  pedido.aprovar(p.id,DIRETOR);
  const ep=require('../dados/etiqueta_producao');
  const linhas=ep.componentes([p.id]);
  igual(Array.isArray(linhas)&&linhas.length>0,true,'ha etiquetas');
  igual(linhas[0].ml_venda,'2000022220000123','com a venda');
  const dom=require('../dominio/etiqueta_producao');
  const e=dom.paraImprimir({pedidos:[p.id]});
  const uma=(e.etiquetas||e)[0];
  igual(uma.venda_ml,'venda ML final 000123','no papel, os ultimos 6 digitos');
}},

{nome:'o quadro: o pedido do ML nao torna a soma da coluna um piso, e a coluna diz quantos',
 executar({igual}){
  const b=cena();
  const k=require('../dominio/kanban');
  const p=pedidoMl('2000011110000001');
  pedido.enviar(p.id,DIRETOR);
  const c=pedido.criar({revenda_id:b.comum.id, tipo:'pedido'},DIRETOR);
  item(c); pedido.enviar(c.id,DIRETOR);
  const q=k.quadro?k.quadro():k.montar();
  const col=q.colunas.find(x=>x.cartoes.some(y=>y.pedido_id===p.id));
  igual(!!col,true,'o pedido do ML esta no quadro');
  igual(col.sem_preco_canal>=1,true,'a coluna conta o do ML');
  igual(col.valor_piso,false,'e a soma nao vira piso por causa dele');
}},

/* ── ③ REVISAO (12/12/2026): os achados confirmados, cada um com o teste que
   reprova o defeito antes do conserto ── */

{nome:'③ a persiana pronta conta como pronta: o kit da ficha (sem etiqueta) nao segura a conta',
 executar({igual,db}){
  cena();
  const p=pedidoMl('2000088880000001');
  pedido.enviar(p.id,DIRETOR); pedido.aprovar(p.id,DIRETOR);
  db.prepare("UPDATE sm_pedido_componente SET terminado_em=datetime('now') WHERE gera_etiqueta=1 "+
    "AND item_id IN (SELECT id FROM sm_pedido_item WHERE pedido_id=?)").run(p.id);
  const r=pedido.daVendaMl(['2000088880000001']);
  igual(r.persianas,1,'uma persiana');
  igual(r.prontas,1,'e ela esta pronta (a mesma regua do faltamEmbalar)');
}},

{nome:'③ trocar a venda troca o comprador; apagar o cliente final de proposito nao volta',
 executar({igual}){
  const b=cena();
  const pdf={'2000012300000001':{venda:'2000012300000001', sob_medida:true, persianas:1, comprador:'Ana Errada'},
             '2000012300000002':{venda:'2000012300000002', sob_medida:true, persianas:1, comprador:'Bruno Certo'}};
  vendas.ligar(n=>pdf[n]||null);
  const p=pedido.criar({revenda_id:b.ml.id, ml_venda:'2000012300000001'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,'Ana Errada','veio da venda digitada');
  pedido.editar(p.id,{ml_venda:'2000012300000002'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,'Bruno Certo','a venda corrigida traz o comprador dela');
  pedido.editar(p.id,{cliente_final:''},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,null,'vazio de proposito apaga, e o PDF nao escreve de novo');
  pedido.editar(p.id,{ml_venda:'2000012300000099'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,null,'venda que nao chegou: o cliente final fica vazio, nao com o comprador antigo');
  vendas.ligar(null);
}},

{nome:'③ a venda e o pack da mesma caixa nao ficam em dois pedidos',
 executar({igual,recusa}){
  cena();
  const caixa={venda:'2000045600000001', pack:'2000015600000009', sob_medida:true, persianas:2, comprador:'Carla'};
  vendas.ligar(n=>(n===caixa.venda||n===caixa.pack)?caixa:null);
  const a=pedidoMl(caixa.pack,2);
  const e=recusa(()=>pedidoMl(caixa.venda),'venda_ml_repetida','a venda do mesmo pacote');
  igual(/pacote|pack/i.test(e.message||e.mensagem||''),true,'a recusa explica que e o mesmo pacote');
  pedido.cancelar(a.id,'x',DIRETOR);
  igual(!!pedidoMl(caixa.venda).id,true,'cancelado o primeiro, entra');
  vendas.ligar(null);
}},

{nome:'③ a 201 mostra o rascunho COMO rascunho, e o canal nao troca com rascunho que tem a venda',
 executar({igual,recusa}){
  const b=cena();
  const p=pedido.criar({revenda_id:b.ml.id, tipo:'pedido', ml_venda:'2000034500000001'},DIRETOR);
  item(p);
  igual(pedido.daVendaMl(['2000034500000001']).marco,'rascunho','o rascunho aparece COMO rascunho (a 201 o mostra em ambar, e nao "sem pedido")');
  pedido.enviar(p.id,DIRETOR);
  igual(!!pedido.daVendaMl(['2000034500000001']),true,'enviado, sim');
  // o canal nao troca com pedido de venda do ML de pe, nem em rascunho
  const r2=revendas.criar({razao_social:'ML 2', nome_fantasia:'ML 2', canal:'mercado_livre'},DIRETOR);
  pedido.criar({revenda_id:r2.id, ml_venda:'2000034500000002'},DIRETOR);
  recusa(()=>revendas.editar(r2.id,{canal:'revenda'},DIRETOR),'canal_com_pedido','rascunho com venda segura o canal');
}},

{nome:'③ a revenda do ML nao entra em "aprovados sem boleto"',
 executar({igual}){
  const b=cena();
  const p=pedidoMl('2000023400000001');
  pedido.enviar(p.id,DIRETOR); pedido.aprovar(p.id,DIRETOR);
  const d=require('../dados/boleto');
  const r=d.aprovadosSemBoleto(b.ml.id);
  igual(r.quantos,0,'o pedido do ML nao espera boleto');
}},

/* ── ③ REVISAO, rodada 3 ── */
{nome:'③ trocar a venda nao apaga o cliente final digitado a mao; troca so o que veio do PDF',
 executar({igual}){
  const b=cena();
  const pdf={'2000012400000001':{venda:'2000012400000001', sob_medida:true, persianas:1, comprador:'Ana Errada'},
             '2000012400000002':{venda:'2000012400000002', sob_medida:true, persianas:1, comprador:'Apelido ML'}};
  vendas.ligar(n=>pdf[n]||null);
  // a ordem da spec: o escritorio digita o comprador, depois a venda
  const p=pedido.criar({revenda_id:b.ml.id},DIRETOR);
  pedido.editar(p.id,{cliente_final:'Maria Digitada'},DIRETOR);
  pedido.editar(p.id,{ml_venda:'2000012400000099'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,'Maria Digitada','venda que nao chegou: o digitado fica');
  pedido.editar(p.id,{ml_venda:'2000012400000002'},DIRETOR);
  igual(pedido.porId(p.id).cliente_final,'Maria Digitada','venda que chegou: o digitado fica (a tela avisa a diferenca)');
  // o comprador que VEIO DO PDF acompanha a venda
  const q=pedido.criar({revenda_id:b.ml.id, ml_venda:'2000012400000001'},DIRETOR);
  igual(pedido.porId(q.id).cliente_final,'Ana Errada','veio do PDF');
  pedido.editar(q.id,{ml_venda:'2000012400000099'},DIRETOR);
  igual(pedido.porId(q.id).cliente_final,null,'o comprador da venda errada sai, e a venda nova ainda nao chegou');
  vendas.ligar(null);
}},

{nome:'③ o pedido enviado e depois cancelado continua segurando o canal da revenda',
 executar({recusa}){
  const b=cena();
  const t=revendas.tabelas()[0];
  const r=revendas.criar({razao_social:'R3', nome_fantasia:'R3', tabela_id:t.id},DIRETOR);
  revendas.definirVendedor(r.id,1,DIRETOR);
  const p=pedido.criar({revenda_id:r.id, tipo:'pedido'},DIRETOR);
  item(p); pedido.enviar(p.id,DIRETOR); pedido.cancelar(p.id,'x',DIRETOR);
  recusa(()=>revendas.editar(r.id,{canal:'mercado_livre'},DIRETOR),'canal_com_pedido','cancelado depois de enviado segura');
}}

];
