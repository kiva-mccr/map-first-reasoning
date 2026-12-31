import { readFileSync, writeFileSync } from 'node:fs';
export const chance = seed => { let s = seed % 2147483647 || 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
export const shuffled = (list, seed) => { const luck = chance(seed); luck(); luck(); return list.map(x => [luck(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
/* The same number of every kind, in an order that puts one of each kind first, so a run that is cut short is still fair. */
export function even(list, kindOf, each, seed = 7, fine = () => true) {
  const by = new Map();
  for (const p of shuffled(list, seed)) if (fine(p)) by.set(kindOf(p), [...(by.get(kindOf(p)) ?? []), p]);
  const kinds = [...by.keys()].sort((a, b) => (a < b ? -1 : 1)), out = [];
  for (let i = 0; i < each; i++) for (const k of kinds) if (by.get(k)[i]) out.push(by.get(k)[i]);
  return out;
}
export const load = f => JSON.parse(readFileSync(f, 'utf8'));
export const save = (f, x) => writeFileSync(f, JSON.stringify(x));
export const share = l => (100 * l.reduce((a, b) => a + b, 0) / l.length).toFixed(0);
export const table = (list, kindOf, right) => { const by = {}; for (const p of list) (by[kindOf(p)] ??= []).push(+right(p)); return Object.entries(by).map(([k, l]) => `${k}: ${share(l)}`).join('  ') + `  all: ${share(Object.values(by).flat())}`; };
