/* ===== The story-only rule =====
   With SET.whole 'on' a blank may only be filled with a whole name, thing, number or clause that stands in the story or
   in an earlier line, and only with the sort of words the worked examples put in that blank. It judges what the memory
   and the LLM offer in the same way. Where no example shows a blank, nothing is held back.
   The trial behind it is experiments/made-up/. */
const PAIRED = new Set(['cup', 'room']); // the second word of a thing named by two, such as "the living room"
const COPIED = new Set(['answer', 'event']); // steps that copy a line as it is
const JOINED = new Set(['new fact', 'what is left']); // blanks whose clause is put together from several lines
const sortOf = (w, names) => {
  const words = w.split(' ');
  if (names.has(w)) return 'a name';
  if (NUMBERS.includes(w) || (SET.sums === 'exact' && isNumber(w))) return 'a number';
  if (/^(?:the|a|an) /.test(w) && words.length < 4 && !words.some(x => SPLITS.has(x))) return 'a thing';
  return words.length > 1 ? 'a clause' : 'a word';
};
/* The build of a clause: N for a name, T for a thing, w for another word, and small words as they are. With texts it is
   null if a part stands in none of them and is no word the blank brings along itself (own). */
function buildOf(w, names, texts, own) {
  const out = [];
  const words = w.replace(/ ,/g, ',').replace(/,/g, ' ,').split(' ').filter(Boolean);
  const told = part => !texts || texts.some(s => within(part, s));
  for (let i = 0; i < words.length; i++) {
    const x = words[i];
    if (names.has(x)) out.push('N');
    else if (x === 'the' && words[i + 1]) {
      const thing = words.slice(i, i + (PAIRED.has(words[i + 2]) ? 3 : 2));
      if (!told(thing.join(' '))) return null;
      out.push('T');
      i += thing.length - 1;
    } else if (LITTLE.has(x) || SPLITS.has(x)) out.push(x);
    else {
      if (!told(x) && !NUMBERS.includes(x) && !own.has(x)) return null;
      out.push('w');
    }
  }
  return out.join(' ').replace(/T(?: , T)* ,? ?or T/g, 'T'); // a list of things counts as one
}
/* What the examples put in each blank of each step. Lessons still on trial don't count. */
const shown = new WeakMap();
function shownIn(mem) {
  const had = shown.get(mem);
  if (had?.of === mem.examples && had.size === mem.examples.size) return had.steps;
  const steps = {};
  for (const { x } of mem.examples.values()) {
    if (x.trial) continue;
    for (const [b, said] of Object.entries(x.by)) {
      const w = low(said);
      const e = ((steps[x.t] ??= {})[b] ??= { sorts: new Set(), builds: new Set(), pairs: new Set(), own: new Set() });
      e.sorts.add(sortOf(w, x.names));
      e.builds.add(buildOf(w, x.names));
      for (const v of w.split(' '))
        if (!x.names.has(v) && !x.from.some(l => within(v, l.text)) && !within('the ' + v, w)) e.own.add(v);
      if (b === 'that') e.pairs.add(low(x.by.this) + ' ' + w);
    }
  }
  shown.set(mem, { of: mem.examples, size: mem.examples.size, steps });
  return steps;
}
function isWhole(mem, id, by, th) {
  const blanks = shownIn(mem)[id];
  if (!blanks || MADE_UP.has(id) || COPIED.has(id)) return true;
  const names = namesIn(th.puzzle);
  const texts = seenLines(th.lines)
    .filter(l => l.kind !== 'ask' && l.kind !== 'goal')
    .map(l => l.text);
  return Object.entries(by).every(([b, said]) => {
    const w = low(said);
    const e = blanks[b];
    if (!e || b === 'total') return true; // a total is worked out, so it need not stand anywhere
    if (b === 'that') return e.pairs.has(low(by.this) + ' ' + w); // taller goes with shorter
    if (T[id].blanks[b]?.[0] === 'whole') return true; // a line copied as it is
    const sort = sortOf(w, names);
    if (!e.sorts.has(sort)) return false;
    if (JOINED.has(b)) return e.builds.has(buildOf(w, names, texts, e.own));
    return texts.some(s => within(w, s)) && (sort !== 'a clause' || e.builds.has(buildOf(w, names)));
  });
}
const held = (mem, id, by, th) => SET.whole === 'on' && !isWhole(mem, id, by, th);
