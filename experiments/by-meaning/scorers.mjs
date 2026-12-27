// Ways to judge whether two sentences say the same. Each scorer takes [line, option] pairs and gives a number for each, higher is closer.
// Models are read from a folder outside the repository (see README.md): MODELS=<folder with node_modules and models/>.
import { createRequire } from 'node:module'; import { existsSync, readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const home = process.env.MODELS ?? '/tmp/nli', need = createRequire(home + '/x.js'); let hf;
const lib = async () => { if (!hf) { hf = await import(pathToFileURL(home + '/node_modules/@huggingface/transformers/dist/transformers.node.mjs')); hf.env.allowRemoteModels = false; hf.env.localModelPath = home + '/models/'; } return hf; };
const dot = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return s / Math.sqrt(x * y || 1); };
/* Sentence vectors: close in meaning means close together. */
export async function vectors(name = 'Xenova/all-MiniLM-L6-v2') {
  const { pipeline } = await lib(), run = await pipeline('feature-extraction', name, { dtype: 'q8' }), kept = new Map();
  const of = async s => { if (!kept.has(s)) kept.set(s, (await run(s, { pooling: 'mean', normalize: true })).data); return kept.get(s); };
  return async pairs => { const out = []; for (const [a, b] of pairs) out.push(dot(await of(a), await of(b))); return out; };
}
/* Word vectors only, a plain table and no network to run (model2vec). */
export async function words(name = 'minishlab/potion-base-8M') {
  const { PreTrainedTokenizer } = await lib(), dir = `${home}/models/${name}/`, tok = new PreTrainedTokenizer(JSON.parse(readFileSync(dir + 'tokenizer.json')), {}), b = readFileSync(dir + 'model.safetensors'), n = Number(b.readBigUInt64LE(0)), head = JSON.parse(b.subarray(8, 8 + n)), e = head.embeddings, [, d] = e.shape, all = new Float32Array(b.buffer.slice(b.byteOffset + 8 + n + e.data_offsets[0], b.byteOffset + 8 + n + e.data_offsets[1]));
  const of = s => { const v = new Float32Array(d); for (const t of tok.encode(s, { add_special_tokens: false })) for (let i = 0; i < d; i++) v[i] += all[t * d + i]; return v; };
  return async pairs => pairs.map(([a, c]) => dot(of(a), of(c)));
}
/* Does each sentence follow from the other? The weaker of the two directions counts. */
export async function follows(name = 'Xenova/nli-deberta-v3-xsmall') {
  const { AutoTokenizer, AutoModelForSequenceClassification } = await lib(), tok = await AutoTokenizer.from_pretrained(name), model = await AutoModelForSequenceClassification.from_pretrained(name, { dtype: 'q8' }), label = Object.entries(model.config.id2label), yes = +(label.find(([, l]) => /^entail/i.test(l)) ?? label[0])[0], one = label.length === 1;
  const go = async (as, bs) => { const r = await model(tok(as, { text_pair: bs, padding: true, truncation: true })), w = r.logits.dims[1], out = []; for (let i = 0; i < as.length; i++) { const l = [...r.logits.data.slice(i * w, i * w + w)], m = Math.max(...l), e = l.map(x => Math.exp(x - m)); out.push(one ? 1 / (1 + Math.exp(-l[0])) : e[yes] / e.reduce((x, y) => x + y)); } return out; };
  return async pairs => { const out = []; for (let i = 0; i < pairs.length; i += 8) { const p = pairs.slice(i, i + 8), a = p.map(x => x[0]), b = p.map(x => x[1]), f = await go(a, b), g = await go(b, a); f.forEach((x, j) => out.push(Math.min(x, g[j]))); } return out; };
}
/* WordNet, a dictionary of synonyms: 1 if every word that differs has a synonym on the other side. Phrases such as "pick up" count as one. */
export async function dictionary() {
  const dir = need('wordnet-db').path, table = new Map(); for (const pos of ['verb', 'adj', 'noun']) for (const l of readFileSync(`${dir}/index.${pos}`, 'utf8').split('\n')) { if (!l || l[0] === ' ') continue; const f = l.trim().split(' '), n = +f[2]; table.set(f[0], [...(table.get(f[0]) ?? []), ...f.slice(-n).map(x => pos + x)]); }
  const past = new Map(Object.entries({ took: 'take', got: 'get', ran: 'run', let: 'let', left: 'leave', gave: 'give', went: 'go', found: 'find', lost: 'lose', made: 'make', threw: 'throw', sold: 'sell', ate: 'eat', bought: 'buy', came: 'come', laid: 'lay' })); for (const pos of ['verb', 'adj', 'noun']) for (const l of existsSync(`${dir}/${pos}.exc`) ? readFileSync(`${dir}/${pos}.exc`, 'utf8').split('\n') : []) { const [a, b] = l.split(' '); if (b) past.set(a, b); }
  const base = w => [...new Set([w, past.get(w), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/(.)\1ed$/, '$1'), w.replace(/ied$/, 'y'), w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ier$/, 'y'), w.replace(/er$/, ''), w.replace(/er$/, 'e')].filter(Boolean))];
  const sense = ws => { const out = new Set(); for (const b of base(ws[0])) for (const id of table.get([b, ...ws.slice(1)].join('_')) ?? []) out.add(id); return out; };
  return async pairs => pairs.map(([a, b]) => { const x = a.toLowerCase().match(/[a-z]+/g), y = b.toLowerCase().match(/[a-z]+/g), dx = x.filter(w => !y.includes(w)), dy = y.filter(w => !x.includes(w)), parts = w => { const c = w.filter(q => !['to', 'of', 'the', 'is', 'that'].includes(q)); return c.length ? c : w; }, p = parts(dx), q = parts(dy);
    const only = s => s.match(/[a-z]+/g).filter(w => y.includes(w) && x.includes(w)).join(); if (only(a.toLowerCase()) !== only(b.toLowerCase())) return 0; const s = sense(p.length ? p : ['']), t = sense(q.length ? q : ['']); return [...s].some(i => t.has(i)) ? 1 : 0; });
}
