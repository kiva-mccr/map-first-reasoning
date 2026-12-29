// The queue behind the page: what a plan may hold, one run of a test, and what the finished runs say.
import { average, shuffled } from '../mind.mjs'; import * as S from '../story.mjs'; import * as L from '../loop.mjs'; import * as I from '../improver.mjs';
const IMPROVERS = ['learned', 'self', 'random'], side = (name, set) => ({ name, improver: 'learned', wide: 16, blocks: false, patient: false, ...set });
/* A test: one question, two or more setups, the same puzzles for each. part: 0 and 1 are ten kinds each, 2 is all twenty. restarts: a blank map each time, the improver keeps what it learned,
   and the two halves of the kinds take turns. minutes: a rough guess for one run, used until real ones are in. */
export const FIRST = { plan: 'map-improves-map', tests: [
  { ask: 'Does changing its own thinking help when it already has 16 thoughts at once?', part: 0, rounds: 60, restarts: 6, runs: 12, sides: [side('Only learns', { minutes: 2.7 }), side('Also changes itself', { improver: 'self', minutes: 2.7 })] },
  { ask: 'Are 48 thoughts at once better than 16?', part: 2, rounds: 200, restarts: 1, runs: 12, sides: [side('16 at once', { minutes: 5 }), side('48 at once', { wide: 48, minutes: 5.2 })] },
  { ask: 'Do blocks and patience help with 16 thoughts at once?', part: 2, rounds: 200, restarts: 1, runs: 12, sides: [side('Neither', { minutes: 5 }), side('Both', { blocks: true, patient: true, minutes: 5 })] }
] };
const whole = (v, low, high, what) => { if (!Number.isInteger(v) || v < low || v > high) throw new Error(`${what} has to be a whole number from ${low} to ${high}.`); return v; };
export function readPlan(text) {
  let p; try { p = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('This is not a plan. Copy it whole, from the first { to the last }.'); }
  if (p?.plan !== 'map-improves-map' || !Array.isArray(p.tests) || !p.tests.length) throw new Error('This is not a plan for this page.');
  return { plan: p.plan, tests: p.tests.map(t => {
    if (!t.ask || !Array.isArray(t.sides) || !t.sides.length) throw new Error('Every test needs a question and at least one setup.');
    const restarts = whole(t.restarts ?? 1, 1, 20, 'restarts'); if (restarts > 1 && restarts < 4) throw new Error('restarts has to be 1, or 4 and more.');
    return { ask: String(t.ask), part: whole(t.part ?? 2, 0, 2, 'part'), rounds: whole(t.rounds ?? 200, 10, 5000, 'rounds'), restarts, runs: whole(t.runs ?? 8, 1, 100, 'runs'), sides: t.sides.map(s => { if (!IMPROVERS.includes(s.improver ?? 'learned')) throw new Error(`The improver has to be one of ${IMPROVERS.join(', ')}.`); return { name: String(s.name ?? 'This setup'), improver: s.improver ?? 'learned', wide: whole(s.wide ?? 16, 1, 256, 'wide'), blocks: !!s.blocks, patient: !!s.patient, minutes: +s.minutes > 0 ? +s.minutes : ((t.rounds ?? 200) * restarts * ((t.part ?? 2) === 2 && restarts === 1 ? 5 : 1.5)) / 200 }; }) };
  }) };
}
/* What a run depends on. Setups that are the same in two tests are run only once. */
export const keyOf = (t, s, seed) => [s.improver, s.wide, +s.blocks, +s.patient, t.restarts > 1 ? 'x' : t.part, t.rounds, t.restarts, seed].join('|');
/* All runs in the order they are taken: test after test, and in a test one of each setup before the next, so that a queue stopped early can still be read. */
export function runsOf(plan) { const out = new Map(); for (const t of plan.tests) for (let seed = 1; seed <= t.runs; seed++) for (const s of t.sides) { const key = keyOf(t, s, seed); if (!out.has(key)) out.set(key, { key, seed, side: s, part: t.part, rounds: t.rounds, restarts: t.restarts }); } return [...out.values()]; }

