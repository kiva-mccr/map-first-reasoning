/* ===== Asking for help =====
   With how.help the map may also pick a step its memory cannot fill, and then a language model fills it. That is the only place a
   model is used. What it writes becomes a lesson only if the thought ended right and rested on it. A lesson is on trial until it
   has helped on two other puzzles, and it is dropped if it mostly ends in wrong answers. */
const MADE_UP = new Set(['goal', 'split', 'need', 'check']);              // their blanks are invented, so there is nothing to look up or to teach
/* A step is only worth a question if the memory has no pattern at all that fits these lines. If one fits, the step is known and there
   is simply nothing new to say. The answer is the exception: it is asked for when the newest thing worked out has an unknown shape. */
const known = (t, pool, ask) => [...MEMORY.patterns.values()].some(p => p.t === t && (MEMORY.trials || trusted(p)) && fitsLines(p, pool, ask).length > 0);
const knows = (t, th) => {
  const lines = seenLines(th.lines), ask = shapeOf(th.puzzle);
  if (t.id === 'event') { const next = linesFor(t, 'X', th.lines)[0]; return !next || known('event', [lines[next.n - 1]], ask); }        // the next happening is what counts
  if (t.id === 'answer') { const from = answerLine(th, lines); return !!from && known('answer', [from], ask); }
  return known(t.id, lines, ask);
};
const canAsk = (t, th) => !MADE_UP.has(t.id) && (th.asked ?? 0) < SET.maxAsks && !th.gaveUp?.has(t.id) && hasSource(t, th.lines) && !knows(t, th);
const trusted = p => !p.trial || p.helped.size >= 2;
/* The fewest lines that hold all the words the model copied. */
function sourcesOf(t, by, lines) {
  const need = Object.entries(by).filter(([b]) => T[t].blanks[b] && T[t].blanks[b][0] !== 'open').map(([, w]) => low(w)), pool = lines.filter(l => l.kind !== 'ask' && l.kind !== 'goal'), hits = need.map(w => pool.filter(l => within(w, l.text)));
  if (hits.some(h => !h.length)) return null;
  const took = []; for (const h of [...hits].sort((a, b) => a.length - b.length)) if (!h.some(l => took.includes(l))) took.push(h[h.length - 1]);
  if (t === 'rule' || t === 'because' || t === 'ruleout' || t === 'liar') { const other = pool.find(l => !took.includes(l) && took.length === 1 && shareWord({ sentence: l.text }, { sentence: took[0].text })); if (other) took.push(other); }
  return took;
}
function lessonsOf(th) {
  const rested = restedOn(th), lines = seenLines(th.lines), names = namesIn(th.puzzle), ask = shapeOf(th.puzzle), out = [];
  for (const h of th.hops) { const l = th.lines[h.line - 1]; if (!l.asked || !rested.has(l.n)) continue;
    const by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words])), from = sourcesOf(l.template, by, lines.slice(0, l.n - 1)); if (from) out.push({ t: l.template, by, from, ask, names, puzzle: th.puzzle.id }); }
  return out;
}
/* After a thought: patterns that were used get their mark, and those on trial that mostly fail are dropped. */
function mark(mem, th, right) {
  const rested = restedOn(th); let dropped = 0;
  for (const h of th.hops) { const l = th.lines[h.line - 1], p = l.by && mem.patterns.get(l.by); if (!p || !rested.has(l.n)) continue;
    p.helped ??= new Set(); p.failed ??= new Set(); if (right) { if (th.puzzle.id !== p.x.puzzle) p.helped.add(th.puzzle.id); p.failed.delete(th.puzzle.id); } else p.failed.add(th.puzzle.id);
    if (p.trial && p.failed.size >= SET.dropAfter && p.failed.size > SET.dropRatio * p.helped.size) { mem.patterns.delete(l.by); dropped++; } }
  if (dropped) mem.cache = new Map(); return dropped;
}
/* A story line that no remembered shape can take in: the plainest sign of being out of its depth. */
const unread = (mem, p) => seenLines(startThread(p).lines).filter(l => l.kind !== 'ask' && ![...mem.patterns.values()].some(q => trusted(q) && q.t !== 'answer' && !MADE_UP.has(q.t) && ready(q).some((re, i) => (q.kinds[i] === l.kind) && re.test(l.text)))).length;
/* A stand-in for a small model: writes what the table would for lines that are in the thread, and gets SIM.wrong of them wrong,
   always the same ones. */
const SIM = { wrong: 0 };
function pretend(t, th) {
  const lines = seenLines(th.lines), said = new Set(th.lines.map(l => lower(l.sentence))); let best = null, news = -1;
  for (const x of keep(SIM.rows ??= new WeakMap(), th.puzzle, () => examplesFrom(th.puzzle))) if (x.t === t.id) {
    const at = x.from.map(f => lines.find(l => l.kind === f.kind && l.text === f.text)); if (at.some(l => !l) || said.has(lower(put(t.text, x.by)))) continue;
    const n = Math.max(...at.map(l => l.n)); if (n > news) { news = n; best = x.by; }
  }
  if (!best) return null; let by = { ...best }; const names = Object.keys(by);
  if (chance(hash(th.puzzle.id + t.id + JSON.stringify(best)), 41) < SIM.wrong) {                // the wrong words from the same story
    const pool = phrases(th.lines.filter(l => !l.asks)).filter(w => w.split(' ').length <= 3), b = names[Math.floor(chance(hash(th.puzzle.id + t.id), 43) * names.length)]; by[b] = pool[Math.floor(chance(hash(th.puzzle.id + t.id), 47) * pool.length)];
  }
  return { fillers: names.map(b => ({ blank: b, words: by[b], line: (lines.filter(l => within(low(by[b]), l.text)).pop() ?? {}).n ?? null })), sentence: put(t.text, by).replace(/^./, c => c.toUpperCase()) };
}
function* askModel(t, th) {
  const r = SET.pretend ? pretend(t, th) : yield* (SET.ask === 'better' ? fillBetter : fill)(t, th); if (!r) return null;
  const from = [...new Set(r.fillers.map(f => f.line).filter(Boolean))];
  return { ...r, from, reach: Math.max(0, ...from), asked: true, label: 'asked:' + th.lines.length, base: t.id, swaps: [] };
}
