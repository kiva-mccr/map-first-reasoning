// The order "Easy to hard": levels, moving up, reviews and saving. node test/lessons.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { PRACTICE, OLD, SHORT, HELD, LESSON, newMap, saveMap, loadMap, nextPick, solve, levelOf, noteTry, lessonSays };'
)();
const right = p => ({ puzzle: p, answer: p.answer });
const wrong = p => ({ puzzle: p, answer: null });
const sizes = [0, 1, 2].map(i => E.PRACTICE.filter(p => E.levelOf(p) === i).length);
assert.equal(sizes[0], E.OLD.length, 'the short stories are the easy level');
assert.ok(sizes[1] && sizes[2]);
/* Practises without thinking: every answer is as told. */
function go(map, n, does, how = 'lessons', list = E.PRACTICE) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    const p = E.nextPick(map, list, how);
    seen.push({ p, level: map.lesson?.level });
    E.noteTry(map, does(p));
    map.puzzlesSeen++;
  }
  return seen;
}
const spent = (seen, level) => seen.filter(x => x.level === level && E.levelOf(x.p) === level).length;

/* A map that does well moves up after two goes at each puzzle, one that never does after four. Then everything is
   mixed. */
for (const [does, rounds] of [
  [right, E.LESSON.least],
  [wrong, E.LESSON.most]
]) {
  const map = E.newMap(1);
  const seen = go(map, 1100, does);
  assert.deepEqual(
    [0, 1, 2].map(i => spent(seen, i)),
    sizes.map(n => n * rounds)
  );
  assert.equal(map.lesson.level, 3);
  assert.match(E.lessonSays(map), /now mixed/);
  assert.ok(
    seen.filter(x => x.level === 0).every(x => E.levelOf(x.p) === 0),
    'nothing harder comes early'
  );
  assert.ok(seen.every(x => x.level === 3 || E.levelOf(x.p) <= x.level));
  for (const l of [1, 2]) {
    const at = seen.filter(x => x.level === l);
    const old = at.filter(x => E.levelOf(x.p) < l);
    assert.ok(
      old.length / at.length > 0.1 && old.length / at.length < 0.3,
      `level ${l} reviews earlier puzzles: ${old.length} of ${at.length}`
    );
  }
  assert.ok(new Set(seen.filter(x => x.level === 3).map(x => E.levelOf(x.p))).size === 3);
}
/* A reload in the middle of a level goes on with the same puzzles. */
const a = E.newMap(4);
go(a, 150, right);
const b = E.loadMap(E.saveMap(a));
assert.deepEqual(b.lesson, a.lesson);
assert.deepEqual(
  go(b, 200, right).map(x => x.p.id),
  go(a, 200, right).map(x => x.p.id)
);
assert.equal(
  E.loadMap(E.saveMap(a).replace(/"lesson": \{[^}]*\}/, '"lesson": {"level": 9}')).lesson,
  undefined,
  'a broken level is left out'
);
/* A set with one level only, and the other orders, which leave no trace. */
const s = E.newMap(2);
go(s, 400, right, 'lessons', E.SHORT);
assert.equal(s.lesson.level, 3);
const t = E.newMap(2);
go(t, 60, right, 'turn');
assert.ok(!('lesson' in t));
assert.ok(!E.saveMap(t).includes('"lesson"'));
/* Real thinking counts first tries, and held-back puzzles never count. */
const r = E.newMap(3);
for (let i = 0; i < 30; i++) E.solve(r, E.nextPick(r, E.PRACTICE, 'lessons'), { back: true });
assert.equal(r.lesson.tries, 30);
E.noteTry(r, right(E.HELD('mix')[0]));
assert.equal(r.lesson.tries, 30);
console.log('PASS easy to hard: levels, reviews and saving');
