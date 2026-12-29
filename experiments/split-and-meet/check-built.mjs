// node check-built.mjs: starting with no way at all, the improving map must find one for routes, and a row built on another way must work. Needs no files.
import assert from 'node:assert/strict';
import { groupsOf } from '../improver/improver.mjs';
import { average, chance, newMap, shuffled } from '../improver/mind.mjs';
import * as S from '../improver/story.mjs';
import { build, newBuilder } from './builder.mjs';
import { idOf, nextParts } from './made.mjs';
import { newKinds, routes } from './new-kinds.mjs';
import { WAY, WAYS } from './ways.mjs';

S.TRY.ways = WAYS;
Object.assign(WAY, { made: true, careful: true });
const PEOPLE = ['Mary', 'John', 'Daniel'];
const ROOMS = ['office', 'kitchen', 'garden', 'hallway', 'bathroom'];
const walk = k => Array.from({ length: 9 }, (_, i) => `${PEOPLE[Math.floor(chance(1, k, i) * 3)]} went to the ${ROOMS[Math.floor(chance(2, k, i) * 5)]}.`);
const where = k => {
  const story = walk(k);
  const [, who, room] = /^(\w+) went to the (\w+)/.exec(story.at(-1 - (k % 3)));
  const newer = story.slice(story.length - (k % 3)).some(s => s.startsWith(who));
  return newer ? null : { id: 'w' + k, task: 1, story, ask: `Where is ${who}?`, answer: room };
};
const stories = Array.from({ length: 150 }, (_, k) => ({ story: walk(500 + k) }));
const puzzles = [...Array.from({ length: 200 }, (_, k) => where(k)).filter(Boolean), ...newKinds(stories, 60, 3).filter(p => p.task !== 25), ...routes(2, 80)];
const l = shuffled(puzzles, 4);
const pool = l.filter((_, i) => i % 3 === 0);
const gate = l.filter((_, i) => i % 3);
const map = newMap(1);
const me = newBuilder(1);
const practise = () => {
  for (let k = 0; k < 2; k++) for (const p of shuffled(pool, 5, k)) S.think(map, p);
};
practise();
for (let r = 0; r < 14; r++) if (build(me, map, groupsOf(map, pool), pool, gate, r)?.v.kept) practise();
assert.ok(map.made.length > 1, 'it built some ways');
for (const m of map.made) for (let k = 0; k <= m.parts.length; k++) assert.ok(k === m.parts.length ? !nextParts(m.parts, map.made).length : m.parts[k].startsWith('row:') || nextParts(m.parts.slice(0, k), []).includes(m.parts[k]), 'only whole ways: ' + m.id);
const right = average(S.score(map, routes(4, 40, 9)));
assert.ok(right > 0.9, 'routes of four steps, never practised: ' + right);

const thing = { id: idOf(['first', 'every', 'thing']), parts: ['first', 'every', 'thing'], part: true };
const row = { id: idOf(['row:' + thing.id, 'different']), parts: ['row:' + thing.id, 'different'] };
const two = Object.assign(newMap(2), { made: [thing, row] });
for (let k = 0; k < 2; k++) for (const p of shuffled(pool, 6, k)) S.think(two, p);
const rooms = newKinds(stories.map(s => ({ story: s.story.toReversed() })), 40, 5).filter(p => p.task === 22);
assert.ok(average(S.score(two, rooms)) > 0.9, 'a row that asks another way at every moment');
console.log('All good. Built:', map.made.map(m => m.id).join('; '));
