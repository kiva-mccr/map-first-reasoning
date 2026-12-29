// The comparison: the map that improves a map runs as before, and the map that answers has one path, or may split.
// PUZZLES=<file> node run.mjs <rounds> <maps a side> <first seed> <practice|test> <out.json>
// PUZZLES holds { puzzles: [{ task, story, ask, answer, role }] }, role "test" is only read for the split "test".
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { HOW } from '../improver/improver.mjs';
import * as L from '../improver/loop.mjs';
import { average, chance, shuffled } from '../improver/mind.mjs';
import * as S from '../improver/story.mjs';
import { WAY, WAYS } from './ways.mjs';

const [, , rounds = 60, seeds = 4, first = 1, split = 'practice', out] = process.argv;
const OFF = { chain: false, ends: false, gather: false, moments: false };
const ARMS = {
  'one path': null,
  split: {},
  'only end to end': { ...OFF, chain: true },
  'only both ends': { ...OFF, ends: true },
  'only gathered': { ...OFF, gather: true },
  'only moments': { ...OFF, moments: true }
};
/* Routes in bAbI's wording, but longer: a walk over a grid without crossing itself, told in any order, and one room beside it. */
const DIRS = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };
function routes(steps, n) {
  const out = [];
  for (let k = 0; out.length < n; k++) {
    let c = 0;
    const luck = () => chance(8800 + steps, k, c++);
    const rooms = shuffled(['office', 'hallway', 'bathroom', 'kitchen', 'garden', 'bedroom'], 8900 + steps, k);
    const at = [[0, 0]];
    const way = [];
    const free = q => !at.some(z => z[0] === q[0] && z[1] === q[1]);
    const tell = (a, b, d) => `The ${b} is ${d} of the ${a}.`;
    const turned = { north: 'south', south: 'north', east: 'west', west: 'east' };
    const go = from => shuffled(Object.keys(DIRS), 9000 + steps, k, c++).find(d => free([from[0] + DIRS[d][0], from[1] + DIRS[d][1]]));
    const story = [];
    const add = (i, j) => {
      const d = go(at[i]);
      if (!d) return false;
      at.push([at[i][0] + DIRS[d][0], at[i][1] + DIRS[d][1]]);
      story.push(luck() < 0.5 ? tell(rooms[i], rooms[j], d) : tell(rooms[j], rooms[i], turned[d]));
      return d;
    };
    for (let i = 0; i < steps; i++) way.push(add(i, i + 1));
    if (way.includes(false) || !add(1, steps + 1)) continue;
    out.push({ id: `route${steps}-${k}`, story: shuffled(story, 9100, k), ask: `How do you go from the ${rooms[0]} to the ${rooms[steps]}?`, answer: way.join(' ') });
  }
  return out;
}
const KINDS = Array.from({ length: 20 }, (_, i) => i + 1);

if (isMainThread) {
  const arms = (process.env.ARMS ?? 'one path,split').split(',');
  const jobs = [];
  for (let s = 0; s < +seeds; s++) for (const arm of arms) jobs.push({ seed: +first + s, arm });
  const res = [];
  const work = async () => {
    for (let j; (j = jobs.shift()); )
      await new Promise((ok, no) => {
        const w = new Worker(new URL(import.meta.url), { workerData: j, argv: process.argv.slice(2) });
        w.on('message', m => ok(res.push(m)));
        w.on('error', no);
      });
  };
  await Promise.all(cpus().map(work));
  if (out) writeFileSync(out, JSON.stringify(res));
  report(res, arms);
} else {
  const { seed, arm } = workerData;
  Object.assign(HOW, { BLOCKS: false, PATIENT: 0, WIDE: 16 });
  if (ARMS[arm]) {
    S.TRY.ways = WAYS;
    Object.assign(WAY, ARMS[arm]);
  }
  const all = JSON.parse(readFileSync(process.env.PUZZLES, 'utf8')).puzzles.map((p, i) => ({ ...p, id: 'p' + i }));
  const own = KINDS.map(k => shuffled(all.filter(p => p.task === k && p.role !== 'test'), 4242, k));
  const tests = split === 'test' ? all.filter(p => p.role === 'test') : own.flatMap(l => l.slice(0, 40));
  const practice = own.flatMap((l, k) => shuffled(l.slice(40), seed, k));
  const loop = L.newLoop({ seed, side: 'learned', pool: practice.filter((_, i) => i % 3 === 0), gate: practice.filter((_, i) => i % 3) });
  const curve = [];
  const t0 = Date.now();
  for (let r = 0; r < +rounds; r++) {
    L.step(loop);
    if ((r + 1) % (rounds / 10) === 0) curve.push(L.right(loop, tests));
  }
  const kinds = Object.fromEntries(KINDS.map(k => [k, average(S.score(loop.map, tests.filter(p => p.task === k)))]));
  const saw = {};
  for (const p of tests) {
    const th = S.think(loop.map, p, { learning: false });
    const id = th.hops.at(-1)?.id ?? '';
    const r = ((saw[id.startsWith('way ') ? id : 'one path'] ??= {})[p.task] ??= [0, 0]);
    r[0] += S.isRight(th);
    r[1]++;
  }
  const far = [3, 4].map(n => average(S.score(loop.map, routes(n, 40))));
  parentPort.postMessage({ seed, arm, curve, kinds, far, saw, steps: Object.keys(loop.map.steps).length, work: loop.work, seconds: (Date.now() - t0) / 1000 });
}

function report(res, arms) {
  const pc = x => (100 * x).toFixed(1).padStart(5);
  const of = arm => res.filter(r => r.arm === arm).sort((a, b) => a.seed - b.seed);
  for (const arm of arms) {
    const l = of(arm);
    const d = l.map((r, i) => r.curve.at(-1) - of(arms[0])[i].curve.at(-1));
    const m = average(d);
    const se = Math.sqrt(average(d.map(x => (x - m) ** 2)) / Math.max(1, d.length - 1));
    console.log(arm.padEnd(16), 'right', pc(average(l.map(r => r.curve.at(-1)))), '| gain', pc(m), '±', pc(se), '| over the run', l[0].curve.map((_, i) => pc(average(l.map(r => r.curve[i])))).join(''), '| steps', average(l.map(r => r.steps)).toFixed(0), '| s', average(l.map(r => r.seconds)).toFixed(0));
    console.log(' '.repeat(16), 'routes of 3 and 4 steps', pc(average(l.map(r => r.far[0]))), pc(average(l.map(r => r.far[1]))));
    console.log(' '.repeat(16), KINDS.map(k => k + ':' + pc(average(l.map(r => r.kinds[k]))).trim().replace(/\.\d/, '')).join(' '));
  }
}
