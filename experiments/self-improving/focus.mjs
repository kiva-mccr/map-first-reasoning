// Lessons about what one saved map keeps failing. node focus.mjs <folder with llm.mjs, or pretend> <saved map> <ids or kinds, comma separated> [tries a puzzle] [share the stand-in gets wrong]
import { readFileSync } from 'node:fs';
import { engineText } from '../engine-2.16.mjs';
import { standIn } from '../../test/lifeline.mjs';
const load = () => new Function(engineText().replace('return { fixPull,', 'return { lesson, newCoach, fixPull,') + '\nreturn { SET, MEM, COACH, T, PRACTICE, PUZZLE, solve, later, isRight, chance, hash, lower, loadMap };')();
const [, , folder, file, which, tries = '8', wrong = '.3'] = process.argv, E = load(), map = E.loadMap(readFileSync(file, 'utf8')), real = folder !== 'pretend', model = real ? await (await import(folder + '/llm.mjs')).llm(+(process.env.THREADS ?? 4), 'focus') : null; Object.assign(E.SET, { fill: 'memory', notes: 'on' });
const ids = which.split(',').flatMap(x => E.PUZZLE[x] ? [x] : E.PRACTICE.filter(p => p.family === x).slice(0, 3).map(p => p.id)), c = E.COACH.newCoach(); let solved = 0, all = 0, luck = 0;
for (const id of ids) {
  const p = E.PUZZLE[id], wins = []; let calls = 0;
  for (let k = 0; k < +tries && wins.length < 2; k++) { const got = await E.later(E.COACH.lesson(map, c, p, () => E.chance(77, 9, luck++), true, { help: true, teacher: real ? undefined : standIn(E, +wrong) }), model?.ask); calls += got.calls; if (got.right) wins.push(got.right.lines.filter(l => l.template).map(l => (l.asked ? '*' : '') + l.sentence).join(' ')); }
  all += calls; solved += wins.length > 0; console.log(id, 'calls', calls, wins.length ? 'right' : 'never right', '|', wins[0] ?? '');
}
console.log('solved', solved, 'of', ids.length, 'with', all, 'calls'); process.exit(0);
