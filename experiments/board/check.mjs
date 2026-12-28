// With this trial's switches off, the engine does exactly what release 2.16 does. node check.mjs
import assert from 'node:assert/strict';
import { engineText } from '../engine-2.16.mjs';
import { standIn } from '../../test/lifeline.mjs';
import { engine } from './engine.mjs';
const plain = new Function(engineText() + '\nreturn { SET, MEM, PRACTICE, THINKING, newMap, solve, isRight, shuffled, chance, hash, lower };')();
const [a, b] = [plain, engine()].map(E => {
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: 'on', unused: 'on' });
  const map = E.newMap(5);
  const how = { help: true, back: true, teacher: standIn(E, 0.3) };
  const said = E.shuffled([...E.PRACTICE, ...E.THINKING.puzzles], 5, 0).map(p => E.solve(map, p, how).lines.map(l => l.sentence));
  return JSON.stringify([said, map]);
});
assert.equal(a, b);
console.log('With the switches off, nothing differs from release 2.16.');
