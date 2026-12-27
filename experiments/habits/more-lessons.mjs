// Worked examples for the six further ways of thinking, all written with "From A and B, it follows that C". Practice puzzles only.
const low = s => s.toLowerCase().replace(/[.?]$/, '').replace(/,/g, ' ,').trim(), IF = s => /^if (.+?) , (.+)$/.exec(s)?.slice(1), m = (re, s) => re.exec(s)?.slice(1);
const list = l => l.length > 1 ? l.slice(0, -1).join(' , ') + ' or ' + l.at(-1) : l[0];
/* A new line may not name a thing that stands in neither fact: the memory can't learn that. So "Fay is not sick after the bread", not "the cause is not the bread". */
const after = (a, b) => { const x = m(/^(\w+) ate (.+)$/, a), y = m(/^(\w+) is (sick|not sick)$/, b); return x && y && x[0] === y[0] ? `${x[0]} is ${y[1]} after ${x[1]}` : null; };
/* Given two facts, what follows, for each way of thinking. */
export const JOINS = {
  difference: (a, b) => after(a, b) ?? (() => { const x = m(/^the cause is (.+ or .+)$/, a), y = m(/^\w+ is not sick after (.+)$/, b), all = x?.[0].split(/ , | or /); return all?.includes(y?.[0]) && `the cause is ${list(all.filter(f => f !== y[0]))}`; })(),            // Mill
  agreement: (a, b) => after(a, b) ?? (() => { const x = m(/^(\w+) is sick after (.+)$/, a), y = m(/^(\w+) is sick after (.+)$/, b); return x && y && x[0] !== y[0] && x[1] === y[1] && `${x[0]} and ${y[0]} are sick after ${x[1]}`; })(),      // Mill
  either: (a, b) => { const x = IF(a), y = IF(b); return x && y && x[1] === y[1] && x[0] !== y[0] && x[1]; },                                                                                              // Chrysippus
  seen: (a, b) => { const x = m(/^(\w+) saw (.+) in (.+)$/, a), y = m(/^(\w+) heard that (.+) is in (.+)$/, b); return x && y && x[1] === y[1] && `${x[1]} is in ${x[2]}`; },                                // Nyaya
  names: (a, b) => { const x = m(/^(the \w+) is (\w+)$/, a), y = m(/^(the \w+) is in (.+)$/, b); return x && y && x[0] === y[0] && `${x[1]} is in ${y[1]}`; },                                              // Frege
  onecause: (a, b) => { const x = IF(a), y = IF(b); return x && y && x[0] === y[0] && x[1] !== y[1] && x[0]; }                                                                                              // Ockham
};
const ANSWER = {
  difference: t => m(/^the cause is (?!not )(?:.* or )?(.+)$/, t)?.[0] ?? m(/^\w+ (?:ate|is (?:not )?sick after) (.+)$/, t)?.[0], agreement: t => m(/^(?:\w+ ate|.* (?:is|are) (?:not )?sick after) (.+)$/, t)?.[0],
  either: (t, x) => t.startsWith(x + ' is in ') && t.slice(x.length + 7), seen: (t, x) => t.startsWith(x + ' is in ') ? t.slice(x.length + 7) : m(/^\w+ (?:saw|heard that) (.+?)(?: is)? in (.+)$/, t)?.[1],
  names: (t, x) => t.startsWith(x + ' is in ') ? t.slice(x.length + 7) : m(/^the \w+ is in (.+)$/, t)?.[0], onecause: (t, x, made) => IF(t)?.[0] ?? (made ? t : null)
};
export function lessons(p) {
  const facts = p.story.map(([s], i) => ({ label: 's' + (i + 1), text: low(s) })), rows = [], seen = new Set(facts.map(f => f.text)), about = m(/(the \w+|\b(?:ana|ben|cal|dora|eli|fay|gus|hana|ivo|june|kai|lena|max|nia|omar|pia))$/, low(p.ask))?.[0];
  const add = (id, from, by, text) => { const label = id + ':' + from.map(f => f.label).join('+'); if (rows.some(r => r[1] === label) || id !== 'answer' && seen.has(text)) return; seen.add(text); rows.push([id, label, Object.fromEntries(Object.entries(by).map(([b, w]) => [b, [w, from[0].label]])), null, { true: id !== 'answer' || text === low(p.answer), from: from.map(f => f.label) }]); if (id !== 'answer') facts.push({ label, text, made: true }); };
  for (let was = -1; was !== facts.length;) { was = facts.length; for (const a of [...facts]) for (const b of [...facts]) if (a !== b) {
    const c = JOINS[p.family](a.text, b.text); if (c) add('follows', [a, b], { 'fact 1': a.text, 'fact 2': b.text, 'new fact': c }, c);
  } }
  for (const f of [...facts]) { const v = ANSWER[p.family](f.text, about, f.made); if (v) add('answer', [f], { thing: v }, v); }
  return rows;
}
