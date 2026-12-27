// How many blanks does the memory fill right on puzzles it was not taught from? Each row of a table is asked for once, with its own lines.
import { writeFileSync } from 'node:fs';
import { engine } from './engine.mjs';
import { fresh } from './fresh.mjs';
const E = engine(), IDLE = new Set(['goal', 'split', 'need', 'check']),   // steps whose blanks are made up, not read; most of them never lead to an answer
  show = process.argv.includes('show');
export function cover(mem, puzzles, bad) {
  const r = { right: 0, wrong: 0, none: 0 };
  for (const p of puzzles) for (const x of E.examplesFrom(p)) {
    if (IDLE.has(x.t)) continue;
    const said = new Set(); for (const q of mem.patterns.values()) if (q.t === x.t && q.src.length === x.from.length) for (const h of E.fitsLines(q, x.from, x.ask)) if (h.took.every((l, i) => l === x.from[i])) said.add(E.byKey(h.by));
    const k = !said.size ? 'none' : said.has(E.byKey(x.by)) ? 'right' : 'wrong'; r[k]++; if (k !== 'right') bad?.push([k, p.id, x.t, x.from.map(l => l.text).join(' + '), JSON.stringify(x.by), [...said].join()]);
  }
  return r;
}
const t0 = Date.now(), mem = E.teach(E.newMemory(), E.PRACTICE.flatMap(E.examplesFrom));
console.log('taught', mem.taught, 'examples ->', mem.patterns.size, 'patterns', Date.now() - t0, 'ms');
if (show) for (const p of mem.patterns.values()) console.log(p.t, '|', p.src.join(' + '), '=>', JSON.stringify(p.out), p.ask ?? '');
const held = k => fresh().filter(p => p.held === k), table = {}, babi = l => l.filter(p => /babi/.test(p.id)), notBabi = l => l.filter(p => !/babi/.test(p.id));
for (const [n, l] of [['practised', E.PRACTICE], ['new stories', held('story')], ['new wording', held('wording')], ['mixes', held('mix')], ['short fresh', notBabi(E.FRESH)], ['reworded chase', E.REWORDED], ['bAbI', [...babi(E.SHORT), ...babi(E.FRESH)]]]) {
  const bad = []; const r = cover(mem, l, bad), all = r.right + r.wrong + r.none; table[n] = { rows: all, ...r }; console.log(n.padEnd(15), all, 'rows: right', (100 * r.right / all).toFixed(1), 'wrong', (100 * r.wrong / all).toFixed(1), 'unknown', (100 * r.none / all).toFixed(1)); if (process.argv.includes('bad')) bad.slice(0, 14).forEach(b => console.log('   ', b.join(' | ').slice(0, 260)));
}
writeFileSync(new URL('results/coverage.json', import.meta.url), JSON.stringify({ examples: mem.taught, patterns: mem.patterns.size, table }, null, 1));
