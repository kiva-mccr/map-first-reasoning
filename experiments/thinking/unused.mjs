// Picks long questions of the tuning part that no LLM has read here. node unused.mjs <data> <out.json> <each length>
import { kin, fair } from './kin.mjs';
import { even } from './common.mjs';
import { save } from './files.mjs';
const [data, out, each = 50] = process.argv.slice(2), fine = fair(data), all = kin(data, 'test');
// The tuning questions of sets.mjs, so that they can be left out.
const seen = new Set(even(all, p => p.hops, 12, 7, fine).map(p => p.id));
const list = even(all, p => p.hops, +each, 31, p => fine(p) && p.hops > 3 && !seen.has(p.id));
save(out, list);
console.log(list.length, Object.entries(Object.groupBy(list, p => p.hops)).map(([k, l]) => `${k}: ${l.length}`).join('  '));
