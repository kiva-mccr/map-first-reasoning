// A lifeline for the improver: an LLM that is asked only about a kind of question the improver is stuck on. What it suggests is a draft like any other: the improver
// may change it, and the same judge decides. The LLM never answers a question and never sees the puzzles of the judge or the test.
import { shuffled } from './mind.mjs'; import * as S from './story.mjs'; import * as I from './improver.mjs'; import * as L from './loop.mjs';
/* stuck: rounds spent on a kind without a kept step. fails: the share that must still go wrong. asks: how often at most per kind. ways: suggestions per ask. again: how often a kind gets its asks back because another kind has learned something, since a refused idea may work on top of it. */
export const LIFE = { on: false, stuck: 4, fails: 0.2, asks: 2, ways: 2, again: 1 };
const ALSO = `A step may also write a new sentence that a later step can use:

IF sentence: [x] is inside the [y]
IF sentence: [y] is inside the [z]
THEN sentence: [x] is inside the [z]
`;
const EXAMPLE = `Steps can work together. One step for each way something can be said. Some write a new sentence, one reads it. For stories about doors:

IF sentence: [person] opened the [door]
THEN sentence: the [door] is open

IF sentence: [person] unlocked the [door]
THEN sentence: the [door] is open

IF sentence: [person] shut the [door]
THEN sentence: the [door] is not open

IF question: Which doors are open?
IF sentence: the [door] is open
THEN answer: every [door]

IF question: How many doors are open?
IF sentence: the [door] is open
THEN answer: how many [door]
`, NOTED = `- The story is read from the first line to the last. "is not open" strikes out an older "is open", and the other way round.
- IF lines in one step must all be true together. Other wordings need a step of their own.
- "every" lists all that still fit, "how many" counts them.
`;
const rules = () => `A small machine answers questions about short stories. It can only follow steps. A step names the sentences it needs, with blanks, and what follows from them.

IF question: Where is the [thing]?
IF sentence: [person] took the [thing]
IF sentence: [person] went to the [place]
THEN answer: [place]

${S.WRITE.notes ? EXAMPLE : ALSO}
Rules:
- Copy the wording of the stories exactly. Only put blanks, in square brackets, where the words change from story to story.
- Where stories say the same thing in different words, such as took, got and picked up, put a blank there or write one step for each.
- To keep track of something, write it down as a new sentence, and use exactly that sentence in a later step.
${S.WRITE.notes ? NOTED : ''}- The same blank means the same words. Different blanks mean different words.
- Every blank after THEN must also stand in an IF line.
- The answer may also be a fixed word, such as: yes`;
const tell = (p, i) => `Story ${i + 1}: ${p.story.map(s => s.trim()).join(' ')}\nQuestion: ${p.ask}\nRight answer: ${p.answer}`;
export function request(kind, puzzles, no) {
  const short = [...puzzles].sort((a, b) => a.story.join(' ').length - b.story.join(' ').length).slice(0, Math.max(6, puzzles.length / (S.WRITE.notes ? 3 : 2) | 0)), l = shuffled(short, 41, no).slice(0, S.WRITE.notes ? 3 : 4);
  return [['user', `${rules()}\n\n${l.map(tell).join('\n\n')}\n\nFirst say in two or three short sentences how the right answers are found. Then write two to ${S.WRITE.notes ? 'ten' : 'six'} steps that find them, in exactly the form above.`]];
}
/* Steps in a reply. Headings and dashes around them don't matter, and what can't work is left out. */
export function stepsIn(said) {
  const text = said.replace(/\*\*|`/g, '').split('\n').map(l => l.replace(/^[\s\-•\d.)]*(?=IF|THEN)/, '').replace(/["“”]/g, '')).join('\n');
  return S.readSteps(text).map(s => I.stepOf(s)).filter((s, i, l) => I.sound(s) && l.findIndex(z => z.id === s.id) === i).slice(0, S.WRITE.notes ? 12 : 6);
}
/* Other ways a step could be put: other words that stories have in the place of its own, and an answer that counts or lists. */
function ways(g, s) {
  const out = [], told = (g.told ??= [...new Set(g.all.flatMap(p => p.story.map(S.low)))]);
  s.if.forEach((c, i) => {
    if (c.kind !== 'line') return; const w = c.text.split(' '), fixed = w.map((x, k) => (x[0] === '[' ? -1 : k)).filter(k => k >= 0), n = new Map();
    for (let from = 0; from < fixed.length; from++) for (let to = from; to < fixed.length && fixed[to] - fixed[from] === to - from; to++) {
      const gap = '[#]', t = [...w.slice(0, fixed[from]), gap, ...w.slice(fixed[to] + 1)].join(' '); if (!t.split(' ').some(x => x[0] !== '[') && w.length > 3) continue;
      for (const l of told) { const e = S.fit(t, l, {}); if (e && e[gap].split(' ').length < 3 && Object.keys(e).every(b => b === gap || e[b].split(' ').length < 2)) { const v = t.replace(gap, e[gap]); if (v !== c.text) n.set(v, (n.get(v) ?? 0) + 1); } }
    }
    for (const [v, k] of n) if (k > 1) out.push([k, { if: s.if.map((x, j) => (j === i ? { ...x, raw: v, text: v } : x)), then: s.then }]);
  });
  const list = out.sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1]);
  if (S.WRITE.notes && s.then.kind === 'answer' && s.if.some(c => c.kind === 'question')) { const asked = s.if.filter(c => c.kind === 'question').map(c => c.raw).join(' '); for (const b of new Set(s.if.filter(c => c.kind === 'line').flatMap(c => S.blanksOf(c.raw)))) if (!asked.includes(b)) for (const how of ['how many', 'every']) list.unshift({ if: s.if, then: { kind: 'answer', text: `${how} ${b}` } }); }
  return list.map(d => I.stepOf(structuredClone(d))).filter(I.sound);
}
/* The improver works on a suggestion: other wordings beside a step or in its place, then its own moves on one step at a time while the others stand. What adds nothing goes. */
export function polish(loop, g, steps) {
  const { me, map, groups, log } = loop, at = (x, i, l, no) => ({ start: { g, x, draft: structuredClone(l[i]), chain: l.filter((_, k) => k !== i) }, no }), any = no => g.fails[(no * 7) % g.fails.length], worth = l => I.start(me, map, groups, log, at(any(0), 0, l, 0)); let now = [...steps], best = worth(now), n = 0;
  const take = l => { const w = worth(l); if (w <= best + 0.003) return false; now = l; best = w; return true; };
  const grow = () => { for (let more = true, k = 0; more && k < 3; k++) { more = false; for (const s of [...now]) for (const v of ways(g, s)) { if (now.some(z => z.id === v.id) || !now.includes(s)) continue; if (now.length < 14 && take([...now, v])) more = true; else if (take(now.map(z => (z === s ? v : z)))) more = true; } } };
  grow();
  for (let i = 0; i < now.length; i++) for (let k = 0; k < 6; k++) { const t = I.improve(me, map, groups, log, at(any(++n), i, now, 1000 + n)); if (!(t.best?.worth > best + 0.003)) continue; const s = I.stepOf(t.best.draft); if (!now.some((z, j) => j !== i && z.id === s.id)) take(now.map((z, j) => (j === i ? s : z))); }
  grow(); for (let i = 0; i < now.length && now.length > 1; i++) { const less = now.filter((_, j) => j !== i), w = worth(less); if (w >= best) { now = less; best = w; i--; } }
  return { steps: now, worth: best, thoughts: n };
}
/* One turn: the kind that goes wrong most often, of those the improver is stuck on. tips: from a kind to suggestions. Without tips the improver gets as many thoughts of its own on the same kind, and works on the best of them in the same way. */
export function turn(loop, tips, { own = false } = {}) {
  if (!own && !LIFE.on) return null; loop.life = { ...LIFE, own };
  const { me, map, gate, log, seed } = loop, asked = (loop.asked ??= {}), back = (loop.back ??= {}), since = k => { let n = 0; for (let i = log.length - 1; i >= 0 && !(log[i].kind === k && log[i].kept); i--) n += log[i].kind === k; return n; };
  const g = loop.groups.filter(g => tips[g.kind] && (asked[g.kind] ?? 0) < LIFE.asks && since(g.kind) >= LIFE.stuck && g.fails.length / g.all.length >= LIFE.fails).sort((a, b) => b.fails.length - a.fails.length)[0]; if (!g) return null;
  const no = (asked[g.kind] = (asked[g.kind] ?? 0) + 1) - 1, before = I.COUNT.n; I.COUNT.n = 0; let t;
  if (own) { const l = [g], wide = I.HOW.WIDE; l.pool = loop.groups.pool; I.HOW.WIDE = 96 * own; t = I.round(me, map, l, log); I.HOW.WIDE = wide; if (t.draft) { const x = polish(loop, g, [I.stepOf(t.draft)]); if (x.worth > 0.004) Object.assign(t, { chain: x.steps, draft: x.steps[0], best: { ...t.best, worth: x.worth } }); } }
  else { const all = tips[g.kind].slice(no * LIFE.ways, (no + 1) * LIFE.ways).filter(x => x?.steps.length).map(x => ({ from: x, ...polish(loop, g, x.steps) })).sort((a, b) => b.worth - a.worth); t = { g, draft: all[0]?.worth > 0.004 ? all[0].steps[0] : null, best: { worth: all[0]?.worth ?? 0, draft: null }, chain: all[0]?.steps, all }; }
  const verdict = I.settle(map, t, gate, 100 * seed + loop.round + 5e4), work = I.COUNT.n; I.COUNT.n = before; me.seen++; loop.work += work; if (verdict.kept) { L.practise(loop); for (const k in asked) if (k !== g.kind && (back[k] ?? 0) < LIFE.again) { back[k] = (back[k] ?? 0) + 1; asked[k] = 0; if (map.drafts) delete map.drafts[k]; } } return { kind: g.kind, no, verdict, t, work };
}
