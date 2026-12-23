/* O DONO ÚNICO de "o que ainda falta das ORDENS DE HOJE" — a tela vermelha.
 *
 * Até 08/09/2026 essa pergunta tinha três respostas em três lugares:
 *
 *   tile da tela vermelha   qtd − revisões de hoje (QUALQUER modo)
 *   aviso de status         urgentes − revisões de hoje (modo 'hoje')
 *   producao.produzido      +1 a cada embalagem cuja linha da fila era modo 'hoje'
 *
 * Nesse dia o tile de BK150150BEGE dizia "revisão completa" (10 revisões pra 5
 * pedidas), o aviso dizia "4 peça(s) URGENTE(S) para hoje" e nenhum volume
 * estava pendente: as 140 etiquetas do dia já tinham saído. As 4 "pendentes"
 * eram peças revisadas na tela AZUL e embaladas como estoque — a venda saiu da
 * prateleira, mas a ordem, que só é abatida pela embalagem de fila modo 'hoje'
 * (mont_route.js), ficou aberta. Ninguém perdeu peça; a tela é que não sabia
 * dizer isso.
 *
 * ⚠️ A REGRA: ordem urgente existe por causa de um VOLUME sem estoque. Quando a
 * conta ao vivo do `urgencia.js` — a MESMA que o botão "Lançar urgentes" usa —
 * diz que aquele SKU não tem mais urgência, a ordem aberta não tem mais o que
 * produzir: ou o volume já foi embalado/carregado, ou o estoque cobre. Isso vira
 * `atendidas`, e a tela escreve "saiu do estoque" em vez de cobrar produção.
 *
 * ⚠️ O `a_produzir` É A FALTA DE AGORA, E NÃO A ORDEM GRAVADA (CONSERTO de
 * 23/12/2026; o dono: "o que de fato manda é a tela de etiqueta de venda e o
 * saldo em estoque"):
 *
 *   sem_peca      o que a Etiqueta de Venda pede sem peça livre, na hora
 *                 (urgencia.calcular — o mesmo número da tarja da 201)
 *   na_embalagem  a parte disso já revisada e esperando a embalagem: ainda não
 *                 virou saldo, e por isso a 201 continua pedindo
 *   a_produzir    sem_peca − na_embalagem
 *
 * Até ali era `qtd da ordem − revisadas do dia inteiro`. A ordem é refeita do
 * zero a cada PDF, já descontando o que saiu — e as revisadas de antes dele,
 * embaladas e entregues, eram descontadas OUTRA VEZ das vendas novas: a 201
 * pedia 6 e a Revisão, 2. `revisadas` e `falta` ficam só como história do dia.
 *
 * ⚠️ SOB MEDIDA CONTINUA PELA CONTA ANTIGA: ela não soma estoque ao ser embalada
 * (§7), então a falta dela não desce sozinha, e sem descontar as revisadas do
 * dia a peça pronta seria pedida de novo até a etiqueta sair. O preço disso: num
 * dia de dois PDFs, a falta do sob medida ainda pode sair a menos.
 *
 * Só ordem URGENTE (urgente=1, vinda do PDF) tem venda atrás para comparar. A
 * ordem manual é produção sem venda (§5): nela `atendidas` é sempre zero.
 */
const URGENCIA = require('./urgencia');

/* As peças revisadas esperando a embalagem, por SKU (maiúscula). `semHoje` tira
   as de modo 'hoje' revisadas hoje (só para o sob medida, que já as desconta
   pelas revisadas). Sem catch além do banco que não tem a fila (um teste): um
   zero calado pediria a mesma peça duas vezes. */
function naFila(db, semHoje){
  const m = {};
  try{
    db.prepare(`SELECT UPPER(codigo) c, COUNT(*) n FROM fila
      WHERE situacao='aguardando' AND COALESCE(teste,0)=0
        ${semHoje ? "AND NOT (COALESCE(modo,'')='hoje' AND data=date('now','localtime'))" : ''}
      GROUP BY UPPER(codigo)`).all().forEach(r => { m[r.c] = r.n; });
  }catch(e){ if(!/no such table: fila/.test(e.message)) throw e; }
  return m;
}

