// Whole puzzles never practised, their stories said in new wordings. The memory knows the practice stories. No language model.
// node whole.mjs prepare   puts every new line into the closest known wording, once, and keeps that in results/stories.json
// node whole.mjs 12        right answers of 12 maps: stories as written, reworded, and reworded but matched by meaning
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { isMainThread } from 'node:worker_threads';
import { E, KNOWN } from './lines.mjs'; import { fresh } from '../self-improving/fresh.mjs'; import { pool, mean, margin } from '../self-improving/pool.mjs';
import { reword } from './wordings.mjs'; import { candidates, reads } from './shapes.mjs';
export const BAR = .451, KEEP = new URL('results/stories.json', import.meta.url), BEST = 'MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33';
/* The story with each unfamiliar line put into the closest known wording, or left as it is. */
export async function match(lines, score, bar = BAR, log) {
  const out = []; for (const l of lines) { if (reads(KNOWN, l, lines)) { out.push(l); continue; } const os = candidates(KNOWN, l, lines), s = await score(os.map(o => [l, o.text])), i = s.indexOf(Math.max(...s)); out.push(os.length && s[i] >= bar ? os[i].text : l); log?.({ line: l, said: out.at(-1) }); }
  return out;
}
export const say = (p, lines, mark) => ({ ...p, id: p.id + mark, story: p.story.map(([, k], i) => [lines[i], k]) }), lines = p => p.story.map(([s]) => s);
export const puzzles = () => [9091226, 9091227].flatMap((seed, i) => fresh(seed).filter(p => p.held !== 'wording').map(p => i ? { ...p, id: p.id + '-b' } : p));
export const practice = () => E.HARDER.filter(p => ['carry', 'drop', 'gifts', 'most', 'next', 'kinds'].includes(p.family));   // for lifeline.mjs
if (isMainThread && process.argv[2] === 'prepare') {
  const { follows } = await import('./scorers.mjs'), score = await follows(BEST), out = {}, tally = { right: 0, wrong: 0, left: 0 }, t0 = Date.now(); let n = 0;
  for (const p of [...puzzles(), ...practice()]) { const was = lines(p), now = was.map((l, i) => reword(l, 'test', E.SET && ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648))?.text ?? l), then = await match(now, score); out[p.id] = { now, then }; was.forEach((l, i) => { if (now[i] !== l) tally[then[i] === l ? 'right' : then[i] === now[i] ? 'left' : 'wrong']++; }); }
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(KEEP, JSON.stringify(out)); console.log(Object.keys(out).length, 'puzzles', tally, 'all lines right in', puzzles().filter(p => lines(p).every((l, i) => l === out[p.id].then[i])).length, Date.now() - t0, 'ms');
}
export default ({ seed, hormone }) => {
  Object.assign(E.SET, { fill: 'memory', hormone }); const map = E.newMap(seed), kept = JSON.parse(readFileSync(KEEP)); E.MEM.teach(E.MEM.memoryOf(map), E.PRACTICE.flatMap(E.MEM.examplesFrom));
  for (let i = 0; i < 15; i++) E.runPass(map, E.PRACTICE);
  const run = (k, f) => { const th = puzzles().filter(p => (p.held === 'mix') === (k === 'mixes')).map(p => E.solve(map, f(p), { learning: false })); return { right: mean(th.map(t => +E.isRight(t))), stuck: mean(th.map(t => +(t.answer === null))) }; }, r = {};
  for (const k of ['stories', 'mixes']) for (const [n, f] of [['as written', p => p], ['reworded', p => say(p, kept[p.id].now, '-now')], ['matched', p => say(p, kept[p.id].then, '-then')]]) r[k + ', ' + n] = run(k, f);
  return r;
};
if (isMainThread && +process.argv[2]) { const n = +process.argv[2];
  for (const hormone of ['off', 'new']) { const out = await pool(import.meta.url, Array.from({ length: n }, (_, i) => ({ seed: 700 + i, hormone }))); console.log('hormones', hormone); console.table(Object.fromEntries(Object.keys(out[0]).map(k => [k, { right: `${(100 * mean(out.map(o => o[k].right))).toFixed(0)} ±${(100 * margin(out.map(o => o[k].right))).toFixed(0)}`, 'no answer': (100 * mean(out.map(o => o[k].stuck))).toFixed(0) }]))); } }
