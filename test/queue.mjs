// The sums behind the queue: which plans are taken, whose turn it is, how long is left and what a result says. node
// test/queue.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read } from '../parts.mjs';

const Q = new Function(
  read('src/plan.js') +
    '\nreturn { readPlan, sizeOf, nextIn, nextSide, compare, verdictOf, curve, linesOf, testOf, stagesOf, timeIt, partOf, paceOf, secondsIn, rowsOf, past0, expected, costsIn, together, steady, leftSay, secondsLeft, doneIn, callsSay, winners };'
)();
const rules = {
  models: ['Qwen3-0.6B'],
  sets: ['all', 'short', 'worded'],
  modelSets: ['worded'],
  tableOnly: ['slips'],
  modelOnly: ['reading'],
  menus: {
    steps: ['few', 'first', 'all'],
    fade: ['none', 'all'],
    luck: ['0.25', '1'],
    slips: ['none', 'mixed'],
    reading: ['once', 'again'],
    practice: ['turn', 'worst'],
    fills: ['every', 'stuck'],
    notes: ['on', 'off'],
    coach: ['off', 'learned'],
    lessons: ['off', 'on'],
    settled: ['off', 'on'],
    useboard: ['off', 'on'],
    chains: ['off', 'on']
  },
  fill: (model, base) =>
    base === 'here'
      ? { steps: model === 'none' ? 'all' : 'first', fade: 'none', luck: '0.25', practice: 'turn' }
      : undefined
};
const job = more => ({
  ask: 'Should old habits fade?',
  model: 'Qwen3-0.6B',
  sides: [
    { name: 'Never', set: { fade: 'none' } },
    { name: 'Always', set: { fade: 'all' } }
  ],
  ...more
});
const plan = (...jobs) => JSON.stringify({ plan: 'thought-map', jobs });

/* Plans */
const good = Q.readPlan('Here you go:\n```json\n' + plan(job()) + '\n```', rules).jobs[0];
assert.deepEqual([good.maps, good.passes, good.hours, good.puzzles], [3, 3, null, 'short']);
assert.deepEqual(
  good.sides[1].settings,
  { steps: 'first', fade: 'all', luck: '0.25', practice: 'turn' },
  'every switch is written down, not only the one that differs'
);
assert.equal(
  Q.readPlan(readFileSync(new URL('../src/first-queue.json', import.meta.url), 'utf8'), rules).jobs.length,
  1
);
for (const [text, says] of [
  ['hello', /not a whole plan/],
  [plan(job()).slice(0, -9), /not a whole plan/],
  ['{"jobs":[]}', /not a plan for this page/],
  [plan(job({ model: 'none', puzzles: 'worded' })), /need a model/],
  [plan(job({ shared: { fills: 'stuck', chains: 'on' } })), /needs the shared board/],
  [plan(job({ model: 'GPT' })), /no model called/],
  [plan(job({ sides: [{ name: 'One', set: {} }] })), /2 or 3 sides/],
  [plan(job({ maps: 500 })), /maps must be/],
  [plan(job({ hours: -1 })), /hours must be/],
  [
    plan(
      job({
        sides: [
          { name: 'A', set: { constructor: 'x' } },
          { name: 'B', set: {} }
        ]
      })
    ),
    /does not have/
  ],
  [
    plan(
      job({
        sides: [
          { name: 'A', set: { fade: 'maybe' } },
          { name: 'B', set: {} }
        ]
      })
    ),
    /not one of its choices/
  ],
  [
    plan(
      job({
        sides: [
          { name: 'A', set: { slips: 'none' } },
          { name: 'B', set: {} }
        ]
      })
    ),
    /does nothing with a model/
  ],
  [plan(job({ model: 'none', shared: { reading: 'again' } })), /does nothing without a model/],
  [
    plan(
      job({
        sides: [
          { name: 'A', set: {} },
          { name: 'B', set: { fade: 'none' } }
        ]
      })
    ),
    /the same/
  ],
  [plan(job(), job({ ask: '' })), /Job 2/],
  [
    plan(
      job({
        shared: { fills: 'stuck', notes: 'on', coach: 'off' },
        sides: [
          { name: 'A', set: { lessons: 'on' } },
          { name: 'B', set: { lessons: 'off' } }
        ]
      })
    ),
    /“A” turns on lessons, which need the coach on/
  ],
  [
    plan(
      job({
        sides: [
          { name: 'A', set: { settled: 'on' } },
          { name: 'B', set: {} }
        ]
      })
    ),
    /“A” turns on a switch for the map’s own thinking, which does nothing/
  ]
])
  assert.throws(() => Q.readPlan(text, rules), says, text.slice(0, 80));

