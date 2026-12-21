/* saida_upload.js — A 103 SUBIR PDF DE VENDAS, UMA CAIXA POR COLETA (15/12/2026).
 *
 * Até aqui o quadro perguntava "para qual saída são estas vendas?" e o PDF
 * subia num lugar só. Decisão do dono (protótipo de 15/12/2026): cada coleta de
 * hoje é uma CAIXA, e soltar o PDF na caixa é a escolha da saída. Cada caixa
 * mostra a janela, o corte, as vendas, as impressas, as entregues e os PDFs
 * que entraram nela. O PDF marcado na coleta errada volta de dois jeitos:
 *   - o "mover para…" da linha do PDF (quem subiu, ou quem corrige horário);
 *   - soltar o MESMO PDF de novo na caixa certa: as vendas já existem, e a tela
 *     PERGUNTA antes de mover (decisão do dono: "pergunta antes de mover").
 * Anda toda caixa ainda na fábrica, impressa ou não; a que saiu fica.
 *
 * Quem corrige horário (`coleta.horario`, nível Supervisor) corrige a janela na
 * própria caixa (✎), tira a coleta e lança a nova; quem é Operação vê a janela
 * travada, acrescenta a coleta nova (D5) e avisa que mudou (R-HCO-15).
 * O corte não se digita (R-SEQ-00). A conta é toda do servidor
 * (`coleta_horario.painelUpload`): a tela só desenha.
 *
 *   saidaUpload.montar(el, opcoes)  desenha as caixas dentro de `el`.
 *     opcoes.aoMostrar()  chamada quando a pessoa pode usar o quadro
 *     opcoes.aviso(qtd, contas)  o aviso vermelho da quantidade (da 103)
 *     opcoes.depois()  chamada depois de cada upload (o cruzamento)
 */
