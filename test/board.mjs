// The board: exact facts, and signs the map looks at to pick a step (SET.board). node test/board.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { standIn } from './lifeline.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, T, PRACTICE, HELD, PUZZLE, newMap, saveMap, loadMap, startThread, options, signPull, solve, isRight, shuffled, chance, hash, lower };'
)();
const { MEM, SET } = E;
assert.equal(SET.board, 'off', 'off to start');
Object.assign(SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', sums: 'exact' });
const how = { help: true, back: true, teacher: standIn(E, 0.3) };
const raise = (seed, board) => {
  SET.board = board;
  const map = E.newMap(seed);
  const thoughts = [0, 1].flatMap(i => E.shuffled(E.PRACTICE, seed, i).map(p => E.solve(map, p, how)));
  return { map, thoughts };
};
const tested = (map, puzzles) =>
  puzzles.map((p, i) => {
    map.puzzlesSeen = 5000 + i;
    return E.solve(map, p, { ...how, learning: false });
  });
const share = l => l.filter(E.isRight).length / l.length;
const happened = lines => lines.map(s => [s, / (is|has) /.test(s) ? 'fact' : 'question']);
const puzzle = (id, lines, ask, answer) => ({ id, story: happened(lines), ask, answer, table: [], held: true });

/* Off, nothing of it is kept or shown. */
const off = raise(2, 'off');
assert.ok(!off.map.signs && !E.saveMap(off.map).includes('"signs"'));
assert.ok(off.thoughts.every(t => t.hops.every(h => !h.signs)));

/* On, every choice notes the signs that stood, and the map keeps how each step did under them. */
const on = raise(2, 'on');
assert.ok(on.thoughts.every(t => (t.first ?? t).hops.every(h => h.signs.length > 0)));
for (const [key, [wins, uses]] of Object.entries(on.map.signs)) {
  assert.match(key, /^[a-z, ]+>[a-z]+$/);
  assert.ok(wins >= 0 && uses >= wins, key);
}
/* A sign never lifts a step, and one with no record changes nothing. */
const pull = (signs, s) => E.signPull({ signs }, [s], 'answer');
assert.equal(pull({}, 'new'), 1);
assert.equal(pull({ 'any>answer': [50, 100], 's>answer': [40, 40] }, 's'), 1);
assert.ok(pull({ 'any>answer': [50, 100], 's>answer': [0, 40] }, 's') < 0.05);

/* Saved and loaded, it is the same. What does not fit is left out. */
const again = E.loadMap(E.saveMap(on.map));
assert.deepEqual(again.signs, on.map.signs);
const odd = JSON.parse(E.saveMap(on.map));
odd.signs = { 'any>answer': [1, 2], 'any>nothing': [1, 2], '<b>>answer': [1, 2], 'any>event': [3, 2], 'any>gets': 'x' };
odd.signs['any>runs'] = ['10', '9'];
odd.signs['any>answer>gets'] = [1, 2];
const saved = JSON.stringify(odd).replace('"any>event":[3,2]', '"any>event":[1e999,1e999]');
assert.deepEqual(E.loadMap(saved).signs, { 'any>answer': [1, 2] });
assert.equal(E.loadMap(E.saveMap(off.map)).signs, undefined, 'an older map opens as before');

/* Copies are exact: a part of a card, whole, and numbers of any length. */
const story = puzzle('b1', ['Max has two hundred coins.', 'Max picked up the red ball.'], 'Who has the ball?', 'Max');
const th = E.startThread(story);
const copies = (id, by) => MEM.onCards(id, by, th);
assert.ok(copies('gets', { X: 'Max', Y: 'Max', thing: 'the red ball' }));
assert.ok(!copies('gets', { X: 'Max', Y: 'Max', thing: 'the red' }));
assert.ok(copies('adds', { number: 'two hundred', more: 'two hundred', total: 'four hundred' }));

/* What was over by then can't be used, nor called so now. */
const moved = E.startThread(
  puzzle(
    'b2',
    ['Ana gave the key to Ben.', 'Ben gave the key to Max.', 'Max went to the hall.', 'Max went to the barn.'],
    'Where is the key?',
    'the barn'
  )
);
const [first, second, hall, barn] = MEM.seenLines(moved.lines);
assert.ok(!MEM.stillSo('gets', [first], moved) && MEM.stillSo('gets', [second], moved));
assert.ok(!MEM.stillSo('carries', [second, hall], moved) && MEM.stillSo('carries', [second, barn], moved));
assert.ok(MEM.stillSo('hadit', [first], moved), 'who had it first may look back');

/* What the page shows: empty at first, then what was noticed, with where each comes from. */
assert.deepEqual(MEM.factsOf(moved), []);
const line = (th, template, kind, sentence, fillers) =>
  th.lines.push({
    n: th.lines.length + 1,
    template,
    kind,
    sentence,
    fillers: fillers.map(([blank, words, line]) => ({ blank, words, line }))
  });
const notice = (th, n, X, did, Y) =>
  line(th, 'event', 'event', '', [
    ['X', X, n],
    ['did', did, n],
    ['Y', Y, n]
  ]);
notice(moved, 1, 'Ana', 'gave the key to', 'Ben');
notice(moved, 2, 'Ben', 'gave the key to', 'Max');
notice(moved, 3, 'Max', 'went to', 'the hall');
line(moved, 'carries', 'fact', '', [
  ['X', 'Max', 7],
  ['thing', 'the key', 7],
  ['place', 'the hall', 8]
]);
const says = th => MEM.factsOf(th).map(f => `${f.says}, line ${f.line}`);
assert.deepEqual(says(moved), [
  'The key is in the hall, line 9',
  'Max is in the hall, line 3',
  'Max has the key, line 2'
]);
notice(moved, 4, 'Max', 'went to', 'the barn');
assert.deepEqual(says(moved), ['Max is in the barn, line 4', 'Max has the key, line 2'], 'the key went along');
/* What it can't be sure of is not called true. */
const told = (id, lines, seen) => {
  const th = E.startThread(puzzle(id, lines, 'Where is the key?', ''));
  for (const n of seen) {
    const [, X, did, Y] = /^(\w+) (.*?) ?(the \w+|\w+)\.$/.exec(lines[n - 1]);
    notice(th, n, X, did, Y);
  }
  return th;
};
const round = ['Max went to the hall.', 'Max went to the barn.', 'Max went to the hall.'];
assert.deepEqual(says(told('b4', round, [1])), ['Max is in the hall, line 1']);
assert.deepEqual(says(told('b5', round, [1, 2])), ['Max is in the hall, line 3'], 'a line said twice');
const drops = ['Max picked up the key.', 'Max dropped the key.', 'Max went back to the hall.'];
assert.deepEqual(says(told('b6', drops, [1, 2, 3])), ['Max is in the hall, line 3', 'Nobody has the key, line 2']);
const odd2 = ['Max picked up the key.', 'Max hid the key.'];
assert.deepEqual(says(told('b7', odd2, [1, 2])), [], 'words it can not read');
const again2 = ['Max went to the hall.', 'Max put down the key.', 'Ben picked up the key.', 'Ben went to the barn.'];
const late = told('b8', again2, [1, 2, 3, 4]);
line(late, 'stays', 'fact', '', [
  ['X', 'Max', 6],
  ['thing', 'the key', 7],
  ['place', 'the hall', 6]
]);
assert.ok(!says(late).some(s => s.startsWith('The key is in')), 'a fact that comes too late');
const hedged = puzzle('b3', ['Pia says the coin is in the cup.', 'The hat is in the box or the bag.'], 'Where?', '');
assert.deepEqual(MEM.factsOf(E.startThread(hedged)), [], 'a claim or a list is no fact');

/* Every fact shown stands in the thread, and nobody is in two places. The outlook speaks in all its ways. */
const seen = new Set();
const HELD = [...E.HELD('mix'), ...E.HELD('new')];
for (const t of tested(on.map, HELD)) {
  const facts = MEM.factsOf(t);
  for (const f of facts)
    assert.ok(f.line <= t.lines.length && f.at <= t.lines.length && /^[A-Z].* (is in|has) /.test(f.says));
  const who = facts.map(f =>
    / has /.test(f.says) ? f.says.replace(/^.* has /, 'who has ') : f.says.split(' is in ')[0]
  );
  assert.equal(new Set(who).size, who.length, says(t).join('; '));
  for (let n = t.puzzle.story.length + 1; n <= t.lines.length; n++) {
    const part = { ...t, done: false, lines: t.lines.slice(0, n) };
    const o = MEM.outlook(on.map, part);
    assert.match(o.says, /^(Nothing to answer with yet|It could answer “[^”]+”.*)\.$/);
    seen.add(o.says.replace(/“.*”/, '“”'));
  }
}
assert.equal(seen.size >= 3, true, [...seen].join(' '));

/* What it is for: puzzles never practised that need a gift, a walk and a place put together. */
const mixes = E.HELD('mix');
const seeds = [2, 3, 4];
const mean = board =>
  seeds.reduce((sum, seed) => {
    const { map } = seed === 2 ? { on, off }[board] : raise(seed, board);
    SET.board = board;
    return sum + share(tested(map, mixes));
  }, 0) / seeds.length;
const without = mean('off');
const withIt = mean('on');
assert.ok(withIt > without + 0.05, `mixes ${without} without the board, ${withIt} with it`);
const pct = x => Math.round(x * 100) + '%';
console.log(
  `PASS the board: exact copies, nothing that is over, saved and shown; mixes ${pct(without)} without it, ${pct(withIt)} with it`
);
