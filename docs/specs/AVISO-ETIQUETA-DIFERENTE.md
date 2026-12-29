# AVISO-ETIQUETA-DIFERENTE — o sistema avisa quando a etiqueta do ML muda

> **STATUS (29/12/2026): APROVADA; FASE 1 NO AR desde 29/12/2026 (PR #413).** O dono
> aprovou D1 a D6 como recomendado (linha em `docs/DECISOES.md`). A fase 2 (a
> "linha nova nunca vista") espera algumas semanas da fase 1 no ar.
> `NOVIDADE` · risco 🟡 (aviso e pendência; não mexe em estoque, etiqueta nem
> saldo).
>
> **O que a construção decidiu** (dentro do que o dono aprovou):
> - `etiqueta_campos.js` é o dono único de "que campo desta etiqueta não se
>   leu"; `etiqueta_falha_dominio.js` é o dono da pendência (tabela
>   `etiqueta_falha`, uma linha aberta por campo).
> - a etiqueta "Etiqueta válida para envíos" **sem cidade não conta**: ela não
>   tem endereço por formato, e avisar todo dia seria a #6;
> - o exemplo que vai para a pendência é **só o texto da linha do despacho** ou
>   uma frase fixa: nome e cidade de cliente nunca entram;
> - **o mesmo PDF subido de novo nunca soma nem reabre**, em qualquer ordem (o PDF
>   se reconhece pelas vendas, a régua da conta que não fecha); a falha que volta
>   num PDF **novo** reabre **depois de "corrigido"**, e depois de "avisei o
>   suporte" só soma, sem reabrir (§2 item 2);
> - a etiqueta sem "NF:" cuja nota da página seguinte a R-CONF-07 recusou não
>   conta como falha de NF (a nota está lá, e a caixa já fica retida);
> - o upload entra na `VIGIA`: a caixinha "Abrir em Pendências" aparece;
> - a pendência é da medida padrão: conta também no quadro Pendências da TV e na
>   linha da 201 (a régua D14 de sempre);
> - o teste troca o mês por um inventado ("12/xyz"), e não usa o "dec": desde o
>   PR #411 o "dec" se lê, e não acusaria nada;
> - a etiqueta sem chave nem código lido reconhece o PDF pelo arquivo (o mesmo
>   PDF subido de novo assim soma outra vez — melhor que calar a falha que voltou).
> - resolver é de **nível Admin**, sem chave nova (D3), com "avisei o suporte do
>   sistema" ou "corrigido", e motivo obrigatório;
> - os 7 PDFs reais do caderno de casos dão **zero** falhas (nenhum alarme falso).

## 1. O problema

Em 01/12/2026 o Mercado Livre passou a escrever o mês do "Despachar:" em
inglês (`segunda 21/dec`). O sistema só conhecia `dez`, e **a data de despacho
de toda venda de dezembro entrou vazia** — 1.796 vendas em 20 dias (de 01 a 21/12). A coleta e a
agência continuaram certas, a etiqueta saiu, ninguém foi travado, e **nada na
tela acusou**. Só se descobriu em 21/12, investigando outra coisa (a diferença
de 17 no topo da 201). O dono: *"coloque para o sistema nos avisar quando tiver
algo de diferente na etiqueta de venda, assim não perdemos tempo igual hoje,
vendo o problema 20 dias depois"*.

Não foi a primeira vez: a etiqueta "Etiqueta válida para envíos" (NF 9124,
04/11), a etiqueta só com "Envio:" (12/11) e o Pack ID acima do SKU (29/10)
também chegaram sem aviso. A diferença é que essas **retinham** a caixa (alguém
via em Pendências); a data vazia **não retém nada** — é o pior modo de falhar
(§18 do CLAUDE.md: "nada acusa uma regra inerte").

## 2. A ideia

No upload do PDF (103), o leitor já sabe, etiqueta a etiqueta, o que conseguiu
ler. Ele passa a **contar o que NÃO conseguiu ler** de cada campo que a
etiqueta sempre trouxe, e quando um campo falha o sistema:

1. **avisa na hora**, no resultado do upload na 103, em vermelho:
   *"Em 40 de 40 etiquetas não consegui ler a data de despacho. O que está
   escrito: 'segunda 21/dec'. A etiqueta do Mercado Livre pode ter mudado."*;
2. **abre uma pendência** na 204 ("Etiqueta do ML com campo que não se lê"),
   **uma por tipo de falha**, e não uma por etiqueta, com o texto cru que o ML
   escreveu e quantas etiquetas desde quando. Ela **não some sozinha**: fica até
   uma pessoa marcar *"avisei o suporte do sistema"* ou *"corrigido"*, com
   motivo — e volta a abrir se a falha continuar depois de "corrigido";
3. aparece na **bolinha do ☰ Menu** de quem resolve (como toda pendência).

**Nada trava.** A etiqueta sai como sai hoje: travar no caso normal ensina a
contornar (#6).

### Os campos vigiados (D1)

| Campo | "Não leu" é | Hoje retém? |
|---|---|---|
| Data de despacho | tem "Despachar:" e a data não se lê | **não** ← o caso de dezembro |
| Modalidade (coleta/agência) | formato desconhecido | sim (Bloqueados) |
| NF | etiqueta sem NF e sem nota ligada | não |
| Comprador | "(sem nome)" | não |
| Cidade | vazia | não |
| Pack / Venda / Envio | nenhum dos três | não vira volume (conta do PDF) |
| Linha de texto nova que nunca apareceu (ex.: "Etiqueta válida para envíos") | — | não |

A última linha é a mais ambiciosa: guardar as "linhas-modelo" da etiqueta (sem
dado de cliente) e avisar quando aparece uma linha de um formato nunca visto.
Pega mudança que ainda não quebrou nada. Pode dar alarme falso no começo.

## 3. Decisões do dono

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | Quais campos vigiar? | os seis primeiros da tabela; a "linha nova" fica para uma fase 2 |
| D2 | Onde aparece? | 103 na hora **e** pendência na 204 com a bolinha |
| D3 | Quem resolve a pendência? | quem é nível Admin (é decisão de chamar o suporte do sistema) |
| D4 | A partir de quantas etiquetas avisa? | **uma** já avisa na 103; a pendência abre com 1 também (é rara) |
| D5 | Avisar fora do sistema (WhatsApp/e-mail)? | não agora: não existe envio de mensagem no sistema |
| D6 | Travar a impressão quando a data não se lê? | **não** (#6); só avisar |

## 4. Onde mora

| Tela/função | Módulo | Bloco | Número | Liga-se a |
|---|---|---|---|---|
| Aviso no resultado do upload | Expedição | Mercado Livre | 103 (já existe) | upload do PDF |
| Linha nova na central de Pendências | Expedição | Comum | 204 (já existe) | 103, ☰ Menu |

Nenhuma tela nova. Nenhum módulo inaugurado.

## 5. Alçada

| Tela | Nível | Setor sugerido |
|---|---|---|
| nenhuma nova | — | — |

| Ação (permissão) | Nível | Tela | Sensível? |
|---|---|---|---|
| resolver a pendência da etiqueta (D3) — pode ser a chave de Admin que já decide Bloqueados, sem chave nova | Admin | 204 | não |

Setores novos: nenhum. Quem recebe: só o Admin Geral até o dono marcar.

## 6. Fases

1. Contar o que não se leu por campo no `parse.js` (o leitor já tem tudo), o
   aviso na 103 e a pendência na 204, com o teste (o PDF de dezembro com "dec"
   tem que abrir a pendência; um PDF normal não).
2. A "linha nova nunca vista" (D1), depois de algumas semanas da fase 1.
