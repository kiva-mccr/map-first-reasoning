// A lifeline for the improver: an LLM that is asked only about a kind of question the improver is stuck on. What it suggests is a draft like any other: the improver
// may change it, and the same judge decides. The LLM never answers a question and never sees the puzzles of the judge or the test.
import { shuffled } from './mind.mjs'; import * as S from './story.mjs'; import * as I from './improver.mjs'; import * as L from './loop.mjs';
/* stuck: rounds spent on a kind without a kept step. fails: the share that must still go wrong. asks: how often at most per kind. ways: suggestions per ask. */
export const LIFE = { on: false, stuck: 4, fails: 0.2, asks: 3, ways: 2 };
const NOTED = `- The story is read from the first line to the last. A newer sentence with "not" strikes out the older one without it, and the other way round. So write one step for what makes a sentence true, and one for what ends it.
- An answer may count or list everything that fits a blank and still holds: THEN answer: how many [thing], or: THEN answer: every [thing]
`;
const rules = () => `A small machine answers questions about short stories. It can only follow steps. A step names the sentences it needs, with blanks, and what follows from them.

IF question: Where is the [thing]?
IF sentence: [person] took the [thing]
IF sentence: [person] went to the [place]
THEN answer: [place]

A step may also write a new sentence that a later step can use:

IF sentence: [x] is inside the [y]
IF sentence: [y] is inside the [z]
THEN sentence: [x] is inside the [z]

Rules:
- Copy the wording of the stories exactly. Only put blanks, in square brackets, where the words change from story to story.
- Where stories say the same thing in different words, such as took, got and picked up, put a blank there or write one step for each.
- To keep track of something, write it down as a new sentence, and use exactly that sentence in a later step.
${S.WRITE.notes ? NOTED : ''}- The same blank means the same words. Different blanks mean different words.
- Every blank after THEN must also stand in an IF line.
- The answer may also be a fixed word, such as: yes`;
const tell = (p, i) => `Story ${i + 1}: ${p.story.map(s => s.trim()).join(' ')}\nQuestion: ${p.ask}\nRight answer: ${p.answer}`;
export function request(kind, puzzles, no) {
  const short = [...puzzles].sort((a, b) => a.story.join(' ').length - b.story.join(' ').length).slice(0, Math.max(6, puzzles.length >> 1)), l = shuffled(short, 41, no).slice(0, 4);
  return [['user', `${rules()}\n\n${l.map(tell).join('\n\n')}\n\nFirst say in two or three short sentences how the right answers are found. Then write two to ${S.WRITE.notes ? 'ten' : 'six'} steps that find them, in exactly the form above.`]];
}
/* Steps in a reply. Headings and dashes around them don't matter, and what can't work is left out. */
export function stepsIn(said) {
  const text = said.replace(/\*\*|`/g, '').split('\n').map(l => l.replace(/^[\s\-•\d.)]*(?=IF|THEN)/, '').replace(/["“”]/g, '')).join('\n');
  return S.readSteps(text).map(s => I.stepOf(s)).filter((s, i, l) => I.sound(s) && l.findIndex(z => z.id === s.id) === i).slice(0, S.WRITE.notes ? 12 : 6);
}
/* The improver works on a suggestion with its own moves, one step at a time, while the other steps stand. */
export function polish(loop, g, steps) {
  const { me, map, groups, log } = loop, at = (x, i, l, no) => ({ start: { g, x, draft: structuredClone(l[i]), chain: l.filter((_, k) => k !== i) }, no }), any = no => g.fails[(no * 7) % g.fails.length], worth = l => I.start(me, map, groups, log, at(any(0), 0, l, 0)); let now = [...steps], best = worth(now), n = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < now.length; i++) {
    for (let k = 0; k < 8; k++) { const t = I.improve(me, map, groups, log, at(any(++n), i, now, 1000 + n)); if (t.best && t.best.worth > best + 0.003) { const s = I.stepOf(t.best.draft); if (now.some((z, j) => j !== i && z.id === s.id)) continue; now = now.map((z, j) => j === i ? s : z); best = t.best.worth; } }
    if (now.length > 1) { const less = now.filter((_, j) => j !== i), w = worth(less); if (w >= best) { now = less; best = w; i--; } }
  }
  return { steps: now, worth: best, thoughts: n };
}
/* One turn: the kind that goes wrong most often, of those the improver is stuck on. tips: from a kind to suggestions. Without tips the improver gets as many thoughts of its own on the same kind. */
export function turn(loop, tips, { own = false } = {}) {
  const { me, map, gate, log, seed } = loop, asked = (loop.asked ??= {}), since = k => { let n = 0; for (let i = log.length - 1; i >= 0 && !(log[i].kind === k && log[i].kept); i--) n += log[i].kind === k; return n; };
  const g = loop.groups.filter(g => tips[g.kind] && (asked[g.kind] ?? 0) < LIFE.asks && since(g.kind) >= LIFE.stuck && g.fails.length / g.all.length >= LIFE.fails).sort((a, b) => b.fails.length - a.fails.length)[0]; if (!g) return null;
  const no = (asked[g.kind] = (asked[g.kind] ?? 0) + 1) - 1, before = I.COUNT.n; I.COUNT.n = 0; let t;
  if (own) { const l = [g], wide = I.HOW.WIDE; l.pool = loop.groups.pool; I.HOW.WIDE = 96; t = I.round(me, map, l, log); I.HOW.WIDE = wide; }
  else { const all = tips[g.kind].slice(no * LIFE.ways, (no + 1) * LIFE.ways).filter(x => x?.steps.length).map(x => ({ from: x, ...polish(loop, g, x.steps) })).sort((a, b) => b.worth - a.worth); t = { g, draft: all[0]?.worth > 0.004 ? all[0].steps[0] : null, best: { worth: all[0]?.worth ?? 0, draft: null }, chain: all[0]?.steps, all }; }
  const verdict = I.settle(map, t, gate, 100 * seed + loop.round + 5e4), work = I.COUNT.n; I.COUNT.n = before; me.seen++; loop.work += work; if (verdict.kept) L.practise(loop); return { kind: g.kind, no, verdict, t, work };
}
