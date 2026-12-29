// The improving map builds ways to meet. It looks at a kind of question the first map gets wrong, puts parts together one by
// one, tries what it has on stories, and hands the best to a judge outside both maps. Which part to add next is learned
// with the same code as everything else (improver/mind.mjs), from one thing only: did the change lead to something good.
// A way that was kept can be a part of a new one: "ask way 3 at every moment".
import { BAR } from '../improver/improver.mjs';
import { average, chance, choose, learn, newMap, shuffled, twin } from '../improver/mind.mjs';
import { isRight, kindOf, low, same, think, usualOf, worth } from '../improver/story.mjs';
import { idOf, isRow, learnMade, nextParts, stepOfMade, thinkMade } from './made.mjs';
import { NUMBERS, share, teach, viewOf } from './ways.mjs';

/* wide: thoughts side by side. moves: moves in one thought. */
export const BUILD = { wide: 16, moves: 10, tries: 40, learned: true };
export const COUNT = { n: 0 };

/* The ways of a map, with one more or one less, and with what they learned kept apart from the map itself. */
function lab(map, made) {
  const w = map.ways;
  return { ...w, read: Object.create(w.read), rec: Object.create(w.rec), lends: { ...w.lends }, made };
}
const asWay = (m, made) => ({ step: stepOfMade(m), think: (w, p, v) => thinkMade(m, w, p, v, made), learn: (w, p, v, a) => learnMade(m, w, p, v, a, made) });

/* How good a way is on these puzzles, after learning from others: what it earns beyond blind guessing. */
function tryWay(t, parts) {
  const id = idOf(parts);
  const had = t.g.tried.get(id);
  if (had) return had;
  const m = { id, parts };
  const w = lab(t.map, t.made);
  const x = asWay(m, t.made);
  for (const p of t.g.teach) teach(w, p, viewOf(w, p), x);
  const r = { id, parts, w, worth: 0, right: 0, wrong: 0, of: t.g.test.length };
  for (const p of t.g.test) {
    const got = x.think(w, p, viewOf(w, p));
    if (!got) continue;
    const ok = isRight({ answer: got.answer, puzzle: p });
    r[ok ? 'right' : 'wrong']++;
    r.worth += ((ok ? 1 : -BAR.wrong) - t.g.usual(p, got.answer)) / t.g.test.length;
  }
  COUNT.n += t.g.teach.length + t.g.test.length;
  t.g.tried.set(id, r);
  return r;
}

