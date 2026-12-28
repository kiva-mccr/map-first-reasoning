// losses.mjs with a real small model, set up as in the queue of 27 December: big start, notes, ask more, only when stuck, hormones off, 3 rounds over everything and the thinking puzzles.
// Then puzzles never practised: the three kinds that got worse, their mirrors, and the rest. Needs a folder with llm.mjs and a model, as real.mjs. node losses-real.mjs <folder> <first seed> <maps> "<arm/arm>"
import { appendFileSync } from 'node:fs';
import { engineText } from '../engine-2.16.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { FIXES } from './losses-fixes.mjs';
const [, , folder, first, maps, arms] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(4), t0 = Date.now(), NEAR = ['drop', 'giver', 'least', 'gifts', 'most'], pack = fresh(63001);
for (let seed = +first; seed < +first + +maps; seed++) for (const arm of arms.split('/')) {
  const [what, ...fixes] = arm.split('+'), E = new Function(fixes.reduce((s, f) => FIXES[f](s), engineText()) + '\nreturn { SET, PRACTICE, HARDER, THINKING, newMap, solveSteps, later, isRight, shuffled };')(), on = what === 'both' ? 'on' : 'off';
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: on, unused: on, patterns: 'off' });
  const map = E.newMap(seed), reqs = t => (t.asks ?? []).reduce((n, a) => n + a.requests, 0), out = { arm, seed, rounds: 3 }; let calls = 0;
  for (let i = 0; i < 3; i++) for (const p of E.shuffled([...E.PRACTICE, ...E.THINKING.puzzles], seed, i)) calls += reqs(await E.later(E.solveSteps(map, p, { help: true, back: true, helper: 'q17' }), ask));
  out['practice calls'] = calls; let i = 0, more = 0;
  const test = async (name, l) => { let ok = 0; for (const p of l) { map.puzzlesSeen = 1e6 + i++; const t = await E.later(E.solveSteps(map, p, { help: true, learning: false }), ask); ok += E.isRight(t.first ?? t); more += reqs(t); } out[name] = `${ok} of ${l.length}`; };
  for (const f of NEAR) await test(f, pack.filter(p => p.family === f)); for (const k of ['story', 'wording', 'mix']) await test('other ' + k, pack.filter(p => p.held === k && !NEAR.includes(p.family)));
  await test('new kinds', E.THINKING.held); for (const f of NEAR) await test(f + ', practised', E.HARDER.filter(p => p.family === f)); out['test calls'] = more;
  console.log(JSON.stringify(out), stats.calls, 'new replies', ((Date.now() - t0) / 1000).toFixed(0), 's'); appendFileSync(new URL('results/losses-real.jsonl', import.meta.url), JSON.stringify(out) + '\n');
}
process.exit(0);
