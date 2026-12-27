// Extra practice where two maps differ, and flipped questions back to back. Rules in differ.md, written before the first score.
// node differ.mjs <maps> <rounds of thinking in all> <first map> [share the stand-in gets wrong] ["side/side", scored on the second sets of puzzles]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { score, sums } from './pair.mjs';
import { pool, mean, margin } from './pool.mjs';

export const SIDES = {
  'one map': { maps: 1 },
  'one map, flipped': { maps: 1, flip: true },
  'one map, extra where wrong': { maps: 1, extra: 'wrong' },
  'two maps, apart': { maps: 2 },
  'two maps, extra where they differ': { maps: 2, extra: 'differ' },
  'two maps, extra where wrong': { maps: 2, extra: 'wrong' },
  'two maps, extra where they differ, flipped': { maps: 2, extra: 'differ', flip: true }
};
export const FLIPS = [['gifts', 'giver'], ['most', 'least']], PACKS = [6701, 6702, 6703], AGAIN = [6711, 6712, 6713];
export const SET = { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', patterns: 'on', lessons: 'on', unused: 'on' };
export const load = () => { const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, T, PRACTICE, THINKING, newMap, solve, solveSteps, later, learn, isRight, shuffled, chance, hash, lower };')(); Object.assign(E.SET, SET); return E; };
export const listOf = E => [...E.PRACTICE, ...E.THINKING.puzzles];

/* Each puzzle of a flipped pair pulls its partner, the one of the same size, to the place right behind it. */
const numbered = (list, family) => list.filter(p => p.family === family).sort((a, b) => a.id.split('-').pop() - b.id.split('-').pop());
export function flipped(order, list) {
  const partner = new Map(FLIPS.flatMap(([a, b]) => { const x = numbered(list, a), y = numbered(list, b); return x.flatMap((p, i) => y[i] ? [[p, y[i]], [y[i], p]] : []); })), done = new Set();
  return order.flatMap(p => { if (done.has(p)) return []; const all = partner.has(p) ? [p, partner.get(p)] : [p]; all.forEach(x => done.add(x)); return all; });
}
/* One side. think(map, puzzle, learning) does the thinking, with a stand-in or a real model. Every thought counts, also the extra ones. */
export async function practise(E, side, { seed, thoughts, list, think }) {
  const maps = Array.from({ length: side.maps }, (_, i) => { const m = E.newMap(seed + 1000 * i); E.MEM.memoryOf(m); return m; }), did = { rounds: 0, extra: 0 }; let spent = 0, calls = 0;
  const go = async (m, p) => { spent++; const t = await think(m, p, true); calls += (t.asks ?? []).reduce((n, a) => n + a.requests, 0); return t; };
  for (let r = 0; spent < thoughts; r++, did.rounds++) {
    const orders = maps.map(m => { const o = E.shuffled(list, m.seed, r); return side.flip ? flipped(o, list) : o; }), said = maps.map(() => new Map());
    for (let k = 0; k < list.length; k++) for (const [i, m] of maps.entries()) if (spent < thoughts) said[i].set(orders[i][k], await go(m, orders[i][k]));
    if (!side.extra || spent >= thoughts) continue;
    const word = t => E.lower(t.answer ?? ''), again = list.filter(p => { const ts = said.map(s => s.get(p)); return side.extra === 'wrong' ? ts.some(t => !E.isRight(t)) : word(ts[0]) !== word(ts[1]); });
    for (const p of E.shuffled(again, seed, 500 + r)) for (const m of maps) if (spent < thoughts) { await go(m, p); did.extra++; }
  }
  return { maps, calls, did };
}
export async function result(E, maps, think, packs = PACKS) {
  const old = packs.flatMap(p => fresh(p)), rows = await score(E, maps, old, think), out = { old: sums(rows), ...Object.fromEntries(['story', 'wording', 'mix'].map(k => [k, sums(rows, k)])) };
  out.thinking = sums(await score(E, maps, E.THINKING.held, think)); out.practised = sums(await score(E, maps, E.PRACTICE, think));
  out.kinds = Object.fromEntries([...new Set(old.map(p => p.family))].map(f => [f, sums(rows.filter((_, i) => old[i].family === f))]));
  out.both = FLIPS.map(([a, b]) => mean(maps.map((_, i) => +(out.kinds[a].each[i] >= .75 && out.kinds[b].each[i] >= .75)))); return out;
}
export default async function run({ side, seed, rounds, wrong, packs }) {
  const E = load(), teacher = standIn(E, wrong), list = listOf(E), think = (m, p, learning) => E.solve(m, p, { help: true, back: true, teacher, learning }), alone = (m, p) => E.solve(m, p, { learning: false });
  const { maps, calls, did } = await practise(E, SIDES[side], { seed, thoughts: rounds * list.length, list, think }); return { side, seed, calls, did, ...await result(E, maps, alone, packs) };
}
const pc = x => (100 * x).toFixed(1), pick = { together: o => o.pair, 'each map': o => mean(o.each) };
export function table(of) {
  const gap = (a, b, k, how) => { const d = of[a].map((o, i) => pick[how](o[k]) - pick[how](of[b][i][k])); return `${pc(mean(d))} ±${pc(margin(d))}`; };
  for (const [n, l] of Object.entries(of)) {
    console.log(`\n${n}: ${mean(l.map(o => o.calls)).toFixed(0)} requests, ${mean(l.map(o => o.did.rounds)).toFixed(1)} rounds, ${mean(l.map(o => o.did.extra)).toFixed(0)} extra thoughts`);
    for (const how in pick) console.log(`  ${how.padEnd(9)}`, ['old', 'story', 'wording', 'mix', 'thinking', 'practised'].map(k => `${k} ${pc(mean(l.map(o => pick[how](o[k]))))}`).join('  '));
    console.log('  good at both of a flipped pair:', FLIPS.map((f, i) => `${f.join('/')} ${pc(mean(l.map(o => o.both[i])))}`).join('  '), '|', Object.keys(l[0].kinds).map(f => `${f} ${pc(mean(l.map(o => mean(o.kinds[f].each)))).split('.')[0]}`).join(' '));
  }
  console.log(); for (const [a, b] of [['two maps, extra where they differ', 'two maps, apart'], ['two maps, extra where wrong', 'two maps, apart'], ['two maps, extra where they differ', 'two maps, extra where wrong'], ['one map, flipped', 'one map'], ['two maps, extra where they differ, flipped', 'two maps, extra where they differ'], ['one map, extra where wrong', 'one map'], ['two maps, apart', 'one map'], ['two maps, extra where they differ', 'one map'], ['two maps, extra where they differ, flipped', 'one map']]) if (of[a] && of[b]) console.log(`${a} - ${b}: together ${gap(a, b, 'old', 'together')}, each map ${gap(a, b, 'old', 'each map')}; thinking ${gap(a, b, 'thinking', 'together')}`);
}
if (isMainThread && process.argv[1].endsWith('differ.mjs')) {
  const [, , maps, rounds, first, wrong = '.3', only] = process.argv, names = only ? only.split('/') : Object.keys(SIDES), t0 = Date.now(), res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: +maps }, (_, i) => ({ side, seed: +first + i, rounds: +rounds, wrong: +wrong, packs: only ? AGAIN : PACKS }))));
  const of = Object.fromEntries(names.map((n, i) => [n, res.slice(i * maps, (i + 1) * maps)])); table(of); console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
  writeFileSync(new URL(`results/differ-${first}.json`, import.meta.url), JSON.stringify(of, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v));
}