/* Turns: the sides stay level, every map practises, takes the test and then meets new puzzles, and a limit never cuts a
   map short. */
const size = Q.sizeOf(good, 4, 2);
const play = (j, seconds, stopAt = Infinity) => {
  const runs = j.sides.map(() => ({ maps: [] }));
  const order = [];
  let spent = 0;
  let i;
  while ((i = Q.nextSide(runs, j, size, spent)) >= 0 && order.length < stopAt) {
    const at = Q.nextIn(runs[i], j, size);
    if (at.part === 'first' && !at.at) runs[i].maps.push({ first: '', end: '', test: '', fresh: '' });
    runs[i].maps.at(-1)[at.part] += '1';
    order.push(i);
    spent += seconds;
  }
  return { runs, order, spent };
};
assert.deepEqual(size, { practice: 12, test: 4, fresh: 2, map: 18 });
const whole = play(good, 1);
assert.equal(whole.order.length, 2 * 3 * 18);
assert.ok(whole.order.every((s, k) => s === k % 2));
assert.ok(
  whole.runs.every(r => r.maps.every(m => m.first.length === 12 && m.test.length === 4 && m.fresh.length === 2))
);
const cut = play({ ...good, hours: 0.005 }, 1);
assert.deepEqual(
  cut.runs.map(r => r.maps.map(Q.doneIn)),
  [[18], [18]],
  'a limit of 18 seconds still finishes the first map of each side'
);

/* Time left is right when the pace holds, wherever the job is, with a limit and without. */
for (const hours of [null, 0.005, 0.015]) {
  const j = { ...good, hours };
  const total = play(j, 1).order.length;
  for (const at of [0, 1, 17, 35, 36, 37, 70])
    if (at < total)
      assert.equal(
        Q.secondsLeft(play(j, 1, at).runs, j, size, at, () => 1).left,
        total - at,
        `limit ${hours}, after ${at}`
      );
}
/* Lifeline puzzles take no time or many seconds. sim lets a job run with a set number of requests a puzzle for each
   part, and gives what the page would have shown. */
const life = { fills: 'stuck', starter: 'all' };
const twin = more => ({
  id: 'a',
  model: 'Qwen3-1.7B',
  puzzles: 'all',
  maps: 1,
  passes: 3,
  spent: 0,
  sides: ['off', 'on'].map(hormone => ({ name: hormone, settings: { ...life, hormone } })),
  ...more
});
const big = Q.sizeOf(twin(), 173, 128);
const costFor = (j, runs, rows, others = []) =>
  Q.costsIn(j, big, runs, Q.secondsIn(j, Q.paceOf(j, runs), others), (i, map, part) =>
    Q.expected(j, big, i, map, part, rows)
  );
