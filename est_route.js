/* A ABA ESTOQUE do admin — dono unico do que ela mostra.
 *
 * ⚠️ POR QUE ESTA ROTA EXISTE: ATE 01/09/2026 A ABA TINHA UMA CONTA PROPRIA.
 *
 * Ela calculava a falta como `alvo - estoque`, lendo o `skus.alvo` gravado. A
 * tela AZUL do operador calcula `comprometido + alvo - estoque` ao vivo
 * (demanda_dominio.js). Os dois numeros se chamavam "a repor" e nao eram o
 * mesmo numero: faltava na conta do admin justamente o COMPROMETIDO — a venda
 * ja feita com envio marcado pra frente. O admin cobrava um numero e a fabrica
 * produzia outro, e a diferenca era invisivel porque as duas telas estavam
 * certas cada uma na sua regua. E a mesma doenca que aposentou a tela
 * /necessidade em 01/09/2026: duas fontes para a mesma pergunta.
 *
 * Agora a aba le o MESMO `precisa` da tela azul, do mesmo `demanda_dominio`.
 *
 * Isso resolve, de tabela, mais dois defeitos que vinham junto:
 *
 * 1. `skus.alvo` E UMA FOTO, e a aba media contra ela. A coluna so muda quando
 *    alguem clica "Aplicar" no Planejamento, e o "aplicar todos" so mexe em SKU
 *    COM VENDA NA JANELA (plan_route.js). SKU que parou de vender guardava o
 *    alvo do mes passado para sempre, e a aba ficava cobrando reposicao de peca
 *    que ninguem compra mais. O alvo mostrado agora e o calculado ao vivo; o
 *    salvo vai junto em `alvo_salvo`, e quando os dois discordam a linha sai
 *    marcada (`alvo_defasado`) em vez de mentir em silencio.
 *
 * 2. SOB MEDIDA APARECIA COMO FALTA ETERNA. A peca feita contra o pedido nunca
 *    tem estoque (§7): com um alvo legado > 0 gravado na coluna, `alvo-estoque`
 *    dava falta todo dia, para sempre. O alvo ao vivo de sob medida e ZERO
 *    (demanda_dominio), entao a linha so pede producao quando ha venda
 *    comprometida — que e a unica coisa que ela pode precisar. Lista que nunca
 *    zera e lista que a equipe aprende a ignorar, e ai a falta de verdade some
 *    junto com o ruido (§3).
 *
 * A rota SO LE. Nada aqui muda saldo: o ajuste continua sendo o POST
 * /api/estoque do server.js, que e onde o motivo e obrigatorio.
 */
const DEMANDA = require('./demanda_dominio');
const FLUXO   = require('./fluxo_estoque');
const FICHA   = require('./ficha_dominio');
const ESTOQUE = require('./estoque_dominio');
const INV     = require('./inventario_dominio');

