// The map on public puzzles. It practises on the page's own puzzles only, then is tested, and nothing is learned from the test.
// node map.mjs <folder with babi/ and bbh/> <maps> <first seed> <puzzles a kind> <test|valid> [folder with llm.mjs, or -] [mark] [lessons] [passes] [save] [bAbI puzzles of each kind to practise]
import { isMainThread } from 'node:worker_threads'; import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs'; import { pool } from '../self-improving/pool.mjs'; import { answersOf, babi, bbh, judge, sample } from './puzzles.mjs';
export default async function run({ data, seed, n, split, llm, mark, lessons, passes, extra = 0 }) {
  const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, THINKING, PRACTICE, SHORT, FRESH, plain, newMap, solve, solveSteps, later, isRight, shuffled };')();
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons, unused: lessons });
  const used = new Set([...E.SHORT, ...E.FRESH].map(p => p.story.map(s => s[0]).join('\n') + '|' + p.ask)), all = [...babi(`${data}/babi/${split}.jsonl`, { used, mark }), ...bbh(data + '/bbh', { mark })], right = judge(E.plain, answersOf(all)), list = sample(all, Math.max(10, n), 7, n);
  /* extra: so many bAbI puzzles of each kind from the validation part are practised too, only kinds whose answer is always in the story. The map's own judge scores practice. */
  const pub = extra ? babi(`${data}/babi/valid.jsonl`, { used, mark }) : [], sayable = new Set(pub.map(p => p.kind).filter(k => pub.every(p => p.kind !== k || p.answerIn === 'in the story')));
  const tests = new Set(all.map(p => p.text + p.ask)), practice = sample(pub.filter(p => sayable.has(p.kind) && !tests.has(p.text + p.ask)), extra, 11).map(p => ({ id: 'p-' + p.id, family: 'public', story: p.story, ask: p.ask, answer: p.answer }));
  const map = E.newMap(seed), school = [...E.PRACTICE, ...E.SHORT, ...(lessons === 'on' ? E.THINKING.puzzles : []), ...practice]; let last = 0, asked = 0; const tools = llm;
  for (let i = 0; i < passes; i++) { last = 0; let pubRight = 0; for (const p of E.shuffled(school, seed, i)) { const th = tools ? await E.later(E.solveSteps(map, p, { help: true, helper: 'Qwen3-1.7B' }), tools.ask) : E.solve(map, p); last += E.isRight(th.first ?? th); if (p.family === 'public') pubRight += E.isRight(th.first ?? th); asked += (th.asks ?? []).reduce((a, x) => a + x.requests, 0); } if (tools) console.error('map', seed, 'pass', i + 1, 'right', (last / school.length).toFixed(2), 'public', pubRight, 'of', practice.length, 'asked so far', asked); }
  const out = [];
  for (const [i, p] of list.entries()) {
    map.puzzlesSeen = 1e5 + i; const q = { id: 'x-' + p.id, family: 'public', story: p.story, ask: p.ask, answer: p.answer, held: 'story' };
    const th = tools ? await E.later(E.solveSteps(map, q, { help: true, learning: false }), tools.ask) : E.solve(map, q, { learning: false }), asks = th.asks ?? [];
    out.push({ id: p.id, set: p.set, kind: p.kind, known: !!p.known, answerIn: p.answerIn, want: p.answer, said: th.answer, right: right(p, th.answer), requests: asks.reduce((a, x) => a + x.requests, 0), steps: th.lines.slice(p.story.length + 1).map(l => l.sentence) });
    if (tools && i % 10 === 0) console.error('map', seed, i, 'of', list.length, 'right', out.filter(x => x.right).length, JSON.stringify(tools.stats));
  }
  return { seed, practised: last / school.length, asked, out };
}
if (isMainThread && process.argv[1]?.endsWith('map.mjs')) {
  const [, , data, maps, first, n, split, llm = '-', mark = 'by verb', lessons = 'on', passes = 15, save, extra = 0] = process.argv, jobs = Array.from({ length: +maps }, (_, i) => ({ data, seed: +first + i, n: +n, split, llm: null, mark, lessons, passes: +passes, extra: +extra }));
  const res = llm === '-' ? await pool(import.meta.url, jobs) : await (async () => { const tools = await (await import(llm + '/llm.mjs')).llm(); return Promise.all(jobs.map(j => run({ ...j, llm: tools }))); })();
  if (save) writeFileSync(save, JSON.stringify(res));
  const pc = l => (100 * l.filter(r => r.right).length / l.length).toFixed(0).padStart(4), kinds = [...new Set(res[0].out.map(r => r.kind))]; console.log('practised', res.map(r => r.practised.toFixed(2)).join(' '));
  for (const k of kinds) { const l = res.flatMap(r => r.out.filter(x => x.kind === k)), said = l.filter(r => r.said !== null); console.log(k.padEnd(30), pc(l), 'right', pc(said.length ? said.map(r => ({ right: true })).concat(l.filter(r => r.said === null).map(() => ({ right: false }))) : [{ right: false }]), 'answered', 'per map', res.map(r => pc(r.out.filter(x => x.kind === k))).join('')); }
  process.exit(0);
}
