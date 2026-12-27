// How small can a good map get before it gets worse? Links are closed, a few at a time, and right answers always come first.
// node slim.mjs <fresh maps> [saved map files with the hormone setting they were raised with, like map.json=all]
// Three ways of choosing what to close: least used first, by luck, and by luck or least used with a judge that undoes a cut that costs answers.
// The judge sees practised puzzles, or practised ones and never-practised ones. Scores come from a third set nobody chose by.
import { readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { read } from '../../parts.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';

const E = new Function(read('src/engine.js') + '\nreturn { newMap, loadMap, runPass, solve, isRight, chance, shuffled, PRACTICE, HARDER };')();
const FAR = fresh(5551), GATE = fresh(8123);
const sets = { practised: E.PRACTICE, stories: FAR.filter(p => p.held === 'story'), wording: FAR.filter(p => p.held === 'wording'), mixes: FAR.filter(p => p.held === 'mix') };
const ask = (m, list, how, from, draws) => { const at = m.puzzlesSeen, out = []; for (let d = 0; d < draws; d++) list.forEach((p, i) => { m.puzzlesSeen = from + d * 1000 + i; const t = E.solve(m, p, { ...how, learning: false, back: false }); out.push({ right: +E.isRight(t), steps: t.hops.length }); }); m.puzzlesSeen = at; return out; };
const score = (m, how) => { const o = {}; let steps = []; for (const [k, l] of Object.entries(sets)) { const r = ask(m, l, how, 7e6, 2); o[k] = mean(r.map(x => x.right)); steps.push(...r.map(x => x.steps)); } return { ...o, steps: mean(steps) }; };
const open = m => Object.keys(m.links).filter(k => !m.links[k].cut), copy = m => ({ ...structuredClone({ ...m, templates: [], cases: [], log: [] }), templates: m.templates });

const order = { 'least used': m => open(m).sort((a, b) => m.links[a].uses - m.links[b].uses), 'by luck': m => E.shuffled(open(m), m.seed, 77) };
/* Closes links in batches and undoes every batch that costs an answer. Batches get smaller as the easy cuts run out. */
function trim(m, how, sort, gate) {
  const exam = () => [...ask(m, E.PRACTICE, how, 1e6, 2), ...ask(m, gate, how, 1e6, 2)], right = a => a.reduce((s, x) => s + x.right, 0); let best = exam(), size = 64, tries = 0; const refused = new Set();
  while (tries < 90) {
    const list = sort(m).filter(k => !refused.has(k)).slice(0, size); if (!list.length) break; tries++;
    list.forEach(k => { m.links[k].cut = true; }); const glance = ask(m, E.PRACTICE, how, 1e6, 1), now = right(glance) < right(best.slice(0, glance.length)) - 3 ? glance : exam();
    if (now !== glance && right(now) >= right(best)) best = now; else { list.forEach(k => { delete m.links[k].cut; }); if (size <= 4) list.forEach(k => refused.add(k)); else size >>= 1; }
  }
  return { left: open(m).length, tries };
}
export default function run({ seed, file, hormone, split }) {
  const how = { hormone }; let whole;
  if (file) whole = E.loadMap(readFileSync(file, 'utf8')); else { whole = E.newMap(seed); for (let i = 0; i < 25; i++) E.runPass(whole, E.PRACTICE, { ...how, back: true }); }
  /* The hardest question: the judge sees half of the kinds of mix, and the other half is only scored. */
  const kinds = E.shuffled([...new Set(FAR.filter(p => p.held === 'mix').map(p => p.family))], whole.seed, 3), seen = new Set(kinds.slice(0, kinds.length >> 1)), gate = split ? GATE.filter(p => p.held !== 'mix' || seen.has(p.family)) : GATE;
  if (split) { const m = copy(whole), of = has => FAR.filter(p => p.held === 'mix' && seen.has(p.family) === has), two = () => [true, false].map(h => mean(ask(m, of(h), how, 7e6, 2).map(x => x.right))), before = two(), left = trim(m, how, order['least used'], gate).left; 
    /* Closed links as a reserve: when the slim map finds no answer, it thinks again with every link open. */
    const full = copy(m); for (const l of Object.values(full.links)) delete l.cut;
    const spare = h => mean([0, 1].flatMap(d => of(h).map((p, i) => { m.puzzlesSeen = full.puzzlesSeen = 7e6 + d * 1000 + i; const a = E.solve(m, p, { ...how, learning: false }); m.puzzlesSeen = full.puzzlesSeen = 7e6 + d * 1000 + i; return +E.isRight(a.answer === null ? E.solve(full, p, { ...how, learning: false }) : a); })));
    return { kinds: kinds.length, left, before, after: two(), spare: [spare(true), spare(false)] }; }
  const n0 = open(whole).length, out = { file: file ?? seed, links: n0, used: Object.values(whole.links).filter(l => l.uses).length, whole: score(whole, how), curves: {}, judged: {} };
  for (const way in order) { const m = copy(whole), list = order[way](m); out.curves[way] = [.5, .7, .8, .9, .95].map(f => { list.slice(0, Math.round(n0 * f)).forEach(k => { m.links[k].cut = true; }); return { closed: f, ...score(m, how) }; }); }
  for (const way in order) for (const sees of ['practised', 'both']) {
    const m = copy(whole), t = trim(m, how, order[way], sees === 'both' ? GATE : []);
    out.judged[`${way}, judge sees ${sees}`] = { ...t, ...score(m, how) };
  }
  return out;
}
if (isMainThread && process.argv[1].endsWith('slim.mjs') && process.argv[2] === 'split') {        // node slim.mjs split <fresh maps>
  const n = +process.argv[3], all = await pool(import.meta.url, Array.from({ length: n }, (_, i) => ({ seed: 900 + i, hormone: 'all', split: true }))), d = i => all.map(o => o.after[i] - o.before[i]);
  ['kinds of mix the judge saw', 'kinds of mix it never saw'].forEach((name, i) => console.log(name, `${(100 * mean(all.map(o => o.before[i]))).toFixed(0)}% whole, ${(100 * mean(all.map(o => o.after[i]))).toFixed(0)}% slimmed, change ${(100 * mean(d(i))).toFixed(1)} ±${(100 * margin(d(i))).toFixed(1)}, with the closed links as a reserve ${(100 * mean(all.map(o => o.spare[i]))).toFixed(0)}%`)); console.log('links left', mean(all.map(o => o.left)).toFixed(0), 'kinds of mix', all[0].kinds);
  writeFileSync(new URL('results/slim-split.json', import.meta.url), JSON.stringify(all, null, 1));
} else if (isMainThread && process.argv[1].endsWith('slim.mjs')) {
  const [, , maps, ...files] = process.argv, jobs = [...files.map(f => ({ file: f.split('=')[0], hormone: f.split('=')[1] })), ...Array.from({ length: +maps }, (_, i) => ({ seed: 900 + i, hormone: 'all' }))], t0 = Date.now(), all = await pool(import.meta.url, jobs);
  const pc = x => (100 * x).toFixed(0).padStart(4), row = (name, r) => console.log(name.padEnd(40), Object.keys(sets).map(k => pc(r[k])).join(' '), r.steps.toFixed(2)), avg = l => Object.fromEntries(Object.keys(l[0]).map(k => [k, mean(l.map(x => x[k]))]));
  const show = (title, l) => { console.log(`\n${title}: ${mean(l.map(o => o.links)).toFixed(0)} links, ${mean(l.map(o => o.used)).toFixed(0)} ever used. Columns: ${Object.keys(sets).join(', ')}, steps`); row('whole', avg(l.map(o => o.whole))); for (const w in l[0].curves) l[0].curves[w].forEach((c, i) => row(`${w}, ${c.closed * 100}% closed`, avg(l.map(o => o.curves[w][i])))); for (const w in l[0].judged) row(`${w}: ${mean(l.map(o => o.judged[w].left)).toFixed(0)} left`, avg(l.map(o => o.judged[w]))); };
  files.forEach((f, i) => show(f.split('/').pop(), [all[i]])); if (+maps) show(`${maps} fresh maps`, all.slice(files.length));
  if (+maps > 1) for (const w in all.at(-1).judged) { const l = all.slice(files.length); console.log(w, 'against whole, in points:', Object.keys(sets).map(k => { const d = l.map(o => o.judged[w][k] - o.whole[k]); return `${k} ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`; }).join(', ')); }
  writeFileSync(new URL('results/slim.json', import.meta.url), JSON.stringify(all.map(o => ({ ...o, file: String(o.file).split('/').pop() })), null, 1)); console.log(((Date.now() - t0) / 1000).toFixed(0), 's');
}
