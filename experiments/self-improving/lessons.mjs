// The coach asks the model for lessons about what keeps failing (SET.coachTools 'lessons'). node lessons.mjs <maps> <rounds> [share wrong] [start]
// Tested alone: nobody can be asked, and only trusted lessons count.
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { load } from './asks.mjs';
import { HARD } from './order.mjs';
import { pool, mean, margin } from './pool.mjs';
const PICK = process.env.WAYS?.split(';'), WAYS = { 'no coach': null, 'asks more, no coach': { askMore: 'on' }, 'coach as in 2.8': {}, 'lessons, picked by luck': { coachTools: 'lessons', coach: 'random' }, 'lessons, picked by the coach': { coachTools: 'lessons' }, 'lessons, kin': { coachTools: 'lessons', kin: 'on' }, 'kin, no coach': { kin: 'on' } };
export default function run({ way, starter, seed, rounds, wrong }) {
  const E = load(), { MEM } = E, map = E.newMap(seed), list = E.PRACTICE, far = fresh(5551), teacher = standIn(E, wrong), ever = new Set(), rows = []; Object.assign(E.SET, { fill: 'memory', starter, notes: 'on', askWhen: 'stuck', coachEvery: 10, coachWhen: 'stuck' }, WAYS[way]); MEM.memoryOf(map); let calls = 0, coached = 0, did = {};
  const how = { help: true, teacher, coach: way.includes('lessons') || way.startsWith('coach'), watch: e => { if (e.is === 'coach') { did[e.what] = (did[e.what] ?? 0) + 1; coached += e.calls ?? 0; } } };
  const score = (l, more = {}) => { const c = { ...structuredClone({ ...map, templates: [], memory: 0, coach: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(c, p, { learning: false, ...more })); })); };
  for (let r = 1; r <= rounds; r++) { for (const p of E.shuffled(list, seed, r)) { const t = E.solve(map, p, how); calls += t.asks.reduce((a, x) => a + x.requests, 0); if (E.isRight(t.alone ?? t.first ?? t)) ever.add(p.id); }
    if ([1, 4, 8, 12].includes(r) || r === rounds) rows.push({ round: r, calls: calls + coached, coached, 'never right': list.length - ever.size, practised: score(list), never: score(far), hard5: score(far.filter(p => HARD.includes(p.family))), 'never, may ask': score(far, { help: true, teacher }) }); }
  return { rows, did, links: [...map.memory.links ?? []].map(([k, who]) => [k, who.size]) };
}
if (isMainThread && process.argv[1].endsWith('lessons.mjs')) {
  const [, , maps, rounds, wrong = '.3', starts = 'easy,all'] = process.argv, names = Object.keys(WAYS).filter(n => !PICK || PICK.includes(n)), sides = starts.split(',').flatMap(starter => names.map(way => ({ starter, way }))), res = await pool(import.meta.url, sides.flatMap(s => Array.from({ length: +maps }, (_, i) => ({ ...s, seed: +(process.env.SEED ?? 700) + i, rounds: +rounds, wrong: +wrong })))), of = i => res.slice(i * maps, (i + 1) * maps);
  sides.forEach((s, i) => { const l = of(i).map(o => o.rows), base = of(i - i % names.length).map(o => o.rows); console.log(`\nstart ${s.starter}, ${s.way}`, JSON.stringify(of(i)[0].did)); l[0].forEach((_, r) => console.log(Object.keys(l[0][r]).map(k => `${k} ${mean(l.map(o => o[r][k])).toFixed(['calls', 'coached', 'round', 'never right'].includes(k) ? 0 : 2)}`).join('  '))); console.log('against no coach:', ['practised', 'never', 'hard5', 'never, may ask'].map(k => { const d = l.map((o, m) => o.at(-1)[k] - base[m].at(-1)[k]); return `${k} ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`; }).join(', ')); });
  writeFileSync(new URL('results/lessons.json', import.meta.url), JSON.stringify(sides.map((s, i) => ({ ...s, maps: of(i) })), null, 1));
}
