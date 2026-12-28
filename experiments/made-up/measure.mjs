// How often a filled blank is false in a saved run of the page (.jsonl), by who filled it, and what that does to the answers. Never-practised puzzles only, bAbI left out. node measure.mjs <run.jsonl>
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline'; import { engine, FREE } from './engine.mjs'; import { world, judge, FALSE } from './truth.mjs';
const E = engine(', FRESH, REWORDED'), P = new Map([...E.PUZZLES, ...E.THINKING.held].map(p => [p.id, p])), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), free = new Set(FREE);
/* The words in each blank, read back from the sentence. */
export function blanks(t, s) { const names = [], re = new RegExp('^' + E.T[t].text.replace(/\.$/, '').split(/(\[[^\]]+\])/).map(q => { const m = /^\[(.+)\]$/.exec(q); if (!m) return esc(q); if (names.includes(m[1])) return `\\k<b${names.indexOf(m[1])}>`; names.push(m[1]); return `(?<b${names.length - 1}>.+${t === 'follows' && m[1] !== 'new fact' ? '' : '?'})`; }).join('') + '\\.?$', 'i'), m = re.exec(s); return m && Object.fromEntries(names.map((n, i) => [n, m.groups['b' + i]])); }
const by = { 'the LLM': {}, 'the memory': {} }, step = {}, all = [], add = (o, k) => { o[k] = (o[k] ?? 0) + 1; };
for await (const l of createInterface({ input: createReadStream(process.argv[2]) })) {
  if (!l.startsWith('{"type":"puzzle"')) continue; const d = JSON.parse(l), p = P.get(d.id); if (d.part !== 'fresh' || d.id.startsWith('m-') || !p) continue;
  const W = world(p), off = p.story.length + 1, wrote = new Set(d.asks.filter(a => a.wrote).map(a => a.at)), bad = new Set(); let rests = false, first = null;
  d.path.forEach((s, i) => { const n = off + i + 1; if (s.step === 'check') bad.add(n); if (free.has(s.step)) return; const b = blanks(s.step, s.sentence), v = b ? judge(W, p, s.step, b) : 'N', who = wrote.has(n) ? 'the LLM' : 'the memory', from = s.copied.some(c => bad.has(c)); add(by[who], v ?? 'not sorted'); add(step[`${who} ${s.step}`] ??= {}, v ?? 'not sorted'); if (FALSE.has(v)) { bad.add(n); if (from) add(by[who], 'built on a false one'); first ??= who; if (s.used) rests = true; } });
  all.push({ ok: d.right, none: d.answer === null, rests });
}
const pc = (l, f) => (100 * l.filter(f).length / l.length).toFixed(0) + '%', w = all.filter(x => !x.ok);
for (const k in by) { const { T = 0, O = 0, F = 0, N = 0 } = by[k], n = T + O + F + N; console.log(k, by[k], `false ${(100 * (F + N) / n).toFixed(1)}%, outdated ${(100 * O / n).toFixed(1)}%`); } for (const k of Object.keys(step).sort()) console.log('  ', k, JSON.stringify(step[k]));
console.log(all.length, 'puzzles, right', pc(all, x => x.ok)); for (const [n, f] of [['rests on a false thought', x => x.rests], ['rests on none', x => !x.rests]]) { const l = all.filter(f); console.log(n, l.length, 'right', pc(l, x => x.ok)); } console.log('wrong', w.length, 'of these rest on a false thought', pc(w, x => x.rests), 'no answer', pc(w, x => x.none));
