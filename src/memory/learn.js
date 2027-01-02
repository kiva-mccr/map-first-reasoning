/* A memory holds the examples and the patterns drawn from them. A pattern may not contradict any example: if it does,
   one of its gaps is filled in again, words like "taller" before names, and for an answer the shape of the question may
   be fixed too. caches holds what recall found, until the memory learns something new. It is not part of the map. */
const caches = new WeakMap();
const blank = () => ({ examples: new Map(), patterns: new Map(), taught: 0 });
/* A new memory knows the worked examples of the easy puzzles, or with SET.starter 'all' those of every practice puzzle,
   the same ones the map thinks with when no model is loaded. 'none' starts empty. Held-back puzzles are never among
   them. */
const newMemory = () => {
  const mem = blank();
  if (SET.starter !== 'none') teach(mem, (SET.starter === 'all' ? PRACTICE : OLD).flatMap(examplesFrom));
  return mem;
};
/* With SET.lessons 'on' a memory, new or old, is also taught the worked examples of the thinking puzzles, each kind
   once. SET.rooms 'on' does the same with the escape rooms. mem.lessons says which kinds it was given, and how many puzzles the map had seen by then. */
const memoryOf = map => {
  const mem = (map.memory ??= newMemory());
  if (SET.sums !== 'exact') delete mem.exact;
  else if (!mem.exact) redoSums(mem);
  if (SET.lessons === 'on') giveLessons(map, mem, THINKING);
  if (SET.rooms === 'on') giveLessons(map, mem, ROOMS);
  return mem;
};
function giveLessons(map, mem, { families, puzzles }) {
  const given = mem.lessons ?? {};
  const kinds = Object.keys(families).filter(k => !Object.hasOwn(given, k) && puzzles.some(p => p.family === k));
  if (!kinds.length) return;
  mem.lessons = { ...given, ...Object.fromEntries(kinds.map(k => [k, map.puzzlesSeen])) };
  teach(mem, puzzles.filter(p => kinds.includes(p.family)).flatMap(examplesFrom));
}
// what a map was given when it saved only "true"; when is not known
const FIRST_LESSONS = ['test', 'suppose', 'counter', 'plan', 'apart', 'explain'];
const linesKey = x =>
  x.t + '|' + x.from.map(l => l.kind + ':' + l.text).join('|') + (x.t === 'answer' ? '|' + x.ask : '');
const byKey = by =>
  JSON.stringify(
    Object.entries(by)
      .map(([b, w]) => [b, low(w)])
      .sort()
  );
