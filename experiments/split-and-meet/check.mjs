// node check.mjs: a few stories made here, so it needs no files. The ways must learn from practice, and leave the map as it was when they are off.
import assert from 'node:assert/strict';
import { chance, newMap, shuffled } from '../improver/mind.mjs';
import * as S from '../improver/story.mjs';
import { WAY, WAYS } from './ways.mjs';

const ROOMS = ['attic', 'cellar', 'porch', 'study', 'larder'];
const TURN = { north: 'south', south: 'north', east: 'west', west: 'east' };
const DIRS = Object.keys(TURN);
const route = (k, steps) => {
  const rooms = shuffled(ROOMS, 5, k);
  const way = [];
  for (let i = 0; i < steps; i++) way.push(shuffled(DIRS, 6, k, i).find(d => d !== TURN[way.at(-1)]));
  const told = way.map((d, i) => (chance(7, k, i) < 0.5 ? `The ${rooms[i + 1]} is ${d} of the ${rooms[i]}.` : `The ${rooms[i]} is ${TURN[d]} of the ${rooms[i + 1]}.`));
  return { id: 'r' + k + '-' + steps, story: shuffled(told, 8, k), ask: `How do you go from the ${rooms[0]} to the ${rooms[steps]}?`, answer: way.join(' ') };
};
const practice = Array.from({ length: 120 }, (_, k) => route(k, 2));
const share = (map, l) => S.score(map, l).reduce((a, b) => a + b, 0) / l.length;
const tests = n => Array.from({ length: 40 }, (_, k) => route(1000 + k, n));
const taught = () => {
  const map = newMap(1);
  for (const p of practice) S.think(map, p);
  return map;
};

const off = taught();
assert.equal(off.ways, undefined, 'nothing is learned about splitting while it is off');
assert.equal(share(off, tests(2)), 0);
S.TRY.ways = WAYS;
const on = taught();
assert.ok(share(on, tests(2)) > 0.9, 'routes of two steps');
assert.ok(share(on, tests(4)) > 0.9, 'routes of four steps, never practised');
const p = route(2000, 4);
const said = S.think(on, p, { learning: false }).lines.at(-1).tell();
assert.equal(said.filter(l => l.line).length, 2, 'two lines');
assert.ok(said.at(-1).meet.includes(p.answer), 'the meeting says the answer');
WAY.ends = false;
assert.equal(share(on, tests(2)), 0, 'each way has its own switch');
console.log('All good.');
