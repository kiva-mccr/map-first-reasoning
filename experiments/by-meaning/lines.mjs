// Every wording once or more, as single lines in their story, plus the traps. Shared by all scorers.
import { read } from '../../parts.mjs'; import { fresh } from '../self-improving/fresh.mjs';
import { FRAMES, TRAPS, reword } from './wordings.mjs'; import { shapesOf, candidates, reads } from './shapes.mjs';
export const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, T, newMap, HARDER, OLD, HELD, PRACTICE, PUZZLES, SHORT, FRESH, solve, solveSteps, later, isRight, runPass, shuffled };')();
const story = p => p.story.map(([s]) => s);
export const KNOWN = shapesOf(E.PRACTICE.filter(p => /^(nest|carry|drop|gifts|giver|most|least|next|cause|cups|liars|kinds|count)-/.test(p.id)).map(story));
/* Three stories for every wording, always the same ones. */
export function set(list) {
  const pool = fresh().filter(p => p.held === 'story' || p.held === 'mix'), out = [];
  for (const f of FRAMES) f[list].forEach((_, i) => { let n = 0; for (const p of E.shuffled(pool, 5, i)) { const lines = story(p), at = lines.findIndex(l => f.from.test(l)); if (at < 0) continue; if (n++ === 3) break;
    const r = reword(lines[at], list, (i + .5) / f[list].length); if (r.frame !== f.id) throw new Error(f.id); const now = lines.with(at, r.text); out.push({ frame: f.id, wording: r.wording, line: r.text, want: lines[at], lines: now }); } if (!n) console.log('no story for', f.id); });
  for (const t of TRAPS[list]) out.push({ frame: 'trap', wording: t, line: t, want: null, lines: [t, 'The dog wakes up.', 'The cat hides.', 'The snow melts.', 'The path clears.', 'Cal went to the yard.', 'Moss is a hen.'] });
  return out.map(x => ({ ...x, reads: reads(KNOWN, x.line, x.lines), options: candidates(KNOWN, x.line, x.lines) }));
}
if (process.argv[1].endsWith('lines.mjs')) { console.log([...KNOWN.keys()].join('\n')); for (const l of ['dev']) { const s = set(l), r = s.filter(x => x.want); console.log(l, r.length, 'lines; right one among the options:', r.filter(x => x.options.some(o => o.text === x.want)).length, 'options each', s.reduce((n, x) => n + x.options.length, 0) / s.length);
  const seen = new Set(); for (const x of s) if (x.reads || (x.want && !x.options.some(o => o.text === x.want))) { if (seen.has(x.wording)) continue; seen.add(x.wording); console.log(x.reads ? 'reads already' : 'MISSING', x.frame, x.line, '| want', x.want, '| has', x.options.slice(0, 3).map(o => o.text).join(' / ')); } } }
