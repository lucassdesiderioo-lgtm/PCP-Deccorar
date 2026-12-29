/* Controle de Acesso — FASE 1 (docs/CONTROLE-DE-ACESSO.md, secao 13).
 *
 * NAO altera comportamento nenhum. O modelo ANTIGO (auth.js, por area) continua
 * decidindo todo o acesso. Este modulo so:
 *   1. cria as tabelas novas (secao 10);
 *   2. sincroniza o registro permissoes.js -> tabela `permissoes`;
 *   3. semeia os setores nativos (secao 5);
 *   4. MIGRA os usuarios atuais (usuarios.areas -> setores), em transacao e a
 *      prova de falha — se der erro, o modelo antigo segue funcionando e
 *      ninguem fica sem acesso (a coluna `areas` nunca e tocada);
 *   5. roda o modelo NOVO em paralelo e REGISTRA as DIVERGENCIAS (matriz
 *      usuario x area) para conferencia antes da troca (Fase 3).
 *
 * auth.js fica intocado de proposito: assim o modelo antigo e o teste de
 * seguranca da secao 10 sao garantidamente identicos.
 */
const PERMISSOES = require('./permissoes');
const path = require('path');
/* O pacote com que cada setor do sob medida NASCE mora no proprio modulo
   (fase 2 da ACESSOS-UNIFICADOS): e ele que sabe o que a bancada faz. */
const SM = require('./tecido/nucleo/permissoes');
const smPacote = nome => nome === 'diretor'
  ? SM.CHAVES.map(c => 'sobmedida.' + c.chave)
  : SM.PAPEIS[nome].map(c => 'sobmedida.' + c);
const SM_SETORES = ['serralheria','colecao','montagem','revisao','embalagem'];

// Modelo antigo (area) -> permissao equivalente no modelo novo, para comparar
// a MESMA tela nos dois modelos. A area 'admin' fica de fora: e o hub do admin,
// sem uma permissao unica que a represente.
const AREA_CHAVE = {
  operador:     'revisao.executar',
  montagem:     'embalagem.executar',
  embalagem:    'etiqueta.emitir',
  carregamento: 'carregamento.executar',
  expedicao:    'pdf.subir',
  devolucao:    'devolucao.registrar',
  painel:       'painel.ver',
  relatorios:   'relatorios.ver',
  necessidade:  'necessidade.ver'
};

/* O nivel de cada chave, no escopo do modulo: o `permissoesDe` corta pelo
   nivel da pessoa (fase 4 da ACESSO-POR-TELA-E-NIVEL) e e chamado no boot,
   antes de o `infoPerm` de dentro da funcao existir. */
const ORDEM_NIVEL = { operacao:1, supervisor:2, admin:3, admin_geral:4 };
const NIVEL_DA_CHAVE = {}; PERMISSOES.forEach(p => NIVEL_DA_CHAVE[p.chave] = p.nivel || 'admin');
const NOME_NIVEL = { operacao:'Operação', supervisor:'Supervisor', admin:'Admin', admin_geral:'Admin Geral' };

// Setores nativos (secao 5). Admin Geral tem TODAS por definicao (o resolvedor
// forca isso), entao a lista dele aqui e so o seed inicial.
function setoresNativos(){
  /* O dinheiro das devolucoes e de nivel admin desde 03/11/2026, mas NAO
     nasce no setor Admin: em producao o setor ja existe e nao a recebe, e o
     dono a da pela tela de Acessos a quem decide (o Financeiro). Banco novo
     igual a producao (§17). */
  /* E as chaves da COMPRAS-E-RECEBIMENTO (07/11/2026): decisão do dono na
     revisão do PR #305 — a R-ALC-06 vale sobre a spec §7. Nascem só para o
     Admin Geral, e quem recebe é marcado na tela de Acessos. */
  const SO_PELA_TELA = ['devolucao.dinheiro',
    'almoxarifado.cadastrar','pedido.aprovar','nota.lancar','recebimento.liberar'];
  const admin = PERMISSOES.filter(p => p.nivel === 'admin' && SO_PELA_TELA.indexOf(p.chave) < 0).map(p => p.chave);
  return [
    { nome:'Operador / Revisão',             nivel:'operacao',
      perms:['revisao.executar','revisao.rejeitar','devolucao.registrar','painel.ver','produtividade.propria'] },
    { nome:'Operador / Embalagem',           nivel:'operacao',
      perms:['embalagem.executar','painel.ver','produtividade.propria'] },
    { nome:'Operador / Expedição',           nivel:'operacao',
      perms:['pdf.subir','etiqueta.emitir','carregamento.executar','painel.ver','produtividade.propria'] },
    { nome:'Operador / Controle de Estoque', nivel:'operacao',
      perms:['contagem.contar','contagem.recontar','contagem.desempatar','painel.ver','produtividade.propria'] },
    // SOB MEDIDA — nascem VAZIOS, como o de montagem e os de compras:
    // ninguem e migrado para ca. A operacao sob medida e outra equipe, e
    // herdar gente por engano daria acesso de corte a quem so revisa.
    { nome:'Sob medida / Bancada',           nivel:'operacao',
      perms:smPacote('cortador').concat(['painel.ver','produtividade.propria']) },
    /* ⚠️ NIVEL `supervisor`, e ele tem que CABER a chave que o setor carrega.
       A rota de salvar recusa permissao acima do nivel do setor, e a tela nem
       desenha a caixinha — entao o par declarado errado nao da erro: ele faz a
       chave sumir em silencio no primeiro salvamento do setor. Foi o que
       aconteceu em producao (19/09/2026), com o setor em `supervisor` e a
       chave em `admin`: editar o setor regravou a lista sem ela. */
    /* E ELE CARREGA AS CINCO BANCADAS: era o `*` do diretor, que bipava
       qualquer uma — recusar a chefia numa bancada seria trava disparando no
       caso normal (#6). */
    { nome:'Sob medida / Cadastros',         nivel:'supervisor',
      perms:smPacote('diretor').concat(SM_SETORES.map(s => 'sobmedida.' + s)) },
    /* VENDA (fase 2 da SOBMEDIDA-PEDIDO-REVENDA). Nasce vazio como os dois
       de cima, e SO com a chave de vender: o vendedor nao corta. Ate esta
       fase ele entrava por 'Sob medida / Cadastros', que e da chefia — o
       setor existe justamente para ele parar de precisar daquela. */
    { nome:'Sob medida / Venda',             nivel:'operacao',
      perms:smPacote('vendedor') },
    /* PRODUCAO SOB MEDIDA (fase 5-A, 24/09/2026). Cinco setores, um por
       bancada — o fluxo fisico da secao 4.15 da spec. Nascem VAZIOS como os
       tres de cima: ninguem e migrado, porque herdar gente por engano daria
       bipe de serralheria a quem so revisa, e o bipe e o que grava QUEM fez.

       ⚠️ "Revisao" e "Embalagem" EXISTEM NOS DOIS MUNDOS, e sao trabalhos
       diferentes: o "Operador / Revisao" la em cima revisa a persiana pronta
       do Mercado Livre, e este revisa a persiana sob medida antes de
       embalar. O prefixo "Sob medida /" e o que separa os dois na tela de
       Acessos — tirar o prefixo faria alguem marcar a caixinha errada e so
       descobrir com o tablet na mao.

       Cada um nasce SO com a chave do proprio setor. Quem embala nao corta
       tecido e nao vende; quem precisa de dois setores recebe dois. */
    { nome:'Sob medida / Serralheria',       nivel:'operacao',
      perms:['sobmedida.serralheria'] },
    { nome:'Sob medida / Coleção',           nivel:'operacao',
      perms:['sobmedida.colecao'] },
    { nome:'Sob medida / Montagem',          nivel:'operacao',
      perms:['sobmedida.montagem'] },
    { nome:'Sob medida / Revisão',           nivel:'operacao',
      perms:['sobmedida.revisao'] },
    { nome:'Sob medida / Embalagem',         nivel:'operacao',
      perms:['sobmedida.embalagem'] },
    { nome:'Supervisor',                     nivel:'supervisor',
      perms:['painel.ver','produtividade.propria','produtividade.equipe','relatorios.ver','necessidade.ver'] },
    // COMPRAS.md §10 — os tres papeis nascem separados mesmo sendo uma pessoa
    // so. Segregacao de funcoes: quem pede, quem confere e quem paga. Nao e
    // sobre desconfiar de ninguem, e sobre o erro honesto nao passar batido.
    // Nascem VAZIOS: ninguem e migrado (mesma regra do setor de montagem).
    { nome:'Comprador',                      nivel:'admin',
      perms:['compras.ver','fornecedor.cadastrar','preco.lancar','pedido.criar','pedido.ver',
             'custo.ver','componente.cadastrar','modelo.cadastrar'] },
    // Recebimento NAO VE PRECO em lugar nenhum — nem na conferencia, nem no
    // pedido, nem no PDF. Quem confere quantidade vendo valor tende a confirmar
    // o que esta escrito, e a separacao perde o sentido.
    { nome:'Recebimento',                    nivel:'operacao',
      perms:['pedido.ver','pedido.receber','pedido.devolver'] },
    { nome:'Financeiro',                     nivel:'admin',
      perms:['pedido.ver','pedido.pagar'] },
    { nome:'Admin',                          nivel:'admin', perms: admin },
    { nome:'Admin Geral',                    nivel:'admin_geral', perms: PERMISSOES.map(p => p.chave) }
  ];
}

