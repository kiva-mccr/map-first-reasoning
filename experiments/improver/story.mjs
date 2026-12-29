// The first map: it reads a story and answers. A step is one readable sentence: "When the question is “…” and “…”, then …".
// Every step was written while the map ran. It starts with none.
import { chance, choose, learn } from './mind.mjs';
export const MAX = 12, LOOKS = 300;
const ODD = { mice: 'mouse', wolves: 'wolf' };
const lows = new Map();
export const low = s => { let r = lows.get(s); if (r === undefined) { r = plainer(s); if (lows.size > 3e5) lows.clear(); lows.set(s, r); } return r; };
const plainer = s => s.toLowerCase().replace(/[.?!]+\s*$/, '').replace(/,/g, ' ,').replace(/\b(the|a|an) /g, '').replace(/\s+/g, ' ').trim();
const sames = new Map();
export const same = w => { let r = sames.get(w); if (r === undefined) { r = stem(w); if (sames.size > 3e5) sames.clear(); sames.set(w, r); } return r; };
const stem = w => ODD[w] ?? w.replace(/^(in|at|to) /, '').replace(/([a-z]{3})s$/, '$1');
export const LITTLE = new Set('is are was were in of at to and or it that what where who which how why do does did you go be will there then he she they'.split(' '));
const content = s => s.split(' ').filter(w => !LITTLE.has(w) && w !== ',').map(same);
const GAP = "([a-z0-9'-]+(?: [a-z0-9'-]+){0,3}?)", esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), res = new Map();
const regex = t => { let r = res.get(t); if (!r) { const names = []; r = { re: new RegExp('^' + t.split(/(\[[^\]]+\])/).map(x => x[0] === '[' ? (names.push(x), GAP) : esc(x)).join('') + '$'), names }; if (res.size > 2e5) res.clear(); res.set(t, r); } return r; };
export const blanksOf = t => t.match(/\[[^\]]+\]/g) ?? [];
const fill = (t, env) => t.replace(/\[[^\]]+\]/g, b => env[b] ?? b);
/* What a sentence puts in the blanks of a condition, kept because the same pairs come up again and again. */
const parsed = new Map(); let held = 0;
function parse(cond, text) {
  let m = parsed.get(cond); if (!m) parsed.set(cond, (m = new Map())); let r = m.get(text);
  if (r === undefined) { const x = regex(cond), got = x.re.exec(text); r = got ? x.names.map((b, i) => [b, got[i + 1], same(got[i + 1])]) : null; m.set(text, r); if (++held > 3e6) { parsed.clear(); held = 0; } }
  return r;
}
/* The blanks of one condition, given what is known already. Blanks with the same name hold the same, others hold different things. */
function join(got, env) {
  if (!got) return null; const out = { ...env };
  for (const [b, v, w] of got) { if (out[b] !== undefined) { if (same(out[b]) !== w) return null; continue; } for (const k in out) if (same(out[k]) === w) return null; out[b] = v; }
  return out;
}
export function fit(cond, text, env) { const got = parse(cond, text); return got && (join(got, env) ?? (got.some(([b]) => env[b] !== undefined) ? join(parse(fill(cond, env), text), env) : null)); }
/* What one step can write now: something new, about what was asked if possible, then from the newest lines. */
function best(step, th) {
  let top = null, looks = 0; const can = [];      // for each condition the lines that fit it by themselves, newest first, because the search gives up after LOOKS of them
  for (const c of step.if) { const l = th.newest.filter(l => l.kind === c.kind && parse(c.text, l.text)); if (!l.length) return null; can.push(l); }
  const go = (i, env, took) => {
    if (i === step.if.length) {
      const text = low(fill(step.then.text, env)); if (step.then.kind !== 'answer' && th.have.has(text)) return;
      const used = took.filter(l => l.kind !== 'question'), when = used.map(l => l.when).sort((a, b) => b - a), topic = content(took.map(l => l.text).join(' ') + ' ' + text).filter(w => th.topic.has(w)).length ? 1 : 0;
      const score = [topic, ...when, used.reduce((a, l) => a + l.n, 0)]; let better = !top;
      if (top) for (let k = 0; k < Math.max(score.length, top.score.length); k++) { const d = (score[k] ?? 0) - (top.score[k] ?? 0); if (d) { better = d > 0; break; } }
      if (better) top = { score, env, took, text, topic, when: when[0] ?? 0 };
      return;
    }
    const c = step.if[i];
    for (const l of can[i]) if (!took.includes(l)) { if (++looks > LOOKS) return; const e = fit(c.text, l.text, env); if (e) go(i + 1, e, [...took, l]); }
  };
  go(0, {}, []); if (!top) return null;
  /* Overtaken: a newer line of the same form says something else about the same first thing. */
  const overtaken = step.if.some((c, i) => { const l = top.took[i], b = blanksOf(c.text); return c.kind === 'line' && b.length > 1 && th.lines.some(x => x.kind === 'line' && x.when > l.when && x.text !== l.text && fit(c.text, x.text, { [b[0]]: top.env[b[0]] })); });
  return { ...top, signs: [overtaken ? 'overtaken' : 'newest', top.topic ? 'on topic' : 'off topic'] };
}
const shapes = new WeakMap();
/* The question without the words that stand in the story: what all questions of one form share. */
export const shapeOf = p => { if (!shapes.has(p)) { const told = new Set(p.story.flatMap(s => content(low(s)))); shapes.set(p, low(p.ask).split(' ').filter(w => LITTLE.has(w) || !told.has(same(w)))); } return shapes.get(p); };
export const kindOf = p => shapeOf(p).join(' ');
export const start = p => ({ puzzle: p, lines: [...p.story.map((s, i) => ({ n: i + 1, when: i + 1, kind: 'line', text: low(s), sentence: s })), { n: p.story.length + 1, when: 0, kind: 'question', text: low(p.ask), sentence: p.ask }], have: new Set(p.story.map(low)), topic: new Set(content(low(p.ask))), hops: [], last: 'start', answer: null });
export const isRight = th => th.answer !== null && same(low(th.answer)) === same(low(th.puzzle.answer));
export function think(map, p, { learning = true, only = null } = {}) {
  const th = start(p), words = [...new Set(shapeOf(p))];
  while (th.answer === null && th.hops.length < MAX) {
    const opts = []; th.newest = [...th.lines].sort((a, b) => b.when - a.when); for (const s of Object.values(only ?? map.steps)) { const f = best(s, th); if (f) opts.push({ id: s.id, step: s, f, signs: f.signs }); }
    if (!opts.length) break;
    const o = choose(map, th.last, words, opts, th.hops.length)[0], n = th.lines.length + 1, ends = o.step.then.kind === 'answer', said = fill(o.step.then.text, o.f.env);
    th.lines.push({ n, when: o.f.when, kind: ends ? 'answer' : 'line', text: o.f.text, sentence: said, from: o.f.took.map(l => l.n), step: o.id }); th.have.add(o.f.text);
    th.hops.push({ link: th.last + '>' + o.id, id: o.id, line: n, signs: o.signs, ends }); th.last = o.id; if (ends) th.answer = said;
  }
  if (learning) {
    const ranOut = th.answer === null, rested = new Set(), walk = n => { if (rested.has(n)) return; rested.add(n); th.lines[n - 1].from?.forEach(walk); }; if (!ranOut) walk(th.lines.length);
    for (const h of th.hops) h.rested = ranOut || rested.has(h.line); learn(map, words, th.hops, isRight(th), ranOut);
  } else map.seen++;
  return th;
}
export const score = (map, puzzles, from = 1e6) => { const was = map.seen; const out = puzzles.map((p, i) => { map.seen = from + i; return +isRight(think(map, p, { learning: false })); }); map.seen = was; return out; };
/* What an answer is worth beyond blind guessing: a right one earns 1, and every answer costs how often that answer is right among questions of its kind.
   Always saying the same earns 0, and so does saying nothing. usual: from kind and answer to that share, see usualOf. */
