// Why does Lifeline ask so much, and what makes it ask less without getting worse? node asks.mjs <maps> <rounds> [share the stand-in gets wrong]
// Every side practises the same puzzles in the same order. Practice before the first question ("alone" or in Solo) is listed on its own.
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';

export const SIDES = {
  'today': {},
  'choices from Solo': { solo: 5 },
  'alone first': { alone: 5 },
  'choices from Solo, alone first': { solo: 5, alone: 5 },
  'Solo\'s worked examples': { examples: true },
  'Solo\'s examples and choices': { examples: true, solo: 5 },
  'never the same question twice': { once: true },
  'two questions a puzzle': { most: 2 },
  'notes': { set: { notes: 'on' } },
  'notes, avoided after one failure': { set: { notes: 'on', noteFails: 1 } },
  'notes, never avoided': { set: { notes: 'on', noteFails: 99 } },
  'Solo\'s examples and choices, notes': { examples: true, solo: 5, set: { notes: 'on' } },
  'Solo\'s examples and choices, notes, not after a wrong answer': { examples: true, solo: 5, set: { notes: 'on', askWhen: 'stuck' } }
};
const find = (E, id) => E.T[id].text;
export const load = () => new Function(read('src/engine.js') + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, solveSteps, later, isRight, shuffled, chance, hash, lower };')();
export default function run({ side, seed, rounds, wrong }) {
  const s = SIDES[side], E = load(), { MEM } = E, map = E.newMap(seed), all = E.shuffled(E.PRACTICE, 1, 0), far = E.shuffled(fresh(5551), 4, 0), stand = standIn(E, wrong), asked = new Set(), failed = new Set(); let again = 0;
  if (s.solo) { for (let i = 0; i < s.solo; i++) for (const p of E.shuffled(all, seed, 50 + i)) E.solve(map, p); }
  E.SET.fill = 'memory'; if (s.most) E.SET.maxAsks = s.most; Object.assign(E.SET, s.set ?? {}); const mem = MEM.memoryOf(map); if (s.examples) MEM.teach(mem, E.PRACTICE.flatMap(MEM.examplesFrom));
  const keyOf = (t, th) => t.id + '|' + th.lines.map(l => l.sentence).join('|'); let now = [];
  const teacher = (t, th, avoid) => { const k = keyOf(t, th); if (asked.has(k)) again++; if (s.once && failed.has(k)) { now.skipped = (now.skipped ?? 0) + 1; return null; } asked.add(k); now.push(k); return stand(t, th, avoid); }, asks = l => l.filter(x => x.requests).length;
  const test = help => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return l => { const r = l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return E.solve(c, p, { help, teacher: stand, learning: false }); }); return { right: mean(r.map(t => +E.isRight(t))), calls: mean(r.map(t => asks(t.asks ?? []))) }; }; };
  if (s.alone) for (let i = 0; i < s.alone; i++) for (const p of E.shuffled(all, seed, 70 + i)) E.solve(map, p);
  const row = more => { const f = test(true), a = f(all), b = f(far); return { ...more, practised: a.right, 'its calls': a.calls, never: b.right, 'never calls': b.calls }; }, out = [row({ calls: 0, lessons: 0, repeats: 0, wrong: 0, 'fine though wrong': 0 })];
  for (let i = 0; i < rounds; i++) {
    let calls = 0, lessons = 0, told = 0, was = again, fine = 0, off = 0;
    for (const p of E.shuffled(all, seed, i)) { now = []; const t = E.solve(map, p, { help: true, teacher }); calls += now.length; lessons += t.asks.filter(a => a.learned).length; if (t.again === 'its answer was wrong') told += now.length; if (!E.isRight(t)) { const good = new Set(MEM.examplesFrom(p).map(x => MEM.low(MEM.put(find(E, x.t), x.by)))); for (const x of t.asks) if (x.requests && x.wrote) { off++; if (good.has(MEM.low(x.wrote))) fine++; } } if (!E.isRight(t)) now.forEach(k => failed.add(k)); }
    out.push(row({ calls: calls / all.length, lessons: lessons / Math.max(1, calls), repeats: (again - was) / Math.max(1, calls), wrong: told / Math.max(1, calls), 'fine though wrong': fine / Math.max(1, off) }));
  }
  return out;
}
if (isMainThread && process.argv[1].endsWith('asks.mjs')) {
  const [, , maps, rounds, wrong = '.3'] = process.argv, names = Object.keys(SIDES), jobs = names.flatMap(side => Array.from({ length: +maps }, (_, i) => ({ side, seed: 400 + i, rounds: +rounds, wrong: +wrong }))), t0 = Date.now(), res = await pool(import.meta.url, jobs), of = i => res.slice(i * maps, (i + 1) * maps);
  names.forEach((n, i) => { console.log('\n' + n); const l = of(i); l[0].forEach((_, r) => console.log(r, Object.keys(l[0][r]).map(k => `${k} ${mean(l.map(o => o[r][k])).toFixed(2)}`).join('  '))); const last = l.map((o, m) => o.at(-1).never - of(0)[m].at(-1).never), total = mean(l.map(o => o.reduce((a, r) => a + r.calls, 0) * 173)); console.log(`calls in all ${total.toFixed(0)}, never practised against today ${(100 * mean(last)).toFixed(1)} ±${(100 * margin(last)).toFixed(1)}`); });
  writeFileSync(new URL(`results/asks-${wrong}.json`, import.meta.url), JSON.stringify(names.map((n, i) => ({ side: n, maps: of(i) })), null, 1)); console.log(((Date.now() - t0) / 1000).toFixed(0), 's');
}
