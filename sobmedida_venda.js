/* A VENDA SOB MEDIDA DO MERCADO LIVRE, NOS DOIS SENTIDOS — spec
 * SOBMEDIDA-VENDA-ML, fase 1 (12/12/2026).
 *
 * O pedido do sob medida (no `tecido.db`) guarda o numero da venda do ML. O
 * volume dessa venda mora aqui, na tabela `lote`. As duas perguntas atravessam
 * por porta, como as outras do sob medida (`sobmedida_almox.js`,
 * `sobmedida_pendencias.js`):
 *
 *   ida    o sob medida pergunta: esta venda ja chegou no PDF? e sob medida?
 *          quantas persianas? quem comprou?            → `consultar(db, numero)`
 *   volta  a 201 pergunta: que pedido do sob medida tem esta venda, e quantas
 *          persianas estao prontas?                    → `pedidoDoVolume(lote)`
 *
 * ⚠️ NADA AQUI TRAVA (fase 1). Quem nao responde diz que nao respondeu, e a
 * 201 imprime como sempre. A trava e a fase 2.
 *
 * ⚠️ O NUMERO SE COMPARA SO PELOS DIGITOS. O pdf.js pica o numero com espacos
 * (§12 do CLAUDE.md), e o pack e a venda sao achados como no cancelamento: a
 * venda OU o pack.
 */
const digitos = v => String(v == null ? '' : v).replace(/\D/g, '');

/* A ida: o volume (ou os volumes, no pacote) da venda, fora o teste e o
   cancelado. Persiana e PECA (R-VOL-02): `lote_item` soma o `qtd` de cada SKU,
   e sem `lote_item` a caixa e uma persiana. Conta-se so a peca sob medida — no
   pacote misto, a de medida padrao continua pelo bipe do SKU. */
function consultar(db, numero){
  const n = digitos(numero);
  if(n.length < 6) return null;
  const vols = db.prepare(`SELECT id, codigo, buyer, nf, venda, packId FROM lote
    WHERE (venda=? OR packId=?)
      AND COALESCE(teste,0)=0 AND estagio<>'cancelado'`).all(n, n);
  if(!vols.length) return null;
  const sobMedida = db.prepare(`SELECT COALESCE(m.sob_medida,0) sm FROM skus s
    LEFT JOIN modelo m ON m.id=s.modelo_id WHERE s.codigo=UPPER(?)`);
  const ehSm = cod => { const r = sobMedida.get(String(cod || '')); return !!(r && r.sm); };
  const itens = db.prepare('SELECT codigo, qtd FROM lote_item WHERE lote_id=?');
  let persianas = 0, algumaSm = false;
  for(const v of vols){
    const li = itens.all(v.id);
    const pecas = li.length ? li : [{ codigo:v.codigo, qtd:1 }];
    for(const p of pecas) if(ehSm(p.codigo)){ algumaSm = true; persianas += Number(p.qtd) || 1; }
  }
  const v = vols[0];
  return { venda:v.venda || null, pack:v.packId || null, sob_medida:algumaSm,
    persianas, comprador:v.buyer || null, nf:v.nf || null };
}

let porta = null;
const ligar = fn => { porta = (typeof fn === 'function') ? fn : null; };
const ligada = () => !!porta;

/* A volta: o pedido ligado ao volume, ou o motivo de nao haver. Nunca estoura. */
function pedidoDoVolume(lote, db){
  if(!lote) return null;
  if(!porta) return { situacao:'sem_consulta' };
  /* A etiqueta so com "Envio:" (R-PDF-11) nao tem venda nem pack: nao ha o que
     procurar, e a frase nao pode mandar "lancar com o numero da venda". */
  const ns = [digitos(lote.venda), digitos(lote.packId)].filter(x => x.length >= 6);
  if(!ns.length) return { situacao:'sem_numero' };
  try{
    const p = porta(ns);
    if(!p) return { situacao:'sem_pedido' };
    /* quantas persianas sob medida a CAIXA tem, para a 201 dizer quando o pedido
       tem outro numero (③ REVISAO) */
    let caixa = null;
    if(db) try{ const c = consultar(db, ns[0]); caixa = c ? c.persianas : null; }catch(e){ caixa = null; }
    return Object.assign({ situacao:'ligado', persianas_caixa:caixa }, p);
  }catch(e){
    console.error('[sobmedida] a porta do pedido da venda do ML falhou:', e && e.message);
    return { situacao:'sem_consulta' };
  }
}

module.exports = { consultar, ligar, ligada, pedidoDoVolume, digitos };
