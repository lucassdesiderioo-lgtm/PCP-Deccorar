/* A PENDENCIA "ETIQUETA DO ML COM CAMPO QUE NAO SE LE"
 * (spec AVISO-ETIQUETA-DIFERENTE, fase 1, 21/12/2026).
 *
 * Dono unico da tabela `etiqueta_falha`. UMA LINHA ABERTA POR CAMPO, e nao uma
 * por etiqueta: o que se decide e "o ML mudou este campo?", e 40 linhas iguais
 * seriam a lista que a equipe aprende a nao ler. Cada PDF que falha no mesmo
 * campo soma na linha aberta.
 *
 * Ela NAO some sozinha: fica ate uma PESSOA de nivel Admin resolver, com
 * motivo — "avisei o suporte do sistema" ou "corrigido" (D3). Depois de
 * "corrigido", o campo que volta a falhar num PDF novo ABRE DE NOVO; depois de
 * "avisei o suporte", o PDF novo soma na linha resolvida e NAO reabre (spec §2
 * item 2: o conserto ja foi pedido, e reabrir a cada PDF ate ele subir seria o
 * numero que nao zera). O MESMO PDF subido outra vez nunca soma nem reabre, em
 * qualquer ordem (a troca de coleta sobe o mesmo PDF de novo, R-SEQ-01): cada
 * PDF que ja contou num campo fica em `etiqueta_falha_pdf`. O PDF se reconhece
 * pelas vendas, a regua da conta que nao fecha, e nao pelos bytes.
 *
 * ⚠️ NADA TRAVA (D6) e nada aqui mexe em lote, estoque ou data.
 */
const crypto = require('crypto');
const CAMPOS = require('./etiqueta_campos');

const RESOLUCAO = {
  suporte:   'avisei o suporte do sistema',
  corrigido: 'corrigido',
};

function criar(db){
  db.exec(`CREATE TABLE IF NOT EXISTS etiqueta_falha (
    id INTEGER PRIMARY KEY AUTOINCREMENT, campo TEXT NOT NULL, exemplos TEXT,
    etiquetas INTEGER DEFAULT 0, pdfs INTEGER DEFAULT 0, ultimo_pdf TEXT, ultimo_hash TEXT,
    visto_em TEXT DEFAULT (datetime('now','localtime')), ultimo_visto_em TEXT,
    resolvida_em TEXT, resolucao TEXT, resolvida_por TEXT, resolvida_por_id INTEGER, motivo TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS etiqueta_falha_pdf (
    campo TEXT NOT NULL, hash TEXT NOT NULL, falha_id INTEGER,
    visto_em TEXT DEFAULT (datetime('now','localtime')), PRIMARY KEY (campo, hash))`);
}

/* O PDF se reconhece pelas vendas dele: o mesmo PDF baixado de novo traz outra
   data de criacao dentro, e os bytes enganariam. */
function hashDoPdf(orders, arquivo){
  const ids = (orders || []).map(o => String(o.packId || o.venda || o.envio || o.nf
    || ((o.codes && o.codes.length) ? 'c:' + o.codes.slice().sort().join('|') : '?')));
  /* ③ REVISAO rodada 2: a etiqueta sem nenhuma chave nem codigo lido (a falha que
     o campo "chave" existe para pegar) daria o mesmo hash em PDFs diferentes, e o
     PDF novo passaria por "o mesmo PDF de novo". Sem nada que o reconheca, o
     arquivo (nome unico por upload) entra: o mesmo PDF subido de novo assim
     soma de novo — melhor que calar uma falha que voltou. */
  if(ids.indexOf('?') >= 0) ids.push('arquivo:' + String(arquivo || ''));
  return crypto.createHash('sha1').update(ids.sort().join(',')).digest('hex');
}

const juntar = (a, b) => {
  const s = [];
  [].concat(a || [], b || []).forEach(t => { if(s.length < 3 && s.indexOf(t) < 0) s.push(t); });
  return s;
};

