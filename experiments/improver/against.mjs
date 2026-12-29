// One map on all twenty kinds of puzzle at once, compared with an LLM alone on the same puzzles.
// node against.mjs <rounds> <first seed> <maps> <side> <replies of the LLM, made by ../public-puzzles/alone.mjs> [valid]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { existsSync, readFileSync } from 'node:fs'; import { load, ODD, EVEN } from './data.mjs'; import { average } from './mind.mjs'; import * as S from './story.mjs'; import * as L from './loop.mjs'; import * as I from './improver.mjs';
if (process.env.HOW) Object.assign(I.HOW, JSON.parse(process.env.HOW));
import { read } from '../../parts.mjs'; import { babi, sample } from '../public-puzzles/puzzles.mjs';
const [, , N = 400, first = 1, maps = 4, side = 'self', file, split = 'test'] = process.argv, all20 = [...ODD, ...EVEN].sort((a, b) => a - b), pc = x => (100 * x).toFixed(0);
const E = new Function(read('src/engine.js') + '\nreturn { SHORT, FRESH };')(), used = new Set([...E.SHORT, ...E.FRESH].map(p => p.story.map(s => s[0]).join('\n') + '|' + p.ask));
/* The same ten of each kind as in ../public-puzzles. */
const same = () => { const l = babi(`${process.env.DATA}/babi/${split}.jsonl`, { used }), kinds = [...new Set(l.map(p => p.kind))]; return kinds.flatMap(k => sample(l.filter(p => p.kind === k), 10, 7, 10)).map(p => ({ id: p.id, task: +p.id.match(/\d+/)[0], story: p.text.split('\n'), ask: p.ask, answer: p.answer })); };
if (isMainThread) {
  const jobs = Array.from({ length: +maps }, (_, i) => +first + i), res = []; await Promise.all([0, 1, 2, 3].map(async () => { for (let s; (s = jobs.shift());) await new Promise((r, x) => { const w = new Worker(new URL(import.meta.url), { workerData: s, argv: process.argv.slice(2) }); w.on('message', m => { res.push(m); r(); }); w.on('error', x); }); }));
  const tests = same(), at = ids => tests.map((p, i) => ids.has(p.id) ? i : -1).filter(i => i >= 0), show = (name, ids) => console.log(name, ids.length, 'puzzles: map', res.map(r => pc(average(ids.map(i => r.right[i])))).join(' '), '| mean', pc(average(res.map(r => average(ids.map(i => r.right[i])))))); show('all', tests.map((_, i) => i));
  console.log('by round', res[0].curve.map((_, i) => pc(average(res.map(r => r.curve[i])))).join(' '), '| steps', average(res.map(r => r.n)).toFixed(0), '| s', average(res.map(r => r.s)).toFixed(0)); console.log(all20.map(t => t + ':' + pc(average(res.map(r => average(r.right.filter((_, i) => tests[i].task === t)))))).join(' '));
  if (file && existsSync(file)) { const said = new Map(JSON.parse(readFileSync(file, 'utf8')).filter(r => r.set === 'bAbI').map(r => [r.id, r])), ids = at(new Set(said.keys())); const odd = ids.filter(i => said.get(tests[i].id).want !== tests[i].answer).length; show('same as the LLM', ids); console.log('LLM', pc(average(ids.map(i => +said.get(tests[i].id).right))), '| puzzles that do not match', odd); console.log(all20.map(t => t + ':' + pc(average(ids.filter(i => tests[i].task === t).map(i => +said.get(tests[i].id).right)))).join(' ')); }
} else {
  const seed = workerData, D = load(process.env.DATA), all = D.sample(D.get('train'), all20, 180, seed), tests = same(), t0 = Date.now(), loop = L.newLoop({ seed, side, pool: all.filter((_, i) => i % 3 === 0), gate: all.filter((_, i) => i % 3) }), curve = [];
  for (let r = 0; r < +N; r++) { L.step(loop); if ((r + 1) % (N / 8) === 0) curve.push(L.right(loop, tests)); } parentPort.postMessage({ seed, right: S.score(loop.map, tests), curve, n: Object.keys(loop.map.steps).length, s: (Date.now() - t0) / 1000 });
}
