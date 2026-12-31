// Picks the last test. node last.mjs <data> <out folder>
import { kinLast, fair } from './kin.mjs';
import { even } from './common.mjs';
import { save } from './files.mjs';
const [data, out] = process.argv.slice(2), list = even(kinLast(data), p => p.hops, 20, 11, fair(data));
save(`${out}/last.json`, list);
save(`${out}/last27.json`, list.slice(0, 27));
console.log(list.length);
