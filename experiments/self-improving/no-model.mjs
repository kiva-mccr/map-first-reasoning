// How far does the thinking map get when its blanks are filled from remembered examples instead of prepared answers?
import { writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { engine } from './engine.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';
const PASSES = 15, engines = {};
export const sets = E => ({ practised: E.HARDER, ...Object.fromEntries([['new stories', 'story'], ['new wording', 'wording'], ['mixes', 'mix']].map(([n, k]) => [n, fresh().filter(p => p.held === k)])), bAbI: [...E.SHORT, ...E.FRESH].filter(p => /babi/.test(p.id)) });
export default ({ fill, local, seed }) => {
  const E = engines[fill + local] ??= (E => { if (fill === 'memory') E.useMemory(E.teach(E.newMemory(), E.PRACTICE.flatMap(E.examplesFrom))); return E; })(engine({ fill, local }));
  const map = E.newMap(seed); for (let i = 0; i < PASSES; i++) E.runPass(map, E.PRACTICE);
  const r = {}; for (const [n, l] of Object.entries(sets(E))) { const ths = l.map(p => E.solve(map, p, { learning: false })); r[n] = E.average(ths.map(th => +E.isRight(th))); r[n + ' none'] = E.average(ths.map(th => +(th.answer === null))); }
  return r;
};
if (isMainThread && process.argv[1].endsWith('no-model.mjs')) {
  const maps = +(process.argv[2] ?? 12), sides = [['table', false], ['memory', false], ['table', true], ['memory', true]], t0 = Date.now();
  const jobs = sides.flatMap(([fill, local]) => Array.from({ length: maps }, (_, i) => ({ fill, local, seed: 500 + i }))), out = await pool(import.meta.url, jobs);
  const table = sides.map(([fill, local]) => { const mine = out.filter((_, i) => jobs[i].fill === fill && jobs[i].local === local); return { fill, local, ...Object.fromEntries(Object.keys(mine[0]).map(k => [k, `${(100 * mean(mine.map(r => r[k]))).toFixed(0)} ±${(100 * margin(mine.map(r => r[k]))).toFixed(0)}`])) }; });
  console.table(table); console.log(maps, 'maps', ((Date.now() - t0) / 1000).toFixed(0), 's'); writeFileSync(new URL('results/no-model.json', import.meta.url), JSON.stringify({ maps, passes: PASSES, table }, null, 1));
}
