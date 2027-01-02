// The questions of this trial. node sets.mjs <CLUTRR folder> <questions used before.json> <out folder>
//   test.json: family questions of 4 to 10 steps that nobody read here before. two-practice.json and two-test.json: our
//   own stories in which two ways lead from one person to the other, with no one but those two on both.
import { even } from '../thinking/common.mjs';
import { load, save } from '../thinking/files.mjs';
import { fair, kin } from '../thinking/kin.mjs';
import { read } from '../../parts.mjs';

const [data, used, out] = process.argv.slice(2);
const fine = fair(data);
const all = kin(data, 'test');
const seen = new Set([...even(all, p => p.hops, 12, 7, fine), ...load(used)].map(p => p.id));
save(
  `${out}/test.json`,
  even(
    all,
    p => p.hops,
    50,
    43,
    p => fine(p) && p.hops > 3 && !seen.has(p.id)
  )
);

/* Our own stories, from the same families and sentences as the page's Relay. */
const S = new Function(
  `${read('src/engine.js')}\n${read('src/relay/stories.js')}\nreturn { family, chain, solvable, kinWord, line, chance, KIND };`
)();
function twoWays(set, n, links) {
  for (let go = 0; ; go++) {
    let i = 0;
    const luck = () => S.chance(set, n, go, i++);
    const people = S.family(luck);
    const one = S.chain(people, links, luck);
    if (!one || !S.solvable(one)) continue;
    const ends = [one[0], one.at(-1)];
    let two = null;
    for (let k = 0; k < 60 && !two; k++) {
      const rest = people.filter(p => !one.includes(p) || p === ends[0]);
      const way = S.chain([ends[0], ...rest.filter(p => p !== ends[0])], links - 1, luck);
      if (!way || way[0] !== ends[0]) continue;
      const full = [...way, ends[1]];
      if (S.KIND[S.kinWord(ends[1], way.at(-1))] && S.solvable(full)) two = full;
    }
    if (!two) continue;
    const used = new Set();
    const truth = [];
    const told = [one, two].flatMap(way =>
      way.slice(1).map((p, k) => {
        const pair = luck() < 0.5 ? [way[k], p] : [p, way[k]];
        truth.push([p.name, S.kinWord(p, way[k]), way[k].name]);
        return [luck(), S.line(...pair, luck, used)];
      })
    );
    told.sort((a, b) => a[0] - b[0]);
    return {
      id: `two-${set}-${n}`,
      hops: links,
      story: told.map(t => t[1]).join(' '),
      ask: ends.map(p => p.name),
      question: `How is ${ends[0].name} related to ${ends[1].name}?`,
      answer: S.kinWord(...ends),
      true: truth
    };
  }
}
const many = (set, n, lengths) => Array.from({ length: n }, (_, i) => twoWays(set, i, lengths[i % lengths.length]));
save(`${out}/two-practice.json`, many(901, 100, [2, 3]));
save(`${out}/two-test.json`, many(902, 100, [4, 5, 6]));
