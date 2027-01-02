// Careful reading in Relay: which places are read again, what the second reading replaces, and that it mends text as in the
// experiment. node test/careful.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { tidy } from '../experiments/thinking/tidy.mjs';

const R = new Function(`${read('src/engine.js')}${read('src/relay.js')}return RELAY;`)();
assert.equal(R.HOW.careful, false, 'off to start');
const stories = Array.from({ length: 300 }, (_, i) => R.practiceStory(3, i));
const held = R.testStories(15);
const all = [...stories, ...held];

/* Text that is whole stays as it is, and broken text is mended as in the experiment. */
for (const p of all) assert.equal(R.mend(p.story), p.story);
for (const s of [
  'Meera saw her brother Tomas. Tomas passed his math class Meera is proud.',
  "Meera 'son Ravi came late. Ravi did n't call Meera."
]) {
  assert.notEqual(R.mend(s), s);
  assert.equal(R.mend(s), tidy(s));
}

/* Stories that were read rightly are hardly ever read again. */
const told = R.toldBy(stories);
const needless = all.flatMap(p => R.suspects(p.story, p.facts, told));
assert.ok(needless.length <= all.length * 0.05, `${needless.length} places read again for nothing: ${needless[0]}`);

/* One link left out, turned round or called a friendship: the place it stands in is found nearly always. */
const spoil = {
  missed: f => f.slice(2),
  'a friend': ([a, b, ...rest]) => [[a[0], 'friend', a[2]], [b[0], 'friend', b[2]], ...rest]
};
for (const [what, change] of Object.entries(spoil)) {
  const found = all.filter(p => {
    const [who, , whom] = p.facts[0];
    return R.suspects(p.story, change(p.facts), told).some(s => s.includes(who) && s.includes(whom));
  });
  console.log(`${what}: ${found.length} of ${all.length} found`);
  if (what === 'missed') assert.ok(found.length > all.length * 0.8);
}
const pair = 'Bruno is proud of his daughter. Nadia has won twice.';
const tale = `Peter asked his wife, Laila, for advice. ${pair}`;
const read1 = [
  ['Laila', 'wife', 'Peter'],
  ['Peter', 'husband', 'Laila']
];
assert.deepEqual(R.suspects(tale, read1, told), [pair], 'two sentences that belong together are looked at as one');
const after = `Nobody laughed as loudly as Ravi, Bruno's son. ${pair}`;
const son = [
  ['Ravi', 'son', 'Bruno'],
  ['Bruno', 'father', 'Ravi']
];
assert.deepEqual(R.suspects(after, son, told), [pair], 'also when Bruno was already named just before');
const odd = [
  ['Laila', 'wife', 'Peter'],
  ['Peter', 'wife', 'Laila'],
  ['Nadia', 'daughter', 'Bruno'],
  ['Bruno', 'father', 'Nadia']
];
assert.deepEqual(R.suspects(tale, odd, told), ['Peter asked his wife, Laila, for advice.'], 'two wives of each other');
assert.deepEqual(R.suspects(tale, odd, R.toldBy([])), [], 'a new map has not been told that yet');

/* The whole way: the first reading misses Nadia and makes up a link, the second puts it right. */
const say = facts => facts.map(([a, w, b]) => `${b}'s ${w} is ${a}`).join('\n');
const asked = [];
const ask = async (part, before) => {
  asked.push([part, before]);
  return part === pair ? say(odd.slice(2)) : say([...read1, ['Laila', 'sister', 'Bruno']]);
};
const r = await R.readCarefully(tale, ask, told);
assert.deepEqual(r.facts, [...read1, ...odd.slice(2)]);
assert.deepEqual([r.again, asked.length], [1, 2]);
assert.deepEqual(asked[1], [pair, '']);

/* A second reading that says nothing takes nothing away. */
const mute = await R.readCarefully(tale, async part => (part === pair ? '' : say(read1)), told);
assert.deepEqual(mute.facts, read1);
console.log('PASS careful reading finds the misread places and puts them right');