export const usualOf = puzzles => { const n = new Map(), all = new Map(); for (const p of puzzles) { const k = kindOf(p), a = k + '|' + same(low(p.answer)); n.set(a, (n.get(a) ?? 0) + 1); all.set(k, (all.get(k) ?? 0) + 1); } return (p, said) => (n.get(kindOf(p) + '|' + same(low(said))) ?? 0) / (all.get(kindOf(p)) || 1); };
export const worth = (map, puzzles, usual, from = 1e6) => { const was = map.seen; const out = puzzles.map((p, i) => { map.seen = from + i; const th = think(map, p, { learning: false }); return th.answer === null ? 0 : +isRight(th) - usual(p, th.answer); }); map.seen = was; return out; };
/* A step as text and back. What can't work is dropped: a blank in the conclusion that no condition fills. */
export const asText = s => s.if.map(c => `IF ${c.kind === 'question' ? 'question' : 'sentence'}: ${c.raw ?? c.text}`).join('\n') + `\nTHEN ${s.then.kind === 'answer' ? 'answer' : 'sentence'}: ${s.then.text}`;
export const show = t => t.replace(/\[([^\]]+)\]/g, (_, b) => `[${b.toUpperCase()}]`);
export const asSentence = s => show('When ' + s.if.map(c => c.kind === 'question' ? `the question is “${c.raw}?”` : `“${c.raw}”`).join(' and ') + (s.then.kind === 'answer' ? `, the answer is ${s.then.text}.` : `, then ${s.then.text}.`));
export function readSteps(text) {
  const out = []; let cond = [];
  for (const l of text.split('\n')) {
    const m = /^(IF|THEN) (question|sentence|answer): (.+)$/.exec(l.trim()); if (!m) continue; const raw = m[3].replace(/[.?!]+\s*$/, '').trim();
    if (m[1] === 'IF') { cond.push({ kind: m[2] === 'question' ? 'question' : 'line', raw, text: low(raw) }); continue; }
    const then = { kind: m[2] === 'answer' ? 'answer' : 'line', text: raw.toLowerCase() }, has = new Set(cond.flatMap(c => blanksOf(c.text)));
    if (cond.length && blanksOf(then.text).every(b => has.has(b)) && cond.every(c => !/^\[[^\]]+\]$/.test(c.text)) && cond.filter(c => c.kind === 'question').length < 2) { const s = { if: cond.sort((a, b) => (b.kind === 'question') - (a.kind === 'question')), then }; s.id = asText(s).toLowerCase(); out.push(s); }
    cond = [];
  }
  return out;
}
