// First check: how often does one look back mend a wrong thought? The LLM, luck, "always the last step", and trying everything.
// node who-finds-it.mjs <folder with node-llama-cpp and gguf/> <model> <maps> <first map> [wrong thoughts a map]
import { appendFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { llm } from '../made-up/llm.mjs';
import { better, blame } from './llm-look.mjs';
import { changes, good, load } from './look-back.mjs';
const [, , folder, model, maps, first, most = 20] = process.argv;
const { ask } = llm(folder, model);
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const rows = [];
const t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++) {
  const E = load();
  const map = E.newMap(seed);
  const teacher = standIn(E, 0.3);
  let last = [];
  for (let r = 0; r < 5; r++)
    last = E.shuffled(E.PRACTICE, seed, r).map(p => E.solve(map, p, { help: true, back: true, teacher }));
  for (const th of last.filter(t => !E.isRight(t) && t.hops.length).slice(0, +most)) {
    const all = changes(E, map, th);
    if (!all.length) continue;
    const ok = all.filter(x => good(E, x.end));
    const at = i => all.filter(x => x.i === i);
    const share = l => (l.length ? l.filter(x => ok.includes(x)).length / l.length : 0);
    const i = await blame(th, ask);
    const list = at(i);
    const k = list.length ? await better(th, i, list.map(x => x.sentence), ask) : -1;
    const steps = th.hops.map((_, j) => +at(j).some(x => ok.includes(x)));
    rows.push({
      seed,
      id: th.puzzle.id,
      everything: +!!ok.length,
      'LLM, step': steps[i],
      'LLM, mended': +(k >= 0 && ok.includes(list[k])),
      'luck, step': mean(steps),
      'luck, mended': share(all),
      'last, step': steps.at(-1),
      'last, mended by luck': share(at(th.hops.length - 1)),
      'LLM step, then luck': share(list)
    });
  }
  console.log(seed, rows.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
const out = Object.fromEntries(Object.keys(rows[0]).slice(2).map(k => [k, +(100 * mean(rows.map(r => r[k]))).toFixed(1)]));
console.log(model, rows.length, out);
appendFileSync(new URL('results/who-finds-it.jsonl', import.meta.url), JSON.stringify({ model, first: +first, maps: +maps, n: rows.length, ...out }) + '\n');
process.exit(0);
