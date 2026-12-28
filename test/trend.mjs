// The trend on the learning graph, on made-up runs whose true course is known: node test/trend.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const { smooth, trendOf, trendWords } = new Function(
  read('src/trend.js') + '\nreturn { smooth, trendOf, trendWords };'
)();
let r = 1;
const random = () => (r = (r * 16807) % 2147483647) / 2147483647;
/* What the page keeps: after each puzzle, the share right over the latest try at every puzzle, thinned to 600 points. */
function run(total, puzzles, chance) {
  let list = [];
  let stride = 1;
  const last = [];
  for (let n = 1; n <= puzzles; n++) {
    last[(n - 1) % total] = random() < chance(n) ? 1 : 0;
    if (n < total) continue;
    if (list.length && list.at(-1).n % stride) list.pop();
    list.push({ n, all: last.reduce((a, b) => a + b) / total });
    if (list.length > 600) {
      stride *= 2;
      list = list.filter((p, i) => p.n % stride === 0 || i === list.length - 1);
    }
  }
  return list;
}
const flat = () => 0.75;
const bend = n => 0.45 + 0.3 * (1 - Math.exp(-n / 1500));
const slow = n => 0.5 + (0.02 * n) / 1000;
const fall = n => (n < 6000 ? 0.8 : 0.8 - (0.2 * (n - 6000)) / 4000);
const TIMES = 20;
const states = (total, puzzles, chance) =>
  Array.from({ length: TIMES }, () => trendOf(run(total, puzzles, chance), total));
const count = (list, state) => list.filter(t => t.state === state).length;

for (const total of [173, 48]) {
  assert.deepEqual(smooth(run(total, total * 2, flat), total), [], 'too short for a trend');
  assert.equal(trendOf(run(total, total * 5, flat), total).state, null, 'too short to say anything');
  assert.equal(count(states(total, total * 70, flat), 'stopped'), 0, 'too short to say it stopped');
  assert.ok(count(states(total, 16000, slow), 'stopped') <= 1, 'a slow climb is not called stopped');
  assert.ok(count(states(total, 10000, fall), 'falling') >= TIMES * 0.9, 'a fall is seen');
  assert.ok(count(states(total, 29000, bend), 'stopped') >= TIMES * 0.8, 'levelling off is seen');
  const list = run(total, 10000, slow);
  const off = smooth(list, total).map(p => Math.abs(p.all - slow(p.n - total / 2)));
  assert.ok(
    Math.max(...off) < 0.12 && off.reduce((a, b) => a + b) / off.length < 0.025,
    'the line follows the true course'
  );
}
assert.ok(count(states(173, 16000, slow), 'climbing') >= TIMES * 0.9, 'a slow climb is seen in the end');
const crawl = states(173, 34000, n => 0.5 + (0.01 * n) / 1000);
assert.equal(count(crawl, 'stopped'), 0, 'a very slow climb is not called stopped');
assert.ok(count(crawl, 'slow') > 0, 'it is called slow');
const one = trendOf(run(173, 29000, bend), 173);
assert.ok(
  one.since > 1000 && one.since < 9000 && Math.abs(one.score - 0.74) < 0.03,
  'it says since when and at what score'
);
assert.equal(
  trendWords({ state: 'stopped', since: 3633, score: 0.734 }),
  'No clear gain since about puzzle 3,500, at about 73%.'
);
assert.deepEqual([smooth([], 173), trendWords(trendOf([], 173))], [[], '']);
console.log('PASS the trend on the learning graph');
