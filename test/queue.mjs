// The sums behind the queue: which plans are taken, whose turn it is, how long is left and what a result says. node test/queue.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read } from '../parts.mjs';

const Q = new Function(read('src/plan.js') + '\nreturn { readPlan, sizeOf, nextIn, nextSide, compare, verdictOf, curve, linesOf, testOf, stagesOf, timeIt, partOf, costIn, steady, rangeSay, secondsLeft, doneIn, callsSay, winners };')();
const rules = {
  models: ['Qwen3-0.6B'], sets: ['all', 'short', 'worded'], modelSets: ['worded'], tableOnly: ['slips'], modelOnly: ['reading'],
  menus: { steps: ['few', 'first', 'all'], fade: ['none', 'all'], luck: ['0.25', '1'], slips: ['none', 'mixed'], reading: ['once', 'again'], practice: ['turn', 'worst'], fills: ['every', 'stuck'], notes: ['on', 'off'], coach: ['off', 'learned'], lessons: ['off', 'on'], settled: ['off', 'on'] },
  fill: (model, base) => base === 'here' ? { steps: model === 'none' ? 'all' : 'first', fade: 'none', luck: '0.25', practice: 'turn' } : undefined
};
const job = more => ({ ask: 'Should old habits fade?', model: 'Qwen3-0.6B', sides: [{ name: 'Never', set: { fade: 'none' } }, { name: 'Always', set: { fade: 'all' } }], ...more });
const plan = (...jobs) => JSON.stringify({ plan: 'thought-map', jobs });

/* Plans */
const good = Q.readPlan('Here you go:\n```json\n' + plan(job()) + '\n```', rules).jobs[0];
assert.deepEqual([good.maps, good.passes, good.hours, good.puzzles], [3, 3, null, 'short']);
assert.deepEqual(good.sides[1].settings, { steps: 'first', fade: 'all', luck: '0.25', practice: 'turn' }, 'every switch is written down, not only the one that differs');
assert.equal(Q.readPlan(readFileSync(new URL('../src/first-queue.json', import.meta.url), 'utf8'), rules).jobs.length, 1);
for (const [text, says] of [
  ['hello', /not a whole plan/], [plan(job()).slice(0, -9), /not a whole plan/], ['{"jobs":[]}', /not a plan for this page/],
  [plan(job({ model: 'none', puzzles: 'worded' })), /need a model/], [plan(job({ model: 'GPT' })), /no model called/], [plan(job({ sides: [{ name: 'One', set: {} }] })), /2 or 3 sides/], [plan(job({ maps: 500 })), /maps must be/], [plan(job({ hours: -1 })), /hours must be/],
  [plan(job({ sides: [{ name: 'A', set: { constructor: 'x' } }, { name: 'B', set: {} }] })), /does not have/], [plan(job({ sides: [{ name: 'A', set: { fade: 'maybe' } }, { name: 'B', set: {} }] })), /not one of its choices/],
  [plan(job({ sides: [{ name: 'A', set: { slips: 'none' } }, { name: 'B', set: {} }] })), /does nothing with a model/], [plan(job({ model: 'none', shared: { reading: 'again' } })), /does nothing without a model/], [plan(job({ sides: [{ name: 'A', set: {} }, { name: 'B', set: { fade: 'none' } }] })), /the same/], [plan(job(), job({ ask: '' })), /Job 2/],
  [plan(job({ shared: { fills: 'stuck', notes: 'on', coach: 'off' }, sides: [{ name: 'A', set: { lessons: 'on' } }, { name: 'B', set: { lessons: 'off' } }] })), /“A” turns on lessons, which need the coach on/],
  [plan(job({ sides: [{ name: 'A', set: { settled: 'on' } }, { name: 'B', set: {} }] })), /“A” turns on a switch for the map’s own thinking, which does nothing/]
]) assert.throws(() => Q.readPlan(text, rules), says, text.slice(0, 80));

/* Turns: the sides stay level, every map practises, takes the test and then meets new puzzles, and a limit never cuts a map short. */
const size = Q.sizeOf(good, 4, 2), play = (j, seconds, stopAt = Infinity) => {
  const runs = j.sides.map(() => ({ maps: [] })), order = []; let spent = 0, i;
  while ((i = Q.nextSide(runs, j, size, spent)) >= 0 && order.length < stopAt) {
    const at = Q.nextIn(runs[i], j, size); if (at.part === 'first' && !at.at) runs[i].maps.push({ first: '', end: '', test: '', fresh: '' });
    runs[i].maps.at(-1)[at.part] += '1'; order.push(i); spent += seconds;
  }
  return { runs, order, spent };
};
assert.deepEqual(size, { practice: 12, test: 4, fresh: 2, map: 18 });
const whole = play(good, 1); assert.equal(whole.order.length, 2 * 3 * 18); assert.ok(whole.order.every((s, k) => s === k % 2)); assert.ok(whole.runs.every(r => r.maps.every(m => m.first.length === 12 && m.test.length === 4 && m.fresh.length === 2)));
const cut = play({ ...good, hours: .005 }, 1); assert.deepEqual(cut.runs.map(r => r.maps.map(Q.doneIn)), [[18], [18]], 'a limit of 18 seconds still finishes the first map of each side');