function linhas(db){
  /* A virada do dia (R-PRI-03): a primeira leitura refaz a urgência. */
  URGENCIA.garantirDia(db);
  const ordens = db.prepare(`SELECT p.codigo, s.descricao, s.cor, SUM(p.qtd) qtd,
      SUM(p.produzido) produzido,
      SUM(CASE WHEN p.urgente=1 THEN p.qtd ELSE 0 END) qtd_urgente
    FROM producao p LEFT JOIN skus s ON s.codigo=p.codigo
    WHERE p.data=date('now','localtime') GROUP BY p.codigo`).all();

  const rev = {};
  db.prepare(`SELECT codigo, COUNT(*) n FROM revisao
    WHERE data=date('now','localtime') AND modo='hoje' GROUP BY codigo`).all()
    .forEach(r => { rev[r.codigo] = r.n; });

  const urg = {};
  URGENCIA.calcular(db).forEach(u => { urg[u.codigo] = u; });
  /* A venda sem peça de um SKU que não tinha falta no último PDF (o saldo foi
     corrigido, a caixa foi destravada): a 201 já a pede, então aqui também. Só
     com a urgência de hoje aplicada — no fim de semana sem PDF não há "hoje". */
  const sobMedida = require('./tarja_estoque').sobMedida(db);
  if(URGENCIA.aplicadaHoje(db)){
    const tem = new Set(ordens.map(o => o.codigo));
    const sk = db.prepare('SELECT descricao, cor FROM skus WHERE codigo=?');
    for(const u of Object.values(urg)) if(u.urgente > 0 && !tem.has(u.codigo) && !sobMedida(u.codigo))
      ordens.push(Object.assign({ codigo:u.codigo, descricao:null, cor:null }, sk.get(u.codigo),
        { qtd:0, produzido:0, qtd_urgente:0 }));
  }
  const fila = naFila(db), filaSemHoje = naFila(db, true);

  return ordens.map(o => {
    const revisadas = rev[o.codigo] || 0;
    const falta = Math.max(0, o.qtd - revisadas);
    const u = urg[o.codigo] || { pendentes:0, estoque:null, urgente:0 };
    /* Da falta, só a parte urgente tem volume para comparar. O que a conta ao
       vivo ainda pede (u.urgente) é trabalho de verdade; o resto foi atendido
       por outro caminho. */
    const faltaUrg = Math.min(falta, o.qtd_urgente || 0);
    const atendidas = Math.max(0, faltaUrg - u.urgente);
    const c = String(o.codigo).toUpperCase(), sm = sobMedida(c);
    const urgSem = sm ? faltaUrg - atendidas : u.urgente, na_fila = (sm ? filaSemHoje : fila)[c] || 0;
    const embUrg = Math.min(urgSem, na_fila);
    /* A ordem manual antiga (sem venda atrás) segue pelas revisadas: a de modo
       'hoje' de hoje já saiu dela, e não se desconta outra vez pela fila. */
    const manual = falta - faltaUrg;
    const embManual = Math.min(manual, Math.max(0, (filaSemHoje[c] || 0) - embUrg));
    const sem_peca = urgSem + manual, na_embalagem = embUrg + embManual;
    return {
      codigo: o.codigo, descricao: o.descricao, cor: o.cor,
      qtd: o.qtd, produzido: o.produzido, qtd_urgente: o.qtd_urgente,
      revisadas, falta,
      urgente_agora: u.urgente,
      livre: u.estoque || 0,
      pendentes: u.pendentes,        // volumes do SKU ainda sem etiqueta hoje
      atendidas,                     // ordem aberta cuja venda já saiu do estoque
      sem_peca, na_fila, na_embalagem, sob_medida: sm,
      a_produzir: sem_peca - na_embalagem, // o que a bancada ainda tem que fazer
      urgentes_falta: urgSem - embUrg, // só a parte urgente do a_produzir
    };
  }).sort((a, b) => (b.a_produzir - a.a_produzir) || (b.falta - a.falta) || a.codigo.localeCompare(b.codigo));
}

function resumo(db){
  const l = linhas(db);
  const r = { urgentes:0, reposicao:0, falta:0, atendidas:0, a_produzir:0, urgentesFalta:0 };
  for(const x of l){
    r.urgentes += x.qtd_urgente;
    r.reposicao += x.qtd - x.qtd_urgente;
    r.falta += x.falta;
    r.atendidas += x.atendidas;
    r.a_produzir += x.a_produzir;
    r.urgentesFalta += x.urgentes_falta;
  }
  return r;
}

module.exports = { linhas, resumo, naFila };
