// The sides of differ.mjs with a real model. node differ-real.mjs <folder with llm.mjs> "<side/side>" <first map> <maps> <rounds> [name of this run's answers] [threads]
// Answers are stored by llm.mjs, so a run that was cut off catches up quickly.
import { appendFileSync } from 'node:fs';
import { SIDES, load, listOf, practise, result } from './differ.mjs';
const [, , folder, sides, first, maps, rounds, name = 'differ', threads = 4] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(+threads, name), t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++) for (const side of sides.split('/')) {
  const E = load(), list = listOf(E), think = (m, p, learning) => E.later(E.solveSteps(m, p, { help: true, back: true, helper: 'Qwen3-1.7B', learning }), ask), alone = (m, p) => E.solve(m, p, { learning: false });
  const { maps: made, calls, did } = await practise(E, SIDES[side], { seed, thoughts: rounds * list.length, list, think }), row = { side, seed, rounds: +rounds, calls, did, ...await result(E, made, alone) };
  appendFileSync(new URL('results/differ-real.jsonl', import.meta.url), JSON.stringify(row, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v) + '\n');
  console.log(side, seed, 'requests', calls, 'new replies', stats.calls, 'old', row.old.pair.toFixed(3), row.old.each.map(x => x.toFixed(3)).join(' '), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
process.exit(0);