function sim(j, need, request, rows, others) {
  let seed = 7;
  let shown = null;
  let i;
  const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const runs = j.sides.map(() => ({ maps: [] }));
  const notes = [];
  const words = [];
  while ((i = Q.nextSide(runs, j, big, j.spent)) >= 0) {
    if (!(notes.length % 5)) {
      const now = Q.secondsLeft(runs, j, big, j.spent, costFor(j, runs, rows, others));
      shown = Q.steady(shown, now, j.spent);
      const say = Q.leftSay(shown.left);
      if (say !== words.at(-1)) words.push(say);
    }
    notes.push([j.spent, shown.left, shown.late]);
    const at = Q.nextIn(runs[i], j, big);
    const part = Q.partOf(at, big);
    const asked = luck() < need[part] / 3 ? 3 : 0;
    const seconds = asked * request * (0.7 + 0.6 * luck());
    if (at.part === 'first' && !at.at)
      runs[i].maps.push({ first: '', end: '', test: '', fresh: '', asked: 0, seconds: 0 });
    const m = runs[i].maps.at(-1);
    m[at.part] += '1';
    m.asked += asked;
    m.seconds += seconds;
    j.spent += seconds + 0.06;
    Q.timeIt(j, i, at.map, part, { took: seconds + 0.06, asked, seconds });
  }
  return { runs, notes, words, real: j.spent };
}
const need = { 0: 1.5, 1: 0.6, 2: 0.3, test: 0.6, fresh: 0.8 };
{
  const j = twin({ maps: 2 });
  j.sides.forEach(s => {
    s.settings.luck = '0.25';
  });
  const one = sim(j, need, 4, Q.past0());
  const late = one.notes.filter(([at]) => at > 0.1 * one.real && at < 0.9 * one.real);
  const off = late.reduce((n, [at, left]) => n + Math.abs(Math.log(left / (one.real - at))), 0) / late.length;
  if (process.env.SHOW) console.log(one.real, off, one.words);
  assert.ok(off < 0.25, `the time on show is near the real one: ${off}`);
  assert.ok(late.filter(([at, , by]) => by >= one.real - at).length > 0.9 * late.length, 'it is done by the late time');
  assert.ok(one.words.length < 60, `the words changed ${one.words.length} times`);
  /* A job that waits learns from this one: what a similar setup needs, and how fast this computer is. */
  const next = twin({ id: 'b', maps: 2 });
  next.sides.forEach(s => {
    s.settings.luck = '1';
  });
  const none = next.sides.map(() => ({ maps: [] }));
  const rows = [...Q.rowsOf(j), ...Q.past0()];
  const guess = others => Q.secondsLeft(none, next, big, 0, costFor(next, none, rows, others)).left;
  const same = guess([Q.paceOf(j, one.runs)]);
  assert.ok(Math.abs(Math.log(same / one.real)) < 0.25, `the next job: ${same}, really ${one.real}`);
  const quick = sim(twin({ id: 'c' }), need, 1, []);
  const pace = Q.paceOf({ kind: 'compare', model: 'Qwen3-1.7B' }, quick.runs);
  assert.ok(guess([pace]) < 0.4 * same, 'a computer four times as fast needs far less');
  const check = Q.paceOf(
    { kind: 'speed', model: 'Qwen3-0.6B', result: { today: 0.66, remembering: 0.51, use: true } },
    []
  );
  assert.ok(guess([check]) < 0.4 * guess([]), 'and a speed check with another model already shows it');
  assert.equal(Q.paceOf({ kind: 'speed', model: 'Qwen3-0.6B' }, []), null);
  /* Just the same again: the answers are saved. */
  const again = { ...twin({ id: 'd', maps: 2 }), sides: j.sides };
  assert.ok(
    Q.secondsLeft(none, again, big, 0, costFor(again, none, rows)).left < 0.15 * one.real,
    'the same job again is nearly free'
  );
  /* A job that an older page began has no counts of its own, only what its maps say. */
  const old = { ...j, asks: undefined, pace: undefined, times: [{ one: [220, 173] }] };
  const half = one.runs.map(r => ({ maps: r.maps.slice(0, 1) }));
  const rest = Q.secondsLeft(half, old, big, one.real / 2, costFor(old, half, Q.past0())).left;
  assert.ok(rest > one.real / 5 && rest < one.real * 1.2, `an older job: ${rest} of ${one.real / 2}`);
  Q.timeIt(old, 0, 1, 0, { took: 4, asked: 1, seconds: 4 });
  assert.ok(Q.paceOf(old, half).asked[1] > 100, 'and what its maps say still counts once the new page goes on with it');
}
/* Without a model a puzzle takes no requests, only its own time. */
{
  const j = twin({ model: 'none' });
  const runs = [{ maps: [] }, { maps: [] }];
  for (let n = 0; n < 200; n++) Q.timeIt(j, n % 2, 0, 0, { took: 0.05 });
  assert.ok(Math.abs(Q.secondsLeft(runs, j, big, 0, costFor(j, runs, [])).left / (2 * big.map * 0.05) - 1) < 0.1);
  assert.deepEqual(Q.rowsOf(j), []);
}
/* Misses of several jobs partly cancel out. The time on show runs down with the clock until the guess has moved well
   away. */
{
  const t = Q.together([
    { left: 100, loose: 40 },
    { left: 100, loose: 40 }
  ]);
  assert.ok(t.left === 200 && t.loose > 57 && t.loose < 80);
}
{
  const a = Q.steady(null, { left: 3600, loose: 0 }, 0);
  const b = Q.steady(a, { left: 3700, loose: 0 }, 60);
  const c = Q.steady(b, { left: 7000, loose: 700 }, 90);
  assert.deepEqual([a.left, b.left, c.left], [3600, 3540, 7000]);
  assert.ok(c.late > 7700 && c.late < 8200);
}
assert.deepEqual([20, 250, 1500, 9000, 43000, 0].map(Q.leftSay), [
  'Under a minute left',
  'About 4 min left',
  'About 25 min left',
  'About 2 h 30 min left',
  'About 12 hours left',
  'Under a minute left'
]);

