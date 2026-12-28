// The checks with a stand-in for the LLM: maps practise as in the queue of 27 December, then think about puzzles never practised.
// node trial.mjs <maps> <first seed> "<arm/arm>" [pack seed] [start: nothing|philosophy]. An arm is off, or switches joined by +: whole, perfect (a checker that is never wrong), and w<x>r<y> (a checker that lets x% of false thoughts through and stops y% of true ones). "test" only switches the checks on after practice.
import { isMainThread } from 'node:worker_threads'; import { writeFileSync, mkdirSync } from 'node:fs';
import { engine, runNow, FREE } from './engine.mjs'; import { never } from './held.mjs'; import { world, judge, FALSE } from './truth.mjs';
import { standIn } from '../../test/lifeline.mjs'; import { pool, mean, margin } from '../self-improving/pool.mjs';
export const verdict = (E, th, c, id) => judge(th.world ??= world(th.puzzle), th.puzzle, id, Object.fromEntries(c.fillers.map(f => [f.blank, f.words])));
export const bads = (E, th, isFree) => { const W = world(th.puzzle), bad = new Set(); let n = 0; for (const l of th.lines) if (l.template && !isFree.has(l.template)) { n++; const v = judge(W, th.puzzle, l.template, Object.fromEntries(l.fillers.map(f => [f.blank, f.words]))); if (FALSE.has(v)) bad.add(l.n); } return { bad, n }; };
const free = new Set(FREE);
export default function run({ arm, seed, pack, start }) {
  const E = engine(), parts = arm.split('+'), late = parts.includes('test'), m = parts.map(p => /^w(\d+)r(\d+)$/.exec(p)).find(Boolean), checker = m || parts.includes('perfect');
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', patterns: 'off', lessons: start === 'nothing' ? 'off' : 'on', unused: start === 'nothing' ? 'off' : 'on' });
  let looked = 0; const believes = (th, c, id) => { looked++; const v = verdict(E, th, c, id), wrong = FALSE.has(v); if (!m) return !wrong; return E.chance(E.hash(th.puzzle.id + c.sentence), 77) < (wrong ? +m[1] : 100 - m[2]) / 100; };
  const on = () => Object.assign(E.SET, { whole: parts.includes('whole') ? 'on' : 'off', believe: checker ? 'ask' : 'off' }); if (!late) on();
  const map = E.newMap(seed), list = [...E.PRACTICE, ...(start === 'nothing' ? [] : E.THINKING.puzzles)], how = { help: true, back: true, teacher: standIn(E, .3) }, asks = t => (t.asks ?? []).reduce((n, a) => n + (a.requests || 0), 0); let calls = 0;
  for (let i = 0; i < 3; i++) for (const p of E.shuffled(list, seed, i)) calls += asks(runNow(E.solveSteps(map, p, how), believes));
  const out = { 'LLM calls in practice, a puzzle': calls / 3 / list.length, 'checks in practice, a puzzle': looked / 3 / list.length }; on(); looked = 0;
  const res = never(pack).map((p, i) => { map.puzzlesSeen = 1e6 + i; const t = runNow(E.solveSteps(map, p, { ...how, learning: false }), believes), th = t.first ?? t, { bad, n } = bads(E, th, free), rest = E.restedOn(th); return { p, ok: +E.isRight(th), none: +(th.answer === null), n, bad: bad.size, rests: +[...bad].some(b => rest.has(b)), asks: asks(t) }; });
  const S = (l, f) => mean(l.map(f)), old = res.filter(x => !x.p.thinking), th = res.filter(x => x.p.thinking);
  Object.assign(out, { right: S(res, x => x.ok), 'right, older kinds': S(old, x => x.ok), 'right, thinking kinds': S(th, x => x.ok), 'no answer': S(res, x => x.none), 'wrong answer given': S(res, x => +(!x.ok && !x.none)), 'false thoughts, of all': res.reduce((a, x) => a + x.bad, 0) / res.reduce((a, x) => a + x.n, 0), 'rests on a false thought': S(res, x => x.rests), 'LLM calls, a puzzle': S(res, x => x.asks), 'checks, a puzzle': looked / res.length });
  for (const f of new Set(res.map(x => x.p.family))) out['- ' + f] = S(res.filter(x => x.p.family === f), x => x.ok); return out;
}
if (isMainThread && process.argv[1]?.endsWith('trial.mjs')) {
  const [, , n, first, arms, pack = 71001, start = 'philosophy'] = process.argv, names = arms.split('/'), t0 = Date.now(); never(+pack);
  const res = await pool(import.meta.url, names.flatMap(arm => Array.from({ length: +n }, (_, i) => ({ arm, seed: +first + i, pack: +pack, start })))), of = Object.fromEntries(names.map((a, i) => [a, res.slice(i * n, (i + 1) * n)]));
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/trial-${start}-${first}.json`, import.meta.url), JSON.stringify(of, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
  const per = k => / a puzzle/.test(k) ? 1 : 100; console.log(''.padEnd(34) + names.map(a => a.slice(0, 17).padEnd(18)).join(''));
  for (const k of Object.keys(res[0])) console.log(k.padEnd(34) + names.map((a, i) => { const x = per(k), d = of[a].map((r, j) => x * (r[k] - of[names[0]][j][k])), f = x === 1 ? 2 : 0; return `${(x * mean(of[a].map(r => r[k]))).toFixed(f || 1)}` + (i ? ` (${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(f || 1)}±${margin(d).toFixed(f || 1)})` : ''); }).map(s => s.padEnd(18)).join(''));
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
