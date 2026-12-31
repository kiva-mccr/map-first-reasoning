// How sure the differences are: each way against answering from the story, on the same questions. Whole stories are drawn again 4,000 times, since four questions share a story.
// node compare.mjs <data> <part> <stories> <answers.json>
import { readFileSync } from 'node:fs';
import { stories } from './stories.mjs';
const [, , data, part, many, file] = process.argv, all = JSON.parse(readFileSync(file, 'utf8')), qs = stories(data, part).slice(0, +many).flatMap(s => s.questions);
let seed = 7; const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ok = name => qs.map((q, i) => +(all[name][i] === q.right)), base = ok('story');
for (const name of Object.keys(all)) {
  const mine = ok(name), gap = Array.from({ length: +many }, (_, s) => [0, 1, 2, 3].reduce((n, q) => n + mine[s * 4 + q] - base[s * 4 + q], 0)), draws = [];
  for (let d = 0; d < 4000; d++) { let sum = 0; for (let s = 0; s < gap.length; s++) sum += gap[Math.floor(luck() * gap.length)]; draws.push(100 * sum / qs.length); }
  draws.sort((a, b) => a - b); const pc = n => (100 * n / qs.length).toFixed(1);
  console.log(name.padEnd(22), 'right', pc(mine.reduce((a, b) => a + b, 0)), 'against the story', pc(gap.reduce((a, b) => a + b, 0)), 'range', draws[100].toFixed(1), 'to', draws[3899].toFixed(1));
}
