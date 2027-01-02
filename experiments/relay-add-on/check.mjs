// Without a read story, the engine with +Relay thinks exactly as the page's own. node check.mjs
import assert from 'node:assert/strict';
import { read } from '../../parts.mjs';
import { engine } from './engine.mjs';

const plain = new Function(read('src/engine.js') + '\nreturn { SET, PRACTICE, SHORT, THINKING, newMap, solve, shuffled };')();
const added = engine();
const runs = [plain, added].map(E => {
  Object.assign(E.SET, { fill: 'memory', starter: 'all', lessons: 'on', unused: 'on', board: 'on' });
  const map = E.newMap(5);
  return E.shuffled([...E.PRACTICE, ...E.SHORT, ...E.THINKING.puzzles], 5, 0).map(p => E.solve(map, p).lines.map(l => l.sentence));
});
assert.deepEqual(runs[0], runs[1]);
console.log('the same on', runs[0].length, 'puzzles');
