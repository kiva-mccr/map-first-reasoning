// Can a look that proves the map wrong get it the lesson it lacks? Rules in lessons.md, written before the first score.
// node lessons.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles] [folder with an llm.mjs, for the real LLM]
import { isMainThread } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { asked, load, lookBack, luck, pretend } from './look.mjs';
import { teacher, truths } from './teacher.mjs';
import { KEPT_OUT, KINDS, scene, wonder } from './world.mjs';

const CALM = 4, WRONG = .3, SIDES = ['nobody helps', 'asked when stuck or wrong, as today', 'after a look, picked by luck', 'after a look, pretend LLM'], REAL = 'after a look, real LLM';
/* The lesson that is missing: the step it is for, the scenes that need it, and the pack's puzzles that do. "given" is missing by itself, the others are taken out of the memory. */
const HOLES = { given: { kind: 'given', family: 'mixGift' }, carries: { kind: 'carried', family: 'carry' }, stays: { kind: 'left', family: 'drop' }, gets: { kind: 'has', family: 'gifts' }, follows: { kind: 'inside', family: 'nest' } };

export default async function run({ side, hole, seed, rounds, puzzles, folder }) {
  const E = load(), { MEM } = E, map = E.newMap(seed), mem = MEM.memoryOf(map), rate = {}, did = {}, lessons = []; let n = 0, k = 0, calls = 0;
  if (hole !== 'given') { for (const m of [mem.patterns, mem.examples]) for (const [key, x] of m) if ((x.t ?? x.x.t) === hole) m.delete(key); }
  Object.assign(E.SET, { notes: 'on', askWhen: 'wrong too' });
  const rnd = () => E.chance(seed, 88, k++), allowed = KINDS.filter(x => !KEPT_OUT.includes(x)), helper = teacher(E, WRONG), llm = side === REAL ? (await import(folder + '/llm.mjs')).ask : null;
  const pick = { [SIDES[2]]: luck(rnd), [SIDES[3]]: pretend(truths, WRONG, rnd), [REAL]: llm && asked(llm) }[side];
  const next = () => { const worth = Object.fromEntries(allowed.map(x => { const r = rate[x] ?? .5; return [x, r * (1 - r) + .02]; })); let spot = rnd() * Object.values(worth).reduce((a, b) => a + b), want = allowed.find(x => (spot -= worth[x]) < 0) ?? allowed[0]; for (;;) { const p = wonder(scene(rnd), x => x === want, rnd, 'world-' + n); if (p) return p; } };
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(E.PRACTICE, seed, r)) {
    n++; const world = r >= CALM && n % 4 === 1, q = world ? next() : p, th = E.solve(map, q, world && side === SIDES[1] ? { help: true, teacher: helper } : {}), first = th.first ?? th, ok = +E.isRight(first);
    if (side !== SIDES[1]) MEM.mark(mem, th, !!ok);
    if (!world) continue; delete map.practice[q.id]; rate[q.kind] = .9 * (rate[q.kind] ?? .5) + .1 * ok; calls += (th.asks ?? []).reduce((a, x) => a + x.requests, 0); lessons.push(...(th.asks ?? []).filter(a => a.learned).map(a => a.learned));
    if (pick && !ok) { const b = await lookBack(E, map, first, pick); did[b.is] = (did[b.is] ?? 0) + 1; if (['lesson', 'known already', 'no reply'].includes(b.is)) calls++; if (b.lesson) lessons.push(b.lesson); }
  }
  const test = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e6 + i; return +E.isRight(E.solve(c, p, { learning: false })); })); };
  const far = fresh(puzzles), { kind, family } = HOLES[hole]; k = 0; const again = () => E.chance(puzzles, 89, k++), l = []; while (l.length < 40) { const p = wonder(scene(again), x => x === kind, again, 'test-' + l.length); if (p) l.push(p); }
  const trial = [...mem.patterns.values()].filter(p => p.trial);
  return { 'puzzles that need it': test(far.filter(p => p.family === family && ['story', 'mix'].includes(p.held))), 'scenes that need it': test(l), 'other new stories': test(far.filter(p => p.held === 'story' && p.family !== family)), 'other new wording': test(far.filter(p => p.held === 'wording' && p.family !== family)), calls, did, lessons: lessons.length, kept: trial.filter(MEM.trusted).map(MEM.inWords) };
}
if (isMainThread && process.argv[1].endsWith('lessons.mjs')) {
  const [, , maps = 8, rounds = 12, first = 5400, puzzles = 7741, folder] = process.argv.map((x, i) => i > 1 && i < 6 ? +x : x), sides = folder ? [REAL] : SIDES, holes = Object.keys(HOLES), jobs = holes.flatMap(hole => Array.from({ length: maps }, (_, i) => ({ hole, seed: first + i, rounds, puzzles, folder }))); fresh(puzzles);
  const all = sides.flatMap(side => jobs.map(j => ({ ...j, side }))), res = folder ? [] : await pool(import.meta.url, all); if (folder) for (const j of all) { res.push(await run(j)); console.log(j.hole, j.seed, JSON.stringify(res.at(-1))); }
  const of = i => res.slice(i * jobs.length, (i + 1) * jobs.length), pc = x => (100 * x).toFixed(1), keys = Object.keys(res[0]).slice(0, 4);
  sides.forEach((s, i) => { console.log(`\n${s}: ${mean(of(i).map(o => o.calls)).toFixed(1)} questions a map, ${mean(of(i).map(o => o.lessons)).toFixed(1)} lessons, ${mean(of(i).map(o => o.kept.length)).toFixed(1)} kept`);
    for (const key of keys) console.log(`  ${key}: ${pc(mean(of(i).map(o => o[key])))}  ${sides.slice(0, i).map((b, j) => { const e = of(i).map((o, m) => o[key] - of(j)[m][key]); return `${pc(mean(e))} ±${pc(margin(e))}`; }).join(' | ')}   by hole: ${holes.map((h, j) => h + ' ' + pc(mean(of(i).slice(j * maps, (j + 1) * maps).map(o => o[key])))).join(', ')}`); });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/lessons${folder ? '-real' : ''}-${first}.json`, import.meta.url), JSON.stringify(res.map((r, i) => ({ side: all[i].side, hole: all[i].hole, seed: all[i].seed, ...r })), (_, x) => typeof x === 'number' ? +x.toFixed(4) : x));
}
process.exitCode ??= 0;
