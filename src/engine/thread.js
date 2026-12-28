function startThread(p) {
  const lines = p.story.map(([sentence, kind], i) => ({
    n: i + 1,
    label: 's' + (i + 1),
    template: null,
    sentence,
    kind,
    fillers: [],
    ...(p.said?.[i] ? { said: p.said[i] } : {})
  })); // said: the line as it was written, if it was read by meaning (meaning.js)
  lines.push({
    n: lines.length + 1,
    label: 'q',
    template: null,
    sentence: p.ask,
    kind: 'question',
    asks: true,
    fillers: []
  });
  return { puzzle: p, lines, last: 'start', hops: [], skip: new Set(), done: false, answer: null, calls: 0, tried: 0 };
}
/* What the lines of a thread hold: how many of each kind, and every word. Lines are only ever added, so only new ones
   are read. */
const holding = new WeakMap();
function heldBy(lines) {
  const h = keep(holding, lines, () => ({ read: 0, count: {}, words: new Set() }));
  for (; h.read < lines.length; h.read++) {
    const l = lines[h.read];
    (l.kinds ?? [l.kind]).forEach(k => {
      h.count[k] = (h.count[k] || 0) + 1;
    });
    lower(l.sentence)
      .split(/[^a-z]+/)
      .forEach(w => h.words.add(w));
  }
  return h;
}
function needsMet(t, lines) {
  const { count, words } = heldBy(lines);
  const asked = {};
  for (const need of t.needs) {
    if (Array.isArray(need)) {
      if (!need.some(k => count[k])) return false;
    } else {
      asked[need] = (asked[need] || 0) + 1;
      if ((count[need] || 0) < asked[need]) return false;
    }
  }
  return !t.triggers.length || t.triggers.some(w => words.has(w));
}
/*{{src/unused.js}}*/
/* What the hop table would write for this template now: a filling that is not in the thread yet, about what was asked
   if there is one, and among those the one that uses the newest line. Returns null when there is none. */
function lookUp(t, th) {
  let best = null;
  let bestNew = 0;
  let bestSide = true;
  const at = label => th.lines.find(l => l.label === label || l.labels?.includes(label));
  for (const [id, label, blanks, after, about] of th.puzzle.table) {
    if (id !== (t.base ?? t.id) || at(label) || (after && !at(after))) continue;
    if (
      about?.from?.some(s => !at(s)) ||
      (about?.spends &&
        th.lines.some(l =>
          l.spent
            ? l.spent.some(([x, from]) => x === id && from?.includes(about.spends))
            : (l.base ?? l.template) === id && l.from?.includes(about.spends)
        ))
    )
      continue;
    let newest = Math.max(0, ...(about?.from ?? []).map(s => at(s).n));
    let ok = true;
    const side = !!about?.side;
    const fillers = Object.entries(blanks).map(([blank, [words, source]]) => {
      if (source === null) return { blank, words, line: null };
      const l = at(source);
      if (!l) {
        ok = false;
        return null;
      }
      newest = Math.max(newest, l.n);
      return { blank, words, line: l.n };
    });
    if (!ok || !newest) continue;
    if (!best || (side !== bestSide ? !side : newest > bestNew)) {
      bestNew = newest;
      bestSide = side;
      best = { label, fillers, from: about?.from };
    }
  }
  if (!best) return null;
  if (t.lock && !best.fillers.some(f => f.blank === t.lock[0] && f.words === t.lock[1])) return null;
  /* A slip in an earlier line is carried on: what is copied from that line is copied as it now reads. */
  const swaps = [];
  const base = t.base ?? t.id;
  best.fillers.forEach(f => {
    const from = f.line && th.lines[f.line - 1].swaps;
    if (from?.length) {
      const w = swapped(f.words, from);
      if (lower(th.lines[f.line - 1].sentence).includes(lower(w))) f.words = w;
      from.forEach(s => swaps.includes(s) || swaps.push(s));
    }
  });
  if (swaps.length)
    best.fillers.forEach(f => {
      if (f.line === null) f.words = swapped(f.words, swaps);
    });
  return { ...best, base, swaps, sentence: wording(t, best.fillers) };
}
const wording = (t, fillers) => {
  const by = Object.fromEntries(fillers.map(f => [f.blank, f.words]));
  return t.text.replace(/\[([^\]]+)\]/g, (_, b) => by[b]).replace(/^./, c => c.toUpperCase());
};
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const swapped = (words, swaps) =>
  swaps.reduce(
    (w, [a, b]) => w.replace(new RegExp(`\\b(${esc(a)}|${esc(b)})\\b`, 'gi'), x => (lower(x) === lower(a) ? b : a)),
    words
  );
