const crypto=require('crypto'), fs=require('fs'), path=require('path');
// Para onde a pessoa vai (login, /setor e as duas barras): dono unico.
const {destino}=require('./destino');
const QUEM=require('./quem');
/* O relogio da sessao (LOGIN-PESSOAL fase 2): em producao e so o relogio do
   servidor; os testes trocam a hora para o corte das 05:00 e os minutos sem uso. */
const RELOGIO=require('./relogio');

const AREAS=[
  {id:'admin',       nome:'Admin (controle geral)'},
  {id:'painel',      nome:'Painel do dia'},
  {id:'relatorios',  nome:'Relatorios'},
  /* O id continua 'necessidade' de proposito: ele esta gravado em
     usuarios.areas de quem ja tem acesso, e renomear o id tiraria a permissao
     de todo mundo de uma vez. Mudou so o rotulo — a tela ABC saiu e quem esta
     area libera hoje e o Planejamento. */
  {id:'necessidade', nome:'Planejamento'},
  {id:'operador',    nome:'Revisao'},
  {id:'devolucao',   nome:'Devolucoes'},
  {id:'montagem',    nome:'Montagem'},
  {id:'embalagem',   nome:'Etiqueta de Venda'},
  {id:'expedicao',   nome:'Subir PDFs (ML)'},
  {id:'carregamento',nome:'Conferência'},
  // Compras fase 5. A area existe no modelo ANTIGO so para a tela ficar na
  // lista protegida abaixo — sem entrada em TELAS, um usuario deslogado cairia
  // no next() e a pagina seria servida do disco (armadilha #3 da secao 10 do
  // CLAUDE.md). Quem decide de verdade e a permissao pedido.receber.
  {id:'recebimento', nome:'Recebimento de compras'},
  /* A conferencia de estoque no tablet (fase 2 da ESTOQUE-LIVRO-E-CONFERENCIA,
     26/09/2026). Mesma razao do recebimento: sem a area, /inventario ficaria
     fora de TELAS e o express.static a serviria sem sessao. */
  {id:'inventario',  nome:'Conferencia de estoque (contar e recontar)'},
  /* As devolucoes EM ANDAMENTO (spec DEVOLUCOES-ACOMPANHAMENTO, 03/11/2026).
     Mesma razao do inventario: sem a area, /devolucao-casos ficaria fora de
     TELAS e o pedido sem sessao cairia no next(). Quem decide e a chave. */
  {id:'devolucao_casos', nome:'Devolucoes em andamento'},
  /* SOB MEDIDA (02/09/2026). A fabrica tem duas operacoes: a de medida padrao,
     que vende pelo Mercado Livre, e a sob medida, que corta tecido contra o
     pedido do cliente. Ate aqui a segunda vivia num segundo servidor, com um
     segundo cadastro de pessoas — e desligar alguem exigia lembrar dos dois.

     Como areas do PCP, a liberacao passa a ser uma linha na MESMA tela em que
     se libera revisao ou carregamento, e o desligamento vale para tudo de uma
     vez. Quem traduz area em papel la dentro e `tecido/nucleo/acesso.js`. */
  {id:'sobmedida',     nome:'Sob medida - bancada (corte, sobras, etiquetas)'},
  {id:'sobmedida_adm', nome:'Sob medida - cadastros e parametros'}
];

// O caminho onde o modulo sob medida esta montado. Constante porque o auth e o
// server.js precisam concordar, e um deles concordando sozinho e uma tela
// servida sem sessao (armadilha #3).
const SOBMEDIDA='/sobmedida';

const TELAS={
  '/':'admin','/admin':'admin','/index.html':'admin',
  '/painel':'painel','/painel.html':'painel',
  '/relatorios':'relatorios','/relatorios.html':'relatorios',
  /* A 905 Minha produção (RELATORIOS-UNIFICADOS, 08/11/2026): fora desta lista,
     sem sessão, o pedido cairia no static (armadilha #3 por outra porta). */
  '/minha-producao':'minha_producao','/minha-producao.html':'minha_producao',
  '/planejamento':'necessidade','/planejamento.html':'necessidade',
  '/operador':'operador','/operador.html':'operador',
  '/devolucao':'devolucao','/devolucao.html':'devolucao',
  '/montagem':'montagem','/montagem.html':'montagem',
  '/embalagem':'embalagem','/embalagem.html':'embalagem',
  /* /expedicao (a antiga 203) só redireciona para a 103 desde 05/11/2026; fica na
     lista para quem não tem sessão ir ao login, e não cair no static. */
  '/expedicao':'expedicao','/expedicao.html':'expedicao',
  '/carregamento':'carregamento','/carregamento.html':'carregamento',
  '/recebimento':'recebimento','/recebimento.html':'recebimento',
  '/inventario':'inventario','/inventario.html':'inventario',
  '/devolucao-casos':'devolucao_casos','/devolucao-casos.html':'devolucao_casos',
  '/coleta-horarios':'coleta_horarios','/coleta-horarios.html':'coleta_horarios',
  '/material-extra':'material_extra','/material-extra.html':'material_extra',   // a 106 (FICHAS-NO-CADASTRO-UNICO)
  /* A producao da medida padrao (PRODUCAO-MAPA-E-MOTOR v7, §14): telas fora do
     /admin/, entao entram aqui, senao sem sessao seriam servidas do disco (#3). */
  '/montagem-persiana':'montagem_persiana','/montagem-persiana.html':'montagem_persiana',
  '/corte-tecido':'corte_tecido','/corte-tecido.html':'corte_tecido',
  '/serralheria':'serralheria','/serralheria.html':'serralheria',
  /* A 906 Parâmetros (ARRUMAR-O-LUGAR fase 3, 11/11/2026): tela fora do /admin/,
     então entra aqui, senão sem sessão ela seria servida do disco (#3). */
  '/parametros':'parametros','/parametros.html':'parametros',
  /* A 907 Manual (spec MANUAL-DO-SISTEMA, fase 1, 21/11/2026): tela fora do
     /admin/, então entra aqui, senão sem sessão ela seria servida do disco (#3). */
  '/manual':'manual','/manual.html':'manual',
  /* COMPRAS-E-RECEBIMENTO (07/11/2026): a 503 Almoxarifado e a 504 Contagem de
     material. Fora desta lista, sem sessao, o pedido cairia no next() e a tela
     seria servida do disco — o teste de seguranca da §10 pegou a 503 com 200
     na primeira rodada. Quem decide de verdade e a chave (permDaRota). */
  '/almoxarifado':'almoxarifado','/almoxarifado.html':'almoxarifado',
  '/contagem-material':'contagem_material','/contagem-material.html':'contagem_material',
  /* A escolha de setor. O '*' quer dizer QUALQUER SESSAO: nao ha area para
     escolher onde trabalhar. Ela precisa estar nesta lista de todo jeito —
     fora dela, o pedido cairia no next() e o express.static entregaria o
     arquivo do disco sem sessao nenhuma (armadilha #3 da secao 10). */
  '/setor':'*','/setor.html':'*'
};
/* AS TELAS DO ADMIN (fase 5 da ACESSO-POR-TELA-E-NIVEL): cada aba virou uma
   tela `/admin/...`, e elas entram nesta lista protegida a partir do mapa —
   fora dela, sem sessao, o pedido cairia no next() (armadilha #3). */
try{ require('./telas').TELAS.forEach(t=>{ if(t.rota.indexOf('/admin/')===0) TELAS[t.rota]='admin'; }); }catch(e){}

const API_ADMIN=['/api/teste','/api/usuarios','/api/estoque','/api/alvo','/api/backup'];
const LIVRE=['/login','/login.html','/nav.js','/favicon.ico'];

