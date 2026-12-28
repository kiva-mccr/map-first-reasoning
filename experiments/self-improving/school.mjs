// School: before practice the model writes worked examples for a fresh map. Then the map practises, asks when stuck, and is tested alone.
// node school.mjs pretend <maps> <rounds> [share wrong], or node school.mjs <folder with llm.mjs> <first seed> <maps> <rounds>
// A lesson is any sentence the model wrote on the way through two practice puzzles of each kind of question. Nobody tells it what is right.
// "agreed" keeps only the shapes that came out of both puzzles. All lessons are on trial, as ever.
import { engineText } from '../engine-2.16.mjs';
import { writeFileSync } from 'node:fs';
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from './fresh.mjs';
import { HARD } from './order.mjs';
import { mean, margin } from './pool.mjs';
const src = engineText().replace(' memoryOf, newMemory,', ' sourcesOf, shapeOf, namesIn, fitsLines, memoryOf, newMemory,');
const load = () => new Function(src + '\nreturn { SET, MEM, T, TO, PRACTICE, newMap, solve, solveSteps, later, isRight, shuffled, chance, hash, lower, startThread, place, hasSource, needsMet, fits };')();
const SIDES = (process.env.SIDES ?? 'small start;school;school, agreed;school, agreed, trusted;school of 4, agreed, trusted;our examples').split(';');

