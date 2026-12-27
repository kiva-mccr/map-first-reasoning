// The same run as learn.mjs with a real small model filling the blanks, on this machine's processor. Needs node-llama-cpp and a .gguf file.
// Six kinds of puzzle only, because every question to the model takes a second or two here. Maps run one after another and share answers.
// node learn-real.mjs <folder with an llm.mjs that has llm()> <name of the result> <passes> <first seed> <maps> <plain or better>
import { writeFileSync } from 'node:fs';
import { average, run } from './learn.mjs';
const [, , folder, name, passes, first, maps, ask] = process.argv, { llm } = await import(folder + '/llm.mjs'), { ask: model, stats } = await llm(4, 'run'), t0 = Date.now(), runs = [];
for (let i = 0; i < +maps; i++) {
  const rows = await run({ start: 'easy', seed: +first + i, passes: +passes, local: false, kinds: ['carry', 'gifts', 'giver', 'most', 'next', 'kinds'], real: model, set: { ask }, log: r => console.log(i, JSON.stringify(r), stats.calls, 'model calls,', ((Date.now() - t0) / 1000).toFixed(0), 's') });
  runs.push(rows); const passRows = average(runs.map(r => r.map(x => ({ ...x })))).map((r, j) => j ? r : { pass: 0, newRight: r.newRight, newCalls: r.newCalls });
  writeFileSync(new URL(`results/learn-${name}-${ask}.json`, import.meta.url), JSON.stringify({ model: name, ask, maps: runs.length, passes: passRows, runs }, null, 1));
}
process.exit(0);
