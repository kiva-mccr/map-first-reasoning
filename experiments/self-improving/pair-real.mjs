// The sides of pair.mjs with a real model. node pair-real.mjs <folder with llm.mjs> <side> <first map> <maps> <rounds>
// Answers are stored by llm.mjs, so a run that was cut off catches up quickly.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fresh } from './fresh.mjs';
import { SET, SIDES, LATER, load, practise, score, sums } from './pair.mjs';
const [, , folder, side, first, maps, rounds] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(4, 'pair'), file = new URL('results/pair-real.json', import.meta.url), HELPER = 'Qwen3-1.7B';
for (let seed = +first; seed < +first + +maps; seed++) {
  const E = load(); Object.assign(E.SET, SET); const alone = (m, p) => E.solve(m, p, { learning: false }), think = (m, p, learning) => E.later(E.solveSteps(m, p, { help: true, helper: HELPER, learning }), ask);
  const { maps: made, calls, did } = await practise(E, SIDES[side] ?? LATER[side], { seed, thoughts: rounds * E.PRACTICE.length, list: E.PRACTICE, think }), far = await score(E, made, fresh(6613), alone);
  const lessons = made.map(m => [...m.memory.patterns.values()].filter(p => p.x.puzzle).map(p => ({ says: E.MEM.inWords(p), step: p.t, trusted: E.MEM.trusted(p), helped: p.helped?.size ?? 0, from: p.x.puzzle }))), sizes = made.map(m => m.memory.patterns.size);
  const row = { side, seed, rounds: +rounds, calls, did, sizes, practised: sums(await score(E, made, E.PRACTICE, alone)), never: sums(far), story: sums(far, 'story'), wording: sums(far, 'wording'), mix: sums(far, 'mix'), lessons };
  const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []; writeFileSync(file, JSON.stringify([...all.filter(r => r.side !== side || r.seed !== seed), row], null, 1));
  console.log(side, seed, 'calls', calls, 'made', stats.calls, JSON.stringify(did), 'patterns', sizes.join(), ...['practised', 'never', 'story', 'wording', 'mix'].map(k => `${k} ${(100 * row[k].pair).toFixed(1)} (${row[k].each.map(x => (100 * x).toFixed(0))})`));
}
process.exit(0);
