/* coleta_horario_route.js — as rotas dos horários de saída (spec
 * HORARIOS-DE-COLETA). A conta é toda do `coleta_horario.js`; aqui só a porta.
 *
 *   GET  /api/saidas/dia?data=     o dia (coletas, agência, "sem coleta")   coleta.horario ou pdf.subir
 *   GET  /api/saidas/semana?de=    segunda a sábado                         coleta.horario
 *   GET  /api/saidas/historia?data= quem mudou o quê, e por onde             coleta.horario
 *   POST /api/saidas/dia           lançar ou corrigir o dia                 coleta.horario
 *   GET  /api/saidas/status        o relógio da bancada (fase 2) e as tarefas  quem trabalha na Expedição
 *   POST /api/saidas/conferir      o primeiro upload confere o dia (fase 3)   pdf.subir ou coleta.horario
 *   POST /api/saidas/semana/confirmar  "Confirmar semana" (fase 3)            coleta.horario
 *   POST /api/saidas/preparacao    o tempo de preparação (COLETA-EM-SEQUENCIA)  coleta.horario
 *   POST /api/saidas/coleta-nova   a coleta nova que o upload acrescenta (D5)   pdf.subir ou coleta.horario
 *   GET  /api/saidas/painel-upload as caixas da 103: uma por saída de hoje, com os PDFs   pdf.subir ou coleta.horario
 *   POST /api/saidas/mover-pdf     trocar a coleta de um PDF de hoje (as caixas ainda na fábrica)   idem
 *
 * Toda leitura chama o `garantirSemana`: a semana nasce copiada como rascunho
 * no primeiro pedido de segunda a sábado (R-HCO-12), sem cron.
 *
 * Toda escrita passa pelo `quem.js` (`QUEM.portao`): sem login, 401.
 */
const QUEM = require('./quem');
const D = require('./coleta_horario');

module.exports = function(app, db){
  D.garantirSchema(db);
  app = QUEM.portao(app);
  const R = require('./relogio');

  const responder = (res, f) => {
    try{ res.json(f()); }
    catch(e){ if(e && e.status) return res.status(e.status).json({ erro:e.message });
      console.error(e); res.status(500).json({ erro:String(e.message || e) }); }
  };

  /* `pode_editar`: quem é Operação vê o dia (para escolher a saída no upload)
     e não corrige horário; a tela trava os campos, e a rota de gravar recusa. */
  const podeEditar = req => { try{ const ac = app.locals.acesso; return !!(ac && ac.podePermissao && ac.podePermissao(req.usuario, 'coleta.horario')); }catch(e){ return false; } };
  const sem = () => { try{ D.garantirSemana(db); }catch(e){ console.error('[saidas] cópia da semana:', e.message); } };
  app.get('/api/saidas/dia', (req, res) => responder(res, () => sem() || Object.assign(D.dia(db, String(req.query.data || R.hoje())), { pode_editar: podeEditar(req) })));
  app.get('/api/saidas/semana', (req, res) => responder(res, () => { sem(); const de = String(req.query.de || R.hoje());
    return { hoje:R.hoje(), dias:D.semana(db, de), semana:D.infoSemana(db, de) }; }));
  app.get('/api/saidas/historia', (req, res) => responder(res, () => ({ eventos:D.historia(db, String(req.query.data || R.hoje())) })));
  app.post('/api/saidas/dia', (req, res) => responder(res, () => {
    const b = req.body || {};
    const corpo = {};
    ['coletas', 'agencia', 'sem_coleta', 'motivo', 'motivo_texto'].forEach(k => { if(Object.prototype.hasOwnProperty.call(b, k)) corpo[k] = b[k]; });
    return Object.assign(D.lancar(db, String(b.data || R.hoje()), corpo, QUEM.pessoa(req), b.origem), { pode_editar: podeEditar(req) });
  }));

  app.post('/api/saidas/conferir', (req, res) => responder(res, () => { sem();
    return Object.assign(D.conferir(db, String((req.body || {}).resposta || ''), QUEM.pessoa(req)), { pode_editar: podeEditar(req) }); }));
  /* O TEMPO DE PREPARAÇÃO (R-SEQ-00): o corte de cada coleta é o início menos
     ele. Muda quem corrige horário; vale na hora para hoje e os dias seguintes. */
  app.post('/api/saidas/preparacao', (req, res) => responder(res, () =>
    D.mudarPreparacao(db, (req.body || {}).horas, QUEM.pessoa(req))));
  /* A COLETA NOVA DO UPLOAD (D5): quem sobe o PDF só ACRESCENTA a coleta que o
     ML mostra; mudar ou tirar uma existente continua na 206. */
  app.post('/api/saidas/coleta-nova', (req, res) => responder(res, () => { sem();
    const b = req.body || {};
    return { coleta: D.acrescentarColeta(db, { inicio:b.inicio, fim:b.fim }, QUEM.pessoa(req)),
      dia: Object.assign(D.dia(db, R.hoje()), { pode_editar: podeEditar(req) }) }; }));
  /* TROCAR A COLETA DE UM PDF (15/12/2026): quem subiu o PDF troca o dele;
     quem corrige horário (coleta.horario) troca qualquer um. */
  app.get('/api/saidas/painel-upload', (req, res) => responder(res, () => { sem();
    let sobe = false;
    try{ const ac = app.locals.acesso; sobe = !!(ac && ac.podePermissao && ac.podePermissao(req.usuario, 'pdf.subir')); }catch(e){}
    /* `pode_subir`: quem só corrige horário (coleta.horario) abre a 103 e não
       sobe PDF — a tela não lhe desenha a área de soltar (③ REVISÃO) */
    return Object.assign(D.painelUpload(db, QUEM.pessoa(req), podeEditar(req)), { pode_subir: sobe }); }));
  app.post('/api/saidas/mover-pdf', (req, res) => responder(res, () => {
    const b = req.body || {};
    return D.moverPdf(db, b.arquivo, b.para, Object.assign({ origem:'upload' }, QUEM.pessoa(req)), podeEditar(req));
  }));
  app.post('/api/saidas/semana/confirmar', (req, res) => responder(res, () =>
    ({ semana: D.confirmarSemana(db, String((req.body || {}).de || R.hoje()), QUEM.pessoa(req)) })));

  /* O relógio. `em_toda_tela`: quem tem nível Supervisor ou acima vê a faixa
     em qualquer tela (D5); os outros, só nas telas da Expedição. */
  app.get('/api/saidas/status', (req, res) => responder(res, () => {
    let nivel = null;
    try{ const ac = app.locals.acesso; if(ac && ac.nivelDaPessoa && req.usuario) nivel = ac.nivelDaPessoa(req.usuario.id); }catch(e){}
    let ag = false;
    try{ const ac = app.locals.acesso; ag = !!(ac && ac.ehAdminGeral && req.usuario && ac.ehAdminGeral(req.usuario.id)); }catch(e){}
    const NIV = ['operacao', 'supervisor', 'admin', 'admin_geral'];
    const pode = podeEditar(req);
    /* as tarefas são de quem corrige horário; para os outros, nenhuma */
    return Object.assign(D.status(db), { em_toda_tela: ag || NIV.indexOf(nivel) >= 1,
      pode_editar: pode, tarefas: pode ? D.tarefas(db) : [] });
  }));
};