/* How things stand, in plain sentences. The links of the builder hang on these. */
function stateOf(t) {
  const { g, parts, now } = t;
  const v = viewOf(t.map.ways, g.p);
  const words = low(g.p.answer).split(' ');
  const out = [
    v.ask.items.length > 1 ? 'The question names two things.' : v.ask.items.length ? 'The question names one thing.' : 'The question names nothing.',
    NUMBERS.includes(low(g.p.answer)) ? 'The answer is a number.' : words.length > 1 ? 'The answer has several words.' : v.lines.some(l => l.items.includes(same(words[0]))) ? 'The answer is a thing in the story.' : 'The answer is not a thing in the story.'
  ];
  out.push(parts.length ? `The last part is “${isRow({ parts: [parts.at(-1)] }) ? 'ask at every moment' : parts.at(-1)}”.` : 'There is no part yet.');
  if (now) out.push(now.worth < 0.01 ? 'It is no better than guessing.' : now.right > 3 * now.wrong ? 'It is mostly right.' : 'It is better than guessing.');
  return out;
}
/* A move adds a part, or changes a way that is whole. */
function movesOf(t) {
  if (!t.now) return nextParts(t.parts, t.made).map(p => ({ id: p.startsWith('row:') ? 'add row' : 'add ' + p, part: p }));
  return [{ id: 'other end' }, { id: 'change a part' }, { id: 'start over' }, ...(t.best && t.best.worth > 0.01 ? [{ id: 'hand in' }] : [])];
}
const whole = (parts, made) => {
  for (let k = 0; k < parts.length; k++) if (!nextParts(parts.slice(0, k), made).includes(parts[k])) return false;
  return nextParts(parts, made).length === 0;
};
function thought(me, map, g, no) {
  let n = 0;
  const luck = () => chance(me.seed, 57, me.seen, no, n++);
  const t = { map, g, made: map.made, parts: [], now: null, best: null, hops: [], last: 'start' };
  while (t.hops.length < BUILD.moves) {
    const words = stateOf(t);
    const list = movesOf(t);
    if (!list.length) break;
    /* Rows of other ways are one move, and which way it asks is drawn. */
    const ids = [...new Set(list.map(m => m.id))].map(id => ({ id }));
    const pick = choose(me, t.last, words, ids, t.hops.length + 100 * no, !BUILD.learned, 3)[0].id;
    const alike = list.filter(m => m.id === pick);
    const move = alike[Math.floor(luck() * alike.length)];
    t.hops.push({ link: t.last + '>' + pick, id: pick, words, rested: true, ends: false });
    t.last = pick;
    if (pick === 'hand in') break;
    if (pick === 'start over') [t.parts, t.now] = [[], null];
    else if (move.part) t.parts = [...t.parts, move.part];
    else {
      const k = pick === 'other end' ? t.parts.length - 1 : Math.floor(luck() * t.parts.length);
      const before = t.parts.slice(0, k);
      const other = nextParts(before, t.made).filter(p => p !== t.parts[k] && whole([...before, p, ...t.parts.slice(k + 1)], t.made));
      if (other.length) t.parts = [...before, other[Math.floor(luck() * other.length)], ...t.parts.slice(k + 1)];
    }
    if (t.parts.length && !nextParts(t.parts, t.made).length) {
      t.now = tryWay(t, t.parts);
      if (t.now.worth > (t.best?.worth ?? 0.01)) t.best = { ...t.now, at: t.hops.length };
    }
  }
  return t;
}

/* The judge, with the bar of improver.mjs. Copies of the map, with and without the new way, practise on the judge's own puzzles
   and are compared on others of them. */
function judge(map, m, kind, pool, gate, seed) {
  const own = gate.filter(p => kindOf(p) === kind);
  const rest = gate.filter(p => kindOf(p) !== kind);
  const cut = (l, n) => {
    const s = shuffled(l, seed, l.length);
    const k = Math.min(n, s.length >> 1);
    return [s.slice(0, k), s.slice(k, k + 1.5 * n)];
  };
  const [a, x] = cut(own, 100);
  const [b, y] = cut(rest, 100);
  const go = add => {
    const c = twin(map);
    if (add) {
      const had = map.made.some(x => x.id === m.id);
      c.made = [...map.made.filter(x => x.id !== m.id), m];
      c.ways = lab(map, c.made);
      if (!had) for (const p of pool) teach(c.ways, p, viewOf(c.ways, p), asWay(m, c.made));
    }
    for (let k = 0; k < 2; k++) for (const p of shuffled([...a, ...b], seed, k)) think(c, p);
    return { each: worth(c, x, usualOf(x), 3e6, BAR.wrong), rest: average(worth(c, y, usualOf(y), 4e6, BAR.wrong)) };
  };
  const base = go(false);
  const next = go(true);
  const d = next.each.map((v, i) => v - base.each[i]);
  const up = average(d);
  const sure = up / Math.sqrt((average(d.map(v => (v - up) ** 2)) + 1e-9) / Math.max(1, d.length));
  return { kept: average(next.each) >= BAR.up && up >= BAR.up && sure >= BAR.sure && base.rest - next.rest <= BAR.harm, up, harm: base.rest - next.rest };
}

/* A way that gets a thing right most of the time for some form of question is worth having as a part, also when the map can
   answer that question already. It gives no answers itself, only rows can ask it. One for each form of question. */
