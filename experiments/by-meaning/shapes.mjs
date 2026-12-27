// The wordings a memory knows, and the ways an unfamiliar line could be put into one of them. Nothing here judges meaning: that is the scorer's job.
// A part of a line is a name, a thing ("the red cup"), a number, a whole clause, or for "every" sentences a bare word.
const NUM = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve', SMALLS = new Set('the a an of to is are was were in it if and or not from them more than every that any each some'.split(' '));
export const low = s => s.toLowerCase().replace(/[.?!]+$/, '').replace(/,/g, ' ,').replace(/\s+/g, ' ').trim();
const say = (s, names) => s.split(' ').map(w => names.has(w) ? w.replace(/^./, c => c.toUpperCase()) : w).join(' ').replace(/ ,/g, ',').replace(/^./, c => c.toUpperCase()) + '.';
const namesIn = lines => new Set(lines.flatMap(s => (s.replace(/^(The|If|Every|Then|A|An|When|Whenever|Once|As|Each|Any|Inside|Nothing|Everything|According|Some|Few|No) /, '').match(/\b[A-Z][a-z]+/g) ?? []).map(w => w.toLowerCase())));
/* Cuts a line into parts and the words between them. With clauses, whole clauses are parts. */
function cut(text, names, clauses) {
  let s = ' ' + text + ' '; const parts = [], hold = (v, kind) => { const at = s.indexOf(' ' + v + ' '); if (at < 0) return; s = s.slice(0, at) + ` {${parts.push({ v, kind }) - 1}} ` + s.slice(at + v.length + 2); };
  for (const c of [...clauses].sort((a, b) => b.length - a.length)) hold(c, 'clause');
  s = s.replace(/ (the|an?) (?:(?:red|blue|green|white|black) )?(?!truth |liar )[a-z]+(?= )/g, (m, a) => ` {${parts.push({ v: m.trim(), kind: a === 'the' ? 'thing' : 'kind' }) - 1}}`);
  s = s.split(' ').map(w => names.has(w) ? `{${parts.push({ v: w, kind: 'name' }) - 1}}` : new RegExp(`^(${NUM})$`).test(w) ? `{${parts.push({ v: w, kind: 'number' }) - 1}}` : w).join(' ').trim();
  const order = [...s.matchAll(/\{(\d+)\}/g)].map(m => +m[1]); return { s: s.replace(/\{(\d+)\}/g, (_, i) => `{${order.indexOf(+i)}}`), parts: order.map(i => parts[i]) };
}
const wordy = s => /^every \w+ is /.test(s) && !/\{/.test(s);
/* known: Map of shape -> { s, kinds }. Built from the practice stories. */
export function shapesOf(stories) {
  const out = new Map(), add = (s, kinds, example) => { if (!out.has(s)) out.set(s, { s, kinds, example }); };
  for (const lines of stories) { const names = namesIn(lines); for (const l of lines) { const t = low(l); let m;
    if (m = /^if (.+?) , (.+)$/.exec(t)) { add('if {0} , {1}', ['clause', 'clause'], l); continue; }
    if (m = /^(\w+) says (.+)$/.exec(t)) { add('{0} says {1}', ['name', 'clause'], l); continue; }
    if (m = /^every (\w+) is afraid of (\w+)$/.exec(t)) { add('every {0} is afraid of {1}', ['word', 'word'], l); continue; }
    if (m = /^every (\w+) is a (\w+)$/.exec(t)) { add('every {0} is a {1}', ['word', 'word'], l); continue; }
    const c = cut(t, names, []); if (/ or /.test(c.s) || (c.parts.length === 1 && c.parts[0].kind === 'thing')) continue; add(c.s, c.parts.map(p => p.kind), l); } }
  return out;
}
const fits = (shape, text, names) => { const c = cut(text, names, []); return shape.s === c.s && shape.kinds.join() === c.parts.map(p => p.kind).join(); };
const permute = a => a.length < 2 ? [a] : a.flatMap((x, i) => permute([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
/* Is this line said in a known way already? A plain happening in a chain of rules ("The dog wakes up") counts if a rule uses it. */
export function reads(known, line, lines) {
  const t = low(line), names = namesIn(lines); if (/^if .+ , .+$/.test(t) || /^\w+ says the /.test(t) || /^every \w+ is (afraid of|a) \w+$/.test(t) || (/ or /.test(t) && / is in /.test(t))) return true;
  if ([...known.values()].some(k => !k.kinds.includes('clause') && !k.kinds.includes('word') && fits(k, t, names))) return true;
  return lines.some(l => l !== line && low(l).includes(t) && low(l) !== t);
}
/* Every way to say the line in a known shape. All its names, things and numbers must be used, each once. */
export function candidates(known, line, lines) {
  const t = low(line), names = namesIn(lines), out = new Map(), put = (k, vs, left) => { const s = k.s.replace(/\{(\d+)\}/g, (_, i) => vs[i]); out.set(s, { text: say(s, names), shape: k.s, left, frame: null, order: vs }); }, others = lines.filter(l => l !== line).map(low);
  const spans = new Set(), w = t.split(' ');
  for (let i = 0; i < w.length; i++) if (w[i] === 'the') for (let j = i + 3; j <= w.length; j++) { const v = w.slice(i, j).join(' '); if (v === t || v.endsWith(',')) continue;
    if (others.some(o => (' ' + o + ' ').includes(' ' + v + ' ') && !/^the \w+ (is|was)$/.test(v)) || [...known.values()].some(k => /^\{0\} is (not )?in \{1\}$/.test(k.s) && fits(k, v, names))) spans.add(v); }
  const long = [...spans].filter(v => ![...spans].some(o => o !== v && (' ' + o + ' ').includes(' ' + v + ' ')));
  for (const [n, c] of [cut(t, names, []), ...(long.length ? [cut(t, names, long)] : [])].entries()) {
    const kinds = c.parts.map(p => p.kind), left = c.s;
    for (const k of known.values()) {
      if (k.kinds.includes('word') || k.kinds.length !== kinds.length || [...k.kinds].sort().join() !== [...kinds].sort().join() || (n === 1) !== k.kinds.includes('clause')) continue;
      for (const vs of permute(c.parts)) if (vs.every((p, i) => p.kind === k.kinds[i])) put(k, vs.map(p => p.v), left);
    }
  }
  if (/^(every|each|any|all|some|few|no|most|\w+ \w+ every)\b/.test(t) && !w.some(x => names.has(x))) for (const k of known.values()) if (k.kinds.join() === 'word,word') {
    const ws = w.filter(x => !SMALLS.has(x) && x !== 'afraid'); for (const a of ws) for (const b of ws) if (a !== b && (/s$|^fire$/.test(b) || k.s.endsWith('a {1}'))) put(k, [a, b], ' ' + t.replace(a, '{0}').replace(b, '{1}'));
  }
  out.delete(t); return [...out.values()];
}
