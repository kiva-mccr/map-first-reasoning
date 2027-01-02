// More than one chain of thoughts, and lessons from the escape rooms (SET.chains, SET.rooms). Both are off to start.
// node test/chains.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, PRACTICE, HELD, PUZZLES, ROOMS, T, newMap, saveMap, loadMap, startThread, options, recall: call, solve, isRight, shuffled };'
)();
const { MEM, SET, ROOMS } = E;
assert.deepEqual([SET.chains, SET.rooms], ['off', 'off'], 'both off to start');
Object.assign(SET, { fill: 'memory', starter: 'all' });
const off = { board: 'on', chains: 'off', rooms: 'off' };
const on = { board: 'on', chains: 'on', rooms: 'on' };
const thread = t => t.puzzle.id + ': ' + t.lines.map(l => l.sentence).join(' ');
const raise = (set, puzzles, rounds, seed = 1) => {
  Object.assign(SET, set);
  const map = E.newMap(seed);
  const said = [];
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(puzzles, seed, r)) said.push(thread(E.solve(map, p, {})));
  return { map, said };
};
const few = [...E.PRACTICE.filter((_, i) => i % 4 === 0), ...ROOMS.puzzles.filter((_, i) => i % 4 === 0)];

/* Off, nothing of it is kept. And a map with it leaves nothing behind that changes one without it. */
const before = raise(off, few, 2);
const school = [...E.PRACTICE, ...ROOMS.puzzles];
const { map } = raise(on, school, 4);
const after = raise(off, few, 2);
assert.deepEqual(after.said, before.said);
assert.equal(E.saveMap(after.map), E.saveMap(before.map));
assert.ok(!before.map.ends && !before.map.memory.lessons);
/* Without the board it does nothing. */
assert.deepEqual(
  raise({ board: 'off', chains: 'on' }, few, 1).said,
  raise({ board: 'off', chains: 'off' }, few, 1).said
);

/* The rooms are taught once, and the held ones never. */
Object.assign(SET, on);
assert.deepEqual(Object.keys(map.memory.lessons).sort(), ['first', 'now', 'opens']);
const taught = map.memory.taught;
MEM.memoryOf(map);
assert.equal(map.memory.taught, taught);
assert.deepEqual([ROOMS.puzzles.length, ROOMS.held.length], [120, 80]);
assert.ok(ROOMS.puzzles.every(p => !p.held) && ROOMS.held.every(p => p.held && !p.table.length));
assert.ok(![...E.PRACTICE, ...['story', 'wording', 'mix'].flatMap(E.HELD)].some(p => p.family in ROOMS.families));

/* Longer rooms than it ever practised: it starts again after a dead end, and gets them right. */
const think = p => E.solve(map, p, { learning: false });
const longer = ROOMS.held.filter(p => ['opens', 'now', 'first'].includes(p.family));
const thoughts = longer.map(think);
const right = thoughts.filter(E.isRight).length;
assert.ok(right >= 57, `${right} of 60`);
assert.ok(
  thoughts.some(t => t.hops.length > SET.maxHops),
  'some take more steps than a thought could before'
);
const used = t => t.lines.filter(l => l.template === 'follows').map(l => l.reach);
assert.ok(
  thoughts.some(t => used(t).some((n, i, all) => i && n <= Math.max(...all.slice(0, i)))),
  'some start another chain'
);
Object.assign(SET, { chains: 'off' });
assert.ok(longer.map(think).filter(E.isRight).length < 45, 'and not without it');
Object.assign(SET, on);

/* It remembers from what kind of line its answers came, also when it is saved. What does not fit is left out. */
const kinds = Object.entries(map.ends);
assert.ok(kinds.some(([, [wins, uses]]) => uses > 20 && wins / uses > 0.8));
const again = E.loadMap(E.saveMap(map));
assert.deepEqual([again.ends, again.endsNoted], [map.ends, map.endsNoted]);
assert.deepEqual(again.memory.lessons, map.memory.lessons);
const kept = longer.slice(0, 20).map(p => thread(think(p)));
assert.deepEqual(
  longer.slice(0, 20).map(p => thread(E.solve(again, p, { learning: false }))),
  kept,
  'a loaded map thinks the same'
);
const odd = JSON.parse(E.saveMap(map));
odd.ends = { 'told, it is in that': [1, 2], 'told, <b>': [1, 2], other: [1, 2], 'told, x': [3, 2], 'told, y': 'x' };
assert.deepEqual(E.loadMap(JSON.stringify(odd)).ends, { 'told, it is in that': [1, 2] });

/* What the page shows of the board: a thing that was put somewhere is there, and nobody has it any more. */
const story = ['Ella picked up the jar.', 'Ella put down the jar in the box.'].map(s => [s, 'question']);
const th = E.startThread({ id: 'c1', story, ask: 'Where is the jar now?', answer: 'the box', table: [] });
th.lines.push(
  ...story.map(([sentence], i) => ({
    n: i + 4,
    template: 'event',
    kind: 'event',
    sentence: 'First, ' + sentence,
    from: [i + 1],
    fillers: [
      ['X', 'Ella'],
      ['did', i ? 'put down' : 'picked up'],
      ['Y', i ? 'the jar in the box' : 'the jar']
    ].map(([blank, words]) => ({ blank, words, line: i + 1 }))
  }))
);
assert.deepEqual(
  MEM.factsOf(th).map(f => f.says),
  ['The jar is in the box']
);
console.log(`PASS ${right} of 60 longer rooms right. Off, nothing changes.`);