const GOOD = 0.7;
function shelve(map, task, kind, pool, round) {
  const out = [];
  for (const [id, r] of task.tried) {
    if (r.parts.at(-1) !== 'thing' || isRow(r) || map.made.some(x => x.id === id)) continue;
    const forms = Object.keys(r.w.rec).filter(k => k.startsWith('fit|') && k.endsWith('|' + id) && r.w.rec[k][1] > 4);
    const better = forms.some(k => {
      const ask = k.slice(4, -id.length - 1);
      const old = map.made.filter(x => x.parts.at(-1) === 'thing').map(x => share(map.ways, `fit|${ask}|${x.id}`));
      return share(r.w, k) > Math.max(GOOD, ...old.map(o => o + 0.1));
    });
    if (!better) continue;
    const m = { id, parts: r.parts, for: kind, round, part: true };
    map.made = [...map.made, m];
    for (const p of pool) teach(map.ways, p, viewOf(map.ways, p), asWay(m, map.made));
    map.ways.n++;
    out.push(id);
  }
  return out;
}

/* One round. groups: the kinds of question with their failed stories, from improver.mjs. */
export function build(me, map, groups, pool, gate, round) {
  map.made ??= [];
  me.log ??= {};
  if (!groups.length || !map.ways) return null;
  /* Mostly the kind that fails most and was looked at least. */
  const look = (g, i) => g.fails.length / g.all.length / (1 + (me.log[g.kind] ?? 0)) + 0.05 * chance(me.seed, 58, me.seen, i);
  const g = groups.map((g, i) => [look(g, i), g]).sort((a, b) => b[0] - a[0])[0][1];
  me.log[g.kind] = (me.log[g.kind] ?? 0) + 1;
  const fails = shuffled(g.fails, me.seed, round).map(f => f.p);
  const test = fails.slice(0, Math.min(BUILD.tries, fails.length >> 1));
  const others = shuffled(pool.filter(p => kindOf(p) !== g.kind), me.seed, round, 1).slice(0, 150);
  const task = { p: fails[0], teach: [...others, ...g.all.filter(p => !test.includes(p))], test, usual: usualOf(g.all), tried: new Map() };
  if (test.length < 3) return null;
  const all = Array.from({ length: BUILD.wide }, (_, no) => thought(me, map, task, no)).sort((a, b) => (b.best?.worth ?? -1) - (a.best?.worth ?? -1));
  const best = all[0].best;
  const parts = shelve(map, task, g.kind, pool, round);
  const m = best && !map.made.some(x => x.id === best.id && !x.part) ? { id: best.id, parts: best.parts, for: g.kind, round } : null;
  let v = { kept: false, up: 0, harm: 0 };
  if (m) v = judge(map, m, g.kind, pool, gate, 1e4 * me.seed + round);
  if (v.kept) v = { ...judge(map, m, g.kind, pool, gate, 1e4 * me.seed + round + 5e3), first: v.up };
  if (v.kept) {
    map.made = [...map.made.filter(x => x.id !== m.id), m];
    if (!parts.includes(m.id)) for (const p of pool) teach(map.ways, p, viewOf(map.ways, p), asWay(m, map.made));
    map.ways.n++;
  }
  /* The moves on the way to something good were right, fully if it was kept. The others were wrong, a little. */
  const seen = me.seen;
  for (const [r, t] of all.entries()) {
    const good = t.best && t.best.worth >= 0.7 * best.worth && r < 4 ? t.best.at : 0;
    t.hops.forEach((h, i) => learn(me, h.words, [{ ...h, part: i < good ? (v.kept ? 1 : 0.5) : 0.1 }], i < good, i >= good));
  }
  me.seen = seen + 1;
  return { kind: g.kind, best, m, v, parts };
}
export const newBuilder = seed => newMap(seed);
