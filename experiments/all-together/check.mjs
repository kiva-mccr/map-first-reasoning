// Checks the parts one by one, then a whole trial in the small world. It says nothing about real LLMs.
import assert from 'node:assert/strict';
import { ALL as T } from './load.mjs';
import { world, standIns } from './toy.mjs';

// ---------- a memory for words ----------
const at = (sentence, board, name, add, old = [], from = []) => ({ state: { ask: 'Where is the ring?', sentence, board: board.map(text => ({ text })), prev: 'start', turn: 0, idle: 0 }, name, thought: { add, old, from, answer: '', thought: add } });
const MOVE = 'replace the old place';
const memory = T.remember(T.newMemory(), [
  at('Mia strolled off to the harbour.', ['Mia is in the bakery', 'the ring is in the purse'], MOVE, 'Mia is in the harbour', [1], [1]),
  at('Gus strolled off to the barn.', ['the cup is red', 'Gus is in the hall'], MOVE, 'Gus is in the barn', [2], [2])
]);
const now = at('Omar strolled off to the yard.', ['the ring is in the purse', 'Lena is in the attic', 'Omar is in the kitchen'], MOVE).state;
const own = T.recall(memory, now, MOVE);
assert.deepEqual([own.add, own.old, own.by], ['Omar is in the yard', [3], 'memory'], 'two examples are enough for a third story');
assert.equal(T.recall(memory, { ...now, board: now.board.slice(0, 2) }, MOVE), null, 'without an old place it does not fit');
assert.equal(T.recall(memory, { ...now, sentence: 'Omar ran to the yard.' }, MOVE), null, 'nor with other words');
// Examples that contradict each other leave nothing to go by.
const torn = T.remember(T.newMemory(), [at('The red card suits the gate.', [], 'note', 'the red card opens the gate'), at('The bell suits the shed.', [], 'note', 'the bell opens the shed'), at('The saw suits the crate.', [], 'note', 'the saw breaks the crate'), at('The axe suits the box.', [], 'note', 'the axe breaks the box')]);
assert.equal(T.recall(torn, at('The pen suits the case.', []).state, 'note'), null);

// ---------- reading again ----------
const known = new Set(['opens']);
const s = at('The rake opens the crate.', ['Omar is in the kitchen']).state;
assert.equal(T.problem(s, { add: 'the rake opens the crate', old: [] }, known), null);
assert.ok(T.problem(s, { add: 'the moon opens the crate', old: [] }, known).odd, 'a thing out of nowhere');
assert.equal(T.problem({ ...s, sentence: 'You can open the chest only after you lift the plank.' }, { add: 'lifting the plank is required before opening the chest', old: [] }, known), null, 'the same in other words');
assert.match(T.problem({ ...s, sentence: 'Omar went to the yard.' }, { add: 'Omar is in the yard', old: [] }, known).text, /^Fact 1/, 'two places at once');
assert.equal(T.problem({ ...s, sentence: 'Omar went to the yard.' }, { add: 'Omar is in the yard', old: [1] }, known), null);

// ---------- everything together ----------
const rooms = world(5), { big, tiny, calls } = standIns({ seed: 5 });
const kept = new Map();
const keep = async (k, make) => structuredClone(kept.has(k) ? kept.get(k) : (kept.set(k, await make()), kept.get(k)));
const pool = { rooms: { think: 2, tries: 4, extra: 6, judge: 5 }, older: { think: 0, tries: 0, extra: 0, judge: 0 } };
const split = T.pools(rooms, pool);
const used = [...split.think, ...split.rounds.flat(), ...split.extra, ...split.judge];
assert.equal(new Set(used).size, used.length, 'no story has two uses');
assert.ok(used.every(r => !r.held) && split.test.every(r => r.held), 'held stories are only for the test');
const on = Object.fromEntries(T.PARTS.map(([k]) => [k, true]));
const go = () => T.runAll({ rooms, pool, on, big, tiny, keep, tell() {} });
const one = await go();
const right = side => Object.values(one.results[side]).filter(x => x.is === 'right').length;
console.log('right of 80:', Object.fromEntries(Object.keys(one.results).map(k => [k, right(k)])), calls);
assert.ok(right('all') > right('taught') + 20, 'the parts together beat the plain map');
assert.ok(one.log.at(-1).memory > 0.5, 'most words come from memory');
const before = { ...calls };
const two = await go();
assert.deepEqual(calls, before, 'a stopped trial asks nothing twice');
assert.deepEqual(two.mind, one.mind, 'and ends with the same map');
console.log('ok');
