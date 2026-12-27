// The lessons switch after the five further ways joined it, against the six kinds it taught before. The extra step is on, everyone practises the same puzzles. node five.mjs <maps> <first seed>
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { pool, mean, margin } from '../self-improving/pool.mjs';
import { oldKinds } from './old-kinds.mjs';
import { MAKE, MIXES } from './more-puzzles.mjs';
import { final, make } from './puzzles.mjs';
const SIDES = { none: 0, six: 6, eleven: 11 };
export default function run({ side, seed }) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, THINKING, PRACTICE, HARDER, newMap, solve, isRight, shuffled };')(), kinds = Object.keys(E.THINKING.families), all = E.THINKING.puzzles;
  Object.assign(E.SET, { fill: 'memory', starter: 'all', hormone: 'all', unused: 'on' }); const map = E.newMap(seed), out = {};
  if (SIDES[side]) { E.SET.lessons = 'on'; E.THINKING.puzzles = all.filter(p => kinds.indexOf(p.family) < SIDES[side]); E.MEM.memoryOf(map); E.THINKING.puzzles = all; }      // the memory is taught here, once
  for (let i = 0; i < 15; i++) for (const p of E.shuffled([...E.PRACTICE, ...all], seed, i)) E.solve(map, p);
  const test = (name, l) => { out[name] = mean(l.map((p, i) => { map.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(map, p, { learning: false })); })); };
  const five = Object.fromEntries(Object.entries(MAKE).filter(([k]) => k !== 'onecause')), sets = { old: [...oldKinds(33004), ...fresh(33005).filter(p => p.held === 'mix')], first: final(33006), five: make(33003, { stories: 12, wording: 12, way: 4, kinds: five, mixKinds: MIXES, mixes: Object.keys(MIXES), mixed: 12 }) };
  test('practised', E.HARDER); for (const s in sets) for (const k of ['story', 'wording', 'mix']) test(`${s} ${k}`, sets[s].filter(p => p.held === k)); for (const f in five) test('- ' + f, sets.five.filter(p => p.family === f && p.held === 'story')); return out;
}
if (isMainThread && process.argv[1]?.endsWith('five.mjs')) {
  const [, , n, first] = process.argv, names = Object.keys(SIDES), res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: +n }, (_, i) => ({ side, seed: +first + i })))), of = Object.fromEntries(names.map((a, i) => [a, res.slice(i * n, (i + 1) * n)]));
  writeFileSync(new URL(`results/five-${first}.json`, import.meta.url), JSON.stringify(of, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
  console.log(''.padEnd(14) + names.map(a => a.padEnd(10)).join('')); for (const k of Object.keys(res[0])) console.log(k.padEnd(14) + names.map(a => { const v = of[a].map(r => 100 * r[k]); return `${mean(v).toFixed(0)}±${margin(v).toFixed(0)}`.padEnd(10); }).join(''));
}
