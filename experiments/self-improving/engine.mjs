// The engine of version 2.4.2, which this trial was run on, with the trial's parts put in. What proved useful lives on in src/memory.js and src/helper.js.
// Every part has its own switch, and with all of them off nothing changes.
import { readFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { hormone } from './hormone.mjs';
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once in src/engine.js: ' + a); return s.replace(a, () => b); };
const part = name => readFileSync(new URL(name, import.meta.url), 'utf8');
export const base = () => { const page = read('releases/thought-map-v2.4.2.html'), at = page.indexOf('const PACK = '); return page.slice(at, page.indexOf('/* ===== The model as a swappable part', at)); };
export function engine(set = {}, extra = '') {
  let s = base();
  s = swap(s, 'function lookUp(t, th) {', part('memory.js') + "\nfunction lookUp(t, th) {\n  if (SET.fill === 'memory') return recall(t, th);");
  s = swap(s, '/* ===== One hop, with repeated runs =====', part('asking.js') + part('helper.js') + '\n/* ===== One hop, with repeated runs =====');
  s = swap(s, 'useMistakes = true, model = false } = {}) {', 'useMistakes = true, model = false, help = false } = {}) {');
  s = swap(s, '    if (!filled) continue;', '    if (!filled && !(help && canAsk(t, th))) continue;');
  s = swap(s, '    if (!how.model) break;\n    filled = yield* fill(t, th); th.calls++;', `    filled = null; if (!how.model && opts[0].filled) break;
    filled = how.model ? yield* fill(t, th) : yield* askModel(t, th); th.calls++; if (how.help) { th.asked = (th.asked ?? 0) + 1; if (!filled) (th.gaveUp ??= new Set()).add(t.id); }`);
  s = swap(s, '  if (how.model) tally.set(', '  if (filled) tally.set(');
  s = swap(s, 'function options(map, th,', part('fixes.js') + 'function options(map, th,');
  s = hormone(s, swap);
  s = swap(s, "strength: (pull === null ? habit : (habit + pull) / 2) /", "strength: fixPull(map, th, id) * (pull === null ? habit : (habit + pull) / 2) /");
  const E = new Function(s + extra + '\nreturn { SET, T, TEMPLATES, PUZZLES, PRACTICE, HARDER, HELD, OLD, SHORT, FRESH, REWORDED, newMap, runPass, solve, isRight, startThread, options, hop, average, sameAnswer, newMemory, teach, examplesFrom, fitsLines, byKey, recall, seenLines, shapeOf, lookUp, needsMet, find, askShape, chance, shuffled, hopSteps, learn, noteTry, lessonsOf, mark, unread, trusted, SIM, now, later, restedOn, linkPull, rank, winShare, askWords, CHANGE, SITUATION, useMemory: m => { MEMORY = m; } };')();
  Object.assign(E.SET, { fill: 'table', local: false, pretend: false, dropAfter: 20, dropRatio: 4, maxAsks: 8, ask: 'plain' }, set); return E;
}
