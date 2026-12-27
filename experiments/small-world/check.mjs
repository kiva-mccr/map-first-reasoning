// The world tells the truth, and nothing kept out gets into practice. node check.mjs
import assert from 'node:assert/strict';
import { check, load } from '../self-improving/dream.mjs';
import { load as loadAgain } from './again.mjs';
import { about, closely, pathway } from './senses.mjs';
import { KEPT_OUT, KINDS, scene, wonder } from './world.mjs';

const E = load(); let n = 0; const rnd = () => E.chance(5, 99, n++), read = {};
for (let i = 0; i < 6000; i++) {
  const nested = i % 2 === 1, s = scene(rnd, { nested });
  if (!nested) assert.ok(!s.ask.some(q => KEPT_OUT.includes(q.kind)), 'a practice scene asks nothing that is kept out');
  if (!nested) { const where = s.path.lines.map(l => /^The (tent|shed|crate|basket) is in/.exec(l.said)?.[1]).filter(Boolean); assert.ok(!s.path.lines.some(l => where.some(w => l.said.endsWith(`went to the ${w}.`))), 'nobody walks into a small place'); }
  for (const kind of KINDS) { const p = wonder(s, x => x === kind, rnd, 'c'); if (!p) continue; let truth;
    if (kind === 'has' || kind === 'first' || kind === 'given') {                     // the checker of dream.mjs reads no gifts, so follow them here
      const t = /the (\w+)(?: now| first)?\?$/.exec(p.ask)[1], where = {}; let who = null, first = null;
      for (const [l] of p.story) { let m; if ((m = /^(\w+) picked up the (\w+)\.$/.exec(l)) && m[2] === t) who = m[1]; else if ((m = /^(\w+) gave the (\w+) to (\w+)\.$/.exec(l)) && m[2] === t) { first ??= m[1]; who = m[3]; } else if ((m = /^(\w+) put down the (\w+)\.$/.exec(l)) && m[2] === t) who = null; else if (m = /^(\w+) went to (.+)\.$/.exec(l)) where[m[1]] = m[2]; }
      truth = kind === 'has' ? who : kind === 'first' ? first : where[who];
    } else truth = check(p);
    assert.ok(E.isRight({ answer: truth, puzzle: p }), `${p.story.map(l => l[0]).join(' ')} ${p.ask} ${p.answer}, but it reads as ${truth}`); read[kind] = (read[kind] ?? 0) + 1; }
}
assert.deepEqual(Object.keys(read).sort(), [...KINDS].sort(), 'every kind of question comes up');

/* The map thinks without the answer: looking comes after. */
const blind = wonder(scene(rnd), () => true, rnd, 'blind') ?? wonder(scene(rnd), () => true, rnd, 'blind'), map = E.newMap(3);
E.solve(map, Object.defineProperty({ ...blind }, 'answer', { get() { throw new Error('looked before the thought ended'); } }), { learning: false });

/* Any sense fits: one for sound, made up here, needs only its own notice(). What the gate holds back is kept. */
const hearing = { name: 'hearing', notice: h => h.is === 'noise' ? { said: `The ${h.what} rings.`, kind: 'happening', sure: .6 } : null };
const p = pathway([hearing], (line, lines) => lines.length < 1); p.take({ is: 'noise', what: 'phone' }); p.take({ is: 'walk' }); p.take({ is: 'noise', what: 'bell' });
assert.deepEqual(p.story(), [['The phone rings.', 'question', { sense: 'hearing', sure: .6 }]]); assert.equal(p.missed.length, 1);
/* The closer gate holds back what somebody does with another thing, but not where they go. */
const told = ['Ana picked up the ring.', 'Ana picked up the lamp.', 'Ana went to the barn.', 'Ben went to the hall.'].map(s => [s, 'question']);
assert.deepEqual(about(told, 'Where is the ring?'), [true, true, true, false]); assert.deepEqual(closely(told, 'Where is the ring?'), [true, false, true, false]);
/* With SET.again a map can name a second visit to the same place. Without it, never. */
const visits = on => { const A = loadAgain(on), m = A.newMap(1), story = ['Ben picked up the flute.', 'Ben went to the cellar.', 'Ben went to the barn.', 'Ben went to the cellar.'].map(s => [s, 'question']); let most = 0;
  for (let i = 0; i < 100; i++) { m.puzzlesSeen = i; const th = A.solve(m, { id: 'visits', family: 'world', kind: 'carried', held: false, story, ask: 'Where is the flute?', answer: 'the cellar', table: [] }, { learning: false }); most = Math.max(most, th.lines.filter(l => l.template === 'event').length); } return most; };
assert.equal(visits(false), 3); assert.equal(visits(true), 4);
console.log('The world is true:', JSON.stringify(read));
