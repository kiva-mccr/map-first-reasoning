// The loop behind the page. It runs in a worker, so the page stays smooth; where a page may not start one, it runs beside the page instead.
import { average, chance, pull } from '../mind.mjs'; import * as S from '../story.mjs'; import * as L from '../loop.mjs'; import * as I from '../improver.mjs';
import { buildAlong, splitting } from '../../split-and-meet/along.mjs'; import { isOn, linesOf, puzzleWith, tried, waysOf } from './split.mjs';
let data, loop, part = 0, curve = [], turn = 0, shown = -1;
const of = (role, tasks) => data.puzzles.filter(p => p.role === role && tasks.includes(p.task)), tasks = () => data.parts[part];
const fresh = (seed, side, me, builder) => { loop = L.newLoop({ seed, side, me, pool: of('pool', tasks()), gate: of('gate', tasks()) }); if (builder) loop.builder = builder; curve = [0]; };
const tests = () => of('test', tasks());
const guess = {};
const kindsRight = () => { const t = tests(), r = S.score(loop.map, t); curve[loop.round] = average(r); return tasks().map(k => ({ name: data.names[k], ask: t.find(p => p.task === k).ask, right: average(r.filter((_, i) => t[i].task === k)), guess: (guess[k] ??= bestGuess(k)) })); };
/* What always giving the best single answer to each form of question would get. */
const bestGuess = k => { const by = Map.groupBy([...of('pool', [k]), ...of('gate', [k])], S.kindOf), say = new Map([...by].map(([f, l]) => [f, [...Map.groupBy(l, p => p.answer.toLowerCase())].sort((a, b) => b[1].length - a[1].length)[0][0]])), t = of('test', [k]); return average(t.map(p => +(say.get(S.kindOf(p)) === p.answer.toLowerCase()))); };
const steps = () => Object.values(loop.map.steps).map(s => { const [wins, uses] = loop.map.signs['any>' + s.id] ?? [0, 0]; return { id: s.id, says: S.asSentence(s), wins, uses }; }).reverse();
const moves = () => { const all = [...I.MOVES.map(m => ({ id: m.id, name: m.name })), ...(loop.me.recipes ?? []).map(r => ({ id: r.id, name: `Recipe ${r.no}`, recipe: r.moves }))], ids = new Set(['start', ...all.map(m => m.id)]); return { all, links: Object.entries(loop.me.links).filter(([k]) => k.includes('>') && !k.includes(' : ')).map(([k, l]) => { const [a, b] = k.split('>'); return { a, b, pull: pull(loop.me, k), uses: l.uses, wins: l.wins }; }).filter(l => ids.has(l.a) && ids.has(l.b) && l.uses > 0) }; };
const trial = () => (loop.map.trial ?? []).map(x => ({ says: S.asSentence(x.step), left: Math.max(0, I.HOW.PATIENT - (loop.round - x.since)) })).reverse();
const state = () => ({ is: 'state', round: loop.round, side: loop.side, seed: loop.seed, part, wide: I.HOW.WIDE, blocks: I.HOW.BLOCKS, patient: I.HOW.PATIENT > 0, split: isOn(), ways: waysOf(loop.map), kinds: kindsRight(), curve, steps: steps(), waiting: trial(), moves: moves(), recipes: (loop.me.recipes ?? []).map(r => ({ no: r.no, says: I.sayRecipe(r) })), selfTries: loop.me.thoughts?.length ?? 0, done: !loop.groups.length });
const thought = (p, own, play) => { loop.map.seen++; const th = S.think(loop.map, p, { learning: false }), n = p.story.length + 1; return { is: 'thought', own, play, story: p.story, ask: p.ask, want: p.answer || null, said: th.answer === null ? null : th.answer, right: p.answer ? S.isRight(th) : null, lines: th.lines.slice(n).map((l, i) => ({ n: l.n, says: S.show(l.sentence), answer: l.kind === 'answer', from: l.from, asks: (l.selves ?? []).map(s => ({ ask: s.ask, said: s.text })), ...(l.tell ? { split: linesOf(l.tell(), p), way: l.step } : { by: S.asSentence(loop.map.steps[l.step]) }) })) }; };
const saved = () => { const s = JSON.parse(L.save(loop)); return { ...s, how: { ...s.how, SPLIT: isOn() }, ...(loop.builder && { builder: loop.builder }), part, curve }; };
export function handle(m) {
  if (m.is === 'load') { Object.assign(I.HOW, { WIDE: 16, BLOCKS: false, PATIENT: 0 }); splitting(false); data = m.data; fresh(m.seed ?? 1, 'learned', null); return [state()]; }
  if (m.is === 'new') { part = m.part ?? 0; fresh(m.seed, m.side, null); return [state()]; }
  if (m.is === 'switch') { Object.assign(I.HOW, { WIDE: m.wide, BLOCKS: m.blocks, PATIENT: m.patient ? 40 : 0 }); if (!m.patient && loop) loop.map.trial = []; if (!!m.split === isOn()) return []; splitting(!!m.split); loop.groups = I.groupsOf(loop.map, loop.pool); return [state()]; }
  if (m.is === 'blank') { const me = L.copyOf(loop.me); part = m.part; fresh(loop.seed, loop.side, me, loop.builder); return [state()]; }
  if (m.is === 'think') { const l = tests(); if (m.own) return [thought(m.own, true, true)]; if (!m.again || !(shown >= 0)) shown = Math.floor(chance(loop.seed, 5, turn++) * l.length); return [thought(l[shown % l.length], false, m.play)]; }
  if (m.is === 'way') { const l = tests(), at = puzzleWith(loop.map, m.id, l, shown + 1); if (at < 0) return [{ is: 'noway' }]; shown = at; return [thought(l[at], false, true)]; }
  if (m.is === 'save') return [{ is: 'saved', auto: m.auto, text: JSON.stringify(saved()) }];
  if (m.is === 'open') { const s = JSON.parse(m.text); if (s.format !== 'map-improves-map' || !s.map?.steps || !s.improver?.links) throw new Error('This file was not saved by this page.'); part = data.parts[s.part] ? s.part : 0; if (s.how) Object.assign(I.HOW, { WIDE: s.how.WIDE, BLOCKS: !!s.how.BLOCKS, PATIENT: s.how.PATIENT ? 40 : 0 }); splitting(!!s.how?.SPLIT); loop = L.newLoop({ seed: s.seed, side: s.side, me: s.improver, map: s.map, pool: of('pool', tasks()), gate: of('gate', tasks()), from: s }); if (s.builder?.links) loop.builder = s.builder; curve = (s.curve ?? []).map(Number); return [{ ...state(), opened: true }]; }
  if (m.is === 'step') {
    const e = L.step(loop), way = isOn() ? buildAlong(loop) : null; if (!e) return [{ ...state(), done: true }]; const { thought: t, verdict: v, self, late } = e, out = { is: 'round', round: e.round, lines: t.thread.map(x => ({ move: x.move, name: x.name, about: x.about })), path: t.hops.map(h => h.id), draft: t.best ? S.asSentence(I.stepOf(t.best.draft)) : null, rivals: t.rivals.length + 1,
      verdict: { kept: v.kept, again: !!v.again, up: v.up, harm: v.harm, steps: v.kept ? v.steps.map(S.asSentence) : [], together: !!v.together, dropped: v.drop?.length ?? 0, luck: !!v.luck }, way: tried(way), late: late && { says: S.asSentence(late.step), waited: late.waited, up: late.up }, waiting: trial(), self: self && { what: self.what, says: I.sayRecipe(self), was: self.was, next: self.next, kept: self.kept } };
    curve[loop.round] = curve[loop.round - 1] ?? 0; return v.kept || late || self?.kept || way?.v.kept || way?.parts.length || m.full ? [out, state()] : [{ ...out, moves: moves(), curve }];
  }
  return [];
}
