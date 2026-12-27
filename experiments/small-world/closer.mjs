// Two small additions to the gate: hold back what the same people do with other things, and answer only once everything let in has been read.
// Rules in closer.md, written before the first score.
// node closer.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles]
import { isMainThread } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { ASKED, BUSY, play } from './gate.mjs';

export const SIDES = {
  'no gate, practised quiet scenes': { busy: 1 }, 'gate as it was': { busy: BUSY, gate: 'about' }, 'other things held back': { busy: BUSY, gate: 'closely' },
  'read first': { busy: BUSY, gate: 'about', readFirst: true }, 'both': { busy: BUSY, gate: 'closely', readFirst: true }
};
/* The engine with one more switch, SET.readFirst: the answer is not offered while a happening can still be named. Off, nothing differs. */
export function load() {
  const src = read('src/engine.js'), end = '  return rank(out, noise, luck);\n', more = src.replace(end, "  if (SET.readFirst && out.some(o => o.id === 'event')) return rank(out.filter(o => o.id !== 'answer'), noise, luck);\n" + end);
  if (more === src) throw new Error('the engine no longer ranks its options this way');
  const E = new Function(more + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, isRight, shuffled, chance };')(); Object.assign(E.SET, { fill: 'memory', starter: 'all' }); return E;
}
export default function run(job) { const E = load(), side = SIDES[job.side]; E.SET.readFirst = !!side.readFirst; return play(E, side, job); }

if (isMainThread && process.argv[1].endsWith('closer.mjs')) {
  const [, , maps = 48, rounds = 12, first = 5700, puzzles = 7761] = process.argv.map((x, i) => i > 1 ? +x : x), names = Object.keys(SIDES); fresh(puzzles);
  const res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: maps }, (_, i) => ({ side, seed: first + i, rounds, puzzles })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1), last = names.length - 1;
  const gap = i => of(i).map(o => o['quiet scenes'] - o['busy scenes']);
  names.forEach((s, i) => { console.log(`\n${s}: ${mean(of(i).map(o => o.steps)).toFixed(1)} steps in a busy scene, ${pc(mean(of(i).map(o => o['no answer'])))} without an answer, busy is ${pc(mean(gap(i)))} ±${pc(margin(gap(i)))} below quiet`);
    for (const key of Object.keys(res[0]).slice(0, 5)) { const e = of(last).map((o, m) => o[key] - of(i)[m][key]); console.log(`  ${key}: ${pc(mean(of(i).map(o => o[key])))}${i < last ? `   both is ${pc(mean(e))} ±${pc(margin(e))} better` : ''}`); }
    console.log('  busy, each kind: ' + ASKED.map(x => `${x} ${pc(mean(of(i).map(o => o.kinds[x])))}`).join(', ')); });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/closer-${first}.json`, import.meta.url), JSON.stringify(names.map((side, i) => ({ side, maps: of(i) })), (_, x) => typeof x === 'number' ? +x.toFixed(4) : x));
}
