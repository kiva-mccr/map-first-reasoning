// Puzzles the map makes up from ones it solved: off to start, true, never from held-back puzzles, in no count, and they
// teach the mixes. node test/made-up.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { check } from '../experiments/self-improving/dream.mjs';
import { fresh } from '../experiments/self-improving/fresh.mjs';
import { standIn } from './lifeline.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, DREAM, T, PRACTICE, PUZZLE, newMap, saveMap, loadMap, nextPick, solve, isRight, now, shuffled, chance, hash, lower };'
)();
const J = JSON.stringify;
Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on' });
const HELD = Object.values(E.PUZZLE).filter(p => p.held);
const teacher = standIn(E, 0.3);
const counts = m => J([m.puzzlesSeen, m.practice, Object.keys(m.practice ?? {}).length]);
function raise(seed, dream, rounds) {
  E.SET.dream = dream;
  const map = E.newMap(seed);
  const dreams = [];
  const order = [];
  for (let i = 0; i < rounds * E.PRACTICE.length; i++) {
    const was = counts(map);
    const d = E.now(E.DREAM.dreamSteps(map));
    assert.equal(counts(map), was, 'a made-up puzzle is in no count');
    if (d) dreams.push(d);
    assert.equal(E.now(E.DREAM.dreamSteps(map)), null, 'one at a time');
    const p = E.nextPick(map, E.PRACTICE, 'turn');
    order.push(p.id);
    E.solve(map, p, { help: true, teacher });
  }
  return { map, dreams, order };
}

/* Off to start: nothing is remembered for it, and nothing is made up. */
assert.equal(E.SET.dream, 'off');
const off = raise(11, 'off', 3);
assert.equal(off.dreams.length, 0);
assert.ok(!/"(solved|dreams)":/.test(E.saveMap(off.map)), 'and a saved map is as it was');

/* On: about one thought in four, from two different practice puzzles, and the real puzzles keep their order. */
const on = raise(11, 'on', 3);
const share = on.dreams.length / (on.dreams.length + on.order.length);
assert.ok(share > 0.18 && share <= 0.25, `one in four, but it was ${share}`);
assert.deepEqual(on.order, off.order);
for (const { puzzle: p, asks } of on.dreams) {
  assert.equal(new Set(p.from).size, 2);
  for (const id of p.from) assert.ok(E.PUZZLE[id] && !E.PUZZLE[id].held, id);
  assert.ok(!p.held && !E.PUZZLE[p.id]);
  assert.deepEqual([p.table, asks], [[], []], 'no table, and no model asked');
}
assert.deepEqual([on.map.dreams.made, on.map.dreams.right], [on.dreams.length, on.dreams.filter(E.isRight).length]);

/* Their answers hold by a check that shares no code with the maker. It can't read a few of them, and in a few the story
   leaves out that a second speaker is honest. */
let wrong = 0;
let unsure = 0;
for (const { puzzle: p } of on.dreams) {
  const w = check(p);
  if (w === null) unsure++;
  else if (![w].flat().some(x => E.isRight({ answer: x, puzzle: p }))) wrong++;
}
assert.ok(
  wrong <= on.dreams.length * 0.03 && unsure <= on.dreams.length * 0.05,
  `${wrong} wrong and ${unsure} unread of ${on.dreams.length}`
);

/* A held-back puzzle is never kept for joining. Without the memory filling the blanks, the switch does nothing. */
const kept = Object.keys(on.map.solved).length;
for (const p of HELD.slice(0, 30)) E.solve(on.map, p);
assert.equal(Object.keys(on.map.solved).filter(id => E.PUZZLE[id].held).length, 0);
assert.equal(Object.keys(on.map.solved).length, kept);
E.SET.fill = 'table';
const plain = E.newMap(4);
for (let i = 0; i < 60; i++) {
  assert.equal(E.now(E.DREAM.dreamSteps(plain)), null);
  E.solve(plain, E.nextPick(plain, E.PRACTICE, 'turn'));
}
assert.ok(!plain.solved);
E.SET.fill = 'memory';

/* Saved and loaded, it goes on the same. What does not fit is left out. */
const again = E.loadMap(E.saveMap(on.map));
assert.deepEqual([again.solved, again.dreams], [on.map.solved, on.map.dreams]);
assert.deepEqual(E.DREAM.madeUp(again), E.DREAM.madeUp(on.map));
const odd = JSON.parse(E.saveMap(on.map));
const [one, two] = Object.keys(odd.solved);
odd.solved[HELD[0].id] = odd.solved[one];
odd.solved.constructor = odd.solved[one];
odd.solved[two] = { steps: ['no such step'], lines: [1], fact: null };
odd.dreams = { made: 1, right: 5, at: 0 };
const mended = E.loadMap(J(odd));
assert.ok(
  !mended.solved[HELD[0].id] &&
    !Object.hasOwn(mended.solved, 'constructor') &&
    !mended.solved[two] &&
    mended.solved[one]
);
assert.equal(mended.dreams, undefined);

/* What it is for: mixes of two kinds that no practice puzzle has. */
const mixes = fresh(6623).filter(p => ['mixCarry', 'mixLiar'].includes(p.family));
const score = m => {
  const c = E.loadMap(E.saveMap(m));
  return mixes.filter(p => E.isRight(E.solve(c, p, { learning: false }))).length / mixes.length;
};
const mean = l => l.reduce((a, b) => a + b) / l.length;
const without = mean([off.map, raise(12, 'off', 3).map, raise(13, 'off', 3).map].map(score));
const withThem = mean([on.map, raise(12, 'on', 3).map, raise(13, 'on', 3).map].map(score));
assert.ok(withThem > without + 0.2, `mixes ${without} without, ${withThem} with`);

/* Together with lessons that step aside: a made-up puzzle may call them back too, and it still counts nowhere. */
E.SET.idle = 'aside';
const both = raise(11, 'on', 8);
assert.ok(both.dreams.length > 200 && E.MEM.anyAside(both.map));
assert.ok(both.dreams.some(d => d.wide));
assert.ok(score(both.map) > without + 0.2);
console.log(
  `PASS made-up puzzles: ${on.dreams.length} made up, ${wrong} wrong, ${unsure} unread; mixes ${Math.round(without * 100)}% without them, ${Math.round(withThem * 100)}% with`
);