/* Grava o resumo de um PDF. Devolve quantas pendencias NOVAS abriram. */
function gravar(db, falhas, arquivo, orders){
  if(!falhas || !falhas.length) return 0;
  const hash = hashDoPdf(orders, arquivo);
  const pdf = arquivo ? require('path').basename(arquivo) : null;
  let novas = 0;
  db.transaction(() => {
    for(const f of falhas){
      if(db.prepare('SELECT 1 FROM etiqueta_falha_pdf WHERE campo=? AND hash=?').get(f.campo, hash)) continue; // o mesmo PDF de novo
      const ult = db.prepare('SELECT * FROM etiqueta_falha WHERE campo=? ORDER BY id DESC LIMIT 1').get(f.campo);
      let id;
      if(ult && (!ult.resolvida_em || ult.resolucao === 'suporte')){
        let ex = []; try{ ex = JSON.parse(ult.exemplos || '[]'); }catch(e){}
        db.prepare(`UPDATE etiqueta_falha SET etiquetas=etiquetas+?, pdfs=pdfs+1, ultimo_pdf=?, ultimo_hash=?,
            exemplos=?, ultimo_visto_em=datetime('now','localtime') WHERE id=?`)
          .run(f.n, pdf, hash, JSON.stringify(juntar(f.exemplos, ex)), ult.id);
        id = ult.id;
      } else {
        id = db.prepare(`INSERT INTO etiqueta_falha (campo, exemplos, etiquetas, pdfs, ultimo_pdf, ultimo_hash)
            VALUES (?,?,?,1,?,?)`).run(f.campo, JSON.stringify(f.exemplos || []), f.n, pdf, hash).lastInsertRowid;
        novas++;
      }
      db.prepare('INSERT INTO etiqueta_falha_pdf (campo, hash, falha_id) VALUES (?,?,?)').run(f.campo, hash, id);
    }
  })();
  return novas;
}

function abertas(db){
  return db.prepare(`SELECT id, campo, exemplos, etiquetas, pdfs, ultimo_pdf, visto_em, ultimo_visto_em,
      CAST(julianday(date('now','localtime')) - julianday(date(visto_em)) AS INTEGER) dias
    FROM etiqueta_falha WHERE resolvida_em IS NULL ORDER BY visto_em, id`).all()
    .map(r => {
      let ex = []; try{ ex = JSON.parse(r.exemplos || '[]'); }catch(e){}
      return Object.assign(r, { exemplos: ex, nome: CAMPOS.CAMPOS[r.campo] || r.campo });
    });
}

/* Quantos dos campos deste PDF tem pendencia ABERTA: a 103 so diz "ficou uma
   pendencia" quando ficou (o campo ja tratado com "avisei o suporte" nao reabre). */
function abertasDosCampos(db, campos){
  if(!campos || !campos.length) return 0;
  return db.prepare('SELECT COUNT(*) n FROM etiqueta_falha WHERE resolvida_em IS NULL AND campo IN ('
    + campos.map(() => '?').join(',') + ')').get(...campos).n;
}

/* A central de Pendencias pergunta aqui (#12): a mesma lista que o card desenha. */
function contar(db){
  criar(db);
  const r = db.prepare('SELECT COUNT(*) n, MIN(visto_em) desde FROM etiqueta_falha WHERE resolvida_em IS NULL').get();
  return { n: r.n, desde: r.desde || null };
}

function resolver(db, id, resolucao, motivo, pessoa){
  id = Number(id); motivo = String(motivo || '').trim();
  if(!id) return { status:400, erro:'informe a pendência' };
  if(!RESOLUCAO[resolucao]) return { status:400, erro:'escolha: avisei o suporte do sistema — ou corrigido' };
  if(!motivo) return { status:400, erro:'escreva o motivo — o que foi feito, e com quem' };
  const r = db.prepare('SELECT * FROM etiqueta_falha WHERE id=?').get(id);
  if(!r) return { status:404, erro:'pendência não encontrada. Atualize a lista.' };
  if(r.resolvida_em) return { status:409, erro:'esta pendência já foi resolvida em ' + r.resolvida_em };
  db.prepare(`UPDATE etiqueta_falha SET resolvida_em=datetime('now','localtime'), resolucao=?,
      resolvida_por=?, resolvida_por_id=?, motivo=? WHERE id=?`)
    .run(resolucao, (pessoa && pessoa.nome) || null, (pessoa && pessoa.id) || null, motivo, id);
  return { ok:true, linha:r };
}

module.exports = { criar, gravar, abertas, abertasDosCampos, contar, resolver, RESOLUCAO, hashDoPdf };