module.exports = function(app, db){

  /* ── O DINHEIRO PARADO NA PRATELEIRA ───────────────────────────────────────
   *
   * O custo por SKU sai do `ficha_dominio` — o dono unico (§7-B). Ele ja e a
   * conta que a ficha tecnica mostra e que o historico de custo grava; uma
   * segunda soma aqui divergiria da tela de custo no primeiro preco lancado.
   *
   * ⚠️ REGRA 4 DO §7-B: CUSTO INDEFINIDO NUNCA VIRA ZERO. SKU sem preco de
   * fornecedor devolve `custo_material = null`, e null NAO entra na soma como
   * zero — ele sai contado a parte (`sem_custo`), e a tela mostra o total como
   * PISO ("≥ R$ ..."). Zero seria um custo valido e mentiroso: o estoque
   * pareceria mais barato do que e, e ninguem saberia por que.
   *
   * Cache de 60 s: custo so muda quando alguem lanca preco, recebe material ou
   * mexe na ficha — nao a cada refresh da aba. Local da rota, pelo mesmo motivo
   * do painel_route: quem decide compra precisa do numero fresco. */
  let custoCache = null, custoEm = 0;
  function mapaCusto(){
    const agora = Date.now();
    if(custoCache && (agora - custoEm) < 60000) return custoCache;
    const m = {};
    for(const s of db.prepare('SELECT codigo FROM skus').all()){
      let c = null;
      try{
        const f = FICHA.calcularFicha(db, s.codigo);
        if(f && f.custo_material != null && isFinite(f.custo_material)) c = +f.custo_material;
      }catch(e){}
      m[String(s.codigo).toUpperCase()] = c;
    }
    custoCache = m; custoEm = agora;
    return m;
  }

  /* Custo e a informacao mais estrategica do sistema (§18) e mora atras de
     `custo.ver`. Quem nao tem a permissao nao recebe os campos — nao adianta
     esconder na tela e mandar pelo fio (regra 14 do §13). */
  function podeVerCusto(req){
    try{ return !!app.locals.acesso.podePermissao(req.usuario, 'custo.ver'); }
    catch(e){ return (((req.usuario||{}).areas)||[]).indexOf('admin') >= 0; }
  }
  /* A aba se recarrega sozinha a cada 12 s. Uma linha de auditoria por refresh
     enterraria a auditoria de verdade em ruido, entao o registro e amortecido:
     no maximo um por pessoa a cada 30 minutos. */
  const vistoEm = new Map();
  function auditarCusto(req){
    const u = req.usuario || {}; const agora = Date.now();
    if((agora - (vistoEm.get(u.id) || 0)) < 30*60*1000) return;
    vistoEm.set(u.id, agora);
    try{ app.locals.acesso.auditar(req,'estoque','valor_estoque','(painel)',
      'viu o valor em R$ do estoque'); }catch(e){}
  }

  /* O EXTRATO DE UM SKU — o livro dele, do mais novo para o mais velho.
     Fase 1 da spec ESTOQUE-LIVRO-E-CONFERENCIA. Até aqui, quando o saldo
     errava, não havia o que abrir: `skus.estoque` é um número corrido e o
     `ajuste_estoque` só conhece o que foi mexido à mão. Agora a embalagem, a
     etiqueta, o inventário e o ajuste estão na mesma lista, com quem fez e o
     que causou. */
  app.get('/api/estoque/extrato/:codigo', (req,res)=>{
    const cod = String(req.params.codigo||'').trim().toUpperCase();
    const s = db.prepare('SELECT codigo, descricao, estoque FROM skus WHERE codigo=?').get(cod);
    if(!s) return res.status(404).json({erro:'SKU não cadastrado: '+cod});
    const linhas = ESTOQUE.extrato(db, cod, {limite:+req.query.limite || 100});
    /* A SOMA DO LIVRO VAI AO LADO DO SALDO, e não é enfeite: é a conferência
       que o `teste_livro.js` faz em teste, feita na tela com o dado real. Se um
       dia os dois divergirem, alguém voltou a escrever na coluna por fora — e é
       aqui que isso aparece primeiro, sem ninguém procurar. */
    const soma = db.prepare('SELECT COALESCE(SUM(delta),0) s FROM movimento_estoque WHERE codigo=?').get(cod).s;
    res.json({codigo:s.codigo, descricao:s.descricao, estoque:+s.estoque||0,
      soma_livro:soma, bate:(+s.estoque||0) === soma, linhas});
  });

  app.get('/api/estoque/painel', (req,res)=>{
    const { config, linhas } = DEMANDA.calcular(db);

    /* O que a peca E vem das COLUNAS (§7), nunca do texto do codigo. Os campos
       vao crus para a tela montar a frase com o `pecaTexto` de public/sku.js —
       o mesmo formatador da embalagem e da tela Bloqueados. Uma terceira tela
       escrevendo a medida do seu jeito ensinaria a equipe a achar que sao
       coisas diferentes. */
    const extra = {};
    db.prepare(`SELECT UPPER(s.codigo) c, s.alvo alvo_salvo,
        s.largura_cm, s.altura_cm, s.cor_codigo, s.tecido_codigo,
        co.nome cor_nome, t.nome tecido_nome, m.nome modelo_nome,
        COALESCE(m.exige_medida,1) exige_medida,
        COALESCE(m.sob_medida,0)   sob_medida
      FROM skus s
      LEFT JOIN cor co   ON co.codigo = s.cor_codigo
      LEFT JOIN tecido t ON t.codigo  = s.tecido_codigo
      LEFT JOIN modelo m ON m.id      = s.modelo_id`).all()
      .forEach(r => extra[r.c] = r);

    /* O ultimo ajuste manual de cada SKU. E a resposta para "por que esse
       numero mudou", que a tela nao sabia dar: a tabela `ajuste_estoque` grava
       quem/quando/de-para/motivo desde que o ajuste passou a exigir motivo, e
       ate agora NENHUMA tela lia. Metade do valor do registro estava desligada. */
    const ultimo = {};
    try{
      db.prepare(`SELECT a.codigo, a.delta, a.motivo, a.criado_em, a.usuario_nome,
          COALESCE(a.teste,0) teste
        FROM ajuste_estoque a
        JOIN (SELECT codigo, MAX(id) id FROM ajuste_estoque GROUP BY codigo) u
          ON u.id = a.id`).all()
        .forEach(r => ultimo[String(r.codigo).toUpperCase()] = r);
    }catch(e){}

    /* QUANDO ESSE SALDO FOI CONFERIDO PELA ULTIMA VEZ. Saldo nunca contado e
       saldo em que ninguem tem por que confiar: `skus.estoque` tem varios donos
       e nao se reconstroi (§14), entao o inventario e o unico momento em que a
       coluna volta a bater com a prateleira. O try/catch cobre banco antigo,
       anterior a coluna `tipo` — sem ele a aba inteira cairia por causa de uma
       informacao de apoio.

       ⚠️ ISTO LIA SO A `contagem`, QUE E RASCUNHO (fase 0 da spec
       ESTOQUE-LIVRO-E-CONFERENCIA, 21/09/2026). O `enfileirar` do cont_route
       apaga a sessao assim que a contagem fecha — o dado passa a viver em
       `contagem_pendente`. Resultado: contou, mandou pra aprovacao, e o SKU
       voltava a aparecer aqui como "nunca conferido". A idade e exatamente o
       numero que diz se dá para confiar no saldo; ela mentia para baixo, que e
       o lado seguro de cobrar conferencia a mais — mas tambem o lado que faz a
       equipe parar de ler a coluna.

       SAO DUAS FONTES, E NAO UMA TROCA, de proposito: `contagem_pendente` so
       existe desde que a aprovacao em duas pessoas entrou, e o caminho direto
       so passou a gravar la hoje. Trocar apagaria a historia de quem foi
       contado antes disso — a idade so pode ficar mais completa, nunca menos.

       `aprovado=1` e a regra: contagem esperando aprovacao ainda NAO acertou o
       saldo, entao ela nao conferiu nada. E a data e a de quando se CONTOU
       (`criado_em`), nunca a da aprovacao: quem olhou a prateleira olhou
       naquele dia, e uma aprovacao que demora duas semanas nao rejuvenesce a
       conferencia. */
    /* DESDE A FASE 2 DA CONFERENCIA (26/09/2026) SAO TRES FONTES, e a conta
       mudou de casa: `inventario_dominio.conferencias()` e o dono unico da
       idade, e a sugestao do ciclo diario le a MESMA conta. A contagem de peca
       passou para o inventario_item; a `contagem` e a `contagem_pendente`
       continuam como historia de antes do deploy (a idade so pode ficar mais
       completa, nunca menos). Sem a terceira fonte, a idade CONGELARIA no dia
       do deploy, porque a contagem velha de peca deixou de existir. */
    let contagem = {};
    try{ contagem = INV.conferencias(db); }catch(e){}

    const verCusto = podeVerCusto(req);
    const custo = verCusto ? mapaCusto() : null;
    if(verCusto) auditarCusto(req);

    /* RESERVADO (fase 4 da spec ESTOQUE-LIVRO-E-CONFERENCIA, §4): as pecas dos
       volumes `pendente` — vendidos e ainda sem etiqueta — de cada SKU. Conta
       PECA: a caixa de varias persianas reserva a soma das `qtd` do
       `lote_item` (§5, #23); sem `lote_item`, 1 pelo `lote.codigo`.
       ⚠️ SO APARECE NA TELA, E NAO ENTRA EM CONTA NENHUMA. Quem decide quanto
       produzir continua sendo o `demanda_dominio` (armadilha #12): o reservado
       e uma leitura do que ja esta prometido da prateleira, ao lado do saldo. */
    const reservado = {};
    try{
      db.prepare(`SELECT UPPER(COALESCE(i.codigo, l.codigo)) c,
          SUM(CASE WHEN i.id IS NULL THEN 1 ELSE MAX(1, COALESCE(i.qtd,1)) END) n
        FROM lote l LEFT JOIN lote_item i ON i.lote_id = l.id
        WHERE l.estagio='pendente' AND COALESCE(l.teste,0)=0
        GROUP BY UPPER(COALESCE(i.codigo, l.codigo))`).all()
        .forEach(r => reservado[r.c] = r.n);
    }catch(e){}
    /* E A CAIXA IMPRESSA E NAO CONFERIDA (CONFERENCIA-E-BAIXA, fase 2-A,
       22/10/2026): a impressao nao baixa mais, entao a peca continua no saldo
       ate a conferencia, mas ja esta dentro da caixa. Dono: baixa_dominio. */
    let impresso = {};
    try{ impresso = require('./baixa_dominio').reservados(db); }catch(e){}
    let pecasReservadas = 0, pecasEmCaixa = 0, pecasLivres = 0, aConferir = 0;

    let zerados=0, baixos=0, ok=0, excesso=0, parados=0, sobMedida=0, defasados=0, negativos=0;
    let pecas=0, precisaTotal=0, skusFalta=0, aplicaveis=0, nuncaContados=0;
    let valorTotal=0, valorParado=0, semCusto=0;

    const lista = linhas.filter(l => l.cadastrado).map(l => {
      const e = extra[l.codigo] || {};
      const estoque = l.estoque || 0;
      /* A SOBRA E O "ZERADO" CONTAM PELO LIVRE (09/11/2026, R-PLN-06): a venda
         com etiqueta saiu do comprometido, e a peca dela, em caixa esperando a
         Conferencia, ainda esta no saldo. Pelo saldo, ela viraria "excesso"
         (③ REVISAO). O que a aba mostra e soma continua sendo o saldo. */
      const livre = l.livre != null ? l.livre : estoque;
      const sobra = Math.max(0, livre - (l.alvo + l.comprometido));
      /* Cobertura POR SKU: quantos dias essa peca aguenta no ritmo dela. E o
         numero que decide — 40 pecas de um SKU que vende 1 por semana e
         excesso; 40 de um que vende 10 por dia e falta. Sem venda na janela
         fica NULL, nunca infinito: numero errado e pior que traco.
         ⚠️ VEM DO DOMINIO, nao se recalcula aqui. Esta aba chegou a ter a sua
         propria conta (`estoque / media_dia`), e ela divergia na terceira casa:
         o dominio divide pela media cheia e o `media_dia` da linha ja vem
         arredondado em 2 casas — 2 pecas de um SKU que vende 1 a cada 3 dias
         davam 6,0 la e 6,1 aqui. Duas coberturas para o mesmo SKU e a mesma
         doenca que este arquivo existe para curar, uma casa decimal mais
         discreta. */
      const cobertura = (l.cobertura !== undefined) ? l.cobertura
        : (l.media_dia > 0 ? +(estoque / l.media_dia).toFixed(1) : null);
      /* PARADO: tem peca na prateleira e nao vendeu uma unica vez na janela.
         E o unico grupo que a tela antiga nao tinha como mostrar, e e onde o
         dinheiro dorme. Sob medida fica de fora: o estoque dela e sempre zero
         por definicao, entao ela nunca esta parada. */
      const parado = estoque > 0 && l.vendas_janela === 0 && !e.sob_medida;

      /* ⚠️ SALDO NEGATIVO É CATEGORIA PRÓPRIA, e não "zerado com folga"
         (fase 1 do livro, 21/09/2026). Até aqui ele não existia: os sete donos
         da coluna cortavam em `MAX(0, …)` e o negativo sumia no caminho — com
         ele, o SINAL de que alguma peça saiu sem registro. Agora ele fica, e
         precisa GRITAR: misturado em "zerado" seria lido como SKU que acabou,
         que é situação normal e ninguém investiga. */
      let situacao;
      if(estoque < 0)     situacao = 'negativo';
      else if(l.precisa > 0)   situacao = livre <= 0 ? 'zerado' : 'baixo';
      else if(sobra > 0)  situacao = 'excesso';
      else                situacao = 'ok';

      if(situacao === 'negativo') negativos++;
      else if(situacao === 'zerado') zerados++;
      else if(situacao === 'baixo') baixos++;
      else if(situacao === 'excesso') excesso++;
      else ok++;
      if(parado) parados++;
      if(e.sob_medida) sobMedida++;
      pecas += estoque;
      precisaTotal += l.precisa;
      if(l.precisa > 0) skusFalta++;

      /* O alvo salvo so e "defasado" quando ha o que aplicar. SKU sem venda
         nenhuma na janela cai no alvo minimo dos dois lados e nao entra aqui. */
      const alvoSalvo = e.alvo_salvo == null ? null : +e.alvo_salvo;
      const defasado = alvoSalvo != null && alvoSalvo !== l.alvo;
      if(defasado) defasados++;
      /* O "Aplicar todos" do Planejamento so grava em SKU COM VENDA NA JANELA —
         e proposital: sem dado de venda ele zeraria o alvo de quem tem historia
         e nao vendeu no periodo. Entao nem todo defasado se resolve pelo botao,
         e a tela precisa dizer quantos, senao a pessoa clica e nao entende por
         que o aviso continua ali. */
      const aplicavel = defasado && l.vendas_janela > 0;
      if(aplicavel) aplicaveis++;

      const cont = contagem[l.codigo] || null;
      if(!cont) nuncaContados++;

      /* Sob medida nao tem reservado nem disponivel: o saldo dela e sempre
         zero (§7), e um "disponivel -3" ali seria falta que nao existe. */
      const resv = e.sob_medida ? null : (reservado[l.codigo] || 0);
      const imp  = e.sob_medida ? null : (impresso[l.codigo] || 0);
      if(resv) pecasReservadas += resv;
      if(imp){ pecasReservadas += imp; pecasEmCaixa += imp; }
      if(imp != null) { pecasLivres += Math.max(0, estoque - imp); aConferir += Math.max(0, imp - estoque); }

      /* Valor da linha. So conta quem TEM peca: SKU zerado sem custo nao e
         buraco na conta — nao ha o que valorizar ali. */
      let cu = null, valor = null;
      if(verCusto){
        cu = custo[l.codigo];
        if(cu != null){
          valor = +(cu * estoque).toFixed(2);
          valorTotal += valor;
          if(parado) valorParado += valor;
        } else if(estoque > 0) semCusto++;
      }

      return {
        codigo: l.codigo, descricao: l.descricao, cor: l.cor,
        estoque, reservado: resv, impresso: imp, disponivel: resv == null ? null : estoque - resv - imp,
        /* O LIVRE que a tela mostra (saldo − peca em caixa com etiqueta): o
           mesmo da trava da impressao. O `disponivel` acima desconta tambem as
           vendas sem etiqueta, e nao e o livre — nao aparece mais na tela. */
        livre: imp == null ? null : estoque - imp,
        alvo: l.alvo, alvo_salvo: alvoSalvo, alvo_defasado: defasado,
        alvo_aplicavel: aplicavel,
        contado_em: cont ? cont.em : null, contado_ha: cont ? cont.dias : null,
        /* Campos de custo SO existem quando quem pergunta pode ver. Ausente e
           diferente de null: null seria "não tem custo", e isso é outra coisa. */
        ...(verCusto ? { custo_unitario: cu, valor } : {}),
        comprometido: l.comprometido, precisa: l.precisa, sobra,
        media_dia: l.media_dia, vendas_janela: l.vendas_janela,
        cobertura_dias: cobertura, situacao, parado,
        sob_medida: e.sob_medida ? 1 : 0,
        exige_medida: e.exige_medida == null ? 1 : e.exige_medida,
        largura_cm: e.largura_cm, altura_cm: e.altura_cm,
        cor_codigo: e.cor_codigo, cor_nome: e.cor_nome,
        tecido_nome: e.tecido_nome, modelo_nome: e.modelo_nome,
        ultimo_ajuste: ultimo[l.codigo] || null
      };
    });

    // ── movimento: hoje, e a serie que vira grafico ──
    const hoje  = FLUXO.doDia(db);
    const serie = FLUXO.serie(db, 30);
    const cob   = FLUXO.cobertura(db, config.janela_media);

    let coberturaOntem = null;
    try{
      const o = db.prepare("SELECT cobertura FROM fechamento "+
        "WHERE data=date('now','localtime','-1 day')").get();
      if(o && o.cobertura != null) coberturaOntem = o.cobertura;
    }catch(e){}

    let ajustes30 = 0, ajustesDelta30 = 0, recentes = [];
    try{
      const a = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(delta),0) d FROM ajuste_estoque "+
        "WHERE criado_em >= datetime('now','localtime','-30 days')").get();
      ajustes30 = a.n; ajustesDelta30 = a.d;
      recentes = db.prepare(`SELECT id,codigo,antes,depois,delta,motivo,obs,
          usuario_nome,criado_em, COALESCE(teste,0) teste
        FROM ajuste_estoque ORDER BY id DESC LIMIT 8`).all();
    }catch(e){}

    /* Quando o alvo foi aplicado pela ultima vez. O `plan_route` ja auditava
       cada "aplicar"; a tela nunca mostrou. Sem essa data, um alvo de tres
       semanas atras e visualmente identico a um de hoje. */
    let alvoAplicadoEm = null;
    try{
      const t = db.prepare("SELECT MAX(criado_em) m FROM auditoria "+
        "WHERE categoria='estoque' AND acao='alvo_planejamento'").get();
      if(t && t.m) alvoAplicadoEm = t.m;
    }catch(e){}

    /* ACURACIDADE DO MES e a DIFERENCA aprovada, por motivo (fase 4, §8). O
       valor em R$ so viaja para quem tem `custo.ver` (regra 14 do §13), e o SKU
       sem custo fica NULL e faz do total um piso (regra 4 do §7-B). */
    let acur = null; const difMes = []; let difValor = 0, difSemCusto = 0;
    try{
      acur = INV.acuracidade(db);
      const por = {};
      for(const r of INV.diferencaPorMotivo(db)){
        const k = r.motivo || '(sem motivo)';
        const g = por[k] || (por[k] = { motivo:k, itens:0, pecas:0, valor:0, sem_custo:0 });
        g.itens++; g.pecas += r.pecas;
        if(verCusto){
          const cu = custo[String(r.codigo).toUpperCase()];
          if(cu != null){ g.valor += cu * r.pecas; difValor += cu * r.pecas; }
          else { g.sem_custo++; difSemCusto++; }
        }
      }
      Object.values(por).sort((x, y) => y.pecas - x.pecas).forEach(g => {
        const o = { motivo:g.motivo, itens:g.itens, pecas:g.pecas };
        if(verCusto){ o.valor = g.sem_custo && !g.valor ? null : +g.valor.toFixed(2); o.sem_custo = g.sem_custo; }
        difMes.push(o);
      });
    }catch(e){}

    res.json({
      config,
      resumo: {
        pecas_reservadas: pecasReservadas,
        pecas_em_caixa: pecasEmCaixa, pecas_livres: pecasLivres, pecas_a_conferir: aConferir,
        acuracidade: acur,
        diferenca_mes: difMes,
        ...(verCusto ? { diferenca_valor: +difValor.toFixed(2), diferenca_sem_custo: difSemCusto } : {}),
        skus: lista.length,
        pecas_estoque: pecas,
        skus_falta: skusFalta,
        pecas_precisa: precisaTotal,
        zerados, baixos, ok, excesso, parados, negativos,
        sob_medida: sobMedida,
        alvo_defasados: defasados,
        alvo_aplicaveis: aplicaveis,
        nunca_contados: nuncaContados,
        alvo_aplicado_em: alvoAplicadoEm,
        cobertura_dias: cob.cobertura_dias,
        cobertura_ontem: coberturaOntem,
        dias_cobertura_alvo: config.dias_cobertura,
        media_dia_total: cob.media_dia_total,
        entrou_hoje: hoje.entrou, saiu_hoje: hoje.saiu, variou_hoje: hoje.variou,
        voltou_hoje: hoje.voltou,
        ajustes_30d: ajustes30, ajustes_delta_30d: ajustesDelta30,
        custo_visivel: verCusto,
        /* `sem_custo > 0` faz do total um PISO, e a tela escreve o "≥". A regra
           4 vale para a soma inteira: o valor do estoque com uma linha sem
           preço não é um número menor — é um número que ainda não fechou. */
        ...(verCusto ? {
          valor_estoque: +valorTotal.toFixed(2),
          valor_parado:  +valorParado.toFixed(2),
          sem_custo: semCusto,
          // Regra 17 do §7-B: enquanto a mão de obra for zero, é isto que o número é.
          custo_rotulo: 'custo de material'
        } : {})
      },
      serie, ajustes: recentes, linhas: lista
    });
  });
};
