// The thread in plain words: every step has a wording that uses all its blanks, and nothing is mended. node
// test/plain.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const P = new Function(
  read('src/engine.js') +
    read('src/plain.js') +
    '\nreturn { TEMPLATES, OLD, HARDER, T, PLAIN, plainLine, plainWords, newMap, runPass };'
)();
const { T, plainLine } = P;
const blanks = s => new Set(s.match(/\[[^\]]+\]/g));
const say = (id, by, ...story) => plainLine(T[id], by, story);

for (const id in P.PLAIN) {
  assert.ok(T[id], `${id} is a step`);
  assert.deepEqual([...blanks(P.PLAIN[id])].sort(), [...blanks(T[id].text)].sort(), `${id} keeps every blank`);
}

assert.equal(
  say('follows', {
    'fact 1': 'the torch is in the bag',
    'fact 2': 'the bag was moved to the workshop',
    'new fact': 'the torch is in the workshop'
  }),
  'The torch is in the bag, and the bag was moved to the workshop. So the torch is in the workshop.'
);
assert.equal(
  say('follows', {
    'fact 1': 'if the cat hides, the vase falls',
    'fact 2': 'the cat hides',
    'new fact': 'the vase falls'
  }),
  'If the cat hides, the vase falls. The cat hides. So the vase falls.'
);
/* Names get their capitals back, ordinary opening words do not. */
assert.equal(
  say('stays', { X: 'june', thing: 'the shell', place: 'the library' }, 'June put down the shell.'),
  'June put the shell down in the library, so the shell is in the library.'
);
assert.equal(
  say('answer', { thing: 'cats' }, 'Cats are afraid of sheep.', 'Emily is a cat.'),
  'So its answer is cats.'
);
/* An event is a line of the story, or else it is quoted as it is. */
assert.equal(
  say('event', { X: 'the box', did: 'was moved to', Y: 'the hall' }, 'Then the box was moved to the hall.'),
  'It notices that the box was moved to the hall.'
);
assert.equal(
  say('event', { X: 'the', did: 'ring to', Y: 'hana' }, 'June gave the ring to Hana.'),
  'It picks out the words “the ring to Hana”.'
);
/* A narrower copy of a step, with one blank filled for good. */
assert.equal(
  plainLine(
    { id: 'g1', base: 'event', text: 'The event is: [X] went to [Y].', lock: ['did', 'went to'] },
    { X: 'june', Y: 'the hall' },
    ['June went to the hall.']
  ),
  'It notices that June went to the hall.'
);
/* A garbled thought stays garbled. */
assert.equal(say('answer', { thing: 'the blue cup or' }), 'So its answer is the blue cup or.');

/* Every thought of a fresh map, over every kind of puzzle, keeps the words that were put in its blanks. */
let n = 0;
for (const th of P.runPass(P.newMap(3), [...P.OLD, ...P.HARDER]))
  for (const l of th.lines)
    if (T[l.template]) {
      const s = plainLine(
        T[l.template],
        Object.fromEntries(l.fillers.map(f => [f.blank, f.words])),
        th.puzzle.story.map(x => x[0])
      ).toLowerCase();
      n++;
      assert.ok(!/undefined|\[|\]/.test(s), s);
      for (const f of l.fillers) assert.ok(s.includes(f.words.toLowerCase()), `${f.words} in ${s}`);
    }
console.log(`Plain words: ${Object.keys(P.PLAIN).length} wordings, ${n} thoughts, all as they should be.`);
