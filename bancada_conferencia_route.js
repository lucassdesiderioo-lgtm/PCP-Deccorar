/* bancada_conferencia_route.js — "Conferir a bancada" (spec
 * PRODUCAO-MAPA-E-MOTOR §15, 29/12/2026). A bancada bipa na 101 e na 102
 * (revisao.executar, embalagem.executar); quem confirma a retirada e cancela a
 * montagem ou o corte largado aberto e o Supervisor, na 401 (producao.corrigir).
 * As permissoes estao no permDaRota (acesso.js).
 */
const QUEM = require('./quem');
const C = require('./bancada_conferencia');

module.exports = function(app, db){
  app = QUEM.portao(app);
  try{ C.garantirSchema(db); }catch(e){ console.error('[bancada] schema:', e.message); }
  const fazer = (res, onde, f) => {
    try{ res.json(Object.assign({ ok:true }, f())); }
    catch(e){
      if(e instanceof C.Recusa) return res.status(e.status).json({ erro:e.message });
      console.error('[bancada] ' + onde + ' falhou:', e);
      res.status(500).json({ erro:'Não deu para ' + onde + ': ' + e.message });
    }
  };
  const auditar = (req, alvo, txt) => { try{ app.locals.acesso.auditar(req, 'bancada', alvo, txt); }catch(e){} };

  /* Uma rota por bancada, com o caminho escrito: a permissao e de cada uma. */
  for(const l of Object.keys(C.LOCAIS)){
    app.get('/api/bancada/' + l, (req, res) => fazer(res, 'ler a conferência', () => C.situacao(db, l)));
    app.post('/api/bancada/' + l + '/iniciar', (req, res) => fazer(res, 'começar a conferência', () => C.iniciar(db, l, QUEM.pessoa(req))));
    app.post('/api/bancada/' + l + '/bipar', (req, res) => fazer(res, 'bipar', () => C.bipar(db, l, (req.body || {}).codigo)));
    app.post('/api/bancada/' + l + '/contar', (req, res) => fazer(res, 'gravar a quantidade', () => C.contar(db, l, (req.body || {}).codigo, (req.body || {}).quantidade)));
    app.post('/api/bancada/' + l + '/terminar', (req, res) => fazer(res, 'terminar a conferência', () => C.terminar(db, l, QUEM.pessoa(req))));
    app.post('/api/bancada/' + l + '/cancelar', (req, res) => fazer(res, 'cancelar a conferência', () => { const s = C.cancelar(db, l); auditar(req, 'conferencia_cancelada', C.LOCAIS[l]); return s; }));
  }

  app.get('/api/producao/corrigir', (req, res) => fazer(res, 'ler as correções', () => ({ conferencias:C.pendentes(db), abertos:C.lotesAbertos(db) })));
  app.post('/api/producao/corrigir/confirmar', (req, res) => fazer(res, 'confirmar a retirada', () => {
    const b = req.body || {}, r = C.confirmar(db, b.id, b.motivo, QUEM.pessoa(req));
    auditar(req, 'conferencia_confirmada', '#' + b.id + ' · ' + r.retiradas.join(', ') + ' · ' + String(b.motivo).trim()); return r; }));
  app.post('/api/producao/corrigir/descartar', (req, res) => fazer(res, 'descartar a conferência', () => {
    C.descartar(db, (req.body || {}).id, QUEM.pessoa(req)); auditar(req, 'conferencia_descartada', '#' + (req.body || {}).id); return {}; }));
  app.post('/api/producao/corrigir/cancelar-aberto', (req, res) => fazer(res, 'cancelar', () => {
    const b = req.body || {}, m = String(b.motivo || '').trim().slice(0, 300);
    if(!m) throw new C.Recusa('Diga o motivo.');
    const alvo = C.lotesAbertos(db).find(x => x.tipo === b.tipo && x.id === +b.id);
    C.cancelarLote(db, b.tipo, b.id);
    auditar(req, 'aberto_cancelado', b.tipo + ' #' + b.id + (alvo ? ' (' + alvo.quantidade + ' de ' + alvo.descricao + ', de ' + (alvo.por || '—') + ')' : '') + ' · ' + m); return {}; }));
};
