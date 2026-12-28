// The sides of the trials, and one map's life on each. Rules in README.md, written before the scored runs.
import { standIn } from '../../test/lifeline.mjs';
import { fresh } from '../self-improving/fresh.mjs';
import { mean } from '../self-improving/pool.mjs';
import { KINDS, scene, wonder } from '../small-world/world.mjs';
import * as L from './look-back.mjs';
import { blame, unknown, write } from './llm-look.mjs';

/* back: what happens after a wrong thought in practice. */
export const PRACTICE = {
  today: {},
  'thinks once more': { back: 'again' },
  'one change, by luck': { back: 'luck' },
  'looks back by itself': { back: 'self' },
  'looks back, fix tried on others': { back: 'tried' },
  'looks back, luck asks the LLM': { back: 'self', missing: 'luck' },
  'looks back, LLM asked where it went wrong': { back: 'self', missing: 'llm' }
};
/* Real questions after practice. known: the share of outcomes that ever arrive. false: the share that arrive wrong. */
export const LATER = {
  'learns nothing': null,
  'right or wrong, at once': { tells: 'verdict', wait: 0 },
  'right or wrong, 50 later': { tells: 'verdict', wait: 50 },
  'the answer, 50 later, no look back': { tells: 'answer', wait: 50 },
  'the answer, at once': { tells: 'answer', wait: 0, back: true },
  'the answer, 50 later': { tells: 'answer', wait: 50, back: true },
  'the answer, 50 later, 1 in 4': { tells: 'answer', wait: 50, back: true, known: 0.25 },
  'the answer, 50 later, 1 in 5 false': { tells: 'answer', wait: 50, back: true, false: 0.2 },
  /* Added after the scores: are mixes learned from other kinds, or only from questions that were mixes too? */
  'the answer, 50 later, no mixes among them': { tells: 'answer', wait: 50, back: true, without: 'mix' }
};
/* One thought in four is about a scene. The world shows what is so, 50 thoughts later. */
export const WORLD = {
  'puzzles only': null,
  'sees how it was, learns right or wrong': {},
  'sees how it was, looks back': { back: true }
};
const requests = t => (t.asks ?? []).reduce((n, a) => n + a.requests, 0);
/* Where the memory lacks a step: the LLM, or luck, says where it went wrong; one missing step there is written by the
   LLM, which knows the right answer. Nothing is asked if no step is missing. */
async function askMissing(E, map, th, how, { ask, teacher, draw }) {
  const gaps = th.hops.map((_, i) => unknown(E, map, th, i));
  const open = gaps.flatMap((l, i) => (l.length ? [i] : []));
  if (!open.length) return { calls: 0 };
  let calls = 0;
  let i = open[Math.floor(draw() * open.length)];
  if (how === 'llm') {
    const said = ask ? await blame(th, ask) : i;
    calls++;
    i = open.reduce((a, b) => (Math.abs(b - said) < Math.abs(a - said) ? b : a));
  }
  const o = gaps[i][Math.floor(draw() * gaps[i].length)];
  const r = await write(E, map, th, i, o.id, ask, teacher);
  return { calls: calls + r.calls, end: r.end && L.good(E, r.end) ? r.end : null };
}
export async function practise(E, map, side, { rounds, think, llm }) {
  const did = { wrong: 0, mended: 0, lessons: 0, calls: 0, curve: [] };
  let n = 0;
  const draw = () => E.chance(map.seed, 9311, n++);
  for (let r = 0; r < rounds; r++) {
    let first = 0;
    for (const p of E.shuffled(E.PRACTICE, map.seed, r)) {
      const t = await think(map, p);
      did.calls += requests(t);
      first += E.isRight(t.alone ?? t.first ?? t);
      if (E.isRight(t)) continue;
      did.wrong++;
      if (!side.back) continue;
      if (side.back === 'again') {
        did.calls += requests(await think(map, p));
        map.puzzlesSeen--;
        continue;
      }
      let end = null;
      if (side.back === 'luck') {
        const all = L.changes(E, map, t);
        const x = all[Math.floor(draw() * all.length)];
        if (x && L.good(E, x.end)) end = x.end;
      } else if (side.back === 'tried') {
        const ends = L.changes(E, map, t)
          .map(x => x.end)
          .filter(x => L.good(E, x));
        end = ends.length ? L.choose(E, map, ends)?.end : null;
      } else end = L.mend(E, map, t);
      if (!end && side.missing) {
        const got = await askMissing(E, map, t, side.missing, { ...llm, draw });
        did.calls += got.calls;
        end = got.end;
        if (end) did.lessons += L.keepLessons(E, map, end);
      }
      if (end) {
        E.learn(map, end);
        did.mended++;
      }
    }
    did.curve.push(first / E.PRACTICE.length);
  }
  return did;
}
/* The thought is kept as it was, and judged when the outcome arrives. */
export function outcome(E, map, th, side, told) {
  const t = { ...th, puzzle: { ...th.puzzle, answer: told } };
  E.learn(map, t);
  if (E.isRight(t)) return L.keepLessons(E, map, t);
  const end = side.back ? L.mend(E, map, t) : null;
  if (end) E.learn(map, end);
  return 0;
}
export async function live(E, map, side, questions, think) {
  const waiting = [];
  if (side?.without) questions = questions.filter(q => q.held !== side.without);
  let asked = 0;
  let n = 0;
  const draw = () => E.chance(map.seed, 9312, n++);
  const due = at => {
    while (waiting.length && waiting[0].at <= at) {
      const w = waiting.shift();
      outcome(E, map, w.th, side, w.told);
    }
  };
  for (const [k, q] of questions.entries()) {
    const p = { ...q, held: false };
    const th = await think(map, p);
    asked += requests(th);
    if (!side) continue;
    const heard = draw() < (side.known ?? 1);
    const lie = draw() < (side.false ?? 0);
    /* A false outcome names something else from the story; as a verdict it could only be the opposite, which isn't tried. */
    const names = [...new Set(p.story.flatMap(([s]) => s.match(/\b(?:the [a-z]+|[A-Z][a-z]+)\b/g) ?? []))];
    const wrong = names.filter(w => E.lower(w) !== E.lower(p.answer) && w !== 'The');
    const told = lie && wrong.length ? wrong[Math.floor(draw() * wrong.length)] : p.answer;
    if (heard) waiting.push({ at: k + side.wait, th, told });
    due(k);
  }
  due(Infinity);
  return { asked };
}
export const questions = (E, map, pack) =>
  E.shuffled(
    [pack + 10, pack + 11, pack + 12].flatMap(s => fresh(s).map(p => ({ ...p, id: `real-${p.id}-${s}` }))),
    map.seed,
    77
  );
