// Two ways of reading, each with maps of its own. node compare.mjs <practice> <test> <other practice> <other test> [maps] [practice stories each]
// The first two files are read today's way (or any other way), the last two the short way. SET=signs=1,turn=1 sets switches for the short way, OLD=... for the first.
import { lead, meanOf, share, shuffled } from './common.mjs';
import { load } from './files.mjs';
import { HOW, practise, think } from './map.mjs';
const [practiceA, testA, practiceB, testB, maps = 8, each = 400] = process.argv.slice(2), usual = { ...HOW };
const switches = text => Object.fromEntries((text ?? '').split(',').filter(Boolean).map(s => s.split('=')).map(([k, v]) => [k, +v]));
function right(practice, test, set) {
  Object.assign(HOW, usual, switches(set));
  const stories = load(practice), list = load(test), rows = [];
  for (let i = 0; i < +maps; i++) {
    const map = practise(shuffled(stories, 101 + i).slice(0, +each));
    rows.push(list.map(p => +(think(map, p.facts, p.ask, p.marks).answer === p.answer)));
  }
  return { list, mean: meanOf(rows) };
}
const a = right(practiceA, testA, process.env.OLD), b = right(practiceB, testB, process.env.SET), far = a.list.map(p => p.hops > 3);
if (a.list.some((p, i) => p.id !== b.list[i].id)) throw new Error('not the same questions');
const only = l => l.filter((_, i) => far[i]), by = (r, keep) => share(r.mean.filter((_, i) => keep(r.list[i].hops)));
const lengths = [...new Set(a.list.map(p => p.hops))].sort((x, y) => x - y);
for (const [name, r] of [['first', a], ['short', b]]) console.log(name, `4 steps and more: ${share(only(r.mean))}%`, '|', lengths.map(k => `${k}: ${by(r, h => h === k)}`).join('  '));
const d = lead(only(b.mean), only(a.mean));
console.log(`the short way leads by ${d.by.toFixed(1)} points (${d.low.toFixed(1)} to ${d.high.toFixed(1)})`);
