// Map first, model only when stuck: how many model calls does a puzzle need as the map and its memory grow, and does it stay right?
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { engine } from './engine.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';

/* A gap in the memory is not the map's mistake, so a thought that got stuck on one teaches the map nothing.
   One thought. First alone. Then, if it has no answer or it can see it is out of its depth, once more with help. In practice it is also
   told when the answer was wrong, and may then ask. In a test nobody tells it. */
export async function think(E, mem, map, p, { model, learning, ask = 'stuck' }) {
  const run = async help => { const th = E.startThread(p); th.tried = help ? 1 : 0; const how = { help }; while (!th.done) await E.later(E.hopSteps(map, th, how), model); return th; };
  mem.trials = learning; let th, calls = 0; const first = ask !== 'always' ? await run(false) : null;
  const doubt = !first || first.answer === null || E.unread(mem, p) > 0; let askedFor = false;
  if (first) { if (learning) { const ok = E.isRight(first); if (ok || !doubt) E.learn(map, first); E.mark(mem, first, ok); } th = first; }
  if (ask !== 'never' && (doubt || learning && !E.isRight(first))) {
    askedFor = true; const second = await run(true); calls = (second.asked ?? 0) + (second.extra ?? 0);
    if (learning) { const ok = E.isRight(second); E.learn(map, second); E.mark(mem, second, ok); if (ok) { const xs = E.lessonsOf(second).map(x => ({ ...x, trial: true })); if (xs.length) E.teach(mem, xs); } }
    if (second.answer !== null || th?.answer == null) th = second;
  }
  if (learning) E.noteTry(map, first ?? th); map.puzzlesSeen++;
  return { right: +E.isRight(th), calls, askedFor: +askedFor, alone: first ? +E.isRight(first) : 0, puzzle: p };
}
export async function run({ start = 'easy', wrong = 0, seed = 1, passes = 8, local = true, ask = 'stuck', real = null, some = null, kinds = null, set = {}, log }) {
  const E = engine({ fill: 'memory', local, pretend: !real, ...set }), mem = E.newMemory(); E.useMemory(mem); E.SIM.wrong = wrong; const model = real ?? (() => { throw new Error('no model'); });
  if (start === 'easy') E.teach(mem, E.OLD.flatMap(E.examplesFrom)); if (start === 'all') E.teach(mem, E.PRACTICE.flatMap(E.examplesFrom));
  const map = E.newMap(seed), of = l => kinds ? l.filter(p => kinds.includes(p.family)) : l, practise = of(E.HARDER), held = of(fresh()), pick = some ? E.shuffled(held, 77, 0).slice(0, some) : held, out = [];
  if (start === 'easy') for (let i = 0; i < 5; i++) for (const p of E.shuffled(E.OLD, seed, i)) await think(E, mem, map, p, { model, learning: true, ask: 'never' });
  const test = async () => { const c = structuredClone({ ...map, templates: [] }), r = []; for (const [i, p] of pick.entries()) { c.puzzlesSeen = 1e5 + i; r.push(await think(E, mem, c, p, { model, learning: false, ask })); } const by = k => { const l = r.filter(x => x.puzzle.held === k); return l.length ? mean(l.map(x => x.right)) : 0; };
    return { newRight: mean(r.map(x => x.right)), newCalls: mean(r.map(x => x.calls)), story: by('story'), wording: by('wording'), mix: by('mix') }; };
  out.push({ pass: 0, ...await test() });
  for (let i = 1; i <= passes; i++) {
    const r = []; for (const p of E.shuffled(practise, seed, 100 + i)) r.push(await think(E, mem, map, p, { model, learning: true, ask }));
    const ps = [...mem.patterns.values()]; out.push({ pass: i, right: mean(r.map(x => x.right)), alone: mean(r.map(x => x.alone)), calls: mean(r.map(x => x.calls)), patterns: ps.length, trusted: ps.filter(E.trusted).length, refused: mem.refused.size, ...await test() }); log?.(out.at(-1));
  }
  return out;
}
export default run;
export const average = runs => runs[0].map((_, i) => Object.fromEntries(Object.keys(runs[0][i]).map(k => [k, +mean(runs.map(r => r[i][k])).toFixed(3)])));
if (isMainThread && process.argv[1].endsWith('learn.mjs')) {
  const maps = +(process.argv[2] ?? 8), sides = [{ start: 'easy', wrong: 0 }, { start: 'easy', wrong: .4 }, { start: 'none', wrong: .4 }, { start: 'easy', wrong: .4, ask: 'always' }], jobs = sides.flatMap(s => Array.from({ length: maps }, (_, i) => ({ ...s, seed: 700 + i }))), t0 = Date.now();
  const out = await pool(import.meta.url, jobs); const all = sides.map((s, i) => ({ ...s, passes: average(out.slice(i * maps, (i + 1) * maps)) }));
  for (const s of all) { console.log(JSON.stringify({ ...s, passes: undefined })); console.log(Object.keys(s.passes[1]).join('\t')); s.passes.forEach(p => console.log(Object.values(p).join('\t'))); }
  writeFileSync(new URL('results/learn-pretend.json', import.meta.url), JSON.stringify({ maps, sides: all }, null, 1)); console.log(((Date.now() - t0) / 1000).toFixed(0), 's');
}