/* Results: nothing is called clear before three maps, or when maps disagree. */
const bits = (n, right) => '1'.repeat(right) + '0'.repeat(n - right);
const side = rights => ({
  maps: rights.map(r => ({ first: bits(12, 6), end: bits(12, 6), test: bits(4, r), fresh: bits(2, r >> 1) }))
});
const says = (a, b) => Q.verdictOf(good, Q.compare([side(a), side(b)], size), true);
assert.match(says([4], [0]), /ahead by 100 points after 1 map. Too early/);
assert.match(says([4, 4], [0, 0]), /Too early/);
assert.match(says([4, 4, 4], [2, 2, 2]), /“Never” did better, by about 50 points/);
assert.match(says([4, 0, 4], [0, 4, 2]), /No clear difference/);
assert.match(says([1, 3, 2], [3, 1, 2]), /No clear difference over 3 maps\.$/);
assert.match(says([2], [2]), /^Both sides got exactly the same puzzles right over 1 map, so/);
assert.match(says([], []), /stopped before/);
const three = (a, b, c) =>
  Q.verdictOf(
    { sides: [{ name: 'Off' }, { name: 'New' }, { name: 'All' }] },
    Q.compare([side(a), side(b), side(c)], size),
    true
  );
assert.match(three([0, 0, 0], [4, 3, 4], [3, 4, 4]), /both did better than “Off” over 3 maps/);
assert.match(three([0, 0, 0], [4, 4, 4], [0, 4, 4]), /“New” did better than “Off” over 3 maps\. “All” is too close/);
assert.match(three([2, 2, 2], [2, 2, 2], [2, 2, 2]), /^All sides got exactly the same/);
assert.match(three([1, 1, 1], [2, 2, 2], [4, 4, 4]), /“All” did better/);
assert.deepEqual(Q.curve({ maps: [{ first: '1100' }, { first: '10' }] }, 6, 2), [1, 0.75, 0.5, 0]);
/* While a job runs, the newest map has a line of its own and the maps before it are averaged. A finished job shows the
   average of all. */
