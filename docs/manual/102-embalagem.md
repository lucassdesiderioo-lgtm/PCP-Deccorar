---
tela: 102
titulo: Embalagem
situacao: rascunho
atualizada_em: 2026-12-30
cartoes: R-EMB-01, R-EMB-02, R-EMB-03, R-EMB-04, R-EMB-05, R-EMB-06, R-EMB-07, R-EMB-08, R-EMB-09, R-EMB-10, R-EST-02, R-EST-05, R-KIT-03, R-TEM-01, R-EMB-11, R-EMB-12, R-EMB-13, R-BAN-01, R-BAN-03, R-BAN-04
parametros: kit_codigo = Código do kit de instalação, emb_minimo_seg = Tempo mínimo da embalagem (segundos)
---

## Para que serve

## Onde entra no fluxo

## Botões e ações

## O que a tela mostra

## Por que a tela faz isso

## Perguntas frequentes

## Mudanças
- 21/11/2026 — ficha criada em rascunho
- 21/11/2026 — A persiana só embala se veio da Revisão: sem ela esperando na fila, o bipe final é recusado e nada é gravado; a peça volta para a Revisão. Kit, acessório e sob medida embalam como antes.
- 21/11/2026 — O bipe que fecha a embalagem antes do tempo mínimo da embalagem (contado desde o primeiro bipe) é recusado, nada é gravado e a embalagem continua aberta na tela.
- 21/11/2026 — Entrou o botão "Cancelar embalagem": zera a embalagem em andamento sem gravar nada; a persiana continua aguardando embalagem.
- 21/11/2026 — Ao terminar a peça, o aviso mostra o seu tempo ao lado da sua média (a mediana das suas peças recentes daquele SKU), com "Parabéns!" ou "Você pode melhorar". Só você vê o seu.
- 22/11/2026 — O tempo ao lado da sua média está no ar na bancada desde 21/11/2026.
- 22/11/2026 — Entrou o botão "Peça com defeito", só para persiana e com a embalagem aberta: escolhe-se o motivo e a peça volta para a Revisão; nada é embalado e nada entra no estoque.
- 23/11/2026 — A peça que abate a ordem do dia na embalagem é a que a Revisão marcou como venda de hoje; desde hoje é o sistema que decide isso na Revisão, e não mais a cor escolhida lá.
- 23/11/2026 — A lista virou quatro blocos, nesta ordem: vermelho (do dia: a peça que destrava uma venda de hoje parada na Etiqueta de Venda), âmbar (pedido de hoje), azul (reposição) e roxo (devolução). No vermelho, primeiro o que tem mais vendas paradas; a barra diz quantas vendas de hoje já têm peça.
- 23/11/2026 — Bipou uma peça que não é do dia com peça do dia esperando: aparece o aviso, e o próximo bipe decide — o kit segue com esta (fica registrado), o SKU do dia troca. Nunca trava.
- 23/11/2026 — A peça fica reservada para quem está embalando, do primeiro bipe ao fim: os outros veem "sendo embalada por", e a reserva solta em 5 minutos sem bipe. A peça com defeito marcada é a reservada.
- 24/11/2026 — A lista em quatro blocos, o aviso do bipe fora da prioridade e a peça reservada para quem embala estão no ar na bancada.
- 24/11/2026 — O cartão do bloco vermelho mostra só o que embalar: o número grande é "para embalar", sem o que já está no estoque nem o que ainda está na produção. O produto do dia sem peça para embalar sai do vermelho, e a peça a mais vai para a Reposição. O topo diz quantas peças do dia faltam embalar.
- 24/11/2026 — Quando todas as peças de um produto do dia estão com outra pessoa, ele não aparece na lista, e o bipe dele diz quem está com a peça.
- 24/11/2026 — Quando a peça que estava com outra pessoa volta a ficar livre, a tela não a anuncia mais como peça nova da Revisão.
- 24/11/2026 — O tempo mínimo da peça passou a se mudar pela tela 906 Parâmetros, por quem é nível Admin. O número de hoje continua o mesmo.
- 25/11/2026 — aceita a etiqueta de SKU em série no lugar do SKU
- 26/11/2026 — O bloco vermelho "Do dia" passou a ter também as vendas da próxima saída (o próximo dia de coleta) cujo PDF já subiu, sempre atrás das de hoje; o cartão e o topo dizem quantas são de amanhã.
- 18/12/2026 — O bloco vermelho "Do dia" passou a vir em grupos, na mesma ordem em que a Etiqueta de Venda imprime: a venda atrasada, cada coleta de hoje pelo horário de início (a que passou fica no lugar, com o selo; a da vez vem marcada), a coleta sem horário marcado, a agência e, por último, a próxima saída. O produto aparece na coleta para a qual há peça a embalar, e pode aparecer em duas. O topo diz quantas peças faltam para o grupo de cima. A coleta cuja janela já passou continua no lugar dela, com o selo "a janela passou".
- 18/12/2026 — Os grupos por coleta estão no ar. Se a tela ainda mostrar a lista antiga, recarregue o tablet.
- 18/12/2026 — O campo do bipe aparece no alto da tela ("bipe aqui"), como na Revisão e na Etiqueta de Venda. Ele ficava escondido, e no iPad a embalagem não começava pelo bipe do leitor; no computador, sim. O leitor que termina o código com Tab também funciona.
- 26/11/2026 — A regra da prioridade da embalagem passou a se chamar "o que destrava a venda do dia": hoje e a próxima saída.
- 28/12/2026 — A tela ficou com dois lados, como a da Revisão: à esquerda o bipe e a peça que você está embalando, à direita a lista, que agora começa no alto. Cada produto é um cartão com a medida em letra grande. O lado do bipe fica parado enquanto a lista rola, e o total de embaladas do dia foi para o alto da tela. Com o tablet em pé, a lista fica embaixo do bipe: use o tablet deitado.
- 29/12/2026 — A persiana com etiqueta numerada só embala pela etiqueta dela e só se ela mesma foi revisada; comece e termine pela mesma etiqueta. O SKU comum vale para a peça antiga, sem número. A peça com defeito que volta é a que você bipou.
- 29/12/2026 — Entrou o botão "Conferir a bancada": bipe o que está na mesa (a peça sem número se conta nos botões); o que não for achado, o Supervisor tira da lista. O estoque não muda.
- 29/12/2026 — Na conferência da bancada, o "Terminei de bipar" guarda o que faltou, mesmo que as outras peças sejam embaladas antes de o Supervisor confirmar.
- 29/12/2026 — Se o tablet disser que a tela está desatualizada, recarregue a página: é a versão antiga, que não sabe qual persiana está na mão.
- 29/12/2026 — A peça com etiqueta numerada é reservada exatamente ela; a ordem de escolha vale só para a peça sem número.
- 29/12/2026 — Conferir a bancada e a etiqueta numerada estão no ar. Se a tela ainda for a antiga, recarregue o tablet.
- 29/12/2026 — A atrasada do vermelho é a mesma da Etiqueta de Venda: a venda de uma coleta que já passou, mesmo sem data de despacho, aparece no grupo das atrasadas; a venda marcada numa coleta de hoje fica no grupo dessa coleta.
- 29/12/2026 — O título do grupo das atrasadas diz "a saída já passou", porque ali também entra a venda sem data de despacho.
- 29/12/2026 — No ar: as atrasadas da lista são as mesmas da Etiqueta de Venda.
- 30/12/2026 — O botão "Conferir a bancada" virou "Contar a bancada": aparecem todos os SKUs de persiana e você digita quantas há na mesa esperando embalar. O que não bater vai para outra pessoa aprovar; aprovada, a peça a menos sai da lista e a peça a mais entra. O estoque não muda.
- 30/12/2026 — Na contagem da mesa, a peça que alguém está embalando conta junto. Se um SKU mexeu durante a contagem, só ele se reconta; o resto segue para a aprovação.
- 30/12/2026 — A contagem da mesa ainda não foi usada na fábrica: confira a lista desta tela com a mesa depois da primeira aprovação.
- 30/12/2026 — A contagem da mesa da Embalagem está no ar.
- 30/12/2026 — O bloco roxo "Devolução" saiu. A peça que veio de devolução aparece na Reposição, somada às outras do mesmo produto, e o cartão diz quantas são de devolução. Embala-se do mesmo jeito.
- 30/12/2026 — A devolução dentro da Reposição está no ar.
- 30/12/2026 — A faixa do topo diz qual bloco embalar olhando onde tem peça: antes mandava para o bloco 2 mesmo com ele vazio. E o "EMBALANDO AGORA" acende num cartão só, o de cima, quando o produto está em dois blocos.
- 30/12/2026 — Com etiqueta numerada, o "EMBALANDO AGORA" acende no bloco da persiana bipada, que pode ser a Reposição e não o cartão de cima.
