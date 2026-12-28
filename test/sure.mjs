// The two switches against made-up thoughts: filling blanks only with what the story says (SET.whole), and saying how
// sure an answer is (SET.howSure). node test/sure.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { standIn } from './lifeline.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, PRACTICE, THINKING, HELD, newMap, saveMap, loadMap, startThread, solveSteps, now, isRight, shuffled, chance, hash, T, lower };'
)();
const ROUNDS = 2;
const life = {
  fill: 'memory',
  starter: 'all',
  askWhen: 'stuck',
  notes: 'on',
  askMore: 'on',
  lessons: 'on',
  unused: 'on'
};
function raise(set) {
  Object.assign(E.SET, life, { whole: 'off', howSure: 'off' }, set);
  const map = E.newMap(3);
  const how = { help: true, back: true, teacher: standIn(E, 0.3) };
  const list = [...E.PRACTICE, ...E.THINKING.puzzles];
  const thoughts = [];
  for (let i = 0; i < ROUNDS; i++)
    for (const p of E.shuffled(list, 3, i)) thoughts.push(E.now(E.solveSteps(map, p, how)));
  const tests = [...E.HELD('mix'), ...E.THINKING.held].map((p, i) => {
    map.puzzlesSeen = 5000 + i;
    return E.now(E.solveSteps(map, p, { ...how, learning: false }));
  });
  return { map, thoughts, tests };
}
const words = r => [...r.thoughts, ...r.tests].map(t => t.lines.map(l => l.sentence).join(' '));

assert.deepEqual([E.SET.whole, E.SET.howSure], ['off', 'off'], 'both start off');
const plain = raise({});
assert.ok(
  plain.thoughts.every(t => !t.odds),
  'with the switch off nothing is said'
);

/* Saying how sure it is changes no thought and teaches nothing. */
const sure = raise({ howSure: 'on' });
assert.deepEqual(words(sure), words(plain));
assert.equal(E.saveMap(sure.map), E.saveMap(plain.map));
for (const t of [...sure.thoughts, ...sure.tests]) {
  assert.equal(!!t.odds, t.answer !== null, 'every answer has it, and only an answer');
  if (!t.odds) continue;
  assert.ok(t.odds.chance > 0 && t.odds.chance < 1 && t.odds.used <= t.odds.of);
  assert.match(E.MEM.saySure(t.odds), t.odds.chance < 0.5 ? /^I’m not sure\..* \d+%\.$/ : /^About \d+% sure\.$/);
  assert.match(E.MEM.whySure(t.odds), /^(I never thought|Thinking) in .* the (whole )?story\.$/);
}
assert.equal(sure.thoughts[0].odds?.practised ?? false, false, 'the first puzzle is like nothing it practised');
/* Practice puzzles from outside the engine count too, once it is told of them. */
const strange = { id: 'out-1', story: [['Ben is in the barn.']], ask: 'Whither did Ben wander?', answer: 'the barn' };
const thought = { ...sure.tests[0], puzzle: strange };
const knows = { ...sure.map, practice: { ...sure.map.practice, 'out-1': [1, 1, 0] } };
assert.equal(E.MEM.oddsOf(knows, thought).practised, false);
E.MEM.alsoKnown([strange]);
assert.equal(E.MEM.oddsOf(knows, thought).practised, true);
/* It is honest enough to be of use: what it is sure of is right far more often, and the average is near. */
const later = [...sure.thoughts.slice(sure.thoughts.length / 2), ...sure.tests]
  .map(t => t.first ?? t)
  .filter(t => t.odds);
const right = list => list.filter(E.isRight).length / list.length;
const high = later.filter(t => t.odds.chance >= 0.5);
const low = later.filter(t => t.odds.chance < 0.5);
const said = later.reduce((s, t) => s + t.odds.chance, 0) / later.length;
assert.ok(low.length > 20 && right(high) > right(low) + 0.25, `${right(high)} against ${right(low)}`);
assert.ok(Math.abs(said - right(later)) < 0.1, `it says ${said} and ${right(later)} are right`);

/* The story-only rule: a word that is no whole thing of the story is refused, a true thought is not. */
E.SET.whole = 'on';
const whole = raise({ whole: 'on' });
const mem = whole.map.memory;
const story = E.startThread({
  id: 'x',
  story: [['Ben picked up the red lamp.'], ['Ben went to the barn.']],
  ask: 'Where is the red lamp?',
  answer: 'the barn',
  table: []
});
const ok = (id, by) => E.MEM.isWhole(mem, id, by, story);
assert.ok(ok('carries', { X: 'Ben', thing: 'the red lamp', place: 'the barn' }));
assert.ok(!ok('carries', { X: 'Ben', thing: 'the red lamp', place: 'the garden' }), 'not in the story');
assert.ok(!ok('carries', { X: 'Ben', thing: 'the red lamp', place: 'went to' }), 'no whole thing');
assert.ok(!ok('carries', { X: 'the barn', thing: 'the red lamp', place: 'the barn' }), 'a place where a name belongs');
for (const t of [...whole.thoughts, ...whole.tests])
  for (const l of t.lines.filter(l => l.template && l.from?.length)) {
    const before = { ...t, lines: t.lines.slice(0, l.n - 1) };
    const by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words]));
    assert.ok(E.MEM.isWhole(mem, l.base ?? l.template, by, before), l.sentence);
  }
assert.notDeepEqual(words(whole), words(plain), 'it did hold something back');
const back = E.loadMap(E.saveMap(whole.map));
assert.ok(back.memory ?? back.map?.memory, 'its map loads again');

console.log(
  `PASS how sure and story-only: says ${Math.round(said * 100)}%, right ${Math.round(right(later) * 100)}%; sure ones right ${Math.round(right(high) * 100)}%, unsure ones ${Math.round(right(low) * 100)}%`
);
