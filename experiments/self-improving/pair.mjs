// Kiva's idea: a map with a big start and one with a small start, working together. Rules in pair.md, written before the first score.
// node pair.mjs <maps> <rounds of thinking in all> [share the stand-in gets wrong] [later]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';

export const SIDES = {
  'one big': { starts: ['all'] },
  'one small': { starts: ['easy'] },
  'big and small, swapping': { starts: ['all', 'easy'], swap: true },
  'big and big, swapping': { starts: ['all', 'all'], swap: true },
  'big and small, apart': { starts: ['all', 'easy'] },
  'big and small, swapping, human lessons fade': { starts: ['all', 'easy'], swap: true, fade: true }
};
/* Asked after the first scores: does fading help without a pair? On other maps and other new puzzles. */
export const LATER = { 'one big': SIDES['one big'], 'one big, human lessons fade': { starts: ['all'], fade: true }, 'big and big, swapping': SIDES['big and big, swapping'], 'big and big, swapping, human lessons fade': { starts: ['all', 'all'], swap: true, fade: true } };
export const load = () => new Function(read('src/engine.js') + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, solveSteps, later, learn, isRight, shuffled, chance, hash, lower };')();
const FAILS = 2;                                      // wrong this often running is stuck

/* The other's right thought as a lesson: its sentences go on trial in the memory, and its steps count as if the map had taken them. */
export function takeOver(E, map, th) {
  E.MEM.teach(map.memory, E.MEM.lessonsOf({ ...th, lines: th.lines.map(l => l.template ? { ...l, asked: true } : l) }).map(x => ({ ...x, trial: true })));
  if (th.hops.every(h => map.links[h.link])) E.learn(map, th);
}
/* Two answers, and nobody says which is right: agree, or take the one that has an answer, or rests on what the question names, or the first map's. */
export const choose = (E, ths) => { const a = ths.filter(t => t.answer !== null); if (a.length < 2) return a[0] ?? ths[0]; return a.find(E.MEM.onTopic) ?? a[0]; };
/* Lessons written by us that never led to a right answer, in all practice so far. */
export const dropIdle = map => { let n = 0; for (const [k, p] of map.memory.patterns) if (!p.trial && !p.x.puzzle && !p.helped?.size) { map.memory.patterns.delete(k); (map.idle ??= new Map()).set(k, p); n++; } return n; };

/* One side: think(map, puzzle, learning) does the thinking, with a stand-in or a real model. All thinking counts, also a look at the other's puzzle. */
export async function practise(E, { starts, swap, fade }, { seed, thoughts, list, think }) {
  const half = thoughts / 2, fails = starts.map(() => ({})), did = { swaps: 0, taken: 0, faded: 0 }; let spent = 0, calls = 0;
  const maps = starts.map((starter, i) => { E.SET.starter = starter; const m = E.newMap(seed + 1000 * i); E.MEM.memoryOf(m); return m; });
  for (let r = 0; spent < thoughts; r++) {
    for (let k = 0; k < list.length && spent < thoughts; k++) for (let i = 0; i < maps.length && spent < thoughts; i++) {
      const p = E.shuffled(list, seed + 1000 * i, r)[k], t = await think(maps[i], p, true); spent++; calls += t.asks.reduce((a, x) => a + x.requests, 0); fails[i][p.id] = E.isRight(t) ? 0 : (fails[i][p.id] ?? 0) + 1;
      if (!swap || spent < half || fails[i][p.id] < FAILS || spent >= thoughts) continue;
      const o = await think(maps[1 - i], p, false); spent++; did.swaps++; calls += o.asks.reduce((a, x) => a + x.requests, 0);
      if (E.isRight(o) && E.MEM.onTopic(o)) { takeOver(E, maps[i], o); fails[i][p.id] = 0; did.taken++; }
    }
    if (fade && spent >= half) for (const m of maps) if (m === maps[0] || starts[1] === 'all') did.faded += dropIdle(m);
  }
  return { maps, calls, did };
}
export async function score(E, maps, list, think) {
  const copies = maps.map(m => ({ ...structuredClone({ ...m, templates: [], memory: 0 }), templates: m.templates, memory: m.memory })), rows = [];
  for (const [n, p] of list.entries()) { const ths = []; for (const c of copies) { c.puzzlesSeen = 1e5 + n; ths.push(await think(c, p, false)); } rows.push({ held: p.held ?? 'practised', pair: +E.isRight(choose(E, ths)), each: ths.map(t => +E.isRight(t)) }); }
  return rows;
}
const NOW = { fill: 'memory', notes: 'on', askWhen: 'stuck', askMore: 'on' };
export const SET = NOW, KINDS = ['story', 'words', 'mix'];
export const sums = (rows, kind) => { const l = kind ? rows.filter(r => r.held === kind) : rows; return { pair: mean(l.map(r => r.pair)), each: rows[0].each.map((_, i) => mean(l.map(r => r.each[i]))), either: mean(l.map(r => Math.max(...r.each))) }; };
export default async function run({ side, seed, rounds, wrong, puzzles = 6612 }) {
  const E = load(); Object.assign(E.SET, NOW); const teacher = standIn(E, wrong), think = (m, p, learning) => E.solve(m, p, { help: true, teacher, learning }), alone = (m, p) => E.solve(m, p, { learning: false });
  const { maps, calls, did } = await practise(E, SIDES[side] ?? LATER[side], { seed, thoughts: rounds * E.PRACTICE.length, list: E.PRACTICE, think }), far = await score(E, maps, fresh(puzzles), alone);
  return { calls, did, practised: sums(await score(E, maps, E.PRACTICE, alone)), never: sums(far), ...Object.fromEntries([...new Set(far.map(r => r.held))].map(k => [k, sums(far, k)])) };
}
if (isMainThread && process.argv[1].endsWith('pair.mjs')) {
  const [, , maps, rounds, wrong = '.3', later] = process.argv, names = Object.keys(later ? LATER : SIDES), res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: +maps }, (_, i) => ({ side, seed: (later ? 3100 : 2100) + i, puzzles: later ? 6613 : 6612, rounds: +rounds, wrong: +wrong })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1);
  const against = (l, base, k = 'never') => { const d = l.map((o, m) => o[k].pair - base[m][k].pair); return `${pc(mean(d))} ±${pc(margin(d))}`; };
  names.forEach((n, i) => { const l = of(i), parts = Object.keys(l[0]).filter(k => l[0][k].each); console.log(`\n${n}: ${mean(l.map(o => o.calls)).toFixed(0)} calls, swaps ${mean(l.map(o => o.did.swaps)).toFixed(0)}, taken ${mean(l.map(o => o.did.taken)).toFixed(0)}, faded ${mean(l.map(o => o.did.faded)).toFixed(0)}`);
    parts.forEach(k => console.log(`  ${k}: ${pc(mean(l.map(o => o[k].pair)))}  each ${l[0][k].each.map((_, j) => pc(mean(l.map(o => o[k].each[j])))).join(' ')}  either ${pc(mean(l.map(o => o[k].either)))}  against one big ${against(l, of(0), k)}`)); if (i > 2 && !later) console.log(`  never, swapping big and small against this: ${pc(mean(of(2).map((o, m) => o.never.pair - l[m].never.pair)))} ±${pc(margin(of(2).map((o, m) => o.never.pair - l[m].never.pair)))}`); });
  writeFileSync(new URL(later ? 'results/pair-fade.json' : 'results/pair.json', import.meta.url), JSON.stringify(names.map((n, i) => ({ side: n, maps: of(i) })), null, 1));
}
