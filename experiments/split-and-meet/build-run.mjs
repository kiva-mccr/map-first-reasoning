// The comparison for ways the map builds itself.
// PUZZLES=<file> ARMS=<names> node build-run.mjs <rounds> <maps a side> <first seed> <practice|test> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { HOW, groupsOf } from '../improver/improver.mjs';
import * as L from '../improver/loop.mjs';
import { average, shuffled } from '../improver/mind.mjs';
import * as S from '../improver/story.mjs';
import { BUILD, build, newBuilder } from './builder.mjs';
import { newKinds, routes } from './new-kinds.mjs';
import { WAY, WAYS } from './ways.mjs';

const [, , rounds = 60, seeds = 4, first = 1, split = 'practice', out] = process.argv;
const ARMS = {
  'one path': null,
  given: {},
  'given, careful': { careful: true },
  built: { careful: true, made: true },
  'built by luck': { careful: true, made: true, luck: true }
};
const KINDS = Array.from({ length: 25 }, (_, i) => i + 1);

if (isMainThread) {
  const arms = (process.env.ARMS?.split(';') ?? Object.keys(ARMS));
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
    if (out) writeFileSync(out, JSON.stringify(res));
  };
  await Promise.all(cpus().map(work));
  report(res, arms);
} else {
  const { seed, arm } = workerData;
  Object.assign(HOW, { BLOCKS: false, PATIENT: 0, WIDE: 16 });
  if (ARMS[arm]) {
    S.TRY.ways = WAYS;
    const { luck, ...way } = ARMS[arm];
    Object.assign(WAY, way);
    BUILD.learned = !luck;
  }
  const all = JSON.parse(readFileSync(process.env.PUZZLES, 'utf8')).puzzles.map((p, i) => ({ ...p, id: 'p' + i }));
  const own = KINDS.slice(0, 20).map(k => shuffled(all.filter(p => p.task === k && p.role !== 'test'), 4242, k));
  const cut = (a, b) => own.flatMap(l => l.slice(a, b));
  const long = l => l.filter(p => p.task === 2 || p.task === 3);
  const kept = split === 'test' ? all.filter(p => p.role === 'test') : cut(0, 40);
  const tests = [...kept, ...newKinds(long(kept), 20, split === 'test' ? 9 : 8)];
  const mine = [...cut(40, 180), ...newKinds(long(cut(40, 180)), 140, 7)];
  const practice = KINDS.flatMap(k => shuffled(mine.filter(p => p.task === k), seed, k));
  const loop = L.newLoop({ seed, side: 'learned', pool: practice.filter((_, i) => i % 3 === 0), gate: practice.filter((_, i) => i % 3) });
  const me = newBuilder(seed);
  const curve = [];
  const log = [];
  const t0 = Date.now();
  for (let r = 0; r < +rounds; r++) {
    L.step(loop);
    if (WAY.made) {
      if (!loop.map.ways) for (const p of shuffled(loop.pool, seed, 1)) S.think(loop.map, p);
      const b = build(me, loop.map, loop.groups, loop.pool, loop.gate, r);
      if (b) log.push({ r, kind: b.kind, best: b.best?.id, worth: b.best?.worth, kept: b.v.kept, parts: b.parts, up: b.v.up });
      if (b?.v.kept) {
        for (const p of shuffled(loop.pool, seed, r)) S.think(loop.map, p);
        loop.groups = groupsOf(loop.map, loop.pool);
      }
    }
    if ((r + 1) % (rounds / 10) === 0) curve.push(L.right(loop, tests));
  }
  const kinds = Object.fromEntries(KINDS.map(k => [k, average(S.score(loop.map, tests.filter(p => p.task === k)))]));
  const far = [3, 4].map(n => average(S.score(loop.map, routes(n, 40))));
  const share = (a, b) => average(KINDS.slice(a, b).map(k => kinds[k]));
  parentPort.postMessage({ seed, arm, curve, kinds, far, old: share(0, 20), fresh: share(20, 25), log, made: (loop.map.made ?? []).map(m => ({ id: m.id, for: m.for, round: m.round, part: m.part })), seconds: (Date.now() - t0) / 1000 });
}

function report(res, arms) {
  const pc = x => (100 * x).toFixed(1).padStart(5);
  const of = arm => res.filter(r => r.arm === arm).sort((a, b) => a.seed - b.seed);
  for (const arm of arms) {
    const l = of(arm);
    const gain = f => {
      const d = l.map((r, i) => f(r) - f(of(arms[0])[i]));
      const m = average(d);
      return `${pc(m)} ±${pc(Math.sqrt(average(d.map(x => (x - m) ** 2)) / Math.max(1, d.length - 1)))}`;
    };
    console.log(arm.padEnd(15), 'bAbI', pc(average(l.map(r => r.old))), gain(r => r.old), '| new kinds', pc(average(l.map(r => r.fresh))), gain(r => r.fresh), '| routes', l[0].far.map((_, i) => pc(average(l.map(r => r.far[i])))).join(''), '| made', average(l.map(r => r.made.filter(m => !m.part).length)).toFixed(1), '| s', average(l.map(r => r.seconds)).toFixed(0));
    console.log(' '.repeat(15), 'over the run', l[0].curve.map((_, i) => pc(average(l.map(r => r.curve[i])))).join(''));
    console.log(' '.repeat(15), KINDS.map(k => k + ':' + (100 * average(l.map(r => r.kinds[k]))).toFixed(0)).join(' '));
  }
}
