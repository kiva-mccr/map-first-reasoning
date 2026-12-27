// The coach's lessons with a real model, going on from a saved map. node lessons-real.mjs <folder with llm.mjs> <saved map> <ids.json: { short: [...] }> <rounds> <with or without>
// Tested alone: nobody can be asked, and only trusted lessons count.
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from './fresh.mjs';
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, HARDER, PUZZLE, solve, solveSteps, later, isRight, shuffled, loadMap };')();
const [, , folder, file, ids, rounds, side] = process.argv, { ask, stats } = await (await import(folder + '/llm.mjs')).llm(+(process.env.THREADS ?? 4), 'lessons-' + side), map = E.loadMap(readFileSync(file, 'utf8')); map.coach = undefined; map.fixes = [];
Object.assign(E.SET, { fill: 'memory', notes: 'on', askWhen: 'stuck', coachTools: 'lessons', coachWhen: 'stuck', coachEvery: 10 });
const short = JSON.parse(readFileSync(ids, 'utf8')).short.map(id => E.PUZZLE[id]), kinds = [...new Set(E.HARDER.map(p => p.family))], hard = kinds.flatMap(k => E.HARDER.filter(p => p.family === k).slice(0, 5)), list = [...short, ...hard], far = fresh(5551).filter(p => p.held !== 'mix' && kinds.includes(p.family)), t0 = Date.now(), rows = [];
const score = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0, coach: 0 }), templates: map.templates, memory: map.memory }; return +mean(l.map((p, i) => { c.puzzlesSeen = 1e6 + i; return +E.isRight(E.solve(c, p, { learning: false })); })).toFixed(3); };
const note = x => { rows.push(x); console.log(JSON.stringify(x), stats.calls, 'made', Math.round((Date.now() - t0) / 1000), 's'); }; note({ side, round: 0, short: score(short), hard: score(hard), never: score(far) });
let calls = 0, coached = 0; const notes = [];
for (let r = 1; r <= +rounds; r++) {
  let right = 0; for (const p of E.shuffled(list, 5, r)) { const t = await E.later(E.solveSteps(map, p, { help: true, helper: 'Qwen3-1.7B', coach: side === 'with', watch: e => { if (e.is === 'coach') { coached += e.calls ?? 0; notes.push([e.what, e.puzzle, e.says, e.gain]); if (e.what !== 'no lesson') console.log(e.what, e.puzzle, e.says.slice(0, 260), e.gain); } } }), ask); calls += t.asks.reduce((a, x) => a + x.requests, 0); right += E.isRight(t.alone ?? t.first ?? t); }
  note({ side, round: r, calls, coached, 'right in practice': +(right / list.length).toFixed(3), short: score(short), hard: score(hard), never: score(far) });
}
writeFileSync(new URL(`results/lessons-real-${side}.json`, import.meta.url), JSON.stringify({ rows, notes }, null, 1)); process.exit(0);
