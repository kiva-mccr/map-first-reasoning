// The switches as they are in src/: lessons and the extra step, off or on, scored on puzzles never practised. node shipped.mjs <maps> <first seed> [given|memory]
import { isMainThread } from 'node:worker_threads';
import { read } from '../../parts.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { pool, mean, margin } from '../self-improving/pool.mjs';
import { oldKinds } from './old-kinds.mjs';
import { final } from './puzzles.mjs';
const SIDES = { off: ['off', 'off'], lessons: ['on', 'off'], step: ['off', 'on'], both: ['on', 'on'] };
export default function run({ side, seed, fill }) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, THINKING, PRACTICE, HARDER, newMap, solve, isRight, shuffled };')(), [lessons, unused] = SIDES[side]; Object.assign(E.SET, { fill, starter: 'all', hormone: 'all', lessons, unused });
  const map = E.newMap(seed), list = [...E.PRACTICE, ...E.THINKING.puzzles], out = {}; for (let i = 0; i < 15; i++) for (const p of E.shuffled(list, seed, i)) E.solve(map, p);
  const test = (name, l) => { out[name] = mean(l.map((p, i) => { map.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(map, p, { learning: false })); })); };
  const old = [...oldKinds(31011), ...fresh(31013).filter(p => p.held === 'mix')], now = fill === 'memory' ? final(31012) : [];
  test('practised', E.HARDER); for (const k of ['story', 'wording', 'mix']) test('old ' + k, old.filter(p => p.held === k)); test('new, held back', E.THINKING.held); if (now.length) for (const k of ['story', 'wording', 'mix']) test('new ' + k, now.filter(p => p.held === k));
  return out;
}
if (isMainThread && process.argv[1]?.endsWith('shipped.mjs')) {
  const [, , n, first, fill = 'memory'] = process.argv, names = Object.keys(SIDES), res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: +n }, (_, i) => ({ side, seed: +first + i, fill }))));
  names.forEach((s, i) => { const l = res.slice(i * n, (i + 1) * n); console.log(s.padEnd(8), Object.keys(l[0]).map(k => `${k} ${(100 * mean(l.map(r => r[k]))).toFixed(0)}±${(100 * margin(l.map(r => r[k]))).toFixed(0)}`).join('  ')); });
}
