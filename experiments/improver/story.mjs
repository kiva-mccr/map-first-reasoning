// The first map: it reads a story and answers. A step is one readable sentence: "When the question is “…” and “…”, then …".
// Every step was written while the map ran. It starts with none.
import { AGE, chance, choose, learn } from './mind.mjs';
/* A block: a condition that is a smaller question the map asks itself. “where is [a] -> [b]” holds if its own answer to “where is [a]” fits [b]. */
export const SELF_ASK = ' -> ', DEEP = 2;
export const MAX = 12, LOOKS = 300, BUDGET = 2500, READ = 20000;
/* notes: the map reads the story line by line and writes down all its steps can make of it before it answers. A newer note strikes out an older one that says the opposite,
   and a step may answer with “how many [a]” or “every [a]”, which code counts or lists. */
export const WRITE = { notes: false };
const NOTES = 80, NUMBERS = 'none one two three four five six seven eight nine ten'.split(' '), TALLY = /^(how many|every) (\[[^\]]+\])$/;
/* A step reads a note only if it asks for the note's own words, so that “[a] is [b]” doesn't take “john is carrying the milk” for how John feels. */
const fixedOf = new Map(), fixed = t => { let r = fixedOf.get(t); if (!r) { if (fixedOf.size > 2e5) fixedOf.clear(); fixedOf.set(t, (r = low(t.replace(/\[[^\]]+\]/g, ' ')).split(' ').filter(Boolean))); } return r; };
const reads = (cond, l) => !WRITE.notes || !l.form || fixed(l.form).every(w => fixed(cond).includes(w));
const bare = s => s.replace(/\b(not|no longer) /, '');
/* Looks spent on one question with all its smaller questions. Past the budget it gives up, so no story can hold up the loop. */
let spent = 0;
const ODD = { mice: 'mouse', wolves: 'wolf' };
const lows = new Map();
export const low = s => { let r = lows.get(s); if (r === undefined) { r = plainer(s); if (lows.size > 3e5) lows.clear(); lows.set(s, r); } return r; };
const plainer = s => s.toLowerCase().replace(/[.?!]+\s*$/, '').replace(/,/g, ' ,').replace(/\b(the|a|an) /g, '').replace(/\s+/g, ' ').trim();
const sames = new Map();
export const same = w => { let r = sames.get(w); if (r === undefined) { r = stem(w); if (sames.size > 3e5) sames.clear(); sames.set(w, r); } return r; };
const stem = w => ODD[w] ?? w.replace(/^(in|at|to) /, '').replace(/([a-z]{3})s$/, '$1');
export const LITTLE = new Set('-> is are was were in of at to and or it that what where who which how why do does did you go be will there then he she they'.split(' '));
const content = s => s.split(' ').filter(w => !LITTLE.has(w) && w !== ',').map(same);
const GAP = "([a-z0-9'-]+(?: [a-z0-9'-]+){0,3}?)", esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), res = new Map();
const regex = t => { let r = res.get(t); if (!r) { const names = []; r = { re: new RegExp('^' + t.split(/(\[[^\]]+\])/).map(x => x[0] === '[' ? (names.push(x), GAP) : esc(x)).join('') + '$'), names }; if (res.size > 2e5) res.clear(); res.set(t, r); } return r; };
export const blanksOf = t => t.match(/\[[^\]]+\]/g) ?? [];
const fill = (t, env) => t.replace(/\[[^\]]+\]/g, b => env[b] ?? b);
/* What a sentence puts in the blanks of a condition, kept because the same pairs come up again and again. */
export const CACHE = { most: 3e6 };
const parsed = new Map(); let held = 0;
function parse(cond, text) {
  let m = parsed.get(cond); if (!m) parsed.set(cond, (m = new Map())); let r = m.get(text);
  if (r === undefined) { const x = regex(cond), got = x.re.exec(text); r = got ? x.names.map((b, i) => [b, got[i + 1], same(got[i + 1])]) : null; m.set(text, r); if (++held > CACHE.most) { parsed.clear(); held = 0; } }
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
  if (WRITE.notes && step.then.kind === 'answer' && TALLY.test(step.then.text)) return tally(step, th);
  let top = null, looks = 0; const can = [];      // for each condition the lines that fit it by themselves, newest first, because the search gives up after LOOKS of them
  for (const c of step.if) { if (c.kind === 'self') { if ((th.deep ?? 0) >= DEEP) return null; can.push(null); continue; } const l = th.newest.filter(l => l.kind === c.kind && reads(c.text, l) && parse(c.text, l.text)); if (!l.length) return null; can.push(l); }
  const go = (i, env, took) => {
    if (i === step.if.length) {
      const text = low(fill(step.then.text, env)); if (step.then.kind !== 'answer' && !th.now && th.have.has(text)) return;
      const used = took.filter(l => l.kind !== 'question'), when = used.map(l => l.when).sort((a, b) => b - a); if (th.now && (when[0] !== th.now || th.at.get(text) >= th.now || th.beaten(step, took))) return;
      const topic = content(took.map(l => l.text).join(' ') + ' ' + text).filter(w => th.topic.has(w)).length ? 1 : 0;
      const score = [topic, ...when, used.reduce((a, l) => a + l.n, 0)]; let better = !top;
      if (top) for (let k = 0; k < Math.max(score.length, top.score.length); k++) { const d = (score[k] ?? 0) - (top.score[k] ?? 0); if (d) { better = d > 0; break; } }
      if (better) top = { score, env, took, text, topic, when: when[0] ?? 0 };
      return;
    }
    const c = step.if[i];
    if (c.kind === 'self') {
      const [q, a] = c.text.split(SELF_ASK), asked = fill(q, env); if (asked.includes('[') || (looks += 40) > LOOKS) return; const got = th.askSelf(asked); if (!got) return;
      const e = fit(a, got.text, env); if (e) go(i + 1, e, [...took, { n: 0, when: got.when, kind: 'self', text: asked + ' ' + got.text, self: { ask: asked, ...got } }]); return;
    }
    for (const l of can[i]) if (!took.includes(l)) { if (++looks > LOOKS || ++spent > (WRITE.notes ? READ : BUDGET)) return; const e = fit(c.text, l.text, env); if (e) go(i + 1, e, [...took, l]); }
  };
  go(0, {}, []); if (!top) return null;
  /* Overtaken: a newer line of the same form says something else about the same first thing. */
  const overtaken = step.if.some((c, i) => { const l = top.took[i], b = blanksOf(c.text); return c.kind === 'line' && b.length > 1 && th.lines.some(x => x.kind === 'line' && x.when > l.when && x.text !== l.text && fit(c.text, x.text, { [b[0]]: top.env[b[0]] })); });
  return { ...top, signs: [overtaken ? 'overtaken' : 'newest', top.topic ? 'on topic' : 'off topic', ...th.style] };
}
/* Every different thing that fits the counted blank, in the order of the story. */
function tally(step, th) {
  const [, how, b] = TALLY.exec(step.then.text), rest = step.if.filter(c => !c.text.includes(b)), some = step.if.filter(c => c.text.includes(b)); if (!rest.length || some.some(c => c.kind !== 'line')) return null;
  const f = best({ if: rest, then: { kind: 'answer', text: '-' } }, th); if (!f) return null; const found = new Map(); let looks = 0;
  const go = (i, env, took) => { if (i === some.length) { const k = same(env[b]), when = Math.max(...took.map(l => l.when)); if (!(found.get(k)?.when >= when)) found.set(k, { said: env[b], when, took }); return; } for (const l of th.newest) if (l.kind === 'line' && !took.includes(l) && reads(some[i].text, l)) { if (++looks > 4 * LOOKS) return; const e = fit(some[i].text, l.text, env); if (e) go(i + 1, e, [...took, l]); } };
  go(0, f.env, []); const l = [...found.values()].sort((a, b) => a.when - b.when), said = how === 'every' ? l.map(x => x.said).join(',') || 'nothing' : NUMBERS[l.length] ?? String(l.length);
  return { ...f, said, text: low(said), took: [...f.took, ...l.flatMap(x => x.took)], when: Math.max(f.when, ...l.map(x => x.when)) };
}
/* The lines that stand, newest first. */
function standing(th, upTo = Infinity) {
  const l = th.lines.filter(l => l.when <= upTo).sort((a, b) => b.when - a.when); if (!WRITE.notes) return l;
  const last = new Map(); for (const x of l) if (x.kind === 'line' && !last.has(bare(x.text))) last.set(bare(x.text), x);
  return l.filter(x => { const y = last.get(bare(x.text)); return x.kind !== 'line' || y.text === x.text || y.when === x.when; });
}
/* Reads the story and writes its notes, with every line what follows from it. */
function read(steps, th) {
  /* Where two steps make the same kind of note of the same lines, the one that knows more of the words is right: “[a] took the [b] there” before “[a] took the [b]”. */
  const own = s => s.if.reduce((n, c) => n + c.text.split(' ').filter(w => w[0] !== '[').length, 0), form = s => bare(s.then.text).replace(/\[[^\]]+\]/g, '_'), made = new Map(), key = (s, f) => form(s) + '|' + f.took.map(l => l.n).sort((a, b) => a - b);
  const list = steps.filter(s => s.then.kind !== 'answer').sort((a, b) => own(b) - own(a) || (a.id < b.id ? -1 : 1)); if (!list.length) return; th.at = new Map(); th.beaten = (s, took) => (made.get(key(s, { took })) ?? 0) > own(s); let n = 0;
  for (const line of th.puzzle.story.map((_, i) => th.lines[i])) {
    th.now = line.when; th.at.set(line.text, line.when); th.newest = standing(th, th.now);
    for (let more = true; more && n < NOTES;) { more = false; for (const s of list) for (let f; n < NOTES && (f = best(s, th)); n++) { th.lines.push({ n: th.lines.length + 1, when: f.when, kind: 'line', text: f.text, sentence: fill(s.then.text, f.env), from: f.took.map(l => l.n).filter(Boolean), step: s.id, form: s.then.text, selves: [] }); th.at.set(f.text, f.when); made.set(key(s, f), Math.max(own(s), made.get(key(s, f)) ?? 0)); th.have.add(f.text); th.newest = standing(th, th.now); more = true; } }
  }
  th.now = 0;
}
const shapes = new WeakMap();
/* The question without the words that stand in the story: what all questions of one form share. */
export const shapeOf = p => { if (!shapes.has(p)) { const told = new Set(p.story.flatMap(s => content(low(s)))); shapes.set(p, low(p.ask).split(' ').filter(w => LITTLE.has(w) || !told.has(same(w)))); } return shapes.get(p); };
export const kindOf = p => shapeOf(p).join(' ');
export const start = p => ({ puzzle: p, lines: [...p.story.map((s, i) => ({ n: i + 1, when: i + 1, kind: 'line', text: low(s), sentence: s })), { n: p.story.length + 1, when: 0, kind: 'question', text: low(p.ask), sentence: p.ask }], have: new Set(p.story.map(low)), topic: new Set(content(low(p.ask))), hops: [], last: 'start', answer: null });
export const isRight = th => th.answer !== null && same(low(th.answer)) === same(low(th.puzzle.answer));
/* ways: thoughts that split and meet, from ../split-and-meet. Off here. */
/* While it practises, the map tries a young step now and then although an older one looks better. Without that a better step is never found out. */
export const TRY = { uses: 60, often: 0.7, style: true, ways: null };
/* How the story is told: which little words it has and lacks, of those that some stories have and others don't. The map learns by itself which of them matter to a step. */
const glue = new WeakMap(), glueOf = p => { let g = glue.get(p.story); if (!g) glue.set(p.story, (g = [...new Set(p.story.flatMap(s => low(s).split(' ')))].filter(w => LITTLE.has(w)))); return g; };
function styleOf(map, p, learning) {
  const g = glueOf(p), n = (map.glue ??= { '#': 0 }); if (learning) { map.glue = { ...n, '#': n['#'] + 1 }; for (const w of g) map.glue[w] = (map.glue[w] ?? 0) + 1; }
  const all = map.glue, out = []; for (const w in all) if (w !== '#' && all[w] > 0.05 * all['#'] && all[w] < 0.95 * all['#']) out.push((g.includes(w) ? 'with ' : 'without ') + w); return out;
}
/* What the map says to a smaller question about this story. While the map learns nothing in between, the same question is thought through only once. */
const asked = new WeakMap();
export function askOnce(map, story, q, deep, above) {
  const now = (map.links[AGE] ?? 0) + '|' + Object.keys(map.steps).length; let m = asked.get(map.links); if (m?.now !== now) asked.set(map.links, (m = { now, by: new Map() })); let of = m.by.get(story); if (!of) m.by.set(story, (of = new Map()));
  const key = q + '|' + deep; if (of.has(key)) return of.get(key); const seen = map.seen; map.seen = 4e6; const t = think(map, { story, ask: q, answer: '' }, { learning: false, deep: deep + 1, above }); map.seen = seen;
  const r = t.answer === null ? null : { text: low(t.answer), when: t.lines.at(-1).when, thread: t }; if (spent <= BUDGET) of.set(key, r); return r;
}
export function think(map, p, { learning = true, only = null, deep = 0, above = [] } = {}) {
  if (!deep) spent = 0; const th = start(p), subs = new Map(); th.deep = deep; th.style = TRY.style ? styleOf(map, p, learning) : [];
  /* Every smaller question is thought through by itself, in a thread of its own, by the whole map. */
  th.askSelf = q => { if (subs.has(q)) return subs.get(q); if (above.includes(q) || q === low(p.ask)) return null; const r = askOnce(map, p.story, q, deep, [...above, low(p.ask)]); subs.set(q, r); return r; };
  const words = [...new Set(shapeOf(p))], steps = Object.values(only ?? map.steps); if (WRITE.notes) read(steps, th);
  while (th.answer === null && th.hops.length < MAX) {
    const opts = []; th.newest = standing(th); for (const s of steps) { if (WRITE.notes && s.then.kind !== 'answer') continue; const f = best(s, th); if (f) opts.push({ id: s.id, step: s, f, signs: f.signs }); }
    if (TRY.ways && !only && !deep) opts.push(...TRY.ways.options(map, th, learning));
    if (!opts.length) break;
    const l = choose(map, th.last, words, opts, th.hops.length), young = learning && TRY.uses ? l.filter(o => (map.signs['any>' + o.id]?.[1] ?? 0) < TRY.uses) : [], o = young.length && chance(map.seed, 37, map.seen, th.hops.length) < TRY.often ? young[0] : l[0], n = th.lines.length + 1, ends = o.step.then.kind === 'answer', said = o.f.said ?? fill(o.step.then.text, o.f.env);
    th.lines.push({ n, when: o.f.when, kind: ends ? 'answer' : 'line', text: o.f.text, sentence: said, from: o.f.took.map(l => l.n).filter(Boolean), step: o.id, ...(o.f.tell && { tell: o.f.tell }), selves: o.f.took.filter(l => l.self).map(l => l.self) }); th.have.add(o.f.text);
    th.hops.push({ link: th.last + '>' + o.id, id: o.id, line: n, signs: o.signs, ends }); th.last = o.id; if (ends) th.answer = said;
  }
  if (learning) {
    if (TRY.ways) TRY.ways.learn(map, p, th);
    const ranOut = th.answer === null, rested = new Set(), walk = n => { if (rested.has(n)) return; rested.add(n); th.lines[n - 1].from?.forEach(walk); }; if (!ranOut) walk(th.lines.length);
    for (const h of th.hops) h.rested = ranOut || rested.has(h.line); learn(map, words, th.hops, isRight(th), ranOut);
  } else map.seen++;
  return th;
}
export const score = (map, puzzles, from = 1e6) => { const was = map.seen; const out = puzzles.map((p, i) => { map.seen = from + i; return +isRight(think(map, p, { learning: false })); }); map.seen = was; return out; };
/* What an answer is worth beyond blind guessing: a right one earns 1, and every answer costs how often that answer is right among questions of its kind.
   Always saying the same earns 0, and so does saying nothing. usual: from kind and answer to that share, see usualOf. */
