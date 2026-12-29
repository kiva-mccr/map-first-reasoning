// node check-page.mjs: the switch on the improver's page. Off, no trace of ways. On, it builds some, saves them and tells them in words. Needs no files.
import assert from 'node:assert/strict';
import { chance } from '../improver/mind.mjs';
import { handle } from '../improver/page/engine.mjs';
import { keyOf, readPlan, runsOf, run } from '../improver/page/queue.mjs';
import { linesOf } from '../improver/page/split.mjs';
import { newKinds, routes } from './new-kinds.mjs';

const PEOPLE = ['Mary', 'John', 'Daniel'];
const ROOMS = ['office', 'kitchen', 'garden', 'hallway', 'bathroom'];
const walk = k => Array.from({ length: 9 }, (_, i) => `${PEOPLE[Math.floor(chance(1, k, i) * 3)]} went to the ${ROOMS[Math.floor(chance(2, k, i) * 5)]}.`);
const stories = Array.from({ length: 300 }, (_, k) => ({ story: walk(k) }));
/* Where somebody is, from the newest sentence. Without these it can't find out what is a thing. */
const where = stories.map(({ story }, k) => {
  const [, who, room] = /^(\w+) went to the (\w+)/.exec(story.at(-1));
  return { task: 1, story: [...story, ...walk(k + 900).filter(x => !x.startsWith(who)).slice(0, k % 3)], ask: `Where is ${who}?`, answer: room };
});
const puzzles = [...where, ...newKinds(stories, 120, 3).filter(p => p.task === 22 || p.task === 23), ...routes(2, 200).map(p => ({ ...p, task: 19 }))].map((p, i) => ({ ...p, role: ['pool', 'gate', 'gate', 'pool', 'test'][i % 5] }));
const KINDS = [1, 19, 22, 23];
const data = { parts: [KINDS, KINDS, KINDS], names: Object.assign([], { 1: 'Where', 19: 'Routes', 22: 'Rooms', 23: 'At first' }), puzzles };
const saved = () => JSON.parse(handle({ is: 'save' })[0].text);
const rounds = n => {
  for (let i = 0; i < n; i++) handle({ is: 'step' });
};

let [s] = handle({ is: 'load', data });
assert.equal(s.split, false, 'it starts off');
rounds(2);
assert.ok(!saved().map.ways && !saved().builder, 'off, there is no trace of ways');
handle({ is: 'switch', wide: 4, split: true });
rounds(16);
const file = saved();
assert.ok(file.how.SPLIT && file.builder && file.map.made.length, 'on, it builds ways, and a save says so');
[s] = handle({ is: 'open', text: JSON.stringify(file) });
assert.ok(s.split && s.ways.length === file.map.made.length, 'a save opens with its ways and its switch');
const [t] = handle({ is: 'way', id: s.ways.find(w => !w.part).id });
const split = t.lines?.find(l => l.split)?.split;
assert.ok(split.lines.length && split.meet, 'a thought that split can be told');
[s] = handle({ is: 'switch', wide: 4, split: false });
assert.ok(!s.split && !handle({ is: 'think', again: true })[0].lines.some(l => l.split), 'off again, it keeps to one path');
[s] = handle({ is: 'open', text: JSON.stringify({ ...file, how: { ...file.how, SPLIT: undefined }, builder: undefined }) });
assert.equal(s.split, false, 'an older save opens with the switch off');

const plan = readPlan({ plan: 'map-improves-map', tests: [{ ask: 'x', part: 0, rounds: 10, runs: 1, sides: [{ name: 'one' }, { name: 'split', split: true }] }] });
const [one, two] = runsOf(plan);
assert.equal(one.key, 'learned|16|0|0|0|10|1|1', 'keys of runs without splitting stay as they were');
assert.notEqual(one.key, two.key);
assert.equal(keyOf(plan.tests[0], plan.tests[0].sides[1], 1), two.key);
let done;
run(data, two, m => (done = m));
assert.ok(done.result.ways, 'a run in the queue says which ways it built');

const p = { story: ['Mary went to the office.', 'The office is south of the garden.'], ask: 'Where is Mary?' };
assert.deepEqual(linesOf([{ line: 'mary', says: [p.story[0], 'where is mary? office.'], at: [0], to: 'office' }, { meet: 'It got to: office.' }], p), { lines: [{ name: 'Mary', says: [p.story[0], 'Where is Mary? Office.'], at: [0] }], meet: 'It got to: office.' });
console.log('All good.');
