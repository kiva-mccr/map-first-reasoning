// The public test's puzzles, judge, order, time left and verdict, without a browser: node test/public.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const Q = new Function(
  read('src/engine.js') +
    read('src/plan.js') +
    read('src/public.js') +
    `return { PUBLIC, PUBLIC_TEST, PUBLIC_PRACTICE, PUBLIC_SIDES, PUBLIC_EACH, OWN_SCHOOL, WIDE_SCHOOL, PUZZLES, publicTests,
      aloneRequest, answerIn, judge, readPlan, nextPublic, endedIn, practiceIn, testsIn, publicLeft, timePublic,
      publicRows, publicVerdict, SET, newMap, solve, startThread };`
)();

/* The puzzles */
const textOf = p => p.story.map(s => s[0]).join('\n') + '|' + p.ask + '|' + (p.options ?? '');
const tests = new Set(Q.PUBLIC_TEST.map(textOf));
assert.equal(tests.size, Q.PUBLIC_TEST.length, 'no test puzzle comes twice');
assert.equal(Q.PUBLIC_EACH, 20);
assert.ok(
  Q.WIDE_SCHOOL.every(p => !tests.has(textOf(p)) && !p.held),
  'no test puzzle is practised'
);
assert.ok(
  Q.PUZZLES.every(p => !tests.has(textOf(p))),
  'and none was in the page before'
);
assert.ok(
  Q.PUBLIC_TEST.every(p => p.held),
  'a test puzzle never teaches a map'
);
for (const [k, kind] of Q.PUBLIC.kinds.entries())
  assert.deepEqual(
    Q.publicTests(2)
      .filter(p => p.kind === k)
      .map(p => p.id),
    Q.PUBLIC_TEST.filter(p => p.kind === k)
      .slice(0, 2)
      .map(p => p.id),
    kind.name
  );

/* The judge */
const like = f => Q.PUBLIC_TEST.find(f);
const kindOf = name => Q.PUBLIC.kinds.findIndex(k => k.name === name);
const where = { ...like(p => p.kind === kindOf('where is a person')), answer: 'office' };
for (const [said, right] of [
  ['office', true],
  ['The office.', true],
  ['John is in the office.', true],
  ['in the kitchen', false],
  ['the office or the kitchen', false],
  ['After all that has been said here John is now in the office', false],
  ['', false],
  [null, false]
])
  assert.equal(Q.judge(where, said), right, String(said));
const many = { ...like(p => p.kind === kindOf('how many carried')), answer: 'one' };
assert.ok(Q.judge(many, '1') && !Q.judge(many, '2') && !Q.judge(many, '10'));
const pick = like(p => p.options);
const letter = 'ABC'[pick.options.indexOf(pick.answer)];
assert.ok(Q.judge(pick, `(${letter})`) && Q.judge(pick, pick.answer));
assert.ok(!Q.judge(pick, letter === 'A' ? '(B)' : '(A)'));
assert.ok(
  Q.PUBLIC_TEST.every(p => Q.judge(p, p.answer)),
  'every right answer is right'
);
assert.equal(Q.answerIn('John went there.\n**Answer:** office\n'), 'office');
assert.equal(Q.answerIn('I think so.\nyes'), 'yes');

/* What the LLM is told: the whole puzzle once, and never the answer's kind of place */
for (const p of Q.PUBLIC_TEST)
  for (const way of ['answer', 'steps']) {
    const { content } = Q.aloneRequest(p, way)[0];
    assert.ok(content.includes(p.text));
    if (!p.options) assert.equal(content.split(p.ask).length, 2, 'the question stands there once');
  }

/* Plans */
const rules = {
  models: ['M'],
  sets: ['short'],
  publicSides: Q.PUBLIC_SIDES,
  publicEach: Q.PUBLIC_EACH,
  tableOnly: [],
  modelOnly: [],
  menus: { thinking: ['on', 'off'] },
  fill: () => ({ thinking: 'off', fills: 'every' })
};
const plan = more =>
  JSON.stringify({ plan: 'thought-map', jobs: [{ kind: 'public', ask: 'How good is it?', model: 'M', ...more }] });
const job = {
  ...Q.readPlan(plan({ each: 1, maps: 3, passes: 1, shared: { thinking: 'on' } }), rules).jobs[0],
  spent: 0
};
assert.deepEqual([job.kind, job.each, job.maps, job.passes, job.sides.length], ['public', 1, 3, 1, 4]);
assert.ok(job.sides.every(s => s.settings.thinking === 'on' && s.settings.fills === 'stuck'));
assert.throws(() => Q.readPlan(plan({ model: 'none' }), rules), /needs a model/);
assert.throws(() => Q.readPlan(plan({ each: 21 }), rules), /each must be a whole number from 1 to 20/);

/* The order, and the time left */
const blank = () => job.sides.map(() => ({ maps: [] }));
const pace = { request: 1, rest: 0.1 };
function play(runs, share, till = Infinity) {
  const went = [];
  for (let at, n = 0; n < till && (at = Q.nextPublic(runs, job)); n++) {
    const r = runs[at.side];
    const m = (r.maps[at.map] ??= { first: '', test: '', calls: { test: 0 } });
    m[at.part] += at.at < share[at.side] * 23 ? '1' : '0';
    if (went.at(-1) !== `${at.side}${at.map}${at.part}`) went.push(`${at.side}${at.map}${at.part}`);
    job.spent += 1;
    Q.timePublic(job, at, 1);
  }
  return went;
}
const all = blank();
const before = Q.publicLeft(all, job, pace).left;
assert.deepEqual(
  play(all, [0.5, 0.6, 0.1, 0.4]),
  ['00test', '10test', ...[0, 1, 2].flatMap(m => [2, 3].flatMap(s => [`${s}${m}first`, `${s}${m}test`]))],
  'the LLM first, then the maps in pairs'
);
assert.ok(before > 0);
assert.equal(Q.publicLeft(all, job, pace).left, 0);
assert.match(Q.publicVerdict(all, job, true), /Public practice added \d+ points over 3 pairs of maps\.$/);
const rows = Q.publicRows(all, job);
assert.deepEqual(
  rows.map(r => r.maps),
  [1, 1, 3, 3]
);
assert.ok(rows.every(r => r.now === null && r.right > 0));

/* A time limit lets a pair finish, and starts no other */
job.spent = 0;
job.hours = 0.01;
const cut = blank();
play(cut, [1, 1, 0, 0]);
assert.deepEqual(
  cut.map(r => r.maps.length),
  [1, 1, 1, 1]
);
assert.match(Q.publicVerdict(cut, job, true), /The LLM alone is ahead by 100 points.*nothing over 1 pair of maps/);
/* and part of the way, the table says how far it is */
job.spent = 0;
job.hours = null;
const part = blank();
play(part, [1, 1, 1, 1], 60);
assert.match(Q.publicRows(part, job)[2].now, /^practising, 14 of /);
assert.match(Q.publicVerdict(part, job, false), /first comparison comes/);

/* The map can think about each of them, and learns nothing from a test */
Object.assign(Q.SET, { fill: 'memory', starter: 'all', lessons: 'on', unused: 'on' });
const map = Q.newMap(1);
const links = Object.entries(map.links).map(([k, l]) => [k, l.strength]);
for (const p of Q.publicTests(2)) Q.solve(map, p, { learning: false });
assert.ok(
  links.every(([k, strength]) => map.links[k].strength === strength),
  'a test changes no link'
);
console.log('The public test: puzzles, judge, plans, order, time left and verdict are right.');