const maps3 = { maps: [{ first: '11' }, { first: '00' }, { first: '1' }] };
assert.deepEqual(
  [Q.linesOf(maps3, 2, false), Q.linesOf(maps3, 2, true)],
  [
    { map: 3, now: [1], before: [0.5, 0.5] },
    { map: 3, now: [2 / 3, 0.5], before: [] }
  ]
);
assert.deepEqual(Q.linesOf({ maps: [{ first: '10' }] }, 2, false), { map: 1, now: [1, 0.5], before: [] });
/* After practice the page shows how far the test is, and then the new puzzles. */
const at3 = (first, test, fresh) => Q.testOf({ first, test, fresh }, { practice: 2, test: 4, fresh: 2 });
assert.deepEqual(
  [at3('1', '', ''), at3('11', '', ''), at3('11', '110', ''), at3('11', '1100', '1'), Q.testOf(undefined, size)],
  [
    null,
    { part: 'test', done: 0, of: 4, right: null },
    { part: 'test', done: 3, of: 4, right: 2 / 3 },
    { part: 'fresh', done: 1, of: 2, right: 1 },
    null
  ]
);
/* The stages of the map being raised: a side that is ahead waits for the other, and the whole is what the three stages
   take. */
{
  const j = {
    model: 'Qwen3-1.7B',
    maps: 2,
    passes: 2,
    sides: ['Big', 'Small'].map(name => ({ name, settings: { fills: 'stuck' } }))
  };
  const big = Q.sizeOf(j, 173, 128);
  const one = '1'.repeat(346);
  const runs = [{ maps: [{ first: one, test: '11', fresh: '' }] }, { maps: [{ first: one, test: '1', fresh: '' }] }];
  const flat = () => 2;
  const { map, stages } = Q.stagesOf(runs, j, big, flat);
  assert.deepEqual(
    [map, stages.map(s => [s.done, s.of, s.left])],
    [
      1,
      [
        [346, 346, 0],
        [1, 173, 2 * 343],
        [0, 128, 2 * 256]
      ]
    ]
  );
  assert.equal(Q.secondsLeft(runs, { ...j, maps: 1 }, big, 0, flat).left, 2 * (343 + 256));
  assert.equal(Q.stagesOf([{ maps: [] }, { maps: [] }], j, big, flat).map, 1);
}
/* The learning graph of the queue: the share right on the latest first try of each puzzle, and the calls it took, for
   the newest map alone. */
const graph = new Function('PUZZLE', read('src/queue-graph.js') + '\nreturn pointsOf;')({
  a: { family: 'x' },
  b: { family: 'y' }
});
assert.deepEqual(
  graph({ maps: [{ first: '0000' }, { first: '101' }], now: { ids: ['a', 'b', 'b'], calls: [2, 4, 0] } }),
  [
    { n: 1, all: 1, x: 1, calls: 2 },
    { n: 2, all: 0.5, x: 1, y: 0, calls: 3 },
    { n: 3, all: 1, x: 1, y: 1, calls: 1 }
  ]
);
assert.deepEqual(
  [graph({ maps: [] }), graph({ maps: [{ first: '11' }] })],
  [[], []],
  'a job begun in an older page has no list of puzzles'
);
/* Calls a puzzle, round by round. The second map has only half of its second round behind it. */
const asked = (...maps) => Q.callsSay({ maps: maps.map(([n, rounds]) => ({ first: '1'.repeat(n), rounds })) }, 4);
assert.deepEqual(
  [asked(), asked([2, [3]]), asked([8, [6, 1]], [6, [10, 2]])],
  ['Model calls a puzzle: –', 'Model calls a puzzle: 1.5', 'Model calls a puzzle: 2.0 at first, now 0.5']
);
/* The best side of a kind, on 9 puzzles: a clear lead, a shared one, a lead of one puzzle, and all alike. */
const won = (...right) =>
  Q.winners(
    right.map(r => r / 9),
    9
  );
assert.deepEqual([won(6, 5, 8), won(7, 7, 3), won(8, 7, 2), won(8, 7), won(0, 0, 0)], [[2], [0, 1], [0, 1], [], []]);
console.log('PASS the queue: plans, turns, time left and results');
