// node trial.mjs <practice|later|world> <maps> <rounds> <first map> <pack seed> [all|easy] ["side/side"]
import { writeFileSync } from 'node:fs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { LATER, PRACTICE, WORLD } from './sides.mjs';
const [, , trial, maps, rounds, first, pack, starter = 'all', only] = process.argv;
const names = only ? only.split('/') : Object.keys({ practice: PRACTICE, later: LATER, world: WORLD }[trial]);
for (const s of [0, 1, 10, 11, 12]) fresh(+pack + s);
const jobs = names.flatMap(side =>
  Array.from({ length: +maps }, (_, i) => ({ trial, side, seed: +first + i, rounds: +rounds, starter, pack: +pack }))
);
const t0 = Date.now();
const res = await pool(new URL('sides.mjs', import.meta.url).href, jobs);
const of = i => res.slice(i * maps, (i + 1) * maps);
const pc = x => (100 * x).toFixed(1);
const KEYS = ['practised', 'never practised', 'new stories', 'new wording', 'mixes', 'in the world'];
names.forEach((s, i) => {
  console.log('\n' + s);
  for (const k of KEYS.filter(k => k in res[0])) {
    const d = of(i).map((o, m) => o[k] - of(0)[m][k]);
    console.log(`  ${k.padEnd(16)}${pc(mean(of(i).map(o => o[k])))}${i ? `  (${pc(mean(d))} ±${pc(margin(d))})` : ''}`);
  }
  if (res[0].curve) {
    const m = k => mean(of(i).map(o => o[k])).toFixed(0);
    console.log(`  wrong ${m('wrong')}, mended ${m('mended')}, lessons ${m('lessons')}, LLM calls ${m('calls')}`);
    console.log('  first answers by round', res[0].curve.map((_, r) => pc(mean(of(i).map(o => o.curve[r])))).join(' '));
  }
});
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
writeFileSync(
  new URL(`results/${trial}-${starter}-${first}${only ? '-some' : ''}.json`, import.meta.url),
  JSON.stringify(Object.fromEntries(names.map((s, i) => [s, of(i)])), (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v))
);
