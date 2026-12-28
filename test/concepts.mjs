// How the page words the concepts a map has unified. node test/concepts.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
const { conceptsOf, conceptsSay, asideSay } = new Function(
  read('src/concepts.js') + '\nreturn { conceptsOf, conceptsSay, asideSay };'
)();
assert.equal(conceptsSay(new Set()), 'No words joined into one concept yet.');
assert.equal(
  conceptsSay(new Set(['wolf|wolves', 'cat|cats'])),
  'Joined into one concept: wolf and wolves; cat and cats.'
);
assert.deepEqual(conceptsOf(['cat|cats', 'dog|dogs', 'cats|kitten']), [
  ['dog', 'dogs'],
  ['cat', 'cats', 'kitten']
]);
assert.equal(conceptsSay(['cat|cats', 'cats|kitten']), 'Joined into one concept: cat, cats and kitten.');
assert.match(conceptsSay('abcdefgh'.split('').map(x => `${x}|${x}s`)), /; f and fs; and 2 more\.$/);
assert.deepEqual(
  [asideSay([]), asideSay([{}, {}]), asideSay([{ aside: true }, {}, {}])],
  ['No lessons set aside yet.', 'No lessons set aside yet.', '1 of 3 lessons set aside.']
);
console.log('PASS the wording of joined concepts');
