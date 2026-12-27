// Kiva's idea: practise easy, then medium, then hard. node order.mjs <maps> <rounds> [share the stand-in gets wrong] [review: how much of earlier levels to mix in]
// Every side practises the same number of puzzles. "Levels" are the puzzles' own; "routes" goes by how many steps the shortest known way takes.
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { load } from './asks.mjs';
import { pool, mean, margin } from './pool.mjs';
export const HARD = ['next', 'count', 'liars', 'kinds', 'least'], ORDERS = ['mixed', 'levels', 'routes', 'hard first'];
const easyKinds = ['swap', 'chaser', 'place', 'late'];
export const levelOf = p => p.level ? p.level - 1 : easyKinds.includes(p.family) ? 0 : 1;                    // 0 easy, 1 medium, 2 hard
/* Next puzzle. One in four comes from the levels already passed. Up a level when 8 of the last 10 tries on it were right first time, each puzzle
   on it was met at least twice, or it was met six times without that. */
export function teacherOrder(E, list, how, seed, review = .25) {
  const level = how === 'routes' ? (() => { const n = p => MEMlen(E, p), all = list.map(n).sort((a, b) => a - b), a = all[Math.floor(all.length / 3)], b = all[Math.floor(2 * all.length / 3)]; return p => n(p) <= a ? 0 : n(p) <= b ? 1 : 2; })() : how === 'hard first' ? p => 2 - levelOf(p) : levelOf;
  const steps = [0, 1, 2].map(l => list.filter(p => level(p) === l)); let at = 0, i = 0, n = 0, last = []; while (!steps[at].length) at++;
  const pick = l => E.shuffled(l, seed, 300 + Math.floor(i / l.length))[i++ % l.length];
  return { next() { n++; const back = steps.slice(0, at).flat(); return at === 3 ? pick(list) : back.length && E.chance(seed, 61, n) < review ? back[Math.floor(E.chance(seed, 62, n) * back.length)] : pick(steps[at]); },
    heard(p, ok) { if (at === 3 || level(p) !== at) return; last.push(ok); const all = steps[at].length, good = last.slice(-20).filter(Boolean).length / 20; if (last.length >= 2 * all && good >= .8 || last.length >= 4 * all) { at++; last = []; while (at < 3 && !steps[at].length) at++; } }, get level() { return at; } };
}
const MEMlen = (E, p) => { const seen = new Set(), rows = p.table, end = rows.find(r => r[0] === 'answer'); const walk = r => { if (!r || seen.has(r[1])) return; seen.add(r[1]); const from = r[4]?.from ?? Object.values(r[2]).map(b => b[1]); from.filter(Boolean).forEach(s => walk(rows.find(x => x[1] === s))); }; walk(end); return seen.size; };
export default function run({ order, starter, seed, rounds, wrong, review }) {
  const E = load(), { MEM } = E, map = E.newMap(seed), list = E.PRACTICE, far = fresh(5551), teacher = standIn(E, wrong); Object.assign(E.SET, { fill: 'memory', starter, notes: 'on', askWhen: 'stuck' }); MEM.memoryOf(map);
  const plan = order === 'mixed' ? null : teacherOrder(E, list, order, seed, review), rows = []; let calls = 0, n = 0;
  const score = (l, help) => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(c, p, { help, teacher, learning: false })); })); };
  const report = [1, 2, 3, 6, 10, 16].filter(r => r <= rounds);
  for (let r = 1; r <= rounds; r++) { for (let i = 0; i < list.length; i++, n++) { const p = plan ? plan.next() : E.shuffled(list, seed, r)[i], t = E.solve(map, p, { help: true, teacher }); calls += t.asks.reduce((a, x) => a + x.requests, 0); plan?.heard(p, E.isRight(t.first ?? t)); }
    if (report.includes(r)) rows.push({ round: r, calls, easy: score(list.filter(p => levelOf(p) === 0), true), level: plan ? plan.level : 3, practised: score(list, true), never: score(far, true), 'never, hard five': score(far.filter(p => HARD.includes(p.family)), true), 'never, no LLM': score(far, false) }); }
  return rows;
}
if (isMainThread && process.argv[1].endsWith('order.mjs')) {
  const [, , maps, rounds, wrong = '.3'] = process.argv, sides = process.argv[5] === 'review' ? ['easy', 'all'].flatMap(starter => [0, .1, .2, .35, .5].map(review => ({ starter, order: 'levels', review }))) : ['easy', 'all'].flatMap(starter => ORDERS.map(order => ({ starter, order }))), res = await pool(import.meta.url, sides.flatMap(s => Array.from({ length: +maps }, (_, i) => ({ ...s, seed: 600 + i, rounds: +rounds, wrong: +wrong })))), of = i => res.slice(i * maps, (i + 1) * maps), t0 = Date.now();
  sides.forEach((s, i) => { const l = of(i), width = sides.length / 2, base = of(i - i % width); console.log(`\nstart ${s.starter}, ${s.order}${s.review === undefined ? '' : ', review ' + s.review}`); l[0].forEach((_, r) => console.log(Object.keys(l[0][r]).map(k => `${k} ${mean(l.map(o => o[r][k])).toFixed(k === 'calls' || k === 'round' ? 0 : 2)}`).join('  '))); console.log('against the first, at the end:', ['practised', 'never', 'never, hard five'].map(k => { const d = l.map((o, m) => o.at(-1)[k] - base[m].at(-1)[k]); return `${k} ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`; }).join(', ')); });
  writeFileSync(new URL(`results/order${process.argv[5] ? '-review' : ''}.json`, import.meta.url), JSON.stringify(sides.map((s, i) => ({ ...s, maps: of(i) })), null, 1));
}
