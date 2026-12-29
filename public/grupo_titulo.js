/* grupo_titulo.js — o NOME de cada grupo de coleta, como a 201 e a 102 o
 * escrevem, para a 101 Revisao e as bancadas (107, 108, 110). Quem divide e o
 * servidor (prioridade_dia.pedidoPorGrupo); aqui so se escreve. */
window.grupoTitulo = function(g){
  var e = function(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); };
  if(g.tipo === 'atrasada') return '⚠ Atrasada — o prazo do ML já passou';
  if(g.tipo === 'coleta') return '🟣 Coleta ' + e(g.inicio) + ' – ' + e(g.fim) + (g.passou ? ' · a janela passou' : (g.da_vez ? ' · a da vez' : ''));
  if(g.tipo === 'coleta_sem') return '🚚 Coleta sem horário marcado';
  if(g.tipo === 'agencia') return '🚗 Agência';
  if(g.tipo === 'proxima') return '📅 Próxima saída' + (g.rotulo ? ' — ' + e(g.rotulo) : '');
  return 'Hoje';
};
