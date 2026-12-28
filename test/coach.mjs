// Coach: a second map that proposes fixes to the first, and to itself, with a judge outside its reach. node
// test/coach.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';
import { standIn } from './lifeline.mjs';

const E = new Function(
  read('src/engine.js') +
    '\nreturn { SET, MEM, COACH, PUZZLE, HARDER, HELD, PRACTICE, newMap, saveMap, loadMap, runPass, solve, solveSteps, nextPick, isRight, chance, hash, lower };'
)();
const J = JSON.stringify;
/* What a saved map holds, whatever the order it was written in. */
const sorted = x =>
  Array.isArray(x)
    ? x.map(sorted)
    : x && typeof x === 'object'
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map(k => [k, sorted(x[k])])
        )
      : x;
const same = (a, b, why) => {
  a = sorted(JSON.parse(a));
  b = sorted(JSON.parse(b));
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    assert.ok(J(a[k]) === J(b[k]), `${why}: ${k} differs: ${J(a[k])?.slice(0, 200)} and ${J(b[k])?.slice(0, 200)}`);
};
const lines = ths => ths.map(t => t.lines.map(l => l.sentence).join('|'));

/* Off, it leaves no trace. */
const off = E.newMap(4);
E.runPass(off, E.PRACTICE);
assert.ok(!E.saveMap(off).includes('"coach"') && !E.saveMap(off).includes('"fixes"'));

/* A fix changes what is picked, and taking it out leaves nothing behind. */
const ask = fixes => {
  const m = E.newMap(9);
  m.fixes = fixes;
  return lines(E.HARDER.slice(0, 40).map(p => E.solve(m, p, { learning: false })));
};
const plain = ask([]);
assert.notDeepEqual(ask([{ step: 'answer', when: 'unused', of: null, change: 'hold it back' }]), plain);
assert.deepEqual(ask([]), plain);

/* A map raised with it, helped by a stand-in that is sometimes wrong. The judge runs often here, to see all it can
   do. */
Object.assign(E.SET, { fill: 'memory', coachEvery: 25, coachTrial: 4 });
const how = { help: true, coach: true, teacher: standIn(E, 0.3) };
const map = E.newMap(302);
const heard = [];
const held = new Set(
  E.HELD('mix')
    .concat(E.HELD('story'), E.HELD('wording'))
    .map(p => p.id)
);
for (let i = 0; i < 1500; i++) {
  const before = map.coach?.log.length ?? 0;
  const p = E.nextPick(map, E.PRACTICE, 'turn');
  E.solve(map, p, { ...how, watch: w => w.is === 'coach' && heard.push(w) });
  assert.ok(map.coach.log.length >= before);
}
assert.equal(map.puzzlesSeen, 1500, 'the judge works on copies, so the map has seen only its own puzzles');
assert.ok(heard.length > 20);
assert.equal(heard.length, map.coach.log.length);
assert.ok(
  heard.some(w => w.what === 'refused') && heard.some(w => / about itself$/.test(w.what)),
  'it refuses fixes and tries changes to itself'
);
assert.ok(map.coach.recent.every(s => !held.has(s.p)));
assert.equal(
  map.fixes.length,
  heard.filter(w => w.what === 'kept').length - heard.filter(w => w.what === 'undone').length
);

/* Weighing a fix changes nothing but the coach: the same map without it goes the same way until a fix is kept. */
const a = E.newMap(5);
const b = E.newMap(5);
let went = 0;
for (let i = 0; i < 300 && !b.fixes?.length; i++) {
  const p = E.nextPick(a, E.PRACTICE, 'turn');
  assert.deepEqual(lines([E.solve(b, p, how)]), lines([E.solve(a, p, { ...how, coach: false })]));
  went++;
}
assert.ok(went > 50);

/* Saved and loaded it goes on the same way, and broken parts are left out. */
map.fixes = [{ step: 'answer', when: 'after', of: 'event', change: 'hold it back' }];
const text = E.saveMap(map);
const back = E.loadMap(text);
same(E.saveMap(back), text, 'loaded');
for (let i = 0; i < 60; i++) {
  const p = E.nextPick(map, E.PRACTICE, 'turn');
  assert.deepEqual(lines([E.solve(back, p, how)]), lines([E.solve(map, p, how)]));
}
same(E.saveMap(back), E.saveMap(map), 'after 60 more');
const bad = JSON.parse(text);
bad.fixes.push({ step: 'constructor', when: 'toString', of: null, change: 'x' });
bad.coach.links['x>y'] = { strength: 1 };
same(E.saveMap(E.loadMap(J(bad))), text, 'mended');

