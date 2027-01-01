// Picks the puzzles once: practice (2 and 3 steps), tuning (2 to 10). node sets.mjs <data> <out folder> <practice> <tuning, each kind>
import { kin, kinLast, fair } from './kin.mjs';
import { even } from './common.mjs';
import { save } from './files.mjs';
const [data, out, practice = 300, each = 12] = process.argv.slice(2);
const fine = fair(data);
save(`${out}/practice.json`, even(kin(data, 'train'), p => p.hops, practice / 2, 7, fine));
save(`${out}/tune.json`, even(kin(data, 'test'), p => p.hops, +each, 7, fine));
console.log('fair questions:', ['train', 'test'].map(x => { const l = kin(data, x); return `${x} ${l.filter(fine).length} of ${l.length}`; }).join(', '), 'last', kinLast(data).filter(fine).length, 'of', kinLast(data).length);
