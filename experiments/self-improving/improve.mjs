// Does a map that proposes fixes beat random fixes, and does it get better when it may also change itself?
import { writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { engine } from './engine.mjs';
import { fresh } from './fresh.mjs';
import { learnFrom, newImprover, propose, proposeSelf, say } from './improver.mjs';
import { pool, mean, margin } from './pool.mjs';

/* The judge. It stands outside everything the improver can change: it alone sees right answers, and it alone decides. */
const RELEARN = 3;
function judge(E) {
  const score = (map, list, from, draws, fixes = map.fixes) => { const was = map.fixes, at = map.puzzlesSeen; map.fixes = fixes; const out = []; for (let d = 0; d < draws; d++) list.forEach((p, i) => { map.puzzlesSeen = from + d * 1000 + i; out.push(+E.isRight(E.solve(map, p, { learning: false }))); }); map.fixes = was; map.puzzlesSeen = at; return out; };
  /* Same puzzles, same luck, with and without. */
  const compare = (a, b) => { const up = b.filter((x, i) => x > a[i]).length, down = b.filter((x, i) => x < a[i]).length; return { gain: (up - down) / a.length, z: (up - down) / Math.sqrt(up + down || 1) }; };
  /* The map with these fixes after it has practised its old puzzles a little more, so that it can get used to the change. */
  const settle = (map, fixes, practise) => { const m = structuredClone({ ...map, templates: [] }); m.fixes = fixes; for (let i = 0; i < RELEARN; i++) E.runPass(m, practise); return m; };
  return { score, compare, settle };
}
/* One map in the improver's care: raise it, then let the improver try fixes on it. */
function care(E, im, side, seed, rounds, held) {
  let n = 0; const rnd = () => E.chance(seed, 4242, n++);
  /* Kinds of puzzle are dealt out: some to practise, some where the improver sees mistakes, some only for the judge. */
  const kinds = E.shuffled([...new Set(E.HARDER.map(p => p.family))], seed, 5), of = l => E.HARDER.filter(p => l.includes(p.family)), known0 = kinds.slice(0, 7), practise = [...E.OLD, ...of(known0)], look = of(kinds.slice(7, 10)), gate = of(kinds.slice(10));
  const sets = { practised: of(known0), 'new stories': held.filter(p => p.held !== 'mix' && known0.includes(p.family)), 'new kinds': held.filter(p => p.held !== 'mix' && !known0.includes(p.family)), mixes: held.filter(p => p.held === 'mix') };
  let map = raised.get(seed); if (!map) { map = E.newMap(seed); for (let i = 0; i < 12; i++) E.runPass(map, practise); map.fixes = []; raised.set(seed, map); }
  const J = judge(E), test = m => Object.fromEntries(Object.entries(sets).map(([k, l]) => [k, mean(J.score(m, l, 9e6, 2))]));
  const watch = () => look.map((p, i) => { const at = map.puzzlesSeen; map.puzzlesSeen = 5e6 + n + i; const th = E.solve(map, p, { learning: false }); map.puzzlesSeen = at; return { steps: th.hops.map(h => h.link.split('>')[1]), words: E.askWords(p), right: E.isRight(th) }; });
  /* A quick look first. If the fix seems to help on the judge's own kinds, both maps practise a little more and are compared again there, with
     fresh luck, and on everything they had practised. "plain" is the map as it is, given the same extra practice. */
  let plain = null; const weigh = (next, r, need) => {
    const one = J.compare(J.score(map, gate, 1e6 + r * 1e4, 2), J.score(map, gate, 1e6 + r * 1e4, 2, next)); if (one.z < need) return null;
    plain ??= J.settle(map, map.fixes, practise); const m = J.settle(map, next, practise), two = J.compare(J.score(plain, gate, 3e6 + r * 1e4, 4), J.score(m, gate, 3e6 + r * 1e4, 4)), old = J.compare(J.score(plain, practise, 7e6, 1), J.score(m, practise, 7e6, 1));
    return two.z >= need + .5 && old.gain > -.03 ? { m, gain: two.gain } : null;
  };
  const start = test(map), known = new Set(), past = [], log = [], curve = []; let kept = 0, seen = watch();
  if (side === 'practice') map = J.settle(J.settle(map, [], practise), [], practise);
  else if (side === 'hand') map = J.settle(map, [{ step: 'answer', when: 'unused', of: null, change: 'hold it back' }], practise);
  else for (let r = 0; r < rounds; r++) {
    const got = propose(E, im, seen, known, rnd, { learned: side !== 'random' }); if (!got) break;
    const won = weigh([...map.fixes, got.fix], r, 1), ok = !!won;
    if (ok) { map = won.m; plain = null; kept++; log.push(`${r}: ${say(got.fix)} (+${(100 * won.gain).toFixed(0)})`); seen = watch(); }
    past.push({ path: got.path, kept: ok, gain: ok ? won.gain : 0 }); if (side !== 'random') learnFrom(im, got.path, ok);
    if (r % 5 === 4) curve.push(past.reduce((a, p) => a + p.gain, 0));
    /* An older fix may have become useless or harmful: take one out and see. */
    if (r % 12 === 11 && map.fixes.length) { const i = Math.floor(rnd() * map.fixes.length), c = weigh(map.fixes.filter((_, j) => j !== i), r + 5e2, 1); if (c) { log.push(`${r}: undone: ${say(map.fixes[i])}`); map = c.m; plain = null; } }
  }
  return { seed, start, end: test(map), kept, earned: past.reduce((a, p) => a + p.gain, 0), curve, log, past };
}
const raised = new Map();
/* The improver goes from map to map and keeps what it learned. With "self" it may also propose a sentence about itself. Then the version
   with the change and the version without look after the same next map, and the one that earned more goes on. Old versions are kept. */
export default function run({ side, chain, maps, rounds }) {
  const E = engine({ fill: 'memory' }), held = fresh(5551), out = [], notes = []; E.useMemory(E.teach(E.newMemory(), E.PRACTICE.flatMap(E.examplesFrom)));
  let im = newImprover(), n = 0; const past = [], selfKnown = new Set(), rnd = () => E.chance(chain, 777, n++); let changes = 0, held2 = 0;
  for (let i = 0; i < maps; i++) {
    const seed = 2000 + chain * 100 + i, s = side === 'self' && i ? proposeSelf(E, im, past.slice(-90), selfKnown, rnd) : null, other = s ? { ...structuredClone(im), fixes: [...im.fixes, s.fix] } : null;
    const a = care(E, im, side, seed, rounds, held); raised.set(seed, raised.get(seed)); out.push(a);
    if (other) { changes++; const b = care(E, other, side, seed, rounds, held); notes.push(`map ${i}: ${say(s.fix)}: ${b.earned > a.earned ? 'kept' : 'refused'} (${a.earned.toFixed(2)} without, ${b.earned.toFixed(2)} with)`); if (b.earned > a.earned) { other.versions = [...im.versions, im.fixes]; im = other; held2++; past.push(...b.past); } else past.push(...a.past); } else past.push(...a.past);
    raised.delete(seed);
  }
  out.forEach(o => { delete o.past; }); return { out, notes, changes, kept: held2, links: im.links };
}
if (isMainThread && process.argv[1].endsWith('improve.mjs')) {
  const chains = +(process.argv[2] ?? 4), maps = +(process.argv[3] ?? 6), rounds = +(process.argv[4] ?? 30), sides = ['self', 'learned', 'random', 'hand', 'practice'], jobs = sides.flatMap(side => Array.from({ length: chains }, (_, chain) => ({ side, chain, maps, rounds }))), t0 = Date.now();
  const res = await pool(import.meta.url, jobs), pc = a => `${(100 * mean(a)).toFixed(1)} ±${(100 * margin(a)).toFixed(1)}`, at = i => res.slice(i * chains, (i + 1) * chains), keys = Object.keys(res[0].out[0].start);
  console.log('\t' + keys.join('\t') + '\tfixes kept'); console.log('start\t' + keys.map(k => pc(at(0).flatMap(c => c.out.map(o => o.start[k])))).join('\t'));
  sides.forEach((s, i) => { const all = at(i).flatMap(c => c.out); console.log(s + '\t' + keys.map(k => pc(all.map(o => o.end[k] - o.start[k]))).join('\t') + '\t' + mean(all.map(o => o.kept)).toFixed(1)); });
  console.log('gain on the judge\'s puzzles, by map number'); sides.slice(0, 3).forEach((s, i) => console.log(s, Array.from({ length: maps }, (_, m) => (100 * mean(at(i).map(c => c.out[m].earned))).toFixed(0)).join(' '), '| within a map, every 5 tries', Array.from({ length: rounds / 5 }, (_, c) => (100 * mean(at(i).flatMap(x => x.out.slice(1).map(o => o.curve[c] ?? o.earned)))).toFixed(0)).join(' ')));
  console.log(at(0).flatMap(c => c.notes).join('\n')); console.log(at(1)[0].out.slice(-2).map(o => o.log.join('\n')).join('\n--\n'));
  writeFileSync(new URL('results/improve.json', import.meta.url), JSON.stringify({ chains, maps, rounds, sides: sides.map((s, i) => ({ side: s, chains: at(i) })) }, null, 1)); console.log(((Date.now() - t0) / 1000).toFixed(0), 's');
}