module.exports=function(app, db){
  db.exec("CREATE TABLE IF NOT EXISTS usuarios(id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, salt TEXT NOT NULL, pin_hash TEXT NOT NULL, areas TEXT NOT NULL DEFAULT '', ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT DEFAULT (datetime('now','localtime')), pin_curto INTEGER NOT NULL DEFAULT 1, fora_rodizio INTEGER DEFAULT 0, nivel TEXT, pin_trocado_em TEXT, sessao_sem_corte INTEGER, sessao_sem_inativo INTEGER, varios_aparelhos INTEGER)");
  /* PIN DE 6 DIGITOS (ACESSOS-UNIFICADOS fase 5-A, 21/10/2026). `pin_curto=1`
     quer dizer "esta pessoa ainda entra com o PIN de 4 e tem que trocar". O
     hash nao diz o tamanho do PIN, entao a marca e uma coluna: quem ja estava
     no banco nasce marcado, porque ate aqui todo PIN era de 4. Ela so vira 0
     quando um PIN de 6 e gravado (troca pela pessoa ou pelo cadastro).

     A troca e cobrada no USO, nao so no login: a sessao dura 1 ano e os
     tablets quase nunca passam pela tela de PIN. */
  try{ db.exec('ALTER TABLE usuarios ADD COLUMN pin_curto INTEGER NOT NULL DEFAULT 1'); }catch(e){ /* ja existe */ }
  /* FORA DO RODIZIO DA CONTAGEM (ESTOQUE-LIVRO-E-CONFERENCIA v2, §6.5,
     04/11/2026): folga, ferias, afastamento. Quem liga e desliga e quem tem
     contagem.planejar (inventario_route). No fim, por ALTER (§17). */
  try{ db.exec('ALTER TABLE usuarios ADD COLUMN fora_rodizio INTEGER DEFAULT 0'); }catch(e){ /* ja existe */ }
  /* O NIVEL DA PESSOA (spec ACESSO-POR-TELA-E-NIVEL, fase 3): o teto do que ela
     alcanca. Depois do fora_rodizio, na ordem do CREATE (§17). A migracao (o maior nivel que cada um ja alcanca) e o acesso.js.
     ⚠️ SEM DEFAULT, DE PROPOSITO: vazio quer dizer "sem nivel gravado" (a
     linha nasceu por SQL direto, um teste ou um script) e nao corta nada; a
     pessoa criada pela tela nasce `operacao`, gravado aqui no `criar`. */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().every(c=>c.name!=='nivel')) db.exec("ALTER TABLE usuarios ADD COLUMN nivel TEXT"); }catch(e){ console.log('[auth] coluna nivel falhou: '+e.message); }
  /* QUANDO O PIN FOI TROCADO (LOGIN-PESSOAL fase 1, 26/11/2026). Trocar o PIN
     (pela propria pessoa ou zerado pelo administrador) derruba as outras
     sessoes dela; o cookie de antes, sem numero de sessao, nao tem linha para
     fechar — ele deixa de valer quando esta coluna tem data. Vazio: o PIN
     nunca foi trocado depois do deploy, e nada muda. No fim, como o SQLite
     acrescenta (§17). */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().every(c=>c.name!=='pin_trocado_em')) db.exec("ALTER TABLE usuarios ADD COLUMN pin_trocado_em TEXT"); }catch(e){ console.log('[auth] coluna pin_trocado_em falhou: '+e.message); }
  /* A ENTRADA E A SAIDA DO LOGIN (QUEM-FEZ-E-REVISAO fase 6, 05/11/2026). Uma
     linha de `sessao` por login — quem, quando entrou, quando e COMO saiu
     (logout, bloqueado, expirou), o IP e o aparelho —, e cada coisa que
     acontece com ela em `sessao_evento`: login, logout, troca de setor,
     troca de PIN, a que caiu porque a pessoa foi bloqueada e a que expirou.
     E a base do relogio de aba do PCP-CONTROLE-E-VISAO (fase 2 de la).

     ⚠️ FICAM FORA DO MODO TESTE (`TABELAS` do teste_route.js), de proposito:
     o login feito com o modo ligado e um login de verdade, e apagar ao
     encerrar o teste tiraria da historia quem esteve no sistema.

     ⚠️ O COOKIE DE ANTES (so com o id) CONTINUA VALENDO: a sessao dura 1 ano e
     os tablets quase nunca passam pela tela de PIN. Ninguem e deslogado pelo
     deploy; o que ele faz vira evento com quem e quando, sem `sessao_id` — o
     passado nao se reconstroi. */
  db.exec(`CREATE TABLE IF NOT EXISTS sessao (
      id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, usuario_nome TEXT,
      entrou_em TEXT DEFAULT (datetime('now','localtime')), saiu_em TEXT, como_saiu TEXT,
      ip TEXT, aparelho TEXT, derrubada INTEGER, ultima_acao TEXT, aparelho_id TEXT);
    CREATE INDEX IF NOT EXISTS idx_sessao_aberta ON sessao(saiu_em);
    CREATE TABLE IF NOT EXISTS sessao_evento (
      id INTEGER PRIMARY KEY AUTOINCREMENT, sessao_id INTEGER, usuario_id INTEGER, usuario_nome TEXT,
      tipo TEXT NOT NULL, detalhe TEXT, em TEXT DEFAULT (datetime('now','localtime')), ip TEXT);
    CREATE INDEX IF NOT EXISTS idx_sessao_evento_usuario ON sessao_evento(usuario_id);`);
  /* A SESSAO DERRUBADA PELA TROCA DE PIN (LOGIN-PESSOAL fase 1): marcada em
     toda linha da pessoa, aberta OU fechada (③ REVISAO: a fechada pelo
     bloqueio ou pelo "Sair" voltava a valer depois da troca). No fim (§17). */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('sessao')").all().every(c=>c.name!=='derrubada')) db.exec("ALTER TABLE sessao ADD COLUMN derrubada INTEGER"); }catch(e){ console.log('[auth] coluna derrubada falhou: '+e.message); }
  /* O CORTE DAS 05:00 E OS MINUTOS SEM USO (LOGIN-PESSOAL fase 2, 18/12/2026).
     A sessao de todo mundo cai todo dia no corte (config.sessao_corte_hora,
     05:00) e depois de config.sessao_inatividade_min (15) minutos sem a pessoa
     fazer nada. "Fazer" e escrever (bipe, salvar) ou o aviso de toque/tecla da
     tela (POST /api/auth/ativo): a tela que se atualiza sozinha NAO conta, senao
     o tablet esquecido nunca cairia.
       - sessao.ultima_acao: a hora da ultima acao (vazia ate a primeira);
       - usuarios.sessao_sem_corte / sessao_sem_inativo: as duas marcas que so o
         Admin Geral poe, na 901 (a TV "Painel da fabrica" ganha as duas);
       - config.sessao_regra_desde: a hora do deploy, gravada UMA vez. O login
         aberto antes dela vale ate o primeiro corte DEPOIS dela, e nao cai por
         falta de uso: nenhum tablet cai na hora do deploy.
     Todas no fim, como o SQLite acrescenta (§17). */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('sessao')").all().every(c=>c.name!=='ultima_acao')) db.exec("ALTER TABLE sessao ADD COLUMN ultima_acao TEXT"); }catch(e){ console.log('[auth] coluna ultima_acao falhou: '+e.message); }
  ['sessao_sem_corte','sessao_sem_inativo'].forEach(function(col){
    try{ if(db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().every(c=>c.name!==col)) db.exec('ALTER TABLE usuarios ADD COLUMN '+col+' INTEGER'); }catch(e){ console.log('[auth] coluna '+col+' falhou: '+e.message); }
  });
  /* UMA SESSAO POR PESSOA (LOGIN-PESSOAL fase 3, 19/12/2026): a marca de quem
     pode ficar aberto em mais de um aparelho ao mesmo tempo. So o Admin Geral
     marca, na ficha da pessoa na 901; nasce desmarcada para todo mundo. No fim
     (§17), depois das duas marcas da fase 2. */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().every(c=>c.name!=='varios_aparelhos')) db.exec("ALTER TABLE usuarios ADD COLUMN varios_aparelhos INTEGER"); }catch(e){ console.log('[auth] coluna varios_aparelhos falhou: '+e.message); }
  /* O NUMERO DO APARELHO (LOGIN-PESSOAL fase 4, 21/12/2026): o IP e o da fabrica
     para todo mundo e o "aparelho" e so o navegador, entao nada dizia qual tablet
     e qual. O login da a cada navegador um numero proprio, num cookie assinado
     (`apar`) que nao depende de quem esta logado e nao sai no "Sair"; cada sessao
     grava o numero. E o que o rastro da 904 usa para dizer "o login de B abriu no
     tablet onde A trabalhava". No fim (§17), depois da fase 2. */
  try{ if(db.prepare("SELECT name FROM pragma_table_info('sessao')").all().every(c=>c.name!=='aparelho_id')) db.exec("ALTER TABLE sessao ADD COLUMN aparelho_id TEXT"); }catch(e){ console.log('[auth] coluna aparelho_id falhou: '+e.message); }
  /* O auth.js sobe antes de quem cria o `config` (mont_route): cria aqui, com o
     mesmo schema, senao a marca do deploy nao grava, calada (§10, #28). */
  db.exec('CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT)');
  const lerCfg=k=>{ try{ const r=db.prepare('SELECT valor FROM config WHERE chave=?').get(k); return r?r.valor:null; }catch(e){ return null; } };
  try{ db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('sessao_regra_desde',?)").run(RELOGIO.agora()); }catch(e){ console.log('[auth] marca da regra da sessao falhou: '+e.message); }
  const REGRA_DESDE=lerCfg('sessao_regra_desde')||RELOGIO.agora();
  /* LOGIN-PESSOAL fase 3: desde quando vale "uma sessao por pessoa", gravado UMA
     vez. A sessao aberta antes disso nunca conta como "outro aparelho" (③ REVISAO:
     ate a fase 2, entrar num aparelho nao fechava as outras linhas, e cada pessoa
     tem linhas velhas abertas de tablets onde ja nem esta) — ela fica ate cair
     pelas regras da fase 2, e ai fecha com o motivo dela. Ninguem cai no deploy. */
  try{ db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('sessao_um_desde',?)").run(RELOGIO.agora()); }catch(e){ console.log('[auth] marca da sessao por pessoa falhou: '+e.message); }
  const UM_DESDE=lerCfg('sessao_um_desde')||RELOGIO.agora();
  /* Desde quando a sessao grava o numero do aparelho (fase 4), gravado UMA vez: o
     rastro da 904 so olha dali para frente, e a tela diz a data. */
  try{ db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('sessao_aparelho_desde',?)").run(RELOGIO.agora()); }catch(e){ console.log('[auth] marca do aparelho falhou: '+e.message); }
  /* No minimo 3 minutos (③ REVISAO): o aviso de toque sai no maximo um por
     minuto, e com 1 minuto a sessao caia com a pessoa mexendo na tela. */
  const CORTE_PADRAO='05:00', INATIVO_PADRAO=15, INATIVO_MIN=3, INATIVO_MAX=480;
  const HORA_OK=/^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  /* Valor gravado impossivel vale como o padrao: nunca desliga a regra. */
  const horaCorte=()=>{ const v=lerCfg('sessao_corte_hora'); return HORA_OK.test(String(v||''))?v:CORTE_PADRAO; };
  const minutosSemUso=()=>{ const v=Number(lerCfg('sessao_inatividade_min')); return Number.isInteger(v)&&v>=INATIVO_MIN&&v<=INATIVO_MAX?v:INATIVO_PADRAO; };
  const paraData=t=>{ const [a,m,d]=t.slice(0,10).split('-').map(Number), [h,mi,se]=t.slice(11,19).split(':').map(Number); return new Date(a,m-1,d,h,mi,se||0); };
  const somarSeg=(t,seg)=>RELOGIO.formatar(new Date(paraData(t).getTime()+seg*1000));
  /* O ultimo corte que ja passou: hoje no horario, ou ontem se ainda nao chegou. */
  function ultimoCorte(agora){
    const c=agora.slice(0,10)+' '+horaCorte()+':00';
    return agora>=c?c:RELOGIO.somarDias(agora.slice(0,10),-1)+' '+horaCorte()+':00';
  }
  /* Por que esta sessao caiu agora (ou null). `ls` e a linha dela; sem linha, e
     o cookie de antes (sem numero), que so o corte derruba. */
  /* O corte so derruba quem esta dentro se ele aconteceu DEPOIS do deploy e
     depois da ultima troca da hora na 906 (③ REVISAO: mudar para uma hora que
     ja passou hoje derrubava a fabrica inteira no meio do turno). A hora nova
     vale do proximo corte em diante. */
  /* O corte que vale agora (ou null): o ultimo na hora de hoje, se ja aconteceu
     depois da ultima troca da hora; e o ultimo da hora ANTIGA, guardado na
     troca (③ REVISAO, 2a rodada: sem ele, a sessao que devia ter caido no corte
     da hora antiga, e o cookie sem numero, voltavam a valer ate o proximo corte
     na hora nova). Antes do deploy, corte nenhum. */
  function corteVigente(agora){
    const mudou=lerCfg('sessao_corte_desde'), novo=ultimoCorte(agora);
    let c=(!mudou||novo>mudou)?novo:null;
    const ant=lerCfg('sessao_corte_anterior');
    if(ant&&(!c||ant>c)) c=ant;
    return c&&c>REGRA_DESDE?c:null;
  }
  function venceu(u,ls,agora){
    const corte=corteVigente(agora);
    if(corte){
      /* O cookie de antes, sem numero, cai no primeiro corte depois do deploy
         para todo mundo (R-LOG-02), marcado ou nao: ele nao tem linha onde
         contar o uso, e ficaria aberto para sempre. */
      if(!ls) return 'corte_diario';
      if(!u.sessao_sem_corte && (!ls.entrou_em || ls.entrou_em<corte)) return 'corte_diario';
    }
    const lim=prazoSemUso(u,ls);
    if(lim && agora>lim) return 'inativo';
    return null;
  }
  /* A hora em que a sessao cai sem uso, ou null (marcada, ou aberta antes do deploy). */
  function prazoSemUso(u,ls){
    if(u.sessao_sem_inativo || !ls || !ls.entrou_em) return null;
    /* O login de antes do deploy nao cai por falta de uso: cai no corte. Quem
       so "nao cai no corte" nao teria corte nenhum, entao para ele o uso conta
       desde o deploy (③ REVISAO: senao ficava aberto para sempre). */
    let base=ls.entrou_em;
    if(ls.entrou_em<REGRA_DESDE){ if(!u.sessao_sem_corte) return null; base=REGRA_DESDE; }
    if(ls.ultima_acao&&ls.ultima_acao>base) base=ls.ultima_acao;
    return somarSeg(base,minutosSemUso()*60);
  }
  function restamSeg(u,ls){
    const lim=prazoSemUso(u,ls); if(!lim) return null;
    return Math.max(0,Math.round((paraData(lim)-paraData(RELOGIO.agora()))/1000));
  }
  const ipDe=req=>String((req&&req.headers&&req.headers['x-forwarded-for'])||(req&&req.socket&&req.socket.remoteAddress)||'').split(',')[0].trim()||null;
  const aparelhoDe=req=>{ const a=String((req&&req.headers&&req.headers['user-agent'])||'').slice(0,200); return a||null; };
  /* Registrar NUNCA derruba o login: o registro e historia, a entrada e o
     trabalho. Um erro aqui vai para o log, e a pessoa entra do mesmo jeito. */
  function sessEvento(sessaoId,u,tipo,detalhe,req){
    try{ db.prepare('INSERT INTO sessao_evento (sessao_id,usuario_id,usuario_nome,tipo,detalhe,ip) VALUES (?,?,?,?,?,?)')
      .run(sessaoId||null,u&&u.id!=null?u.id:null,u&&u.nome!=null?String(u.nome):null,tipo,detalhe==null?null:String(detalhe),ipDe(req)); }
    catch(e){ console.log('[auth] evento de sessao falhou: '+e.message); }
  }
  /* Fecha a sessao UMA vez: so a que ainda esta aberta. */
  function fecharSessao(sessaoId,como,u,req){
    if(!sessaoId) return false;
    try{
      const r=db.prepare("UPDATE sessao SET saiu_em=datetime('now','localtime'), como_saiu=? WHERE id=? AND saiu_em IS NULL").run(como,sessaoId);
      if(r.changes){ sessEvento(sessaoId,u,como,null,req); return true; }
    }catch(e){ console.log('[auth] fechar sessao falhou: '+e.message); }
    return false;
  }
  /* A sessao aberta ha mais de 1 ano (o Max-Age do cookie) ja nao vale no
     navegador: fecha como "expirou". Roda no boot e a cada login — o servidor
     nao fica sabendo da hora em que o cookie vence, entao fecha quando passa. */
  function fecharExpiradas(){
    try{
      const velhas=db.prepare("SELECT id,usuario_id,usuario_nome FROM sessao WHERE saiu_em IS NULL AND entrou_em < datetime('now','localtime','-365 days')").all();
      velhas.forEach(v=>fecharSessao(v.id,'expirou',{id:v.usuario_id,nome:v.usuario_nome},null));
    }catch(e){ console.log('[auth] sessoes expiradas falharam: '+e.message); }
  }
  fecharExpiradas();
  const PIN_OK=/^[0-9]{6}$/;
  const ERRO_PIN='O PIN tem que ter 6 números.';

  const arqSeg=path.join(__dirname,'.session_secret');
  let SEG;
  try{ SEG=fs.readFileSync(arqSeg,'utf8').trim(); }
  catch(e){ SEG=crypto.randomBytes(32).toString('hex'); fs.writeFileSync(arqSeg,SEG,{mode:0o600}); }

  const hash=(pin,salt)=>crypto.scryptSync(String(pin),salt,32).toString('hex');
  const assina=v=>crypto.createHmac('sha256',SEG).update(v).digest('hex').slice(0,32);

  // O seed do Administrador (1234) e a unica pessoa criada com PIN curto: ele
  // nasce marcado e cai na troca no primeiro uso.
  function criar(nome,pin,areas){
    const salt=crypto.randomBytes(16).toString('hex');
    // Pessoa nova nasce de nivel Operacao (spec ACESSO-POR-TELA-E-NIVEL): quem
    // sobe de nivel e o Admin Geral, pela tela de Acessos.
    return db.prepare("INSERT INTO usuarios(nome,salt,pin_hash,areas,pin_curto,nivel) VALUES(?,?,?,?,?,'operacao')")
      .run(nome,salt,hash(pin,salt),(areas||[]).join(','),PIN_OK.test(String(pin))?0:1);
  }
  function gravarPin(id,pin){
    const salt=crypto.randomBytes(16).toString('hex');
    db.prepare('UPDATE usuarios SET salt=?,pin_hash=?,pin_curto=0 WHERE id=?').run(salt,hash(pin,salt),id);
  }

  if(db.prepare('SELECT COUNT(*) c FROM usuarios').get().c===0){
    criar('Administrador','1234',AREAS.map(a=>a.id));
    console.log('[auth] usuario inicial: Administrador / PIN 1234 - TROQUE ASSIM QUE ENTRAR');
  }

  /* Por que a sessao deste pedido caiu: so os motivos que a tela de PIN explica. */
  const MOTIVOS=['inativo','corte_diario','troca_pin','pin_zerado','outro_aparelho'];
  function caiu(req,como,em){
    if(!req||MOTIVOS.indexOf(como)<0) return;
    req.sessaoCaiu=como;
    /* A hora em que o outro aparelho derrubou esta sessao: a tela de PIN diz
       "conectado a outro terminal as 09:12" (fase 3). So HH:MM. */
    if(como==='outro_aparelho'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(em||'')) req.sessaoCaiuEm=em.slice(11,16);
  }
  /* Derruba a sessao pela regra da fase 2: marca (o cookie nao volta a valer) e
     fecha a linha UMA vez, com o motivo. */
  function derrubar(sid,como,u,req){
    try{
      db.prepare('UPDATE sessao SET derrubada=1 WHERE id=?').run(sid);
      const r=db.prepare('UPDATE sessao SET saiu_em=?, como_saiu=? WHERE id=? AND saiu_em IS NULL').run(RELOGIO.agora(),como,sid);
      if(r.changes) sessEvento(sid,u,como,null,req);
    }catch(e){ console.log('[auth] derrubar sessao falhou: '+e.message); }
  }
  /* A acao da pessoa: a escrita e o aviso de toque. So a sessao com numero. */
  function marcarAcao(u){
    if(!u||!u.sessao) return;
    try{ db.prepare('UPDATE sessao SET ultima_acao=? WHERE id=?').run(RELOGIO.agora(),u.sessao); }
    catch(e){ console.log('[auth] marcar acao falhou: '+e.message); }
  }
  /* O que o cookie assinado diz ({id, s}), sem julgar a sessao; null se nao
     ha cookie ou a assinatura nao bate. */
  function lerCookie(req){
    const raw=(req&&req.headers&&req.headers.cookie)||'';
    const par=raw.split(';').map(s=>s.trim()).find(s=>s.startsWith('sess='));
    if(!par) return null;
    let val; try{ val=decodeURIComponent(par.slice(5)); }catch(e){ return null; }
    const i=val.lastIndexOf('.');
    if(i<0) return null;
    const corpo=val.slice(0,i), sig=val.slice(i+1);
    if(assina(corpo)!==sig) return null;
    try{ return JSON.parse(Buffer.from(corpo,'base64').toString('utf8')); }catch(e){ return null; }
  }
  function lerSessao(req){
    const o=lerCookie(req);
    if(!o) return null;
    try{
      let u;
      try{ u=db.prepare('SELECT id,nome,areas,ativo,pin_curto,pin_trocado_em,sessao_sem_corte,sessao_sem_inativo FROM usuarios WHERE id=?').get(o.id); }
      catch(e){ u=db.prepare('SELECT id,nome,areas,ativo,pin_curto,pin_trocado_em FROM usuarios WHERE id=?').get(o.id); }
      /* Bloqueado no cadastro: a sessao cai (como sempre) e, se ela tem
         numero, fecha como "bloqueado" — uma vez so, nao a cada pedido. */
      if(!u||!u.ativo){ if(u&&Number.isInteger(o.s)) fecharSessao(o.s,'bloqueado',{id:u.id,nome:u.nome},req); return null; }
      /* O PIN TROCADO DERRUBA AS OUTRAS SESSOES (LOGIN-PESSOAL fase 1): a
         sessao fechada pela troca nao vale mais; e o cookie de antes, sem
         numero, nao vale depois de qualquer troca. A sessao fechada por
         "Sair" continua como era (a fase 3 da spec muda isso). */
      /* A linha tem que ser DESTA pessoa (um backup restaurado reaproveita
         numeros); linha que nao existe e julgada como o cookie sem numero.
         E a consulta que falha (a coluna nao subiu) NAO tranca ninguem: vai
         ao log e a sessao segue — como o resto do portao (③ REVISAO). */
      let ls, falhou=false;
      try{ ls=Number.isInteger(o.s)?db.prepare('SELECT derrubada,como_saiu,entrou_em,saiu_em,ultima_acao FROM sessao WHERE id=? AND usuario_id=?').get(o.s,u.id):undefined; }
      catch(e){ console.log('[auth] conferir sessao derrubada falhou: '+e.message); ls={derrubada:0}; falhou=true; }
      /* A SESSAO FECHADA NAO VALE MAIS (fase 3): pelo "Sair", pelo outro
         aparelho, por qualquer motivo. Ate a fase 2 o cookie de quem saiu
         continuava valendo no servidor. */
      if(ls){ if(ls.derrubada||ls.saiu_em){ caiu(req,ls.como_saiu,ls.saiu_em); return null; } }
      else if(u.pin_trocado_em) return null;
      /* O corte das 05:00 e os minutos sem uso (fase 2). A consulta que falhou
         nao derruba ninguem, como acima. Caiu: a linha fecha UMA vez, marcada
         como derrubada, e o pedido sabe por que (a tela de PIN diz). */
      let restam=null;
      if(!falhou){
        const agora=RELOGIO.agora();
        const como=venceu(u,ls,agora);
        if(como){ if(ls) derrubar(o.s,como,u,req); caiu(req,como); return null; }
        restam=restamSeg(u,ls);
      }
      const s={id:u.id,nome:u.nome,areas:u.areas.split(',').filter(Boolean),trocarPin:!!u.pin_curto};
      /* O numero da sessao viaja escondido: nao entra no `...u` do
         /api/auth/eu, e a tela nao precisa dele. */
      Object.defineProperty(s,'sessao',{value:Number.isInteger(o.s)?o.s:null,enumerable:false});
      Object.defineProperty(s,'restamSeg',{value:restam,enumerable:false});
      return s;
    }catch(e){ return null; }
  }

  const tem=(u,a)=>!!u&&(a==='*'||u.areas.includes('admin')||u.areas.includes(a));

  const falhas={};
  function bloqueado(id){
    const f=falhas[id];
    return f&&f.n>=5&&(Date.now()-f.t)<60000;
  }

  const negaTela=res=>res.status(403).send('<body style="font-family:system-ui;padding:40px"><h2>Sem permissao</h2><p>Voce nao tem acesso a esta tela.</p><a href="/login">Entrar com outro usuario</a></body>');

  // auditoria (secao 7): o modulo de acesso expoe auditar() via app.locals apos
  // subir. Aqui so registra; nunca deixa o log derrubar a acao.
  const aud=(reqOrShim,cat,acao,alvo,det)=>{ const ac=app.locals.acesso;
    try{ if(ac&&ac.auditar) ac.auditar(reqOrShim,cat,acao,alvo,det); }catch(e){} };

  app.use(function(req,res,next){
    const p=req.path;
    if(LIVRE.includes(p)||p.startsWith('/api/auth/')) return next();
    const u=lerSessao(req);
    req.usuario=u;
    /* A escrita e uso (fase 2): o bipe e o salvar seguram a sessao; a leitura
       que a tela faz sozinha, nao. */
    if(u && req.method!=='GET' && req.method!=='HEAD') marcarAcao(u);
    /* PIN DE 4 DIGITOS: ate trocar, nada alem do login e da propria troca
       (fase 5-A). Fica ANTES do desvio do sob medida, para valer la tambem.
       Arquivo de apoio (.js, .css, imagem) segue o caminho normal: so tela
       e API sao barradas. A tela leva o `r`, para o tablet voltar a estacao
       dele depois da troca. */
    if(u&&u.trocarPin){
      if(p.startsWith('/api/')||p.startsWith(SOBMEDIDA+'/api/'))
        return res.status(403).json({erro:'trocar_pin'});
      if(!/\.[a-z0-9]+$/i.test(p)||/\.html$/i.test(p)) return res.redirect('/login?trocar=1&r='+encodeURIComponent(req.originalUrl));
    }
    /* SOB MEDIDA — o modulo montado em /sobmedida tem portao proprio
       (tecido/montar.js): ele traduz area do PCP em papel e confere permissao
       por chave, tela a tela. Aqui so se passa a sessao adiante.

       Fica ANTES do modelo novo de acesso de proposito. O `decidir()` nao
       conhece estes caminhos, e decidir por omissao seria arbitrario nos dois
       sentidos: liberar tudo abriria o corte a quem nao tem area, negar tudo
       trancaria quem tem. Um dono so por caminho. */
    /* A sessao que CAIU agora (corte, sem uso, PIN trocado) responde aqui,
       nas duas operacoes, dizendo por que — a tela de PIN explica. O sob
       medida sem sessao, sem motivo, segue para o portao dele, como sempre. */
    const ehSm=p===SOBMEDIDA||p.startsWith(SOBMEDIDA+'/');
    const api=p.startsWith('/api/')||p.startsWith(SOBMEDIDA+'/api/');
    if(!u&&req.sessaoCaiu){
      if(api) return res.status(401).json({erro:'nao_logado',ok:false,motivo:'nao_logado',sessao_caiu:req.sessaoCaiu,caiu_em:req.sessaoCaiuEm||null,mensagem:'A sessão encerrou. Entre de novo.'});
      if(ehSm||TELAS[p]) return res.redirect('/login?r='+encodeURIComponent(req.originalUrl)+'&caiu='+req.sessaoCaiu+(req.sessaoCaiuEm?'&as='+encodeURIComponent(req.sessaoCaiuEm):''));
    }
    if(ehSm) return next();
    const area=TELAS[p];
    if(!u){
      if(api) return res.status(401).json({erro:'nao_logado'});
      if(area) return res.redirect('/login?r='+encodeURIComponent(req.originalUrl));
      return next();
    }
    // FASE 3 do controle de acesso: com o modo 'novo' ligado, o modelo de
    // permissoes decide. Qualquer erro no modelo novo cai no antigo abaixo —
    // um bug no controle novo nunca tranca ninguem.
    const ac=app.locals.acesso;
    if(ac&&ac.modoAcesso&&ac.modoAcesso()==='novo'){
      try{
        const d=ac.decidir(u,p,req.method);
        if(!d.ok){
          // registra a negativa (mutacoes e telas; leituras GET de API sao
          // ignoradas para nao afogar a auditoria com polling)
          if(req.method!=='GET' || !api) aud(req,'seguranca','acesso_negado',p,'chave='+(d.chave||''));
          return api?res.status(403).json({erro:'sem_permissao',chave:d.chave}):negaTela(res);
        }
        return next();
      }catch(e){ /* fallback pro modelo antigo */ }
    }
    if(area&&!tem(u,area)) return negaTela(res);
    // A tarja do modo teste aparece para todos tambem no modo antigo (§11): so o
    // booleano, so GET. O resto do /api/teste continua de admin.
    if(api&&req.method==='GET'&&p==='/api/teste/ativo') return next();
    if(api&&API_ADMIN.some(x=>p.startsWith(x))&&!tem(u,'admin')) return res.status(403).json({erro:'sem_permissao'});
    next();
  });

  app.get('/login',(req,res)=>res.sendFile(path.join(__dirname,'public','login.html')));

  app.get('/api/auth/pessoas',(req,res)=>
    res.json(db.prepare('SELECT id,nome FROM usuarios WHERE ativo=1 ORDER BY nome').all()));

  /* HTTPS (fase 5-B). O Traefik recebe o https e repassa ao PCP em http,
     avisando pelo X-Forwarded-Proto; quando ele diz https, o cookie ganha
     Secure e o navegador nunca mais o manda por http. Pelo endereco velho
     (http://…:3010) o cookie sai SEM Secure: enquanto a porta estiver aberta
     na transicao, um Secure ali faria ninguem conseguir logar.
     O cabecalho pode ser forjado por quem chama a :3010 direto, mas o unico
     efeito e o proprio cookie dele ficar mais restrito. */
  const seguro=req=>String(req.headers['x-forwarded-proto']||'').split(',')[0].trim().toLowerCase()==='https'?'; Secure':'';

  /* Abre a linha da sessao e manda o cookie com o numero dela. O login usa, e
     a troca de PIN feita pelo cookie de antes (sem numero) tambem: sem isso a
     pessoa cairia do proprio tablet ao trocar. */
  /* O numero do aparelho que o cookie `apar` traz, se a assinatura bate; senao
     null (o login da um novo). Escolher o numero a mao nao vale: sem o segredo,
     ninguem se poe no tablet de outra pessoa. */
  function aparelhoDoCookie(req){
    const raw=(req&&req.headers&&req.headers.cookie)||'';
    const par=raw.split(';').map(s=>s.trim()).find(s=>s.startsWith('apar='));
    if(!par) return null;
    let val; try{ val=decodeURIComponent(par.slice(5)); }catch(e){ return null; }
    const i=val.lastIndexOf('.');
    if(i<1) return null;
    const num=val.slice(0,i);
    return /^[0-9a-f]{16}$/.test(num)&&assina('apar:'+num)===val.slice(i+1)?num:null;
  }
  function abrirSessao(u,req,res,tipo){
    let sessaoId=null;
    const veio=aparelhoDoCookie(req), apar=veio||crypto.randomBytes(8).toString('hex');
    try{ sessaoId=db.prepare('INSERT INTO sessao (usuario_id,usuario_nome,ip,aparelho,entrou_em,aparelho_id) VALUES (?,?,?,?,?,?)')
      .run(u.id,u.nome,ipDe(req),aparelhoDe(req),RELOGIO.agora(),apar).lastInsertRowid; }
    catch(e){ console.log('[auth] abrir sessao falhou: '+e.message); }
    sessEvento(sessaoId,u,tipo,null,req);
    const corpo=Buffer.from(JSON.stringify(sessaoId?{id:u.id,s:Number(sessaoId)}:{id:u.id})).toString('base64');
    const cookies=['sess='+encodeURIComponent(corpo+'.'+assina(corpo))+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'+seguro(req)];
    /* O cookie do aparelho so sai quando nao veio (ou veio adulterado): o que ja
       esta certo nao muda. */
    if(!veio) cookies.push('apar='+encodeURIComponent(apar+'.'+assina('apar:'+apar))+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'+seguro(req));
    res.setHeader('Set-Cookie',cookies);
    return sessaoId;
  }
  /* Troca o PIN e derruba as outras sessoes da pessoa (LOGIN-PESSOAL fase 1),
     NUMA TRANSACAO SO (③ REVISAO): se derrubar falha, o PIN nao muda e a rota
     responde erro — a tela nunca diz "os outros aparelhos foram
     desconectados" sem que tenham sido. Toda linha da pessoa, menos a
     `manter`, fica marcada como derrubada (aberta ou fechada); as abertas
     fecham com o motivo; e a hora da troca derruba o cookie de antes, sem
     numero de sessao. */
  const trocarPinEDerrubar=db.transaction((uid,pin,manter,como)=>{
    gravarPin(uid,pin);
    db.prepare("UPDATE usuarios SET pin_trocado_em=datetime('now','localtime') WHERE id=?").run(uid);
    const abertas=db.prepare('SELECT id,usuario_id,usuario_nome FROM sessao WHERE usuario_id=? AND saiu_em IS NULL AND id IS NOT ?').all(uid,manter||null);
    db.prepare('UPDATE sessao SET derrubada=1 WHERE usuario_id=? AND id IS NOT ?').run(uid,manter||null);
    abertas.forEach(v=>{
      db.prepare("UPDATE sessao SET saiu_em=datetime('now','localtime'), como_saiu=? WHERE id=? AND saiu_em IS NULL").run(como,v.id);
      sessEvento(v.id,{id:v.usuario_id,nome:v.usuario_nome},como,null,null);
    });
  });

  /* UMA SESSAO POR PESSOA (LOGIN-PESSOAL fase 3, R-LOG-04). Ao entrar:
       1. a sessao que ESTE aparelho carregava (o cookie do pedido, de quem for)
          fecha calada como `novo_login`: entrar de novo no mesmo tablet, ou
          outra pessoa entrar nele, nao e "outro aparelho";
       2. cada outra sessao aberta da pessoa que JA tinha caido pela regra da
          fase 2 (o corte, os minutos sem uso) fecha pelo motivo dela, sem
          aviso: sem isso, a sessao esquecida no banco faria o aviso falso;
       3. a que ainda valia fecha como `outro_aparelho`, marcada como
          derrubada — o aparelho dela vai ao PIN dizendo a hora —, e conta no
          `derrubou` da resposta, que a tela de PIN avisa uma vez.
     Quem tem `varios_aparelhos` (so o Admin Geral marca, na 901) pula o 3.
     Falhar aqui vai ao log e NAO impede a entrada. */
  function fecharOutras(u,req){
    let n=0;
    try{
      const agora=RELOGIO.agora();
      const este=lerCookie(req);
      if(este&&Number.isInteger(este.s)){
        const l=db.prepare('SELECT id,usuario_id,usuario_nome FROM sessao WHERE id=? AND usuario_id=? AND saiu_em IS NULL').get(este.s,este.id);
        if(l){
          db.prepare('UPDATE sessao SET derrubada=1, saiu_em=?, como_saiu=? WHERE id=?').run(agora,'novo_login',l.id);
          sessEvento(l.id,{id:l.usuario_id,nome:l.usuario_nome},'novo_login',null,req);
        }
      }
      const abertas=db.prepare('SELECT id,entrou_em,ultima_acao FROM sessao WHERE usuario_id=? AND saiu_em IS NULL').all(u.id);
      /* a sessao de antes do deploy da fase 3 so e poupada ate o primeiro corte
         depois dele (③ REVISAO, 2a rodada): quem tem as duas marcas de "nao cai"
         nunca cai pela fase 2, e o aparelho antigo dele ficaria aberto para sempre. */
      /* pelo corte que VALE (corteVigente olha também a hora antiga guardada na
         troca, ③ REVISAO rodada 3: trocar a hora para mais tarde nao religa a graca) */
      const cv=corteVigente(agora), graca=!cv||cv<=UM_DESDE;
      abertas.forEach(l=>{
        const como=venceu(u,l,agora);
        if(como){ derrubar(l.id,como,u,req); return; }
        if(u.varios_aparelhos||(graca&&l.entrou_em<UM_DESDE)) return;
        derrubar(l.id,'outro_aparelho',u,req);
        n++;
      });
    }catch(e){ console.log('[auth] fechar as outras sessoes falhou: '+e.message); }
    return n;
  }

  app.post('/api/auth/login',(req,res)=>{
    const {id,pin}=req.body||{};
    const shim=n=>({usuario:{id:id||null,nome:n||''},headers:req.headers,socket:req.socket});
    if(bloqueado(id)){ aud(shim(),'acesso','bloqueio',String(id||''),'5 PINs errados'); return res.status(429).json({erro:'Muitas tentativas. Aguarde 1 minuto.'}); }
    const u=db.prepare('SELECT * FROM usuarios WHERE id=? AND ativo=1').get(id);
    if(!u||hash(pin,u.salt)!==u.pin_hash){
      const f=falhas[id]||{n:0,t:0};
      falhas[id]={n:(Date.now()-f.t<60000?f.n:0)+1,t:Date.now()};
      aud(shim(u&&u.nome),'acesso','pin_errado',String(id||''),'');
      return res.status(401).json({erro:'PIN incorreto'});
    }
    delete falhas[id];
    fecharExpiradas();
    const derrubou=fecharOutras(u,req);
    abrirSessao(u,req,res,'login');
    aud({usuario:{id:u.id,nome:u.nome},headers:req.headers,socket:req.socket},'acesso','login',u.nome,'');
    const areasU=u.areas.split(',').filter(Boolean);
    res.json({ok:true,nome:u.nome,areas:areasU,destino:destino(areasU),trocar_pin:!!u.pin_curto,derrubou});
  });

  /* A pessoa troca o proprio PIN. Exige o PIN ATUAL: num tablet deixado
     logado, qualquer um que passasse trocaria o PIN de quem esta na sessao.
     O PIN atual errado conta na MESMA trava do login (5 erros, 1 minuto),
     senao esta rota viraria a porta para chutar PIN. */
  app.post('/api/auth/trocar-pin',(req,res)=>{
    const s=lerSessao(req);
    if(!s) return res.status(401).json({erro:'nao_logado'});
    const {atual,novo}=req.body||{};
    const quem={usuario:{id:s.id,nome:s.nome},headers:req.headers,socket:req.socket};
    if(bloqueado(s.id)) return res.status(429).json({erro:'Muitas tentativas. Aguarde 1 minuto.'});
    const u=db.prepare('SELECT * FROM usuarios WHERE id=? AND ativo=1').get(s.id);
    if(!u||hash(atual,u.salt)!==u.pin_hash){
      const f=falhas[s.id]||{n:0,t:0};
      falhas[s.id]={n:(Date.now()-f.t<60000?f.n:0)+1,t:Date.now()};
      aud(quem,'acesso','pin_errado',String(s.id),'troca de PIN');
      return res.status(401).json({erro:'PIN atual incorreto'});
    }
    delete falhas[s.id];
    if(!PIN_OK.test(String(novo==null?'':novo))) return res.status(400).json({erro:ERRO_PIN});
    if(String(novo)===String(atual)) return res.status(400).json({erro:'O PIN novo tem que ser diferente do de hoje.'});
    try{ trocarPinEDerrubar(s.id,String(novo),s.sessao,'troca_pin'); }
    catch(e){ console.log('[auth] troca de PIN falhou: '+e.message); return res.status(500).json({erro:'Não deu para trocar o PIN. Nada foi mudado; tente de novo.'}); }
    aud(quem,'acesso','troca_pin',s.nome,'');
    sessEvento(s.sessao,s,'troca_pin',null,req);
    if(!s.sessao) abrirSessao(u,req,res,'login');
    res.json({ok:true,destino:destino(s.areas)});
  });

  app.post('/api/auth/logout',(req,res)=>{
    const u=lerSessao(req);
    if(u){
      aud({usuario:u,headers:req.headers,socket:req.socket},'acesso','logout',u.nome,'');
      // O evento sempre (com ou sem numero); a sessao fecha uma vez so.
      sessEvento(u.sessao,u,'logout',null,req);
      if(u.sessao){ try{ db.prepare("UPDATE sessao SET saiu_em=datetime('now','localtime'), como_saiu='logout' WHERE id=? AND saiu_em IS NULL").run(u.sessao); }catch(e){} }
    }
    res.setHeader('Set-Cookie','sess=; Path=/; Max-Age=0'+seguro(req));
    res.json({ok:true});
  });

  /* A TROCA DE SETOR: a /setor e os atalhos "Sob medida →" e "Medida padrao →"
     avisam aqui ao clicar (fase 6). So registra; nao muda nada da sessao nem do
     destino. Sem sessao, 401 e nada grava; destino fora da lista, 400. */
  const SETORES=['padrao','sobmedida'];
  app.post('/api/auth/setor',(req,res)=>{
    const u=lerSessao(req);
    if(!u) return res.status(401).json({erro:'nao_logado'});
    const para=String((req.body||{}).para||'');
    if(SETORES.indexOf(para)<0) return res.status(400).json({erro:'Setor desconhecido.'});
    sessEvento(u.sessao,u,'troca_setor',para,req);
    res.json({ok:true});
  });

  app.get('/api/auth/eu',(req,res)=>{
    const u=lerSessao(req);
    /* `sessao_uso`: quantos segundos faltam para cair sem uso (null: a pessoa nao
       cai por falta de uso) e os minutos da regra — o aviso de 1 minuto da tela. */
    res.json(u?{logado:true,...u,destino:destino(u.areas),sessao_uso:{restam_seg:u.restamSeg,inatividade_min:minutosSemUso()}}
              :{logado:false,sessao_caiu:req.sessaoCaiu||null,caiu_em:req.sessaoCaiuEm||null});
  });

  /* O AVISO DE TOQUE (LOGIN-PESSOAL fase 2): a tela manda quando ha toque,
     tecla ou bipe (no maximo um por minuto), e a sessao renova. Rota do portao,
     como o logout: nao tem chave. Sessao que ja caiu nao volta (401). */
  app.post('/api/auth/ativo',(req,res)=>{
    const u=lerSessao(req);
    if(!u) return res.status(401).json({erro:'nao_logado',sessao_caiu:req.sessaoCaiu||null,caiu_em:req.sessaoCaiuEm||null});
    marcarAcao(u);
    const de=lerSessao(req);
    res.json({ok:true,restam_seg:de?de.restamSeg:null});
  });

  /* A HORA DO CORTE E OS MINUTOS SEM USO, na 906 Parametros. Ler: quem abre a
     906 (o portao decide). Mudar: so o Admin Geral (sao de seguranca). Campo
     ausente fica; valor impossivel e 400 dizendo qual, e NADA grava. */
  /* Os minutos do rastro da 904 (fase 4): a conta e do rastro_dominio, e o
     numero mora aqui, ao lado dos minutos sem uso, porque e de seguranca. */
  const RASTRO=require('./rastro_dominio');
  app.get('/api/config/sessao',(req,res)=>res.json({corte_hora:horaCorte(),inatividade_min:minutosSemUso(),
    padrao:{corte_hora:CORTE_PADRAO,inatividade_min:INATIVO_PADRAO},min_min:INATIVO_MIN,max_min:INATIVO_MAX,
    rastro_min:RASTRO.minutos(db),rastro_min_min:RASTRO.MIN,rastro_min_max:RASTRO.MAX,rastro_padrao:RASTRO.PADRAO}));
  app.post('/api/config/sessao',(req,res)=>{
    if(!QUEM.exigir(req,res)) return;
    const ac=app.locals.acesso;
    let ag=false; try{ ag=!!(ac&&ac.ehAdminGeral&&ac.ehAdminGeral(req.usuario.id)); }catch(e){}
    if(!ag) return res.status(403).json({erro:'Só o Admin Geral muda a hora do corte e os minutos sem uso.'});
    const b=req.body||{}, grava=[];
    if(b.corte_hora!==undefined){
      const h=String(b.corte_hora).trim();
      if(!HORA_OK.test(h)) return res.status(400).json({erro:'Hora do corte inválida: escreva no formato 05:00 (de 00:00 a 23:59).'});
      grava.push(['sessao_corte_hora',h]);
    }
    if(b.inatividade_min!==undefined){
      const t=String(b.inatividade_min).trim(), n=Number(t);
      if(!/^[0-9]+$/.test(t)||!Number.isSafeInteger(n)||n<INATIVO_MIN||n>INATIVO_MAX) return res.status(400).json({erro:'Minutos sem uso inválidos: um número inteiro de '+INATIVO_MIN+' a '+INATIVO_MAX+'.'});
      grava.push(['sessao_inatividade_min',String(n)]);
    }
    if(b.rastro_min!==undefined){
      const t=String(b.rastro_min).trim(), n=Number(t);
      if(!/^[0-9]+$/.test(t)||!Number.isSafeInteger(n)||n<RASTRO.MIN||n>RASTRO.MAX) return res.status(400).json({erro:'Minutos do rastro inválidos: um número inteiro de '+RASTRO.MIN+' a '+RASTRO.MAX+'.'});
      grava.push(['rastro_conferencia_min',String(n)]);
    }
    const antes={corte_hora:horaCorte(),inatividade_min:minutosSemUso(),rastro_min:RASTRO.minutos(db)};
    /* A hora que mudou vale do proximo corte: grava quando mudou. */
    const horaMudou=grava.some(([k,v])=>k==='sessao_corte_hora'&&v!==antes.corte_hora);
    /* O corte que ja valia na hora antiga continua valendo (calculado ANTES de gravar). */
    const anterior=horaMudou?corteVigente(RELOGIO.agora()):null;
    db.transaction(()=>{
      if(anterior) db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_corte_anterior',?)").run(anterior);
      grava.forEach(([k,v])=>db.prepare('INSERT OR REPLACE INTO config (chave,valor) VALUES (?,?)').run(k,v));
      if(horaMudou) db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('sessao_corte_desde',?)").run(RELOGIO.agora());
    })();
    const depois={corte_hora:horaCorte(),inatividade_min:minutosSemUso(),rastro_min:RASTRO.minutos(db)};
    if(grava.length) aud(req,'sistema','sessao_regra','sessao','corte '+antes.corte_hora+' → '+depois.corte_hora+' · sem uso '+antes.inatividade_min+' → '+depois.inatividade_min+' min · rastro '+antes.rastro_min+' → '+depois.rastro_min+' min');
    res.json({ok:true,...depois});
  });

  app.get('/api/auth/areas',(req,res)=>res.json(AREAS));

  app.get('/api/usuarios',(req,res)=>
    res.json(db.prepare('SELECT id,nome,areas,ativo FROM usuarios ORDER BY nome').all()));

  app.post('/api/usuarios',(req,res)=>{
    // Sem login nada grava (QUEM-FEZ-E-REVISAO fase 7): o cadastro de pessoas e escrita.
    if(!QUEM.exigir(req,res)) return;
    const {id,nome,pin,areas,ativo}=req.body||{};
    if(!nome) return res.status(400).json({erro:'nome obrigatorio'});
    if(id){
      // areas e ativo so mudam se vierem no corpo — a tela de Acessos edita
      // nome/PIN sem tocar neles (areas passou a ser derivada dos setores).
      if(ativo!==undefined && !ativo && ehUltimoAdminGeral(id))
        return res.status(400).json({erro:'Esta é a única pessoa com acesso total (Admin Geral). Dê esse acesso a outra pessoa antes de bloquear esta.'});
      // PIN vazio ou ausente = mantem. PIN mandado e fora do formato e
      // RECUSADO antes de gravar qualquer coisa — ate 21/10/2026 um PIN de 3
      // digitos era ignorado em silencio e a tela dizia "salvo".
      if(pin!==undefined&&pin!==null&&pin!==''&&!PIN_OK.test(String(pin))) return res.status(400).json({erro:ERRO_PIN});
      /* O PROPRIO PIN NAO SE TROCA AQUI (LOGIN-PESSOAL fase 1, decisao do dono,
         26/11/2026): esta rota nao pede o PIN de hoje, e quem pegasse o
         computador aberto trocaria o PIN de quem esta logado e o derrubaria de
         todo aparelho. Recusa antes de gravar qualquer campo. */
      const eleMesmo=req.usuario&&Number(req.usuario.id)===Number(id);
      if(pin&&eleMesmo) return res.status(400).json({erro:'O seu próprio PIN se troca pelo “Trocar meu PIN”, na barra de cima: ele pede o PIN de hoje.'});
      db.prepare('UPDATE usuarios SET nome=? WHERE id=?').run(nome,id);
      if(areas!==undefined) db.prepare('UPDATE usuarios SET areas=? WHERE id=?').run((areas||[]).join(','),id);
      if(ativo!==undefined) db.prepare('UPDATE usuarios SET ativo=? WHERE id=?').run(ativo?1:0,id);
      if(pin){
        /* PIN zerado pelo administrador: TODAS as sessoes da pessoa caem
           (LOGIN-PESSOAL fase 1, decisao do dono, 26/11/2026). O proprio PIN
           nunca chega aqui (recusado acima). */
        try{ trocarPinEDerrubar(Number(id),String(pin),null,'pin_zerado'); }
        catch(e){ console.log('[auth] zerar PIN falhou: '+e.message); return res.status(500).json({erro:'Não deu para gravar o PIN. Tente de novo.'}); }
      }
    } else {
      if(!PIN_OK.test(String(pin==null?'':pin))) return res.status(400).json({erro:ERRO_PIN});
      const r=criar(nome,pin,areas||[]);
      return res.json({ok:true,id:r.lastInsertRowid});
    }
    res.json({ok:true});
  });

  // Trava de seguranca: nao deixa remover/bloquear o ULTIMO Admin Geral ativo —
  // senao ninguem mais consegue administrar (regra "ninguem sem acesso").
  //
  // A CONTA MORA NO acesso.js, ao lado de "quem e Admin Geral" (17/09/2026).
  // Ela passou a ser feita em dois lugares — aqui e na tela de Acessos, que
  // tambem pode tirar o cracha do ultimo AG (divida 17) — e duas copias
  // divergiriam no dia em que "quem e Admin Geral" mudasse de definicao.
  // Modelo novo indisponivel: NAO trava, que e como sempre foi.
  function ehUltimoAdminGeral(id){
    const ac=app.locals.acesso;
    if(!ac||!ac.ehUltimoAdminGeral) return false;
    try{ return ac.ehUltimoAdminGeral(+id); }catch(e){ return false; }
  }

  app.delete('/api/usuarios/:id',(req,res)=>{
    if(!QUEM.exigir(req,res)) return;
    const id=req.params.id;
    const hard=req.query.hard==='1';
    if(ehUltimoAdminGeral(id))
      return res.status(400).json({erro:'Esta é a única pessoa com acesso total (Admin Geral). Dê o acesso de Admin Geral a outra pessoa antes de remover esta.'});
    const alvo=db.prepare('SELECT nome FROM usuarios WHERE id=?').get(id);
    if(hard){
      db.transaction(()=>{
        db.prepare('DELETE FROM usuarios WHERE id=?').run(id);
        try{ db.prepare('DELETE FROM usuario_setor WHERE usuario_id=?').run(id); }catch(e){}
        try{ db.prepare('DELETE FROM usuario_excecao WHERE usuario_id=?').run(id); }catch(e){}
      })();
      aud(req,'sistema','pessoa_excluida',alvo?alvo.nome:String(id),'exclusao definitiva');
      return res.json({ok:true,excluido:true});
    }
    db.prepare('UPDATE usuarios SET ativo=0 WHERE id=?').run(id);
    aud(req,'sistema','pessoa_desativada',alvo?alvo.nome:String(id),'acesso bloqueado');
    res.json({ok:true});
  });
};