export const usualOf = puzzles => { const n = new Map(), all = new Map(); for (const p of puzzles) { const k = kindOf(p), a = k + '|' + same(low(p.answer)); n.set(a, (n.get(a) ?? 0) + 1); all.set(k, (all.get(k) ?? 0) + 1); } return (p, said) => (n.get(kindOf(p) + '|' + same(low(said))) ?? 0) / (all.get(kindOf(p)) || 1); };
export const worth = (map, puzzles, usual, from = 1e6, wrong = 0) => { const was = map.seen; const out = puzzles.map((p, i) => { map.seen = from + i; const th = think(map, p, { learning: false }); return th.answer === null ? 0 : isRight(th) ? 1 - usual(p, th.answer) : -usual(p, th.answer) - wrong; }); map.seen = was; return out; };
/* A step as text and back. What can't work is dropped: a blank in the conclusion that no condition fills. */
export const asText = s => s.if.map(c => `IF ${{ question: 'question', self: 'self', line: 'sentence' }[c.kind]}: ${c.raw ?? c.text}`).join('\n') + `\nTHEN ${s.then.kind === 'answer' ? 'answer' : 'sentence'}: ${s.then.text}`;
export const show = t => t.replace(/\[([^\]]+)\]/g, (_, b) => `[${b.toUpperCase()}]`);
export const asSentence = s => show('When ' + s.if.map(c => c.kind === 'self' ? `asking itself “${c.raw.split(SELF_ASK)[0]}?” gives “${c.raw.split(SELF_ASK)[1]}”` : c.kind === 'question' ? `the question is “${c.raw}?”` : `“${c.raw}”`).join(' and ') + (s.then.kind === 'answer' ? `, the answer is ${s.then.text}.` : `, then ${s.then.text}.`));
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
