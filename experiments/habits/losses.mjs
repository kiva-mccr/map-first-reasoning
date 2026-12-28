// Why some kinds of puzzle get worse with philosophy on. Lifeline as in the queue of 27 December (big start, notes, ask more, only when stuck, hormones off, 3 rounds over
// everything and the thinking puzzles), with a stand-in for the model that is wrong 30% of the time. node losses.mjs <maps> <first seed> "<arm/arm/...>" [rounds] [first pack seed]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { engineText } from '../engine-2.16.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { pool, mean, margin } from '../self-improving/pool.mjs';
import { FIXES } from './losses-fixes.mjs';
const LOST = ['drop', 'giver', 'least'];
/* An arm is off, lessons, step or both, then the fixes to try: both+dropped. */
export default function run({ arm, seed, rounds, pack }) {
  const [what, ...fixes] = arm.split('+'), code = fixes.reduce((s, f) => FIXES[f](s), engineText());
  const E = new Function(code + '\nreturn { SET, MEM, T, PRACTICE, THINKING, HELD, newMap, runPass, solve, isRight, chance, hash, lower };')();
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', patterns: 'off', lessons: /lessons|both/.test(what) ? 'on' : 'off', unused: /step|both/.test(what) ? 'on' : 'off' });
  const how = { help: true, back: true, teacher: standIn(E, .3) }, map = E.newMap(seed), list = [...E.PRACTICE, ...E.THINKING.puzzles], asks = t => (t.asks ?? []).filter(a => a.requests !== 0).length, out = {}; let calls = 0;
  for (let i = 0; i < rounds; i++) for (const t of E.runPass(map, list, how)) calls += asks(t);
  const test = (l, name) => l.map((p, i) => { map.puzzlesSeen = 1e6 + i; const t = E.solve(map, p, { ...how, learning: false }); calls2 += asks(t); return { p, ok: +E.isRight(t.first ?? t), t: t.first ?? t }; }); let calls2 = 0;
  const never = [0, 1, 2].flatMap(i => fresh(pack + i)), res = test(never), prac = test(E.PRACTICE), think = test(E.THINKING.held), share = l => mean(l.map(x => x.ok));
  for (const f of LOST) { out[f] = share(res.filter(x => x.p.family === f)); out[f + ', practised'] = share(prac.filter(x => x.p.family === f)); }
  const others = res.filter(x => !LOST.includes(x.p.family)); out['other stories'] = share(others.filter(x => x.p.held === 'story')); out['other wording'] = share(others.filter(x => x.p.held === 'wording')); out.mixes = share(others.filter(x => x.p.held === 'mix'));
  out['all old kinds'] = share(res); out['new kinds'] = share(think); out.practised = share(prac);
  /* How the wrong ones go wrong: the answer comes straight from a claim the extra step vouched for. */
  for (const f of LOST) { const bad = res.filter(x => x.p.family === f && !x.ok); out[f + ': wrong after "nothing left"'] = bad.filter(({ t }) => t.lines.some(l => l.template === 'settled')).length / res.filter(x => x.p.family === f).length; }
  for (const f of new Set(res.map(x => x.p.family))) for (const h of ['story', 'wording', 'mix']) { const l = res.filter(x => x.p.family === f && x.p.held === h); if (l.length) out[`- ${f} ${h}`] = share(l); }
  out['asks a practice puzzle x100'] = calls / rounds / list.length; return out;
}
if (isMainThread && process.argv[1]?.endsWith('losses.mjs')) {
  const [, , n, first, arms, rounds = 3, pack = 41001] = process.argv, names = arms.split('/'), t0 = Date.now(), res = await pool(import.meta.url, names.flatMap(arm => Array.from({ length: +n }, (_, i) => ({ arm, seed: +first + i, rounds: +rounds, pack: +pack })))), of = Object.fromEntries(names.map((a, i) => [a, res.slice(i * n, (i + 1) * n)]));
  writeFileSync(new URL(`results/losses-${first}.json`, import.meta.url), JSON.stringify(of, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
  console.log(''.padEnd(34) + names.map(a => a.slice(0, 15).padEnd(16)).join('')); for (const k of Object.keys(res[0])) console.log(k.padEnd(34) + names.map((a, i) => { const v = of[a].map(r => 100 * r[k]), d = v.map((x, j) => x - 100 * of[names[0]][j][k]); return `${mean(v).toFixed(0)}` + (i ? ` (${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(0)}±${margin(d).toFixed(0)})` : ''); }).map(s => s.padEnd(16)).join(''));
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
