// How well does today's map do in the escape rooms, without an LLM? What is measured is written in README.md.
// node score.mjs <maps> <rounds> [first map's seed] [seed of the new short rooms]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { makeRooms } from '../../packs/make-rooms.mjs';
import { read } from '../../parts.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';

const ROOMS = JSON.parse(readFileSync(new URL('../../packs/escape-rooms-1.json', import.meta.url), 'utf8')).puzzles;
const SCHOOL = ROOMS.filter(p => !p.held);
const textOf = p => p.story.map(l => l[0]).join(' ');
const SIDES = ['usual puzzles only', 'usual puzzles and rooms'];
const load = () => {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, PRACTICE, THINKING, newMap, solve, isRight, shuffled, lower };')();
  Object.assign(E.SET, { fill: 'memory', starter: 'all', lessons: 'on' });
  if (process.env.STEPS) E.SET.maxHops = +process.env.STEPS; // a look afterwards: is it only short of steps?
  return E;
};

export default function run({ side, seed, rounds, fresh }) {
  const E = load();
  const map = E.newMap(seed);
  const rooms = side === SIDES[1] ? SCHOOL : [];
  E.MEM.teach(E.MEM.memoryOf(map), rooms.flatMap(E.MEM.examplesFrom));
  const list = [...E.PRACTICE, ...E.THINKING.puzzles, ...rooms];
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(list, seed, r)) E.solve(map, p, {});
  const known = new Set(SCHOOL.map(textOf));
  const short = makeRooms(fresh).puzzles.filter(p => !p.held && !known.has(textOf(p))).map(p => ({ ...p, held: 'short', table: [], id: 'new-' + p.id }));
  return [...short, ...ROOMS.filter(p => p.held)].map((p, i) => {
    map.puzzlesSeen = 1e6 + i;
    const th = E.solve(map, p, { learning: false });
    const is = E.isRight(th) ? 'right' : th.answer === null ? 'none' : E.lower(th.answer) === E.lower(p.trap) ? 'trap' : 'other';
    return { kind: `${p.family}, ${p.held}`, is, said: th.lines.slice(p.story.length + 1).map(l => l.sentence), answer: th.answer, id: p.id };
  });
}

if (isMainThread && process.argv[1].endsWith('score.mjs')) {
  const [maps = 16, rounds = 12, first = 8100, fresh = 4711] = process.argv.slice(2).map(Number);
  const jobs = SIDES.flatMap(side => Array.from({ length: maps }, (_, i) => ({ side, seed: first + i, rounds, fresh })));
  const res = await pool(import.meta.url, jobs);
  const out = [];
  SIDES.forEach((side, s) => {
    const mine = res.slice(s * maps, (s + 1) * maps);
    console.log('\n' + side);
    for (const kind of [...new Set(mine[0].map(r => r.kind))]) {
      const share = is => mine.map(m => 100 * mean(m.filter(r => r.kind === kind).map(r => +(r.is === is))));
      const row = Object.fromEntries(['right', 'trap', 'other', 'none'].map(is => [is, +mean(share(is)).toFixed(1)]));
      out.push({ side, kind, ...row, margin: +margin(share('right')).toFixed(1) });
      console.log(`  ${kind}: right ${row.right} ±${out.at(-1).margin}, tempting ${row.trap}, other ${row.other}, no answer ${row.none}`);
    }
  });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`results/score-${first}${process.env.STEPS ? '-steps-' + process.env.STEPS : ''}.json`, import.meta.url), JSON.stringify({ maps, rounds, fresh, rows: out }, null, 1));
  const miss = res.slice(maps, maps + 1)[0].filter(r => r.is !== 'right');
  if (process.env.SHOW) for (const r of miss.slice(0, 40)) console.log(r.id, r.is, r.answer, r.said.join(' / '));
}
