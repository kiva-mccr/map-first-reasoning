// The thinking puzzles, their lessons, and the step "Nothing left in the story changes [claim]". Both switches are off
// to start. node test/thinking.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, T, TO, TEMPLATES, PRACTICE, HELD, THINKING, newMap, saveMap, loadMap, runPass, solve, startThread, lookUp, place, isRight, shuffled };'
)();
const { MEM, SET, THINKING } = E;
const most = SET.maxAsks;
const share = l => l.filter(E.isRight).length / l.length;
const test = (m, l) => l.map(p => E.solve(m, p, { learning: false }));

/* Off to start: nothing of it shows. */
assert.equal(SET.lessons, 'off');
assert.equal(SET.unused, 'off');
const plain = E.newMap(3);
E.runPass(plain, E.PRACTICE);
const saved = E.saveMap(plain);
assert.ok(!saved.includes('settled'));
assert.ok(!E.TEMPLATES.some(t => t.id === 'settled'));
assert.ok(!E.PRACTICE.some(p => p.thinking));

/* Every row of a puzzle's table takes its words from the line it names, and the right answer can be reached. */
for (const p of [...THINKING.puzzles, ...THINKING.held]) {
  const lines = Object.fromEntries(E.startThread(p).lines.map(l => [l.label, l.sentence]));
  for (const [id, label, blanks, , about] of p.table) {
    for (const [b, [words, from]] of Object.entries(blanks))
      if (from !== null)
        assert.ok(
          lines[from].toLowerCase().includes(words.toLowerCase()),
          `${p.id} ${label} ${b}: "${words}" is not in "${lines[from]}"`
        );
    assert.ok(about.from.every(l => l in lines));
    lines[label] = E.T[id].text.replace(/\[([^\]]+)\]/g, (_, b) => blanks[b][0]);
  }
  assert.ok(
    p.table.some(r => r[0] === 'answer' && r[4].true && r[4].from[0].length > 3),
    p.id
  );
}
/* The held-back stories never teach. */
const told = new Set(THINKING.puzzles.map(p => p.story.map(s => s[0]).join()));
assert.ok(THINKING.held.every(p => !told.has(p.story.map(s => s[0]).join())));

/* The extra step is offered only when no line is left that goes on from the claim. */
SET.unused = 'on';
const nest = {
  id: 'x',
  family: 'place',
  ask: 'Which room holds the pen?',
  answer: 'the attic',
  story: [
    ['The pen is in the cup.', 'fact'],
    ['The cup is in the box.', 'fact'],
    ['The box is in the attic.', 'fact']
  ],
  table: []
};
const th = E.startThread(nest);
const join = (a, b, now) =>
  E.place(
    th,
    E.T.follows,
    {
      label: now,
      fillers: [
        { blank: 'fact 1', words: '', line: a },
        { blank: 'fact 2', words: '', line: b },
        { blank: 'new fact', words: now, line: null }
      ],
      sentence: `From x and y, it follows that ${now}.`
    },
    {}
  );
const { options } = new Function(read('src/engine.js') + '\nSET.unused = "on"; return { options };')();
join(1, 2, 'the pen is in the box');
assert.ok(!options(E.newMap(1), th).some(o => o.id === 'settled'), 'the box is still in the attic');
join(5, 3, 'the pen is in the attic');
const last = options(E.newMap(1), th).find(o => o.id === 'settled');
assert.equal(last.filled.sentence, 'Nothing left in the story changes the pen is in the attic.');

/* A map saved without the step goes on with it, and one saved with it loads on a page where it is off. */
const old = E.loadMap(saved);
E.runPass(old, E.PRACTICE);
const used = Object.keys(old.links).filter(k => /settled/.test(k) && old.links[k].uses);
assert.ok(used.length > 3);
const again = E.loadMap(E.saveMap(old));
assert.equal(E.saveMap(again), E.saveMap(old));
SET.unused = 'off';
E.runPass(again, E.PRACTICE);
assert.equal(E.loadMap(E.saveMap(again)).links[used[0]].uses, old.links[used[0]].uses);

/* A map with a memory from before learns the lessons once, and saves that it did. */
SET.fill = 'memory';
const m = E.newMap(5);
const before = MEM.memoryOf(m).examples.size;
SET.lessons = 'on';
const after = MEM.memoryOf(m).examples.size;
assert.ok(after > before + 100, `${after - before} new examples`);
const back = E.loadMap(E.saveMap(m));
const KINDS = Object.keys(THINKING.families);
assert.deepEqual(back.memory.lessons, Object.fromEntries(KINDS.map(k => [k, 0])));
assert.equal(MEM.memoryOf(back).examples.size, after);

/* A map says which kinds of lesson it was given and when. One from when there were six kinds, saved with only "true",
   gets the five new ones and no more. */
{
  const all = THINKING.puzzles;
  const six = KINDS.slice(0, 6);
  const o = E.newMap(5);
  THINKING.puzzles = all.filter(p => six.includes(p.family));
  MEM.memoryOf(o);
  THINKING.puzzles = all;
  o.puzzlesSeen = 700;
  const s = JSON.parse(E.saveMap(o));
  s.memory.lessons = true;
  const then = E.loadMap(JSON.stringify(s));
  assert.deepEqual(then.memory.lessons, Object.fromEntries(six.map(k => [k, null])));
  SET.lessons = 'off';
  const size = MEM.memoryOf(then).examples.size;
  assert.equal(Object.keys(then.memory.lessons).length, 6, 'nothing is taught while it is off');
  SET.lessons = 'on';
  assert.ok(MEM.memoryOf(then).examples.size > size);
  assert.equal(then.memory.examples.size, after);
  assert.deepEqual(then.memory.lessons, Object.fromEntries(KINDS.map((k, i) => [k, i < 6 ? null : 700])));
}

/* A language model is never asked to write the extra step: a rule does that. */
{
  Object.assign(SET, { unused: 'on', lessons: 'off', maxAsks: 99 });
  const seen = new Set();
  const n = E.newMap(9);
  for (const p of THINKING.held)
    E.solve(n, p, {
      learning: false,
      help: true,
      teacher: t => {
        seen.add(t.id);
        return null;
      }
    });
  assert.ok(seen.size > 2);
  assert.ok(!seen.has('settled'));
  SET.maxAsks = most;
}

/* With both on, a map gets better at stories of these kinds that it never practised. */
Object.assign(SET, { starter: 'all', hormone: 'all' });
const got = {};
for (const on of [false, true]) {
  Object.assign(SET, { lessons: on ? 'on' : 'off', unused: on ? 'on' : 'off' });
  got[on] = [1, 2].map(s => {
    const m = E.newMap(s);
    for (let i = 0; i < 6; i++) for (const p of E.shuffled([...E.PRACTICE, ...THINKING.puzzles], s, i)) E.solve(m, p);
    return share(test(m, THINKING.held));
  });
}
const mean = l => (l[0] + l[1]) / 2;
assert.ok(mean(got.true) > mean(got.false) + 0.2, JSON.stringify(got));
console.log(
  `Thinking puzzles never practised: ${Math.round(100 * mean(got.false))}% without the lessons, ${Math.round(100 * mean(got.true))}% with them and the extra step.`
);
