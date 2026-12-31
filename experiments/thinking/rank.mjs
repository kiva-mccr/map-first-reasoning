// 8 maps against the LLM alone on the same questions. node rank.mjs <practice facts> <test facts> <maps> <practice each> <alone.json...>
import { share, shuffled, meanOf, lead } from './common.mjs';
import { load } from './files.mjs';
import { practise, think } from './map.mjs';
const [practice, test, many, each, ...alone] = process.argv.slice(2), all = load(practice), list = load(test), far = p => p.hops > +(process.env.PRACTISED ?? 3);
const maps = Array.from({ length: +many }, (_, i) => practise(shuffled(all, 101 + i).slice(0, +each)));
const right = maps.map(m => list.map(p => +(think(m, p.facts, p.ask).answer === p.answer)));
const mean = meanOf(right);
const row = (name, l) => { const by = {}; list.forEach((p, i) => (by[p.hops] ??= []).push(l[i])); console.log(name.padEnd(34), Object.entries(by).map(([k, x]) => `${k}: ${share(x)}`).join('  '), '| practised', share(l.filter((_, i) => !far(list[i]))), '| never practised', share(l.filter((_, i) => far(list[i])))); };
row(`map (${many} maps)`, mean);
console.log('  single maps, never practised:', right.map(r => share(r.filter((_, i) => far(list[i])))).join(' '));
for (const f of alone) {
  const said = new Map(load(f).map(a => [a.id, +(a.got === a.answer)])), l = list.map(p => said.get(p.id) ?? 0);
  row(f.split('/').at(-1), l);
  const only = x => x.filter((_, i) => far(list[i])), { by, low, high } = lead(only(mean), only(l));
  console.log(`  the map's lead, never practised: ${by.toFixed(1)} (${low.toFixed(1)} to ${high.toFixed(1)})`);
}
