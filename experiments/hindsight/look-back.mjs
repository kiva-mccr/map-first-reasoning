// Looking back at a wrong thought once the right answer is known: which step went wrong, and what should have come instead?
// Nothing in src/ changes. A thought is taken back to one of its steps, another step is taken there, and the map thinks on by itself.
import { read } from '../../parts.mjs';

export const SET = { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on' };
const OUT =
  'SET, MEM, T, PRACTICE, newMap, solve, solveSteps, later, learn, isRight, shuffled, chance, hash, lower, startThread, options, hopSteps, place, find, askShape, restedOn';
export function load(more = {}) {
  const E = new Function(read('src/engine.js') + `\nreturn { ${OUT} };`)();
  Object.assign(E.SET, SET, more);
  return E;
}
const now = steps => {
  const s = steps.next();
  if (!s.done) throw new Error('No LLM here');
  return s.value;
};
/* A copy that can think and learn without touching the map. The memory is shared: nothing here writes to it. */
export const twin = map => ({
  ...structuredClone({ ...map, templates: [], memory: 0 }),
  templates: map.templates,
  memory: map.memory
});

/* The thought as it stood before its step number i. */
export function backTo(E, th, i) {
  const h = th.hops[i];
  const next = E.startThread(th.puzzle);
  return Object.assign(next, {
    tried: 1,
    at: th.at,
    wide: th.wide,
    lines: th.lines.slice(0, h.line - 1),
    hops: th.hops.slice(0, i),
    last: h.link.split('>')[0]
  });
}
/* What the map could have written there instead, from what it knows. */
export const others = (E, map, th, i) => {
  const s = backTo(E, th, i);
  const took = th.hops[i].link.split('>')[1];
  return E.options(map, s).filter(o => o.id !== took && o.filled);
};
/* Takes that other step, and thinks on alone. */
export function goOn(E, map, th, i, o) {
  const s = backTo(E, th, i);
  E.place(s, E.find(map, o.id), o.filled, about(o));
  while (!s.done) now(E.hopSteps(map, s, {}));
  return s;
}
export const about = o => ({ noise: 0, runs: 1, repeats: [], blur: 0, tries: [], runner: null, options: [], luck: o?.luck });
/* Right, and resting on everything the question names. */
export const good = (E, th) => E.isRight(th) && E.MEM.onTopic(th);
/* Every single change to the thought, and where it ends. */
export function changes(E, map, th) {
  return th.hops.flatMap((_, i) =>
    others(E, map, th, i).map(o => ({ i, id: o.id, sentence: o.filled.sentence, end: goOn(E, map, th, i, o) }))
  );
}

/* ---- What a fix teaches ----
   The mended thought is learned from like any right thought. Before that it is tried on a copy of the map: other puzzles
   it practised before, asked with the same words first, then any others. kept only if more of them come out right and
   the rest don't lose. */
export const wayOf = (E, th) => th.hops.map(h => h.link.split('>')[1]).join('>');
export function rightOn(E, map, list, from) {
  const c = twin(map);
  return list.map((p, k) => {
    c.puzzlesSeen = from + k;
    return +E.isRight(E.solve(c, p, { learning: false }));
  });
}
const sum = l => l.reduce((a, b) => a + b, 0);
export function company(E, map, p, n = { same: 16, rest: 24 }) {
  const known = E.PRACTICE.filter(q => q.id !== p.id && map.practice[q.id]);
  const words = q => E.askShape(q).join(' ');
  const some = (l, k) => E.shuffled(l, map.seed, 900 + map.puzzlesSeen).slice(0, k);
  const same = known.filter(q => words(q) === words(p));
  return { same: some(same, n.same), rest: some(known.filter(q => !same.includes(q)), n.rest) };
}
/* The best of a few mended thoughts by what it does for other puzzles, or null when none helps. */
export function choose(E, map, ends, { most = 6, strict = true } = {}) {
  const ways = new Map();
  for (const e of ends) {
    const w = wayOf(E, e);
    if (!ways.has(w)) ways.set(w, e);
  }
  const list = [...ways.values()].sort((a, b) => a.hops.length - b.hops.length).slice(0, most);
  const { same, rest } = company(E, map, list[0].puzzle);
  const from = 2e6 + map.puzzlesSeen * 100;
  const was = [rightOn(E, map, same, from), rightOn(E, map, rest, from)].map(sum);
  let best = null;
  for (const e of list) {
    const c = twin(map);
    E.learn(c, e);
    const is = [rightOn(E, c, same, from), rightOn(E, c, rest, from)].map(sum);
    const gain = is[0] - was[0] + is[1] - was[1];
    if ((strict ? gain > 0 : gain >= 0) && (!best || gain > best.gain)) best = { end: e, gain };
  }
  return best;
}

/* The whole look back, without an LLM: every single change is tried, and the shortest thought that ends right and rests
   on what was asked is learned from. */
export function mend(E, map, th) {
  const ends = changes(E, map, th)
    .map(x => x.end)
    .filter(x => good(E, x));
  return ends.sort((a, b) => a.hops.length - b.hops.length)[0] ?? null;
}
/* What the LLM wrote in a thought that ended right becomes a lesson on trial, by the rules the engine has. */
export function keepLessons(E, map, th) {
  const xs = E.MEM.lessonsOf(th).map(x => ({ ...x, trial: true }));
  return xs.length ? E.MEM.teach(E.MEM.memoryOf(map), xs).filter(Boolean).length : 0;
}
