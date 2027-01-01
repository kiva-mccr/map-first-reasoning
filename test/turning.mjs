// The map of experiments/thinking/ learns to turn facts round when it gets each fact only once, and uses “her” and “his” for it.
// node test/turning.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { HOW, practise, think } from '../experiments/thinking/map.mjs';
import { plainOf } from '../experiments/thinking/plain.mjs';
import { chance } from '../experiments/thinking/common.mjs';

const R = new Function(read('src/engine.js') + read('src/relay.js') + '\nreturn RELAY;')();
const luck = chance(5);
const WOMEN = [
  'daughter',
  'mother',
  'sister',
  'wife',
  'aunt',
  'niece',
  'grandmother',
  'granddaughter',
  'mother-in-law'
];
const woman = (p, name) =>
  [...p.facts, [p.ask[0], p.answer]].some(f => f[0] === name && (WOMEN.includes(f[1]) || f[1] === 'daughter-in-law'));

/* Every pair of people once, one way round or the other, with the mark a sentence would have had. */
function once(p) {
  const pairs = new Map();
  for (const f of p.facts)
    pairs.set([f[0], f[2]].sort().join('|'), [...(pairs.get([f[0], f[2]].sort().join('|')) ?? []), f]);
  const facts = [...pairs.values()].map(l => l[Math.floor(luck() * l.length)]);
  return { ...p, facts, marks: facts.map(f => [f[2], woman(p, f[2]) ? 'her' : 'his']) };
}
const practice = Array.from({ length: 300 }, (_, i) => once(R.practiceStory(3, i)));
const held = R.testStories(15).map(once);
const rightWith = set => {
  Object.assign(HOW, { signs: false, turn: false, clash: false }, set);
  const map = practise(practice);
  return { map, right: held.filter(p => think(map, p.facts, p.ask, p.marks).answer === p.answer).length / held.length };
};
const without = rightWith({});
const learnt = rightWith({ signs: true, turn: true });
assert.ok(learnt.right > without.right + 0.1, `${learnt.right} right with turning, ${without.right} without`);

/* Told only that Ann's father is Bob and that it is “her” father, the map knows what Ann is to Bob. */
const turn = (facts, marks) => think(learnt.map, facts, ['Ann', 'Bob'], marks).answer;
assert.equal(turn([['Bob', 'father', 'Ann']], [['Ann', 'her']]), 'daughter');
assert.equal(turn([['Bob', 'father', 'Ann']], [['Ann', 'his']]), 'son');
Object.assign(HOW, { signs: false, turn: false, clash: false });
assert.equal(turn([['Bob', 'father', 'Ann']], [['Ann', 'her']]), null, 'switched off, it does not turn facts');

/* What the LLM wrote, as facts and marks. */
assert.deepEqual(plainOf('Ashley and her brothers Brad and Anthony\nOmar and his wife Leila.\nnone\nsomething else'), {
  facts: [
    ['Brad', 'brother', 'Ashley'],
    ['Anthony', 'brother', 'Ashley'],
    ['Leila', 'wife', 'Omar']
  ],
  marks: [
    ['Ashley', 'her'],
    ['Omar', 'his']
  ]
});
console.log(
  `PASS Turning facts round: ${Math.round(100 * learnt.right)}% right on longer questions, ${Math.round(100 * without.right)}% without it`
);
