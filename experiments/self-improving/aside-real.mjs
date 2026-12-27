// SET.idle 'aside' with a real model: four kinds are never practised. node aside-real.mjs <folder with llm.mjs> <first map> <maps> <rounds>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fresh } from './fresh.mjs';
import { SET, load, practise, score, sums } from './pair.mjs';
const [, , folder, first, maps, rounds] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(4, 'aside'), file = new URL('results/aside-real.json', import.meta.url);
for (let seed = +first; seed < +first + +maps; seed++) for (const idle of ['keep', 'aside']) {
  const E = load(); Object.assign(E.SET, SET, { idle }); const far = fresh(6613).filter(p => p.held !== 'mix'), kinds = E.shuffled([...new Set(far.map(p => p.family))], seed, 9), out = new Set(kinds.slice(0, 4)), list = E.PRACTICE.filter(p => !out.has(p.family)), alone = (m, p) => E.solve(m, p, { learning: false });
  const { maps: made, calls } = await practise(E, { starts: ['all'] }, { seed, thoughts: rounds * list.length, list, think: (m, p, learning) => E.later(E.solveSteps(m, p, { help: true, helper: 'Qwen3-1.7B', learning }), ask) }), of = async l => sums(await score(E, made, l, alone)).pair, all = [...made[0].memory.patterns.values()];
  const row = { idle, seed, out: [...out], calls, patterns: all.length, aside: all.filter(p => p.aside).length, practised: await of(list), 'kinds it practised': await of(far.filter(p => !out.has(p.family))), 'kinds it never practised': await of(far.filter(p => out.has(p.family))) };
  const was = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []; writeFileSync(file, JSON.stringify([...was.filter(r => r.idle !== idle || r.seed !== seed), row], null, 1)); console.log(JSON.stringify(row), stats.calls, 'made');
}
process.exit(0);
