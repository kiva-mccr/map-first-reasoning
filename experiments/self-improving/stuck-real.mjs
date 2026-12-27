// Kiva's queue job of version 2.11 with the real model: 48 short stories, small start, coach's lessons. node stuck-real.mjs <folder with llm.mjs> <ids.json> <maps> <rounds> <settings as JSON, by name>. SEED=4 starts at map 4.
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
const [, , folder, ids, maps, rounds, ways] = process.argv, first = +(process.env.SEED ?? 1), { ask, stats } = await (await import(folder + '/llm.mjs')).llm(4, 'stuck'), out = [], names = JSON.parse(readFileSync(ids, 'utf8')).short;
for (const [name, set] of Object.entries(JSON.parse(ways))) for (let seed = first; seed < first + +maps; seed++) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, PUZZLE, FRESH, newMap, solve, solveSteps, later, isRight, nextPick };')(), list = names.map(id => E.PUZZLE[id]), map = E.newMap(seed), said = []; let calls = 0, coached = 0;
  Object.assign(E.SET, { fill: 'memory', starter: 'easy', notes: 'on', askWhen: 'stuck', askMore: 'on', coachTools: 'lessons', coachWhen: 'stuck', coachEvery: 10 }, set); E.MEM.memoryOf(map);
  for (let i = 0; i < +rounds * list.length; i++) { const t = await E.later(E.solveSteps(map, E.nextPick(map, list, 'turn'), { help: true, helper: 'Qwen3-1.7B', coach: true, watch: e => { if (e.is === 'coach') { coached += e.calls ?? 0; if (e.what.startsWith('lesson') || e.what === 'refused') said.push(e.what + ' ' + e.puzzle + ': ' + e.says.slice(0, 200)); } } }), ask); calls += t.asks.reduce((a, x) => a + x.requests, 0); }
  const test = async l => { const no = []; for (const p of l) { const t = await E.later(E.solveSteps(map, p, { help: true, helper: 'Qwen3-1.7B', learning: false }), ask); if (!E.isRight(t)) no.push(p.id); } return no; };
  const no = await test(list), row = { name, seed, right: list.length - no.length, wrong: no, fresh: E.FRESH.length - (await test(E.FRESH)).length, of: E.FRESH.length, calls, coached, said, joined: E.SET.kin === 'on' ? [...E.MEM.unified(map.memory).pairs] : [], links: [...map.memory.links ?? []].map(([k, who]) => [k, who.size]) }; out.push(row); console.log(JSON.stringify(row).slice(0, 1500), stats.calls, 'made');
}
writeFileSync(new URL('results/stuck-real.json', import.meta.url), JSON.stringify(out, null, 1)); process.exit(0);
