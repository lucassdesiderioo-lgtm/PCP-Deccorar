/* bancada_conferencia_route.js — "Conferir a bancada" (spec
 * PRODUCAO-MAPA-E-MOTOR §15, 29/12/2026). A 101 confere o
 * carrinho por bipe (revisao.executar) e a 102 conta a mesa por SKU
 * (embalagem.executar, contagem_bancada.js, 30/12/2026); quem confirma a retirada e cancela a
 * montagem ou o corte largado aberto e o Supervisor, na 401 (producao.corrigir).
 * As permissoes estao no permDaRota (acesso.js).
 */
const QUEM = require('./quem');
const C = require('./bancada_conferencia');
const K = require('./contagem_bancada');

module.exports = function(app, db){
  app = QUEM.portao(app);
  try{ C.garantirSchema(db); }catch(e){ console.error('[bancada] schema:', e.message); }
  /* A MESA DA EMBALAGEM SE CONTA POR SKU DESDE 30/12/2026 (contagem_bancada.js,
     R-BAN-04). A conferencia por bipe que ficou aberta la nao tem mais tela: e
     cancelada aqui. A que ja esperava decisao continua na 401. */
  try{ K.garantirSchema(db); db.prepare("UPDATE bancada_conferencia SET situacao='cancelada', terminada_em=datetime('now','localtime') WHERE local='embalagem' AND situacao='aberta'").run(); }
  catch(e){ console.error('[contagem] schema:', e.message); }
  const fazer = (res, onde, f) => {
    try{ res.json(Object.assign({ ok:true }, f())); }
    catch(e){
      if(e instanceof C.Recusa) return res.status(e.status).json(Object.assign({ erro:e.message }, e.extra));
      console.error('[bancada] ' + onde + ' falhou:', e);
      res.status(500).json({ erro:'Não deu para ' + onde + ': ' + e.message });
    }
  };
  const auditar = (req, alvo, txt) => { try{ app.locals.acesso.auditar(req, 'bancada', alvo, txt); }catch(e){} };

  /* O carrinho da revisao (101), por bipe. */
  const l = 'revisao';
  app.get('/api/bancada/revisao', (req, res) => fazer(res, 'ler a conferência', () => C.situacao(db, l)));
  app.post('/api/bancada/revisao/iniciar', (req, res) => fazer(res, 'começar a conferência', () => C.iniciar(db, l, QUEM.pessoa(req))));
  app.post('/api/bancada/revisao/bipar', (req, res) => fazer(res, 'bipar', () => C.bipar(db, l, (req.body || {}).codigo)));
  app.post('/api/bancada/revisao/contar', (req, res) => fazer(res, 'gravar a quantidade', () => C.contar(db, l, (req.body || {}).codigo, (req.body || {}).quantidade)));
  app.post('/api/bancada/revisao/terminar', (req, res) => fazer(res, 'terminar a conferência', () => C.terminar(db, l, QUEM.pessoa(req))));
  app.post('/api/bancada/revisao/cancelar', (req, res) => fazer(res, 'cancelar a conferência', () => { const s = C.cancelar(db, l); auditar(req, 'conferencia_cancelada', C.LOCAIS[l]); return s; }));

  /* A mesa da Embalagem (102), por quantidade. */
  const P = '/api/bancada/embalagem/contagem', corpo = req => req.body || {};
  app.get(P, (req, res) => fazer(res, 'ler a contagem', () => K.situacao(db)));
  app.post(P + '/iniciar', (req, res) => fazer(res, 'começar a contagem', () => K.iniciar(db, QUEM.pessoa(req))));
  app.post(P + '/contar', (req, res) => fazer(res, 'gravar a quantidade', () => K.contar(db, corpo(req).codigo, corpo(req).quantidade, QUEM.pessoa(req))));
  app.post(P + '/bipar', (req, res) => fazer(res, 'bipar', () => K.bipar(db, corpo(req).codigo, QUEM.pessoa(req))));
  app.post(P + '/bipadas', (req, res) => fazer(res, 'fechar os bipes', () => K.bipadas(db, corpo(req).codigo, corpo(req).sem_numero, QUEM.pessoa(req))));
  app.post(P + '/terminar', (req, res) => fazer(res, 'terminar a contagem', () => K.terminar(db, corpo(req).brancos === true, QUEM.pessoa(req))));
  app.post(P + '/cancelar', (req, res) => fazer(res, 'cancelar a contagem', () => { const s = K.cancelar(db); auditar(req, 'contagem_cancelada', 'Mesa da Embalagem'); return s; }));
  /* O tablet com a pagina de antes: o botao dele ainda le e ainda toca aqui. */
  app.get('/api/bancada/embalagem', (req, res) => fazer(res, 'ler', () => ({ aberta:null, aguardando:0, ultima:null, na_lista:0 })));
  for(const a of ['iniciar','bipar','contar','terminar','cancelar']) app.post('/api/bancada/embalagem/' + a, (req, res) =>
    res.status(409).json({ erro:'A conferência da mesa mudou: recarregue a página e toque em "Contar a bancada".' }));

  app.get('/api/producao/corrigir', (req, res) => fazer(res, 'ler as correções', () => ({ conferencias:C.pendentes(db), contagens:K.pendentes(db, QUEM.pessoa(req)), abertos:C.lotesAbertos(db) })));
  app.post('/api/producao/corrigir/confirmar', (req, res) => fazer(res, 'confirmar a retirada', () => {
    const b = req.body || {}, r = C.confirmar(db, b.id, b.motivo, QUEM.pessoa(req));
    auditar(req, 'conferencia_confirmada', '#' + b.id + ' · ' + r.retiradas.join(', ') + ' · ' + String(b.motivo).trim()); return r; }));
  app.post('/api/producao/corrigir/descartar', (req, res) => fazer(res, 'descartar a conferência', () => {
    C.descartar(db, (req.body || {}).id, QUEM.pessoa(req)); auditar(req, 'conferencia_descartada', '#' + (req.body || {}).id); return {}; }));
  app.post('/api/producao/corrigir/contagem-aprovar', (req, res) => fazer(res, 'aprovar a contagem', () => {
    const b = corpo(req), r = K.aprovar(db, b.id, b.codigos, b.motivo, QUEM.pessoa(req));
    if(r.aprovados.length) auditar(req, 'contagem_aprovada', '#' + b.id + ' · ' + r.aprovados.join(', ') + ' · saíram ' + r.sairam + ', entraram ' + r.entraram + ' · ' + String(b.motivo).trim()); return r; }));
  app.post('/api/producao/corrigir/contagem-recontar', (req, res) => fazer(res, 'mandar recontar', () => {
    const b = corpo(req), r = K.recontar(db, b.id, b.codigos, QUEM.pessoa(req)); auditar(req, 'contagem_recontar', '#' + b.id + ' · ' + r.recontar.join(', ')); return r; }));
  app.post('/api/producao/corrigir/cancelar-aberto', (req, res) => fazer(res, 'cancelar', () => {
    const b = req.body || {}, m = String(b.motivo || '').trim().slice(0, 300);
    if(!m) throw new C.Recusa('Diga o motivo.');
    const alvo = C.lotesAbertos(db).find(x => x.tipo === b.tipo && x.id === +b.id);
    C.cancelarLote(db, b.tipo, b.id);
    auditar(req, 'aberto_cancelado', b.tipo + ' #' + b.id + (alvo ? ' (' + alvo.quantidade + ' de ' + alvo.descricao + ', de ' + (alvo.por || '—') + ')' : '') + ' · ' + m); return {}; }));
};
