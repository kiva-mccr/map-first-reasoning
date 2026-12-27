// Kiva's rule: when right answers stop going up, ask more, for something else. node more.mjs <maps> <rounds> [share the stand-in gets wrong]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { load } from './asks.mjs';
import { HARD } from './order.mjs';
import { pool, mean, margin } from './pool.mjs';
const WAYS = { 'only when stuck': { askWhen: 'stuck' }, 'also when wrong': { askWhen: 'wrong too' }, 'more on puzzles that keep failing': { askWhen: 'stuck', askMore: 'on' }, 'more, without a limit': { askWhen: 'stuck', askMore: 'on', pushMost: 1e9 } };
export default function run({ way, starter, seed, rounds, wrong }) {
  const E = load(), { MEM } = E, map = E.newMap(seed), list = E.PRACTICE, far = fresh(5551), teacher = standIn(E, wrong), ever = new Set(), rows = []; Object.assign(E.SET, { fill: 'memory', starter, notes: 'on' }, WAYS[way]); MEM.memoryOf(map); let calls = 0;
  const score = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(c, p, { help: true, teacher, learning: false })); })); };
  for (let r = 1; r <= rounds; r++) { let now = 0; for (const p of E.shuffled(list, seed, r)) { const t = E.solve(map, p, { help: true, teacher }); now += t.asks.reduce((a, x) => a + x.requests, 0); if (E.isRight(t.first ?? t)) ever.add(p.id); } calls += now;
    if ([1, 4, 8, 16, 30].includes(r) || r === rounds) rows.push({ round: r, calls, now, 'never right': list.length - ever.size, practised: score(list), never: score(far), 'never, hard five': score(far.filter(p => HARD.includes(p.family))) }); }
  return rows;
}
if (isMainThread && process.argv[1].endsWith('more.mjs')) {
  const [, , maps, rounds, wrong = '.3'] = process.argv, names = Object.keys(WAYS), sides = ['easy', 'all'].flatMap(starter => names.map(way => ({ starter, way }))), res = await pool(import.meta.url, sides.flatMap(s => Array.from({ length: +maps }, (_, i) => ({ ...s, seed: 650 + i, rounds: +rounds, wrong: +wrong })))), of = i => res.slice(i * maps, (i + 1) * maps);
  sides.forEach((s, i) => { const l = of(i), base = of(i - i % names.length); console.log(`\nstart ${s.starter}, ${s.way}`); l[0].forEach((_, r) => console.log(Object.keys(l[0][r]).map(k => `${k} ${mean(l.map(o => o[r][k])).toFixed(['calls', 'round', 'now', 'never right'].includes(k) ? 0 : 2)}`).join('  '))); console.log('against the first, at the end:', ['practised', 'never', 'never, hard five'].map(k => { const d = l.map((o, m) => o.at(-1)[k] - base[m].at(-1)[k]); return `${k} ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`; }).join(', ')); });
  writeFileSync(new URL('results/more.json', import.meta.url), JSON.stringify(sides.map((s, i) => ({ ...s, maps: of(i) })), null, 1));
}