const QUEM = require('./quem');
module.exports = function(app, db){
  /* SEM LOGIN NADA GRAVA (QUEM-FEZ-E-REVISAO fase 7, 05/11/2026): toda escrita
     registrada neste modulo passa pelo quem.js antes do handler — a de amanha
     tambem. */
  app = QUEM.portao(app);

  /* ⚠️ O `config` E CRIADO AQUI TAMBEM, E ISSO NAO E REDUNDANCIA (17/09/2026).
     Este arquivo GRAVA em `config` (o seed do pacote.assinar, o modo de acesso
     e a marca da migracao de areas), mas quem cria a tabela e o `mont_route`,
     que no `server.js` roda antes. Carregado sozinho — um script, um teste, uma
     ordem de require diferente amanha —, o `CREATE` nao aconteceu e os
     `try/catch` daqui engolem tudo em silencio: os seeds "rodam", nao gravam
     nada, e ninguem fica sabendo. E a mesma familia do §17 (o ALTER que morava
     no modulo errado e so pegava no segundo boot). `IF NOT EXISTS` e idempotente
     e nao muda nada onde a tabela ja existe — que e a producao. */
  db.exec("CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT);");
  // ── 1. TABELAS (secao 10 — as do modelo de permissao; auditoria e
  //    contagem_pendente ficam para as Fases 4 e 5). acesso_divergencia e o
  //    log da comparacao paralela desta fase. ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS permissoes (
      chave TEXT PRIMARY KEY, grupo TEXT, rotulo TEXT, descricao TEXT,
      nivel TEXT, sensivel INTEGER DEFAULT 0, ordem INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS setores (
      id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT UNIQUE, nivel TEXT,
      nativo INTEGER DEFAULT 0, ativo INTEGER DEFAULT 1,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS setor_permissao (
      setor_id INTEGER, chave TEXT, PRIMARY KEY (setor_id, chave)
    );
    CREATE TABLE IF NOT EXISTS usuario_setor (
      usuario_id INTEGER, setor_id INTEGER, PRIMARY KEY (usuario_id, setor_id)
    );
    CREATE TABLE IF NOT EXISTS usuario_excecao (
      usuario_id INTEGER, chave TEXT, concede INTEGER, motivo TEXT,
      criado_por TEXT, criado_em TEXT DEFAULT (datetime('now','localtime')),
      PRIMARY KEY (usuario_id, chave)
    );
    CREATE TABLE IF NOT EXISTS acesso_divergencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, usuario_nome TEXT,
      area TEXT, chave TEXT, antigo INTEGER, novo INTEGER,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      data TEXT DEFAULT (date('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS auditoria (
      id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, usuario_nome TEXT,
      categoria TEXT, acao TEXT, alvo TEXT, detalhe TEXT, ip TEXT,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      data TEXT DEFAULT (date('now','localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_auditoria_data ON auditoria(data);
    CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria(usuario_id);
    CREATE TABLE IF NOT EXISTS contagem_pendente (
      id INTEGER PRIMARY KEY AUTOINCREMENT, sessao TEXT, codigo TEXT, contado INTEGER,
      sistema_era INTEGER, operacao TEXT, contado_por TEXT,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      aprovado INTEGER DEFAULT 0, aprovado_por TEXT, aprovado_em TEXT
    );
  `);

  /* usuarios.nivel (fase 3 da ACESSO-POR-TELA-E-NIVEL). O dono da tabela e o
     auth.js (CREATE e ALTER la); o ALTER guardado repete aqui porque este
     modulo sobe sozinho nos testes e nos scripts, e a migracao do nivel mora
     aqui — sem a coluna ela estouraria calada no try (a familia do §17). */
  try{
    const cu = db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().map(c => c.name);
    if(cu.length && cu.indexOf('nivel') < 0) db.exec("ALTER TABLE usuarios ADD COLUMN nivel TEXT");
  }catch(e){ console.log('[acesso] coluna usuarios.nivel falhou: '+e.message); }
  /* As duas marcas da sessao (LOGIN-PESSOAL fase 2): o dono e o auth.js; o ALTER
     guardado repete aqui pela mesma razao do nivel (a rota da 901 mora aqui). */
  /* E a marca de mais de um aparelho (fase 3), depois das duas. */
  ['sessao_sem_corte','sessao_sem_inativo','varios_aparelhos'].forEach(col => {
    try{
      const cu = db.prepare("SELECT name FROM pragma_table_info('usuarios')").all().map(c => c.name);
      if(cu.length && cu.indexOf(col) < 0) db.exec('ALTER TABLE usuarios ADD COLUMN '+col+' INTEGER');
    }catch(e){ console.log('[acesso] coluna usuarios.'+col+' falhou: '+e.message); }
  });

  // Auditoria (Fase 4): registra o que MUDA coisas. Nunca lanca (log nao pode
  // derrubar a acao). IP e nome ficam junto do id (sobrevive a desativacao).
  function auditar(req, categoria, acao, alvo, detalhe){
    try{
      const u = (req && req.usuario) || {};
      const ip = req ? (req.headers['x-forwarded-for'] || req.socket && req.socket.remoteAddress || '') : '';
      db.prepare(`INSERT INTO auditoria (usuario_id,usuario_nome,categoria,acao,alvo,detalhe,ip)
        VALUES (?,?,?,?,?,?,?)`).run(u.id||null, u.nome||'', categoria||'', acao||'', String(alvo==null?'':alvo), String(detalhe==null?'':detalhe), String(ip).split(',')[0].trim());
    }catch(e){}
  }

  // ── 2. sincroniza o registro permissoes.js -> tabela `permissoes` ──
  try{
    const up = db.prepare(`INSERT INTO permissoes (chave,grupo,rotulo,descricao,nivel,sensivel,ordem)
      VALUES (@chave,@grupo,@rotulo,@descricao,@nivel,@sensivel,@ordem)
      ON CONFLICT(chave) DO UPDATE SET grupo=excluded.grupo, rotulo=excluded.rotulo,
        descricao=excluded.descricao, nivel=excluded.nivel, sensivel=excluded.sensivel, ordem=excluded.ordem`);
    const vistas = new Set();
    db.transaction(() => {
      PERMISSOES.forEach((p, i) => {
        up.run({ chave:p.chave, grupo:p.grupo||'', rotulo:p.rotulo||'', descricao:p.desc||'',
                 nivel:p.nivel||'admin', sensivel:p.sensivel?1:0, ordem:i });
        vistas.add(p.chave);
      });
      for(const r of db.prepare('SELECT chave FROM permissoes').all())
        if(!vistas.has(r.chave)) db.prepare('DELETE FROM permissoes WHERE chave=?').run(r.chave);
    })();
  }catch(e){ console.log('[acesso] sync do registro falhou: '+e.message); }

  // ── 3. setores nativos (semeia so quando nascem; edicao futura fica na Fase 2) ──
  try{
    const insS  = db.prepare("INSERT OR IGNORE INTO setores (nome,nivel,nativo) VALUES (?,?,1)");
    const getS  = db.prepare("SELECT id FROM setores WHERE nome=?");
    const insSP = db.prepare("INSERT OR IGNORE INTO setor_permissao (setor_id,chave) VALUES (?,?)");
    db.transaction(() => {
      for(const s of setoresNativos()){
        const r = insS.run(s.nome, s.nivel);
        const id = getS.get(s.nome).id;
        if(r.changes > 0) for(const c of s.perms) insSP.run(id, c);
      }
    })();
  }catch(e){ console.log('[acesso] seed de setores falhou: '+e.message); }

  /* ── 3-B. chave NOVA em banco que JA EXISTE ──
     O seed acima so grava as permissoes quando o setor NASCE (`changes > 0`).
     Numa instalacao limpa o setor Admin ja nasce com 'pacote.assinar' (ele
     entra por `nivel==='admin'`); em producao o setor existe ha meses, o seed
     nao mexe nele, e a chave nova nunca chegaria a ninguem — o card apareceria
     em Bloqueados e daria 403 para todo mundo, sem erro, sem log e sem
     ninguem saber por que. E a armadilha #13 por outra porta: la o acesso
     sumia sozinho, aqui ele nem chega a existir.

     Quem recebe: os setores que JA resolvem divergencia na mesma aba
     ('sku.cadastrar'). Ninguem ganha o que nao tinha — e a mesma gente, na
     mesma tela, decidindo sobre o mesmo volume retido.

     Roda UMA VEZ (marca em `config`): quem desmarcar a caixinha depois nao a
     ve voltar no proximo boot, senao a decisao de quem gerencia acesso seria
     desfeita a cada restart. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_pacote_assinar'").get()){
      db.transaction(() => {
        db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
          SELECT setor_id,'pacote.assinar' FROM setor_permissao WHERE chave='sku.cadastrar'`).run();
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_pacote_assinar','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed de pacote.assinar falhou: '+e.message); }

  /* ── 3-C. 'saida.liberar' (fase 3 da SAIDA-E-DUPLA-CONFERENCIA, 26/09/2026) ──
     Mesma razao do 3-B: chave nova em banco que ja existe nao chega a ninguem.
     Quem recebe: os setores nativos 'Supervisor' e 'Admin' — "supervisor e
     admin", decisao 7 do dono. NAO e "todo setor de nivel supervisor ou admin":
     a chefia do sob medida e o Comprador tem nivel alto e nada a ver com o
     caminhao da coleta. Admin Geral passa por nivel. Uma vez so (marca em
     `config`): quem desmarcar a caixinha nao a ve voltar no proximo boot. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_saida_liberar'").get()){
      db.transaction(() => {
        db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
          SELECT id,'saida.liberar' FROM setores WHERE nome IN ('Supervisor','Admin')`).run();
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_saida_liberar','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed de saida.liberar falhou: '+e.message); }

  /* ── 3-C2. 'cancelamento.confirmar' (CONFERENCIA-EXPEDICAO fase 4, 03/11/2026) ──
     A mesma razao do 3-C: chave nova em banco que ja existe nao chega a
     ninguem. Quem recebe: os setores nativos 'Supervisor' e 'Admin' — a
     "gestao" da decisao do dono, os mesmos do `saida.liberar`. Admin Geral
     passa por nivel. Uma vez so: quem desmarcar nao a ve voltar no boot. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_cancelamento_confirmar'").get()){
      db.transaction(() => {
        db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
          SELECT id,'cancelamento.confirmar' FROM setores WHERE nome IN ('Supervisor','Admin')`).run();
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_cancelamento_confirmar','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed de cancelamento.confirmar falhou: '+e.message); }

  /* ── 3-C3. AS CHAVES DA COMPRAS-E-RECEBIMENTO (07/11/2026) ──
     NÃO HÁ BACKFILL, de propósito. A spec §7 mandava dar cada chave nova a
     quem já tinha a de origem; na revisão do PR #305 o dono decidiu pela
     R-ALC-06: tudo novo nasce só para o Admin Geral, e quem recebe é marcado
     na tela de Acessos depois do deploy (linha em docs/DECISOES.md). */

  /* ── 3-D. A CONFERENCIA EM TRES PAPEIS (fase 2 da ESTOQUE-LIVRO-E-CONFERENCIA,
     26/09/2026) ──
     Mesma razao do 3-B: chave nova em banco que ja existe nao chega a ninguem,
     e a tela nova daria 403 para toda a equipe de estoque no primeiro dia.
     Quem recebe e a spec §6.3, e ninguem ganha trabalho que nao fazia:
       contagem.ajustar -> contagem.aprovar + contagem.planejar
       contagem.contar  -> contagem.recontar
     A recontagem de uma pessoa que tambem conta nao abre porta nenhuma: a
     regra "quem contou nao reconta" e do codigo (outraPessoa), nao da chave.
     Excecao CONCEDIDA vai junto — quem recebeu contagem.ajustar por excecao
     aprovava ate ontem. Uma vez so (marca em `config`). */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_inventario'").get()){
      db.transaction(() => {
        for(const [de, para] of [['contagem.ajustar','contagem.aprovar'], ['contagem.ajustar','contagem.planejar'],
                                 ['contagem.contar','contagem.recontar']]){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave=?`).run(para, de);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave=? AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, de, para);
        }
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_inventario','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed da conferencia falhou: '+e.message); }

  /* ── 3-D2. A CONFERENCIA VERSAO 2 (04/11/2026) ──
     Chave nova em banco que ja existe nao chega a ninguem (#13). Ninguem perde
     nada e ninguem ganha trabalho que nao fazia (decisao do dono, 04/11/2026):
       contagem.recontar -> contagem.desempatar   (quem recontava faz a 3ª)
       contagem.contar   -> contagem.desempatar   (spec §8.2: a outraPessoa
                                                   impede a mesma pessoa no SKU)
       contagem.aprovar  -> contagem.resolver + contagem.relatorio
     As antigas ficam como estao. Excecao CONCEDIDA vai junto. Uma vez so. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_inventario_v2'").get()){
      db.transaction(() => {
        for(const [de, para] of [['contagem.recontar','contagem.desempatar'], ['contagem.contar','contagem.desempatar'],
                                 ['contagem.aprovar','contagem.resolver'], ['contagem.aprovar','contagem.relatorio']]){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave=?`).run(para, de);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave=? AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, de, para);
        }
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_inventario_v2','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed da conferencia v2 falhou: '+e.message); }

  /* ── 3-E. O AJUSTE EM DUAS PESSOAS (fase 3 da ESTOQUE-LIVRO-E-CONFERENCIA,
     28/09/2026) ──
     `estoque.editar` saiu do cadastro; quem a tinha passa a PEDIR e a APROVAR
     (spec §6.3). As duas juntas nao devolvem o poder de antes: a regra
     "ninguem aprova o proprio pedido" e do codigo (outraPessoa), nao da chave.
     As linhas de `estoque.editar` em setor_permissao ficam de pe (nao ha chave
     estrangeira) — e e delas que este backfill le. Excecao concedida vai
     junto. Uma vez so (marca em `config`). */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_ajuste_duas'").get()){
      db.transaction(() => {
        for(const para of ['estoque.ajustar','estoque.aprovar_ajuste']){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave='estoque.editar'`).run(para);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave='estoque.editar' AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, para);
        }
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_ajuste_duas','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed do ajuste em duas pessoas falhou: '+e.message); }

  /* ── 3-E2. AS DEVOLUCOES EM ANDAMENTO (spec DEVOLUCOES-ACOMPANHAMENTO,
     03/11/2026) ──
     Quem ja da baixa em devolucao (`devolucao.baixar`) passa a LANCAR e a
     ACOMPANHAR o caso: e quem olha o pos-venda do ML hoje. O dinheiro NAO vem
     junto — e do Admin Geral, que passa por nivel. O Renato recebe
     `acompanhar` pela tela de Acessos depois do deploy. Excecao concedida vai
     junto. Uma vez so (marca em `config`): desmarcar depois nao volta. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_devolucao_caso'").get()){
      db.transaction(() => {
        for(const para of ['devolucao.lancar','devolucao.acompanhar']){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave='devolucao.baixar'`).run(para);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave='devolucao.baixar' AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, para);
        }
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_devolucao_caso','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed das devolucoes em andamento falhou: '+e.message); }

  // ── resolvedor do modelo NOVO: permissoes efetivas de um usuario (secao 2) ──
  /* AS PERMISSOES QUE A PESSOA TEM, ANTES DO TETO: setores + excecoes. */
  function permissoesBrutas(uid){
    const setores = db.prepare(`SELECT s.nivel FROM usuario_setor us
      JOIN setores s ON s.id=us.setor_id WHERE us.usuario_id=? AND s.ativo=1`).all(uid);
    // Admin Geral => TODAS, sempre (secao 14, regra 1)
    if(setores.some(s => s.nivel === 'admin_geral')) return new Set(PERMISSOES.map(p => p.chave));
    const efetivas = new Set();
    db.prepare(`SELECT DISTINCT sp.chave FROM usuario_setor us
      JOIN setor_permissao sp ON sp.setor_id=us.setor_id
      JOIN setores s ON s.id=us.setor_id
      WHERE us.usuario_id=? AND s.ativo=1`).all(uid).forEach(r => efetivas.add(r.chave));
    // excecoes: concede soma; revoga sempre vence (secao 2)
    const exc = db.prepare("SELECT chave,concede FROM usuario_excecao WHERE usuario_id=?").all(uid);
    exc.forEach(e => { if(e.concede) efetivas.add(e.chave); });
    exc.forEach(e => { if(!e.concede) efetivas.delete(e.chave); });
    return efetivas;
  }
  /* O NIVEL GRAVADO DA PESSOA, ou null. Vazio quer dizer "sem nivel gravado"
     (a linha nasceu por SQL direto) e nao corta nada; a pessoa criada pela
     tela nasce `operacao`, e a migracao da fase 3 gravou todo mundo. */
  function nivelDaPessoa(uid){
    try{ const r = db.prepare('SELECT nivel FROM usuarios WHERE id=?').get(uid); return (r && ORDEM_NIVEL[r.nivel]) ? r.nivel : null; }
    catch(e){ return null; }
  }
  /* ══ O NIVEL E O TETO (fase 4 da ACESSO-POR-TELA-E-NIVEL, R-NIV-02) ══
     A permissao efetiva e so a do nivel da pessoa ou abaixo — venha do setor
     ou da excecao. O que passa do teto NAO E APAGADO de lugar nenhum: so nao
     vale, e aparece no relatorio (`cortadasPeloNivel`, nivel_relatorio.js).
     A trava antiga apagava permissao em silencio ao salvar setor (divida 20);
     esta nunca apaga. O Admin Geral (pelo setor) nao tem teto. */
  function permissoesDe(uid){
    const brutas = permissoesBrutas(uid);
    if(ehAdminGeral(uid)) return brutas;
    const nv = nivelDaPessoa(uid);
    if(!nv) return brutas;
    const teto = ORDEM_NIVEL[nv];
    for(const c of Array.from(brutas)) if(ORDEM_NIVEL[NIVEL_DA_CHAVE[c] || 'admin'] > teto) brutas.delete(c);
    return brutas;
  }
  function cortadasPeloNivel(uid){
    const efet = permissoesDe(uid);
    return Array.from(permissoesBrutas(uid)).filter(c => !efet.has(c)).sort();
  }
  /* Os setores que carregam chave acima do nivel deles. Nada e apagado
     (R-ALC-04): e a lista para o dono decidir. */
  function setoresAcimaDoNivel(){
    return db.prepare("SELECT id,nome,nivel FROM setores WHERE ativo=1 AND nivel!='admin_geral' ORDER BY nome").all().map(s => ({
      nome:s.nome, nivel:s.nivel,
      acima: db.prepare('SELECT chave FROM setor_permissao WHERE setor_id=? ORDER BY chave').all(s.id).map(r => r.chave)
        .filter(c => NIVEL_DA_CHAVE[c] && ORDEM_NIVEL[NIVEL_DA_CHAVE[c]] > ORDEM_NIVEL[s.nivel])
    })).filter(s => s.acima.length);
  }
  /* "ESTA PESSOA E DE NIVEL ADMIN?" — a porta '@admin' e a area 'admin'. Ate a
     fase 4 era "tem alguma permissao de nivel admin"; agora e o nivel da
     pessoa. Sem nivel gravado, a regra antiga. */
  function ehNivelAdmin(uid, perms){
    if(ehAdminGeral(uid)) return true;
    const nv = nivelDaPessoa(uid);
    if(nv) return ORDEM_NIVEL[nv] >= ORDEM_NIVEL.admin;
    return temAdmin(perms || permissoesDe(uid));
  }

  // ── 4. MIGRACAO dos usuarios atuais (secao 12), transacional e a prova de falha ──
  function areasParaSetores(areas){
    const set = new Set(areas.split(',').map(s => s.trim()).filter(Boolean));
    const alvo = [];
    if(set.has('admin')) alvo.push('Admin Geral');           // admin antigo => Admin Geral
    if(set.has('operador')) alvo.push('Operador / Revisão');
    if(set.has('montagem')) alvo.push('Operador / Embalagem');
    if(set.has('embalagem') || set.has('expedicao') || set.has('carregamento')) alvo.push('Operador / Expedição');
    if(set.has('relatorios') || set.has('necessidade')) alvo.push('Supervisor');
    // painel: coberto pelos setores acima (todos tem painel.ver); sem setor proprio
    return alvo;
  }
  // Migra so quem ainda nao tem setor (idempotente): pega os usuarios atuais no
  // boot e tambem qualquer usuario criado depois (pela tela antiga), mantendo o
  // modelo novo em dia sem tocar em quem ja foi ajustado a mao (Fase 2+).
  /* ⚠️ A MIGRACAO DE `areas` E DE UMA VEZ SO, E ISSO FECHA UMA ESCALADA
     (divida 17, porta A, 17/09/2026).
     `usuarios.areas` deixou de ser ENTRADA e virou SOMBRA: quem escreve nela e
     o `sincronizarAreas`, a partir das permissoes efetivas (§19, armadilha
     #13). Só que esta funcao continuava lendo `areas` como se fosse entrada —
     e `areasParaSetores` traduz `'admin'` para o setor **ADMIN GERAL**.
     A cadeia completa: um Admin concede a alguem SEM SETOR uma excecao
     qualquer de nivel admin (ver custo, por exemplo) → `sincronizarAreas`
     grava `areas='admin'` → na proxima leitura da tela esta funcao roda, ve a
     sombra e poe a pessoa no Admin Geral. Ninguem pediu isso, ninguem ve
     acontecer, e a auditoria registra so a excecao — que era pequena.
     A migracao e um evento da Fase 1, nao uma rotina: depois que ela roda,
     `areas` nao volta a ser fonte de verdade sobre setor nenhum. Marcada em
     `config`, como o backfill do `pacote.assinar` logo acima.
     Pessoa NOVA nao depende disto: a tela de Acessos cria com `{nome, pin}` e
     sem `areas`, e quem da os setores e o Admin, na mao. */
  const MIGRACAO_FEITA = 'migracao_areas_fase1';
  function migracaoEncerrada(){
    try{ return !!db.prepare("SELECT 1 FROM config WHERE chave=?").get(MIGRACAO_FEITA); }
    catch(e){ return false; }
  }
  function migrarPendentes(){
    if(migracaoEncerrada()) return { migrados:0, semMapa:[], encerrada:true };
    const usuarios = db.prepare("SELECT id,nome,areas FROM usuarios").all();
    const getS   = db.prepare("SELECT id FROM setores WHERE nome=?");
    const jaTem  = db.prepare("SELECT 1 FROM usuario_setor WHERE usuario_id=? LIMIT 1");
    const insUS  = db.prepare("INSERT OR IGNORE INTO usuario_setor (usuario_id,setor_id) VALUES (?,?)");
    let migrados = 0; const semMapa = [];
    db.transaction(() => {
      for(const u of usuarios){
        if(jaTem.get(u.id)) continue;                        // ja migrado: nao mexe (Fase 2+)
        const nomes = areasParaSetores(u.areas || '');
        if(!nomes.length){ if((u.areas||'').trim()) semMapa.push(u.nome); continue; }
        for(const nome of nomes){ const s = getS.get(nome); if(s) insUS.run(u.id, s.id); }
        migrados++;
      }
    })();
    return { migrados, semMapa };
  }
  try{
    const r = migrarPendentes();
    /* Fecha a migracao DEPOIS de ela ter rodado uma vez neste banco: o primeiro
       boot com este codigo ainda migra quem estava pendente, e do segundo em
       diante `areas` para de decidir setor. */
    try{ db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES (?,'1')").run(MIGRACAO_FEITA); }catch(e){}
    console.log('[acesso] Fase 1: '+PERMISSOES.length+' permissoes, '
      + db.prepare("SELECT COUNT(*) c FROM setores").get().c + ' setores, '
      + r.migrados + ' usuarios migrados'
      + (r.semMapa.length ? ' (sem mapa: '+r.semMapa.join(', ')+')' : ''));
  }catch(e){ console.log('[acesso] MIGRACAO falhou — modelo antigo mantido, ninguem sem acesso: '+e.message); }

  // ── 5. comparacao PARALELA: registra divergencias (antigo x novo) por usuario/area ──
  function compararDivergencias(){
    try{ migrarPendentes(); }catch(e){}   // usuarios novos entram no modelo novo antes de comparar
    const hoje = db.prepare("SELECT date('now','localtime') d").get().d;
    const usuarios = db.prepare("SELECT id,nome,areas FROM usuarios WHERE ativo=1").all();
    const del = db.prepare("DELETE FROM acesso_divergencia WHERE data=?");
    const ins = db.prepare(`INSERT INTO acesso_divergencia (usuario_id,usuario_nome,area,chave,antigo,novo,data)
      VALUES (?,?,?,?,?,?,?)`);
    let n = 0;
    db.transaction(() => {
      del.run(hoje);
      for(const u of usuarios){
        const areas = new Set((u.areas||'').split(',').map(s => s.trim()).filter(Boolean));
        const temAdmin = areas.has('admin');
        const perms = permissoesDe(u.id);
        for(const area in AREA_CHAVE){
          const chave  = AREA_CHAVE[area];
          const antigo = (temAdmin || areas.has(area)) ? 1 : 0;   // modelo antigo: admin OU a area
          const novo   = perms.has(chave) ? 1 : 0;                // modelo novo: tem a permissao
          if(antigo !== novo){ ins.run(u.id, u.nome, area, chave, antigo, novo, hoje); n++; }
        }
      }
    })();
    return n;
  }
  try{
    const d = compararDivergencias();
    console.log('[acesso] comparacao paralela: '+d+' divergencia(s) hoje (modelo novo NAO decide nada ainda — Fase 3)');
  }catch(e){ console.log('[acesso] comparacao paralela falhou: '+e.message); }

  // ── porteiro das telas/rotas de administracao do proprio controle de acesso.
  // Usa o modelo NOVO (Admin Geral OU permissao de nivel admin), com fallback
  // para a area 'admin' do modelo antigo — assim ninguem fica sem acesso durante
  // a transicao mesmo que os setores ainda nao tenham sido conferidos. O
  // middleware ja gateia a permissao exata de cada rota (pessoas.gerenciar,
  // setores.gerenciar, auditoria.ver); este e defesa em profundidade. ──
  function soAdmin(req, res){
    const u = req.usuario;
    let ok = false;
    try{ ok = !!u && (ehAdminGeral(u.id) || ehNivelAdmin(u.id)); }catch(e){}
    if(!ok && u && (u.areas||[]).includes('admin')) ok = true;   // fallback do modelo antigo
    if(!ok){ res.status(403).json({erro:'sem_permissao'}); return false; }
    return true;
  }
  app.get('/api/acesso/divergencias', (req, res) => {
    if(!soAdmin(req, res)) return;
    let total = 0; try{ total = compararDivergencias(); }catch(e){}
    const linhas = db.prepare(`SELECT usuario_nome, area, chave, antigo, novo FROM acesso_divergencia
      WHERE data=date('now','localtime') ORDER BY usuario_nome, area`).all();
    res.json({ total, linhas, obs:'modelo antigo decide o acesso; o novo roda em paralelo (Fase 1)' });
  });
  app.get('/api/acesso/usuario/:id', (req, res) => {
    if(!soAdmin(req, res)) return;
    try{ migrarPendentes(); }catch(e){}   // usuario novo ganha os setores iniciais antes de exibir
    const uid = +req.params.id;
    const setores = db.prepare(`SELECT s.nome, s.nivel FROM usuario_setor us
      JOIN setores s ON s.id=us.setor_id WHERE us.usuario_id=? ORDER BY s.nome`).all(uid);
    const nv = db.prepare('SELECT nivel FROM usuarios WHERE id=?').get(uid);
    let ss = null; try{ ss = db.prepare('SELECT sessao_sem_corte, sessao_sem_inativo, varios_aparelhos FROM usuarios WHERE id=?').get(uid); }catch(e){}
    res.json({ usuario_id:uid, setores, permissoes:[...permissoesDe(uid)].sort(), nivel:(nv && nv.nivel) || 'operacao',
      sessao:{ sem_corte:!!(ss && ss.sessao_sem_corte), sem_inativo:!!(ss && ss.sessao_sem_inativo), varios_aparelhos:!!(ss && ss.varios_aparelhos) } });
  });

  // ══════════════ FASE 2 — tela de cadastro (le o registro) ══════════════
  const NIVEIS = { operacao:1, supervisor:2, admin:3, admin_geral:4 };
  const infoPerm = {}; PERMISSOES.forEach(p => infoPerm[p.chave] = p);

  app.get('/api/acesso/registro', (req, res) => {
    if(!soAdmin(req, res)) return;
    const grupos = [];
    PERMISSOES.forEach(p => {
      let g = grupos.find(x => x.grupo === p.grupo);
      if(!g){ g = { grupo:p.grupo, permissoes:[] }; grupos.push(g); }
      g.permissoes.push({ chave:p.chave, rotulo:p.rotulo, desc:p.desc, nivel:p.nivel,
        sensivel:!!p.sensivel, intransferivel:!!p.intransferivel });
    });
    res.json({ grupos, niveis:NIVEIS, mapa:mapaDeAcessos() });
  });

  /* ══ A TELA DE ACESSOS PELO MAPA (fase 7 da ACESSO-POR-TELA-E-NIVEL) ══
     Os módulos, as telas de cada um (número, nível) e as AÇÕES penduradas na
     tela onde são usadas (o campo `tela` de cada permissão, R-ALC-03). Tela e
     ação novas aparecem aqui sozinhas, sem setor nenhum marcado (R-TEL-03). */
  function todasAsTelas(){
    const MP = require('./telas');
    /* A tela de Acessos agrupa pela CENTENA, como o menu de hoje. O mapa ganhou
       `modulo` (o do assunto, spec ORGANIZACAO-DO-SISTEMA fase 2), e por isso a
       centena vem POR ÚLTIMO: com ela primeiro, o `modulo` da tela passava por
       cima e a tela de Acessos quebrava. A troca para o módulo do assunto é do
       menu único (fase 3). */
    return MP.TELAS.map(t => Object.assign({}, t, { modulo:MP.moduloDe(t.n) }))
      .concat(MP.telasSobMedida().map(t => Object.assign({}, t, { modulo:600 })));
  }
  function mapaDeAcessos(){
    const MP = require('./telas');
    const telas = todasAsTelas(), mods = {};
    telas.forEach(t => {
      const m = mods[t.modulo] = mods[t.modulo] || { modulo:t.modulo, nome:MP.MODULOS[t.modulo] || String(t.modulo), telas:[] };
      m.telas.push({ n:t.n, nome:t.nome, rota:t.rota, nivel:t.nivel, onde:t.onde || '', abrem:t.perms.slice(),
        acoes: PERMISSOES.filter(p => +p.tela === t.n).map(p => ({ chave:p.chave, rotulo:p.rotulo, desc:p.desc || '', nivel:p.nivel,
          sensivel:!!p.sensivel, intransferivel:!!p.intransferivel })),
        /* R-VAL (spec ARRUMAR-O-LUGAR): a caixinha "Ver valores (R$)" de cada
           tela com dinheiro. A MESMA chave aparece em toda tela onde vale
           (custo.ver na 301, na 302 e na 404) — a tela de Acessos as mantém
           marcadas juntas, porque é uma permissão só. */
        valores: (t.valor || []).map(c => PERMISSOES.find(p => p.chave === c)).filter(Boolean)
          .map(p => ({ chave:p.chave, rotulo:p.rotulo, desc:p.desc || '', nivel:p.nivel, sensivel:!!p.sensivel,
            /* QUEM TAMBÉM VÊ SEM A CAIXINHA (R-VAL-04, valor.js): quem lança aquele
               dinheiro. A tela diz, para a caixinha desmarcada não parecer tirar
               o que não tira (③ REVISÃO). */
            tambem: (require('./valor').QUEM_LANCA[p.chave] || []).map(c => PERMISSOES.find(x => x.chave === c)).filter(Boolean)
              .map(x => ({ chave:x.chave, rotulo:x.rotulo })) })) });
    });
    return Object.keys(mods).map(Number).sort((a, b) => a - b).map(k => { mods[k].telas.sort((a, b) => a.n - b.n); return mods[k]; });
  }
  /* A GRADE TELAS × SETORES: bate o olho e vê o que cada setor recebe. O setor
     "recebe" a tela quando carrega uma das permissões que a abrem e o nível
     dele cabe a tela ('@admin' = setor de nível Admin). */
  app.get('/api/acesso/grade', (req, res) => {
    if(!soAdmin(req, res)) return;
    const setores = db.prepare("SELECT id,nome,nivel FROM setores WHERE ativo=1 ORDER BY nivel DESC, nome").all()
      .map(st => Object.assign(st, { perms:new Set(db.prepare('SELECT chave FROM setor_permissao WHERE setor_id=?').all(st.id).map(r => r.chave)) }));
    const recebe = (st, t) => {
      if(st.nivel === 'admin_geral') return true;
      if(NIVEIS[st.nivel] < NIVEIS[t.nivel]) return false;
      return t.perms.some(c => c === '@admin' ? NIVEIS[st.nivel] >= NIVEIS.admin : st.perms.has(c));
    };
    res.json({ setores: setores.map(st => ({ id:st.id, nome:st.nome, nivel:st.nivel })),
      telas: todasAsTelas().map(t => ({ n:t.n, nome:t.nome, nivel:t.nivel, modulo:t.modulo, setores: setores.map(st => recebe(st, t)) })) });
  });

  app.get('/api/acesso/setores', (req, res) => {
    if(!soAdmin(req, res)) return;
    const setores = db.prepare("SELECT id,nome,nivel,nativo,ativo FROM setores ORDER BY nivel DESC, nome").all();
    const perms = db.prepare("SELECT setor_id, chave FROM setor_permissao").all();
    const cont = db.prepare("SELECT setor_id, COUNT(*) n FROM usuario_setor GROUP BY setor_id").all();
    const pmap = {}, cmap = {};
    perms.forEach(r => { (pmap[r.setor_id] = pmap[r.setor_id] || []).push(r.chave); });
    cont.forEach(r => cmap[r.setor_id] = r.n);
    res.json(setores.map(s => ({ ...s, nativo:!!s.nativo, ativo:!!s.ativo,
      permissoes: pmap[s.id] || [], usuarios: cmap[s.id] || 0 })));
  });

  app.post('/api/acesso/setores', (req, res) => {
    if(!soAdmin(req, res)) return;
    const b = req.body || {};
    const nome = String(b.nome || '').trim();
    const nivel = String(b.nivel || '').trim();
    if(!nome) return res.status(400).json({ erro:'nome obrigatório' });
    if(!NIVEIS[nivel]) return res.status(400).json({ erro:'nível inválido' });
    /* ⚠️ O NIVEL DO SETOR VIROU ETIQUETA, E NAO TRAVA ESCONDIDA (fase 3 da
       ACESSOS-UNIFICADOS, R-ACE-03, divida 20). Ate 26/10/2026 a rota recusava
       chave acima do nivel e a tela desenhava a caixinha `disabled` — entao a
       chave que ja estava no setor NUNCA voltava no corpo, e o DELETE + INSERT
       abaixo a apagava em silencio no primeiro salvamento, por qualquer motivo.
       Foi assim que `sobmedida.cadastrar` saiu do "Sob medida / Cadastros" em
       19/09/2026. A tela nova manda a lista INTEIRA (`todas`), e o que vale e
       o que a pessoa marcou.

       ⚠️ E A TELA VELHA (a aba aberta antes do deploy) nao pode apagar nada:
       sem `todas`, a chave acima do nivel que ja estava no setor FICA, e a
       recusa de marcar uma nova acima do nivel continua como era. */
    const perms = (Array.isArray(b.permissoes) ? b.permissoes : []).filter(c => infoPerm[c]);
    const telaNova = b.todas === true;
    const anteriores = b.id ? db.prepare('SELECT chave FROM setor_permissao WHERE setor_id=?').all(b.id).map(r => r.chave) : [];
    const acima = perms.filter(c => NIVEIS[infoPerm[c].nivel] > NIVEIS[nivel]);
    if(!telaNova && acima.length) return res.status(400).json({ erro:'permissões acima do nível do setor: '+acima.join(', ') });
    /* ⚠️ O SETOR SO ACEITA O QUE CABE NO NIVEL DELE (fase 4 da
       ACESSO-POR-TELA-E-NIVEL, R-ALC-04) — e muda a R-ACE-03 (o nivel do setor
       era so etiqueta). A chave NOVA acima do nivel e recusada na hora, dizendo
       por que; a que JA ESTAVA no setor fica (nunca se apaga em silencio, que
       era a divida 20) e entra na lista do dono (setoresAcimaDoNivel). */
    const novasAcima = acima.filter(c => anteriores.indexOf(c) < 0);
    if(telaNova && novasAcima.length){
      const pior = novasAcima.reduce((a, c) => NIVEIS[infoPerm[c].nivel] > NIVEIS[infoPerm[a].nivel] ? c : a, novasAcima[0]);
      return res.status(400).json({ erro:'"'+novasAcima.map(c => infoPerm[c].rotulo || c).join('", "')+'" exige nível '+NOME_NIVEL[infoPerm[pior].nivel]
        + ' — o setor é nível '+NOME_NIVEL[nivel]+'. Nada foi salvo.', motivo:'nivel', acima:novasAcima });
    }
    if(!telaNova) anteriores.forEach(c => { if(infoPerm[c] && NIVEIS[infoPerm[c].nivel] > NIVEIS[nivel] && perms.indexOf(c) < 0) perms.push(c); });
    /* ⚠️ AS INTRANSFERIVEIS SO MORAM NO ADMIN GERAL. Com o nivel virando
       etiqueta, era o nivel `admin_geral` que as segurava longe de setor
       comum — e um setor com `pessoas.gerenciar` daria a quem estivesse nele o
       poder de mandar nos acessos (armadilha #28). A trava passa a existir
       por ela mesma. */
    const intransf = perms.filter(c => infoPerm[c].intransferivel);
    if(intransf.length) return res.status(400).json({ erro:'Estas permissões são só do setor Admin Geral e não entram em outro setor: '
      + intransf.map(c => infoPerm[c].rotulo || c).join(', ') });
    /* A SENSIVEL NOVA PEDE CONFIRMACAO: quem salva ve o que esta dando antes
       de dar. So a que ENTRA agora — a que ja estava nao pergunta de novo,
       senao o aviso viraria paisagem e passaria a ser confirmado sem ler. */
    const novasSens = perms.filter(c => infoPerm[c].sensivel && anteriores.indexOf(c) < 0);
    if(novasSens.length && b.confirmar !== true)
      return res.status(409).json({ erro:'confirmar', motivo:'sensiveis',
        mensagem:'Este setor vai passar a carregar permissões sensíveis. Confira antes de salvar.',
        sensiveis: novasSens.map(c => ({ chave:c, rotulo:infoPerm[c].rotulo || c, nivel:infoPerm[c].nivel,
          acima_do_nivel: NIVEIS[infoPerm[c].nivel] > NIVEIS[nivel] })) });
    try{
      db.transaction(() => {
        let id = b.id;
        const existe = id ? db.prepare("SELECT nativo,nivel FROM setores WHERE id=?").get(id) : null;
        if(existe && existe.nivel === 'admin_geral')
          throw new Error('Admin Geral tem todas as permissões e não é editável');
        /* ⚠️ E NAO SE CRIA UM SEGUNDO ADMIN GERAL PELA TELA (divida 17).
           A guarda acima cobria so o setor que JA EXISTE — criar um setor NOVO
           de nivel `admin_geral` passava direto, e nivel admin_geral significa
           TODAS as permissoes (o resolvedor forca isso, `permissoesDe`). Um
           Admin criava "Coordenacao", marcava o nivel mais alto, se punha
           dentro e saia com acesso total. E a mesma escalada da excecao
           intransferivel, por outra porta da mesma tela. */
        if(!existe && nivel === 'admin_geral')
          throw new Error('Não dá para criar um setor de nível Admin Geral: ele tem TODAS as permissões. '
            + 'Para dar acesso total a alguém, ponha a pessoa no setor Admin Geral que já existe.');
        if(id){
          db.prepare("UPDATE setores SET nome=?, nivel=? WHERE id=?").run(nome, nivel, id);
        } else {
          const r = db.prepare("INSERT INTO setores (nome,nivel,nativo) VALUES (?,?,0)").run(nome, nivel);
          id = r.lastInsertRowid;
        }
        db.prepare("DELETE FROM setor_permissao WHERE setor_id=?").run(id);
        const ins = db.prepare("INSERT OR IGNORE INTO setor_permissao (setor_id,chave) VALUES (?,?)");
        perms.forEach(c => ins.run(id, c));
      })();
      // editar um setor muda as permissoes de quem pertence a ele -> ressincroniza
      // as areas (sombra) desses membros (setor novo ainda nao tem ninguem)
      if(b.id) db.prepare("SELECT usuario_id FROM usuario_setor WHERE setor_id=?").all(b.id)
        .forEach(m => sincronizarAreas(m.usuario_id));
      auditar(req, 'sistema', b.id ? 'setor_editado' : 'setor_criado', nome, perms.join(','));
      res.json({ ok:true });
    }catch(e){ res.status(400).json({ erro:String(e.message||e) }); }
  });

  app.delete('/api/acesso/setores/:id', (req, res) => {
    if(!soAdmin(req, res)) return;
    const id = +req.params.id;
    const s = db.prepare("SELECT nome,nativo FROM setores WHERE id=?").get(id);
    if(!s) return res.status(404).json({ erro:'setor não encontrado' });
    const usados = db.prepare("SELECT COUNT(*) n FROM usuario_setor WHERE setor_id=?").get(id).n;
    if(usados > 0) return res.status(400).json({ erro:'há '+usados+' pessoa(s) neste setor — mova antes de excluir' });
    if(s.nativo){ db.prepare("UPDATE setores SET ativo=0 WHERE id=?").run(id); }   // nativo só desativa
    else { db.prepare("DELETE FROM setor_permissao WHERE setor_id=?").run(id); db.prepare("DELETE FROM setores WHERE id=?").run(id); }
    auditar(req, 'sistema', s.nativo ? 'setor_desativado' : 'setor_excluido', s.nome, '');
    res.json({ ok:true });
  });

  // setores + exceções de um usuário (a tela de cadastro, §11)
  app.post('/api/acesso/usuario/:id/setores', (req, res) => {
    if(!soAdmin(req, res)) return;
    const uid = +req.params.id;
    const ids = (Array.isArray(req.body && req.body.setores) ? req.body.setores : []).map(Number).filter(Boolean);
    /* ⚠️ E AQUI O ULTIMO ADMIN GERAL NAO SE TRANCA DO LADO DE FORA.
       A trava existia no `auth.js` (bloquear e excluir) e nao existia aqui —
       mas tirar o setor Admin Geral da unica pessoa que o tem produz o MESMO
       resultado: ninguem mais administra o sistema, e a recuperacao e SQL
       direto no banco. Vale so quando a lista nova nao tem nenhum setor de
       nivel admin_geral: trocar um setor por outro, mantendo o cracha, passa. */
    if(ehUltimoAdminGeral(uid)){
      const temAG = ids.length ? !!db.prepare(
        `SELECT 1 FROM setores WHERE nivel='admin_geral' AND ativo=1 AND id IN (${ids.map(()=>'?').join(',')}) LIMIT 1`
      ).get(...ids) : false;
      if(!temAG) return res.status(400).json({ erro:'Esta é a única pessoa com acesso total (Admin Geral). '+
        'Dê o setor Admin Geral a outra pessoa antes de tirar o dela — senão ninguém mais administra o sistema.' });
    }
    /* ⚠️ POR NUM SETOR ALGO ACIMA DO NIVEL DA PESSOA E RECUSADO (fase 4): o
       setor de nivel maior que o dela, ou que carrega chave acima do nivel
       dela. So o setor que ENTRA agora: o que ela ja tinha nao trava a edicao. */
    const nvP = nivelDaPessoa(uid);
    if(nvP && !ehAdminGeral(uid) && ids.length){
      const ja = new Set(db.prepare('SELECT setor_id FROM usuario_setor WHERE usuario_id=?').all(uid).map(r => r.setor_id));
      for(const sid of ids){
        if(ja.has(sid)) continue;
        const st = db.prepare('SELECT id,nome,nivel FROM setores WHERE id=?').get(sid);
        if(!st) continue;
        let exige = NIVEIS[st.nivel] > NIVEIS[nvP] ? st.nivel : null;
        db.prepare('SELECT chave FROM setor_permissao WHERE setor_id=?').all(sid).forEach(r => {
          const nc = (infoPerm[r.chave] || {}).nivel;
          if(nc && NIVEIS[nc] > NIVEIS[nvP] && (!exige || NIVEIS[nc] > NIVEIS[exige])) exige = nc;
        });
        if(exige) return res.status(400).json({ erro:'O setor "'+st.nome+'" exige nível '+NOME_NIVEL[exige]+' — a pessoa é nível '+NOME_NIVEL[nvP]+'. '
          + 'Para pôr a pessoa nele, o Admin Geral sobe o nível dela antes.', motivo:'nivel', exige, nivel_pessoa:nvP });
      }
    }
    db.transaction(() => {
      db.prepare("DELETE FROM usuario_setor WHERE usuario_id=?").run(uid);
      const ins = db.prepare("INSERT OR IGNORE INTO usuario_setor (usuario_id,setor_id) VALUES (?,?)");
      ids.forEach(sid => ins.run(uid, sid));
    })();
    sincronizarAreas(uid);
    auditar(req, 'sistema', 'usuario_setores', String(uid), ids.join(','));
    res.json({ ok:true, permissoes:[...permissoesDe(uid)].sort() });
  });

  app.post('/api/acesso/usuario/:id/excecao', (req, res) => {
    if(!soAdmin(req, res)) return;
    const uid = +req.params.id;
    const b = req.body || {};
    const chave = String(b.chave || '');
    if(!infoPerm[chave]) return res.status(400).json({ erro:'permissão desconhecida' });
    /* ⚠️ O `intransferivel` DEIXOU DE SER SO UM ROTULO (divida 17, 17/09/2026).
       As tres chaves marcadas assim em `permissoes.js` (pessoas.gerenciar,
       setores.gerenciar, auditoria.ver) sao as que MANDAM NO PROPRIO ACESSO:
       quem as tem escolhe quem tem o que, e por isso elas sao de Admin Geral e
       nao se delegam. O rotulo existia desde o inicio, nao era gravado na
       tabela nem consultado em NENHUM caminho de escrita, e a tela desenhava a
       caixinha sem `disabled` — entao um Admin podia conceder a si mesmo (ou a
       qualquer um) o poder de gerenciar acessos. A tela de Acessos virava o
       caminho mais curto entre "sou admin" e "mando em tudo", e a auditoria
       registrava uma acao legitima, porque ela ERA legitima.
       REVOGAR continua livre: tirar nao escala ninguem, e recusar tambem a
       revogacao seria trava disparando no caso seguro (armadilha #6). */
    if(!b.limpar && b.concede && infoPerm[chave].intransferivel)
      return res.status(400).json({ erro:'"'+infoPerm[chave].rotulo+'" é intransferível: '+
        'ela decide quem tem acesso a quê, então só o Admin Geral a tem, por nível. '+
        'Para dar esse poder a alguém, ponha a pessoa no setor Admin Geral.' });
    /* ⚠️ CONCEDER ACIMA DO NIVEL DA PESSOA E RECUSADO NA HORA, DIZENDO POR QUE
       (fase 4 da ACESSO-POR-TELA-E-NIVEL, R-NIV-02 e 03): "Operação nunca
       alcança o Admin, nem por exceção". Revogar e limpar continuam livres. */
    if(!b.limpar && b.concede){
      const nvP = nivelDaPessoa(uid);
      if(nvP && !ehAdminGeral(uid) && NIVEIS[infoPerm[chave].nivel] > NIVEIS[nvP])
        return res.status(400).json({ erro:'"'+(infoPerm[chave].rotulo||chave)+'" exige nível '+NOME_NIVEL[infoPerm[chave].nivel]+' — a pessoa é nível '+NOME_NIVEL[nvP]+'. '
          + 'Para dar, o Admin Geral sobe o nível dela antes.', motivo:'nivel', exige:infoPerm[chave].nivel, nivel_pessoa:nvP });
    }
    if(b.limpar){
      db.prepare("DELETE FROM usuario_excecao WHERE usuario_id=? AND chave=?").run(uid, chave);
    } else {
      const concede = b.concede ? 1 : 0;
      db.prepare(`INSERT INTO usuario_excecao (usuario_id,chave,concede,motivo,criado_por)
        VALUES (?,?,?,?,?) ON CONFLICT(usuario_id,chave) DO UPDATE SET concede=excluded.concede,
        motivo=excluded.motivo, criado_por=excluded.criado_por`).run(uid, chave, concede,
        String(b.motivo||''), (req.usuario && req.usuario.nome) || '');
    }
    sincronizarAreas(uid);
    auditar(req, 'sistema', 'usuario_excecao', String(uid), chave+(b.limpar?':limpa':(b.concede?':concede':':revoga')));
    res.json({ ok:true, permissoes:[...permissoesDe(uid)].sort() });
  });

  // tela de cadastro (fora de public/ p/ o static nao expor; guarda pelo admin
  // do modelo antigo). NAO precisa mexer no auth.js.
  app.get('/acessos', (req, res) => {
    const u = req.usuario;
    if(!u) return res.redirect('/login?r=' + encodeURIComponent('/acessos'));
    if(!(u.areas || []).includes('admin'))
      return res.status(403).send('<body style="font-family:system-ui;padding:40px"><h2>Sem permissão</h2><a href="/login">Entrar com outro usuário</a></body>');
    res.sendFile(path.join(__dirname, 'views', 'acessos.html'));
  });

  // ══════════════ FASE 3 — motor de decisao do modelo novo ══════════════
  // Mapa rota -> permissao. Telas e acoes sensiveis/admin sao gateadas por
  // permissao; leituras gerais de operacao ficam '@logado' (qualquer logado),
  // como hoje. '@admin' = tem alguma permissao de nivel admin+; '@ag' = Admin
  // Geral. Rota nao listada cai no default '@logado' e aparece na cobertura.
  /* O mapa de telas (fase 2 da ACESSO-POR-TELA-E-NIVEL): as linhas de TELA do
     permDaRota leem daqui. As de API nao mudam. */
  const MAPA = require('./telas');
  const TELA_DA_ROTA = {};
  MAPA.TELAS.forEach(t => { TELA_DA_ROTA[t.rota] = t; });
  function permDaRota(pathRaw, method){
    const p = (pathRaw || '').replace(/\/+$/,'') || '/';
    const M = (method || 'GET').toUpperCase();
    const eq = (x) => p === x;
    const pre = (x) => p === x || p.indexOf(x + '/') === 0;
    // ── telas ──
    if(eq('/') || eq('/admin') || eq('/index.html')) return '@admin';
    /* AS TELAS SAEM DO MAPA (spec ACESSO-POR-TELA-E-NIVEL, fase 2): uma linha
       por tela em `telas.js`, com as permissoes que a abrem. Tela nova entra
       la, e nao aqui — e tela fora do mapa continua nascendo negada (#29).
       Desde a fase 5 as telas do Admin (`/admin/...`) tambem saem daqui. */
    const tela = TELA_DA_ROTA[p];
    if(tela) return tela.perms.length === 1 ? tela.perms[0] : tela.perms.slice();
    /* A ENTRADA DO BLOCO 250 NO MENU (fase 6 da ACESSO-POR-TELA-E-NIVEL): a
       porta so redireciona (dev_route), e deixa de ser @logado — abre para
       quem alcanca alguma das tres telas das devolucoes. */
    /* O endereço da antiga 203 Subir PDF só redireciona para a 103 (05/11/2026,
       D2) — quem julga é o portão da 103. */
    if(eq('/expedicao') || eq('/expedicao.html')) return '@logado';
    if(eq('/devolucoes')) return ['devolucao.registrar','devolucao.acompanhar','devolucao.lancar','devolucao.dinheiro','devolucao.baixar'];
    // As telas que a pessoa abre (fase 5): cada um ve as proprias, so nome e endereco.
    if(eq('/api/telas/minhas')) return '@logado';
    /* Onde cada ajuste da 906 vale: de quem abre a 906 (AJUSTE de 24/11/2026). */
    if(eq('/api/parametros/onde')) return ['sobmedida.parametro.ler', 'sobmedida.parametro.editar', 'producao.corrigir', '@admin'];   // + a etiqueta parada (PRODUCAO-MAPA-E-MOTOR v7)
    /* O MANUAL (spec MANUAL-DO-SISTEMA, fase 1, 21/11/2026): seis leituras. "Ver
       todas as telas" é chave própria (D8); o resto é de quem lê o manual. A tela
       /manual sai do mapa, como as outras. ANTES do pre('/api/manual'): a linha
       da chave mais estreita vem primeiro, senão cairia na mais larga. */
    if(eq('/api/manual/todas')) return 'manual.ver_todas';
    if(pre('/api/manual')) return 'manual.ler';
    if(eq('/baixar-backup')) return '@ag';
    // ── acoes/admin por API ──
    // A tarja do modo teste aparece para todos (§11): so o booleano, so leitura.
    if(M === 'GET' && eq('/api/teste/ativo')) return '@logado';
    // O modo teste foi APOSENTADO (11/11/2026): ligar e recusado (410); o resto
    // so serve para encerrar um que ainda estivesse ligado, e e do Admin Geral.
    if(pre('/api/teste')) return '@ag';
    if(pre('/api/usuarios')) return 'pessoas.gerenciar';
    if(pre('/api/acesso/setores')) return 'setores.gerenciar';
    if(eq('/api/acesso/divergencias')) return 'auditoria.ver';
    if(eq('/api/acesso/auditoria') || eq('/api/acesso/cobertura')) return 'auditoria.ver';
    if(pre('/api/acesso')) return 'pessoas.gerenciar';
    if(eq('/api/backup')) return '@ag';
    if(M !== 'GET' && eq('/api/revisao')) return 'revisao.executar';
    /* QUEM-FEZ-E-REVISAO (04/11/2026): cancelar, desfazer e a ultima sao a
       mesma bancada e a mesma pessoa. Sem estas linhas elas cairiam no
       `pre('/api/revisao')` das leituras, que aceita o admin: o admin
       desfaria revisao sem operar a bancada. */
    if(eq('/api/revisao/cancelar') || eq('/api/revisao/desfazer') || eq('/api/revisao/ultima')) return 'revisao.executar';
    if(M !== 'GET' && eq('/api/rejeicao')) return 'revisao.rejeitar';
    if(pre('/api/material-extra')) return 'material.extra';   // a 106 (FICHAS-NO-CADASTRO-UNICO)
    /* A PRODUCAO DA MEDIDA PADRAO (PRODUCAO-MAPA-E-MOTOR v7, §14): a aba de
       etiquetas da 401 e do Supervisor; cancelar etiqueta e corrigir. A bolinha
       do ☰ Menu pergunta so o numero. As bancadas, cada uma a sua chave. O
       tradutor e quem fez a persiana sao leitura de quem bipa. */
    if(eq('/api/producao/etiquetas/cancelar') || pre('/api/producao/corrigir')) return 'producao.corrigir';
    if(pre('/api/bancada/revisao')) return 'revisao.executar';      // conferir a bancada (§15)
    if(pre('/api/bancada/embalagem')) return 'embalagem.executar';
    if(pre('/api/producao/etiquetas')) return 'producao.etiqueta';
    if(pre('/api/producao/corte/tecido')) return 'producao.cortar_tecido';
    if(pre('/api/producao/corte/tubo')) return 'producao.cortar_tubo';
    if(pre('/api/producao/montagem')) return 'producao.montar';
    if(pre('/api/producao/traduzir')) return '@logado';
    if(pre('/api/producao/persiana')) return ['revisao.executar','producao.montar','embalagem.executar','relatorios.ver','@admin'];
    if(M !== 'GET' && eq('/api/montagem')) return 'embalagem.executar';
    /* Cancelar a embalagem em andamento (21/11/2026): a mesma bancada. */
    if(eq('/api/montagem/cancelar')) return 'embalagem.executar';
    /* A peca com defeito volta da Embalagem para a Revisao (EMBALAGEM-DEFEITO-VOLTA):
       marca quem embala; decide quem registra a peca com problema na Revisao. */
    if(eq('/api/montagem/defeito')) return 'embalagem.executar';
    /* A prioridade e a reserva da embalagem (EMBALAGEM-PRIORIDADE, 23/11/2026):
       reservar e renovar sao a bancada; ler os blocos, como o GET /api/fila. */
    if(eq('/api/montagem/reservar') || eq('/api/montagem/renovar')) return 'embalagem.executar';
    if(eq('/api/montagem/prioridade')) return ['embalagem.executar','etiqueta.emitir','@admin'];
    if(M !== 'GET' && pre('/api/revisao/defeitos')) return 'revisao.rejeitar';
    if(eq('/api/revisao/defeitos')) return 'revisao.executar';
    if(M !== 'GET' && eq('/api/embalar')) return 'etiqueta.emitir';
    /* A trava da 201 (CONFERENCIA-CARRINHOS fase 3): ler e da bancada e do
       admin; soltar e decidir, da chave nova (a rota confere de novo). */
    if(eq('/api/etiqueta/trava') && M === 'GET') return ['etiqueta.emitir','expedicao.caixa_nao_encontrada','@admin'];
    if(eq('/api/etiqueta/coletas') && M === 'GET') return ['etiqueta.emitir','expedicao.caixa_nao_encontrada','@admin'];   // os blocos por coleta da 201 (COLETA-EM-SEQUENCIA)
    if(M !== 'GET' && (eq('/api/etiqueta/trava/nao-encontrada') || eq('/api/etiqueta/trava/nao-encontrada/resolver')
       || eq('/api/etiqueta/reimpressa/decidir'))) return 'expedicao.caixa_nao_encontrada';
    if(M !== 'GET' && eq('/api/carregar')) return 'carregamento.executar';
    /* A caixa de varias peca a peca e o "Recomecar" (CARREGAMENTO-SEGUNDA-PESSOA
       fase 2): o mesmo bipe da area e do canto, com a mesma chave. */
    if(M !== 'GET' && (eq('/api/carregar/peca') || eq('/api/carregar/recomecar'))) return 'carregamento.executar';
    /* O "Sobrou" (CONFERENCIA-E-BAIXA, fase 2-B): quem tem a etiqueta de venda e
       a conferencia marca a sobra E devolve o saldo, bipando o SKU (D3, sem
       chave nova). Substitui o "Motorista recusou", que virou um dos motivos. */
    if(M !== 'GET' && eq('/api/carregamento/sobra')) return 'carregamento.executar';
    /* A VENDA CANCELADA EM DUAS PESSOAS (CONFERENCIA-EXPEDICAO fase 4): marcar e
       a sobra acima, da bancada; confirmar e recusar sao da chave nova. A
       lista e lida pela bancada, por quem confirma e pelo admin. O fim do dia
       ("a coleta nao passou", fase 3) e da bancada. */
    if(M !== 'GET' && (eq('/api/carregamento/cancelada/confirmar') || eq('/api/carregamento/cancelada/recusar'))) return 'cancelamento.confirmar';
    if(M !== 'GET' && eq('/api/carregamento/fimdia')) return 'carregamento.executar';
    if(M === 'GET' && eq('/api/carregamento/sobras')) return ['carregamento.executar','cancelamento.confirmar','@admin'];
    /* A SAIDA DO CAMINHAO (fase 3 da SAIDA-E-DUPLA-CONFERENCIA): abrir, bipar
       as sobras e fechar a que BATEU sao da bancada que bipa a caixa. Liberar
       com numero diferente do motorista tem chave propria, e vem ANTES do
       `pre` — atras dele a chave seria engolida e nao mandaria em nada. */
    if(M !== 'GET' && eq('/api/saida/liberar')) return 'saida.liberar';
    if(M !== 'GET' && pre('/api/saida')) return 'carregamento.executar';
    /* A VIAGEM A AGENCIA (fase 4): a mesma regra da saida do caminhao — a
       bancada opera, e liberar com numero diferente do atendente e da mesma
       chave `saida.liberar`, de novo ANTES do `pre`. */
    if(M !== 'GET' && eq('/api/viagem/liberar')) return 'saida.liberar';
    if(M !== 'GET' && pre('/api/viagem')) return 'carregamento.executar';
    /* O CARRINHO E A ENTREGA (spec CONFERENCIA-CARRINHOS, 25/11/2026): a mesma
       regra — a bancada reconta, passa e entrega; liberar com número diferente
       é `saida.liberar`, ANTES do `pre`. */
    if(M !== 'GET' && eq('/api/entrega/liberar')) return 'saida.liberar';
    if(M !== 'GET' && (pre('/api/entrega') || pre('/api/carrinho'))) return 'carregamento.executar';
    // Fechar a coleta com o motorista e ato da mesma bancada que bipa a caixa:
    // quem carrega e quem confere o numero na frente do caminhao.
    if(M !== 'GET' && pre('/api/coleta')) return 'carregamento.executar';
    /* O bipe das pecas da caixa de pacote (§5, #23) acontece na BANCADA da
       Etiqueta de Venda, nao no upload — e sem ele a impressao e recusada.
       Cair no `pre('/api/lote')` abaixo o deixaria em 'pdf.subir', e quem tem
       so 'etiqueta.emitir' nao conseguiria conferir NEM imprimir: a trava
       trancaria a propria bancada que ela existe para proteger. */
    if(M !== 'GET' && eq('/api/lote/conferir')) return 'etiqueta.emitir';
    if(M !== 'GET' && pre('/api/lote')) return 'pdf.subir';
    if(pre('/api/print')) return 'etiqueta.emitir';
    // Reimpressao: mesma bancada, mesma permissao de imprimir. A LEITURA tambem
    // e gateada — a lista de impressos carrega comprador, cidade e NF, que e
    // dado de cliente, nao numero de operacao.
    if(eq('/api/impressos') || eq('/api/reimprimir')) return 'etiqueta.emitir';
    /* As caixas de varias persianas (§5-B): mesma regra dos impressos, e pelo
       mesmo motivo. A lista carrega COMPRADOR e NF — dado de cliente, nao numero
       de operacao —, entao ela e da bancada que emite a etiqueta, nao de
       qualquer pessoa logada. A lista por SKU (`/api/pendentes`) nao carrega
       nome nenhum e segue como estava. */
    if(eq('/api/pendentes/varias')) return 'etiqueta.emitir';
    // Divergencia de leitura da folha: ver e do admin; RESOLVER exige a mesma
    // permissao de quem hoje destrava bloqueado cadastrando SKU — e a mesma
    // decisao, "qual peca e essa", tomada olhando o pedido no Mercado Livre.
    if(M !== 'GET' && pre('/api/divergencias')) return 'sku.cadastrar';
    if(eq('/api/divergencias')) return '@admin';
    // Canceladas depois da etiqueta (VENDAS-E-MEDIA fase 2): o card de Bloqueados, so leitura.
    if(eq('/api/canceladas')) return '@admin';
    // Etiqueta em formato desconhecido (§8-B): ver e decidir se a caixa vai
    // pro carro ou pro caminhao da coleta e da GESTAO, por regra do dono.
    if(pre('/api/modalidade')) return '@admin';
    /* Pacote (§5, armadilha #23): a terceira trava da aba Bloqueados, e a unica
       das tres com chave PROPRIA. As outras duas decidem qual peca e essa
       (sku.cadastrar) e por onde a caixa sai ('@admin'); esta decide QUANTAS
       persianas vao dentro e, com isso, quantas baixam do estoque na impressao.
       VER continua '@admin', como o resto da aba. */
    /* A venda da folha sem etiqueta (fase 1-B, 27/10/2026): LER e de quem
       imprime etiqueta (a Etiqueta de Venda mostra a linha do aviso) e do
       admin; RESOLVER fica com a aba Bloqueados, o lugar unico das pendencias
       (decisao do dono), como a modalidade logo acima. */
    if(pre('/api/contaaberta')) return '@admin';   // o PDF cuja conta nao fecha (central, fase 2)
    if(pre('/api/etiquetafalha')) return '@admin'; // a etiqueta do ML com campo que nao se le (AVISO-ETIQUETA-DIFERENTE)
    if(M !== 'GET' && pre('/api/semetiqueta')) return '@admin';
    if(eq('/api/semetiqueta')) return ['etiqueta.emitir','@admin'];
    if(M !== 'GET' && pre('/api/pacote')) return 'pacote.assinar';
    if(pre('/api/pacote')) return '@admin';
    if(eq('/api/auditoria/skus')) return '@admin';
    if(M !== 'GET' && eq('/api/devolucao')) return 'devolucao.registrar';
    if(M !== 'GET' && eq('/api/devolucao/baixa')) return 'devolucao.baixar';
    /* A revisao que ficou sem caso (CONSERTO de 03/11/2026): a lista dos casos
       esperados de um SKU e lida pelo Edvaldo, pela Baixa e por quem acompanha;
       ligar pela Baixa e de quem da baixa. */
    if(M === 'GET' && eq('/api/devolucao/esperadas')) return ['devolucao.registrar','devolucao.baixar','devolucao.acompanhar','devolucao.lancar'];
    if(M !== 'GET' && eq('/api/devolucao/ligar-caso')) return 'devolucao.baixar';
    /* AS DEVOLUCOES EM ANDAMENTO. `/api/devolucao-casos` NAO cai no
       `pre('/api/devolucao')` (o pre exige a barra), e por isso cada porta e
       declarada aqui, com a chave dela. As decisoes de dinheiro tem a chave
       PROPRIA antes do resto: atras de uma regra mais larga ela seria engolida
       e nao mandaria em nada. O handler confere `devolucao.dinheiro` de novo. */
    if(pre('/api/devolucao-casos')){
      const m = p.match(/^\/api\/devolucao-casos\/[^/]+\/([a-z_-]+)$/);
      const acao = m ? m[1] : '';
      if(M !== 'GET' && ['perda','devolver-comprador','reembolso','entregue-sem-confirmacao'].indexOf(acao) >= 0) return 'devolucao.dinheiro';
      /* O frete do envio de item faltante é valor do caso: de quem lança ou
         acompanha (ITEM-FALTANTE R-ENV-10), como o `valor`. */
      if(M !== 'GET' && acao === 'enviar') return ['devolucao.acompanhar','devolucao.lancar','devolucao.dinheiro'];
      /* Os valores do caso sao de quem lanca e de quem acompanha (AJUSTE de
         03/11/2026, dono); o valor perdido e o devolvido, o handler confere
         o dinheiro. */
      if(M !== 'GET' && acao === 'valor') return ['devolucao.acompanhar','devolucao.lancar','devolucao.dinheiro'];
      if(M !== 'GET' && (eq('/api/devolucao-casos') || acao === 'editar' || acao === 'tipo')) return 'devolucao.lancar';
      if(M !== 'GET') return 'devolucao.acompanhar';
      return ['devolucao.acompanhar','devolucao.lancar','devolucao.dinheiro'];
    }
    /* O AJUSTE EM DUAS PESSOAS (fase 3 da ESTOQUE-LIVRO-E-CONFERENCIA). Pedir e
       estoque.ajustar; aprovar e estoque.aprovar_ajuste; recusar e das duas —
       quem pediu desiste do proprio, e o handler exige a de aprovar para o
       pedido de outra pessoa. A fila e lida por quem pede e por quem aprova.
       O POST /api/estoque antigo so recusa, e fica com a chave de quem pede:
       e para essa pessoa que a recusa diz o caminho. */
    if(M !== 'GET' && eq('/api/estoque/ajuste')) return 'estoque.ajustar';
    if(eq('/api/estoque/ajuste/pendentes')) return ['estoque.ajustar','estoque.aprovar_ajuste'];
    if(M !== 'GET' && pre('/api/estoque/ajuste') && /\/aprovar$/.test(p)) return 'estoque.aprovar_ajuste';
    if(M !== 'GET' && pre('/api/estoque/ajuste') && /\/recusar$/.test(p)) return ['estoque.ajustar','estoque.aprovar_ajuste'];
    if(M !== 'GET' && eq('/api/estoque')) return 'estoque.ajustar';
    // A aba Estoque do admin: o painel e o historico de ajustes sao leitura de
    // GESTAO, nao de operacao. O painel carrega alvo, cobertura e o que falta
    // produzir do catalogo inteiro; o historico diz quem mexeu no saldo e por
    // que. Ficam com a mesma chave da tela que os mostra ('/' e '@admin'), e
    // nao caindo no '@logado' do fim por omissao.
    /* O extrato vem ANTES da linha de escrita de `/api/estoque` la em cima? Nao
       precisa: aquela so pega `M !== 'GET'`. Aqui e leitura, e e `@admin` como
       o resto da aba — quem abre Estoque ve o livro do SKU que esta olhando. */
    if(eq('/api/estoque/painel') || eq('/api/estoque/ajustes') ||
       pre('/api/estoque/extrato')) return '@admin';
    if(M !== 'GET' && eq('/api/alvo')) return 'alvo.editar';
    if(M !== 'GET' && pre('/api/planejamento')) return 'planilha.importar';
    if(M !== 'GET' && eq('/api/skus')) return 'sku.cadastrar';
    /* A etiqueta de SKU em PDF (20/10/2026) e LEITURA, apesar do POST: ela so
       desenha o que o GET /api/skus ja entrega a qualquer logado — e era dali
       que a pagina antiga, impressa pelo navegador, tirava tudo. `@logado`
       mantem exatamente quem imprimia; uma chave nova mudaria quem pode o quê. */
    if(eq('/api/skus/etiqueta')) return '@logado';
    // Antes do DELETE generico: /api/skus/pendencias e leitura da tela de
    // cadastro, nao exclusao de SKU.
    if(eq('/api/skus/pendencias')) return 'sku.cadastrar';
    if(M === 'DELETE' && pre('/api/skus')) return 'sku.excluir';
    // Compras Fase 0. As duas leituras ficam '@logado' por DECISAO, nao por
    // omissao: sao listas de apoio de tela, sem dado sensivel, como GET
    // /api/skus e GET /api/listas/:tipo.
    if(M !== 'GET' && pre('/api/cores')) return 'sku.cadastrar';
    if(M !== 'GET' && pre('/api/tecidos')) return 'sku.cadastrar';
    if(M !== 'GET' && pre('/api/modelos')) return 'modelo.cadastrar';
    if(eq('/api/cores') || eq('/api/modelos') || eq('/api/tecidos')) return '@logado';
    // ── COMPRAS (COMPRAS.md §10) ──
    // custo.ver e sensivel: custo do produto e a informacao mais estrategica do
    // sistema. Quem opera nao enxerga, e todo acesso passa pela auditoria.
    if(eq('/api/skus/custo')) return 'custo.ver';
    /* A FICHA ABRE COM AS CHAVES DA 404, E O CUSTO É A CAIXINHA DE VALOR (R-VAL,
       spec ARRUMAR-O-LUGAR, 11/11/2026). Até aqui a LEITURA pedia custo.ver, e
       quem abria a 404 com modelo.cadastrar ou compras.ver levava 403 na ficha
       inteira — via a tela e não via a ficha. Agora a leitura sai sem o custo
       (a poda é do ficha_route.js), e gravar a ficha continua pedindo custo.ver. */
    if(M === 'GET' && /^\/api\/ficha\/[^/]+$/.test(p)) return ['modelo.cadastrar','custo.ver','compras.ver'];
    /* O catalogo unico (FICHAS-NO-CADASTRO-UNICO fase 5): os produtos do sob
       medida listados na 404, pelas chaves que abrem a 404. So nome e se esta
       ativo — nenhum preco. */
    if(M === 'GET' && eq('/api/catalogo/sobmedida')) return ['modelo.cadastrar','custo.ver','compras.ver'];
    if(M === 'GET' && /^\/api\/catalogo\/sobmedida\/\d+\/medida$/.test(p)) return ['modelo.cadastrar','custo.ver','compras.ver'];
    if(pre('/api/ficha')) return 'custo.ver';
    // Quem mexe numa formula mexe no consumo de material de toda a linha.
    if(M !== 'GET' && pre('/api/formulas')) return 'modelo.cadastrar';
    /* `pre` e nao `eq`: a leitura das MEDIDAS de um modelo
       (/api/formulas/medidas/:id) entrou depois, e com `eq` ela nao casava
       nenhuma regra e caia no fallback de rota nao declarada. Enquanto a divida
       12(c) do §14 nao existir — registro em que rota sem permissao NASCE
       negada — cada rota nova precisa vir com a sua linha aqui, e e por isso
       que esta usa prefixo: a proxima leitura de formula ja nasce coberta. */
    /* A LEITURA DA FICHA É DA 404 (R-VAL, ③ REVISÃO): com a ficha aberta sem o
       custo, quem abre a tela com modelo.cadastrar levava 403 nas fórmulas e
       via a tabela vazia. A fórmula não tem dinheiro. */
    if(M === 'GET' && pre('/api/formulas')) return ['modelo.cadastrar','custo.ver','compras.ver'];
    if(pre('/api/formulas')) return 'compras.ver';
    if(M !== 'GET' && pre('/api/fornecedores')) return 'fornecedor.cadastrar';
    /* COMPRAS-E-RECEBIMENTO fase 11: o certificado (so o Admin Geral) e as notas
       da Receita (quem lanca nota ou ve custo; consultar agora: certificado). */
    if(pre('/api/certificado')) return 'certificado.gerenciar';
    if(eq('/api/dfe/consultar')) return 'certificado.gerenciar';
    if(M !== 'GET' && pre('/api/dfe')) return 'nota.lancar';
    if(pre('/api/dfe')) return ['nota.lancar','custo.ver'];
    /* COMPRAS-E-RECEBIMENTO fase 7: a compra programada (R-CMP-46 a 48). */
    if(M !== 'GET' && pre('/api/compras/programada')) return 'pedido.criar';
    if(pre('/api/compras/programada')) return ['compras.ver','pedido.criar'];
    /* COMPRAS-E-RECEBIMENTO fase 6: a contagem de material (R-CMP-42 a 45),
       pelas chaves de contagem que ja existem. */
    if(eq('/api/contagem-material/pendentes')) return ['contagem.aprovar','contagem.ajustar'];
    /* o tecido de antes etiquetado na 504 muda o saldo: e de quem aprova a contagem */
    if(eq('/api/contagem-material/a-etiquetar') || eq('/api/contagem-material/etiquetar')) return 'contagem.aprovar';
    if(M !== 'GET' && pre('/api/contagem-material/itens')) return 'contagem.aprovar';
    if(eq('/api/contagem-material/consumo')) return ['compras.ver','contagem.aprovar','contagem.contar'];
    if(pre('/api/contagem-material')) return 'contagem.contar';
    /* COMPRAS-E-RECEBIMENTO fase 5: o endereco e o volume (R-CMP-38 a 41). */
    if(M !== 'GET' && /\/enderecos$/.test(p) && pre('/api/almoxarifados')) return 'almoxarifado.cadastrar';
    if(/\/enderecos$/.test(p) && pre('/api/almoxarifados')) return ['almoxarifado.cadastrar','volume.movimentar','compras.ver','contagem.contar','pedido.receber'];
    if(M !== 'GET' && pre('/api/enderecos')) return 'almoxarifado.cadastrar';   // renomear/desativar (fase 10)
    /* SEM contagem.contar (revisão do PR #305): o estoque traz o saldo, e a
       contagem da 504 é cega (R-CMP-42). */
    if(/\/estoque$/.test(p) && pre('/api/almoxarifados')) return ['volume.movimentar','almoxarifado.cadastrar','compras.ver'];
    if(pre('/api/enderecos')) return ['volume.movimentar','almoxarifado.cadastrar'];
    if(M !== 'GET' && pre('/api/volumes')) return 'volume.movimentar';
    if(pre('/api/volumes')) return ['volume.movimentar','pedido.receber','compras.ver','almoxarifado.cadastrar'];
    /* COMPRAS-E-RECEBIMENTO fase 1: o almoxarifado (R-CMP-38). Ler e de quem
       cadastra material, de quem compra, recebe ("levar para") e conta. */
    if(M !== 'GET' && pre('/api/almoxarifados')) return 'almoxarifado.cadastrar';
    if(pre('/api/almoxarifados')) return ['almoxarifado.cadastrar','componente.cadastrar','compras.ver','pedido.receber','contagem.contar','volume.movimentar'];
    /* a lista de materiais da 404 (sem dinheiro): as chaves que abrem a 404 (AJUSTE de 12/11/2026) */
    if(M === 'GET' && eq('/api/componentes/para-ficha')) return ['modelo.cadastrar','custo.ver','compras.ver'];
    if(eq('/api/componentes/opcoes') || eq('/api/componentes/pendencias')) return ['componente.cadastrar','compras.ver'];
    if(M !== 'GET' && pre('/api/componentes')) return 'componente.cadastrar';
    if(M !== 'GET' && pre('/api/ofertas')) return 'preco.lancar';
    // Leituras de compras: preco de fornecedor nao e leitura de operacao. Quem
    // recebe (nivel operacao) NAO VE PRECO em lugar nenhum — regra 14 do §13.
    if(eq('/api/ofertas') || eq('/api/precos/historico')) return 'compras.ver';
    if(eq('/api/comparar') || eq('/api/compras/lista')) return 'compras.ver';
    // Fase 6: a corrente venda -> peca -> material. Nao carrega preco, mas
    // carrega a ficha (quanto cada peca consome), que e informacao estrategica
    // como o custo. Fica com o resto de compras.
    if(eq('/api/compras/necessidade')) return 'compras.ver';
    if(eq('/api/custo/historico')) return 'custo.ver';
    // Pedido: criar/enviar/cancelar e do Comprador; pagar e do Financeiro; ver
    // o que esta a caminho e de OPERACAO, porque quem recebe precisa saber o que
    // vem — e por isso a leitura NAO carrega preco (regra 14 do §13).
    // Recebimento (§8): a tela e as rotas de conferencia sao de OPERACAO e nao
    // carregam preco. Lancar o preco da nota e do Comprador.
    /* COMPRAS-E-RECEBIMENTO fase 4: a nota (R-CMP-27: so custo.ver ou nota.lancar).
       Regime e tabela de credito: a rota pede nota.lancar, e o handler exige o
       Admin Geral. */
    if(M !== 'GET' && pre('/api/notas')) return 'nota.lancar';
    if(pre('/api/notas')) return ['custo.ver','nota.lancar'];
    /* COMPRAS-E-RECEBIMENTO fase 3: o retido e o aviso (R-CMP-33), o prazo medido. */
    if(eq('/api/recebimento/retidos')) return ['recebimento.liberar','compras.ver'];
    if(M !== 'GET' && pre('/api/recebimento/itens')) return 'recebimento.liberar';
    if(eq('/api/compras/prazo')) return ['compras.ver','pedido.criar'];
    if(eq('/recebimento')) return 'pedido.receber';
    if(eq('/api/recebimento/aguardando')) return 'pedido.ver';
    if(M !== 'GET' && /\/preco$/.test(p) && pre('/api/recebimento')) return 'preco.lancar';
    if(M !== 'GET' && eq('/api/recebimento')) return 'pedido.receber';
    if(eq('/api/recebimento/devolucoes')) return 'compras.ver';
    /* COMPRAS-E-RECEBIMENTO fase 2: aprovar (alcada), parcelas, anexos, compra
       rapida, alcadas. Antes do generico de /api/pedidos. */
    if(M !== 'GET' && /\/aprovar$/.test(p) && pre('/api/pedidos')) return 'pedido.aprovar';
    if(/\/parcelas$/.test(p) && pre('/api/pedidos')) return M === 'GET' ? ['custo.ver','nota.lancar','pedido.pagar'] : ['pedido.criar','pedido.pagar'];
    if(M !== 'GET' && /\/pagar$/.test(p) && pre('/api/parcelas')) return 'pedido.pagar';
    if(M === 'DELETE' && pre('/api/parcelas')) return ['pedido.criar','pedido.pagar'];
    if(eq('/api/compras/opcoes')) return ['compras.ver','pedido.criar','pedido.receber','componente.cadastrar'];
    if(M !== 'GET' && pre('/api/compras/alcadas')) return 'alcada.definir';
    if(pre('/api/compras/alcadas')) return ['alcada.definir','pedido.aprovar','pedido.criar'];
    if(M !== 'GET' && eq('/api/compras/anexos')) return ['pedido.criar','pedido.pagar','nota.lancar','pedido.receber'];
    if(pre('/api/compras/anexos')) return ['compras.ver','pedido.criar','pedido.pagar','nota.lancar'];
    if(M !== 'GET' && eq('/api/compras/rapida')) return 'pedido.criar';
    if(M !== 'GET' && /\/fechar$/.test(p) && pre('/api/pedidos')) return 'pedido.criar';
    if(eq('/api/pedidos/zumbis')) return 'compras.ver';
    if(M !== 'GET' && pre('/api/pedidos') && /\/pagar$/.test(p)) return 'pedido.pagar';
    if(M !== 'GET' && pre('/api/pedidos')) return 'pedido.criar';
    if(pre('/api/pedidos')) return 'pedido.ver';
    if(eq('/api/fornecedores') || eq('/api/componentes')) return 'compras.ver';
    if(M !== 'GET' && eq('/api/cruzamento/aplicar')) return 'producao.lancar';
    /* A CONFERENCIA EM TRES PAPEIS (fase 2 da ESTOQUE-LIVRO-E-CONFERENCIA). Cada
       rota com a chave do papel; `terminar-sku` serve as duas rodadas e aceita
       as duas chaves — o handler confere a da rodada em que o item esta. O
       andamento e lido por quem planeja E por quem aprova: e a mesma tela. */
    /* A MESA DE CORRECOES (fase 1, 02/10/2026). As LEITURAS tambem pedem a
       chave: o `passivo` e a lista de tudo que esta errado na operacao, e o
       `/:tipo/:id` devolve a historia do volume. */
    if(pre('/api/correcao')) return 'correcao.executar';
    /* A VERSAO 2 (04/11/2026): as tres rodadas pelas mesmas tres rotas (`hoje`,
       `bipe`, `terminar`), com contar OU desempatar — e o dominio que diz qual
       rodada a pessoa pode contar, item a item. A tarja e de qualquer pessoa
       logada: quem nao tem a chave recebe nada. */
    if(eq('/api/inventario/tarja')) return '@logado';
    if(eq('/api/inventario/hoje') || eq('/api/inventario/bipe') || eq('/api/inventario/terminar')) return ['contagem.contar','contagem.desempatar'];
    if(eq('/api/inventario/geral/terminar-prateleira')) return 'contagem.contar';
    if(eq('/api/inventario/sugestao') || eq('/api/inventario/abrir') || eq('/api/inventario/encerrar') ||
       eq('/api/inventario/geral/abrir') || eq('/api/inventario/quinzenal/abrir') || eq('/api/inventario/rodizio')) return 'contagem.planejar';
    if(eq('/api/inventario/andamento')) return ['contagem.planejar','contagem.resolver','contagem.relatorio'];
    if(eq('/api/inventario/aprovacao') || eq('/api/inventario/aprovar') || eq('/api/inventario/rejeitar') ||
       eq('/api/inventario/resolver')) return 'contagem.resolver';
    if(eq('/api/inventario/relatorio')) return 'contagem.relatorio';
    // contagem em dois passos (secao 9): aprovar/rejeitar o pendente exige
    // contagem.ajustar; contar e ENVIAR (que pode virar pendente) exige so
    // contagem.contar — o handler decide aplicar direto ou enfileirar.
    if(pre('/api/contagem/pendentes')) return 'contagem.ajustar';
    // §8: a lista de materiais da tela de contagem fica em 'contagem.contar' por
    // DECISAO, e nao em 'compras.ver': quem conta precisa escolher o que esta
    // contando, e a rota devolve nome, unidade e saldo — nunca preco (regra 14
    // do §13). Quem nao conta nao tem por que ver a lista.
    if(eq('/api/contagem/componentes')) return 'contagem.contar';
    if(M !== 'GET' && pre('/api/contagem')) return 'contagem.contar';
    if(M !== 'GET' && eq('/api/config/horarios')) return 'horarios.editar';
    /* OS HORARIOS DE SAIDA (spec HORARIOS-DE-COLETA): lancar, ler o dia, a
       semana e a historia e de quem tem `coleta.horario`. O relogio (status) e
       de quem trabalha na Expedicao — e de todo nivel Supervisor ou acima,
       que ve a faixa em qualquer tela (D5). So horas e numeros de caixa. */
    if(eq('/api/saidas/status')) return ['coleta.horario','etiqueta.emitir','carregamento.executar','pdf.subir','@supervisor'];
    /* Ver os horários do dia é também de quem sobe o PDF — é no upload que ele
       escolhe a saída; corrigir horário, a semana e a história ficam com
       `coleta.horario`, que é de Supervisor e Admin (AJUSTE de 05/11/2026). */
    if(M === 'GET' && eq('/api/saidas/dia')) return ['coleta.horario','pdf.subir'];
    if(M === 'POST' && eq('/api/saidas/conferir')) return ['pdf.subir','coleta.horario'];   // o primeiro upload confere o dia (fase 3)
    if(M === 'POST' && eq('/api/saidas/coleta-nova')) return ['pdf.subir','coleta.horario'];   // o upload acrescenta a coleta nova (COLETA-EM-SEQUENCIA, D5)
    if(M === 'GET' && eq('/api/saidas/painel-upload')) return ['pdf.subir','coleta.horario'];  // as caixas da 103, uma por saída de hoje (15/12/2026)
    if(M === 'POST' && eq('/api/saidas/mover-pdf')) return ['pdf.subir','coleta.horario'];     // trocar a coleta de um PDF (quem subiu, ou quem corrige horário)
    if(pre('/api/saidas')) return 'coleta.horario';
    /* `pre` e nao `eq`: o conteudo da etiqueta (/api/config/kit/etiqueta, spec
       GERADOR-ETIQUETA-KIT) e a mesma pergunta do mesmo card — o que a
       Embalagem bipa e o que vai impresso nela. Com `eq` a rota nova cairia no
       default '@logado' e qualquer pessoa logada mudaria o QR do manual, sem
       erro e sem log (§5, armadilha #23: a ponta que some em silencio). */
    if(M !== 'GET' && pre('/api/config/kit')) return 'kit.editar';
    // Ligar/desligar a conferencia dupla muda o que a expedicao e obrigada a
    // fazer — e decisao de quem responde pela operacao, nao de quem carrega.
    if(M !== 'GET' && eq('/api/config/conferencia')) return '@admin';
    /* Os dois tempos minimos da bancada (906, AJUSTE de 24/11/2026): ler e
       mudar sao do nivel Admin, como o segundo bipe. */
    if(eq('/api/config/tempos-minimos')) return '@admin';
    /* A hora do corte da sessao e os minutos sem uso (906, LOGIN-PESSOAL fase
       2): ler, quem e nivel Admin; mudar, so o Admin Geral (sao de seguranca). */
    if(M !== 'GET' && eq('/api/config/sessao')) return '@ag';
    if(eq('/api/config/sessao')) return '@admin';
    /* Os dias da etiqueta de producao parada (PRODUCAO-MAPA-E-MOTOR v7,
       §14.3): le quem imprime ou corrige; muda quem corrige, na 906. */
    if(M !== 'GET' && eq('/api/config/etiqueta-parada')) return 'producao.corrigir';
    if(eq('/api/config/etiqueta-parada')) return ['producao.etiqueta','producao.corrigir','@admin'];
    /* ⚠️ ANTES do `pre('/api/kit')`, senao a impressao cai em `kit.editar` e a
       chave nova nao manda em nada — a ponta que some em silencio (§5,
       armadilha #23). Imprimir e tirar copia do que ja foi decidido; editar e
       decidir o que a Embalagem passa a bipar. */
    if(M !== 'GET' && eq('/api/kit/etiqueta/imprimir')) return 'kit.imprimir';
    if(M !== 'GET' && pre('/api/kit')) return 'kit.editar';
    if(M !== 'GET' && pre('/api/listas')) return 'listas.editar';
    if(eq('/api/rejeicao/resumo')) return 'produtividade.nominal';
    // ── leituras de gestao ──
    if(eq('/api/painel') || eq('/api/gerencial')) return 'painel.ver';
    /* RELATORIOS-UNIFICADOS (08/11/2026): a "Minha producao" e de quem ve a
       propria producao (a rota so devolve a da pessoa logada), e o "Por
       pessoa" de quem ve a da equipe — o nome so viaja com a de nome. Antes
       do `pre('/api/rel')`, senao cairiam em "Ver relatorios". */
    if(eq('/api/rel/minha')) return 'produtividade.propria';
    if(eq('/api/rel/pessoas')) return ['produtividade.equipe','produtividade.nominal'];
    /* O rastro da 904 (LOGIN-PESSOAL fase 4): diz nomes, entao so com o nome. */
    if(eq('/api/rel/rastro')) return 'produtividade.nominal';
    if(pre('/api/rel')) return 'relatorios.ver';
    if(eq('/api/cruzamento') || pre('/api/planejamento') || eq('/api/fechamento')) return '@admin';

    /* ═══ AS LEITURAS QUE NÃO TINHAM DONO (dívida 16, 17/09/2026) ═══════════
       Tudo daqui pra baixo vinha caindo no antigo `return '@logado'`. Nada
       ACIMA desta linha muda de dono: as regras novas só pegam o que já era
       aberto a qualquer pessoa logada.

       ⚠️ O DONO DE UMA LEITURA É UMA **LISTA**, e isso não é frouxidão. Uma
       chave só não descreve quem lê: `/api/lote` é lido pela Etiqueta de
       Venda, pela tela de Lançar produção E pelo admin. Pior: as chaves de
       operação são de nível `operacao`, e o setor **Admin** só recebe as de
       nível `admin` — declarar a leitura pela chave da tela tiraria do próprio
       Admin a leitura da tela dele. Quem passa é quem tem QUALQUER UMA. */
    if(eq('/api/bloqueados')) return '@admin';
    // A central de pendencias (fase 1): so numeros, no topo da aba Pendencias.
    if(eq('/api/pendencias/resumo')) return '@admin';
    if(eq('/api/pendencias/minhas')) return '@logado';   // só o que a própria pessoa resolve (PENDENCIAS-NO-MENU fase 2)
    if(eq('/api/pendencias/total')) return ['etiqueta.emitir','carregamento.executar','painel.ver','@admin'];
    // A bancada da Etiqueta de Venda: o que falta imprimir, o que vem depois,
    // o relógio do despacho e o bipe do SKU.
    if(eq('/api/pendentes') || eq('/api/pendentes/futuros') || eq('/api/fila/resumo')
       || eq('/api/expedicao/status') || pre('/api/proximo')) return ['etiqueta.emitir','@admin'];
    if(eq('/api/lote')) return ['pdf.subir','etiqueta.emitir','@admin'];
    if(eq('/api/fila') || eq('/api/montagem/hoje')) return ['embalagem.executar','etiqueta.emitir','@admin'];
    /* A FOTO DA COLETA É PROVA (§8-B), e estava legível por qualquer pessoa
       logada: é a tela do celular do motorista, com a contagem dele. */
    if(eq('/api/carregamento') || pre('/api/coleta') || pre('/api/saida') || pre('/api/viagem')) return ['carregamento.executar','@admin'];
    /* As leituras da 202 nova. A etiqueta do carrinho é de quem cadastra as
       listas (902) e de quem confere. */
    if(M === 'GET' && pre('/api/carrinho/etiqueta')) return ['listas.editar','carregamento.executar'];
    if(eq('/api/conferencia/dia') || eq('/api/carrinhos') || pre('/api/entrega')) return ['carregamento.executar','@admin'];
    if(pre('/api/revisao')) return ['revisao.executar','@admin'];
    /* A lista de ordens do dia: a tela vermelha do operador mostra o que foi
       lançado, e o admin mostra a mesma coisa na aba de lançar. Lançar (POST)
       continua em `producao.lancar`, declarado lá em cima. */
    if(eq('/api/producao')) return ['revisao.executar','@admin'];
    if(pre('/api/contagem')) return ['contagem.contar','@admin'];
    if(eq('/api/devolucao/pendentes')) return ['devolucao.baixar','@admin'];
    // Quais abas das devolucoes a pessoa ve: de quem tem QUALQUER uma das quatro.
    if(eq('/api/devolucao/abas')) return ['devolucao.registrar','devolucao.acompanhar','devolucao.lancar','devolucao.baixar','devolucao.dinheiro'];
    if(pre('/api/devolucao')) return ['devolucao.registrar','@admin'];

    /* ═══ LISTAS DE APOIO DE TELA: continuam abertas a quem entrou ═════════
       Cor, modelo, tecido, SKU, as listas configuráveis e o código do kit são
       o que as telas usam para montar seletor e conferir bipe. Não carregam
       preço, custo nem dado de cliente, e a Embalagem precisa do kit no
       tablet. Ficam `@logado` — mas agora DECLARADAS, não por sobra. */
    if(eq('/api/skus') || eq('/api/cores') || eq('/api/modelos') || eq('/api/tecidos')
       || pre('/api/listas') || pre('/api/config/kit')
       || eq('/api/config/horarios') || eq('/api/config/conferencia')) return '@logado';
    /* O login acontece ANTES de existir sessão, e o `/status` é healthcheck: os
       dois já passam pela lista LIVRE do auth.js sem chegar aqui. Ficam
       declarados para a varredura não acusar o que não é problema. */
    if(eq('/login') || eq('/status') || pre('/api/auth')) return '@logado';
    /* A escolha de setor é de QUALQUER SESSÃO — é a tela onde a pessoa diz onde
       vai trabalhar hoje, antes de ter qualquer coisa marcada. */
    if(eq('/setor')) return '@logado';

    /* ⚠️ O ARQUIVO DA TELA NÃO É A TELA — E FOI ISTO QUE QUASE DERRUBOU TUDO.
       Com sessão aberta, `/sku.js`, `/base.css` e as imagens passam por aqui
       como qualquer caminho: a lista LIVRE do `auth.js` tem só `/login`,
       `/login.html`, `/nav.js` e `/favicon.ico`. Negar por padrão sem esta
       linha tiraria o JavaScript de TODAS as telas — elas abririam em branco,
       com 403 no console, para todo mundo menos o Admin Geral, e o sintoma não
       se pareceria nem de longe com "mexeram na permissão".
       `.html` NÃO entra aqui de propósito: ele é tela, e cai na regra abaixo. */
    /* `.webmanifest` entrou em 02/10/2026 (camada 2 da spec TABLETS-E-KIOSK):
       e o arquivo que faz a estacao virar app no iPad, e nao tem dado nenhum. */
    if(/\.(js|mjs|css|map|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|webmanifest)$/i.test(p)) return '@logado';
    /* A GÊMEA `.html` VALE O MESMO QUE A TELA. `/operador` exigia
       `revisao.executar` e `/operador.html` — o mesmo arquivo, servido pelo
       `express.static` — exigia só estar logado. Ninguém navega por ela (o
       rodapé usa a rota sem extensão), então fechar não tira nada de ninguém.
       Herdar em vez de listar as dez faz a tela nova de amanhã já nascer com a
       gêmea coberta. */
    if(/\.html$/.test(p)) return permDaRota(eq('/index.html') ? '/admin' : p.slice(0, -5), M);

    /* ⚠️ E O PADRÃO PASSOU A SER **NEGAR** (dívida 16). Enquanto foi
       `return '@logado'`, rota nova nascia aberta a qualquer pessoa logada sem
       aparecer em lugar nenhum: nem erro, nem log, nem linha na cobertura — que
       era uma lista escrita à mão e ainda descartava tudo que começa com
       `/api/`, imprimindo "cobertura OK (0 sem declarar)" no boot. Um verde que
       ninguém conferiu.
       Quem esquecer de declarar descobre na hora: a rota responde 403 e o boot
       grita o nome dela. O Admin Geral continua passando por NÍVEL, antes da
       chave — uma declaração esquecida não pode trancar o dono fora do próprio
       sistema, e é ele quem vai ler o aviso. */
    return '@negado';
  }
  function temAdmin(perms){ for(const c of perms){ const i=infoPerm[c]; if(i && (i.nivel==='admin'||i.nivel==='admin_geral')) return true; } return false; }
  function ehAdminGeral(uid){
    return db.prepare(`SELECT 1 FROM usuario_setor us JOIN setores s ON s.id=us.setor_id
      WHERE us.usuario_id=? AND s.ativo=1 AND s.nivel='admin_geral' LIMIT 1`).get(uid) ? true : false;
  }
  /* "ELE E O ULTIMO ADMIN GERAL?" — a pergunta mora AQUI, ao lado de quem
     responde "ele e Admin Geral?". O `auth.js` ja fazia essa conta para nao
     deixar bloquear nem excluir o ultimo (a regra "ninguem sem acesso"), e o
     `acesso.js` nao fazia nenhuma — entao dava para se trancar do lado de fora
     pela tela de Acessos, tirando de si mesmo o setor Admin Geral. A saida
     dali e SQL direto no banco, que e o oposto do que a tela existe para ser.
     Uma segunda copia da conta divergiria no dia em que "quem e Admin Geral"
     mudasse; por isso o auth.js passou a chamar esta (17/09/2026). */
  function ehUltimoAdminGeral(uid){
    if(!ehAdminGeral(+uid)) return false;
    const outros = db.prepare('SELECT id FROM usuarios WHERE ativo=1 AND id!=?').all(+uid);
    return !outros.some(u => ehAdminGeral(u.id));
  }
  // ── `areas` (modelo antigo) virou SOMBRA dos setores: nao e mais editada a
  // mao. Mantida so para o que ainda depende dela — o redirecionamento pos-login
  // (login.html), a caixa de subir PDF no admin e o fallback de emergencia.
  // Recalcula a partir das permissoes efetivas sempre que os setores/excecoes
  // de uma pessoa mudam. ──
  const PERM_AREA = [
    ['revisao.executar','operador'], ['embalagem.executar','montagem'],
    ['etiqueta.emitir','embalagem'], ['carregamento.executar','carregamento'],
    ['pdf.subir','expedicao'], ['devolucao.registrar','devolucao'],
    // A tela das devolucoes em andamento (a area existe para a TELAS do auth.js).
    ['devolucao.acompanhar','devolucao_casos'], ['devolucao.lancar','devolucao_casos'], ['devolucao.dinheiro','devolucao_casos'],
    ['painel.ver','painel'], ['relatorios.ver','relatorios'], ['necessidade.ver','necessidade'],
    ['pedido.receber','recebimento'],
    /* A producao da medida padrao (PRODUCAO-MAPA-E-MOTOR v7, ③ REVISAO): sem a
       area, quem so tem a chave da bancada voltava ao login depois do PIN. A
       etiqueta da 401 leva a area da 401 (necessidade). */
    ['producao.montar','montagem_persiana'], ['producao.cortar_tecido','corte_tecido'], ['producao.cortar_tubo','serralheria'],
    ['producao.etiqueta','necessidade'],
    // A 503 (revisão do PR #305): sem a área, quem só tem esta chave voltava ao login.
    ['volume.movimentar','almoxarifado'],
    /* A tela de conferencia (fase 2 da ESTOQUE-LIVRO-E-CONFERENCIA). A area
       existe para a tela ficar na lista protegida do auth.js (armadilha #3) e
       para o fallback do modelo antigo; quem decide e a chave. Duas chaves
       levam a mesma area, e ela entra uma vez so. */
    ['contagem.contar','inventario'], ['contagem.recontar','inventario'], ['contagem.desempatar','inventario'],
    /* SOB MEDIDA — UMA AREA SO, e ela serve a uma pergunta so: "para onde a
       pessoa vai depois do PIN?" (destino.js). Desde a fase 2 da
       ACESSOS-UNIFICADOS (26/10/2026) o portao do modulo NAO le esta coluna:
       ele pergunta ao `permissoesDe` quais chaves `sobmedida.*` a pessoa
       tem. As areas `sobmedida_adm`, `_venda` e as cinco de setor sairam com
       o tradutor de papel que as lia. Entra no sob medida quem tem a chave de
       entrar OU uma bancada da producao — a mesma regra do modulo
       (POR_SETOR em tecido/nucleo/permissoes.js). */
    ['sobmedida.modulo.entrar','sobmedida'],
    ['sobmedida.serralheria','sobmedida'], ['sobmedida.colecao','sobmedida'],
    ['sobmedida.montagem','sobmedida'], ['sobmedida.revisao','sobmedida'],
    ['sobmedida.embalagem','sobmedida']
  ];
  /* ══ O NÍVEL DA PESSOA (spec ACESSO-POR-TELA-E-NIVEL, fase 3, 04/11/2026) ══
     O nível passa a ser da PESSOA, e é um só: Operação, Supervisor, Admin ou
     Admin Geral (R-NIV-02). Na fase 3 ele só existe e aparece; quem o faz
     valer como teto é a fase 4.

     ⚠️ A MIGRAÇÃO DÁ A CADA UM O MAIOR NÍVEL QUE ELE JÁ ALCANÇA HOJE (R-NIV-05,
     decisão do dono: "depois que estiver pronto vou editar o nível de cada
     um"), e roda UMA VEZ só (`config.nivel_pessoa_1`). "Alcança" é o nível da
     permissão mais alta que a pessoa TEM de fato, por setor ou exceção — e
     não o nível do setor: quem está num setor marcado Admin com só chaves de
     Operação ganharia o Admin na fase 4, que é exatamente o que a trava
     existe para impedir. Quem está no setor Admin Geral é Admin Geral.
     Rodar de novo apagaria o ajuste que o dono fez pessoa a pessoa. */
  function nivelAlcancado(uid){
    if(ehAdminGeral(uid)) return 'admin_geral';
    let melhor = 'operacao';
    for(const c of permissoesBrutas(uid)){
      const i = infoPerm[c];
      if(i && NIVEIS[i.nivel] > NIVEIS[melhor]) melhor = i.nivel;
    }
    return melhor;
  }
  function migrarNiveis(){
    if(db.prepare("SELECT 1 FROM config WHERE chave='nivel_pessoa_1'").get()) return 0;
    const pessoas = db.prepare('SELECT id FROM usuarios').all();
    const up = db.prepare('UPDATE usuarios SET nivel=? WHERE id=?');
    db.transaction(() => {
      pessoas.forEach(u => up.run(nivelAlcancado(u.id), u.id));
      db.prepare("INSERT OR REPLACE INTO config (chave,valor) VALUES ('nivel_pessoa_1', datetime('now','localtime'))").run();
    })();
    return pessoas.length;
  }
  try{ const q = migrarNiveis(); if(q) console.log('[acesso] nível da pessoa: '+q+' pessoa(s) receberam o maior nível que já alcançam (uma vez só)'); }
  catch(e){ console.log('[acesso] migração do nível da pessoa falhou: '+e.message); }

  app.post('/api/acesso/usuario/:id/nivel', (req, res) => {
    if(!soAdmin(req, res)) return;
    /* SÓ O ADMIN GERAL MUDA O NÍVEL (R-NIV-04): subir de nível é promoção, não
       caixinha. A rota já é de `pessoas.gerenciar` (intransferível); a guarda
       aqui é defesa em profundidade. */
    if(!req.usuario || !ehAdminGeral(req.usuario.id)) return res.status(403).json({ erro:'Só o Admin Geral muda o nível de uma pessoa.' });
    const uid = +req.params.id;
    const u = db.prepare('SELECT id,nome,nivel FROM usuarios WHERE id=?').get(uid);
    if(!u) return res.status(404).json({ erro:'pessoa não encontrada' });
    const nivel = String((req.body || {}).nivel || '');
    if(!NIVEIS[nivel]) return res.status(400).json({ erro:'Nível inválido: escolha Operação, Supervisor, Admin ou Admin Geral.' });
    if(ehAdminGeral(uid) && nivel !== 'admin_geral')
      return res.status(400).json({ erro:'Esta pessoa está no setor Admin Geral, e quem está lá é nível Admin Geral. Tire-a do setor antes de baixar o nível.' });
    db.prepare('UPDATE usuarios SET nivel=? WHERE id=?').run(nivel, uid);
    sincronizarAreas(uid);
    auditar(req, 'sistema', 'usuario_nivel', String(uid), (u.nivel || '—') + ' → ' + nivel + ' (' + u.nome + ')');
    res.json({ ok:true, nivel });
  });

  /* AS DUAS MARCAS DE QUEM NAO CAI (LOGIN-PESSOAL fase 2, 18/12/2026, decisao
     do dono): "nao cai no corte diario" e "nao cai por falta de uso". A TV
     ("Painel da fabrica") ganha as duas. SO O ADMIN GERAL MARCA, como o nivel
     (sao de seguranca: tirar a pessoa da regra e deixar o tablet aberto no nome
     dela). Campo ausente fica como estava; o antes e o depois vao a auditoria. */
  app.post('/api/acesso/usuario/:id/sessao', (req, res) => {
    if(!soAdmin(req, res)) return;
    if(!req.usuario || !ehAdminGeral(req.usuario.id)) return res.status(403).json({ erro:'Só o Admin Geral marca quem não cai da sessão.' });
    const uid = +req.params.id;
    let u;
    try{ u = db.prepare('SELECT id,nome,sessao_sem_corte,sessao_sem_inativo,varios_aparelhos FROM usuarios WHERE id=?').get(uid); }
    catch(e){ return res.status(500).json({ erro:'As marcas da sessão não existem neste banco.' }); }
    if(!u) return res.status(404).json({ erro:'pessoa não encontrada' });
    const b = req.body || {};
    /* E a terceira (LOGIN-PESSOAL fase 3): `varios_aparelhos`, a de quem pode
       ficar aberto em mais de um aparelho ao mesmo tempo. */
    for(const k of ['sem_corte','sem_inativo','varios_aparelhos']) if(b[k] !== undefined && typeof b[k] !== 'boolean')
      return res.status(400).json({ erro:'Marque ou desmarque (verdadeiro ou falso): '+k+'.' });
    const novo = { sem_corte: b.sem_corte === undefined ? !!u.sessao_sem_corte : b.sem_corte,
                   sem_inativo: b.sem_inativo === undefined ? !!u.sessao_sem_inativo : b.sem_inativo,
                   varios_aparelhos: b.varios_aparelhos === undefined ? !!u.varios_aparelhos : b.varios_aparelhos };
    db.prepare('UPDATE usuarios SET sessao_sem_corte=?, sessao_sem_inativo=?, varios_aparelhos=? WHERE id=?').run(novo.sem_corte?1:0, novo.sem_inativo?1:0, novo.varios_aparelhos?1:0, uid);
    const t = (a, z) => (a?'sim':'não')+' → '+(z?'sim':'não');
    auditar(req, 'sistema', 'usuario_sessao', String(uid), u.nome+': não cai no corte '+t(!!u.sessao_sem_corte, novo.sem_corte)+' · não cai por falta de uso '+t(!!u.sessao_sem_inativo, novo.sem_inativo)+' · mais de um aparelho '+t(!!u.varios_aparelhos, novo.varios_aparelhos));
    res.json({ ok:true, sessao:novo });
  });

  function sincronizarAreas(uid){
    try{
      const ag = ehAdminGeral(uid);
      const perms = permissoesDe(uid);
      const areas = [];
      if(ag || ehNivelAdmin(uid, perms)) areas.push('admin');   // landing /admin + fallback (o NIVEL, desde a fase 4)
      PERM_AREA.forEach(([chave,area]) => { if((ag || perms.has(chave)) && areas.indexOf(area) < 0) areas.push(area); });
      db.prepare("UPDATE usuarios SET areas=? WHERE id=?").run(areas.join(','), uid);
    }catch(e){}
  }

  /* ── 3-G. `minimo.definir` SAI DO BANCO (fase 3 da ACESSOS-UNIFICADOS) ──
     A chave saiu do registro (nenhuma rota a lia — divida 19), e o sync do
     passo 2 ja a tira da tabela `permissoes`; as linhas de setor e de excecao
     nao tem chave estrangeira e ficariam la, marcando na tela uma caixinha
     que nao existe. Ninguem perde nada: o card Materiais e decidido por
     `componente.cadastrar` e `compras.ver`. Uma vez so (marca em `config`). */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='acesso_minimo_definir'").get()){
      db.transaction(() => {
        db.prepare("DELETE FROM setor_permissao WHERE chave='minimo.definir'").run();
        db.prepare("DELETE FROM usuario_excecao WHERE chave='minimo.definir'").run();
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('acesso_minimo_definir','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] limpeza do minimo.definir falhou: ' + e.message); }

  /* ── 3-G2. `teste.operar` SAI DO BANCO (o modo teste foi aposentado,
     11/11/2026): a mesma limpeza do minimo.definir, uma vez so. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='acesso_teste_operar'").get()){
      db.transaction(() => {
        db.prepare("DELETE FROM setor_permissao WHERE chave='teste.operar'").run();
        db.prepare("DELETE FROM usuario_excecao WHERE chave='teste.operar'").run();
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('acesso_teste_operar','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] limpeza do teste.operar falhou: ' + e.message); }

  /* ── 3-F. UMA LISTA SO (fase 2 da ACESSOS-UNIFICADOS, 26/10/2026) ──
     As tres chaves velhas do sob medida (`sobmedida.cortar`, `.cadastrar`,
     `.vender`) viram as chaves do modulo, uma a uma, e a regra e uma so:
     NINGUEM GANHA NEM PERDE NADA NA PASSAGEM.

       1. FOTO DE ANTES: o que cada pessoa podia no modulo, pela regua velha
          (area -> papel -> pacote), congelada aqui embaixo;
       2. setor que carregava uma chave velha passa a carregar o pacote dela;
          excecao CONCEDIDA de chave velha vira excecao do pacote;
       3. as chaves velhas saem de setor e de excecao (a revogada tambem: a
          conferencia do passo 4 refaz o que ela fazia);
       4. CONFERENCIA, pessoa a pessoa e chave a chave: o que ficou diferente
          da foto vira excecao (concede ou revoga), com motivo — o que a regra
          diz e garantido pela conta, e nao pela esperanca de que os pacotes
          batam;
       5. a sombra `areas` e recalculada para todo mundo.

     Fica DEPOIS do PERM_AREA de proposito: o `sincronizarAreas` do passo 5 le
     aquele `const`, e chamado antes ele estoura dentro do `try` dele e nao
     grava nada — em silencio.

     Roda UMA VEZ (marca em `config`): quem desmarcar uma caixinha depois nao
     a ve voltar no proximo boot. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='acesso_sobmedida_f2'").get()){
      const VELHAS = ['sobmedida.cortar','sobmedida.cadastrar','sobmedida.vender'];
      const PACOTE_DA = { 'sobmedida.cortar':smPacote('cortador'), 'sobmedida.vender':smPacote('vendedor'),
        'sobmedida.cadastrar':smPacote('diretor').concat(SM_SETORES.map(x => 'sobmedida.' + x)) };
      const CH = SM.CHAVES.map(c => c.chave);
      // A regua velha, congelada como era ate 26/10/2026 (tecido/nucleo/acesso.js).
      const regua = (perms, ag) => {
        const tem = c => ag || perms.has(c);
        const setores = SM_SETORES.filter(x => tem('sobmedida.cadastrar') || tem('sobmedida.' + x));
        const papel = tem('sobmedida.cadastrar') ? 'diretor' : tem('sobmedida.cortar') ? 'cortador'
          : tem('sobmedida.vender') ? 'vendedor' : SM_SETORES.some(x => tem('sobmedida.' + x)) ? 'producao' : null;
        const pode = new Set();
        if(papel) CH.forEach(k => { if(papel === 'diretor' || SM.PAPEIS[papel].includes(k)
          || (k === 'producao.bipar' && setores.length)) pode.add(k); });
        return { pode, setores:new Set(setores) };
      };
      // ...e a nova: a mesma conta do portao do modulo.
      const SMA = require('./tecido/nucleo/acesso');
      const novo = uid => {
        const u = SMA.daSessaoDoPcp({ id:uid }, [...permissoesDe(uid)]);
        return u ? { pode:new Set(CH.filter(k => SM.pode(u, k))), setores:new Set(u.setores) }
                 : { pode:new Set(), setores:new Set() };
      };
      const gente = db.prepare('SELECT id FROM usuarios').all().map(r => r.id);
      let excecoes = 0;
      db.transaction(() => {
        const antes = {};
        gente.forEach(id => { antes[id] = ehAdminGeral(id) ? null : regua(permissoesDe(id), false); });
        for(const v of VELHAS){
          for(const c of PACOTE_DA[v]){
            db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
              SELECT setor_id, ? FROM setor_permissao WHERE chave=?`).run(c, v);
            db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede,motivo,criado_por)
              SELECT usuario_id, ?, 1, 'fase 2: veio de ' || ?, 'sistema' FROM usuario_excecao e
               WHERE chave=? AND concede=1`).run(c, v, v);
          }
          db.prepare('DELETE FROM setor_permissao WHERE chave=?').run(v);
          db.prepare('DELETE FROM usuario_excecao WHERE chave=?').run(v);
        }
        const exc = db.prepare(`INSERT INTO usuario_excecao (usuario_id,chave,concede,motivo,criado_por)
          VALUES (?,?,?,?, 'sistema') ON CONFLICT(usuario_id,chave) DO UPDATE SET concede=excluded.concede,
          motivo=excluded.motivo, criado_por=excluded.criado_por`);
        const MOT = 'fase 2 da lista unica: preserva o acesso que a pessoa ja tinha no sob medida';
        gente.forEach(id => {
          const a = antes[id];
          if(!a) return;                                // Admin Geral: todas, antes e depois
          const d = novo(id);
          CH.forEach(k => {
            if(a.pode.has(k) && !d.pode.has(k)){ exc.run(id, 'sobmedida.' + k, 1, MOT); excecoes++; }
            else if(!a.pode.has(k) && d.pode.has(k)){ exc.run(id, 'sobmedida.' + k, 0, MOT); excecoes++; }
          });
          SM_SETORES.forEach(x => {
            if(a.setores.has(x) && !d.setores.has(x)){ exc.run(id, 'sobmedida.' + x, 1, MOT); excecoes++; }
            else if(!a.setores.has(x) && d.setores.has(x)){ exc.run(id, 'sobmedida.' + x, 0, MOT); excecoes++; }
          });
        });
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('acesso_sobmedida_f2','1')").run();
      })();
      gente.forEach(id => sincronizarAreas(id));
      console.log('[acesso] fase 2 (lista unica do sob medida): migrada; ' + excecoes +
        ' excecao(oes) criada(s) para preservar o acesso de antes');
    }
  }catch(e){ console.log('[acesso] fase 2 do sob medida falhou (nada gravado): ' + e.message); }

  /* ── 3-G2. A SOMBRA `areas` DEPOIS DAS DEVOLUCOES EM ANDAMENTO (03/11/2026) ──
     O backfill `seed_devolucao_caso` deu as chaves novas direto nos setores, e
     nao recalculou a coluna `areas` de ninguem: a area `devolucao_casos` nao
     chegou a quem ja tinha a chave, e o destino depois do PIN le dela. Fica
     AQUI, depois do PERM_AREA (um `const`): chamado antes, o sincronizarAreas
     estouraria no TDZ dentro do try e nao gravaria nada, calado. Ninguem ganha
     nem perde permissao — a coluna so passa a dizer o que a pessoa ja pode.
     Uma vez so (marca em `config`). */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='areas_devolucao_casos'").get()){
      db.prepare('SELECT id FROM usuarios WHERE ativo=1').all().forEach(u => sincronizarAreas(u.id));
      db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('areas_devolucao_casos','1')").run();
    }
  }catch(e){ console.log('[acesso] recalculo das areas (devolucoes) falhou: ' + e.message); }

  /* ── 3-H. DUAS PESSOAS NO BOLETO E NA SOBRA (fase 6 da ACESSOS-UNIFICADOS) ──
     A baixa de boleto e o descarte de sobra viraram PEDIR e APROVAR, e
     aprovar e chave nova. Quem ja tinha o poder de baixar ou descartar
     ganha tambem o de aprovar — ninguem perde o que fazia; o que muda e que
     agora sao precisas DUAS pessoas, e quem pediu nao aprova (isso e do
     codigo, dominio/aprovacao.js, e nao da chave). Excecao concedida vai
     junto. Uma vez so (marca em `config`). Fica DEPOIS do 3-F: num banco que
     ainda tem as chaves velhas, e o 3-F que primeiro poe o pacote no setor. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='acesso_sobmedida_f6'").get()){
      db.transaction(() => {
        for(const [de, para] of [['sobmedida.boleto.editar','sobmedida.boleto.aprovar_baixa'],
                                 ['sobmedida.sobra.descartar','sobmedida.sobra.aprovar_descarte']]){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave=?`).run(para, de);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave=? AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, de, para);
        }
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('acesso_sobmedida_f6','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed da aprovacao em duas pessoas falhou: ' + e.message); }

  /* A REGRA DO VALOR (spec ARRUMAR-O-LUGAR, fase 1, R-VAL, 11/11/2026). Três
     chaves novas de "ver valores", e ninguém perde no deploy o dinheiro que
     já via: quem tinha a chave de origem ganha a de valor, no setor e na
     exceção. Daí em diante é a caixinha da tela de Acessos que decide.
       devolucao.lancar / devolucao.acompanhar → devolucao.valores
       compras.ver                             → compras.valores
       sobmedida.custo.ver                     → sobmedida.preco.ver
     UMA VEZ SÓ (marca em `config`): rodar de novo devolveria a chave a quem o
     dono tirou. Fica DEPOIS do 3-F e do f6, pela mesma razão do f6. */
  /* ⚠️ A EXCEÇÃO QUE REVOGAVA A ORIGEM VALE (③ REVISÃO): o setor ganha a chave
     de valor, e a pessoa que tinha a chave de origem TIRADA por exceção
     (concede=0) herdaria a de valor pelo setor — passaria a ver o que não via.
     Por isso a conta é pessoa a pessoa: quem não tinha a origem EFETIVA antes
     do seed (setor + exceção, pelo permissoesDe) e passou a ter a de valor
     ganha a exceção que a revoga. A 252 tem DUAS origens: quem perdeu o lançar
     mas acompanha continua com a caixinha. */
  try{
    if(!db.prepare("SELECT 1 FROM config WHERE chave='seed_valor_1'").get()){
      const PARES = [['devolucao.lancar','devolucao.valores'], ['devolucao.acompanhar','devolucao.valores'],
                     ['compras.ver','compras.valores'], ['sobmedida.custo.ver','sobmedida.preco.ver']];
      const DESTINOS = Array.from(new Set(PARES.map(p => p[1])));
      const origensDe = d => PARES.filter(p => p[1] === d).map(p => p[0]);
      db.transaction(() => {
        const pessoas = db.prepare('SELECT id FROM usuarios').all().map(r => r.id);
        const tinha = {};
        pessoas.forEach(id => { const p = permissoesDe(id); tinha[id] = new Set(DESTINOS.filter(d => p.has(d) || origensDe(d).some(o => p.has(o)))); });
        for(const [de, para] of PARES){
          db.prepare(`INSERT OR IGNORE INTO setor_permissao (setor_id,chave)
            SELECT setor_id, ? FROM setor_permissao WHERE chave=?`).run(para, de);
          db.prepare(`INSERT OR IGNORE INTO usuario_excecao (usuario_id,chave,concede)
            SELECT usuario_id, ?, 1 FROM usuario_excecao e WHERE chave=? AND concede=1
              AND NOT EXISTS (SELECT 1 FROM usuario_excecao x WHERE x.usuario_id=e.usuario_id AND x.chave=?)`).run(para, de, para);
        }
        /* A exceção que revoga diz de onde veio, no banco (motivo e criado_por,
           como os outros seeds): a tela de Acessos ainda não mostra o motivo
           de exceção nenhuma, mas quem investigar a linha sabe que foi o seed. */
        const MOT = 'regra do valor (seed_valor_1): a pessoa não tinha a chave de origem — não ganha a de valor';
        let revogadas = 0;
        pessoas.forEach(id => {
          const p = permissoesDe(id);
          DESTINOS.forEach(d => { if(p.has(d) && !tinha[id].has(d)){
            db.prepare('INSERT OR REPLACE INTO usuario_excecao (usuario_id,chave,concede,motivo,criado_por) VALUES (?,?,0,?,?)').run(id, d, MOT, 'sistema'); revogadas++; } });
        });
        console.log('[acesso] chaves de valor dadas a quem já via o valor; ' + revogadas + ' exceção(ões) para quem não via');
        db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('seed_valor_1','1')").run();
      })();
    }
  }catch(e){ console.log('[acesso] seed das chaves de valor falhou: ' + e.message); }

  // pergunta pontual (usada por outras rotas, ex.: contagem em dois passos):
  // o usuario tem esta permissao? Admin Geral tem todas. Migra na primeira vez.
  function podePermissao(u, chave){
    if(!u) return false;
    try{
      if(!jaConferido.has(u.id)){ try{ migrarPendentes(); }catch(e){} jaConferido.add(u.id); }
      if(ehAdminGeral(u.id)) return true;
      return permissoesDe(u.id).has(chave);
    }catch(e){ return (u.areas||[]).includes('admin'); }
  }
  // decide o acesso pelo modelo NOVO. Retorna {ok, chave, motivo}.
  const jaConferido = new Set();
  function decidir(u, pathRaw, method){
    if(!u) return { ok:false, motivo:'nao_logado' };
    // usuario criado pela tela antiga entra no modelo novo antes de ser julgado
    // (idempotente; uma vez por usuario por processo — nao trava nem re-migra a toa)
    if(!jaConferido.has(u.id)){ try{ migrarPendentes(); }catch(e){} jaConferido.add(u.id); }
    const req = permDaRota(pathRaw, method);
    if(req === '@logado') return { ok:true, chave:null, motivo:'logado' };
    const ag = ehAdminGeral(u.id);
    /* Admin Geral passa sempre, e ANTES da chave: e o que garante que uma rota
       que alguem esqueceu de declarar (hoje ela nasce '@negado') nao tranque o
       dono fora do proprio sistema — ele e quem le o aviso do boot. */
    if(ag) return { ok:true, chave:Array.isArray(req)?req[0]:req, motivo:'admin_geral' };
    const perms = permissoesDe(u.id);
    /* ROTA SEM DECLARACAO NASCE NEGADA (divida 16). O nome do motivo importa:
       na auditoria, 'rota_nao_declarada' quer dizer "falta uma linha no
       permDaRota", e nao "esta pessoa nao devia estar ali". */
    if(req === '@negado') return { ok:false, chave:'@negado', motivo:'rota_nao_declarada' };
    /* A DECLARACAO PODE SER UMA LISTA: passa quem tem QUALQUER UMA das chaves.
       E o caso das leituras com mais de um publico legitimo — a mesma tabela
       que a Etiqueta de Venda le e a que o admin le (ver o bloco das leituras
       no permDaRota). */
    const exigidas = Array.isArray(req) ? req : [req];
    const passa = (c) => c === '@logado' ? true
                       : c === '@admin'  ? ehNivelAdmin(u.id, perms)
                       : c === '@ag'     ? false
                       /* '@supervisor' = o NIVEL da pessoa e Supervisor ou acima
                          (HORARIOS-DE-COLETA, D5: o relogio da coleta). */
                       : c === '@supervisor' ? (() => { const nv = nivelDaPessoa(u.id); return !!nv && ORDEM_NIVEL[nv] >= ORDEM_NIVEL.supervisor; })()
                       : perms.has(c);
    /* A TELA TEM NIVEL (fase 4/5 da ACESSO-POR-TELA-E-NIVEL, R-NIV-01): alem
       da permissao, a pessoa tem que ser do nivel da tela ou acima. Sem isso
       um Supervisor com `compras.ver` (nivel Supervisor) abriria a 501, que e
       de nivel Admin. Sem nivel gravado, so a permissao, como antes. */
    const telaR = TELA_DA_ROTA[(pathRaw || '').replace(/\/+$/,'').replace(/\.html$/,'') || '/'];
    const nvP = telaR ? nivelDaPessoa(u.id) : null;
    if(telaR && nvP && ORDEM_NIVEL[nvP] < ORDEM_NIVEL[telaR.nivel])
      return { ok:false, chave:exigidas[0], motivo:'nivel' };
    const atendida = exigidas.find(passa);
    return { ok: !!atendida, chave: atendida || exigidas[0],
             motivo: exigidas.length > 1 ? 'permissao_lista'
                   : exigidas[0] === '@admin' ? 'admin'
                   : exigidas[0] === '@ag' ? 'so_admin_geral' : 'permissao' };
  }

  // ── FASE 6: o modelo NOVO passa a ser o padrao permanente. Semeia 'novo' uma
  // unica vez (INSERT OR IGNORE nao sobrescreve uma escolha ja feita). O modelo
  // antigo do auth.js NAO e apagado: continua la como rede de seguranca — so
  // entra em acao se o modelo novo lancar excecao (o try/catch do middleware),
  // honrando "ninguem pode ficar sem acesso". O kill-switch (POST /api/acesso/
  // modo -> 'antigo') segue disponivel para reverter em emergencia. ──
  try{
    db.prepare("INSERT OR IGNORE INTO config (chave,valor) VALUES ('acesso_modo','novo')").run();
  }catch(e){ console.log('[acesso] seed do modo de acesso falhou: '+e.message); }

  // config do modo de acesso: 'antigo' (auth.js decide) | 'novo' (modelo novo decide)
  function modoAcesso(){
    try{ const c = db.prepare("SELECT valor FROM config WHERE chave='acesso_modo'").get(); return (c && c.valor) || 'novo'; }
    catch(e){ return 'novo'; }
  }
  app.post('/api/acesso/modo', (req, res) => {
    if(!soAdmin(req, res)) return;
    const m = (req.body && req.body.modo) === 'novo' ? 'novo' : 'antigo';
    db.prepare("INSERT INTO config (chave,valor) VALUES ('acesso_modo',?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor").run(m);
    auditar(req, 'sistema', 'acesso_modo', m, '');
    res.json({ ok:true, modo:m });
  });
  app.get('/api/acesso/modo', (req, res) => { if(!soAdmin(req, res)) return; res.json({ modo:modoAcesso() }); });

  // ── FASE 4: cobertura (todas as rotas x permissao declarada) e auditoria ──
  /* ═══ A COBERTURA VARRE O APP, E NAO UMA LISTA ESCRITA A MAO ═══════════
     Aqui morava `TODAS_ROTAS`: 49 linhas digitadas para 151 rotas reais, e o
     contador ainda descartava tudo que comecasse com `/api/` — por construcao
     nenhuma API sem dono aparecia, e o boot imprimia "cobertura OK (0 sem
     declarar)". Verde que ninguem conferiu e pior que vermelho: ele afirma com
     autoridade uma coisa que nao foi olhada.
     Hoje a lista sai do proprio Express, entao rota nova entra na conta no
     mesmo minuto em que e escrita. E o que a divida 12(c) do §14 pede.

     ⚠️ `/sobmedida` FICA DE FORA, e nao por esquecimento: aquele modulo tem
     portao proprio (`tecido/montar.js`) e o `auth.js` passa por ele ANTES do
     `decidir` — um dono so por caminho (§19). Acusar as rotas dele aqui seria
     ruido permanente na lista, e ruido permanente e o que faz a lista deixar
     de ser lida. */
  function rotasRegistradas(){
    const pilha = (app._router && app._router.stack) || (app.router && app.router.stack) || [];
    const fora = [];
    for(const camada of pilha){
      if(!camada.route || !camada.route.path) continue;
      const rota = String(camada.route.path);
      if(rota === '/sobmedida' || rota.indexOf('/sobmedida/') === 0) continue;
      for(const metodo of Object.keys(camada.route.methods || {}))
        fora.push({ metodo:metodo.toUpperCase(), rota });
    }
    return fora;
  }
  /* O `:param` vira valor de mentira porque e assim que o caminho chega em
     producao: o `permDaRota` julga `/api/coleta/foto/123`, nunca
     `/api/coleta/foto/:id`. Perguntar com o padrao responderia por uma rota
     que nao existe. */
  const comoChega = (rota) => rota.replace(/:([A-Za-z_0-9]+)\??/g, '1');
  function coberturaDeRotas(){
    const linhas = rotasRegistradas().map(r => ({
      metodo:r.metodo, rota:r.rota,
      permissao: permDaRota(comoChega(r.rota), r.metodo)
    }));
    const naoDeclaradas = linhas.filter(l => l.permissao === '@negado');
    return { total:linhas.length, nao_declaradas:naoDeclaradas.length,
             lista_nao_declaradas:naoDeclaradas.map(l => l.metodo+' '+l.rota), linhas };
  }

  app.get('/api/acesso/cobertura', (req, res) => {
    if(!soAdmin(req, res)) return;
    const c = coberturaDeRotas();
    // `sem_declarar` continua no JSON com o nome antigo: a tela de Acessos le
    // esse campo, e trocar o nome aqui apagaria o numero dela sem aviso.
    res.json(Object.assign({ sem_declarar:c.nao_declaradas }, c));
  });
  app.get('/api/acesso/auditoria', (req, res) => {
    if(!soAdmin(req, res)) return;
    const linhas = db.prepare(`SELECT usuario_nome,categoria,acao,alvo,detalhe,ip,criado_em
      FROM auditoria ORDER BY id DESC LIMIT 200`).all();
    res.json({ linhas });
  });

  /* ── O AVISO DO BOOT, AGORA SOBRE O APP INTEIRO ──────────────────────────
     ⚠️ `setImmediate` E OBRIGATORIO. Este arquivo e carregado no meio do
     `server.js`: na hora em que ele roda, o `teste_route` e o `/sobmedida`
     ainda nao registraram nada. Varrer agora contaria meio sistema e diria
     "cobertura OK" sobre o que ainda nao existe — o mesmo verde sem conferencia
     que a lista manual dava. Uma volta no laco de eventos depois, o
     `server.js` terminou de montar tudo.
     O aviso e RUIDOSO de proposito: rota nova nasce negada, e quem escreveu
     precisa ver o nome dela no log da primeira vez que subir — nao no 403 da
     bancada, tres dias depois. */
  setImmediate(() => {
    try{
      const c = coberturaDeRotas();
      console.log('[acesso] Fase 6: modo de acesso = '+modoAcesso()
        + ' — '+c.total+' rotas registradas, '
        + (c.nao_declaradas
            ? c.nao_declaradas+' SEM PERMISSAO DECLARADA (nascem NEGADAS): '+c.lista_nao_declaradas.join(', ')
            : 'todas com permissao declarada'));
    }catch(e){ console.log('[acesso] aviso de cobertura falhou: '+e.message); }
  });

  // exposto para o auth.js (Fase 3) e demais rotas (Fases 5/6)
  /* `sincronizarAreas` entrou aqui em 24/09/2026 para o teste poder perguntar a
   QUEM GRAVA a coluna `areas`, em vez de refazer a conta por fora. Um teste
   que remonta a coluna pela propria leitura concorda com o defeito — e a
   licao do QR (§4 do CLAUDE.md): ele pergunta a si mesmo. Nenhuma rota usa
   este campo; ele e leitura para teste e diagnostico. */
  app.locals.acesso = { permissoesDe, compararDivergencias, AREA_CHAVE, decidir, modoAcesso, permDaRota, auditar, podePermissao, ehAdminGeral, ehUltimoAdminGeral, coberturaDeRotas, sincronizarAreas, migrarNiveis, nivelAlcancado, cortadasPeloNivel, setoresAcimaDoNivel, nivelDaPessoa, permissoesBrutas, ehNivelAdmin };
};
