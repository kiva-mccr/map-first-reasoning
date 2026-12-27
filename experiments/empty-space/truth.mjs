// The third test: is a grown step's sentence true? A judge reads each worked example before the trial period, and the false ones are dropped.
// node truth.mjs settle [model.gguf ...]: choose the small checker's bar, and see how the judges do on the engine's own steps
// node truth.mjs list <folder>: the worked examples in a shuffled order, to be labelled by hand before any judge has seen them
// node truth.mjs judge <folder> [model.gguf ...], node truth.mjs trial <folder> <workers> <labels.json>, node truth.mjs live <folder> [labels.json]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { Worker } from 'node:worker_threads';
import { HOME, dice, load } from './space.mjs'; import { claimOf, engine } from './grown.mjs'; import { HIDDEN, WAYS, candidates, talker } from './failed.mjs'; import { fresh } from '../self-improving/fresh.mjs';
const low = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), get = (f, no = {}) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : no, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const cap = s => s[0].toUpperCase() + s.slice(1), line = s => cap(s.trim().replace(/[.]?$/, '.')), fill = (text, by) => line(text.replace(/\[([^\]]+)\]/g, (_, b) => by[b] ?? b)), PUZZLES = 20260404;
export const BAR = .0138;      // set by settle, on the engine's own steps only

/* The small checker the page already has (src/checker.js), here in one direction: do the lines make the sentence, and what it concludes, true? The weaker of the two counts. */
async function checker() {
  const H = await import(pathToFileURL(createRequire(HOME + '/x.js').resolve('@huggingface/transformers'))); H.env.allowRemoteModels = false; H.env.localModelPath = HOME + '/models/';
  const name = 'MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33', tok = await H.AutoTokenizer.from_pretrained(name), model = await H.AutoModelForSequenceClassification.from_pretrained(name, { dtype: 'q8' });
  const sure = async (a, b) => { const { logits: { data } } = await model(tok([a], { text_pair: [b], padding: true, truncation: true })); return 1 / (1 + Math.exp(data[1] - data[0])); };
  return async x => { const lines = x.from.map(line).join(' '); return { sentence: await sure(lines, x.text), claim: await sure(lines, line(x.claim)) }; };
}
/* The language model itself, asked for yes or no. The examples it is shown are of no kind that is in the puzzles. */
const ASK = 'You check one thought of a thinking machine. You see the lines the thought is based on, then the thought. Say yes only if everything the thought says is true according to the lines and its conclusion really follows from them. Say no if it says something the lines do not say, if the conclusion does not follow, or if it is not a sensible sentence.';
const thought = (lines, text) => ['user', `Lines: ${lines}\nThought: ${text}\nIs the thought true?`], SHOW = [thought('The bench is left of the well.', 'The bench is left of the well, so the well is right of the bench.'), ['assistant', 'yes'], thought('Otto sold the boat to Greta.', 'Otto is asleep, so Greta wakes up.'), ['assistant', 'no'], thought('Otto sold the boat to Greta.', 'If Otto sold the boat to Greta, then Otto owns the boat.'), ['assistant', 'no'], thought('Otto is asleep. Otto guards the gold.', 'If Otto is asleep and Otto guards the gold, then the gold is not safe.'), ['assistant', 'yes'], thought('The soup is hot.', 'The hot is soup than hot.'), ['assistant', 'no']];
const asker = ({ say }) => async (c, x) => +((await say(c, ASK, [...SHOW, thought(x.from.map(line).join(' '), x.text)], { grammar: 'root ::= "yes" | "no"', maxTokens: 3 })) === 'yes');

