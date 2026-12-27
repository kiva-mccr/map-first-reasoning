// The trial a grown step has to pass. No language model: a step that was truly reinvented works like the hidden one, any other proposal only repeats the last line.
// node trial.mjs <maps> <workers> <out.json>
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs'; import { USEFUL, mean } from './space.mjs'; import { fresh } from '../self-improving/fresh.mjs';
const FILL = [1, 2, 3, 4].map(i => ({ id: 'filler' + i, name: 'Note ' + i, text: ['', 'Note that [claim].', 'Remember [claim].', 'Keep in mind that [claim].', 'So far, [claim].'][i], needs: ['question'], triggers: [], makes: 'note', blanks: { claim: ['whole'] }, shown: [] }));
export function engine() {
  let s = read('src/engine.js'); const put = (a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once in src/engine.js: ' + a); s = s.replace(a, () => b); };
  put('].concat(PACK.templates)', `].concat(PACK.templates, ${JSON.stringify(FILL)})`);
  put("(FROM.flatMap(a => TO.map(b => a + '>' + b)));", "(FROM.flatMap(a => TO.map(b => a + '>' + b))).sort((a, b) => a.includes('filler') - b.includes('filler'));");
  put('stepIn = id => SET.steps', 'HIDE = new Set(), stepIn = id => !HIDE.has(id) && (SET.steps'); put('&& CROWD.has(id));', '&& CROWD.has(id)));');
  put('function lookUp(t, th) {', `function lookUp(t, th) {
  if (t.id.startsWith('filler')) { const c = [...th.lines].reverse().find(l => l.template && !l.template.startsWith('filler')); if (!c || th.lines.some(l => l.label === t.id + c.label)) return null; const fillers = [{ blank: 'claim', words: bare(c.sentence).toLowerCase(), line: c.n }]; return { label: t.id + c.label, fillers, from: [c.label], base: t.id, swaps: [], sentence: wording(t, fillers) }; }`);
  return new Function(s + '\nreturn { SET, HIDE, PRACTICE, newMap, runPass, solve, isRight };')();
}
const NEED = { nest: ['follows'], carry: ['carries'], drop: ['carries'], gifts: ['gets'], giver: ['hadit'], most: ['follows'], least: ['flip'], next: ['rule'], cause: ['because'], cups: ['ruleout'], liars: ['liar', 'ruleout', 'trust'], kinds: ['belongs'], count: ['adds', 'takes'], mixCarry: ['carries', 'follows'], mixGift: ['gets', 'carries'], mixLiar: ['liar', 'ruleout', 'follows'] };   // from the routes in the pack
const names = FILL.map(f => f.id);
function job({ hide, seed }) {
  const E = engine(), set = ids => { E.HIDE.clear(); ids.forEach(i => E.HIDE.add(i)); }, copy = m => structuredClone(m), go = (m, off, n) => { set(off); const c = copy(m); for (let i = 0; i < n; i++) E.runPass(c, E.PRACTICE); return c; };
  const score = (m, off, ps) => { set(off); const c = copy(m); return ps.filter((p, i) => { c.puzzlesSeen = 9000 + i; return E.isRight(E.solve(c, p, { learning: false })); }).length / ps.length; };
  const judge = fresh(20260101), held = fresh(20260202), most = {}; held.forEach(p => { if (NEED[p.family]?.includes(hide)) (most.on ??= []).push(p); }); const on = most.on ?? [];
  const without = [hide, ...names], start = go(E.newMap(seed), without, 12), more = go(start, without, 6), base = score(more, without, judge), out = { hide, seed, n: on.length };
  const kinds = [...new Set(judge.map(p => p.family))], report = (m, off) => ({ kinds: Object.fromEntries(kinds.map(k => [k, score(m, off, judge.filter(p => p.family === k))])), judge: score(m, off, judge), all: score(m, off, held), on: on.length ? score(m, off, on) : null });
  out.without = report(more, without);
  const real = names, one = [hide, 'filler2', 'filler3', 'filler4'];
  out.real = report(go(start, real, 6), real); out.filler = report(go(start, one, 6), one); out.fillers = report(go(start, [hide], 6), [hide]); out.crowd = report(go(start, [], 6), []);
  out.base = base; return out;
}
if (!isMainThread) parentPort.on('message', j => parentPort.postMessage(job(j)));
else if (process.argv[1].endsWith('trial.mjs')) {
  const [, , maps, workers, out] = process.argv; fresh(20260101); fresh(20260202);
  const jobs = USEFUL.flatMap(hide => Array.from({ length: +maps }, (_, i) => ({ hide, seed: 501 + i }))), res = [];
  await Promise.all(Array.from({ length: +workers }, () => new Promise(done => { const w = new Worker(new URL(import.meta.url)); const next = () => { const j = jobs.shift(); if (!j) { w.terminate(); done(); } else w.postMessage(j); }; w.on('message', r => { res.push(r); next(); }); w.on('error', e => { throw e; }); next(); })));
  writeFileSync(out, JSON.stringify(res)); const pc = x => Math.round(100 * x) + '%', avg = (k, f, rs = res) => { const v = rs.map(r => r[k][f]).filter(x => x !== null); return v.length ? mean(v.map(x => [x]))[0] : NaN; };
  for (const k of ['without', 'real', 'filler', 'fillers', 'crowd']) console.log(k.padEnd(9), 'never practised', pc(avg(k, 'all')), ' puzzles that need the hidden step', pc(avg(k, 'on')));
  for (const bar of [0, .01, .02, .03, .05]) console.log('let in if the judge sees more than', bar, ' real', pc(res.filter(r => r.real.judge - r.base > bar).length / res.length), ' filler', pc(res.filter(r => r.filler.judge - r.base > bar).length / res.length));
  /* The same, but the judge looks at each kind of puzzle by itself, and at several copies of the map. */
  for (const bar of [.1, .2, .3, .4]) { const gate = k => mean(USEFUL.map(h => { const rs = res.filter(r => r.hide === h), up = Object.keys(rs[0].without.kinds).map(f => mean(rs.map(r => [r[k].kinds[f] - r.without.kinds[f]]))[0]); return [+(Math.max(...up) >= bar && mean(rs.map(r => [r[k].judge - r.base]))[0] > -.02)]; }))[0]; console.log('let in if one kind rises by', bar, ' real', pc(gate('real')), ' filler', pc(gate('filler'))); }
  for (const h of USEFUL) { const rs = res.filter(r => r.hide === h); console.log(h, rs[0].n, 'need it: without', pc(avg('without', 'on', rs)), 'with', pc(avg('real', 'on', rs))); }
}
