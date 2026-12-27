// The engine of src/ with the chosen habits put in. With none, it is the engine as it is.
import { readFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { STEPS, CLAIMS, HABITS } from './habits.mjs';
import { rowsFor } from './lessons.mjs';
import { practice } from './puzzles.mjs';
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once in src/: ' + a.slice(0, 80)); return s.replace(a, () => b); };
/* habits: names from HABITS. words 'old' teaches the new kinds with the map's own "it follows" step instead; 'none' gives no lesson of that sort. */
export function engine(habits = [], { words = 'none', set = {}, shared = false } = {}) {
  const ids = new Set(habits.flatMap(h => HABITS[h].steps)), extra = STEPS.filter(t => ids.has(t.id)), judged = extra.filter(t => ['settled', 'choice'].includes(t.id));
  let s = read('src/engine.js');
  if (extra.length) {
    s = swap(s, '/* ===== Firmware:', `const EXTRA = ${JSON.stringify(extra)}, isX = id => +id.split('>').some(x => EXTRA.some(t => t.id === x));\n/* ===== Firmware:`);
    s = swap(s, '].concat(PACK.templates)', '].concat(PACK.templates, EXTRA)');
    s = swap(s, "(FROM.flatMap(a => TO.map(b => a + '>' + b)));", "(FROM.flatMap(a => TO.map(b => a + '>' + b))).sort((a, b) => isX(a) - isX(b));");      // old links keep their numbers
    s = swap(s, "const CLAIM = { event:", `const CLAIM = { ...${JSON.stringify(CLAIMS)}, event:`);
  }
  if (judged.length) {
    s = swap(s, 'function call(map, t, th, attempt, slips) {', readFileSync(new URL('judge.js', import.meta.url), 'utf8') + "\nfunction call(map, t, th, attempt, slips) {\n  if (JUDGED.has(t.id)) return judge(t, th);");
    s = swap(s, '  walk(end.n);\n', '  walk(end.n);\n  th.lines.forEach(l => { if (JUDGED.has(l.template) && seen.has(l.fillers[0].line)) seen.add(l.n); });\n');              // a remark shares the credit and blame of the line it is about
  }
  s = swap(s, 'replace(/^(The|If|Every|Then|A|An) /', 'replace(/^(The|If|Every|Then|A|An|To) /');                                                        // "To" at the start of a line is no name
  const E = new Function(s + '\nreturn { SET, MEM, T, TEMPLATES, PRACTICE, HARDER, OLD, HELD, newMap, solve, startThread, options, place, isRight, shuffled, chance, average, lookUp, find };')();
  Object.assign(E.SET, { fill: 'memory', starter: 'all' }, set);
  const has = id => id in E.T && (id === 'follows' ? words === 'old' : !['goal', 'need'].includes(id) || ids.has('+' + id));
  E.taught = practice().map(p => ({ ...p, table: rowsFor(p, has, words === 'old' ? 'old' : 'habit') }));
  /* shared: every arm also gets the examples of the steps it already had from both ways of writing the lessons, so that the arms differ only in the habit or the "it follows" step. */
  const usual = id => id in none.T && !['follows', 'goal', 'need'].includes(id), none = shared && (habits.length === 8 && words === 'none' ? E : engine(Object.keys(HABITS)));
  const common = shared ? ['habit', 'old'].flatMap(w => practice().map(p => ({ ...p, table: rowsFor(p, () => true, w) })).flatMap(none.MEM.examplesFrom)).filter(x => usual(x.t) && !STEPS.some(t => t.id === x.t)) : [];
  E.start = (seed, withNew = true) => { const map = E.newMap(seed), mem = E.MEM.memoryOf(map); if (withNew) E.MEM.teach(mem, [...E.taught.flatMap(E.MEM.examplesFrom), ...common]); return map; };
  return E;
}