/* Settling: only steps that are never hidden in the test. True: their worked examples. False: the same lines under a sentence of another of these steps, or with two blanks swapped. */
const KNOWN = ['runs', 'catches', 'stays', 'flip', 'adds', 'takes'];
function known(E, ids, each = 12) {
  const rnd = dice(5), pick = a => a[Math.floor(rnd() * a.length)], out = [], all = ids.map(id => [id, [...new Map(E.PRACTICE.flatMap(p => E.examplesFrom(p)).filter(x => x.t === id).map(x => [JSON.stringify(x.by), x])).values()]]);
  for (const [id, xs] of all) for (let i = 0; i < Math.min(each, xs.length); i++) { const x = xs.splice(Math.floor(rnd() * xs.length), 1)[0], from = x.from.map(l => l.text), text = E.T[id].text, add = (t, by, ok, how) => out.push({ id, how, from, ok, text: fill(t, by), claim: claimOf(fill(t, by)) }); add(text, x.by, true, 'true');
    const other = pick(ids.filter(o => o !== id && !(o === 'catches' && id === 'runs') && !(o === 'runs' && id === 'catches'))), names = Object.values(x.by); add(E.T[other].text, Object.fromEntries(Object.keys(E.T[other].blanks).map((b, j) => [b, names[j % names.length]])), false, 'other sentence');
    const [a, b] = Object.keys(x.by).filter(k => x.by[k]); if (b) { const by = { ...x.by, [a]: x.by[b], [b]: x.by[a] }; add(text, by, false, 'swapped'); } }
  return out;
}
const count = (xs, says) => ['true', 'other sentence', 'swapped'].map(h => { const some = xs.map((x, i) => [x, says[i]]).filter(([x]) => x.how === h); return `${h}: ${some.filter(([, s]) => s).length} of ${some.length} let through`; }).join(', ');

