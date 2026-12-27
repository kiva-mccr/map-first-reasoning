// Lets the map name a happening again when it happens again, and say again what follows from it. Rules in again.md, written before the first score.
// node again.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles]
import { isMainThread } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { ASKED, BUSY, play } from './gate.mjs';

export const SIDES = {
  'no gate, practised quiet scenes': { busy: 1 }, 'gate as it was': { busy: BUSY, gate: 'about' },
  'other things held back': { busy: BUSY, gate: 'closely' }, 'and named again': { busy: BUSY, gate: 'closely', again: true }
};
/* The engine's own text with one more switch, SET.again. Off, nothing differs.
   A happening is named once for every time the story tells it. A fact is said again only if a happening named since then leads to it and something
   else was worked out in between: the ring is in the cellar, then in the barn, then in the cellar again. */
export function withAgain(src = read('src/engine.js')) {
  const edits = [
    ['if (have.has(lower(sentence))) continue;', "const anew = SET.again && (id === 'event' || sinceThen(id, by, took)); if (!anew && have.has(lower(sentence))) continue;"],
    ["if (T[id].makes === 'fact' && known.has(saysNew(id, by))) continue;", "if (!anew && T[id].makes === 'fact' && known.has(saysNew(id, by))) continue;"],
    ['let best = null;\n  for (const p of mem.patterns.values()) if (p.t === id', `let best = null;
  const sinceThen = (id, by, took) => { if (T[id].makes !== 'fact' || !took.every(l => l.kind === 'event')) return false; const says = saysNew(id, by), was = lines.findLast(l => l.kind === 'fact' && l.text === says)?.n, newest = Math.max(...took.map(l => l.n));
    return was !== undefined && newest > was && lines.some((l, i) => th.lines[i].template && l.kind === 'fact' && l.n > was && l.n < newest); };
  for (const p of mem.patterns.values()) if (p.t === id`]
  ];
  return edits.reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error('the memory no longer reads this way: ' + a); return s.replace(a, () => b); }, src);
}
export function load(again = false) { const E = new Function(withAgain() + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, isRight, shuffled, chance };')(); Object.assign(E.SET, { fill: 'memory', starter: 'all', again }); return E; }

export default function run(job) {
  const side = SIDES[job.side], E = load(!!side.again), solve = E.solve, twice = [0, 0], once = [0, 0];
  E.solve = (map, p, how) => { const th = solve(map, p, how); if (how.learning === false && p.id.startsWith(`test-${BUSY}-`)) { const c = new Set(p.story.map(l => l[0])).size < p.story.length ? twice : once; c[0] += E.isRight(th); c[1]++; } return th; };
  return { ...play(E, side, job), twice, once };
}
if (isMainThread && process.argv[1].endsWith('again.mjs')) {
  const [, , maps = 48, rounds = 12, first = 5900, puzzles = 7781] = process.argv.map((x, i) => i > 1 ? +x : x), names = Object.keys(SIDES); fresh(puzzles);
  const res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: maps }, (_, i) => ({ side, seed: first + i, rounds, puzzles })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1), last = names.length - 1;
  const gap = i => of(i).map(o => o['quiet scenes'] - o['busy scenes']), share = (i, k) => { const s = [0, 1].map(j => of(i).reduce((a, o) => a + o[k][j], 0)); return `${pc(s[0] / s[1])} of ${s[1]}`; };
  names.forEach((s, i) => { console.log(`\n${s}: ${mean(of(i).map(o => o.steps)).toFixed(1)} steps in a busy scene, ${pc(mean(of(i).map(o => o['no answer'])))} without an answer, busy is ${pc(mean(gap(i)))} ±${pc(margin(gap(i)))} below quiet`);
    for (const key of Object.keys(res[0]).slice(0, 5)) { const e = j => of(i).map((o, m) => o[key] - of(j)[m][key]); console.log(`  ${key}: ${pc(mean(of(i).map(o => o[key])))}` + names.slice(0, i).map((n, j) => `   ${pc(mean(e(j)))} ±${pc(margin(e(j)))} against "${n}"`).join('')); }
    console.log('  busy, each kind: ' + ASKED.map(x => `${x} ${pc(mean(of(i).map(o => o.kinds[x])))}`).join(', ')); console.log(`  busy, with a line said twice: ${share(i, 'twice')}, without: ${share(i, 'once')}`); });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/again-${first}.json`, import.meta.url), JSON.stringify(names.map((side, i) => ({ side, maps: of(i) })), (_, x) => typeof x === 'number' ? +x.toFixed(4) : x));
}
