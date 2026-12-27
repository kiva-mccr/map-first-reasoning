// Does fading throw away what a new kind of puzzle needs? Four kinds are never practised, though the big start has worked examples of them.
// node fade-kinds.mjs <maps> <rounds>
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { SET, load, practise, score, sums } from './pair.mjs';
import { pool, mean, margin } from './pool.mjs';
export const WAYS = { 'kept': {}, 'faded': { fade: true }, 'set aside, back when there is no answer': { fade: true, back: 'no answer' }, 'set aside, back when a step has nothing to say': { fade: true, back: 'step' },
  'the engine\'s own switch': { set: { idle: 'aside' } } };
/* Scoring with the lessons that were set aside. 'no answer': think without them, and once more with them if that gave no answer. 'step': a step that
   no lesson in use can fill may use one that was set aside. Neither is told what is right. */
const scorer = (E, map, idle, back) => {
  const mem = map.memory, all = { ...mem, patterns: new Map([...mem.patterns, ...idle]) }, own = E.MEM.recall;
  if (back === 'step') E.MEM.recall = (_, t, th) => own(mem, t, th) ?? own(all, t, th);
  return (m, p) => { const t = E.solve(m, p, { learning: false }); return back === 'no answer' && t.answer === null ? E.solve({ ...m, memory: all }, p, { learning: false }) : t; };
};
export default async function run({ way, seed, rounds }) {
  const E = load(); Object.assign(E.SET, SET, WAYS[way].set); const teacher = standIn(E, .3), far = fresh(6613), kinds = E.shuffled([...new Set(far.filter(p => p.held !== 'mix').map(p => p.family))], seed, 9), out = new Set(kinds.slice(0, 4)), list = E.PRACTICE.filter(p => !out.has(p.family));
  const { maps } = await practise(E, { starts: ['all'], fade: WAYS[way].fade }, { seed, thoughts: rounds * list.length, list, think: (m, p, learning) => E.solve(m, p, { help: true, teacher, learning }) }), idle = maps[0].idle ?? new Map(), alone = scorer(E, maps[0], idle, WAYS[way].back), of = async l => sums(await score(E, maps.map(m => ({ ...m, idle: 0 })), l, alone)).pair;
  return { out: [...out], patterns: maps[0].memory.patterns.size, 'kinds it practised': await of(far.filter(p => p.held !== 'mix' && !out.has(p.family))), 'kinds it never practised': await of(far.filter(p => p.held !== 'mix' && out.has(p.family))) };
}
if (isMainThread && process.argv[1].endsWith('fade-kinds.mjs')) {
  const [, , maps, rounds] = process.argv, names = Object.keys(WAYS).filter(n => !process.env.WAYS || process.env.WAYS.split(';').includes(n)), res = await pool(import.meta.url, names.flatMap(way => Array.from({ length: +maps }, (_, i) => ({ way, seed: 4100 + i, rounds: +rounds })))), pc = x => (100 * x).toFixed(1);
  for (const k of ['kinds it practised', 'kinds it never practised']) names.forEach((n, w) => { const a = res.slice(0, maps).map(r => r[k]), b = res.slice(w * maps, (w + 1) * maps).map(r => r[k]), d = b.map((x, i) => x - a[i]); console.log(`${k}, ${n}: ${pc(mean(b))}, against kept ${pc(mean(d))} ±${pc(margin(d))}`); });
  writeFileSync(new URL('results/fade-kinds.json', import.meta.url), JSON.stringify(res, null, 1));
}
