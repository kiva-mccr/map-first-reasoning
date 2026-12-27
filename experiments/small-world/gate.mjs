// Does a gate keep a map right when a lot is going on? Rules in gate.md, written before the first score.
// node gate.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles]
import { isMainThread } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { load } from '../self-improving/dream.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { about, byLuck, closely, through } from './senses.mjs';
import { KEPT_OUT, KINDS, scene, wonder } from './world.mjs';

export const CALM = 4, BUSY = 3, ASKED = KINDS.filter(x => !KEPT_OUT.includes(x) && x !== 'given');       // "given" has no lesson, so it can't show what a gate does
export const SIDES = {
  'no gate, practised quiet scenes': { busy: 1 }, 'no gate': { busy: BUSY }, 'no gate, three times the steps': { busy: BUSY, hops: 36 },
  'gate by luck': { busy: BUSY, gate: 'luck' }, 'gate': { busy: BUSY, gate: 'about' }
};
export default job => play(load(), SIDES[job.side], job);
/* One map: practice, then the scored scenes and puzzles. */
export function play(E, { busy, hops, gate }, { seed, rounds, puzzles }) {
  const map = E.newMap(seed), rate = {}; let n = 0, k = 0; if (hops) E.SET.maxHops = hops;
  const rnd = () => E.chance(seed, 88, k++), known = { about, closely }[gate], opens = known ?? (gate === 'luck' ? byLuck(about, rnd) : null), let_in = p => known ? { ...p, story: through(known, p.story, p.ask) } : p;
  const make = (kind, more, r, id) => { for (;;) { const p = wonder(scene(r, { busy: more }), x => x === kind, r, id, opens); if (p) return p; } };
  const next = () => { const worth = Object.fromEntries(ASKED.map(x => { const r = rate[x] ?? .5; return [x, r * (1 - r) + .02]; })); let spot = rnd() * Object.values(worth).reduce((a, b) => a + b); return make(ASKED.find(x => (spot -= worth[x]) < 0) ?? ASKED[0], busy, rnd, 'world-' + n); };
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(E.PRACTICE, seed, r)) {
    n++; const world = r >= CALM && n % 4 === 1, q = world ? next() : let_in(p), ok = +E.isRight(E.solve(map, q, {})); if (world) { rate[q.kind] = .9 * (rate[q.kind] ?? .5) + .1 * ok; delete map.practice[q.id]; }
  }
  let steps = 0, thoughts = 0, silent = 0; const test = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e6 + i; const th = E.solve(c, p, { learning: false }); steps += th.hops.length; thoughts++; silent += th.answer === null; return +E.isRight(th); })); };
  const scenes = more => { k = 0; const r = () => E.chance(puzzles, 90 + more, k++); return ASKED.map(x => test(Array.from({ length: 25 }, (_, i) => make(x, more, r, `test-${more}-${x}-${i}`)))); };
  const quiet = scenes(1); steps = thoughts = silent = 0; const loud = scenes(BUSY), took = steps / thoughts, none = silent / thoughts, far = fresh(puzzles).map(let_in);
  return { 'busy scenes': mean(loud), 'quiet scenes': mean(quiet), 'new stories': test(far.filter(p => p.held === 'story')), 'new wording': test(far.filter(p => p.held === 'wording')), practised: test(E.PRACTICE.map(let_in)), steps: took, 'no answer': none, kinds: Object.fromEntries(ASKED.map((x, i) => [x, loud[i]])) };
}
if (isMainThread && process.argv[1].endsWith('gate.mjs')) {
  const [, , maps = 24, rounds = 12, first = 5600, puzzles = 7751] = process.argv.map((x, i) => i > 1 ? +x : x), names = Object.keys(SIDES); fresh(puzzles);
  const res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: maps }, (_, i) => ({ side, seed: first + i, rounds, puzzles })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1), last = names.length - 1;
  names.forEach((s, i) => { console.log(`\n${s}: ${mean(of(i).map(o => o.steps)).toFixed(1)} steps in a busy scene`); for (const key of Object.keys(res[0]).slice(0, 5)) { const e = of(last).map((o, m) => o[key] - of(i)[m][key]); console.log(`  ${key}: ${pc(mean(of(i).map(o => o[key])))}${i < last ? `   the gate is ${pc(mean(e))} ±${pc(margin(e))} better` : ''}`); }
    console.log('  busy, each kind: ' + ASKED.map(x => `${x} ${pc(mean(of(i).map(o => o.kinds[x])))}`).join(', ')); });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/gate-${first}.json`, import.meta.url), JSON.stringify(names.map((side, i) => ({ side, maps: of(i) })), (_, x) => typeof x === 'number' ? +x.toFixed(4) : x));
}
