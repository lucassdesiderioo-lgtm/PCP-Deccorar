/* bancada_contar.js — o botao e a janela "Contar a bancada" da 102 (spec
 * CONTAGEM-DA-BANCADA, 30/12/2026, R-BAN-04). A regra e do servidor
 * (contagem_bancada.js); aqui so se digita, se bipa e se desenha.
 *
 *   window.CONTAR = { ocupada:function(){…}, aoFechar:function(){…} }
 *   e um <button id="btConferir"> na barra da tela.
 *
 * ⚠️ A CONTAGEM E CEGA: o servidor nao manda o numero do sistema.
 * ⚠️ A LISTA NAO SE REDESENHA A CADA NUMERO (§12): a gravacao mexe so na linha
 *    dela, e o que se digita na outra nao se perde.
 * ⚠️ O FUNDO E QUASE OPACO: os cartoes da 102, atras, dizem quantas ha na lista.
 * ⚠️ O FOCO SEMPRE VOLTA AO BIPE (§12): com ele no botao +, o Enter do leitor
 *    apertava o + e o bipe sumia.
 * ⚠️ BIPE NO CAMPO DA QUANTIDADE NAO VIRA NUMERO: com letra ou com mais de 3
 *    digitos, ele e tratado como bipe e a quantidade de antes volta.
 */
