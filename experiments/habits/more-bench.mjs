// Six further ways of thinking on top of the start in src/ (lessons and the extra step on). node more-bench.mjs choose|final <maps> <first seed> [arms, separated by /]
import { isMainThread } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { pool, mean, margin } from '../self-improving/pool.mjs';
import { oldKinds } from './old-kinds.mjs';
import { final as firstSix } from './puzzles.mjs';
import { JOINS, lessons } from './more-lessons.mjs';
import { choosing, practice } from './more-puzzles.mjs';
const KINDS = Object.keys(JOINS);
/* every arm practises the same puzzles; they differ in which of the new lessons they get */
export default function run({ arm, seed, phase }) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, THINKING, PRACTICE, HARDER, HELD, newMap, solve, isRight, shuffled };')(), taught = arm === 'now' ? [] : arm === 'all six' ? KINDS : arm.startsWith('without ') ? KINDS.filter(k => k !== arm.slice(8)) : arm.split('+');
  Object.assign(E.SET, { fill: 'memory', starter: 'all', hormone: 'all', lessons: 'on', unused: 'on' }); const map = E.newMap(seed), more = practice(); E.MEM.teach(E.MEM.memoryOf(map), more.filter(p => taught.includes(p.family)).flatMap(p => E.MEM.examplesFrom({ ...p, table: lessons(p) })));
  const list = [...E.PRACTICE, ...E.THINKING.puzzles, ...more], out = {}; for (let i = 0; i < 15; i++) for (const p of E.shuffled(list, seed, i)) E.solve(map, p);
  const test = (name, l) => { out[name] = mean(l.map((p, i) => { map.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(map, p, { learning: false })); })); }, last = phase === 'final';
  const sets = { old: last ? [...oldKinds(32004), ...fresh(32005).filter(p => p.held === 'mix')] : [...E.HELD('story'), ...E.HELD('wording'), ...E.HELD('mix')], first: firstSix(last ? 32006 : 32007), further: last ? JSON.parse(readFileSync(new URL('more-held.json', import.meta.url))) : choosing() };
  test('practised', E.HARDER); for (const s in sets) for (const k of ['story', 'wording', 'mix']) { const l = sets[s].filter(p => p.held === k); if (l.length) test(`${s} ${k}`, l); }
  for (const f of new Set(sets.further.map(p => p.family))) test('- ' + f, sets.further.filter(p => p.family === f && p.held !== 'wording')); return out;
}
if (isMainThread && process.argv[1]?.endsWith('more-bench.mjs')) {
  const [, , phase, n, first, arms] = process.argv, names = arms ? arms.split('/') : ['now', 'all six', ...KINDS], res = await pool(import.meta.url, names.flatMap(arm => Array.from({ length: +n }, (_, i) => ({ arm, seed: +first + i, phase })))), of = Object.fromEntries(names.map((a, i) => [a, res.slice(i * n, (i + 1) * n)]));
  writeFileSync(new URL(`results/more-${phase}-${first}${arms && phase === 'choose' ? '-b' : ''}.json`, import.meta.url), JSON.stringify(of, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
  console.log(''.padEnd(18) + names.map(a => a.slice(0, 14).padEnd(15)).join('')); for (const k of Object.keys(res[0])) console.log(k.padEnd(18) + names.map(a => { const v = of[a].map(r => 100 * r[k]); return `${mean(v).toFixed(0)}±${margin(v).toFixed(0)}`.padEnd(15); }).join(''));
}
