import { kin } from './kin.mjs';
import { practise, think, thread, HOW } from './map.mjs';
import { dream, DREAM } from './dream.mjs';
const [dir, n = 300, nights = 0, sure = 0.5] = process.argv.slice(2);
DREAM.nights = +nights; DREAM.sure = +sure;
const pick = (l, n, seed) => { let s = seed; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; return l.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); };
const train = pick(kin(dir, 'train'), +n, 7).map(p => ({ facts: p.true, ask: p.ask, answer: p.answer }));
const test = kin(dir, 'test');
const map = dream(practise(train), train), by = {};
let shown = 0;
for (const p of test) { const r = think(map, p.true, p.ask); (by[p.hops] ??= []).push(+(r.answer === p.answer)); if (r.answer !== p.answer && shown++ < 4) console.log(p.answer, r.answer, thread(r)); }
console.log('steps', map.steps.size, Object.entries(by).map(([k, l]) => k + ': ' + (100 * l.reduce((a, b) => a + b) / l.length).toFixed(0)).join('  '));
