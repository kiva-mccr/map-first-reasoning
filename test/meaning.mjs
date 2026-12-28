// Reading a story by meaning, with a stand-in for the checker. node test/meaning.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
const E = new Function(
  read('src/engine.js') +
    read('src/meaning.js') +
    '\nreturn { SET, MEM, MEANING, PUZZLE, PRACTICE, HARDER, HELD, newMap, saveMap, loadMap, runPass, solve, isRight };'
)();
const { MEANING } = E;
const kept = () => {
  const m = new Map();
  return {
    get: k => m.get(k),
    put: (k, v) => {
      m.set(k, v);
    },
    m
  };
};
const lines = p => p.story.map(l => l[0]);

/* The practice stories are read word for word: nothing to judge, nothing changed. */
for (const p of [...E.HARDER, ...E.HELD('story'), ...E.HELD('mix')]) {
  const r = await MEANING.read(p, () => assert.fail('nothing to judge in ' + p.id), kept());
  assert.deepEqual(r.story, p.story);
  assert.deepEqual(r.said, {});
}

/* The right line is always among the options, and a checker that knows it gets every story back. Each wording is judged
   once. */
const store = kept();
let judged = 0;
const back = [];
const lost = [];
for (const [i, w] of MEANING.WORDED.entries()) {
  const p = E.HARDER[i];
  const was = lines(p);
  assert.notDeepEqual(lines(w), was, w.id + ' has new words');
  assert.equal(E.PUZZLE[w.id], w);
  const r = await MEANING.read(
    w,
    (line, options) => {
      judged++;
      const want = was[lines(w).indexOf(line)];
      if (!options.includes(want)) lost.push(line);
      return options.map(o => (o === want ? 1 : 0));
    },
    store
  );
  r.story.forEach(([l], at) => assert.ok(l === was[at] || lost.includes(l), `${l} was ${was[at]}`));
  for (const [at, said] of Object.entries(r.said)) assert.equal(said, w.story[at][0]);
  back.push(r);
}
assert.ok(lost.length < 10, `${lost.length} lines whose reading was not among the options: ${lost}`);
assert.equal(judged, store.m.size);
assert.ok(judged < 200, `${judged} wordings judged`);

/* Below the bar a line stays as it is, and that is remembered too. Names and things are never lost or made up. */
const story = ['Greta reached for the rope.', 'Greta went to the mill.'].map(s => [s, 'question']);
const some = { ...E.HARDER[0], id: 'x', story };
const no = kept();
let asked = 0;
const low = (line, options) => {
  asked++;
  for (const o of options) assert.match(o, /^(?=.*Greta)(?=.*the rope)/);
  return options.map(() => MEANING.BAR - 0.01);
};
for (let i = 0; i < 2; i++) assert.deepEqual((await MEANING.read(some, low, no)).story, story);
assert.equal(asked, 1);

/* What it is for: a map that fills blanks from memory. */
E.SET.fill = 'memory';
const map = E.newMap(3);
E.MEM.teach(E.MEM.memoryOf(map), E.PRACTICE.flatMap(E.MEM.examplesFrom));
for (let i = 0; i < 10; i++) E.runPass(map, E.PRACTICE);
const right = l => l.filter(p => E.isRight(E.solve(map, p, { learning: false }))).length / l.length;
const before = right(MEANING.WORDED);
const after = right(back);
assert.ok(after > before + 0.4, `right answers ${before} to ${after}`);
const th = E.solve(map, back[20], { learning: false });
assert.ok(th.lines.some(l => l.said));
E.solve(map, back[20], {});
assert.ok(E.loadMap(E.saveMap(map)).practice[back[20].id], 'a saved map keeps puzzles in new words');
console.log(
  `PASS reading by meaning. ${judged} wordings judged. Right on new words: ${Math.round(before * 100)}% word for word, ${Math.round(after * 100)}% with a perfect checker.`
);
