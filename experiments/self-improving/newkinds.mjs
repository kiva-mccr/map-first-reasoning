// Is the LLM still worth having once the map starts from what Solo knows? Four kinds of puzzle are kept from the start, so only the LLM can explain them.
// node newkinds.mjs <maps> <rounds> [share the stand-in gets wrong]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { load } from './asks.mjs';
import { pool, mean, margin } from './pool.mjs';
const SIDES = { 'no LLM': { help: false }, 'LLM when stuck': { help: true }, 'the same, with notes': { help: true, set: { notes: 'on' } }, 'with notes, not after a wrong answer': { help: true, set: { notes: 'on', askWhen: 'stuck' } }, 'today, from the easy puzzles': { help: true, plain: true } };
export default function run({ side, seed, rounds, wrong }) {
  const { help, plain, set = {} } = SIDES[side], E = load(), { MEM } = E, map = E.newMap(seed), kinds = E.shuffled(['carry', 'gifts', 'giver', 'most', 'next', 'kinds', ...new Set(E.PRACTICE.filter(p => /^h|^x/.test(p.id)).map(p => p.family))].filter((k, i, l) => l.indexOf(k) === i && E.PRACTICE.some(p => p.family === k)), seed, 9), out = new Set(kinds.slice(0, 4)), known = E.PRACTICE.filter(p => !out.has(p.family)), strange = E.PRACTICE.filter(p => out.has(p.family)), far = fresh(5551).filter(p => p.held !== 'mix'), teacher = standIn(E, wrong);
  if (!plain) for (let i = 0; i < 5; i++) for (const p of E.shuffled(known, seed, 50 + i)) E.solve(map, p);
  Object.assign(E.SET, { fill: 'memory' }, set); const mem = MEM.memoryOf(map); if (!plain) MEM.teach(mem, known.flatMap(MEM.examplesFrom));
  const score = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }, r = l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return E.solve(c, p, { help, teacher, learning: false }); }); return [mean(r.map(t => +E.isRight(t))), mean(r.map(t => (t.asks ?? []).filter(a => a.requests).length))]; };
  const row = c => { const a = score(known), b = score(strange), d = score(far.filter(p => out.has(p.family))); return { ...c, known: a[0], 'practised new kinds': b[0], 'never practised, new kinds': d[0] }; }, rows = [row({ 'calls, known': 0, 'calls, new kinds': 0 })];
  for (let i = 0; i < rounds; i++) { const n = [0, 0]; for (const p of E.shuffled(E.PRACTICE, seed, i)) { const t = E.solve(map, p, { help, teacher }); n[+out.has(p.family)] += (t.asks ?? []).filter(a => a.requests).length; } rows.push(row({ 'calls, known': n[0] / known.length, 'calls, new kinds': n[1] / strange.length })); }
  return rows;
}
if (isMainThread && process.argv[1].endsWith('newkinds.mjs')) {
  const [, , maps, rounds, wrong = '.3'] = process.argv, names = Object.keys(SIDES), res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: +maps }, (_, i) => ({ side, seed: 500 + i, rounds: +rounds, wrong: +wrong })))), of = i => res.slice(i * maps, (i + 1) * maps);
  names.forEach((n, i) => { console.log('\n' + n); const l = of(i); l[0].forEach((_, r) => (r < 2 || r % 2 === 0) && console.log(r, Object.keys(l[0][r]).map(k => `${k} ${mean(l.map(o => o[r][k])).toFixed(2)}`).join('  '))); const d = l.map((o, m) => o.at(-1)['never practised, new kinds'] - of(0)[m].at(-1)['never practised, new kinds']); console.log(`never practised, new kinds, against no LLM ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`); });
  writeFileSync(new URL('results/newkinds.json', import.meta.url), JSON.stringify(names.map((n, i) => ({ side: n, maps: of(i) })), null, 1));
}
