/* sessao_aviso.js — a sessão que cai sem uso, na tela (LOGIN-PESSOAL fase 2,
 * 18/12/2026). Um arquivo só para as duas operações: o nav.js da medida padrão
 * e o do sob medida o carregam, como o pendencias_aviso.js.
 *
 * Quem decide se a sessão caiu é o SERVIDOR (auth.js): no corte diário e depois
 * de N minutos sem a pessoa fazer nada. Aqui só se faz o que a tela precisa:
 *   - avisar o servidor quando há toque, tecla ou bipe (POST /api/auth/ativo),
 *     no máximo uma vez por minuto — a leitura que a tela faz sozinha NÃO conta;
 *   - faltando 1 minuto, mostrar "Sua sessão vai encerrar em 1 minuto sem uso";
 *   - quando o servidor responde "não logado" (inclusive o 401 do sob medida),
 *     levar ao PIN com o motivo, para voltar a esta tela depois de entrar.
 * A contagem usa os segundos que o servidor diz que faltam, nunca o relógio do
 * aparelho.
 */
(function(){
  if(typeof window==='undefined' || window.__sessaoAviso) return;
  window.__sessaoAviso=true;
  if(location.pathname.indexOf('/login')===0) return;

  var ENTRE_AVISOS=60000;        // no máximo um aviso de toque por minuto
  var prazo=null;                // Date.now() em que a sessão cai sem uso; null: não cai por falta de uso
  var minutos=15, ultimoAviso=0, indo=false, faixa=null;
  var f0=window.fetch.bind(window);

  /* `caiuEm`: a hora em que outro aparelho derrubou esta sessão (fase 3,
     "conectado a outro terminal às 09:12"), que o servidor manda em `caiu_em`. */
  function irLogin(caiu,caiuEm){
    if(indo) return; indo=true;
    var r=location.pathname+location.search+location.hash;
    location.href='/login?r='+encodeURIComponent(r)+(caiu?'&caiu='+encodeURIComponent(caiu):'')
      +(caiu&&caiuEm?'&as='+encodeURIComponent(caiuEm):'');
  }
  function ajustar(restam){
    if(typeof restam!=='number'){ prazo=null; esconder(); return; }
    prazo=Date.now()+restam*1000;
    if(restam>60) esconder();
  }
  function mostrar(){
    if(faixa) return;
    faixa=document.createElement('div');
    faixa.setAttribute('role','alert');
    faixa.style.cssText='position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483000;'
      +'background:#ffb800;color:#1a1300;font:600 17px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;'
      +'padding:14px 20px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.45);max-width:min(92vw,560px);text-align:center';
    faixa.textContent='Sua sessão vai encerrar em 1 minuto sem uso. Toque na tela para continuar.';
    (document.body||document.documentElement).appendChild(faixa);
  }
  function esconder(){ if(faixa){ try{ faixa.remove(); }catch(e){} faixa=null; } }

  /* Toda resposta "não logado" leva ao PIN; toda escrita que deu certo é uso
     (o servidor já a contou). A resposta da tela é a mesma: lê-se uma cópia. */
  window.fetch=function(entrada,op){
    var url=typeof entrada==='string'?entrada:((entrada&&entrada.url)||'');
    var metodo=String((op&&op.method)||(entrada&&entrada.method)||'GET').toUpperCase();
    return f0(entrada,op).then(function(r){
      try{
        if(r.status===401 && !/\/api\/auth\/(login|trocar-pin)/.test(url)){
          r.clone().json().then(function(j){
            if(j && (j.erro==='nao_logado' || j.motivo==='nao_logado')) irLogin(j.sessao_caiu,j.caiu_em);
          }).catch(function(){});
        } else if(r.ok && metodo!=='GET' && metodo!=='HEAD' && prazo!=null){
          prazo=Date.now()+minutos*60000; esconder();
        }
      }catch(e){}
      return r;
    });
  };

  function uso(){
    esconder();
    if(prazo==null || indo) return;
    var agora=Date.now();
    if(agora-ultimoAviso<ENTRE_AVISOS) return;
    ultimoAviso=agora;
    f0('/api/auth/ativo',{method:'POST',credentials:'same-origin',keepalive:true}).then(function(r){
      return r.json().then(function(j){
        if(r.status===401) irLogin(j&&j.sessao_caiu,j&&j.caiu_em);
        else if(j&&j.ok) ajustar(j.restam_seg);
      });
    }).catch(function(){});
  }
  ['pointerdown','keydown','touchstart'].forEach(function(ev){
    document.addEventListener(ev,uso,{capture:true,passive:true});
  });

  function conferir(){
    f0('/api/auth/eu',{credentials:'same-origin'}).then(function(r){ return r.json(); }).then(function(j){
      if(!j || !j.logado) irLogin(j&&j.sessao_caiu,j&&j.caiu_em);
      else if(j.sessao_uso){ if(j.sessao_uso.inatividade_min) minutos=j.sessao_uso.inatividade_min; ajustar(j.sessao_uso.restam_seg); }
    }).catch(function(){});
  }
  conferir();
  setInterval(function(){
    if(prazo==null || indo) return;
    var falta=prazo-Date.now();
    if(falta<=0){ prazo=null; conferir(); return; }
    if(falta<=60000) mostrar(); else esconder();
  },5000);
})();