function wrongOn(p, examples) {
  for (const e of examples.values())
    if (e.x.t === p.t && e.x.from.length === p.src.length)
      for (const hit of fitsLines(p, e.x.from, e.x.ask))
        if (hit.took.every((l, i) => l === e.x.from[i]) && !e.says.has(byKey(hit.by))) return true;
  return false;
}
/* Two examples that read the same except in one or two places show that those places are gaps too. */
function differences(p, q) {
  if (p.t !== q.t || p.src.length !== q.src.length || p.kinds.join() !== q.kinds.join()) return null;
  const a = p.src.join(' | ').split(' ');
  const b = q.src.join(' | ').split(' ');
  if (a.length !== b.length) return null;
  const found = new Set();
  for (let i = 0; i < a.length; i++)
    if (a[i] !== b[i]) {
      if (/[{|]/.test(a[i] + b[i]) || SPLITS.has(a[i]) || SPLITS.has(b[i])) return null;
      found.add(ARTICLE.has(a[i - 1]) ? a[i - 1] + ' ' + a[i] : a[i]);
    }
  return found.size && found.size < 3 ? [...found] : null;
}
function draw(mem, x) {
  const title = v => v.split(' ').some(w => ARTICLE.has(w) || x.names.has(w));
  const attempt = more => {
    const first = patternOf(x, new Set(), more);
    if (first.lost) return null;
    const vars = [...first.vars].sort((a, b) => title(a) - title(b));
    const tries = [[]];
    if (x.t === 'answer') tries.push(['?']);
    vars.forEach(v => tries.push([v]));
    if (x.t === 'answer') vars.forEach(v => tries.push(['?', v]));
    vars.forEach((v, i) => vars.slice(i + 1).forEach(w => tries.push([v, w])));
    tries.push([...vars, '?']);
    for (const f of tries) {
      const p = patternOf(x, new Set(f), more);
      if (mem.patterns.has(p.key)) return p;
      if (!wrongOn(p, mem.examples)) return { ...p, x };
    }
    return null;
  };
  let p = attempt([]);
  if (!p) return null;
  const more = new Set();
  for (let round = 0; round < 3; round++) {
    let wider = null;
    for (const q of mem.patterns.values()) {
      const d = differences(p, q);
      if (d) {
        const w = attempt([...more, ...d]);
        if (w && w.key !== p.key && w.vars.length > more.size) {
          d.forEach(v => more.add(v));
          wider = w;
          break;
        }
      }
    }
    if (!wider || wider.gaps.length <= p.gaps.length) break;
    p = wider;
  }
  if (!mem.patterns.has(p.key))
    mem.patterns.set(p.key, x.trial ? { ...p, trial: true, helped: new Set(), failed: new Set() } : p);
  if (SET.idle === 'aside') {
    const q = mem.patterns.get(p.key);
    delete q.aside;
    if (mem.turns) q.from = mem.turns;
  }
  return mem.patterns.get(p.key);
}
/* Returns the pattern each example led to, or null where it taught nothing new. */
function teach(mem, given) {
  const all = given.map(exactExample);
  const xs = all.filter(Boolean);
  const drawn = new Map();
  const before = SET.kin === 'on' ? unified(mem).key : '';
  for (const x of xs) {
    const k = linesKey(x);
    const e = mem.examples.get(k) ?? { x, says: new Set() };
    if (e.says.has(byKey(x.by))) continue;
    e.says.add(byKey(x.by));
    mem.examples.set(k, e);
    mem.taught++;
    x.fresh = true;
  }
  if (SET.kin === 'on') {
    xs.filter(x => x.fresh).forEach(x => speakFor(mem, x, x.puzzle ?? linesKey(x)));
    readAgain(mem, before);
  }
  const redo = [];
  for (const [k, p] of mem.patterns)
    if (wrongOn(p, new Map(xs.filter(x => x.fresh).map(x => [linesKey(x), mem.examples.get(linesKey(x))])))) {
      mem.patterns.delete(k);
      redo.push(p.x);
    }
  for (const x of [...redo, ...xs.filter(x => x.fresh)]) {
    delete x.fresh;
    drawn.set(x, draw(mem, x));
  }
  caches.delete(mem);
  return all.map(x => drawn.get(x) ?? null);
}
/* An example with its total worked out, or null if its numbers can't be right. */
const exactExample = x => {
  const by = exactly(x.t, x.by);
  return by === x.by ? x : by && { ...x, by };
};
/* A memory that learned while totals were still written: its examples get exact ones, and the patterns drawn from a
   wrong one, or that took a total for a word, are drawn again. They keep the trust they earned. */
function redoSums(mem) {
  mem.exact = true;
  const moved = new Set();
  for (const [k, e] of mem.examples) {
    const { t } = e.x;
    if (!SUMS[t] && t !== 'follows') continue;
    const says = [...e.says].map(s => exactly(t, Object.fromEntries(JSON.parse(s)))).filter(Boolean);
    const x = exactExample(e.x);
    if (x === e.x && says.length === e.says.size && says.every(by => e.says.has(byKey(by)))) continue;
    if (says.length) mem.examples.set(k, { x: x ?? { ...e.x, by: says[0] }, says: new Set(says.map(byKey)) });
    else mem.examples.delete(k);
  }
  for (const [k, p] of mem.patterns) {
    const x = exactExample(p.x);
    if (x === p.x && (!SUMS[p.t] || p.out.total?.sum === Number(SUMS[p.t][2]))) continue;
    mem.patterns.delete(k);
    if (x) moved.add({ ...p, x });
  }
  for (const p of moved) {
    const q = draw(mem, p.x);
    if (!q) continue;
    if (!p.trial) delete q.trial;
    else if (q.trial) p.helped.forEach(id => q.helped.add(id));
  }
  caches.delete(mem);
}