/* For the page it pauses often, and never asks a model. */
const m = E.newMap(6);
for (let i = 0; i < 49; i++) E.solve(m, E.nextPick(m, E.PRACTICE, 'turn'), how);
let rests = 0;
for (let i = 0; i < 80; i++) {
  const s = E.solveSteps(m, E.nextPick(m, E.PRACTICE, 'turn'), { ...how, show: true });
  for (let n = s.next(); !n.done; n = s.next()) {
    assert.ok(['show', 'rest'].includes(n.value[0]));
    if (n.value[0] === 'rest') rests++;
  }
}
assert.ok(rests > 10);
/* Lessons: the coach asks about what keeps failing, two or three lines at a time, and never about a puzzle kept for
   testing. */
Object.assign(E.SET, { coachTools: 'lessons', coachWhen: 'stuck', coachEvery: 10, notes: 'on', askWhen: 'stuck' });
const pupil = E.newMap(701);
const told = [];
const few = [];
const teacher = standIn(E, 0.3);
const listen = {
  ...how,
  teacher: (t, th, avoid) => {
    if (th.lines.length < th.puzzle.story.length) few.push(th.lines.filter(l => !l.asks).length);
    return teacher(t, th, avoid);
  },
  watch: w => w.is === 'coach' && told.push(w)
};
for (let i = 0; i < 1700; i++) E.solve(pupil, E.nextPick(pupil, E.PRACTICE, 'turn'), listen);
const lessons = told.filter(w => w.what.startsWith('lesson'));
assert.ok(lessons.length > 2, 'some lessons are found');
assert.ok(few.length && few.every(n => n <= 2), 'it shows only a few lines');
assert.equal(pupil.puzzlesSeen, 1700);
assert.ok(
  told
    .filter(w => w.puzzle)
    .every(w => w.calls <= E.SET.coachAsks && !held.has(w.puzzle) && pupil.practice[w.puzzle][1] >= E.SET.pushAfter)
);
assert.ok(
  Object.keys(pupil.coach.links).some(k => k.startsWith('ask ')),
  'it learns what to ask for'
);
/* Right by luck is no lesson: the thought must rest on what the question names. */
const winona = E.PUZZLE['m-babi15-4'];
const restsOn = name => {
  const t = E.solve(E.newMap(1), winona, { learning: false });
  const n = winona.story.length + 1;
  const from = [winona.story.findIndex(([l]) => l.startsWith(name)) + 1];
  const step = (n, template, kind, from, sentence) => ({ n, template, kind, from, sentence, fillers: [] });
  return E.MEM.onTopic({
    ...t,
    lines: [
      ...t.lines.slice(0, n),
      step(n + 1, 'follows', 'fact', from, 'So it is afraid.'),
      step(n + 2, 'answer', 'answer', [n + 1], 'So the answer is cat.')
    ],
    hops: [{ line: n + 1 }, { line: n + 2 }]
  });
};
assert.ok(restsOn('Winona') && !restsOn('Emily'));
/* A puzzle whose right answers all came by luck counts as failing; one honest right answer ends that. */
const lucky = {
  practice: { x: [0.6, 8, 1] },
  coach: {
    recent: [
      { p: 'x', right: true, luck: true },
      { p: 'x', right: false }
    ]
  }
};
assert.ok(E.COACH.keepsFailing(lucky, 'x'));
lucky.coach.recent.push({ p: 'x', right: true });
assert.ok(!E.COACH.keepsFailing(lucky, 'x'));
const kept = E.loadMap(E.saveMap(pupil));
same(J(kept.coach), J(pupil.coach), 'the coach with lessons');
same(J(E.MEM.pack(kept.memory)), J(E.MEM.pack(pupil.memory)), 'the lessons');
console.log(
  `Coach: all checks pass. ${heard.length} notes, for example: ${heard.find(w => w.what === 'kept')?.says ?? heard[0].says}`
);
