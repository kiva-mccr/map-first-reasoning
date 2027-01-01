// Picks questions that no test in this folder has used, all of 4 steps or more. node fresh.mjs <data> <out.json> <each length>
import { kinLast, fair } from './kin.mjs';
import { even } from './common.mjs';
import { save } from './files.mjs';
const [data, out, each = 20] = process.argv.slice(2), fine = fair(data), all = kinLast(data), used = new Set();
const take = (many, seed, ok = () => true) => {
  const l = even(all, p => p.hops, many, seed, p => fine(p) && !used.has(p.id) && ok(p));
  for (const p of l) used.add(p.id);
  return l;
};
// The same picks as in last.mjs and page/build.mjs, so that they can be left out here.
take(20, 11);
take(10, 11);
take(12, 11, p => p.hops > 3);
const list = take(+each, 23, p => p.hops > 3);
save(out, list);
console.log(list.length, Object.entries(Object.groupBy(list, p => p.hops)).map(([k, l]) => `${k}: ${l.length}`).join('  '));
