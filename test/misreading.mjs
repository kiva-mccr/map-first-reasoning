// Reading again in experiments/thinking/better.mjs: text is mended only where it is broken, suspicious sentences are found,
// and with all switches off a story is read as before. node test/misreading.mjs
import assert from 'node:assert/strict';
import { factsOf, known, pieces, read } from '../experiments/thinking/ask.mjs';
import { near, pairsOf, READ, readBetter, suspects } from '../experiments/thinking/better.mjs';
import { tidy } from '../experiments/thinking/tidy.mjs';

// Mended: a full stop between two glued sentences, and broken words. Left alone: a name that belongs to the sentence.
assert.equal(
  tidy('Meera saw her brother Tomas. Tomas passed his math class Meera is proud.'),
  'Meera saw her brother Tomas. Tomas passed his math class. Meera is proud.'
);
assert.equal(
  tidy("Meera 'son Ravi came late. Ravi did n't call Meera."),
  "Meera's son Ravi came late. Ravi didn't call Meera."
);
for (const fine of [
  'Meera took her son Ravi and her sister Asha to the park. Ravi and Asha played.',
  'Ravi went with Meera and Asha. Then Meera called Ravi, who was asleep.'
])
  assert.equal(tidy(fine), fine);

// Which words go together is counted over practice stories.
const couple = { facts: [] };
for (let i = 0; i < 20; i++)
  couple.facts.push(
    ['A' + i, 'husband', 'B' + i],
    ['B' + i, 'wife', 'A' + i],
    ['C' + i, 'son', 'D' + i],
    ['D' + i, 'mother', 'C' + i]
  );
const pairs = pairsOf([couple]);
const story = 'Meera took her son Ravi to the park. Ravi asked Tomas to come. Meera and her husband Tomas were late.';
const good = [
  ['Ravi', 'son', 'Meera'],
  ['Meera', 'mother', 'Ravi'],
  ['Tomas', 'husband', 'Meera'],
  ['Meera', 'wife', 'Tomas']
];
const marked = suspects(story, good, pairs);
assert.deepEqual(marked, ['Ravi asked Tomas to come.'], 'only the sentence whose people are in no fact together');
const turned = [['Ravi', 'son', 'Meera'], ['Meera', 'son', 'Ravi'], ...good.slice(2)];
assert.ok(
  suspects(story, turned, pairs).includes('Meera took her son Ravi to the park.'),
  'two sons of each other clash'
);

// A fact about two people who share no sentence is dropped.
const apart = 'Meera sang. It was late. Tomas met Ravi.';
assert.deepEqual(
  near(apart, [
    ['Tomas', 'son', 'Meera'],
    ['Ravi', 'son', 'Tomas']
  ]),
  [['Ravi', 'son', 'Tomas']]
);

// With everything off: the same questions to the LLM and the same facts as before. With reread on, the misread sentence is put right.
const say = facts => facts.map(([a, w, b]) => `${b}'s ${w} is ${a}`).join('\n');
const asked = [];
const fake = async messages => {
  const text = messages.at(-1).content;
  asked.push(JSON.stringify(messages));
  return text === 'Meera took her son Ravi to the park.'
    ? say(good.slice(0, 2))
    : text.includes(story)
      ? say(turned)
      : '';
};
const count = { read: 0, who: 0, reread: 0 };
const before = await readBetter(story, fake, pairs, count);
assert.deepEqual(before, known(factsOf(say(turned)), story));
assert.deepEqual(
  asked,
  pieces(story, 3).map(([now, earlier]) => JSON.stringify(read(now, true, earlier)))
);
assert.equal(count.reread, 0);
READ.reread = true;
const after = await readBetter(story, fake, pairs, count);
assert.deepEqual(after.map(String).sort(), good.map(String).sort());
assert.equal(count.reread, 2);
console.log('ok  reading again: mended text, suspicious sentences, and as before with all switches off');
