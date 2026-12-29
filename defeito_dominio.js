/* defeito_dominio.js — DONO ÚNICO da peça devolvida da Embalagem por defeito
 * (spec EMBALAGEM-DEFEITO-VOLTA, cartão R-EMB-11, 21/11/2026).
 *
 *   EMBALAGEM: quem embala marca "Peça com defeito" (motivo obrigatório). Nada
 *              embala, nada soma; a linha da fila sai de 'aguardando' e passa a
 *              'defeito' — sem ela a persiana não embala de novo (R-EMB-02).
 *   REVISÃO:   a volta aparece no bloco "Voltaram da embalagem por defeito". O
 *              revisor decide:
 *              - 'defeito'     → vira a peça com problema (rejeicao_dominio), com
 *                                a origem 'embalagem' e o setor responsável;
 *              - 'sem_defeito' → a volta fecha, e a peça é REVISADA DE NOVO pelos
 *                                dois bipes: só a revisão nova a põe na fila —
 *                                MENOS a peça de devolução (fila modo 'devolucao',
 *                                que nunca teve revisão): ela volta direto a
 *                                'aguardando', com o modo, para embalar como
 *                                devolução (decisão do dono, 22/11/2026).
 *
 * ⚠️ A REVISÃO DA PEÇA DEVOLVIDA DEIXA DE CONTAR (decisão do dono, 22/11/2026):
 *    ao marcar, a linha de `revisao` daquela peça (fila.revisao_id) é APAGADA,
 *    como no "Desfazer última" — sem isso a tela vermelha dava a ordem por
 *    cumprida com a peça com defeito, e o "sem defeito" contava duas vezes. O
 *    rastro fica em `revisao_evento` ('devolvida_embalagem', com quem embalava)
 *    e na própria volta (revisao_id, revisado_por, revisao_segundos). O revisor
 *    perde aquela peça na produtividade e na mediana.
 *
 * ⚠️ NÃO MEXE NO ESTOQUE (a peça com defeito nunca somou) e não apaga a linha
 *    da fila: ela é o rastro de onde a peça estava.
 * ⚠️ O DOMÍNIO NÃO ABRE TRANSAÇÃO: quem chama abre (R-EST-07).
 */
const REJ = require('./rejeicao_dominio');

/* Q3 da spec: lista fixa, das etapas de preparo da ficha (etapas.js) mais a montagem. */
const SETORES = [
  { chave:'corte_tecido', nome:'Corte de tecido' },
  { chave:'corte_tubo',   nome:'Corte de tubo e base' },
  { chave:'kit_comando',  nome:'Kit de comando' },
  { chave:'montagem',     nome:'Montagem' },
  { chave:'outro',        nome:'Outro' }
];

class Recusa extends Error { constructor(status, msg, extra){ super(msg); this.status = status; this.extra = extra || {}; } }

function garantir(db){
  db.exec(`CREATE TABLE IF NOT EXISTS embalagem_defeito (id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL, fila_id INTEGER, modo TEXT, motivo TEXT NOT NULL, obs TEXT, segundos INTEGER,
    achou_por_id INTEGER, achou_por TEXT, achou_em TEXT DEFAULT (datetime('now','localtime')),
    decisao TEXT, setor TEXT, decisao_obs TEXT, decidido_por_id INTEGER, decidido_por TEXT, decidido_em TEXT,
    rejeicao_id INTEGER, teste INTEGER DEFAULT 0, revisao_id INTEGER, revisado_por_id INTEGER,
    revisado_por TEXT, revisao_segundos INTEGER, persiana_id INTEGER)`);
  /* As colunas da revisão apagada (22/11/2026): no fim, para o banco que já tinha a tabela (§17). */
  for(const c of ['revisao_id INTEGER','revisado_por_id INTEGER','revisado_por TEXT','revisao_segundos INTEGER','persiana_id INTEGER'])
    try{ db.exec('ALTER TABLE embalagem_defeito ADD COLUMN ' + c); }catch(e){}
}

/* A persiana é a régua da R-EMB-02: modelo com medida; SKU sem modelo conta como persiana. */
function ehPersiana(db, cod){
  try{
    const r = db.prepare('SELECT COALESCE(m.exige_medida,1) e FROM skus s LEFT JOIN modelo m ON m.id=s.modelo_id WHERE s.codigo=?').get(cod);
    return !r || r.e !== 0;
  }catch(e){ return true; }
}

