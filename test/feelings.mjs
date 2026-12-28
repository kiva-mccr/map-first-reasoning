// Good and bad feelings: a record beside the ordinary lessons, which stay as they are. node test/feelings.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, PRACTICE, newMap, saveMap, loadMap, runPass, solve, options, startThread, learn, isRight, feeling, triesOf };'
)();
const how = { back: true, slips: 'mixed', repeat: 'check' };
const lessons = m => JSON.stringify([m.links, m.words, m.wordRecord, m.mistakes, m.routes]);

/* Off, no trace is left. */
const off = E.newMap(3);
E.runPass(off, E.PRACTICE, how);
assert.ok(!E.saveMap(off).includes('"hormones"'));

/* The same thoughts teach the same ordinary lessons with feelings as without, and feelings of both kinds gather beside
   them. */
const plain = E.newMap(3);
const felt = E.newMap(3);
let right = 0;
let wrong = 0;
for (const p of E.PRACTICE) {
  const th = E.solve(plain, p, { learning: false });
  if (E.isRight(th)) right++;
  else wrong++;
  E.learn(plain, th, { hormone: 'off' });
  E.learn(felt, th, { hormone: 'apart' });
  plain.puzzlesSeen++;
  felt.puzzlesSeen++;
}
assert.ok(right > 10 && wrong > 10, 'both kinds of ending were seen');
assert.equal(lessons(felt), lessons(plain));
assert.ok(Object.keys(felt.hormones.glad).length > 3 && Object.keys(felt.hormones.felt).length > 3);

/* They steer on a question the map hardly knows, in the right direction, and not on a well-known one. */
const strengths = (m, p, hormone) =>
  Object.fromEntries(E.options(m, E.startThread(p), { hormone }).map(o => [o.id, o.strength]));
const p = E.PRACTICE[0];
const pull = tries => {
  const m = E.loadMap(E.saveMap(felt));
  const key = Object.keys(m.hormones.hope).find(
    k => k.startsWith('route|') && E.triesOf(m, p) === m.hormones.hope[k][1]
  );
  m.hormones.hope[key][1] = tries;
  return [strengths(m, p, 'off'), strengths(m, p, 'apart'), m];
};
{
  const [a, b, m] = pull(E.SET.feelTries - 1);
  const moved = Object.keys(a).filter(id => Math.abs(a[id] - b[id]) > 1e-9);
  assert.ok(moved.length);
  for (const id of Object.keys(a)) assert.ok(Math.abs(b[id] - a[id] * E.feeling(m, id)) < 1e-9);
}
{
  const [a, b] = pull(E.SET.feelTries);
  assert.deepEqual(b, a);
}

/* Saving and loading keeps them, and the map then goes on exactly the same. */
const kept = E.newMap(5);
const go = { ...how, hormone: 'apart' };
E.runPass(kept, E.PRACTICE, go);
const again = E.loadMap(E.saveMap(kept));
assert.deepEqual(again.hormones, kept.hormones);
E.runPass(kept, E.PRACTICE, go);
E.runPass(again, E.PRACTICE, go);
assert.equal(E.saveMap(again), E.saveMap(kept));
console.log('Good and bad feelings: all checks pass.');