(function(){
  var C = window.CONTAR, API = '/api/bancada/embalagem/contagem', S = null, MSG = null, FILA = Promise.resolve(), CANC = false, BRANCOS = null, FIM = null, OCUP = false, ult = '', ultEm = 0, tmr = null;
  var esc = function(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); };
  var B = 'min-height:48px;padding:0 18px;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;', V = B + 'border:0;background:#1e6b32;color:#fff', G = B + 'border:1px solid #c9d1db;background:#fff;color:#1b2430';
  var box = document.createElement('div'); box.id = 'contar'; box.hidden = true;
  box.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(20,28,38,.96);overflow:auto;padding:16px';
  box.innerHTML = '<div role="dialog" aria-label="Contar a bancada" style="background:#fff;border-radius:16px;max-width:820px;margin:0 auto;padding:0 18px 18px;color:#1b2430"><div style="position:sticky;top:-16px;z-index:1;background:#fff;border-radius:16px;padding:18px 0 8px"><div style="display:flex;gap:10px;align-items:center;justify-content:space-between"><h2 style="margin:0;font-size:22px">Contar a mesa da Embalagem</h2><button type="button" data-ct="fechar" style="' + G + '">Fechar</button></div><input id="ctScan" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" inputmode="text" placeholder="bipe ou procure o SKU" aria-label="Bipe ou procure o SKU" style="width:100%;box-sizing:border-box;margin-top:12px;padding:13px;font-size:17px;text-align:center;border:2px solid #b26a00;border-radius:12px"><div id="ctMsg" role="status"></div></div><div id="ctCorpo"></div></div>';
  document.body.appendChild(box);
  var scan = box.querySelector('#ctScan'), corpo = box.querySelector('#ctCorpo'), bt = document.getElementById('btConferir');
  window.conferindoBancada = function(){ return !box.hidden; };
  function foco(){ if(document.activeElement !== scan) scan.focus({ preventScroll:true }); }
  function som(bom){ try{ var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = bom ? 820 : 240; g.gain.value = .05; o.start(); setTimeout(function(){ o.stop(); a.close(); }, bom ? 100 : 220); }catch(e){} }
  function rotulo(){ var u = S && S.ultima, t = ' ';
    if(S && S.aberta) t = S.aberta.parcial ? 'recontar ' + S.aberta.itens.length + (S.aberta.itens.length === 1 ? ' SKU' : ' SKUs') : 'em andamento';
    else if(S && S.aguardando) t = 'espera aprovação'; else if(u) t = u.dias ? 'última há ' + u.dias + (u.dias === 1 ? ' dia' : ' dias') : 'última hoje'; else if(S) t = 'nunca contada';
    bt.innerHTML = 'Contar a bancada<br><small style="font-weight:400' + (S && S.aberta && S.aberta.parcial ? ';color:#c62828' : '') + '">' + esc(t) + '</small>'; }
  function pedir(acao, dados){ var p = FILA.then(function(){ return mandar(acao, dados); }); FILA = p.then(function(){}, function(){}); return p; }
  async function mandar(acao, dados){
    var ctl = window.AbortController ? new AbortController() : null, p = setTimeout(function(){ if(ctl) ctl.abort(); }, 20000), sg = ctl ? ctl.signal : undefined;
    try{ var r = await fetch(API + (acao ? '/' + acao : ''), acao ? { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(dados || {}), signal:sg } : { signal:sg });
      var j = await r.json(); if(j && !j.erro) S = j.situacao || j; return j; }
    catch(e){ return { erro:'Sem conexão: o último número pode não ter sido gravado. Feche, abra de novo e confira.' }; }
    finally{ clearTimeout(p); }
  }
  async function ler(){ var r = await pedir(''); rotulo(); return r; }
  function msg(){ box.querySelector('#ctMsg').innerHTML = !MSG ? '' : '<div style="margin-top:10px;padding:12px;border-radius:10px;font-size:17px;font-weight:700;background:' + (MSG.bom ? '#e7f5eb;color:#1e6b32' : '#fbe9e8;color:#c62828') + '">' + esc(MSG.t) + '</div>'; }
  function diz(t, bom){ MSG = { t:t, bom:bom }; som(!!bom); msg(); }
  var metros = function(x){ return x.largura_cm ? (x.largura_cm / 100).toFixed(2).replace('.', ',') + ' × ' + ((x.altura_cm || 0) / 100).toFixed(2).replace('.', ',') : ''; };
  /* o leitor tira espaco e hifen, e o codigo do SKU e livre (§7) */
  var so = function(t){ return String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var achar = function(c){ var l = (S && S.aberta && S.aberta.itens) || [], e = l.filter(function(i){ return i.codigo.toUpperCase() === c; })[0], n = e ? [] : l.filter(function(i){ return so(i.codigo) === so(c); }); return e || (n.length === 1 ? n[0] : undefined); };
  /* PEND: gravacoes no caminho; FALHOU: o numero que esta na tela e o servidor nao tem. */
  var PEND = {}, FALHOU = {};
  function porContar(){ var i = S.aberta.itens, n = i.filter(function(x){ return x.contado != null; }).length; return n + ' de ' + i.length + ' SKUs contados'; }
  function linha(x){
    var c = esc(x.codigo), nome = [metros(x), x.cor || x.descricao].filter(Boolean).join(' · ');
    return '<div data-linha="' + c + '" style="padding:8px 6px;border-top:1px solid #e3e8ee;border-radius:8px"><div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><b style="font-size:18px">' + esc(nome || x.codigo) + '</b><div style="font-size:14px;color:#5a6472;overflow-wrap:anywhere">' + c + '</div></div>'
      + '<button type="button" data-ct="menos" data-c="' + c + '" aria-label="tirar uma de ' + c + '" style="' + G + '">−</button><input data-q="' + c + '" value="' + (x.contado == null ? '' : x.contado) + '" inputmode="numeric" autocomplete="off" aria-label="quantidade de ' + c + '" placeholder="—" style="width:76px;min-height:48px;box-sizing:border-box;text-align:center;font-size:22px;font-weight:700;border:2px solid #c9d1db;border-radius:10px"><button type="button" data-ct="mais" data-c="' + c + '" aria-label="contar mais uma de ' + c + '" style="' + G + '">+</button></div>'
      + '<div data-extra>' + extra(x) + '</div></div>'; }
  function extra(x){
    var h = x.aviso ? '<div style="margin-top:6px;padding:8px 10px;border-radius:8px;background:#fff4e0;color:#8a5200;font-weight:700">' + esc(x.aviso) + '</div>' : '';
    if(x.pede_bipe || x.bipado) h += '<div style="margin-top:6px;padding:10px;border-radius:8px;background:#fff4e0"><b>' + (x.bipado ? 'Numeradas bipadas ✓' : 'Não bateu. Bipe aqui em cima cada persiana numerada deste SKU que está na mesa.') + '</b><div style="margin:6px 0">' + (x.bipadas.length ? x.bipadas.map(function(r){ return '<span style="display:inline-block;margin:2px 4px 2px 0;padding:4px 8px;border-radius:8px;background:#fff">' + esc(r) + '</span>'; }).join('') : 'Nenhuma bipada.') + '</div>'
      + (x.bipado ? '' : '<button type="button" data-ct="bipadas" data-c="' + esc(x.codigo) + '" style="' + G + '">' + (x.sem_numero ? 'Pronto: ' + (x.sem_numero === 1 ? 'há 1 SEM número' : 'há ' + x.sem_numero + ' SEM número') : 'Bipei todas') + '</button>') + '</div>';
    return h; }
  function desenhar(){
    var a = S && S.aberta, h = ''; msg();
    if(!S) h = '<p>Não deu para carregar. Feche e tente de novo.</p>';
    else if(a){
      h = '<p style="font-size:16px;margin:6px 0 10px">Digite quantas há <b>na mesa, esperando embalar</b>, contando junto a que alguém está embalando agora. Não conte a que já foi embalada nem a que espera a Revisão. <b id="ctConta">' + porContar() + '</b></p>'
        + '<div id="ctLinhas">' + a.itens.map(linha).join('') + '</div><p id="ctNada" hidden>Nenhum SKU com esse texto.</p>'
        + (BRANCOS ? '<div style="margin-top:14px;padding:12px;border-radius:10px;background:#fff4e0"><b>' + (BRANCOS.length === 1 ? '1 SKU ficou em branco e conta como zero:' : BRANCOS.length + ' SKUs ficaram em branco e contam como zero:') + '</b><div style="margin:6px 0;overflow-wrap:anywhere">' + esc(BRANCOS.join(', ')) + '</div><button type="button" data-ct="zeros" style="' + V + '">Sim, não há nenhuma na mesa</button> <button type="button" data-ct="voltar" style="' + G + '">Voltar e contar</button></div>'
          : '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"><button type="button" data-ct="terminar" style="' + V + '">Terminei de contar</button><button type="button" data-ct="cancelar" style="' + B + 'border:1px solid #c62828;background:#fff;color:#c62828">' + (CANC ? 'Toque de novo para cancelar' : 'Cancelar a contagem') + '</button></div>');
    } else {
      if(FIM != null) h += '<p style="font-size:18px;font-weight:700">' + (FIM ? (FIM === 1 ? '1 SKU não bateu' : FIM + ' SKUs não bateram') + '. O Supervisor ou o Admin aprova na 401 Planejamento, aba Etiquetas da produção; até lá a lista não muda.' : 'Tudo bateu com a lista ✓') + '</p>';
      else h += (S.aguardando ? '<p style="font-size:17px">A última contagem ainda espera aprovação (401 Planejamento, aba Etiquetas da produção). Se contar de novo, a contagem nova vale no lugar dela.</p>' : '')
        + '<p style="font-size:17px">Aparecem todos os SKUs. Digite quantas persianas de cada um estão na mesa, esperando embalar. O que não bater vai para aprovação.</p><button type="button" data-ct="iniciar" style="' + V + '">Começar a contar</button>';
    }
    corpo.innerHTML = h; filtrar();
  }
  /* So a linha que mudou: o resto da lista, e o que se digita nela, nao se toca. */
  function acertar(c){
    var x = achar(c), l = corpo.querySelector('[data-linha="' + CSS.escape(x.codigo) + '"]'); if(!l) return;
    var q = l.querySelector('[data-q]'); if(!PEND[x.codigo] && (document.activeElement !== q || q.value === '')) q.value = x.contado == null ? '' : x.contado;
    q.style.borderColor = '#c9d1db'; l.querySelector('[data-extra]').innerHTML = extra(x);
    var n = document.getElementById('ctConta'); if(n) n.textContent = porContar();
  }
  function filtrar(){
    var t = scan.value.trim().toUpperCase().replace(/,/g, '.'), vis = 0, a = S && S.aberta; if(!a) return;
    a.itens.forEach(function(x){ var l = corpo.querySelector('[data-linha="' + CSS.escape(x.codigo) + '"]'); if(!l) return;
      var tudo = (x.codigo + ' ' + x.cor + ' ' + x.descricao + ' ' + metros(x)).toUpperCase().replace(/,/g, '.'), v = !t || t.split(/\s+/).every(function(p){ return tudo.indexOf(p) >= 0; });
      l.style.display = v ? '' : 'none'; if(v) vis++; });
    var nd = document.getElementById('ctNada'); if(nd) nd.hidden = vis > 0;
  }
  /* Seguiu contando: desistiu de cancelar. */
  function desarmar(){ if(!CANC) return; CANC = false; var b = corpo.querySelector('[data-ct=cancelar]'); if(b) b.textContent = 'Cancelar a contagem'; }
  function gravar(c, n){
    var x = achar(c); if(!x) return; desarmar();
    var k = x.codigo; x.contado = n; PEND[k] = (PEND[k] || 0) + 1;
    return pedir('contar', { codigo:k, quantidade:n }).then(function(r){
      PEND[k]--; if(r.erro) FALHOU[k] = 1; else delete FALHOU[k];
      if(r.erro && /Nenhuma contagem aberta/.test(r.erro)){ FALHOU = {}; S.aberta = null; rotulo(); desenhar(); diz('Esta contagem foi terminada ou cancelada em outro aparelho.'); foco(); return false; }
      if(r.erro){ diz(x.codigo + ': ' + r.erro); var q = corpo.querySelector('[data-q="' + CSS.escape(x.codigo) + '"]'); if(q) q.style.borderColor = '#c62828'; return false; }
      acertar(c); return true; });
  }
  function conhece(v){ return !!(achar(v) || (window.codigoSerie && window.codigoSerie.eh(v))); }
  /* O que saiu do campo da quantidade. Devolve o bipe, se era um. */
  function sair(q){
    var c = q.getAttribute('data-q').toUpperCase(), x = achar(c), v = q.value.trim(); if(!x) return null;
    if(/[A-Za-z]/.test(v) || v.replace(/\D/g, '').length > 3){
      /* Digitou "3" e ja bipou o proximo: "3BK150150BEGE" (③ REVISAO). O numero se
         grava e o bipe segue; o que nao se entende avisa, em vez de sumir. */
      var u = v.toUpperCase(), m = conhece(u) ? null : [1, 2, 3].map(function(n){ return [u.slice(0, n), u.slice(n)]; }).filter(function(y){ return /^\d+$/.test(y[0]) && conhece(y[1]); })[0];
      if(m){ q.value = +m[0]; if(+m[0] !== x.contado) gravar(c, +m[0]); return m[1]; }
      q.value = x.contado == null ? '' : x.contado;
      if(!conhece(u)){ diz('Não entendi "' + v + '" em ' + x.codigo + ': a quantidade NÃO mudou. Digite de novo.'); return null; }
      return v; }
    if(v === ''){ q.value = x.contado == null ? '' : x.contado; return null; }
    if(!/^\d+$/.test(v)){ q.style.borderColor = '#c62828'; FALHOU[x.codigo] = 1; diz('A quantidade de ' + x.codigo + ' tem que ser um número inteiro.'); return null; }
    if(+v !== x.contado || FALHOU[x.codigo]){ MSG = null; msg(); gravar(c, +v); }
    return null;
  }
  function processa(v, soExato){
    v = v.trim().toUpperCase(); clearTimeout(tmr); if(!v) return;
    var serie = window.codigoSerie && window.codigoSerie.eh(v), x = achar(v);
    /* A busca que ficou no campo colou no bipe seguinte: "cinzaBK150150BEGE". */
    if(!serie && !x && S && S.aberta){
      var ps = v.match(/PS\d{8}$/), fim = S.aberta.itens.filter(function(i){ return so(v).slice(-so(i.codigo).length) === so(i.codigo); }).sort(function(a, b){ return b.codigo.length - a.codigo.length; })[0];
      if(ps){ v = ps[0]; serie = true; } else if(fim){ v = fim.codigo.toUpperCase(); x = fim; }
    }
    if(!serie && !x){
      if(!soExato && S && S.aberta){ filtrar(); if(!document.getElementById('ctNada').hidden) diz('Não achei "' + v + '" nesta contagem.'); scan.select(); }
      return; }
    scan.value = ''; filtrar();
    var t = Date.now(); if(serie && v === ult && t - ultEm < 700) return; ult = v; ultEm = t; desarmar();
    if(!S || !S.aberta) return diz('O bipe não contou: toque em Começar a contar.');
    if(x){ var l = corpo.querySelector('[data-linha="' + CSS.escape(x.codigo) + '"]'), q = l.querySelector('[data-q]'); l.scrollIntoView({ block:'center' }); q.focus({ preventScroll:true }); q.select(); MSG = { t:x.codigo + ': digite quantas há na mesa.', bom:true }; msg(); som(true); return; }
    pedir('bipar', { codigo:v }).then(function(r){ if(r.erro) return diz(r.erro); diz(r.msg, r.bom); if(achar(String(r.codigo || '').toUpperCase())) acertar(String(r.codigo).toUpperCase()); });
  }
  box.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key !== 'Enter' && e.key !== 'Tab') return;
    if(e.target === scan){ e.preventDefault(); processa(scan.value); }
    else if(e.target.hasAttribute('data-q')){ if(e.key === 'Enter') e.preventDefault(); var b = sair(e.target); if(b){ e.preventDefault(); foco(); processa(b); } else if(e.key === 'Enter') foco(); } });
  box.addEventListener('input', function(e){ e.stopPropagation(); if(e.target !== scan) return; filtrar(); clearTimeout(tmr); tmr = setTimeout(function(){ processa(scan.value, true); }, 400); });
  box.addEventListener('focusin', function(e){ if(e.target.hasAttribute('data-q')) e.target.select(); });
  box.addEventListener('focusout', function(e){ if(e.target.hasAttribute('data-q')){ var b = sair(e.target); if(b) processa(b); } });
  function fechar(){ scan.value = ''; clearTimeout(tmr); if(document.activeElement && box.contains(document.activeElement)) document.activeElement.blur(); box.hidden = true; MSG = null; FIM = null; CANC = false; BRANCOS = null; FALHOU = {}; if(C.aoFechar) C.aoFechar(); ler(); }
  box.addEventListener('click', async function(e){
    e.stopPropagation();
    var b = e.target.closest('[data-ct]'), r, fo = document.activeElement; if(!b){ if(!e.target.closest('input')) foco(); return; }
    /* No iPad o toque num botao pode nao tirar o foco do campo: o ultimo numero se grava aqui. */
    if(fo && fo.hasAttribute('data-q')){ var bp = sair(fo); if(bp) processa(bp); }
    var k = b.getAttribute('data-ct'), c = (b.getAttribute('data-c') || '').toUpperCase();
    if(k === 'fechar') return fechar();
    if(k === 'mais' || k === 'menos'){ var x = achar(c); if(!x) return; var cq = corpo.querySelector('[data-q="' + CSS.escape(x.codigo) + '"]'), n = Math.max(0, Math.min(999, (parseInt(cq.value, 10) || 0) + (k === 'mais' ? 1 : -1))); cq.value = n; MSG = null; msg(); gravar(c, n); foco(); return; }
    if(k === 'voltar'){ BRANCOS = null; desenhar(); return foco(); }
    if(k === 'cancelar' && !CANC){ CANC = true; b.textContent = 'Toque de novo para cancelar'; return diz('O que foi contado se perde. Toque de novo em Cancelar para confirmar.'); }
    CANC = false; if(OCUP) return; OCUP = true;
    /* O numero que a rede perdeu nao pode virar o de antes, nem zero. */
    if(k === 'terminar' || k === 'zeros'){ await FILA; var fl = Object.keys(FALHOU); if(fl.length){ OCUP = false; return diz('Não gravou: ' + fl.join(', ') + '. Digite de novo antes de terminar.'); } }
    r = await pedir(k === 'zeros' ? 'terminar' : k, k === 'zeros' ? { brancos:true } : k === 'bipadas' ? { codigo:c, sem_numero:(achar(c) || {}).sem_numero } : {});
    OCUP = false;
    if(r.motivo === 'brancos'){ BRANCOS = r.brancos; MSG = null; desenhar(); corpo.lastElementChild.scrollIntoView({ block:'end' }); return; }
    BRANCOS = null;
    if(r.erro){ diz(r.erro); if(k !== 'bipadas') desenhar(); return; }
    if(k === 'bipadas'){ som(true); MSG = null; msg(); return acertar(c); }
    if(k === 'terminar' || k === 'zeros'){
      if(r.bipar.length || r.recontar.length){ desenhar(); scan.value = ''; filtrar();
        diz((r.recontar.length ? 'Conte de novo: ' + r.recontar.join(', ') + '. ' : '') + (r.bipar.length ? 'Bipe as numeradas de: ' + r.bipar.join(', ') + '. ' : '') + (r.aguardando ? 'O resto já foi para aprovação. ' : '') + 'Depois toque em Terminei de novo.');
        var p = corpo.querySelector('[data-linha="' + CSS.escape((r.bipar[0] || r.recontar[0])) + '"]'); if(p) p.scrollIntoView({ block:'center' }); return foco(); }
      FIM = r.aguardando;
    } else FIM = null;
    MSG = null; som(true); rotulo(); desenhar(); foco();
  });
  bt.addEventListener('click', async function(){
    if(C.ocupada && C.ocupada()){ som(false); return; }
    var r = await ler(); if(!r || r.erro) S = null;
    box.hidden = false; MSG = r && r.erro ? { t:r.erro } : null; FIM = null; BRANCOS = null; scan.value = ''; desenhar(); foco();
  });
  ler();
})();
