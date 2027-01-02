// The escape rooms: one right answer each, told the same way twice, nothing held back teaches, every room can be solved
// with the steps the map has, and no shortcut gives the answers away. node test/rooms.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRooms } from '../packs/make-rooms.mjs';
import { answers } from '../packs/rooms/play.mjs';
import { shortest, stepsFor } from '../packs/rooms/steps.mjs';
import { KINDS } from '../packs/rooms/kinds.mjs';
import { read } from '../parts.mjs';

const E = new Function(read('src/engine.js') + '\nreturn { SET, T, startThread, lower };')();
const file = JSON.parse(readFileSync(new URL('../packs/escape-rooms-1.json', import.meta.url), 'utf8'));
const pack = makeRooms();
assert.deepEqual(pack, file, 'the file is what its script writes');
const rooms = pack.puzzles;
const of = held => rooms.filter(p => p.held === held);
assert.deepEqual([of(false).length, of('long').length, of('mix').length], [120, 60, 20]);

const textOf = p => p.story.map(l => l[0]).join(' ');
const practised = new Set(of(false).map(textOf));
const longest = Math.max(...of(false).map(p => p.size));
for (const p of rooms) {
  assert.deepEqual(answers(p.story, p.ask), [p.answer], p.id);
  for (const s of [textOf(p), p.told]) {
    const has = w => s.toLowerCase().includes(w.toLowerCase());
    assert.ok(has(p.answer) && has(p.trap), `${p.id} names both answers`);
  }
  assert.ok(!/undefined|\. [a-z]/.test(p.told), p.told);
  if (!p.held) continue;
  assert.ok(!practised.has(textOf(p)));
  assert.deepEqual(p.table, [], 'a held room has no worked steps');
  assert.ok(p.held === 'mix' || p.size > longest);
}
assert.ok(
  of(false).every(p => !/mix/i.test(pack.families[p.family])),
  'no mix is practised'
);

/* A room that is broken on purpose is noticed. */
const some = family => rooms.find(p => p.family === family && !p.held);
for (const family of ['opens', 'first']) {
  const p = some(family);
  const key = family === 'opens' ? / opens the door/ : /^To open the door/;
  assert.deepEqual(
    answers(
      p.story.filter(l => !key.test(l[0])),
      p.ask
    ),
    [],
    'no way out, no answer'
  );
}

/* Every word of a worked step stands in the line it is taken from, and a right way fits into the steps a thought has. */
const seed = { ways: [] };
for (const p of of(false)) {
  const lines = Object.fromEntries(E.startThread(p).lines.map(l => [l.label, l.sentence]));
  for (const [id, label, blanks, , about] of p.table) {
    for (const [b, [words, from]] of Object.entries(blanks))
      if (from) assert.ok(E.lower(lines[from]).includes(E.lower(words)), `${p.id} ${label} ${b}: ${words}`);
    assert.ok(about.from.every(l => l in lines));
    lines[label] = E.T[id].text.replace(/\[([^\]]+)\]/g, (_, b) => blanks[b][0]);
  }
  seed.ways.push(shortest(p.table));
}
assert.ok(Math.max(...seed.ways) <= E.SET.maxHops);
/* The longer ones too. Their steps are worked out here only, and stored nowhere. */
const luck = (() => {
  let n = 7;
  const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  return {
    pick: (l, k) => {
      const a = [...l];
      return Array.from({ length: k }, () => a.splice(Math.floor(rnd() * a.length), 1)[0]);
    }
  };
})();
const { plain } = await import('../packs/rooms/told.mjs');
for (const k of ['opens', 'now', 'first'])
  for (const n of KINDS[k].sizes.long)
    for (let i = 0; i < 20; i++) {
      const r = KINDS[k].make(n, luck, i);
      const way = shortest(stepsFor({ ...r, story: plain(r.facts) }));
      assert.ok(way <= E.SET.maxHops, `${k} ${n} needs ${way} steps`);
    }

/* Shortcuts that look at no meaning must not do well. */
const places = p => p.story.map(l => / went to (.+)\.$/.exec(l[0])?.[1]).filter(Boolean);
const right = (list, guess) => list.filter(p => guess(p) === p.answer).length / list.length;
const now = [...rooms.filter(p => p.family === 'now')];
for (const n of [1, 2, 3]) assert.ok(right(now, p => places(p).at(-n)) < 0.65, `place ${n} from the end`);
const pairs = rooms.filter(p => p.family !== 'now');
const at = (p, w) => textOf(p).toLowerCase().indexOf(w);
for (const k of ['opens', 'first', 'opensNow', 'opensFirst']) {
  const l = pairs.filter(p => p.family === k);
  const early = right(l, p => (at(p, p.answer) < at(p, p.trap) ? p.answer : p.trap));
  assert.ok(early > 0.2 && early < 0.8, `${k}: the one named first is right in ${early}`);
}
const opens = rooms.filter(p => p.family === 'opens');
assert.ok(Math.abs(right(opens, p => (/key/.test(p.answer) ? p.answer : null)) - 0.5) < 0.2, 'keys and tools alike');
console.log(
  `${rooms.length} escape rooms: one right answer each, and the longest way to practise takes ${Math.max(...seed.ways)} steps`
);