/* One run, in a worker of its own. */
export function run(data, r, tell) {
  Object.assign(I.HOW, { WIDE: r.side.wide, BLOCKS: r.side.blocks, PATIENT: r.side.patient ? 40 : 0 }); S.CACHE.most = 4e5; const t0 = Date.now(), all = r.rounds * r.restarts, curves = [], beyond = []; let me = null, loop, work = 0, done = 0;
  for (let life = 0; life < r.restarts; life++) {
    const seed = r.seed + 1000 * life, tasks = data.parts[r.restarts > 1 ? (r.seed + life) % 2 : r.part], of = role => data.puzzles.filter(p => tasks.includes(p.task) && (role === 'test') === (p.role === 'test')), tests = of('test'), mine = tasks.flatMap(k => shuffled(of('practice').filter(p => p.task === k), seed, k));
    loop = L.newLoop({ seed, side: r.side.improver, me, pool: mine.filter((_, i) => i % 3 === 0), gate: mine.filter((_, i) => i % 3) }); const curve = [0], every = r.rounds / 10;
    for (let i = 1; i <= r.rounds; i++) { L.step(loop); done++; if (Math.floor(i / every) > Math.floor((i - 1) / every)) curve.push(+L.right(loop, tests).toFixed(4)); if (i % 5 === 0) tell({ is: 'progress', key: r.key, share: done / all, right: curve.at(-1) }); }
    curves.push(curve); beyond.push(+average(S.worth(loop.map, tests, S.usualOf(tests))).toFixed(4)); work += loop.work; me = L.copyOf(loop.me);
  }
  tell({ is: 'finished', key: r.key, result: { key: r.key, seed: r.seed, side: r.side, rounds: r.rounds, restarts: r.restarts, part: r.part, curves, beyond, work, ms: Date.now() - t0, steps: Object.values(loop.map.steps).map(S.asSentence), recipes: loop.me.recipes?.map(I.sayRecipe) ?? [] } });
}

const spread = l => { const m = average(l); return l.length > 1 ? Math.sqrt(l.reduce((a, v) => a + (v - m) ** 2, 0) / (l.length - 1) / l.length) : null; };
/* What one run is worth: right at the end, or with restarts the average over the last two of them, because a better improver gets there sooner. */
const last2 = r => average(r.curves.slice(-2).map(average)), first2 = r => average(r.curves.slice(0, 2).map(average));
export const mainOf = r => r.restarts > 1 ? last2(r) : r.curves[0].at(-1);
export function readTest(t, results) {
  const got = t.sides.map(s => Array.from({ length: t.runs }, (_, i) => results[keyOf(t, s, i + 1)] ?? null)), rows = t.sides.map((s, i) => { const l = got[i].filter(Boolean), v = l.map(mainOf); return { name: s.name, done: l.length, of: t.runs, main: l.length ? average(v) : null, sure: spread(v), beyond: l.length ? average(l.map(r => r.beyond.at(-1))) : null, gain: l.length && t.restarts > 1 ? average(l.map(r => last2(r) - first2(r))) : null, gainSure: spread(l.map(r => last2(r) - first2(r))), minutes: l.length ? average(l.map(r => r.ms)) / 6e4 : null, curve: l.length ? l[0].curves.at(-1).map((_, k) => average(l.map(r => average(r.curves.map(c => c[k]))))) : null }; });
  /* The same seed has the same puzzles in every setup, so setups are compared run by run. */
  const says = t.sides.slice(1).map((s, j) => { const d = got[0].map((a, i) => a && got[j + 1][i] ? mainOf(got[j + 1][i]) - mainOf(a) : null).filter(x => x !== null), m = d.length ? average(d) : 0, e = spread(d); return { name: s.name, than: t.sides[0].name, pairs: d.length, diff: m, sure: e, verdict: d.length < 4 ? 'too early' : Math.abs(m) > 2 * e ? (m > 0 ? 'better' : 'worse') : 'no clear difference' }; });
  return { ask: t.ask, restarts: t.restarts, rows, says };
}
