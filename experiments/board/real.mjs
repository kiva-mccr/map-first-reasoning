// The same with a real LLM, Qwen3 1.7B, on this machine's processor. Each arm practises on its own, since the signs are
// learned in practice, then thinks about puzzles never practised. The LLM's replies are kept in LAB, outside the repository.
// LAB holds node_modules/node-llama-cpp and gguf/q17.gguf. node real.mjs <first seed> <maps> "<arm/arm>" <pack seed> <starter: all|easy>
import { appendFileSync, mkdirSync } from 'node:fs';
import { never } from '../made-up/held.mjs';
import { run } from '../made-up/engine.mjs';
import { llm } from '../made-up/llm.mjs';
import { engine } from './engine.mjs';
import { setUp, why } from './trial.mjs';

const [, , first, maps, arms, pack = 72001, starter = 'all'] = process.argv;
const fill = llm(process.env.LAB ?? '/tmp/lab', 'q17');
const asks = t => (t.asks ?? []).reduce((n, a) => n + (a.requests || 0), 0);
mkdirSync(new URL('results/', import.meta.url), { recursive: true });
for (let seed = +first; seed < +first + +maps; seed++)
  for (const arm of arms.split('/')) {
    const t0 = Date.now();
    const E = engine();
    setUp(E, arm, 'philosophy');
    E.SET.starter = starter;
    const map = E.newMap(seed);
    const list = [...E.PRACTICE, ...E.THINKING.puzzles];
    let calls = 0;
    for (let i = 0; i < 3; i++)
      for (const p of E.shuffled(list, seed, i)) calls += asks(await run(E.solveSteps(map, p, { help: true, back: true, helper: 'q17' }), fill.ask));
    const of = {};
    const row = { starter, seed, arm, practiceCalls: calls, calls: 0, right: 0, older: 0, n: 0, nOlder: 0, why: {}, of };
    for (const [i, p] of never(+pack).entries()) {
      map.puzzlesSeen = 1e6 + i;
      const t = await run(E.solveSteps(map, p, { help: true, learning: false }), fill.ask);
      const w = why(E, t.first ?? t);
      const ok = +(w === 'right');
      row.calls += asks(t);
      row.n++;
      row.right += ok;
      if (!p.thinking) {
        row.nOlder++;
        row.older += ok;
      }
      row.why[w] = (row.why[w] ?? 0) + 1;
      (of[p.family] ??= [0, 0])[0] += ok;
      of[p.family][1]++;
    }
    appendFileSync(new URL('results/real.jsonl', import.meta.url), JSON.stringify(row) + '\n');
    console.log(starter, seed, arm, (100 * row.right / row.n).toFixed(1), 'older', (100 * row.older / row.nOlder).toFixed(1), 'calls', calls, row.calls, JSON.stringify(row.why), ((Date.now() - t0) / 1000).toFixed(0) + ' s, new replies', fill.n);
  }
process.exit(0);
