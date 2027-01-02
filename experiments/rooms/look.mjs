// Escape rooms with one more step, "See what is so now". What is measured is written in LOOK.md.
// node look.mjs <maps> <rounds> <first map's seed> <kinds of rooms: short, long> <seeds of the rooms, like pack,1,2> [out.json]
// READ=<file from read-told.mjs>: the same maps on the rooms as an LLM read them.
import { readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { makeRooms } from '../../packs/make-rooms.mjs';
import { engine } from '../relay-add-on/engine.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';

const ROOMS = JSON.parse(readFileSync(new URL('../../packs/escape-rooms-1.json', import.meta.url), 'utf8')).puzzles;
const SCHOOL = ROOMS.filter(p => !p.held);
const textOf = p => p.story.map(l => l[0]).join(' ');
const USUAL = ['practised', 'fresh', 'wording', 'story', 'mix', 'new'];
const DID = / (put down|picked up|went to) /;

/* Where each thing was put last, who took it last and where each person went last. Happenings only, in their order. */
export function nowIn(lines) {
  const at = new Map();
  const the = t => t[0].toLowerCase() + t.slice(1); // it stands after "Now"
  lines.forEach((s, i) => {
    const t = s.replace(/[.]$/, '');
    let m;
    if ((m = /^\w+ put down (.+) in (.+)$/.exec(t))) at.set(m[1], [`${the(m[1])} is in ${m[2]}`, i + 1]);
    else if ((m = /^(\w+) picked up (.+)$/.exec(t))) at.set(m[2], [`${m[1]} has ${m[2]}`, i + 1]);
    else if ((m = /^(\w+) went to (.+)$/.exec(t))) at.set(m[1], [`${m[1]} is in ${m[2]}`, i + 1]);
  });
  return [...at].map(([who, [fact, line]]) => [who, fact, line]);
}
const withNow = p => (DID.test(textOf(p)) ? { ...p, now: nowIn(p.story.map(l => l[0])), nowRooms: true } : p);

export const roomsOf = seeds =>
  String(seeds)
    .split(',')
    .flatMap(n => (n === 'pack' ? ROOMS : makeRooms(+n).puzzles.map(p => ({ ...p, id: n + '-' + p.id }))));

export default function run({ look, board, steps, seed, rounds, held, seeds, told }) {
  const E = engine({ rooms: board >= 2, ends: [0, 0, 0, 'sign', 'back', 'both'][board] });
  Object.assign(E.SET, { fill: 'memory', starter: 'all', lessons: 'on', maxHops: steps, board: board ? 'on' : 'off' });
  const give = look ? withNow : p => p;
  const map = E.newMap(seed);
  E.MEM.teach(E.MEM.memoryOf(map), SCHOOL.flatMap(E.MEM.examplesFrom));
  const list = [...E.PRACTICE, ...E.THINKING.puzzles, ...SCHOOL.map(give)];
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(list, seed, r)) E.solve(map, p, {});
  const known = new Set(SCHOOL.map(textOf));
  let tests = (held === 'usual' ? [] : roomsOf(seeds))
    .filter(p => (held === 'short' ? !p.held : p.held) && !known.has(textOf(p)))
    .map(p => ({ ...p, held: p.held || 'short', table: [] }));
  if (told) tests = tests.filter(p => told[p.id]).map(p => ({ ...p, story: told[p.id].map(s => [s, DID.test(s) ? 'question' : 'fact']) }));
  if (held === 'usual') tests = USUAL.flatMap(h => (h === 'fresh' ? E.FRESH : h === 'practised' ? [...E.PRACTICE, ...E.THINKING.puzzles] : E.HELD(h)).map(p => ({ ...p, family: 'usual puzzles', held: h, trap: '' })));
  return tests.map((p, i) => {
    map.puzzlesSeen = 1e6 + i;
    const th = E.solve(map, give(p), { learning: false });
    const is = E.isRight(th) ? 'right' : th.answer === null ? 'none' : E.plain(th.answer) === E.plain(p.trap) ? 'trap' : 'other';
    return { kind: `${p.family}, ${p.held}`, is, said: th.lines.slice(p.story.length + 1).map(l => l.sentence), answer: th.answer, id: p.id };
  });
}

if (isMainThread && process.argv[1]?.endsWith('look.mjs')) {
  const [maps, rounds, first, held, seeds, out] = process.argv.slice(2);
  const told = process.env.READ ? JSON.parse(readFileSync(process.env.READ, 'utf8')) : null;
  const SIDES = JSON.parse(process.env.SIDES ?? '[[0,0,12],[0,0,24],[1,0,12],[1,0,24]]');
  const name = ([look, board, steps]) => `${look ? 'with the step' : 'without'}${['', ', board', ', board that reads rooms', ', board, learned ends', ', board, more chains', ', board, learned ends and more chains'][board]}, ${steps} steps`;
  const jobs = SIDES.flatMap(([look, board, steps]) =>
    Array.from({ length: +maps }, (_, i) => ({ look, board, steps, seed: +first + i, rounds: +rounds, held, seeds, told }))
  );
  const res = await pool(import.meta.url, jobs);
  const rows = [];
  SIDES.forEach((side, s) => {
    const mine = res.slice(s * +maps, (s + 1) * +maps);
    console.log('\n' + name(side));
    for (const kind of [...new Set(mine[0].map(r => r.kind))]) {
      const share = is => mine.map(m => 100 * mean(m.filter(r => r.kind === kind).map(r => +(r.is === is))));
      const row = Object.fromEntries(['right', 'trap', 'other', 'none'].map(is => [is, +mean(share(is)).toFixed(1)]));
      rows.push({ side: name(side), kind, rooms: mine[0].filter(r => r.kind === kind).length, ...row, margin: +margin(share('right')).toFixed(1), each: share('right') });
      console.log(`  ${kind}: right ${row.right} ±${rows.at(-1).margin}, tempting ${row.trap}, other ${row.other}, no answer ${row.none}`);
    }
  });
  if (out) writeFileSync(out, JSON.stringify({ rows, threads: SIDES.map((side, s) => [name(side), res[s * +maps]]), each: SIDES.map((side, s) => res.slice(s * +maps, (s + 1) * +maps).map(m => m.map(r => [r.id, r.kind, +(r.is === 'right')]))) }));
}
