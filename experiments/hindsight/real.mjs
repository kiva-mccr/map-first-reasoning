// Practice, or real questions after it, with a real LLM filling the blanks. The sides are those of sides.mjs.
// node real.mjs <folder> <model> "<side/side>" <maps> <rounds> <first map> <pack seed> [all|easy] [who looks back: a model]
import { appendFileSync } from 'node:fs';
import { llm } from '../made-up/llm.mjs';
import * as L from './look-back.mjs';
import { LATER, live, PRACTICE, practise, questions, score } from './sides.mjs';
const [, , folder, model, sides, maps, rounds, first, pack, starter = 'all', eye = model] = process.argv;
const { ask } = llm(folder, model);
const look = eye === model ? ask : llm(folder, eye).ask;
const t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++)
  for (const side of sides.split('/')) {
    const E = L.load({ starter });
    const map = E.newMap(seed);
    const think = (m, p) => E.later(E.solveSteps(m, p, { help: true, back: true, helper: model }), ask);
    const after = side in LATER;
    const did = await practise(E, map, after ? {} : PRACTICE[side], { rounds: +rounds, think, llm: { ask: look } });
    if (after) {
      const quiet = (m, p) => E.later(E.solveSteps(m, p, { help: true, learning: false, helper: model }), ask);
      Object.assign(did, await live(E, map, LATER[side], questions(E, map, +pack), quiet));
    }
    const row = { side, seed, model, eye, starter, ...did, ...score(E, map, +pack) };
    const text = JSON.stringify(row, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v));
    appendFileSync(new URL('results/real.jsonl', import.meta.url), text + '\n');
    console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', text);
  }
process.exit(0);