/* Time left is right when the pace holds, wherever the job is, with a limit and without. */
for (const hours of [null, .005, .015]) { const j = { ...good, hours }, total = play(j, 1).order.length; for (const at of [0, 1, 17, 35, 36, 37, 70]) if (at < total) assert.equal(Q.secondsLeft(play(j, 1, at).runs, j, size, at, () => ({ cost: 1, guess: 0 })).left, total - at, `limit ${hours}, after ${at}`); }
/* Lifeline puzzles take no time or many seconds. The guess starts from the job's own puzzles, not from the job before, ends right, and the words on show hold still. */
{
  const sides = ['A', 'B'].map(name => ({ name, settings: { fills: 'stuck' } })), j = { model: 'Qwen3-1.7B', maps: 1, passes: 3, sides }, big = Q.sizeOf(j, 173, 128), real = { one: [.6, 14], two: [.3, 12], later: [.1, 10], test: [.1, 10], fresh: [.6, 14] };
  let spent = 0, seed = 7, range = null, words = [], i; const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647, runs = sides.map(() => ({ maps: [] })), notes = [], first = Q.secondsLeft(runs, j, big, 0).left; assert.ok(first > 3600, 'everything is hours of work, not minutes');
  while ((i = Q.nextSide(runs, j, big, spent)) >= 0) {
    const at = Q.nextIn(runs[i], j, big), part = Q.partOf(at, big), s = luck() < real[part][0] ? real[part][1] * (.5 + luck()) : .1; if (!runs[i].maps.length) runs[i].maps.push({ first: '', end: '', test: '', fresh: '' });
    runs[i].maps[0][at.part] += '1'; spent += s; Q.timeIt(j, i, part, s); const now = Q.secondsLeft(runs, j, big, spent); range = Q.steady(range, now, spent); const say = Q.rangeSay(range); if (say !== words.at(-1)) words.push(say); notes.push([spent, now.left, range.lo, range.hi]);
  }
  const late = notes.slice(100).filter(([at, , lo, hi]) => at < spent * .9), inside = late.filter(([at, , lo, hi]) => spent - at >= lo * .85 && spent - at <= hi * 1.15).length / late.length;
  if (process.env.SHOW) console.log(first, spent, inside, words); assert.ok(inside > .9, `the range holds the true time left: ${inside}`); assert.ok(words.length < 60, `the words changed ${words.length} times in ${notes.length} puzzles`); assert.ok(notes.at(-1)[1] < 1);
  assert.deepEqual([[10, 40], [100, 290], [1300, 1700], [4000, 7000], [40000, 50000], [280, 300]].map(([lo, hi]) => Q.rangeSay({ lo, hi })), ['Under a minute left', '1 to 5 min left', '20 to 30 min left', '1 h to 2 h left', '11 to 14 hours left', '4 to 5 min left']);
}

