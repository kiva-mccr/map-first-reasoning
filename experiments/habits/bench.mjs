// Every arm starts from today's big start (the worked examples of every practice puzzle) and practises without a language model. node bench.mjs choose|final|again|next <maps> <first seed> [arms, separated by /] [hormone]
import { isMainThread } from 'node:worker_threads';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { engine } from './engine.mjs';
import { HABITS } from './habits.mjs';
import { fresh as fresh0 } from '../self-improving/fresh.mjs';
import { oldKinds } from './old-kinds.mjs';
import { choosing, final } from './puzzles.mjs';
import { pool, mean, margin } from '../self-improving/pool.mjs';
const ALL = Object.keys(HABITS), ROUNDS = 15;
export const ARMS = {
  'today, old kinds only': { alone: true }, 'today': {}, 'lessons in old words': { words: 'old' }, 'old words, nothing left': { words: 'old', habits: ['settled'] }, 'six habits': { habits: ['test', 'counter', 'apart', 'both', 'first', 'settled'] }, 'all eight': { habits: ALL },
  ...Object.fromEntries(ALL.map(h => ['only ' + h, { habits: [h] }])), ...Object.fromEntries(ALL.map(h => ['without ' + h, { habits: ALL.filter(x => x !== h) }]))
};
export const armOf = name => ARMS[name] ?? { habits: name.split('+') };                       // or the habits by name: suppose+test
export default function run({ arm, seed, phase, hormone }) {
  const { habits = [], words, alone } = armOf(arm), E = engine(habits, { words, set: { hormone }, shared: ['again', 'next'].includes(phase) }), map = E.start(seed, !alone), list = alone ? E.PRACTICE : [...E.PRACTICE, ...E.taught], out = {};
  for (let i = 0; i < ROUNDS; i++) for (const p of E.shuffled(list, seed, i)) E.solve(map, p);
  const held = phase === 'next' ? [...oldKinds(31008), ...fresh0(31009).filter(p => p.held === 'mix'), ...final(31007)] : phase === 'again' ? [...oldKinds(31006), ...final(31005)] : phase === 'final' ? [...oldKinds(31004), ...JSON.parse(readFileSync(new URL('held.json', import.meta.url)))] : [...E.HELD('story'), ...E.HELD('wording'), ...E.HELD('mix'), ...choosing()], isNew = new Set([...E.taught, ...choosing()].map(p => p.family));
  const test = (name, l) => { const r = l.map((p, i) => { map.puzzlesSeen = 1e5 + i; return E.solve(map, p, { learning: false }); }); out[name] = mean(r.map(t => +E.isRight(t))); out[name + '|none'] = mean(r.map(t => +(t.answer === null))); out[name + '|steps'] = mean(r.map(t => t.hops.length)); };
  const fresh = p => isNew.has(p.family) || /^(testInside|explainCause|supposeInside|apartRule|counterRule|planInside)/.test(p.family);
  test('old practised', E.HARDER); test('new practised', E.taught);
  for (const k of ['story', 'wording', 'mix']) for (const n of [false, true]) test(`${n ? 'new' : 'old'} ${k}`, held.filter(p => p.held === k && fresh(p) === n));
  for (const f of new Set(held.map(p => p.family))) for (const k of new Set(held.filter(p => p.family === f).map(p => p.held))) if (fresh({ family: f }) || k === 'mix') test(`${f} ${k}`, held.filter(p => p.family === f && p.held === k));
  return out;
}
if (isMainThread && process.argv[1].endsWith('habits/bench.mjs')) {
  const [, , phase, n, first, arms, hormone = 'off'] = process.argv, names = arms ? arms.split('/') : Object.keys(ARMS), t0 = Date.now(), res = await pool(import.meta.url, names.flatMap(arm => Array.from({ length: +n }, (_, i) => ({ arm, seed: +first + i, phase, hormone }))));
  const file = new URL(`results/${phase}-${first}-${hormone}.json`, import.meta.url), was = existsSync(file) ? JSON.parse(readFileSync(file)) : {}; names.forEach((a, i) => { was[a] = res.slice(i * n, (i + 1) * n); }); writeFileSync(file, JSON.stringify(was, (k, v) => typeof v === "number" ? +v.toFixed(3) : v));
  const cols = ['old practised', 'old story', 'old wording', 'old mix', 'new practised', 'new story', 'new wording', 'new mix'], pc = a => `${(100 * mean(a)).toFixed(0)}±${(100 * margin(a)).toFixed(0)}`;
  console.log('arm'.padEnd(24), cols.map(c => c.padEnd(13)).join('')); names.forEach(a => console.log(a.padEnd(24), cols.map(c => pc(was[a].map(r => r[c])).padEnd(13)).join(''), 'steps', mean(was[a].map(r => r['new story|steps'])).toFixed(1)));
  console.log(names.length * n, 'maps', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
