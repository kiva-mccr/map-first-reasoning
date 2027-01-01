// Relay: the map that thinks with facts gives the same answers as the one in the experiment, its stories are true, what is
// held back never teaches, and files are checked. node test/relay.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import * as lab from '../experiments/thinking/map.mjs';

const R = new Function(read('src/engine.js') + read('src/relay.js') + '\nreturn RELAY;')();
const stories = Array.from({ length: 300 }, (_, i) => R.practiceStory(3, i));
const held = R.testStories(15);

/* The stories: always the same, each told whole, and nobody is in one twice under the same name. */
assert.deepEqual(R.practiceStory(3, 17), stories[17]);
assert.notEqual(R.practiceStory(4, 17).story, stories[17].story, 'another map gets its stories in another order');
assert.deepEqual([...new Set(stories.map(p => p.hops))].sort(), [2, 3]);
assert.deepEqual([...new Set(held.map(p => p.hops))], [4, 5, 6, 7, 8, 9, 10]);
assert.ok(held.every(p => p.held) && !stories.some(p => p.held));
assert.ok(!stories.some(p => held.some(h => h.story === p.story)));
for (const p of [...stories, ...held]) {
  for (const [a, , b] of p.facts) assert.ok(p.story.includes(a) && p.story.includes(b), 'everybody in a fact is named');
  for (const who of p.ask) assert.ok(p.story.includes(who));
  assert.ok(R.WORDS.flat().includes(p.answer));
}

/* The same map as in the experiment, with its two switches on and with either one off. */
const good = {};
for (const [check, hide] of [
  [true, true],
  [false, true],
  [true, false]
]) {
  Object.assign(R.HOW, { check, hide });
  const steps = R.practise(stories);
  let right = 0;
  let same = 0;
  lab.HOW.check = check;
  const labHides = 'hide' in lab.HOW;
  if (labHides) lab.HOW.hide = hide;
  const theirs = lab.practise(stories);
  for (const p of held) {
    const r = R.think({ steps }, p.facts, p.ask);
    right += r.answer === p.answer;
    const t = lab.think(theirs, p.facts, p.ask);
    same += r.answer === t.answer && r.sure === t.sure;
  }
  good[`${check} ${hide}`] = right / held.length;
  if (hide || labHides) assert.equal(same, held.length, `the experiment's answers, with ${check} and ${hide}`);
}
Object.assign(R.HOW, { check: true, hide: true });
assert.ok(good['true true'] > 0.6, `${good['true true']} right on longer questions`);

/* Sureness as how often it was right: never falls as the map gets surer, and says nothing with too few cases. */
const cases = Array.from({ length: 200 }, (_, i) => ({ sure: i / 200, right: (i * 7) % 200 < i, said: true }));
const share = R.levels(cases);
const line = Array.from({ length: 21 }, (_, i) => share(i / 20));
assert.ok(line.every((x, i) => x >= 0 && x <= 1 && (!i || x >= line[i - 1])));
assert.equal(R.levels(cases.slice(0, 5))(0.5), null);

/* Reading: both ways round, names that are in the story only. */
const said =
  "Leila's brother is Omar; Omar's sister is Leila\nSomeone's friend is Leila\nOmar's brother is her brother\nnothing here";
assert.deepEqual(R.known(R.factsOf(said), 'Leila called her brother Omar.'), [
  ['Omar', 'brother', 'Leila'],
  ['Leila', 'sister', 'Omar']
]);

/* Saved and opened again it is the same map. A file that is something else is refused in words. */
const map = R.newKinMap(3);
map.solved = stories.slice(0, 50).map(({ id, hops, ask, answer, facts }) => ({ id, hops, ask, answer, facts }));
map.seen = 50;
map.at.own = 50;
map.steps = R.practise(map.solved);
const again = R.loadKinMap(R.saveKinMap(map));
again.steps = R.practise(again.solved); // the page works the steps out again too
for (const p of held) assert.deepEqual(R.think(again, p.facts, p.ask).sure, R.think(map, p.facts, p.ask).sure);
assert.deepEqual([again.seen, again.at, again.solved], [map.seen, map.at, map.solved]);
for (const wrong of ['{}', '{"format":"relay-stories","practice":[{"story":1}],"test":[]}'])
  assert.throws(() => R.readStories(wrong), Error);
/* Stories without facts stay readable after they were kept and opened again. */
const bare = { format: 'relay-stories', name: 'Bare', practice: [stories[0]], test: [held[0]] };
bare.practice = bare.practice.map(({ facts, ...p }) => p);
const once = R.readStories(bare);
assert.deepEqual(R.readStories({ format: 'relay-stories', ...once }), once);
/* A word an LLM made of two stays whole. */
const two = R.practise(
  Array.from({ length: 4 }, (_, i) => ({
    id: `t${i}`,
    hops: 2,
    ask: ['A', 'C'],
    answer: 'uncle',
    facts: [
      ['B', 'mother', 'C'],
      ['A', 'little brother', 'B']
    ]
  }))
);
assert.ok(R.rulesFor({ steps: two }, 'uncle').some(r => r.says.includes('little brother of')));
assert.throws(() => R.loadKinMap({ format: 'relay-map', solved: 5 }), Error);
console.log(`PASS Relay: ${Math.round(good['true true'] * 100)}% right on longer questions, as in the experiment`);
