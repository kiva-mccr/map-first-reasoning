// The new start with a real small model, set up like a laptop run of 27 December ("Big start" on everything): Lifeline, hormones off, two rounds, then the 128 held-back puzzles.
// Needs a folder with llm.mjs and a model, as in ../self-improving/lifeline-real.mjs. node real.mjs <folder> <first seed> <maps>
import { appendFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
const [, , folder, first, maps] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(4), SIDES = { 'big start': ['off', 'off'], 'and the step': ['off', 'on'], 'and lessons and step': ['on', 'on'] }, mean = l => l.reduce((a, x) => a + x, 0) / l.length, t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++) for (const side in SIDES) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, THINKING, PRACTICE, HELD, newMap, solveSteps, later, isRight, shuffled };')(), [lessons, unused] = SIDES[side]; Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons, unused });
  const map = E.newMap(seed), list = [...E.PRACTICE, ...(lessons === 'on' ? E.THINKING.puzzles : [])], reqs = t => (t.asks ?? []).reduce((n, a) => n + a.requests, 0); let calls = 0;
  for (let i = 0; i < 2; i++) for (const p of E.shuffled(list, seed, i)) calls += reqs(await E.later(E.solveSteps(map, p, { help: true, helper: 'q17' }), ask));
  const out = { side, seed, 'practice calls': calls }; let i = 0;
  for (const [name, l] of [['stories', E.HELD('story')], ['wording', E.HELD('wording')], ['mixes', E.HELD('mix')], ['new kinds', E.THINKING.held]]) { const r = []; for (const p of l) { map.puzzlesSeen = 1e5 + i++; r.push(await E.later(E.solveSteps(map, p, { help: true, learning: false }), ask)); } out[name] = `${r.filter(E.isRight).length} of ${l.length}`; out[name + ' calls'] = +mean(r.map(reqs)).toFixed(2); }
  console.log(JSON.stringify(out), stats.calls, 'new replies', ((Date.now() - t0) / 1000).toFixed(0), 's'); appendFileSync(new URL('results/real.jsonl', import.meta.url), JSON.stringify(out) + '\n');
}
process.exit(0);