/* Walks through one puzzle: every step that fits is asked for, until nothing new comes. */
export async function walk(E, map, p, ask, how) {
  const { MEM } = E, th = E.startThread(p), mem = MEM.memoryOf(map); th.at = 0; let calls = 0; const out = [];
  for (let round = 0; round < 4 && th.lines.length < 16; round++) {
    let any = false;
    for (const id of E.TO) {
      const t = E.T[id]; if (MEM.MADE_UP.has(id) || id === 'answer' || !E.fits(t, p) || !E.needsMet(t, th.lines) || !E.hasSource(t, th.lines) || th.lines.length > 15) continue;
      th.asks = []; th.gaveUp = new Set(); const r = await E.later(MEM.askModel(mem, t, th, how), ask); calls += th.asks[0].requests; if (!r || th.lines.some(l => E.lower(l.sentence) === E.lower(r.sentence))) continue;
      E.place(th, t, r, {}); th.done = false; any = true;
    }
    if (!any) break;
  }
  const t = E.T.answer; if (E.hasSource(t, th.lines) && E.needsMet(t, th.lines)) { th.asks = []; const r = await E.later(MEM.askModel(mem, t, th, how), ask); calls++; if (r) E.place(th, t, r, {}); }
  const lines = MEM.seenLines(th.lines);
  for (const l of th.lines) if (l.asked) { const by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words])), from = MEM.sourcesOf(l.template, by, lines.slice(0, l.n - 1)); if (from) out.push({ t: l.template, by, from, ask: MEM.shapeOf(p), names: MEM.namesIn(p), puzzle: p.id, trial: true }); }
  return { lessons: out, calls };
}
export async function one({ side, seed, rounds, teacher, ask, log = () => {} }) {
  const E = load(), { MEM } = E, map = E.newMap(seed), kinds = [...new Set(E.PRACTICE.map(p => p.family))], list = kinds.flatMap(k => E.PRACTICE.filter(p => p.family === k).slice(0, 5)), far = fresh(5551).filter(p => p.held !== 'mix' && kinds.includes(p.family)), how = { help: true, teacher }, note = {};
  Object.assign(E.SET, { fill: 'memory', starter: side === 'our examples' ? 'all' : 'easy', notes: 'on', askWhen: 'stuck', askMore: 'on' }); const mem = MEM.memoryOf(map); let calls = 0;
  if (side.startsWith('school')) {
    const lessons = []; for (const k of kinds) for (const p of list.filter(p => p.family === k).slice(0, side.includes('of 4') ? 4 : 2)) { const w = await walk(E, map, p, ask, how); calls += w.calls; lessons.push(...w.lessons.map(x => ({ ...x, kind: k }))); }
    const truth = new Map(E.PRACTICE.map(p => [p.id, new Set(MEM.examplesFrom(p).map(x => MEM.low(MEM.put(E.T[x.t].text, x.by))))])), right = x => truth.get(x.puzzle).has(MEM.low(MEM.put(E.T[x.t].text, x.by)));
    /* Agreed: a pattern drawn from the lesson also gives what the model wrote for the other puzzle of that kind. */
    E.SET.starter = 'none'; const agrees = x => { const mm = MEM.newMemory(); MEM.teach(mm, [{ ...x }]); return lessons.some(y => y !== x && y.t === x.t && y.puzzle !== x.puzzle && [...mm.patterns.values()].some(q => MEM.fitsLines(q, y.from, y.ask).some(h => Object.keys(y.by).every(b => MEM.low(h.by[b] ?? '') === MEM.low(y.by[b]))))); };
    const keep = side === 'school' ? lessons : lessons.filter(agrees).map(x => ({ ...x, trial: !side.includes('trusted') })); E.SET.starter = 'easy';
    Object.assign(note, { teaching: calls, lessons: lessons.length, 'lessons right': mean(lessons.map(x => +right(x))), kept: keep.length, 'kept right': keep.length ? mean(keep.map(x => +right(x))) : 0 }); MEM.teach(mem, keep); delete mem.useless;
  }
  const rows = [], score = l => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e5 + i; return +E.isRight(E.solve(c, p, { learning: false })); })); };
  for (let r = 1; r <= rounds; r++) { for (const p of E.shuffled(list, seed, r)) { const t = await E.later(E.solveSteps(map, p, how), ask); calls += t.asks.reduce((a, x) => a + x.requests, 0); }
    rows.push({ round: r, calls, practised: score(list), never: score(far), 'never, hard five': score(far.filter(p => HARD.includes(p.family))) }); log({ seed, side, ...rows.at(-1), ...(r === 1 ? note : {}) }); }
  return { side, seed, note, rows };
}
if (process.argv[1].endsWith('school.mjs')) {
  const [, , folder, a, b, c = '.3'] = process.argv, real = folder !== 'pretend', all = [], maps = real ? +b : +a, rounds = real ? +c : +b, first = real ? +a : 800, model = real ? await (await import(folder + '/llm.mjs')).llm(4, 'school') : null, t0 = Date.now();
  for (let s = first; s < first + maps; s++) for (const side of SIDES) all.push(await one({ side, seed: s, rounds, ask: model?.ask, teacher: real ? undefined : standIn(load(), +c), log: real ? r => console.log(JSON.stringify(r), model.stats.calls, 'made,', Math.round((Date.now() - t0) / 1000), 's') : undefined }));
  for (const side of SIDES) { const l = all.filter(o => o.side === side); console.log('\n' + side, Object.keys(l[0].note).map(k => `${k} ${mean(l.map(o => o.note[k])).toFixed(2)}`).join('  ')); l[0].rows.forEach((_, r) => console.log(Object.keys(l[0].rows[r]).map(k => `${k} ${mean(l.map(o => o.rows[r][k])).toFixed(['round', 'calls'].includes(k) ? 0 : 2)}`).join('  '))); if (maps > 1 && all.some(x => x.side === SIDES[0])) { const d = l.map(o => o.rows.at(-1).never - all.find(x => x.seed === o.seed && x.side === SIDES[0]).rows.at(-1).never); console.log(`never practised against small start ${(100 * mean(d)).toFixed(1)} ±${(100 * margin(d)).toFixed(1)}`); } }
  writeFileSync(new URL(`results/school-${real ? 'real' : 'pretend'}.json`, import.meta.url), JSON.stringify(all, null, 1)); process.exit(0);
}
