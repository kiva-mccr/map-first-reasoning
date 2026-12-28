// The engine of release 2.16 with this trial's checks put in, each with its own switch in SET. With both off it is the engine as it is (node check.mjs).
// SET.whole 'on': a blank may only be filled with whole things from the story or from an earlier step, in the sort of place the worked examples put them.
// SET.believe 'ask': before a chosen thought is written down, how.believes(story lines, thought, map, thread) says yes or no. After a no the map takes its next idea.
import { engineText } from '../engine-2.16.mjs';
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once in the engine: ' + a.slice(0, 80)); return s.replace(a, () => b); };
export const FREE = ['goal', 'split', 'need', 'check', 'event', 'answer', 'settled'];      // no claim about the story, a line copied as it is, or the answer itself
const WHOLE = String.raw`
/* The sort of thing some words are, or null if they are no whole thing of this story. */
const placed = (w, texts) => texts.some(s => within(w, s));
const sortOf = (w, names, texts) => names.has(w) ? 'a name' : NUMBERS.includes(w) ? 'a number' : /^(?:the|a|an) /.test(w) && w.split(' ').length < 4 && !w.split(' ').some(x => SPLITS.has(x)) ? 'a thing' : / /.test(w) ? 'a clause' : 'a word';
const shapeIn = (w, names, texts, own) => { const out = []; const l = w.replace(/ ,/g, ',').replace(/,/g, ' ,').split(' ').filter(Boolean); for (let i = 0; i < l.length; i++) { if (names.has(l[i])) out.push('N'); else if (l[i] === 'the' && l[i + 1]) { const two = l[i + 2] === 'cup' || l[i + 2] === 'room' ? 'the ' + l[i + 1] + ' ' + l[i + 2] : 'the ' + l[i + 1]; if (texts && !texts.some(s => within(two, s))) return null; out.push('T'); i += two.split(' ').length - 1; } else if (LITTLE.has(l[i]) || SPLITS.has(l[i]) || l[i] === 'than') out.push(l[i]); else { if (texts && !texts.some(s => within(l[i], s)) && !NUMBERS.includes(l[i]) && !own.has(l[i])) return null; out.push('w'); } } return out.join(' ').replace(/T(?: , T)* ,? ?or T/g, 'T'); };
const sorts = new WeakMap(), sortsOf = mem => keep(sorts, mem, () => { const by = {}; for (const { x } of mem.examples.values()) if (!x.trial) for (const [b, w0] of Object.entries(x.by)) { const w = low(w0), t = by[x.t] ??= {}, e = t[b] ??= { sorts: new Set(), shapes: new Set(), pairs: new Set(), own: new Set() }; e.sorts.add(sortOf(w, x.names)); e.shapes.add(shapeIn(w, x.names)); for (const v of w.split(' ')) if (!x.names.has(v) && !x.from.some(l => within(v, l.text)) && !(' ' + w).includes(' the ' + v)) e.own.add(v); if (b === 'that') e.pairs.add(low(x.by.this) + ' ' + w); } return by; });
function whole(mem, t, by, th) { const ok = isWhole(mem, t, by, th); if (!ok) globalThis.BLOCKED?.(t, by, th); return ok; }
function isWhole(mem, t, by, th) {
  const names = namesIn(th.puzzle), lines = seenLines(th.lines).filter(l => l.kind !== 'ask' && l.kind !== 'goal'), texts = lines.map(l => l.text), seen = sortsOf(mem)[t]; if (!seen || MADE_UP.has(t)) return true;
  for (const [b, w0] of Object.entries(by)) {
    const w = low(w0), e = seen[b]; if (!e || t === 'answer' || t === 'event') continue;
    if (b === 'that') { if (!e.pairs.has(low(by.this) + ' ' + w)) return false; continue; }
    if (b === 'total' || T[t].blanks[b]?.[0] === 'whole') continue;
    const s = sortOf(w, names); if (!e.sorts.has(s)) return false;
    if (['new fact', 'what is left'].includes(b)) { const h = shapeIn(w, names, texts, e.own); if (h === null || !e.shapes.has(h)) return false; } else if (!placed(w, texts) || s === 'a clause' && !e.shapes.has(shapeIn(w, names))) return false;
  }
  return true;
}
`;
export function engine(more = '') {
  let s = engineText();
  s = swap(s, "kin: 'off',", "kin: 'off', whole: 'off', believe: 'off',");
  s = swap(s, 'const ONWARD = new Set(', WHOLE + 'const ONWARD = new Set(');
  s = swap(s, "if (have.has(lower(sentence))) continue;", "if (have.has(lower(sentence)) || th.no?.has(lower(sentence)) || SET.whole === 'on' && !whole(mem, id, by, th)) continue;");
  s = swap(s, "th.puzzle.id + '|' + id + '|' + lines", "(th.no?.size ? [...th.no].join('#') : '') + (SET.whole === 'on' ? 'w' : '') + th.puzzle.id + '|' + id + '|' + lines");
  s = swap(s, 'return { stems, near,', 'return { isWhole, stems, near,');
  /* What an LLM wrote is looked at the same way. */
  s = swap(s, "yield* fillBetter(t, th, ask, note.avoid); if (!r) return useless();", "yield* fillBetter(t, th, ask, note.avoid); if (!r || SET.whole === 'on' && !whole(mem, t.id, Object.fromEntries(r.fillers.map(f => [f.blank, f.words])), th)) return useless();");
  s = swap(s, "  const noise = noiseFor(opts[0].strength), asked = filled", `  if (SET.believe === 'ask' && !UNASKED.has(t.id)) {
    const c = filled ?? opts[0].filled, k = lower(c.sentence); if (!(yield ['believe', th, c, t.id, !!filled])) { th.doubted = (th.doubted ?? 0) + 1; (th.no ??= new Set()).add(k); if (filled) th.skip.add(t.id); return yield* hopSteps(map, th, how); }
  }
  const noise = noiseFor(opts[0].strength), asked = filled`);
  s = swap(s, "/* ===== One hop, with repeated runs =====", `const UNASKED = new Set(${JSON.stringify(FREE)});\n/* ===== One hop, with repeated runs =====`);
  s = swap(s, "    if (how.show && !how.model) yield ['show', r];\n    place(next", "    if (SET.believe === 'ask' && !UNASKED.has(t.id) && !(yield ['believe', next, r, t.id, false])) return null;\n    if (how.show && !how.model) yield ['show', r];\n    place(next");
  return new Function(s + `\nreturn { SET, MEM, T, PUZZLES, PRACTICE, HARDER, THINKING, HELD, newMap, saveMap, loadMap, solve, solveSteps, later, isRight, shuffled, restedOn, chance, hash, lower ${more} };`)();
}
/* Runs the steps of one thought. ask(messages, grammar) is the LLM that fills blanks, believes(thread, filled, step, by the LLM) the checker. */
export async function run(steps, ask, believes) { let s = steps.next(); while (!s.done) s = steps.next(s.value[0] === 'believe' ? await believes(...s.value.slice(1)) : await ask(...s.value)); return s.value; }
export function runNow(steps, believes) { let s = steps.next(); while (!s.done) { if (s.value[0] !== 'believe') throw new Error('No LLM here'); s = steps.next(believes(...s.value.slice(1))); } return s.value; }