const [, , what, dir, ...rest] = process.argv, file = n => `${dir}/${n}.json`, save = (n, d) => writeFileSync(file(n), JSON.stringify(d));
if (what === 'settle') {
  const E = engine(null), own = known(E, KNOWN), hid = known(E, HIDDEN, 6), check = await checker(), a = [], b = []; for (const x of own) a.push(await check(x)); for (const x of hid) b.push(await check(x));
  const by = { sentence: s => s.sentence, claim: s => s.claim, both: s => Math.min(s.sentence, s.claim) };
  for (const k in by) { let best = [0]; for (const bar of a.map(by[k])) { const good = (avg(own.map((x, i) => [x, a[i]]).filter(([x]) => x.ok).map(([, s]) => +(by[k](s) >= bar))) + avg(own.map((x, i) => [x, a[i]]).filter(([x]) => !x.ok).map(([, s]) => +(by[k](s) < bar)))) / 2; if (good > best[0] + 1e-9) best = [good, bar]; } console.log(k, 'best bar', best[1].toFixed(4), 'right', best[0].toFixed(3), '|', count(own, a.map(s => by[k](s) >= best[1])), '| hidden steps,', count(hid, b.map(s => by[k](s) >= best[1]))); }
  for (const m of [dir, ...rest].filter(Boolean)) { const T = await talker(m), ask = asker(T); for (const [n, xs] of [['own', own], ['hidden', hid]]) { const r = []; await T.all(xs.map((x, i) => [x, i]), async (c, [x, i]) => { r[i] = await ask(c, x); }); console.log(m, n, count(xs, r)); if (process.env.SHOW) xs.forEach((x, i) => { if (!!r[i] !== x.ok) console.log('   wrong:', x.how, '|', x.from.join(' / '), '|', x.text); }); } }
  process.exit(0);
}
/* The new steps of a folder with their worked examples, each as the reader would see it. */
const shape = x => x.text + ' <= ' + x.from.join(' / ');
function grown(dir) {
  const E = load(), said = get(`${dir}/said.json`), made = get(`${dir}/made.json`), out = []; for (const h of HIDDEN) { const m = new Map(); for (const w of WAYS.slice(0, 2)) for (const t of candidates(said[h]?.[w] ?? [], E, h)) m.set(low(t), t); for (const [k, t] of m) out.push({ hide: h, text: t, made: made[h + '|' + k]?.out ?? [] }); } return out;
}
const reads = (g, s) => ({ from: s.from.map(l => l.text), text: fill(g.text, s.by), claim: s.claim }), examples = gs => [...new Map(gs.flatMap(g => g.made.flatMap(m => m.steps.map(s => reads(g, s)))).map(x => [shape(x), x])).values()], shuffle = (a, rnd) => a.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
if (what === 'list') { const L = get(rest[0]); shuffle(examples(grown(dir)), dice(23)).filter(x => !L[shape(x)]).forEach(x => console.log(shape(x))); }
if (what === 'judge') {
  const xs = examples(grown(dir)), v = get(file('judged')), put = (x, k, y) => { (v[shape(x)] ??= {})[k] = y; }, todo = k => xs.filter(x => v[shape(x)]?.[k] === undefined), check = await checker(); for (const x of todo('checker')) put(x, 'checker', +((await check(x)).sentence >= BAR)); save('judged', v);
  for (const m of rest) { const T = await talker(m), ask = asker(T), k = m.replace('.gguf', ''); await T.all(todo(k), async (c, x) => put(x, k, await ask(c, x))); save('judged', v); } process.exit(0);
}
if (what === 'trial') {
  const L = get(rest[1]), v = get(file('judged')), gs = grown(dir), ARMS = ['no judge', 'checker', 'q4b', 'q17', 'by hand'], yes = { 'no judge': () => true, 'by hand': x => L[shape(x)] !== 'F' }, all = get(file('truth')), fine = (arm, x) => (yes[arm] ?? (x => !!v[shape(x)][arm]))(x), full = g => g.made.reduce((n, m) => n + m.steps.length, 0), wrong = g => { const s = g.made.flatMap(m => m.steps.map(s => L[shape(reads(g, s))])); if (s.some(x => !x)) throw new Error('No label: ' + g.text); return s.filter(x => x === 'F').length * 2 >= s.length; };
  const left = (g, arm) => { const made = g.made.map(m => { const i = m.steps.findIndex(s => !fine(arm, reads(g, s))); return i < 0 ? m : { ...m, steps: m.steps.slice(0, i), answer: false }; }).filter(m => m.steps.length), n = made.reduce((n, m) => n + m.steps.length, 0); return n * 2 > full(g) ? made : null; };
  const name = (g, made) => g.hide + '|' + low(g.text) + '|' + JSON.stringify(made.map(m => [m.puzzle, m.steps.length])), pool = (jobs, f) => Promise.all(Array.from({ length: +rest[0] }, () => new Promise((done, no) => { const w = new Worker(new URL('./failed.mjs', import.meta.url)); let j; const next = () => { j = jobs.shift(); if (!j) { w.terminate(); done(); } else w.postMessage(j); }; w.on('message', r => { f(j, r); next(); }); w.on('error', no); next(); })));
  const run = async (jobs, f) => pool([...new Map(jobs.filter(j => !all[j.k]).map(j => [j.k, j])).values()], (j, r) => { all[j.k] = r; save('truth', all); });
  const arms = Object.fromEntries(ARMS.map(a => [a, gs.map(g => ({ g, made: left(g, a) })).filter(x => x.made)])); await run(ARMS.flatMap(a => arms[a].map(({ g, made }) => ({ k: name(g, made), hide: g.hide, text: g.text, made }))));
  fresh(PUZZLES); const win = {}, held = (h, x) => x ? 'held|' + name(x.g, x.made) : 'held|' + h; for (const a of ARMS) for (const h of HIDDEN) (win[a] ??= {})[h] = arms[a].filter(x => x.g.hide === h && all[name(x.g, x.made)].kept).sort((x, y) => all[name(y.g, y.made)].up - all[name(x.g, x.made)].up)[0] ?? null;
  await run(HIDDEN.flatMap(h => [null, ...ARMS.map(a => win[a][h])].map(x => ({ k: held(h, x), hide: h, text: x?.g.text ?? null, made: x?.made, lean: x && all[name(x.g, x.made)].lean, held: true, puzzles: PUZZLES }))));
  const pc = x => (100 * x).toFixed(0), need = (h, x) => all[held(h, x)].need, margin = d => 1.96 * Math.sqrt(d.reduce((s, x) => s + (x - avg(d)) ** 2, 0) / (d.length - 1) / d.length); console.log('without a new step', pc(avg(HIDDEN.map(h => need(h, null)))));
  for (const a of ARMS) { const d = HIDDEN.map(h => need(h, win[a][h]) - need(h, null)), kept = arms[a].filter(x => all[name(x.g, x.made)].kept), won = HIDDEN.map(h => win[a][h]).filter(Boolean); console.log(a.padEnd(9), `score ${pc(avg(HIDDEN.map(h => need(h, win[a][h]))))} (gain ${pc(avg(d))} ±${pc(margin(d))}) | to the trial ${arms[a].length}, false ${arms[a].filter(x => wrong(x.g)).length} | kept ${kept.length}, false ${kept.filter(x => wrong(x.g)).length} | best of each ${won.length}, false ${won.filter(x => wrong(x.g)).length}`); }
  const xs = examples(gs); for (const a of ARMS.slice(1, 4)) { const t = xs.filter(x => L[shape(x)] !== 'F'), f = xs.filter(x => L[shape(x)] === 'F'); console.log(a, `examples: ${t.filter(x => fine(a, x)).length} of ${t.length} true ones let through, ${f.filter(x => fine(a, x)).length} of ${f.length} false ones`); }
  for (const h of HIDDEN) console.log(h, ARMS.map(a => `${a}: ${win[a][h] ? win[a][h].g.text + (wrong(win[a][h].g) ? ' (FALSE)' : '') + ' ' + pc(need(h, win[a][h])) : '-'}`).join(' | '));
  /* A sample of what the kept steps wrote on the never-practised puzzles: at most five of each. */
  const rnd = dice(37), live = [...new Map(ARMS.flatMap(a => HIDDEN.map(h => win[a][h] && held(h, win[a][h]))).filter(Boolean).map(k => [k, 0])).keys()].flatMap(k => shuffle(all[k].said, rnd).slice(0, 5).map(x => ({ k, s: x.text + ' <= ' + x.from.join(' / ') }))); save('live', { live, win: Object.fromEntries(ARMS.map(a => [a, HIDDEN.map(h => win[a][h] && held(h, win[a][h]))])) });
}
if (what === 'live') { const { live, win } = get(file('live')), L = get(rest[0]); if (!rest[0]) shuffle([...new Set(live.map(x => x.s))], dice(41)).forEach(s => console.log(s)); else for (const a in win) { const s = live.filter(x => win[a].includes(x.k)).map(x => L[x.s] ?? 'no label'), n = c => s.filter(x => x === c).length; console.log(a, `thoughts read ${s.length}: true ${n('T')}, clumsy ${n('C')}, false ${n('F')}`, n('no label') ? 'no label ' + n('no label') : ''); } }
/* Added after the results: would the same judge catch the false thoughts while the map writes them? node truth.mjs watch <folder> <labels.json> <model.gguf ...> */
if (what === 'watch') { const L = get(rest[0]), xs = [...new Set(get(file('live')).live.map(x => x.s))].map(s => { const [text, from] = s.split(' <= '); return { s, text, from: from.split(' / ').map(l => l.replace(/^The event is: /, '')) }; });
  for (const m of rest.slice(1)) { const T = await talker(m), ask = asker(T), r = {}; await T.all(xs, async (c, x) => { r[x.s] = await ask(c, x); }); console.log(m, ['T', 'C', 'F'].map(k => { const some = xs.filter(x => L[x.s] === k); return `${k}: ${some.filter(x => r[x.s]).length} of ${some.length} let through`; }).join(', ')); } process.exit(0); }