export function inWorld(E, map, side, { rounds, teacher }) {
  let n = 0;
  let k = 0;
  const waiting = [];
  const rnd = () => E.chance(map.seed, 9313, k++);
  for (let r = 0; r < rounds; r++)
    for (const p of E.shuffled(E.PRACTICE, map.seed, r)) {
      n++;
      if (side && r > 1 && n % 4 === 1) {
        const w = scenes(E, rnd, KINDS[Math.floor(rnd() * KINDS.length)], 1, 'seen-' + n)[0];
        const th = E.solve(map, { ...w, answer: '' }, { learning: false });
        waiting.push({ at: n + 50, th, told: w.answer });
      } else E.solve(map, p, { help: true, back: true, teacher });
      while (waiting.length && waiting[0].at <= n) {
        const w = waiting.shift();
        outcome(E, map, w.th, side, w.told);
      }
    }
}
export function scenes(E, rnd, kind, most, name) {
  const out = [];
  while (out.length < most) {
    const p = wonder(scene(rnd, { nested: kind.includes(' ') }), x => x === kind, rnd, `${name}-${out.length}`);
    if (p) out.push({ ...p, answer: p.answer });
  }
  return out;
}
export function score(E, map, pack) {
  const far = [pack, pack + 1].flatMap(s => fresh(s).map(p => ({ ...p, id: `${p.id}-${s}` })));
  const ok = L.rightOn(E, map, far, 1e6);
  const by = k => mean(ok.filter((_, i) => far[i].held === k));
  return {
    practised: mean(L.rightOn(E, map, E.PRACTICE, 1e6)),
    'never practised': mean(ok),
    'new stories': by('story'),
    'new wording': by('wording'),
    mixes: by('mix')
  };
}
export default async function run({ trial, side, seed, rounds, starter, pack }) {
  const E = L.load({ starter });
  const map = E.newMap(seed);
  const teacher = standIn(E, 0.3);
  const think = (m, p) => E.solve(m, p, { help: true, back: true, teacher });
  let did = {};
  let more = {};
  if (trial === 'practice') did = await practise(E, map, PRACTICE[side], { rounds, think, llm: { teacher } });
  if (trial === 'later') {
    await practise(E, map, PRACTICE.today, { rounds, think });
    const quiet = (m, p) => E.solve(m, p, { help: true, teacher, learning: false });
    did = await live(E, map, LATER[side], questions(E, map, pack), quiet);
  }
  if (trial === 'world') {
    inWorld(E, map, WORLD[side], { rounds, teacher });
    let k = 0;
    const rnd = () => E.chance(pack, 9314, k++);
    more = { 'in the world': mean(KINDS.flatMap(x => L.rightOn(E, map, scenes(E, rnd, x, 20, 'test-' + x), 1e6))) };
  }
  return { ...did, ...score(E, map, pack), ...more };
}
