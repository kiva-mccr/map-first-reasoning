// Exact sums (SET.sums 'exact'): the page works out every total, whoever fills the other blanks. node test/sums.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { standIn } from './lifeline.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, T, PRACTICE, HARDER, HELD, newMap, saveMap, loadMap, startThread, solveSteps, solve, runPass, now, fill, hasSource, promptFor, numbersIn, numberOf, written, exactly, isRight, shuffled, chance, hash, lower };'
)();
const { SET, MEM, T } = E;
assert.equal(SET.sums, 'written', 'the engine starts with the old rule, the page with the exact one');

/* Reading and writing numbers. */
const says = s => E.numbersIn(s).map(x => String(x.n));
for (const [s, ...n] of [
  ['Fay has four coins.', '4'],
  ['two hundred and five coins', '205'],
  ['a hundred thousand', '100000'],
  ['three hundred two thousand and six', '302006'],
  ['1,200 coins and 7 more', '1200', '7'],
  ['5 million', '5000000'],
  ['99999999999999999999', '99999999999999999999'],
  ['two and three', '2', '3'],
  ['one two', '1', '2'],
  ['two and a half coins'],
  ['two dozen eggs'],
  ['3.5 or 3/4 or a well-known one-off']
])
  assert.deepEqual(says(s), n, s);
for (let n = 0n; n < 3_000_000n; n += n < 1300n ? 1n : 7919n) {
  assert.equal(E.numberOf(E.written(n, false))?.n, n);
  assert.equal(E.numberOf(E.written(n, true, true))?.n, n);
}

/* Every total, and what is dropped. */
SET.sums = 'exact';
const adds = (number, more, total) => E.exactly('adds', { number, more, total })?.total ?? null;
const takes = (number, less, total) => E.exactly('takes', { number, less, total })?.total ?? null;
assert.equal(adds('four', 'two', 'seven'), 'six');
assert.equal(adds('fifteen', 'nine'), 'twenty-four');
assert.equal(adds('4', 'two'), '6');
assert.equal(adds('1,999', '1'), '2,000');
assert.equal(adds('99999999999999999999', '1'), '100000000000000000000');
assert.equal(takes('two', 'two'), 'zero');
assert.equal(takes('two', 'three', 'one'), null, 'below zero');
assert.equal(adds('follows', 'two', 'six'), null, 'no number');
const joined = (a, b, c) => E.exactly('follows', { 'fact 1': a, 'fact 2': b, 'new fact': c });
assert.ok(joined('fay has six', 'six is even', 'fay has 6'));
assert.equal(joined('fay has four coins', 'fay found two more', 'fay has six coins'), null);

/* A thread with a story of our own, ready for a sum. */
const thread = (has, change, id) => {
  const puzzle = {
    id: 'own',
    family: 'count',
    story: [
      [`Fay has ${has} coins.`, 'fact'],
      [`Fay ${change}.`, 'question']
    ],
    ask: 'How many coins does Fay have now?',
    answer: '?',
    table: []
  };
  const th = E.startThread(puzzle);
  const words = change.split(' ');
  th.lines.push({
    n: th.lines.length + 1,
    template: 'event',
    kind: 'event',
    label: 'e',
    fillers: [
      { blank: 'X', words: 'Fay', line: 2 },
      { blank: 'did', words: words[0], line: 2 },
      { blank: 'Y', words: words.slice(1).join(' '), line: 2 }
    ],
    sentence: `The event is: Fay ${change}.`
  });
  return { th, t: T[id] };
};
/* Duo: the model is asked for the two numbers only, may pick nothing but numbers, and never writes a total. */
{
  const { th, t } = thread('two hundred', 'found 15 more', 'adds');
  const ask = E.fill(t, th);
  const [prompt, grammar] = ask.next().value;
  assert.ok(prompt.filter(m => m.role === 'assistant').every(m => !m.content.includes('makes')));
  assert.ok(!grammar.includes('makes') && !grammar.includes('open'), grammar);
  assert.ok(grammar.includes('"two hundred"') && !/"(two|hundred|coins)"/.test(grammar), grammar);
  const r = ask.next('[two hundred] and [15]').value;
  assert.equal(r.sentence, 'Two hundred and 15 more makes 215.');
  assert.deepEqual(
    r.fillers.map(f => f.line),
    [1, 4, null]
  );
}
{
  const { th, t } = thread('two', 'lost three of them', 'takes');
  const ask = E.fill(t, th);
  ask.next();
  assert.equal(ask.next('[two] take away [three]').value, null, 'below zero the step is dropped');
}
assert.equal(E.hasSource(T.adds, thread('some', 'found two more', 'adds').th.lines), false, 'no number, no sum');

