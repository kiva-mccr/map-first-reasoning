// 8 maps against the LLM alone on the same questions. node rank.mjs <practice facts> <test facts> <maps> <practice each> <alone.json...>
import { load, share, shuffled, chance } from './common.mjs';
import { practise, think } from './map.mjs';
const [practice, test, many, each, ...alone] = process.argv.slice(2), all = load(practice), list = load(test), far = p => p.hops > +(process.env.PRACTISED ?? 3);
const maps = Array.from({ length: +many }, (_, i) => practise(shuffled(all, 101 + i).slice(0, +each)));
const right = maps.map(m => list.map(p => +(think(m, p.facts, p.ask).answer === p.answer)));
const mean = list.map((_, i) => right.reduce((a, r) => a + r[i], 0) / maps.length);
const row = (name, l) => { const by = {}; list.forEach((p, i) => (by[p.hops] ??= []).push(l[i])); console.log(name.padEnd(34), Object.entries(by).map(([k, x]) => `${k}: ${share(x)}`).join('  '), '| practised', share(l.filter((_, i) => !far(list[i]))), '| never practised', share(l.filter((_, i) => far(list[i])))); };
row(`map (${many} maps)`, mean);
console.log('  single maps, never practised:', right.map(r => share(r.filter((_, i) => far(list[i])))).join(' '));
for (const f of alone) {
  const said = new Map(load(f).map(a => [a.id, +(a.got === a.answer)])), l = list.map(p => said.get(p.id) ?? 0);
  row(f.split('/').at(-1), l);
  const d = list.map((p, i) => mean[i] - l[i]).filter((_, i) => far(list[i])), luck = chance(5), runs = Array.from({ length: 4000 }, () => { let s = 0; for (let i = 0; i < d.length; i++) s += d[Math.floor(luck() * d.length)]; return (100 * s) / d.length; }).sort((a, b) => a - b);
  console.log(`  the map's lead, never practised: ${(100 * d.reduce((a, b) => a + b, 0) / d.length).toFixed(1)} (${runs[100].toFixed(1)} to ${runs[3899].toFixed(1)})`);
}
