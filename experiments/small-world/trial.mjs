// Does practice in a small world make a better thinker than the same amount of practice on puzzles? Rules in README.md, written before the first score.
// node trial.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles]
import { isMainThread } from 'node:worker_threads';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { load } from '../self-improving/dream.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { margin, mean, pool } from '../self-improving/pool.mjs';
import { KEPT_OUT, KINDS, scene, wonder } from './world.mjs';

const LIKE = ['nest', 'carry', 'drop', 'gifts', 'giver', 'cups'], CALM = 4;           // the kinds of puzzle the world has too; the mixed sides start after this many rounds
/* every: one thought in this many is from the source, 1 is all of them. all: nothing is kept out. */
export const SIDES = {
  'puzzles only': {}, 'more puzzles, one in four': { every: 4, from: 'pack' }, 'world, one in four': { every: 4, from: 'world' },
  'world, half': { every: 2, from: 'world' }, 'world only': { every: 1, from: 'world' }, 'world, one in four, nothing kept out': { every: 4, from: 'world', all: true }
};
/* New practice puzzles of the kinds the world has, from the pack's own script, so that "more of the same" has a side of its own. */
const more = seed => { fresh(seed); return JSON.parse(readFileSync(`${tmpdir()}/thought-map-fresh-${seed}/harder-puzzles-1.json`, 'utf8')).puzzles.filter(p => !p.held && LIKE.includes(p.family)); };

export function raise(E, side, { seed, rounds }) {
  const { every = 0, from, all } = SIDES[side], map = E.newMap(seed), rate = {}, did = {}; let n = 0, k = 0, extra = [];
  const rnd = () => E.chance(seed, 88, k++), allowed = KINDS.filter(x => all || !KEPT_OUT.includes(x));
  const next = () => {
    if (from === 'pack') { if (!extra.length) extra = E.shuffled(more(500 + seed % 40 + k++), seed, k); const p = extra.pop(); return { ...p, id: 'more-' + n, kind: p.family, table: [] }; }
    /* The map asks itself what it half knows: a kind it always or never gets right comes up less. */
    const worth = Object.fromEntries(allowed.map(x => { const r = rate[x] ?? .5; return [x, r * (1 - r) + .02]; })); let spot = rnd() * Object.values(worth).reduce((a, b) => a + b), want = allowed.find(x => (spot -= worth[x]) < 0) ?? allowed[0];
    for (;;) { const p = wonder(scene(rnd, { nested: want.includes(' ') }), x => x === want, rnd, 'world-' + n); if (p) return p; }
  };
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(E.PRACTICE, seed, r)) {
    n++; const q = every && (every === 1 || r >= CALM && n % every === 1) ? next() : p, th = E.solve(map, q, {});
    if (q !== p) { const ok = +E.isRight(th), d = did[q.kind] ??= [0, 0]; d[0]++; d[1] += ok; rate[q.kind] = .9 * (rate[q.kind] ?? .5) + .1 * ok; delete map.practice[q.id]; }
  }
  return { map, did };
}
export default function run({ side, seed, rounds, puzzles }) {
  const E = load(), { map, did } = raise(E, side, { seed, rounds }), far = fresh(puzzles); let k = 0;
  const test = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e6 + i; return +E.isRight(E.solve(c, p, { learning: false })); })); };
  const of = (held, like) => far.filter(p => p.held === held && (like === undefined || LIKE.includes(p.family) === like)), rnd = () => E.chance(puzzles, 89, k++);
  const seen = kind => { const l = []; while (l.length < 25) { const p = wonder(scene(rnd, { nested: kind.includes(' ') }), x => x === kind, rnd, 'test-' + l.length); if (p) l.push(p); } return l; };
  const world = Object.fromEntries(KINDS.map(x => [x, test(seen(x))])), plain = KINDS.filter(x => !KEPT_OUT.includes(x));
  return { practised: test(E.PRACTICE), story: test(of('story')), wording: test(of('wording')), 'like the world': mean([test(of('story', true)), test(of('wording', true))]), 'unlike the world': mean([test(of('story', false)), test(of('wording', false))]),
    mixCarry: test(far.filter(p => p.family === 'mixCarry')), mixLiar: test(far.filter(p => p.family === 'mixLiar')), mixGift: test(far.filter(p => p.family === 'mixGift')), 'in the world': mean(plain.map(x => world[x])), 'in the world, kept out': mean(KEPT_OUT.map(x => world[x])), world, did };
}
if (isMainThread && process.argv[1].endsWith('trial.mjs')) {
  const [, , maps = 24, rounds = 16, first = 5200, puzzles = 7731] = process.argv.map((x, i) => i > 1 ? +x : x), names = Object.keys(SIDES); fresh(puzzles); for (let s = 500; s < 500 + 40; s++) fresh(s);
  const res = await pool(import.meta.url, names.flatMap(side => Array.from({ length: maps }, (_, i) => ({ side, seed: first + i, rounds, puzzles })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1);
  names.forEach((s, i) => { console.log('\n' + s); for (const key of Object.keys(res[0]).filter(x => !['world', 'did'].includes(x))) { const e = of(i).map((o, m) => o[key] - of(0)[m][key]); console.log(`  ${key}: ${pc(mean(of(i).map(o => o[key])))}${i ? `  (${pc(mean(e))} ±${pc(margin(e))})` : ''}`); }
    console.log('  each kind in the world: ' + KINDS.map(x => `${x} ${pc(mean(of(i).map(o => o.world[x])))}`).join(', ')); });
  mkdirSync(new URL('results/', import.meta.url), { recursive: true }); writeFileSync(new URL(`results/trial-${first}.json`, import.meta.url), JSON.stringify(names.map((side, i) => ({ side, maps: of(i) })), (_, x) => typeof x === 'number' ? +x.toFixed(4) : x));
}