/* Results: nothing is called clear before three maps, or when maps disagree. */
const bits = (n, right) => '1'.repeat(right) + '0'.repeat(n - right), side = rights => ({ maps: rights.map(r => ({ first: bits(12, 6), end: bits(12, 6), test: bits(4, r), fresh: bits(2, r >> 1) })) });
const says = (a, b) => Q.verdictOf(good, Q.compare([side(a), side(b)], size), true);
assert.match(says([4], [0]), /ahead by 100 points after 1 map. Too early/); assert.match(says([4, 4], [0, 0]), /Too early/); assert.match(says([4, 4, 4], [2, 2, 2]), /“Never” did better, by about 50 points/);
assert.match(says([4, 0, 4], [0, 4, 2]), /No clear difference/); assert.match(says([1, 3, 2], [3, 1, 2]), /No clear difference over 3 maps\.$/); assert.match(says([2], [2]), /^Both sides got exactly the same puzzles right over 1 map, so/); assert.match(says([], []), /stopped before/);
const three = (a, b, c) => Q.verdictOf({ sides: [{ name: 'Off' }, { name: 'New' }, { name: 'All' }] }, Q.compare([side(a), side(b), side(c)], size), true);
assert.match(three([0, 0, 0], [4, 3, 4], [3, 4, 4]), /both did better than “Off” over 3 maps/); assert.match(three([0, 0, 0], [4, 4, 4], [0, 4, 4]), /“New” did better than “Off” over 3 maps\. “All” is too close/); assert.match(three([2, 2, 2], [2, 2, 2], [2, 2, 2]), /^All sides got exactly the same/); assert.match(three([1, 1, 1], [2, 2, 2], [4, 4, 4]), /“All” did better/);
assert.deepEqual(Q.curve({ maps: [{ first: '1100' }, { first: '10' }] }, 6, 2), [1, .75, .5, 0]);
/* While a job runs, the newest map has a line of its own and the maps before it are averaged. A finished job shows the average of all. */
const maps3 = { maps: [{ first: '11' }, { first: '00' }, { first: '1' }] };
assert.deepEqual([Q.linesOf(maps3, 2, false), Q.linesOf(maps3, 2, true)], [{ map: 3, now: [1], before: [.5, .5] }, { map: 3, now: [2 / 3, .5], before: [] }]); assert.deepEqual(Q.linesOf({ maps: [{ first: '10' }] }, 2, false), { map: 1, now: [1, .5], before: [] });
/* After practice the page shows how far the test is, and then the new puzzles. */
const at3 = (first, test, fresh) => Q.testOf({ first, test, fresh }, { practice: 2, test: 4, fresh: 2 });
assert.deepEqual([at3('1', '', ''), at3('11', '', ''), at3('11', '110', ''), at3('11', '1100', '1'), Q.testOf(undefined, size)], [null, { part: 'test', done: 0, of: 4, right: null }, { part: 'test', done: 3, of: 4, right: 2 / 3 }, { part: 'fresh', done: 1, of: 2, right: 1 }, null]);
/* The stages of the map being raised: a side that is ahead waits for the other, and the whole is what the three stages take. */
{
  const j = { model: 'Qwen3-1.7B', maps: 2, passes: 2, sides: ['Big', 'Small'].map(name => ({ name, settings: { fills: 'stuck' } })) }, big = Q.sizeOf(j, 173, 128), one = '1'.repeat(346), runs = [{ maps: [{ first: one, test: '11', fresh: '' }] }, { maps: [{ first: one, test: '1', fresh: '' }] }], flat = () => ({ cost: 2, guess: 0 });
  const { map, stages } = Q.stagesOf(runs, j, big, flat); assert.deepEqual([map, stages.map(s => [s.done, s.of, s.left])], [1, [[346, 346, 0], [1, 173, 2 * 343], [0, 128, 2 * 256]]]);
  assert.equal(Q.secondsLeft(runs, { ...j, maps: 1 }, big, 0, flat).left, 2 * (343 + 256)); assert.equal(Q.stagesOf([{ maps: [] }, { maps: [] }], j, big, flat).map, 1);
  /* From a real run: 346 practice puzzles took 317 seconds with the big start and 3,406 with the small one. */
  const real = { ...j, times: [{ one: [220, 173], two: [97, 173] }, { one: [2300, 173], two: [1106, 173] }] }, fresh = [0, 1].map(i => Q.costIn(real, big, i, 'fresh').cost), test = [0, 1].map(i => Q.costIn(real, big, i, 'test').cost);
  assert.ok(fresh[1] > 8 && fresh[1] > 2 * test[1] && fresh[0] > 3 * test[0] && fresh[1] > 2 * fresh[0], `new puzzles are slower: ${fresh}, ${test}`);
}
/* The learning graph of the queue: the share right on the latest first try of each puzzle, and the calls it took, for the newest map alone. */
const graph = new Function('PUZZLE', read('src/queue-graph.js') + '\nreturn pointsOf;')({ a: { family: 'x' }, b: { family: 'y' } });
assert.deepEqual(graph({ maps: [{ first: '0000' }, { first: '101' }], now: { ids: ['a', 'b', 'b'], calls: [2, 4, 0] } }), [{ n: 1, all: 1, x: 1, calls: 2 }, { n: 2, all: .5, x: 1, y: 0, calls: 3 }, { n: 3, all: 1, x: 1, y: 1, calls: 1 }]);
assert.deepEqual([graph({ maps: [] }), graph({ maps: [{ first: '11' }] })], [[], []], 'a job begun in an older page has no list of puzzles');
/* Calls a puzzle, round by round. The second map has only half of its second round behind it. */
const asked = (...maps) => Q.callsSay({ maps: maps.map(([n, rounds]) => ({ first: '1'.repeat(n), rounds })) }, 4);
assert.deepEqual([asked(), asked([2, [3]]), asked([8, [6, 1]], [6, [10, 2]])], ['Model calls a puzzle: –', 'Model calls a puzzle: 1.5', 'Model calls a puzzle: 2.0 at first, now 0.5']);
/* The best side of a kind, on 9 puzzles: a clear lead, a shared one, a lead of one puzzle, and all alike. */
const won = (...right) => Q.winners(right.map(r => r / 9), 9);
assert.deepEqual([won(6, 5, 8), won(7, 7, 3), won(8, 7, 2), won(8, 7), won(0, 0, 0)], [[2], [0, 1], [0, 1], [], []]);
console.log('PASS the queue: plans, turns, time left and results');
