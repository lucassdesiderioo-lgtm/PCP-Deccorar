// A PORTA POR ONDE O SOB MEDIDA PERGUNTA AO PCP PELA VENDA DO MERCADO LIVRE —
// spec SOBMEDIDA-VENDA-ML, fase 1 (12/12/2026).
//
// O pedido do canal Mercado Livre guarda o numero da venda (ou do pack). O
// volume dessa venda mora no `dados.db` (a tabela `lote`), que este modulo nao
// enxerga e nao deve enxergar: a juncao com o PCP e de PORTA (o `montar.js`),
// como a das pessoas e a dos materiais.
//
// A porta recebe o numero (so digitos) e devolve, quando o PDF ja trouxe a
// venda, { venda, pack, sob_medida, persianas, comprador, nf } — e null quando
// a venda ainda nao chegou.
//
// ⚠️ A CONFERENCIA SO AVISA, E A PORTA QUE FALHA NAO DERRUBA NADA. Ao
// contrario da porta dos materiais (que recusa), aqui a resposta e so um
// aviso na tela do pedido: o PDF pode chegar antes ou depois da peca (decisao
// do dono, 12/12/2026), e travar o pedido por um PDF que nao chegou seria a
// armadilha #6. Sem porta, ou com a porta quebrando, a situacao e
// "sem_consulta" — dita, e nunca confundida com "nao chegou".
let porta=null;

const ligar=fn=>{ porta=(typeof fn==='function')?fn:null; };
const ligada=()=>!!porta;

/* Devolve { ok:true, venda:<objeto ou null> } quando a pergunta foi feita, e
   { ok:false } quando nao deu para perguntar. */
function consultar(numero){
  if(!porta||!numero) return {ok:false};
  try{
    const v=porta(String(numero));
    return {ok:true, venda:v||null};
  }catch(e){
    console.error('[sobmedida] a porta da venda do ML falhou:',e&&e.message);
    return {ok:false};
  }
}

module.exports={ligar,ligada,consultar};
