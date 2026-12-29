// The comparison. node run.mjs <rounds> <maps a side> <first seed> <split of the tests: valid|test> <out.json>
// Part 1: a blank map and ten kinds of puzzle. Part 2: a new blank map and the ten other kinds, with the improver from part 1 or a new one.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { writeFileSync } from 'node:fs'; import { load, ODD, EVEN } from './data.mjs'; import { average } from './mind.mjs'; import * as S from './story.mjs'; import * as L from './loop.mjs'; import * as I from './improver.mjs';
const [, , N = 60, seeds = 4, first = 1, split = 'valid', out] = process.argv, SIDES = (process.env.SIDES ?? 'random,learned,self').split(','), PARTS = +(process.env.PARTS ?? 2), EACH = 10;
if (process.env.HOW) Object.assign(I.HOW, JSON.parse(process.env.HOW));
if (isMainThread) {
  const jobs = [], res = []; for (let s = 0; s < +seeds; s++) for (const side of SIDES) jobs.push({ seed: +first + s, side });
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) { await new Promise((r, x) => { const w = new Worker(new URL(import.meta.url), { workerData: j, argv: process.argv.slice(2) }); w.on('message', m => { res.push(m); r(); }); w.on('error', x); }); if (out) writeFileSync(out, JSON.stringify(res)); } }));
  const pc = x => (100 * x).toFixed(0).padStart(3), names = [...new Set(res.flatMap(r => r.runs.map(x => x.name)))];
  for (const name of names) { const l = res.flatMap(r => r.runs.filter(x => x.name === name)); console.log(name.padEnd(22), 'right', l[0].curve.map((_, i) => pc(average(l.map(o => o.curve[i])))).join(''), '| mean', (100 * average(l.map(o => average(o.curve)))).toFixed(1), '| kept', average(l.map(o => o.kept.length)).toFixed(1), '| work', (average(l.map(o => o.work)) / 1000).toFixed(0) + 'k', '| s', average(l.map(o => o.ms / 1000)).toFixed(0), '| kinds', l[0].kinds.map((k, i) => k[0] + ':' + pc(average(l.map(o => o.kinds[i][1]))).trim()).join(' ')); }
} else {
  const { seed, side } = workerData, D = load(process.env.DATA), train = D.get('train'), tests = D.get(split), runs = [], pairs = seed % 2 ? [ODD, EVEN] : [EVEN, ODD];
  const go = (name, tasks, side, me) => { const t0 = Date.now(), all = D.sample(train, tasks, 180, seed), test = D.sample(tests, tasks, 30, 6), loop = L.newLoop({ seed, side, me, pool: all.filter((p, i) => i % 3 === 0), gate: all.filter((p, i) => i % 3) }), curve = [L.right(loop, test)], worth = [], kept = [], work = [];
    for (let r = 0; r < +N; r++) { const e = L.step(loop); worth.push(e?.thought.best?.worth ?? 0); if (e?.verdict.kept) kept.push(r); if ((r + 1) % (N / EACH) === 0) { curve.push(L.right(loop, test)); work.push(loop.work); } }
    runs.push({ name, seed, tasks, curve, worth, kept, works: work, work: loop.work, ms: Date.now() - t0, steps: Object.values(loop.map.steps).map(S.asSentence), recipes: loop.me.recipes?.map(I.sayRecipe), thoughts: loop.me.thoughts?.length, kinds: tasks.map(k => [k, average(S.score(loop.map, test.filter(p => p.task === k)))]) }); return loop; };
  const a = go('1 ' + side, pairs[0], side, null); if (PARTS > 1) { if (side !== 'random') go(`2 ${side}, trained`, pairs[1], side, L.copyOf(a.me)); go(`2 ${side}, new`, pairs[1], side, null); }
  parentPort.postMessage({ seed, side, runs });
}