/* Lifeline: a wrong total from a model is mended before it is used or learned, and one example is enough for numbers
   of any size. */
Object.assign(SET, { fill: 'memory', starter: 'none', askWhen: 'stuck', notes: 'on', askMore: 'on' });
{
  const map = E.newMap(1);
  const mem = MEM.memoryOf(map);
  const example = { th: thread('two', 'found two more', 'adds') };
  const wrong = () => ({
    fillers: [
      { blank: 'number', words: 'two', line: 1 },
      { blank: 'more', words: 'two', line: 4 },
      { blank: 'total', words: 'seven', line: null }
    ],
    sentence: 'Two and two more makes seven.'
  });
  const r = E.now(MEM.askModel(mem, example.th.t, example.th.th, { teacher: wrong }));
  assert.equal(r.sentence, 'Two and two more makes four.');
  assert.deepEqual(r.from, [1, 4]);
  const lines = MEM.seenLines(thread('three', 'found two more', 'adds').th.lines);
  MEM.teach(mem, [
    {
      t: 'adds',
      by: { number: 'three', more: 'two', total: 'seven' },
      from: [lines[0], lines[3]],
      ask: 'how many',
      names: new Set(['fay'])
    }
  ]);
  const says = (has, change) => {
    const { th } = thread(has, change, 'adds');
    return MEM.recall(mem, T.adds, th)?.sentence ?? null;
  };
  assert.equal(says('five', 'found one more'), 'Five and one more makes six.');
  assert.equal(
    says('two hundred', 'found thirty-five more'),
    'Two hundred and thirty-five more makes two hundred thirty-five.'
  );
  assert.equal(says('1,200', 'found 7 more'), '1,200 and 7 more makes 1,207.');
  assert.equal(says('some', 'found two more'), null);
}

/* A map that learned a wrong total while they were still written gets it right once the switch is on. */
{
  SET.sums = 'written';
  const map = E.newMap(2);
  const { th } = thread('four', 'found two more', 'adds');
  const lines = MEM.seenLines(th.lines);
  const x = {
    t: 'adds',
    by: { number: 'four', more: 'two', total: 'seven' },
    from: [lines[0], lines[3]],
    ask: 'how many',
    names: new Set(['fay'])
  };
  MEM.teach(MEM.memoryOf(map), [x]);
  const says = m => MEM.recall(MEM.memoryOf(m), T.adds, thread('three', 'found two more', 'adds').th).sentence;
  assert.equal(says(map), 'Three and two more makes seven.');
  const saved = E.saveMap(map);
  SET.sums = 'exact';
  assert.equal(says(E.loadMap(saved)), 'Three and two more makes five.');
}

/* Whole runs: with a stand-in that gets blanks wrong, and with the table and its made-up slips, no thought holds a
   wrong sum, and a map saves and loads the same. */
const wrongSums = thoughts => {
  let seen = 0;
  for (const th of thoughts)
    for (const l of th.lines)
      for (const [, a, op, b, c] of l.sentence.matchAll(
        /(?:^|; )([\w,' -]+?) (and|take away) ([\w,' -]+?) (?:more makes|leaves) ([\w,-]+)/gi
      )) {
        if (l.template === 'follows') continue;
        seen++;
        const [x, y, z] = [a, b, c].map(w => E.numberOf(w)?.n);
        assert.equal(op === 'and' ? x + y : x - y, z, l.sentence);
      }
  return seen;
};
const count = [...E.PRACTICE, ...E.HARDER].filter(p => p.family === 'count' && !p.held);
{
  Object.assign(SET, { starter: 'easy' });
  const map = E.newMap(5);
  const how = { help: true, teacher: standIn(E, 0.5) };
  const all = [];
  for (let i = 0; i < 12; i++) all.push(...E.runPass(map, count, how));
  assert.ok(wrongSums(all) > 10);
  const memory = m => JSON.stringify(MEM.pack(MEM.memoryOf(m)));
  assert.ok(memory(E.loadMap(E.saveMap(map))) === memory(map), 'saved and loaded, it remembers the same');
}
{
  SET.fill = 'given';
  const map = E.newMap(6);
  const all = [];
  let slipped = 0;
  for (let i = 0; i < 40; i++)
    for (const th of E.runPass(map, count, { slips: 'loose', back: true, grow: ['merge', 'fade'] })) {
      all.push(th);
      if (th.lines.some(l => l.slipped)) slipped++;
    }
  assert.ok(wrongSums(all) > 200 && slipped > 20, `${slipped} slipped`);
  assert.equal(E.runPass(E.newMap(7), count, {}).length, count.length);
}
console.log('PASS exact sums: read, worked out, dropped when they cannot be done, and never learned wrong');
