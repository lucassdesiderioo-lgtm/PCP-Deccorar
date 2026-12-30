/* bancada_conferir.js — o botao e a janela "Conferir a bancada" da 101, o
 * carrinho da revisao (a 102 conta a mesa por SKU desde 30/12/2026:
 * bancada_contar.js). Spec
 * PRODUCAO-MAPA-E-MOTOR §15, 29/12/2026. A regra e do servidor
 * (bancada_conferencia.js); aqui so se bipa e se desenha.
 *
 *   window.CONFERIR = { local:'revisao'|'embalagem', ocupada:function(){…}, aoFechar:function(){…} }
 *   e um <button id="btConferir"> na barra da tela.
 *
 * A janela tem o campo de bipe DELA, visivel (§12: iPad), e enquanto esta aberta
 * o bipe nao chega a tela de baixo.
 */
(function(){
  var C = window.CONFERIR, API = '/api/bancada/' + C.local, S = null, MSG = null, FILA = Promise.resolve(), FIM = null, CANC = false, BOTAO = false, ult = '', ultEm = 0, tmr = null;
  var esc = function(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); };
  var box = document.createElement('div'); box.id = 'conferir'; box.hidden = true;
  box.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(20,28,38,.45);overflow:auto;padding:16px'   /* acima da barra de sessao, que tapava o Fechar */;
  /* ⚠️ O CAMPO DO BIPE E FIXO, E SO O CORPO SE REDESENHA (③ REVISAO): redesenhado,
     ele perdia o bipe que o leitor ainda estava escrevendo (§12). E ele existe
     tambem antes do "Comecar", para o bipe adiantado avisar em vez de sumir. */
  box.innerHTML = '<div role="dialog" aria-label="Conferir a bancada" style="background:#fff;border-radius:16px;max-width:760px;margin:0 auto;padding:0 18px 18px;color:#1b2430"><div style="position:sticky;top:-16px;z-index:1;background:#fff;border-radius:16px;padding:18px 0 8px"><div style="display:flex;gap:10px;align-items:center;justify-content:space-between"><h2 style="margin:0;font-size:22px">Conferir: ' + (C.local === 'revisao' ? 'carrinho da revisão' : 'mesa da Embalagem') + '</h2><button type="button" data-cf="fechar" style="min-height:48px;padding:0 18px;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;border:1px solid #c9d1db;background:#fff;color:#1b2430">Fechar</button></div><input id="cfScan" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" inputmode="text" placeholder="bipe aqui cada persiana" aria-label="Bipe a persiana" style="width:100%;box-sizing:border-box;margin-top:12px;padding:13px;font-size:17px;text-align:center;border:2px solid #b26a00;border-radius:12px"><div id="cfMsg" role="status"></div></div><div id="cfCorpo"></div></div>';
  document.body.appendChild(box);
  var scan = box.querySelector('#cfScan');
  function foco(){ if(document.activeElement !== scan) scan.focus({ preventScroll:true }); }
  var bt = document.getElementById('btConferir');
  window.conferindoBancada = function(){ return !box.hidden; };

  function som(bom){ try{ var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = bom ? 820 : 240; g.gain.value = .05; o.start(); setTimeout(function(){ o.stop(); a.close(); }, bom ? 100 : 220); }catch(e){} }
  function rotulo(){ var u = S && S.ultima, t = '';
    if(S && S.aberta) t = 'em andamento'; else if(S && S.aguardando) t = 'espera o Supervisor'; else if(u) t = u.dias ? 'última há ' + u.dias + (u.dias === 1 ? ' dia' : ' dias') : 'última hoje'; else if(S) t = 'nunca conferida';
    bt.innerHTML = 'Conferir a bancada<br><small style="font-weight:400">' + esc(t || ' ') + '</small>'; }
  /* Um pedido de cada vez, em FILA: com a rede lenta o bipe seguinte espera a vez
     dele, em vez de ser descartado e a peca ir ao Supervisor como nao achada. */
  function pedir(acao, corpo){ var p = FILA.then(function(){ return mandar(acao, corpo); }); FILA = p.then(function(){}, function(){}); return p; }
  async function mandar(acao, corpo){
    if(typeof corpo === 'function') corpo = corpo();   // calculado na vez dele, com o que o bipe anterior deixou
    var ctl = window.AbortController ? new AbortController() : null, p = setTimeout(function(){ if(ctl) ctl.abort(); }, 20000);
    try{ var r = await fetch(API + (acao ? '/' + acao : ''), acao ? { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(corpo || {}), signal:ctl ? ctl.signal : undefined } : { signal:ctl ? ctl.signal : undefined });
      var j = await r.json(), n = j && (j.situacao || j); if(n && !j.erro) S = n; return j; }
    catch(e){ return { erro:'Sem conexão. O bipe pode ter sido gravado: confira a lista antes de bipar de novo.' }; }
    finally{ clearTimeout(p); }
  }
  async function ler(){ var r = await pedir(''); if(r && !r.erro){ S = r; rotulo(); } return r; }

  var B = 'min-height:48px;padding:0 18px;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;';
  function desenhar(){
    var a = S && S.aberta, h = '';
    document.getElementById('cfMsg').innerHTML = !MSG ? '' : '<div style="margin-top:10px;padding:12px;border-radius:10px;font-size:17px;font-weight:700;background:' + (MSG.bom ? '#e7f5eb;color:#1e6b32' : '#fbe9e8;color:#c62828') + '">' + esc(MSG.t) + '</div>';
    if(!S) h += '<p>Não deu para carregar. Feche e tente de novo.</p>';
    else if(a){
      h += '<p style="font-size:17px">Achadas <b>' + a.achadas + '</b> de <b>' + a.na_lista + '</b>. Bipe tudo o que está aqui' + (C.local === 'embalagem' ? '; a peça sem número pode ser contada nos botões' : '') + '.</p>';
      if(a.series.length) h += '<div style="display:flex;flex-wrap:wrap;gap:6px">' + a.series.map(function(x){ return '<span style="padding:6px 10px;border-radius:8px;font-size:14px;' + (x.achada ? 'background:#e7f5eb;color:#1e6b32;font-weight:700' : x.saiu ? 'background:#eef1f5;color:#5a6472' : 'background:#fff;border:1px solid #c9d1db') + '">' + esc(x.rotulo) + (x.achada ? ' ✓' : x.saiu ? ' (já andou)' : '') + '</span>'; }).join('') + '</div>';
      if(a.antigas.length) h += '<h3 style="font-size:16px;margin:14px 0 6px">Peças sem número</h3>' + a.antigas.map(function(x){ return '<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #e3e8ee"><b style="flex:1;overflow-wrap:anywhere">' + esc(x.codigo) + '</b><button type="button" data-cf="menos" data-c="' + esc(x.codigo) + '" aria-label="tirar uma" style="' + B + 'border:1px solid #c9d1db;background:#fff"' + (x.contadas < 1 ? ' disabled' : '') + '>−</button><span style="min-width:74px;text-align:center"><b style="font-size:20px">' + x.contadas + '</b> de ' + x.lista + '</span><button type="button" data-cf="mais" data-c="' + esc(x.codigo) + '" aria-label="contar mais uma" style="' + B + 'border:1px solid #c9d1db;background:#fff"' + (x.contadas >= x.lista ? ' disabled' : '') + '>+</button></div>'; }).join('');
      if(a.fora.length) h += '<h3 style="font-size:16px;margin:14px 0 6px;color:#c62828">Estavam aqui e não estão na lista</h3>' + a.fora.map(function(x){ return '<div style="font-size:15px">' + esc(x.texto) + '</div>'; }).join('');
      h += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"><button type="button" data-cf="terminar" style="' + B + 'border:0;background:#1e6b32;color:#fff">Terminei de bipar</button><button type="button" data-cf="cancelar" style="' + B + 'border:1px solid #c62828;background:#fff;color:#c62828">' + (CANC ? 'Toque de novo para cancelar' : 'Cancelar a conferência') + '</button></div>';
    } else {
      if(FIM != null) h += '<p style="font-size:18px;font-weight:700">' + (FIM ? FIM + (FIM === 1 ? ' peça não foi achada' : ' peças não foram achadas') + '. O Supervisor confirma na 401 Planejamento, aba Etiquetas da produção; até lá a lista não muda.' : 'Tudo o que está na lista foi achado ✓') + '</p>';
      else if(S.aguardando) h += '<p style="font-size:17px">A última conferência espera o Supervisor confirmar o que não foi achado (401 Planejamento, aba Etiquetas da produção).</p>';
      else h += '<p style="font-size:17px">A lista tem <b>' + S.na_lista + '</b> ' + (S.na_lista === 1 ? 'peça' : 'peças') + '. Bipe tudo o que está na bancada de verdade: o que não for achado vai para o Supervisor tirar da lista.</p>' + (S.na_lista ? '<button type="button" data-cf="iniciar" style="' + B + 'border:0;background:#1e6b32;color:#fff">Começar</button>' : '');
    }
    document.getElementById('cfCorpo').innerHTML = h; foco();
  }
  function processa(){
    var v = scan.value.trim().toUpperCase(); scan.value = ''; clearTimeout(tmr);
    if(!v) return; var t = Date.now(); if(v === ult && t - ultEm < 700) return; ult = v; ultEm = t;
    if(!S || !S.aberta){ MSG = { t:S && !S.aguardando && FIM == null ? 'O bipe de ' + v + ' não contou: toque em Começar antes de bipar.' : 'O bipe de ' + v + ' não contou: não há conferência aberta.' }; som(false); desenhar(); return; }
    CANC = false;
    pedir('bipar', { codigo:v }).then(function(r){ if(!r) return; if(r.erro){ MSG = { t:r.erro }; som(false); } else { MSG = { t:r.msg, bom:r.bom }; S = r.situacao; som(r.bom); } desenhar(); });
  }
  box.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.target.id === 'cfScan' && (e.key === 'Enter' || e.key === 'Tab')){ e.preventDefault(); processa(); } });
  box.addEventListener('input', function(e){ e.stopPropagation(); if(e.target.id === 'cfScan'){ clearTimeout(tmr); tmr = setTimeout(processa, 400); } });
  function fechar(){ box.hidden = true; scan.value = ''; clearTimeout(tmr); scan.blur(); MSG = null; FIM = null; CANC = false; if(C.aoFechar) C.aoFechar(); ler(); }
  box.addEventListener('click', async function(e){
    e.stopPropagation();
    var b = e.target.closest('[data-cf]'), r;
    if(!b){ foco(); return; }
    var k = b.getAttribute('data-cf');
    if(k === 'fechar') return fechar();
    if(k === 'cancelar' && !CANC){ CANC = true; MSG = { t:'O que foi bipado nesta conferência se perde. Toque de novo em Cancelar para confirmar.' }; return desenhar(); }
    CANC = false; if(BOTAO) return; BOTAO = true;
    if(k === 'mais' || k === 'menos') r = await pedir('contar', function(){ var c = b.getAttribute('data-c'), x = ((S && S.aberta && S.aberta.antigas) || []).filter(function(y){ return y.codigo === c; })[0] || { contadas:0, lista:0 }; return { codigo:c, quantidade:Math.max(0, Math.min(x.lista, x.contadas + (k === 'mais' ? 1 : -1))) }; });
    else r = await pedir(k);
    BOTAO = false;
    if(r.erro){ MSG = { t:r.erro }; som(false); }
    else { MSG = null; som(true); if(k === 'terminar'){ FIM = r.faltando; S = r.situacao; } else S = r; }
    rotulo(); desenhar();
  });
  bt.addEventListener('click', async function(){
    if(C.ocupada && C.ocupada()){ som(false); return; }
    var r = await ler(); if(!r || r.erro) S = null;
    box.hidden = false; MSG = r && r.erro ? { t:r.erro } : null; FIM = null; desenhar();
  });
  ler();
})();
