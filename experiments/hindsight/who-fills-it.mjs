// Second check, for a map that lacks lessons (small start): it can't mend these wrong thoughts by itself. The LLM names the step that went
// wrong and the missing step, and writes it. Against luck naming both, with the same LLM writing, told the right answer or not.
// node who-fills-it.mjs <folder with node-llama-cpp and gguf/> <model> <maps> <first map> [wrong thoughts a map]
import { appendFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { llm } from '../made-up/llm.mjs';
import { better, blame, unknown, write } from './llm-look.mjs';
import { good, load, mend } from './look-back.mjs';
const [, , folder, model, maps, first, most = 20] = process.argv;
const { ask } = llm(folder, model);
/* The same request without the line that gives the answer away. */
const untold = (messages, grammar) =>
  ask(
    messages.map((m, i) => (i < messages.length - 1 ? m : { ...m, content: m.content.replace(/\n\(The right answer.*$/, '') })),
    grammar
  );
const rows = [];
const t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++) {
  const E = load({ starter: 'easy' });
  const map = E.newMap(seed);
  const teacher = standIn(E, 0.3);
  let last = [];
  for (let r = 0; r < 4; r++)
    last = E.shuffled(E.PRACTICE, seed, r).map(p => E.solve(map, p, { help: true, back: true, teacher }));
  let n = 0;
  for (const th of last.filter(t => !E.isRight(t) && t.hops.length && !mend(E, map, t))) {
    const gaps = th.hops.map((_, i) => unknown(E, map, th, i));
    const open = gaps.flatMap((l, i) => (l.length ? [i] : []));
    if (!open.length) continue;
    if (n++ >= +most) break;
    const draw = k => E.chance(seed, E.hash(th.puzzle.id), k);
    const said = await blame(th, ask);
    const i = open.reduce((a, b) => (Math.abs(b - said) < Math.abs(a - said) ? b : a));
    const k = await better(th, i, gaps[i].map(o => o.sentence), ask);
    const li = open[Math.floor(draw(1) * open.length)];
    const lo = gaps[li][Math.floor(draw(2) * gaps[li].length)];
    const ok = r => +!!(r.end && good(E, r.end));
    const row = { seed, id: th.puzzle.id };
    row['LLM names it, told the answer'] = ok(await write(E, map, th, i, gaps[i][k].id, ask));
    row['LLM names it, not told'] = ok(await write(E, map, th, i, gaps[i][k].id, untold));
    row['luck names it, told the answer'] = ok(await write(E, map, th, li, lo.id, ask));
    row['luck names it, not told'] = ok(await write(E, map, th, li, lo.id, untold));
    /* If every missing step were written truly: the most that one step can mend. */
    row['any one step, written truly'] = 0;
    for (const j of open)
      for (const o of gaps[j])
        if (!row['any one step, written truly'])
          row['any one step, written truly'] = ok(await write(E, map, th, j, o.id, null, standIn(E, 0)));
    rows.push(row);
  }
  console.log(seed, rows.length, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const out = Object.fromEntries(Object.keys(rows[0]).slice(2).map(k => [k, +(100 * mean(rows.map(r => r[k]))).toFixed(1)]));
console.log(model, rows.length, out);
appendFileSync(new URL('results/who-fills-it.jsonl', import.meta.url), JSON.stringify({ model, first: +first, maps: +maps, n: rows.length, ...out }) + '\n');
process.exit(0);
