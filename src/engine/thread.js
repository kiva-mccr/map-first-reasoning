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
/* What the lines of a thread hold: how many of each kind, every word, and which line has which label. Lines are only
   ever added, so only new ones are read. */
const holding = new WeakMap();
function heldBy(lines) {
  const h = keep(holding, lines, () => ({ read: 0, count: {}, words: new Set(), at: new Map() }));
  for (; h.read < lines.length; h.read++) {
    const l = lines[h.read];
    (l.kinds ?? [l.kind]).forEach(k => {
      h.count[k] = (h.count[k] || 0) + 1;
    });
    for (const w of wordsOf(l.sentence)) h.words.add(w);
    for (const label of [l.label, ...(l.labels ?? [])]) if (!h.at.has(label)) h.at.set(label, l);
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
/* The rows of a puzzle's table for one step. */
const tables = new WeakMap();
const rowsFor = (table, id) => keep(tables, table, () => Map.groupBy(table, row => row[0])).get(id) ?? [];
/* What the hop table would write for this template now: a filling that is not in the thread yet, about what was asked
   if there is one, and among those the one that uses the newest line. Returns null when there is none. */
function lookUp(t, th) {
  let best = null;
  let bestNew = 0;
  let bestSide = true;
  const lineOf = heldBy(th.lines).at;
  const at = label => lineOf.get(label);
  for (const [id, label, blanks, after, about] of rowsFor(th.puzzle.table, t.base ?? t.id)) {
    if (at(label) || (after && !at(after))) continue;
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
  const meant = best.fillers.find(f => f.blank === 'total')?.words;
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
  const line = { ...best, base, swaps, sentence: wording(t, best.fillers) };
  return sumOf(t) ? exactLine(t, { ...line, meant }) : line;
}
const wording = (t, fillers) => fillSentence(t.text, Object.fromEntries(fillers.map(f => [f.blank, f.words])));
/* Every "a" in the words becomes "b", and every "b" becomes "a". */
const swapRules = new Map();
const swapRule = (a, b) =>
  keepText(swapRules, a + '|' + b, () => new RegExp(`\\b(${escapeRe(a)}|${escapeRe(b)})\\b`, 'gi'));
const swapped = (words, swaps) =>
  swaps.reduce((w, [a, b]) => w.replace(swapRule(a, b), x => (lower(x) === lower(a) ? b : a)), words);