(function(){
  var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var el = null, op = {}, P = null, ocupado = false, editando = {}, nova = null, mudouAberto = false;
  var resultado = '', pendentes = [], timer = null;

  var CSS = '.up103{font-size:14px}'
    + '.up103 .topo{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}'
    + '.up103 .topo .t{font-size:17px;font-weight:750}'
    + '.up103 .chip{font-size:12px;font-weight:700;padding:3px 10px;border-radius:12px;border:1px solid #3a4351;color:#b6c0cc}'
    + '.up103 .chip.ok{border-color:#2ea043;color:#56d364}.up103 .chip.warn{border-color:#c98a00;color:#ffcf5c}'
    + '.up103 .confere{border:2px solid #c98a00;background:rgba(255,184,0,.10);border-radius:12px;padding:12px 14px;margin-bottom:12px}'
    + '.up103 .grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}'
    + '.up103 .caixa{border:1px solid #262d37;border-radius:12px;padding:12px;background:#0e1217;display:flex;flex-direction:column;gap:8px;min-width:0}'
    + '.up103 .caixa.coleta{border-top:5px solid #a371f7}.up103 .caixa.ag{border-top:5px solid #4493f8}'
    + '.up103 .caixa.ds{border-top:5px solid #4493f8}.up103 .caixa.sm{border-top:5px solid #c98a00}'
    + '.up103 .caixa.nova{border:2px dashed #3a4351}.up103 .caixa.passou{opacity:.75;border-top-color:#6e7681}'
    + '.up103 .cab{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}'
    + '.up103 .nome{font-size:15px;font-weight:750}.up103 .janela{font-size:21px;font-weight:800}'
    + '.up103 .corte,.up103 .nota{font-size:12px;color:#b6c0cc}'
    + '.up103 .cont{display:flex;gap:10px;font-size:13px;color:#b6c0cc;flex-wrap:wrap}.up103 .cont b{color:#e6edf3}'
    + '.up103 .drop{border:2px dashed #3a4351;border-radius:10px;padding:16px;text-align:center;color:#b6c0cc;cursor:pointer;font-weight:600}'
    + '.up103 .drop:hover,.up103 .drop.sobre{border-color:#4493f8;color:#79b8ff}'
    + '.up103 .caixa.coleta .drop{border-color:#6e56a8}'
    + '.up103 .pdf{background:#161b22;border-radius:8px;padding:7px 9px;font-size:13px;display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap}'
    + '.up103 .pdf select{font:inherit;font-size:12px;padding:3px 6px;border-radius:6px;width:auto;background:#0b0f14;color:#e6edf3;border:1px solid #3a4351}'
    + '.up103 .btn{font:inherit;font-weight:700;padding:7px 12px;border-radius:8px;cursor:pointer;border:1px solid #3a4351;background:transparent;color:#e6edf3;width:auto}'
    + '.up103 .btn.az{background:#1f6feb;border-color:#1f6feb;color:#fff}.up103 .btn.vd{background:#2e7d32;border-color:#2e7d32;color:#fff}'
    + '.up103 .btn.pq{font-size:12px;padding:4px 9px;font-weight:600}'
    + '.up103 input[type=time]{font:inherit;padding:5px 6px;border-radius:6px;border:1px solid #3a4351;background:#0b0f14;color:#e6edf3;width:8.6em}'
    + '.up103 .aviso{border-radius:10px;padding:10px 12px;font-size:14px;line-height:1.5;margin-top:8px}'
    + '.up103 .aviso.ok{background:rgba(46,160,67,.12);border:1px solid #2ea043}'
    + '.up103 .aviso.warn{background:rgba(255,184,0,.10);border:2px solid #c98a00}'
    + '.up103 .aviso.err{background:rgba(248,81,73,.12);border:2px solid #f85149;color:#ffb4ae;font-weight:600}'
    + '.up103 .selo{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:10px;border:1px solid #3a4351;color:#b6c0cc;cursor:default;white-space:nowrap}'
    + '.up103 .erro{color:#ffb4ae;font-weight:600;font-size:13px}';

  function hora(em){ return String(em || '').slice(11, 16); }
  function n(x, s, p){ return x + ' ' + (x === 1 ? s : p); }
  function avisarFaixa(){ try{ window.dispatchEvent(new Event('saidas-mudou')); }catch(e){} }
  async function pedir(url, corpo){
    var r = await fetch(url, corpo === undefined ? undefined : { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(corpo) });
    var j = {}; try{ j = await r.json(); }catch(e){}
    return { ok: r.ok && !j.erro, status: r.status, j: j };
  }

  /* ── o que se vê ───────────────────────────────────────────────────── */
  function zona(alvo, texto){
    if(P && P.pode_subir === false) return '<div class="nota">Subir o PDF é de quem tem a permissão de subir PDF.</div>';
    return '<div class="drop" tabindex="0" role="button" data-zona="' + alvo + '">⬇ ' + texto + '<div class="nota" style="margin-top:4px">ou toque para escolher o arquivo</div></div>';
  }
  /* a conta do arquivo, ao vivo: onde está agora cada venda que ele trazia
     (15/12/2026), contada por caixa do sistema. */
  function ondeEstao(k, nesta){
    if(!k) return '';
    var a = [];
    if(k.aqui) a.push('<b>' + k.aqui + '</b> ' + nesta);
    Object.keys(k.outras || {}).forEach(function(r){ a.push('<b>' + k.outras[r] + '</b> na ' + esc(r)); });
    if(k.sem_coleta) a.push('<b>' + k.sem_coleta + '</b> ainda sem coleta');
    if(k.saiu) a.push('<b>' + k.saiu + '</b> já ' + (k.saiu === 1 ? 'saiu' : 'saíram') + ' da fábrica');
    if(k.dia_seguinte) a.push('<b>' + k.dia_seguinte + '</b> ' + (nesta === 'aqui' ? 'para despachar depois' : 'com despacho em outro dia'));
    if(k.outro_dia) a.push('<b>' + k.outro_dia + '</b> numa coleta de outro dia');
    if(k.agencia) a.push('<b>' + k.agencia + '</b> de agência');
    if(k.cancelada) a.push('<b>' + k.cancelada + '</b> ' + (k.cancelada === 1 ? 'cancelada' : 'canceladas'));
    return a.join(' · ');
  }
  function contaPdf(p, coleta){
    var nesta = coleta ? 'nesta coleta' : 'aqui';
    if(p.no_arquivo == null)
      return '<div class="nota">' + n(p.vendas, 'venda entrou', 'vendas entraram') + (coleta ? ' nesta coleta' : ' por ele')
        + ' · enviado antes desta melhoria: a conta do arquivo não foi guardada</div>';
    var h = '<div class="nota"><b>' + p.no_arquivo + '</b> ' + (p.no_arquivo === 1 ? 'venda' : 'vendas') + ' no arquivo · '
      + (p.novas ? '✓ <b>' + p.novas + '</b> ' + (p.novas === 1 ? 'nova' : 'novas') : '0 novas');
    var onde = ondeEstao(p.conta, nesta);
    return h + (onde ? '<br>agora: ' + onde : '') + '</div>';
  }
  function linhasPdf(lista, deId, coleta){
    return (lista || []).map(function(p){
      var ops = (P.destinos || []).filter(function(d){ return d.id !== deId; });
      var sel = p.pode_mover && ops.length
        ? '<select data-mover="' + esc(p.arquivo) + '" aria-label="Mover este PDF para outra coleta"><option value="">mover para…</option>'
          + ops.map(function(d){ return '<option value="' + d.id + '">' + esc(d.rotulo) + '</option>'; }).join('') + '</select>' : '';
      return '<div class="pdf"><span style="min-width:0;flex:1 1 180px"><b>PDF das ' + esc(p.hora || '?') + '</b>'
        + (p.de_novo ? ' · <span class="selo">enviado de novo</span>' : '')
        + (p.subiu ? ' · ' + esc(p.subiu) : '') + contaPdf(p, coleta) + '</span>' + sel
        + (!p.pode_mover && p.podem_andar && deId !== undefined && ops.length ? '<span class="nota">subido por outra pessoa: para trocar, solte o mesmo PDF na caixa certa</span>' : '') + '</div>';
    }).join('');
  }
  /* por que a caixa ainda não recebe PDF, conforme o estado do dia */
  function semAceitar(){
    if(P.mudou) return P.pode_editar ? 'Avisaram que o horário mudou: corrija a janela (✎) e a caixa volta a receber PDF.'
      : 'Você avisou que o horário mudou. Até quem corrige horário acertar, suba o PDF em "Sem saída marcada".';
    if(mudouAberto) return 'Corrija a janela (✎) e salve: a caixa volta a receber PDF.';
    return 'Responda em cima se o horário de hoje está certo para subir o PDF aqui.';
  }
  function contagem(c, coleta){
    var u = function(x, a, b){ return '<span><b>' + x + '</b> ' + (x === 1 ? a : b) + '</span>'; };
    return '<div class="cont">' + u(c.vendas, coleta ? 'venda nesta coleta' : 'venda', coleta ? 'vendas nesta coleta' : 'vendas')
      + u(c.impressas, 'impressa', 'impressas') + u(c.entregues, 'entregue', 'entregues') + '</div>';
  }
  /* o que o Mercado Livre diz desta coleta: o PDF mais recente subido nela */
  function mlDaColeta(c){
    var m = c.ml; if(!m) return '';
    var h = '<div class="aviso" style="margin-top:0;padding:8px 10px;background:#161b22;border:1px solid #3a4351">Mercado Livre: <b>'
      + m.no_arquivo + '</b> ' + (m.no_arquivo === 1 ? 'venda' : 'vendas') + ' nesta coleta (' + (m.pdfs > 1 ? m.pdfs + ' PDFs, o último das ' : 'PDF das ') + esc(m.hora || '?') + ') · <b>'
      + m.aqui + '</b> ' + (m.aqui === 1 ? 'marcada' : 'marcadas') + ' aqui';
    if(m.podem_vir && c.aceita){
      h += m.pode_trazer
        ? ' · <button type="button" class="btn az pq" data-trazer="' + esc(m.arquivo) + '" data-para="' + c.id + '">' + (m.sem_coleta === m.podem_vir ? m.podem_vir + ' sem coleta → trazer para cá' : 'trazer ' + m.podem_vir + ' para cá') + '</button>'
        : ' · ' + n(m.podem_vir, 'está', 'estão') + ' fora daqui: solte o mesmo PDF de novo nesta caixa para trazer';
    }
    return h + '</div>';
  }
  function caixaColeta(c){
    var prep = String(P.preparacao_horas == null ? 5 : P.preparacao_horas).replace('.', ',');
    var chip = c.estado === 'passou' ? '<span class="chip">a janela já passou</span>'
      : c.estado === 'janela' ? '<span class="chip ok">janela aberta agora</span>' : '';
    var h = '<div class="caixa coleta' + (c.estado === 'passou' ? ' passou' : '') + '" data-caixa="' + c.id + '">'
      + '<div class="cab"><span class="nome">Coleta ' + c.ordem + '</span>' + chip + '</div>';
    if(editando[c.id]){
      var e = editando[c.id];
      h += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input type="time" data-ed-ini="' + c.id + '" value="' + esc(e.inicio) + '" aria-label="Início da janela"> às '
        + '<input type="time" data-ed-fim="' + c.id + '" value="' + esc(e.fim) + '" aria-label="Fim da janela"></div>'
        + '<div class="nota">O corte é calculado: ' + prep + ' h antes do início.</div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn vd pq" data-ed-salvar="' + c.id + '">Salvar horário</button>'
        + '<button type="button" class="btn pq" data-ed-cancelar="' + c.id + '">Cancelar</button>'
        + '<button type="button" class="btn pq" data-ed-tirar="' + c.id + '">Tirar esta coleta</button></div>'
        + (e.erro ? '<div class="erro">' + esc(e.erro) + '</div>' : '');
    } else {
      h += '<div class="janela">' + esc(c.inicio) + ' às ' + esc(c.fim) + '</div>'
        + '<div class="corte">corte ' + esc(c.corte || '?') + (c.corte_vespera ? ' do dia anterior' : '') + ' (' + prep + ' h de preparação)'
        + (P.pode_editar ? ' · <button type="button" class="btn pq" data-ed-abrir="' + c.id + '" style="margin-left:4px">✎ corrigir horário</button>' : '') + '</div>';
    }
    h += mlDaColeta(c) + contagem(c, true);
    if(c.aceita) h += zona(c.id, 'Solte aqui o PDF desta coleta');
    else if(c.estado === 'passou') h += '<div class="nota">A janela já passou: não recebe PDF.</div>';
    else h += '<div class="nota">' + esc(semAceitar()) + '</div>';
    return h + linhasPdf(c.pdfs, c.id, true) + '</div>';
  }
  function caixaAgencia(a){
    return '<div class="caixa ag"><div class="cab"><span class="nome">Agência</span></div>'
      + '<div class="janela">até ' + esc(a.fim) + '</div>' + contagem(a)
      + (a.aceita ? zona('ag', 'Solte aqui o PDF da agência') : '<div class="nota">' + esc(semAceitar()) + '</div>')
      + linhasPdf(a.pdfs, a.id) + '</div>';
  }
  function caixaSemMarca(s){
    if(!s.vendas) return '';
    return '<div class="caixa sm"><div class="cab"><span class="nome">Sem coleta marcada</span></div>'
      + '<div class="nota">Vendas de hoje que ainda não estão em nenhuma coleta. Solte o PDF de novo na caixa da coleta certa, ou use o "mover para…".</div>'
      + contagem(s) + linhasPdf(s.pdfs, null) + '</div>';
  }
  /* as vendas de dias anteriores que ficaram sem coleta (o PDF de "vendas do
     dia seguinte" de ontem): o PDF delas as traz para uma coleta de hoje */
  function caixaAnteriores(s){
    if(!s || !s.vendas) return '';
    return '<div class="caixa sm"><div class="cab"><span class="nome">Sem coleta, de dias anteriores</span></div>'
      + '<div class="nota">Vendas dos últimos dias que ficaram sem coleta (por exemplo, subidas em "Vendas do dia seguinte"). Solte o PDF de novo na caixa da coleta certa, ou use o "mover para…".</div>'
      + contagem(s) + linhasPdf(s.pdfs, null) + '</div>';
  }
  function caixaDiaSeguinte(s){
    return '<div class="caixa ds"><div class="cab"><span class="nome">Vendas do dia seguinte</span></div>'
      + '<div class="nota">Para as vendas que o ML ainda não deu horário. Ficam em "Pra despachar depois" e ganham a coleta amanhã.</div>'
      + zona('ds', 'Solte aqui o PDF do dia seguinte')
      + (s.vendas ? '<div class="cont"><span><b>' + s.vendas + '</b> vendas subidas hoje</span></div>' : '') + linhasPdf(s.pdfs, null) + '</div>';
  }
  function caixaSemSaida(){
    return '<div class="caixa sm"><div class="cab"><span class="nome">Sem saída marcada</span></div>'
      + '<div class="nota">' + (P.mudou ? 'Avisaram que o horário de hoje mudou no ML. Até quem tem nível Supervisor ou Admin corrigir, o PDF de hoje sobe aqui, sem saída.'
        : 'Hoje está marcado sem coleta.') + '</div>' + zona('sem', 'Solte aqui o PDF') + '</div>';
  }
  function caixaNova(){
    var cheia = (P.coletas || []).length >= (P.max_coletas || 3);
    if(cheia || P.sem_coleta) return '';
    if(!nova) return '<div class="caixa nova"><div class="cab"><span class="nome">+ Coleta nova</span></div>'
      + '<div class="nota">O ML abriu uma coleta que não está aqui? Lance a janela que aparece no Envios de hoje.</div>'
      + '<button type="button" class="btn" data-nova-abrir="1">+ Lançar coleta nova</button></div>';
    return '<div class="caixa nova"><div class="cab"><span class="nome">Coleta nova</span></div>'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input type="time" data-nova-ini value="' + esc(nova.inicio) + '" aria-label="Início da janela"> às '
      + '<input type="time" data-nova-fim value="' + esc(nova.fim) + '" aria-label="Fim da janela"></div>'
      + '<div class="nota">O corte é calculado. Depois de lançar, solte o PDF na caixa dela.</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn vd pq" data-nova-salvar="1">Lançar</button>'
      + '<button type="button" class="btn pq" data-nova-cancelar="1">Cancelar</button></div>'
      + (nova.erro ? '<div class="erro">' + esc(nova.erro) + '</div>' : '') + '</div>';
  }
  function topo(){
    var cs = P.coletas || [];
    var h = '<div class="topo"><span class="t">Hoje: ' + (P.sem_coleta ? 'sem coleta' : cs.length ? n(cs.length, 'coleta', 'coletas') : 'nenhuma coleta lançada') + '</span>';
    if(P.conferido) h += '<span class="chip ok">horário conferido por ' + esc(P.conferido.por || '?') + ' às ' + hora(P.conferido.em) + '</span>';
    else if(P.rascunho) h += '<span class="chip warn">copiado da semana passada: ninguém conferiu</span>';
    h += '<span class="chip">corte ' + esc(String(P.preparacao_horas == null ? 5 : P.preparacao_horas).replace('.', ',')) + ' h antes do início</span></div>';
    if(P.precisa_conferir && !mudouAberto)
      h += '<div class="confere"><b>Antes de subir: o horário de hoje está certo (igual ao do Mercado Livre)?</b>'
        + '<div class="nota" style="margin:4px 0 8px">Confira no ML → Envios de hoje: quantas coletas e os horários.</div>'
        + '<button type="button" class="btn vd" data-conf="certo">✓ Está certo</button> '
        + '<button type="button" class="btn" data-conf="mudou" style="border-color:#c98a00">✗ Mudou</button>'
        + (P._erroConf ? '<div class="erro" style="margin-top:6px">' + esc(P._erroConf) + '</div>' : '') + '</div>';
    else if(mudouAberto && P.pode_editar)
      h += '<div class="aviso warn">Corrija na caixa da coleta (✎) ou tire a que não existe mais' + (cs.length < (P.max_coletas || 3) ? ', ou lance a coleta nova' : '') + '. Ao salvar, o horário vale como a conferência de hoje. <div style="margin-top:6px"><button type="button" class="btn pq" data-conf-voltar="1">Voltar à pergunta</button></div></div>';
    if(P.mudou && P.pode_editar) h += '<div class="aviso warn">⚠ ' + esc(P.mudou.por || 'Alguém') + ' avisou às ' + hora(P.mudou.em) + ' que o horário de hoje mudou no ML: corrija na caixa da coleta (✎).</div>';
    if(!cs.length && !P.sem_coleta) h += '<div class="aviso warn">O horário das coletas de hoje ainda não foi lançado: use "+ Coleta nova" com a janela que o ML mostra, ou solte em "Vendas do dia seguinte".</div>';
    return h;
  }
  function pendentesHtml(){
    return '<div data-pendentes>' + pendentes.map(function(p, i){
      var de = Object.keys(p.info.de).map(function(k){ return p.info.de[k] + ' em ' + esc(k); }).join(' · ');
      return '<div class="aviso warn"><b>' + esc(p.nome) + '</b> já tinha subido: ' + n(p.info.caixas, 'venda dele está', 'vendas dele estão') + ' em outra saída (' + de + ')'
        + (p.info.impressas ? ', ' + n(p.info.impressas, 'já impressa', 'já impressas') : '') + '.'
        + '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">'
        + '<button type="button" class="btn az" data-rep-mover="' + i + '">Mover ' + (p.info.caixas === 1 ? 'a venda' : 'as ' + p.info.caixas) + ' para a ' + esc(p.info.para) + '</button>'
        + '<button type="button" class="btn" data-rep-deixar="' + i + '">Deixar onde estão</button></div></div>';
    }).join('') + '</div>';
  }
  function desenhar(){
    if(!el || !P) return;
    var h = topo() + '<div data-resultado>' + resultado + '</div>' + pendentesHtml() + '<div class="grade" style="margin-top:8px">';
    (P.coletas || []).forEach(function(c){ h += caixaColeta(c); });
    if(P.agencia) h += caixaAgencia(P.agencia);
    if(P.sem_saida_aceita) h += caixaSemSaida();
    h += caixaNova() + caixaSemMarca(P.sem_marca) + caixaAnteriores(P.anteriores) + caixaDiaSeguinte(P.dia_seguinte) + '</div>';

    var foco = document.activeElement && el.contains(document.activeElement) ? chaveFoco(document.activeElement) : null;
    el.innerHTML = '<style>' + CSS + '</style><div class="up103">' + h + '</div>';
    if(foco){ var f = el.querySelector(foco); if(f) f.focus(); }
  }
  function chaveFoco(x){
    var a = ['data-ed-ini', 'data-ed-fim', 'data-nova-ini', 'data-nova-fim'];
    for(var i = 0; i < a.length; i++) if(x.hasAttribute(a[i])) return '[' + a[i] + (x.getAttribute(a[i]) ? '="' + x.getAttribute(a[i]) + '"' : '') + ']';
    return null;
  }
  /* o redesenho guarda o que a pessoa digitou (§12) */
  function guardarDigitado(){
    if(!el) return;
    el.querySelectorAll('[data-ed-ini]').forEach(function(i){ var id = i.getAttribute('data-ed-ini'); if(editando[id]) editando[id].inicio = i.value; });
    el.querySelectorAll('[data-ed-fim]').forEach(function(i){ var id = i.getAttribute('data-ed-fim'); if(editando[id]) editando[id].fim = i.value; });
    var ni = el.querySelector('[data-nova-ini]'), nf = el.querySelector('[data-nova-fim]');
    if(nova && ni) nova.inicio = ni.value; if(nova && nf) nova.fim = nf.value;
  }
  function redesenhar(){ guardarDigitado(); desenhar(); }

  async function carregar(){
    var r;
    try{ r = await pedir('/api/saidas/painel-upload'); }catch(e){ if(P){ resultado = '<div class="aviso err">Sem conexão: as caixas podem estar desatualizadas.</div>'; redesenhar(); } return; }
    if(!r.ok){ if(!P && el) el.innerHTML = ''; return; }
    var primeira = !P;
    P = r.j;
    if(!P.precisa_conferir) mudouAberto = false;
    if(primeira && op.aoMostrar) op.aoMostrar();
    redesenhar();
  }
  /* atualiza sozinha a cada 30 s, mas não com alguém editando, subindo ou com
     uma pergunta aberta (§12) */
  function quieto(){
    var a = document.activeElement;
    var escolhendo = !!(a && el && el.contains(a) && a.hasAttribute && a.hasAttribute('data-mover'));
    return !ocupado && !escolhendo && !Object.keys(editando).length && !nova && !pendentes.length && !document.hidden;
  }

  /* ── subir ─────────────────────────────────────────────────────────── */
  function b64(f){ return new Promise(function(ok, falha){ var fr = new FileReader(); fr.onload = function(){ ok(fr.result); }; fr.onerror = falha; fr.readAsDataURL(f); }); }
  function corpoDe(alvo){
    if(alvo === 'ds') return { dia_seguinte:true };
    if(alvo === 'sem') return { sem_saida:true };
    if(alvo === 'ag') return { saida: P.agencia && P.agencia.id };
    return { saida: +alvo };
  }
  function nomeAlvo(alvo){
    if(alvo === 'ds') return 'Vendas do dia seguinte';
    if(alvo === 'sem') return 'sem saída';
    if(alvo === 'ag') return 'Agência';
    var c = (P.coletas || []).filter(function(x){ return String(x.id) === String(alvo); })[0];
    return c ? 'Coleta ' + c.ordem + ' (' + c.inicio + '–' + c.fim + ')' : 'a coleta';
  }
  function motivoUpload(r){
    if(r.status === 401) return 'a sessão caiu: entre de novo.';
    if(r.status === 403) return 'você não tem a permissão de subir PDF.';
    if(r.status === 413) return 'o arquivo é grande demais para subir de uma vez.';
    var e = (r.j && r.j.erro) || '';
    if(/invalid pdf|pdf structure|^sem pdf$/i.test(e)) return 'não deu para ler este arquivo como PDF do Mercado Livre.';
    /* sem resposta que se leia (o servidor ou o caminho até ele falhou): o PDF
       pode ter sido gravado (③ REVISÃO) */
    if(!e) return 'o servidor não respondeu direito (' + r.status + '). Confira as caixas antes de subir de novo: ele pode ter sido gravado.';
    return e;
  }
  /* a mesma frase da linha do PDF, para o resultado do envio */
  function linhaConta(k, alvo){
    var coleta = alvo !== 'ds' && alvo !== 'sem' && alvo !== 'ag';
    var onde = ondeEstao(k, coleta ? 'nesta coleta' : 'aqui');
    return 'PDF em ' + esc(nomeAlvo(alvo)) + ': <b>' + k.no_arquivo + '</b> ' + (k.no_arquivo === 1 ? 'venda' : 'vendas') + ' no arquivo · '
      + n(k.novas, 'nova', 'novas') + (onde ? '. Agora: ' + onde : '') + '.';
  }
  async function subir(arquivos, alvo){
    var files = [].slice.call(arquivos || []).filter(function(f){ return /pdf/i.test(f.type) || /\.pdf$/i.test(f.name); });
    if(!files.length || ocupado) return;
    ocupado = true;
    var nov = 0, rep = 0, rel = 0, bloq = 0, okn = 0, qtd = 0, contas = [], marcadas = 0, outroDia = 0, outraMod = 0, falhas = [], arquivos = [], etq = [], etqAberta = 0, etqSemRegistro = false;
    try{
      for(var i = 0; i < files.length; i++){
        resultado = '<div class="aviso">Lendo ' + (i + 1) + ' de ' + files.length + ' (' + esc(files[i].name) + ') para ' + esc(nomeAlvo(alvo)) + '…</div>'; redesenhar();
        var dado = await b64(files[i]);
        var r;
        try{ r = await pedir('/api/lote/upload', Object.assign({ pdf:dado }, corpoDe(alvo))); }
        catch(e){ falhas.push(files[i].name + ': sem conexão (confira a caixa antes de subir de novo: ele pode ter sido gravado)'); continue; }
        if(!r.ok){
          if(r.j.motivo === 'saida' || r.j.motivo === 'saida_obrigatoria' || r.j.motivo === 'dia_seguinte_com_hoje'){
            falhas.push(files[i].name + ': ' + motivoUpload(r)); break; }
          falhas.push(files[i].name + ': ' + motivoUpload(r)); continue;
        }
        var j = r.j; okn++;
        nov += j.novos || 0; rep += j.repetidas || 0; rel += j.religadas || 0; bloq += j.bloqueados || 0; qtd += j.quantidade_duvida || 0;
        if(j.conta_pdf && !j.conta_pdf.fecha) contas.push(Object.assign({ nome:files[i].name }, j.conta_pdf));
        /* a etiqueta com campo que nao se leu (AVISO-ETIQUETA-DIFERENTE): a frase vem pronta do servidor */
        (j.etiqueta_falhas || []).forEach(function(f){ etq.push(esc(files[i].name) + ': ' + esc(f.frase)); });
        if((j.etiqueta_falhas || []).length){
          if(j.etiqueta_falha_aberta == null) etqSemRegistro = true;
          else etqAberta += j.etiqueta_falha_aberta;
        }
        if(j.saida && !j.saida.sem_saida){ marcadas += j.saida.marcadas || 0; outroDia += j.saida.outro_dia || 0; outraMod += j.saida.outra_modalidade || 0; }
        if(j.no_pdf) arquivos.push(linhaConta(j.no_pdf, alvo));
        if(j.repetidas_fora && j.repetidas_fora.caixas) pendentes.push({ nome:files[i].name, dado:dado, alvo:alvo, info:j.repetidas_fora, arquivo: j.saida && j.saida.arquivo });
      }
      var h = !okn ? '' : '<div class="aviso ok"><b>' + n(okn, 'PDF', 'PDFs') + '</b> em ' + esc(nomeAlvo(alvo)) + ': ' + n(nov, 'venda nova', 'vendas novas') + ', ' + n(rep, 'repetida', 'repetidas');
      if(rel) h += ', ' + rel + ' antiga(s) voltaram a ter PDF';
      if(bloq) h += ', <b style="color:#ffb4ae">' + bloq + ' BLOQUEADAS</b> (SKU fora do cadastro)';
      if(okn) h += '.';
      if(arquivos.length) h += arquivos.map(function(x){ return '<div>' + x + '</div>'; }).join('');
      if(okn && marcadas) h += '<div>🚚 ' + n(marcadas, 'venda marcada', 'vendas marcadas') + ' para ' + esc(nomeAlvo(alvo)) + (outroDia ? ' · ' + outroDia + ' de outro dia (vão em outra saída)' : '') + '.</div>';
      if(okn) h += '</div>';
      if(outraMod) h += '<div class="aviso warn">⚠ ' + outraMod + ' etiqueta(s) de outra modalidade (agência num PDF de coleta, ou o contrário) ficaram sem a saída. Confira o PDF.</div>';
      if(falhas.length) h += '<div class="aviso err">' + falhas.map(esc).join('<br>') + '</div>';
      if(etq.length) h += '<div class="aviso err">🏷️ <b>A etiqueta do Mercado Livre trouxe um campo que o sistema não leu.</b> Nada foi travado, mas o dado entrou vazio. ' + (etqSemRegistro ? 'Não consegui registrar a pendência: avise quem é nível Admin.' : etqAberta ? 'Ficou uma pendência em Pendências (204) para avisar o suporte do sistema.' : 'Esta falha já foi tratada em Pendências (204).') + '<br>' + etq.join('<br>') + '</div>';
      if(op.aviso) h += op.aviso(qtd, contas);
      resultado = h;
    } finally { ocupado = false; }
    avisarFaixa();
    await carregar();
    if(op.depois) try{ op.depois(); }catch(e){}
  }
  async function moverRepetidas(i){
    var p = pendentes[i]; if(!p || ocupado) return;
    ocupado = true; resultado = '<div class="aviso">Movendo as vendas de ' + esc(p.nome) + '…</div>'; redesenhar();
    try{
      var r = await pedir('/api/lote/upload', Object.assign({ pdf:p.dado, mover_repetidas:true, arquivo_pergunta:p.arquivo }, corpoDe(p.alvo)));
      var m = r.j && r.j.repetidas_movidas;
      if(!r.ok) resultado = '<div class="aviso err">' + esc(r.j.erro || 'Não deu para mover.') + '</div>';
      else if(!m || m.erro) resultado = '<div class="aviso err">' + esc((m && m.erro) || 'Não deu para mover as vendas.') + '</div>';
      else resultado = '<div class="aviso ok">✓ ' + n(m.movidas, 'venda foi', 'vendas foram') + ' para a ' + esc(m.para)
        + (m.impressas ? ' (' + n(m.impressas, 'já impressa', 'já impressas') + ': a caixa não muda, só a coleta)' : '')
        + (m.ficaram ? ' · ' + n(m.ficaram, 'já tinha saído e ficou', 'já tinham saído e ficaram') : '') + (m.presas ? ' · ' + n(m.presas, 'conferida para a coleta que já passou ficou no carrinho dela', 'conferidas para a coleta que já passou ficaram no carrinho delas') : '') + '.'
        + (r.j.no_pdf ? '<div>' + linhaConta(r.j.no_pdf, p.alvo) + '</div>' : '') + '</div>';
      pendentes.splice(i, 1);
    }catch(e){ resultado = '<div class="aviso err">Sem conexão: confira as caixas antes de tentar de novo (pode ter sido gravado).</div>'; }
    finally{ ocupado = false; }
    avisarFaixa(); await carregar();
  }
  async function moverPdf(arq, para, sel){
    if(ocupado) return;
    ocupado = true; if(sel) sel.disabled = true;
    try{
      var r = await pedir('/api/saidas/mover-pdf', { arquivo:arq, para:+para });
      if(!r.ok) resultado = '<div class="aviso err">' + esc(r.j.erro || 'Não deu para trocar a coleta.') + '</div>';
      else resultado = '<div class="aviso ok">✓ ' + n(r.j.movidas, 'venda foi', 'vendas foram') + ' para a ' + esc(r.j.para)
        + (r.j.ficaram ? ' · ' + n(r.j.ficaram, 'já tinha saído e ficou onde estava', 'já tinham saído e ficaram onde estavam') : '') + (r.j.presas ? ' · ' + n(r.j.presas, 'conferida para a coleta que já passou ficou no carrinho dela', 'conferidas para a coleta que já passou ficaram no carrinho delas') : '') + '.</div>';
    }catch(e){ resultado = '<div class="aviso err">Sem conexão: confira as caixas antes de tentar de novo (pode ter sido gravado).</div>'; }
    finally{ ocupado = false; }
    avisarFaixa(); await carregar();
  }

  /* ── o horário (quem corrige) e a coleta nova ─────────────────────────── */
  async function gravarColetas(coletas){
    return pedir('/api/saidas/dia', { data:P.data, origem:'upload', coletas:coletas });
  }
  async function salvarEdicao(id, tirar){
    guardarDigitado();
    var e = editando[id]; if(!e && !tirar) return;
    var cs = (P.coletas || []).filter(function(c){ return !(tirar && String(c.id) === String(id)); }).map(function(c){
      var ed = String(c.id) === String(id) ? e : null;
      return { id:c.id, inicio: ed ? ed.inicio : c.inicio, fim: ed ? ed.fim : c.fim };
    });
    if(tirar){
      var c = (P.coletas || []).filter(function(x){ return String(x.id) === String(id); })[0];
      if(c && c.na_fabrica && !confirm('A Coleta ' + c.ordem + ' tem ' + n(c.na_fabrica, 'venda', 'vendas') + ' na fábrica. Ao tirar, elas ficam "sem coleta marcada" até você mover. Tirar mesmo assim?')) return;
    }
    var r = await gravarColetas(cs);
    if(!r.ok){ if(editando[id]) editando[id].erro = r.j.erro || 'Não deu para gravar o horário.'; else resultado = '<div class="aviso err">' + esc(r.j.erro || 'Não deu para gravar.') + '</div>'; redesenhar(); return; }
    delete editando[id]; mudouAberto = false; avisarFaixa(); await carregar();
  }
  async function salvarNova(){
    guardarDigitado();
    if(!nova) return;
    var r;
    if(P.pode_editar){
      var cs = (P.coletas || []).map(function(c){ return { id:c.id, inicio:c.inicio, fim:c.fim }; });
      cs.push({ inicio:nova.inicio, fim:nova.fim });
      r = await gravarColetas(cs);
    } else r = await pedir('/api/saidas/coleta-nova', { inicio:nova.inicio, fim:nova.fim });
    if(!r.ok){ nova.erro = String(r.j.erro || 'Não deu para lançar a coleta nova.').replace(/^Coleta \d+:/, 'Coleta nova:'); redesenhar(); return; }
    nova = null; mudouAberto = false; avisarFaixa(); await carregar();
  }
  async function conferir(resp){
    var temOnde = (P.coletas || []).some(function(c){ return c.estado !== 'passou'; }) || (P.coletas || []).length < (P.max_coletas || 3);
    if(resp === 'mudou' && P.pode_editar && temOnde){ mudouAberto = true; (P.coletas || []).forEach(function(c){ if(c.estado !== 'passou') editando[c.id] = editando[c.id] || { inicio:c.inicio, fim:c.fim }; }); redesenhar(); return; }
    var r = await pedir('/api/saidas/conferir', { resposta:resp });
    if(!r.ok){ P._erroConf = r.j.erro || 'Não deu para gravar a resposta.'; redesenhar(); return; }
    avisarFaixa(); await carregar();
  }

  /* ── os cliques ────────────────────────────────────────────────────── */
  /* O SELETOR DE ARQUIVO MORA FORA DO QUE SE REDESENHA (③ REVISÃO): com ele
     dentro, o redesenho de 30 s trocava o campo enquanto o seletor do sistema
     estava aberto, e o PDF escolhido não subia, calado. */
  var alvoArquivo = null, arquivo = null;
  function abrirArquivo(alvo){
    if(!arquivo){
      arquivo = document.createElement('input');
      arquivo.type = 'file'; arquivo.accept = 'application/pdf'; arquivo.multiple = true; arquivo.style.display = 'none';
      arquivo.setAttribute('data-arquivo', '1');
      arquivo.addEventListener('change', function(){ var a = alvoArquivo; alvoArquivo = null; if(a) subir(arquivo.files, a); });
      document.body.appendChild(arquivo);
    }
    alvoArquivo = alvo; arquivo.value = ''; arquivo.click();
  }
  function ligar(){
    el.addEventListener('click', function(ev){
      var t = ev.target.closest && ev.target.closest('[data-zona],[data-trazer],[data-conf],[data-conf-voltar],[data-ed-abrir],[data-ed-cancelar],[data-ed-salvar],[data-ed-tirar],[data-nova-abrir],[data-nova-cancelar],[data-nova-salvar],[data-rep-mover],[data-rep-deixar]');
      if(!t || ocupado) return;
      if(t.hasAttribute('data-zona')) return abrirArquivo(t.getAttribute('data-zona'));
      if(t.hasAttribute('data-trazer')) return moverPdf(t.getAttribute('data-trazer'), t.getAttribute('data-para'), t);
      if(t.hasAttribute('data-conf')) return conferir(t.getAttribute('data-conf'));
      if(t.hasAttribute('data-conf-voltar')){ guardarDigitado(); mudouAberto = false; editando = {}; nova = null; return desenhar(); }
      if(t.hasAttribute('data-ed-abrir')){ var c = (P.coletas || []).filter(function(x){ return String(x.id) === t.getAttribute('data-ed-abrir'); })[0];
        if(c){ guardarDigitado(); editando[c.id] = { inicio:c.inicio, fim:c.fim }; desenhar(); var f = el.querySelector('[data-ed-ini="' + c.id + '"]'); if(f) f.focus(); } return; }
      if(t.hasAttribute('data-ed-cancelar')){ guardarDigitado(); delete editando[t.getAttribute('data-ed-cancelar')]; if(!Object.keys(editando).length) mudouAberto = false; return desenhar(); }
      if(t.hasAttribute('data-ed-salvar')) return salvarEdicao(t.getAttribute('data-ed-salvar'), false);
      if(t.hasAttribute('data-ed-tirar')) return salvarEdicao(t.getAttribute('data-ed-tirar'), true);
      if(t.hasAttribute('data-nova-abrir')){ guardarDigitado(); nova = { inicio:'', fim:'' }; desenhar(); var ni = el.querySelector('[data-nova-ini]'); if(ni) ni.focus(); return; }
      if(t.hasAttribute('data-nova-cancelar')){ guardarDigitado(); nova = null; return desenhar(); }
      if(t.hasAttribute('data-nova-salvar')) return salvarNova();
      if(t.hasAttribute('data-rep-mover')) return moverRepetidas(+t.getAttribute('data-rep-mover'));
      if(t.hasAttribute('data-rep-deixar')){ guardarDigitado(); pendentes.splice(+t.getAttribute('data-rep-deixar'), 1);
        resultado = '<div class="aviso ok">As vendas ficaram onde estavam.</div>'; return desenhar(); }
    });
    el.addEventListener('keydown', function(ev){
      var z = ev.target.closest && ev.target.closest('[data-zona]');
      if(z && (ev.key === 'Enter' || ev.key === ' ')){ ev.preventDefault(); abrirArquivo(z.getAttribute('data-zona')); }
    });
    el.addEventListener('change', function(ev){
      var t = ev.target;
      if(t.hasAttribute && t.hasAttribute('data-mover') && t.value) moverPdf(t.getAttribute('data-mover'), t.value, t);
    });
    el.addEventListener('dragover', function(ev){ var z = ev.target.closest && ev.target.closest('[data-zona]'); if(!z) return; ev.preventDefault(); z.classList.add('sobre'); });
    el.addEventListener('dragleave', function(ev){ var z = ev.target.closest && ev.target.closest('[data-zona]'); if(z) z.classList.remove('sobre'); });
    el.addEventListener('drop', function(ev){
      var z = ev.target.closest && ev.target.closest('[data-zona]'); if(!z) return;
      ev.preventDefault(); z.classList.remove('sobre');
      if(!ocupado) subir(ev.dataTransfer && ev.dataTransfer.files, z.getAttribute('data-zona'));
    });
  }

  window.saidaUpload = {
    montar: function(e, opcoes){
      el = e; op = opcoes || {}; if(!el) return;
      ligar(); carregar();
      if(timer) clearInterval(timer);
      timer = setInterval(function(){ if(quieto()) carregar(); }, 30000);
    },
    recarregar: carregar
  };
})();
