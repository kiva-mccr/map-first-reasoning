// Which parts help in the small world: node parts-check.mjs [worlds] [slips] [one plan] [first world]. Worlds 1 to 8 were used while building.
import { ALL as T } from './load.mjs';
import { world, standIns } from './toy.mjs';
const worlds = +(process.argv[2] ?? 8), slips = +(process.argv[3] ?? 0.15);
const all = Object.fromEntries(T.PARTS.map(([k]) => [k, true]));
const plans = { 'no part': {}, ...Object.fromEntries(T.PARTS.map(([k]) => [`only ${k}`, { [k]: true }])), 'all': all, ...Object.fromEntries(T.PARTS.map(([k]) => [`all but ${k}`, { ...all, [k]: false }])) };
const pool = { rooms: { think: 2, tries: 4, extra: 6, judge: 5 }, older: { think: 0, tries: 0, extra: 0, judge: 0 } };
const only = process.argv[4], first = +(process.argv[5] ?? 101);
for (const [name, on] of Object.entries(plans)) {
  if (only && name !== only) continue;
  const got = [];
  for (let seed = first; seed < first + worlds; seed++) {
    const rooms = world(seed), { big, tiny, calls } = standIns({ slips, seed });
    const kept = new Map();
    const keep = async (k, make) => structuredClone(kept.has(k) ? kept.get(k) : (kept.set(k, await make()), kept.get(k)));
    const out = await T.runAll({ rooms, pool, on, big, tiny, keep, tell() {} });
    const r = Object.entries(out.results.all), part = l => l.filter(([, x]) => x.is === 'right').length / l.length;
    const sure = r.filter(([, x]) => x.sure >= 0.5), unsure = r.filter(([, x]) => x.sure < 0.5);
    got.push({ all: part(r), mix: part(r.filter(([k]) => k.includes('mix'))), plain: part(Object.entries(out.results.taught)), sure: sure.length / r.length, rightSure: part(sure), rightUnsure: unsure.length ? part(unsure) : NaN, memory: out.log.at(-1).memory, big: calls.big, tiny: calls.tiny, own: out.log.reduce((s, x) => s + x.own, 0), shown: out.log.reduce((s, x) => s + x.shown, 0), coach: out.log.filter(x => x.coach?.kept).length });
  }
  const mean = k => { const l = got.map(g => g[k]).filter(x => !Number.isNaN(x)); return l.reduce((a, b) => a + b, 0) / (l.length || 1); };
  const dif = got.map(g => g.all - g.plain), md = dif.reduce((a, b) => a + b, 0) / dif.length, se = Math.sqrt(dif.reduce((a, b) => a + (b - md) ** 2, 0) / (dif.length - 1 || 1) / dif.length);
  console.log(name.padEnd(20), ...['all', 'mix', 'plain', 'sure', 'rightSure', 'rightUnsure', 'memory'].map(k => `${k} ${Math.round(100 * mean(k))}%`), `gain ${(100 * md).toFixed(1)}±${(100 * se).toFixed(1)}`, ...['own', 'shown', 'coach', 'big', 'tiny'].map(k => `${k} ${mean(k).toFixed(1)}`));
}
