// The best mix of newkinds.mjs against 2.7's Lifeline, with a real small model. node newkinds-real.mjs <folder with llm.mjs> <first seed> <maps> <rounds> [2.7,new,asks when wrong too]
// Two kinds of puzzle are new to the map. Everything else it knows from Solo.
import { fresh } from './fresh.mjs';
import { load } from './asks.mjs';
import { mean } from './pool.mjs';
const [, , folder, first, maps, rounds, sides = '2.7,new'] = process.argv, { llm } = await import(folder + '/llm.mjs'), { ask, stats } = await llm(4, 'new'), t0 = Date.now();
for (let seed = +first; seed < +first + +maps; seed++) for (const side of sides.split(',')) {
  const E = load(), { MEM } = E, map = E.newMap(seed), out = new Set(E.shuffled(['carry', 'gifts', 'giver', 'most', 'next', 'kinds'], seed, 9).slice(0, 2)), known = E.PRACTICE.filter(p => !out.has(p.family)), strange = E.PRACTICE.filter(p => out.has(p.family)), far = E.shuffled(fresh(5551).filter(p => p.held !== 'mix' && out.has(p.family)), 3, 0).slice(0, 24);
  if (side !== '2.7') for (let i = 0; i < 5; i++) for (const p of E.shuffled(known, seed, 50 + i)) E.solve(map, p);
  E.SET.fill = 'memory'; const mem = MEM.memoryOf(map); if (side !== '2.7') { Object.assign(E.SET, { notes: 'on', askWhen: side === 'new' ? 'stuck' : 'wrong too' }); MEM.teach(mem, known.flatMap(MEM.examplesFrom)); }
  const used = t => t.asks.reduce((n, a) => n + a.requests, 0), go = async (m, l, learning) => { const r = []; for (const [i, p] of l.entries()) { if (!learning) m.puzzlesSeen = 1e5 + i; r.push(await E.later(E.solveSteps(m, p, { help: true, learning }), ask)); } return { right: +mean(r.map(t => +E.isRight(t.first ?? t))).toFixed(2), calls: +mean(r.map(used)).toFixed(2) }; };
  const some = E.shuffled(known, 5, 0).slice(0, 30);                                // a sample of the known ones keeps the 2.7 side affordable
  for (let i = 0; i < +rounds; i++) { const practice = await go(map, E.shuffled([...some, ...strange], seed, i), true), c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; console.log(JSON.stringify({ seed, side, round: i + 1, practice, known: await go(c, some, false), 'never practised, new kinds': await go(c, far, false), made: stats.calls, t: Math.round((Date.now() - t0) / 1000) })); }
}
process.exit(0);
