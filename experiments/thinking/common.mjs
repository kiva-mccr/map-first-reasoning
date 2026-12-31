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
export const share = l => (100 * l.reduce((a, b) => a + b, 0) / l.length).toFixed(0);
export const table = (list, kindOf, right) => { const by = {}; for (const p of list) (by[kindOf(p)] ??= []).push(+right(p)); return Object.entries(by).map(([k, l]) => `${k}: ${share(l)}`).join('  ') + `  all: ${share(Object.values(by).flat())}`; };

/* The same questions answered by several maps, and what they lead a single other answerer by. far: which questions count. */
export const meanOf = rows => rows[0].map((_, i) => rows.reduce((a, r) => a + r[i], 0) / rows.length);
export function lead(ours, theirs, seed = 5) {
  const d = ours.map((x, i) => x - theirs[i]), luck = chance(seed), pc = x => (100 * x) / d.length;
  const runs = Array.from({ length: 4000 }, () => { let s = 0; for (let i = 0; i < d.length; i++) s += d[Math.floor(luck() * d.length)]; return pc(s); }).sort((a, b) => a - b);
  return { by: pc(d.reduce((a, b) => a + b, 0)), low: runs[100], high: runs[3899] };
}
