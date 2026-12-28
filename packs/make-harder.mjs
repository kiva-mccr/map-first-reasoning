// Writes harder-puzzles-1.json: the puzzles of make.js, each with its shortest right route and its level. Never edit
// the JSON by hand: node packs/make-harder.mjs
// make.js stays an ordinary script of its own, because the trials in experiments/ run it with other random seeds.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { read } from '../parts.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
new Function('require', 'process', readFileSync(here + 'make.js', 'utf8'))(createRequire(import.meta.url), {
  argv: ['', '', here]
});
const pack = JSON.parse(readFileSync(here + 'harder-puzzles-1.json', 'utf8'));

/* The engine takes its steps from the pack, so it is loaded once the new one is there. */
const { T, TO, startThread, needsMet, lookUp, isRight } = new Function(
  read('src/engine.js') + '\nreturn { T, TO, startThread, needsMet, lookUp, isRight };'
)();
const possible = th =>
  TO.filter(id => !['goal', 'split', 'need'].includes(id) && needsMet(T[id], th.lines) && lookUp(T[id], th));
function take(th, id) {
  const f = lookUp(T[id], th);
  const line = {
    n: th.lines.length + 1,
    label: f.label,
    template: id,
    sentence: f.sentence,
    kind: T[id].makes,
    fillers: f.fillers,
    from: f.from
  };
  return {
    ...th,
    lines: [...th.lines, line],
    hops: [...th.hops, id],
    last: id,
    ...(id === 'answer' && { done: true, answer: f.fillers[0].words })
  };
}
function shortest(p) {
  for (let threads = [startThread(p)]; threads.length;) {
    const next = [];
    const seen = new Set();
    let best = null;
    for (const th of threads)
      for (const id of possible(th)) {
        const n = take(th, id);
        if (n.done) {
          if (isRight(n)) best ??= n;
          continue;
        }
        const key =
          n.lines
            .map(l => l.label)
            .sort()
            .join('|') + n.last;
        if (!seen.has(key)) {
          seen.add(key);
          next.push(n);
        }
      }
    if (best) return best.hops;
    threads = next.slice(0, 3000);
  }
  throw new Error(`No right route for ${p.id}`);
}
for (const p of pack.puzzles) {
  p.route = shortest(p);
  p.level = p.route.length >= 5 ? 3 : 2;
}
writeFileSync(here + 'harder-puzzles-1.json', JSON.stringify(pack));
const count = held => pack.puzzles.filter(p => p.held === held).length;
console.log(
  `${count(false)} puzzles to practise, held back: ${count('story')} new stories, ${count('wording')} new wordings, ${count('mix')} mixes`
);