/* Q1: a mesma lista de motivos da Revisão. Lista vazia ou sem a tabela: aceita
   o texto que veio (o motivo continua obrigatório). */
function motivoValido(db, motivo){
  try{
    const n = db.prepare("SELECT COUNT(*) n FROM listas WHERE tipo='rejeicao' AND ativo=1").get().n;
    if(!n) return true;
    return !!db.prepare("SELECT 1 FROM listas WHERE tipo='rejeicao' AND ativo=1 AND valor=?").get(motivo);
  }catch(e){ return true; }
}

const txt = (v, n) => v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, n);

/* d: { codigo, motivo, obs, segundos }  quem: { usuario_id, usuario_nome }  emTeste: 0|1 */
function marcar(db, d, quem, emTeste, filaId, persianaId){
  const cod = String(d.codigo || '').trim().toUpperCase().slice(0, 80);
  if(!cod) throw new Recusa(400, 'Falta o SKU da peça.');
  const motivo = txt(d.motivo, 120);
  if(!motivo) throw new Recusa(400, 'Escolha o motivo do defeito.', { motivo:'sem_motivo' });
  if(!motivoValido(db, motivo)) throw new Recusa(400, 'Esse motivo não está na lista. Escolha um da lista.', { motivo:'motivo_invalido' });
  if(!db.prepare('SELECT 1 FROM skus WHERE codigo=?').get(cod)) throw new Recusa(404, 'SKU não cadastrado: ' + cod);
  if(!ehPersiana(db, cod)) throw new Recusa(400, cod + ' não é persiana: kit, acessório e sob medida não voltam para a Revisão.', { motivo:'nao_persiana' });
  /* A peca reservada para quem embala (EMBALAGEM-PRIORIDADE §5, 23/11/2026);
     sem reserva, a mais antiga do SKU (decisao do dono de 22/11/2026). */
  /* A peca em serie so volta pela etiqueta dela: sem ela, so a peca antiga (29/12/2026). */
  const SERIE = require('./montagem_persiana').ehSerieSql(db, 'fila');
  const f = (filaId != null && db.prepare("SELECT * FROM fila WHERE id=? AND UPPER(codigo)=? AND situacao='aguardando' AND COALESCE(teste,0)=?").get(filaId, cod, emTeste ? 1 : 0))
    || db.prepare("SELECT * FROM fila WHERE UPPER(codigo)=? AND situacao='aguardando' AND COALESCE(teste,0)=? AND NOT " + SERIE + " ORDER BY id LIMIT 1").get(cod, emTeste ? 1 : 0);
  if(!f) throw new Recusa(409, 'Não há nenhuma ' + cod + ' esperando embalagem: ela não pode voltar para a Revisão por aqui.', { motivo:'sem_revisao' });
  db.prepare("UPDATE fila SET situacao='defeito' WHERE id=?").run(f.id);
  /* A revisão daquela peça deixa de contar (a linha da fila sabe de qual nasceu). */
  let rv = null;
  if(f.revisao_id != null){
    rv = db.prepare('SELECT * FROM revisao WHERE id=?').get(f.revisao_id) || null;
    if(rv){
      db.prepare(`INSERT INTO revisao_evento (tipo,revisao_id,codigo,segundos,modo,inicio,fim,usuario_id,usuario_nome)
        VALUES ('devolvida_embalagem',?,?,?,?,?,?,?,?)`).run(rv.id, rv.codigo, rv.segundos, rv.modo,
        rv.inicio, rv.fim, quem.usuario_id, quem.usuario_nome);
      db.prepare('DELETE FROM revisao WHERE id=?').run(rv.id);
      require('./montagem_persiana').revisaoApagada(db, rv.id, persianaId == null);   // a persiana em serie volta ao carrinho (PRODUCAO-MAPA-E-MOTOR v7)
    }
  }
  const id = db.prepare(`INSERT INTO embalagem_defeito (codigo,fila_id,modo,motivo,obs,segundos,achou_por_id,achou_por,
      revisao_id,revisado_por_id,revisado_por,revisao_segundos,persiana_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(cod, f.id, f.modo || null, motivo, txt(d.obs, 500), Math.round(+d.segundos || 0),
      quem.usuario_id, quem.usuario_nome, rv ? rv.id : null, rv ? rv.usuario_id : null, rv ? rv.usuario_nome : null,
      rv ? rv.segundos : null, persianaId == null ? null : persianaId).lastInsertRowid;
  try{ db.prepare(`INSERT INTO montagem_evento (tipo,codigo,segundos,usuario_id,usuario_nome) VALUES ('defeito',?,?,?,?)`)
    .run(cod, Math.round(+d.segundos || 0), quem.usuario_id, quem.usuario_nome); }catch(e){}
  return { id, fila_id:f.id };
}

/* As voltas abertas, a mais antiga em cima, com a medida e a cor para o revisor. */
function abertas(db){
  return db.prepare(`SELECT d.id, d.codigo, d.modo, d.motivo, d.obs, d.achou_por, d.achou_em,
      CAST((julianday('now','localtime') - julianday(d.achou_em)) * 1440 AS INTEGER) AS ha_min,
      s.largura_cm, s.altura_cm, s.cor_codigo, s.cor
    FROM embalagem_defeito d LEFT JOIN skus s ON s.codigo=d.codigo
    WHERE d.decisao IS NULL ORDER BY d.achou_em, d.id`).all();
}

/* b: { decisao:'defeito'|'sem_defeito', setor, obs } */
function decidir(db, id, b, quem){
  const d = db.prepare('SELECT * FROM embalagem_defeito WHERE id=?').get(+id);
  if(!d) throw new Recusa(404, 'Essa volta da embalagem não existe.');
  if(d.decisao) throw new Recusa(409, 'Essa volta já foi decidida por ' + (d.decidido_por || 'outra pessoa') + '.');
  const decisao = String(b.decisao || '');
  if(decisao !== 'defeito' && decisao !== 'sem_defeito') throw new Recusa(400, 'Diga se a peça tem defeito ou não.');
  let setor = null, rejeicao_id = null;
  if(decisao === 'defeito'){
    const s = SETORES.find(x => x.chave === b.setor);
    if(!s) throw new Recusa(400, 'Escolha o setor responsável.', { motivo:'sem_setor' });
    setor = s.chave;
    REJ.garantir(db);
    rejeicao_id = REJ.registrar(db, { codigo:d.codigo, motivo:d.motivo, obs:[d.obs, txt(b.obs, 500)].filter(Boolean).join(' — ') || null,
      segundos:d.segundos, modo:d.modo, origem:'embalagem', setor:s.nome }, quem);
  }
  /* A persiana em serie marcada por esta volta (PRODUCAO-MAPA-E-MOTOR v7, ③):
     com defeito ela vai para o setor e sai do carrinho, como a peça com problema
     da 101 (montagem_persiana.comProblema). Sem defeito ela fica marcada, para
     a troca na revisão de novo. */
  if(decisao === 'defeito'){
    try{ if(d.persiana_id != null) db.prepare("UPDATE persiana SET situacao='problema' WHERE id=? AND situacao='montada'").run(d.persiana_id);
      else db.prepare(`UPDATE persiana SET situacao='problema', voltou_defeito=0 WHERE id=(SELECT id FROM persiana
      WHERE sku=? AND situacao='montada' AND voltou_defeito=1 ORDER BY id LIMIT 1)`).run(d.codigo); }
    catch(e){ if(!/no such table/.test(e.message)) throw e; }
  }
  /* A peça de devolução nunca teve revisão: sem defeito, volta direto a esperar
     embalagem, com o modo dela (senão, revisada de novo, perderia a devolução). */
  let volta_fila = false;
  if(decisao === 'sem_defeito' && d.modo === 'devolucao' && d.fila_id != null)
    volta_fila = db.prepare("UPDATE fila SET situacao='aguardando' WHERE id=? AND situacao='defeito'").run(d.fila_id).changes === 1;
  db.prepare(`UPDATE embalagem_defeito SET decisao=?, setor=?, decisao_obs=?, decidido_por_id=?, decidido_por=?,
    decidido_em=datetime('now','localtime'), rejeicao_id=? WHERE id=?`)
    .run(decisao, setor, txt(b.obs, 500), quem.usuario_id, quem.usuario_nome, rejeicao_id, d.id);
  return { id:d.id, decisao, setor, rejeicao_id, codigo:d.codigo, volta_fila };
}

module.exports = { SETORES, Recusa, garantir, ehPersiana, marcar, abertas, decidir };
