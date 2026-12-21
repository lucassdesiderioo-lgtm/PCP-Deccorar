/* O QUE A ETIQUETA DO ML TRAZ E O LEITOR NAO CONSEGUIU LER
 * (spec AVISO-ETIQUETA-DIFERENTE, fase 1, 21/12/2026).
 *
 * Em 01/12/2026 o ML passou a escrever o mes do "Despachar:" em ingles
 * ("segunda 21/dec"), e a data de toda venda de dezembro entrou vazia por 20
 * dias sem nada na tela acusar. Este modulo e o DONO UNICO de "que campo desta
 * etiqueta nao se leu": o parse.js pergunta etiqueta a etiqueta, e o upload
 * grava a pendencia pelo resumo daqui. Ninguem mais decide o que e falha.
 *
 * Os seis campos (D1 do dono). A "linha nova nunca vista" e a fase 2.
 *
 * ⚠️ NADA AQUI TRAVA (D6) e nada muda o que o leitor le: so conta.
 * ⚠️ O TEXTO DE EXEMPLO E SO O QUE O ML ESCREVEU NA LINHA DO DESPACHO, ou uma
 *    frase fixa. Nome, endereco e cidade de cliente nunca entram: o exemplo
 *    vai para a pendencia, que todo nivel Admin le.
 */
const CAMPOS = {
  despacho:   'data de despacho',
  modalidade: 'modalidade (coleta ou agência)',
  nf:         'nota fiscal (NF)',
  comprador:  'comprador',
  cidade:     'cidade de destino',
  chave:      'Pack ID, Venda e Envio',
};
const ORDEM = Object.keys(CAMPOS);

/* A etiqueta "Etiqueta válida para envíos" (04/11/2026) nao tem rota nem
   endereco, por formato: sem cidade ali e o normal, e avisar todo dia seria a
   trava que dispara no caso normal (#6), so que em forma de aviso. */
const RE_FORMATO_ENVIOS = /Etiqueta\s+v[áa]lida\s+para\s+env[íi]os/i;

/* e: { texto, despachoLinha, despacharEm, modalidade, nf, buyer, city,
        packId, venda, envio } — o que o parse.js leu desta etiqueta. */
function falhasDaEtiqueta(e){
  const f = [];
  const texto = String(e.texto || '');
  const linha = e.despachoLinha || null;
  if(linha && !e.despacharEm) f.push({ campo:'despacho', texto:linha });
  if(!e.modalidade || e.modalidade === 'desconhecida')
    f.push({ campo:'modalidade', texto: linha || '(sem a linha "Despachar:")' });
  /* A nota da pagina seguinte que a R-CONF-07 recusou existe: a caixa ja fica
     retida em Bloqueados com o motivo certo, e o ML nao mudou nada. */
  if(!e.nf && !e.notaRecusada) f.push({ campo:'nf', texto:'(sem "NF:" e sem a nota na página seguinte)' });
  if(!e.buyer) f.push({ campo:'comprador', texto:'(sem nome)' });
  if(!e.city && !RE_FORMATO_ENVIOS.test(texto)) f.push({ campo:'cidade', texto:'(sem "Cidade de destino")' });
  if(!e.packId && !e.venda && !e.envio) f.push({ campo:'chave', texto:'(sem Pack ID, Venda e Envio)' });
  return f;
}

/* Junta as falhas de um PDF: por campo, quantas etiquetas e ate 3 textos
   diferentes. `total` e quantas etiquetas o PDF trouxe. */
function resumir(listas, total){
  const por = {};
  (listas || []).forEach(fs => (fs || []).forEach(x => {
    const c = por[x.campo] || (por[x.campo] = { campo:x.campo, nome:CAMPOS[x.campo], n:0, exemplos:[] });
    c.n++;
    if(c.exemplos.length < 3 && c.exemplos.indexOf(x.texto) < 0) c.exemplos.push(x.texto);
  }));
  return ORDEM.filter(k => por[k]).map(k => Object.assign(por[k], { total: total || 0 }));
}

/* A frase do aviso, uma so para a 103 e para a pendencia. */
function frase(r){
  const q = 'Em ' + r.n + ' de ' + r.total + ' etiqueta' + (r.total === 1 ? '' : 's');
  return q + ' não consegui ler: ' + r.nome + '. O que está escrito: ' +
    r.exemplos.map(t => '"' + t + '"').join(', ') + '. A etiqueta do Mercado Livre pode ter mudado.';
}

module.exports = { CAMPOS, ORDEM, falhasDaEtiqueta, resumir, frase };
