/* ===== Remembered fillings: filling blanks without a model and without the puzzle table =====
   A worked example is one filled sentence and the lines it was filled from. The part that changes from story to story becomes a
   gap, the rest stays as words: "omar picked up the ring" + "omar went to the barn" teaches "1 picked up 2" + "1 went to 3".
   When the lines of a new story have a known shape, the blanks follow. When they do not, the step is unknown, and that is
   where a language model would be asked. Nothing here reads a puzzle's table, answer or kind, except teachFrom, which
   stands in for a model that was asked once and got it right. */
const CLAIM = { event: '[X] [did] [Y]', goal: '[thing]', split: '[problem]', need: '[need]', runs: '[Y] runs away', catches: '[X] catches [Y]', follows: '[new fact]', check: '[result]',
  carries: '[thing] is in [place]', stays: '[thing] is in [place]', gets: '[Y] has [thing]', hadit: '[X] had [thing]', flip: '[Y] is [that] than [X]', rule: '[result]', because: '[cause]', ruleout: '[what is left]',
  liar: 'it is not true that [claim]', trust: '[claim]', belongs: '[X] [trait]', adds: '[total]', takes: '[total]' };   // what a finished sentence says that is new; the whole sentence where none is given
const low = s => s.toLowerCase().replace(/[.?!]+$/, '').replace(/,/g, ' ,').replace(/\s+/g, ' ').trim();
const put = (text, by) => text.replace(/\[([^\]]+)\]/g, (_, b) => by[b]);
const saysNew = (id, by) => low(put(CLAIM[id] ?? T[id].text, by));
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ');
const SPLITS = new Set('is are was were in of at to than has had and or if not be been , says that'.split(' ')), ARTICLE = new Set(['the', 'a', 'an']);
const within = (small, big) => (' ' + big + ' ').includes(' ' + small + ' ');

function shared(a, b) {                              // the longest runs of words two lines have in common, cut at small words such as "is in"
  const x = a.split(' '), y = b.split(' '), out = new Set();
  for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) if (x[i] === y[j] && !(i && j && x[i - 1] === y[j - 1])) {
    let n = 0; while (i + n < x.length && x[i + n] === y[j + n]) n++;
    let run = []; for (const w of [...x.slice(i, i + n), ',']) if (SPLITS.has(w)) { while (run.length && ARTICLE.has(run[run.length - 1])) run.pop(); if (run.length) out.add(run.join(' ')); run = []; } else run.push(w);
  }
  return out;
}
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), WORD = "(?!(?:the|a|an|if|every) )[a-z0-9'-]+", PLAIN = `(?!(?:${[...SPLITS].filter(w => w !== ',').join('|')})\\b)[a-z0-9'-]+`;   // a gap holds a small word like "is" only if the example's did
const gapOf = v => { const w = v.split(' '); return ARTICLE.has(w[0]) && w.length < 4 ? `(?:the|a|an) ${WORD}(?: ${WORD})?` : w.length === 1 ? WORD : w.some(x => SPLITS.has(x)) ? '[^|,]+?' : `${PLAIN}(?: ${PLAIN})+?`; };

/* One example, turned into a pattern. "fixed" lists the changing parts that must stay as they are. */
function patternOf(x, fixed, more = []) {
  const outs = Object.entries(x.by).map(([b, w]) => [b, low(w)]), values = new Set(more), texts = x.from.map(l => l.text), all = [...texts, ...outs.map(o => o[1])];
  outs.forEach(([, w]) => {
    if (x.t === 'answer' && texts.includes(w) && w.includes(' ') && !w.split(' ').some(y => SPLITS.has(y))) return void values.add(w);      // the answer is the whole line: "the vase falls"
    if (texts.includes(w) || !texts.some(s => within(w, s))) return;
    const held = / ((?:the|a|an) [a-z'-]+)/.exec(w); values.add(held && !SPLITS.has(w.split(' ')[0]) && x.t !== 'answer' && !ARTICLE.has(w.split(' ')[0]) ? held[1] : w);    // "gave the coin to" holds a thing of its own
  });
  texts.forEach((a, i) => all.forEach((b, j) => { if (j > i && a !== b) shared(a, b).forEach(v => values.add(v)); }));
  let vars = [...values].sort((a, b) => b.length - a.length);
  const mark = (s, list, no = (v, i) => i) => list.reduce((r, v, i) => (' ' + r.replace(/ /g, '  ') + ' ').replaceAll(' ' + v.replace(/ /g, '  ') + ' ', ` {${no(v, i)}} `).replace(/ +/g, ' ').trim(), s);
  vars = vars.filter((v, i) => texts.some(s => mark(s, vars).includes(`{${i}}`)));
  const place = v => { const i = texts.findIndex(s => within(v, s)); return i * 1000 + (' ' + texts[i] + ' ').indexOf(' ' + v + ' '); };
  const loose = vars.filter(v => !fixed.has(v)).sort((a, b) => b.length - a.length), order = new Map([...loose].sort((a, b) => place(a) - place(b)).map((v, i) => [v, i]));
  const src = texts.map(s => mark(s, loose, v => order.get(v))), out = {}, used = [...order.keys()].map(gapOf);
  for (const [b, w] of outs) {
    out[b] = mark(w, loose, v => order.get(v));
    const n = NUMBERS.indexOf(w); if (n >= 0 && !texts.some(s => within(w, s))) {      // a sum
      const at = outs.filter(([c]) => c !== b).map(([c, v]) => [c, v.split(' ').map(y => NUMBERS.indexOf(y)).find(y => y >= 0)]).filter(y => y[1] !== undefined);
      if (at.length === 2 && (at[0][1] + at[1][1] === n || at[0][1] - at[1][1] === n)) out[b] = { sum: at[0][1] + at[1][1] === n ? 1 : -1, of: at.map(y => y[0]) };
    }
  }
  /* A thing or a name that stands in none of the lines can't be worked out from them, so there is nothing to learn. */
  const lost = Object.values(out).some(o => typeof o === 'string' && o.split(' ').some((w, i, all) => x.names.has(w) || (ARTICLE.has(all[i - 1]) && !SMALL.has(w))) && !texts.includes(o) && (o.match(/(?:the|a|an) [a-z]+|[a-z]+/g) ?? []).some(q => (x.names.has(q) || / /.test(q)) && !texts.some(s => within(q, s))));
  const ask = fixed.has('?') ? x.ask : null, kinds = x.from.map(l => l.kind), rises = x.from.length > 1 && kinds.every(k => k === 'event') ? x.from[0].n < x.from[1].n : null;
  return { t: x.t, lost, src, out, gaps: used, vars, kinds, rises, ask, key: JSON.stringify([x.t, src, out, used, kinds, rises, ask]) };
}
const ready = p => p.res ??= p.src.map(s => { const names = []; const re = new RegExp('^' + s.split(/(\{\d+\})/).map(q => { const m = /^\{(\d+)\}$/.exec(q); if (!m) return rx(q); const g = 'v' + m[1]; if (names.includes(g)) return `\\k<${g}>`; names.push(g); return `(?<${g}>${p.gaps[m[1]]})`; }).join('') + '$'); return re; });
/* All ways the pattern fits these lines. */
function fitsLines(p, lines, ask) {
  if (p.ask && p.ask !== ask) return [];
  const res = ready(p), out = [];
  const go = (i, env, took) => {
    if (i === res.length) { if (p.rises === null || p.rises === took[0].n < took[1].n) out.push({ env, took }); return; }
    for (const l of lines) if (l.kind === p.kinds[i] && !took.includes(l)) {
      const m = res[i].exec(l.text); if (!m) continue;
      const g = m.groups ?? {}; if (Object.keys(g).some(k => env[k] !== undefined && env[k] !== g[k])) continue;
      go(i + 1, { ...env, ...g }, [...took, l]);
    }
  };
  go(0, {}, []);
  return out.map(({ env, took }) => {
    const by = {}; for (const b in p.out) if (typeof p.out[b] === 'string') by[b] = p.out[b].replace(/\{(\d+)\}/g, (_, i) => env['v' + i]);
    for (const b in p.out) if (p.out[b].sum) { const [x, y] = p.out[b].of.map(c => by[c].split(' ').map(w => NUMBERS.indexOf(w)).find(n => n >= 0)); by[b] = NUMBERS[x + p.out[b].sum * y] ?? 'unknown'; }
    return { by, took };
  });
}
/* A memory holds the examples and the patterns drawn from them. A pattern may not contradict any example: if it does, one of its
   gaps is filled in again, words like "taller" before names, and for an answer the shape of the question may be fixed too. */
const newMemory = () => ({ examples: new Map(), patterns: new Map(), refused: new Set(), taught: 0 });
const linesKey = x => x.t + '|' + x.from.map(l => l.kind + ':' + l.text).join('|') + (x.t === 'answer' ? '|' + x.ask : ''), byKey = by => JSON.stringify(Object.entries(by).map(([b, w]) => [b, low(w)]).sort());
function wrongOn(p, examples) {
  for (const e of examples.values()) if (e.x.t === p.t && e.x.from.length === p.src.length) for (const hit of fitsLines(p, e.x.from, e.x.ask)) if (hit.took.every((l, i) => l === e.x.from[i]) && !e.says.has(byKey(hit.by))) return true;
  return false;
}
/* Two examples that read the same except in one or two places show that those places are gaps too. */
function differences(p, q) {
  if (p.t !== q.t || p.src.length !== q.src.length || p.kinds.join() !== q.kinds.join()) return null;
  const a = p.src.join(' | ').split(' '), b = q.src.join(' | ').split(' '); if (a.length !== b.length) return null;
  const found = new Set(); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (/[{|]/.test(a[i] + b[i]) || SPLITS.has(a[i]) || SPLITS.has(b[i])) return null; found.add(ARTICLE.has(a[i - 1]) ? a[i - 1] + ' ' + a[i] : a[i]); }
  return found.size && found.size < 3 ? [...found] : null;
}
function draw(mem, x) {
  const title = v => v.split(' ').some(w => ARTICLE.has(w) || x.names.has(w));
  const attempt = more => {
    const first = patternOf(x, new Set(), more); if (first.lost) return null;
    const vars = [...first.vars].sort((a, b) => title(a) - title(b)), tries = [[]];
    if (x.t === 'answer') tries.push(['?']);
    vars.forEach(v => tries.push([v])); if (x.t === 'answer') vars.forEach(v => tries.push(['?', v]));
    vars.forEach((v, i) => vars.slice(i + 1).forEach(w => tries.push([v, w]))); tries.push([...vars, '?']);
    for (const f of tries) { const p = patternOf(x, new Set(f), more); if (mem.patterns.has(p.key)) return p; if (!wrongOn(p, mem.examples)) return { ...p, x }; }
    return null;
  };
  let p = attempt([]); if (!p) return; const more = new Set();
  for (let round = 0; round < 3; round++) {
    let wider = null; for (const q of mem.patterns.values()) { const d = differences(p, q); if (d) { const w = attempt([...more, ...d]); if (w && w.key !== p.key && w.vars.length > more.size) { d.forEach(v => more.add(v)); wider = w; break; } } }
    if (!wider || wider.gaps.length <= p.gaps.length) break; p = wider;
  }
  if (!mem.patterns.has(p.key) && !mem.refused.has(p.key)) mem.patterns.set(p.key, x.trial ? { ...p, trial: true, helped: new Set(), failed: new Set() } : p);
}
function teach(mem, xs) {
  for (const x of xs) { const k = linesKey(x), e = mem.examples.get(k) ?? { x, says: new Set() }; if (e.says.has(byKey(x.by))) continue; e.says.add(byKey(x.by)); mem.examples.set(k, e); mem.taught++; x.fresh = true; }
  const redo = []; for (const [k, p] of mem.patterns) if (wrongOn(p, new Map(xs.filter(x => x.fresh).map(x => [linesKey(x), mem.examples.get(linesKey(x))])))) { mem.patterns.delete(k); redo.push(p.x); }
  for (const x of [...redo, ...xs.filter(x => x.fresh)]) { delete x.fresh; draw(mem, x); }
  mem.cache = new Map(); return mem;
}
const shapeOf = p => askShape(p).join(' ');
const namesIn = p => new Set(p.story.flatMap(([s]) => s.replace(/^(The|If|Every|Then|A|An) /, '').match(/\b[A-Z][a-z]+/g) ?? []).map(lower));
/* The lines of a thread, as the memory sees them. */
const seenLines = lines => lines.map(l => l.seen ??= { n: l.n, kind: l.template ? l.kind : l.asks ? 'ask' : l.kind === 'question' ? 'told' : l.kind, text: l.template ? saysNew(l.base ?? l.template, Object.fromEntries(l.fillers.map(f => [f.blank, f.words]))) : low(l.sentence) });
/* Every row of a puzzle's table as a worked example. */
function examplesFrom(p) {
  const made = {}, names = namesIn(p), ask = shapeOf(p); seenLines(startThread(p).lines).forEach(l => { made[l.n > p.story.length ? 'q' : 's' + l.n] = l; });
  const out = []; let n = p.story.length + 1, left = p.table, was = -1;
  while (left.length && left.length !== was) { was = left.length; left = left.filter(([t, label, blanks, , about]) => {
    const labels = about?.from ?? [...new Set(Object.values(blanks).map(b => b[1]).filter(Boolean))]; if (!labels.every(s => made[s])) return true;
    const by = Object.fromEntries(Object.entries(blanks).map(([b, w]) => [b, w[0]]));
    made[label] = { n: ++n, kind: T[t].makes, text: saysNew(t, by) }; if (t === 'event' && made[labels[0]].kind === 'fact') return false;             // a fact is not a happening
    out.push({ t, label, by, from: labels.map(s => made[s]), ask, names, true: about?.true !== false }); return false;
  }); }
  return out;
}
const ONWARD = new Set(['follows', 'top', 'bottom']);   // using one of these again must start from something newer
const SPENT = { adds: 1, takes: 1, ruleout: 1 };      // the line a step uses up: a coin found is only added once
let MEMORY = newMemory();
/* The filling the memory offers now. Rules: say something new; happenings in the order of the story; stay with what the question
   names, if it names anything in the story; then use the newest line. */
const topics = new WeakMap(), topicOf = p => keep(topics, p, () => { const told = new Set(p.story.flatMap(([s]) => [...keyWords(s)])); return [...keyWords(p.ask)].filter(w => told.has(w)); });
/* What a line is about: its own words, and those of the lines it came from. "Six" is still about Fay's coins. */
const aboutLines = th => { for (const l of th.lines) l.topic ??= new Set([...keyWords(l.sentence), ...(l.from ?? []).flatMap(n => [...th.lines[n - 1].topic])]); };
/* Once something is worked out, the answer comes from that: the line closest to the question, and the newest of those. */
function answerLine(th, lines) {
  aboutLines(th); const about = topicOf(th.puzzle); let best = null, top = -1;
  th.lines.forEach((l, i) => { if (l.template && l.kind === 'fact') { const s = about.filter(w => l.topic.has(w)).length * 1e4 + l.n; if (s > top) { top = s; best = lines[i]; } } }); return best;
}
function recall(t, th) {
  const id = t.base ?? t.id, lines = seenLines(th.lines), key = (MEMORY.trials ? '+' : '') + th.puzzle.id + '|' + id + '|' + lines.map((l, i) => (th.lines[i].template ?? '') + ':' + l.text).join('|');
  if (MEMORY.cache?.has(key)) { const c = MEMORY.cache.get(key); return c && { ...c, fillers: c.fillers.map(f => ({ ...f })) }; }
  aboutLines(th); const worked = id === 'answer' ? answerLine(th, lines) : null, have = new Set(th.lines.map(l => lower(l.sentence))), known = new Set(lines.filter(l => l.kind === 'fact').map(l => l.text)), used = th.lines.filter(l => l.template === id), about = topicOf(th.puzzle), ask = shapeOf(th.puzzle); let best = null;
  for (const p of MEMORY.patterns.values()) if (p.t === id && (MEMORY.trials || trusted(p))) for (const { by, took } of fitsLines(p, lines, ask)) {
    const sentence = put(T[id].text, by).replace(/^./, c => c.toUpperCase()); if (have.has(lower(sentence))) continue;
    if (worked && took[0] !== worked) continue;
    if (T[id].makes === 'fact' && known.has(saysNew(id, by))) continue;                                       // it would only repeat what is known
    if (took[SPENT[id]] && used.some(l => l.from.includes(took[SPENT[id]].n))) continue;
    if (ONWARD.has(id) && used.length && Math.max(...took.map(l => l.n)) <= Math.max(...used.map(l => l.reach))) continue;
    if (id === 'event' && th.lines.some(l => l.template === 'event' && l.fillers.some(f => f.line === took[0].n))) continue;
    const on = about.filter(w => took.some(l => th.lines[l.n - 1].topic.has(w))).length, news = Math.max(...took.map(l => l.n)), sum = took.reduce((a, l) => a + l.n, 0);
    const score = id === 'event' ? -news : on * 1e4 + news * 100 + sum + (trusted(p) ? .5 : 0); if (best && score <= best.score) continue;
    const line = w => (took.find(l => within(low(w), l.text)) ?? {}).n ?? null, fillers = Object.entries(T[id].blanks).filter(([b]) => by[b] !== undefined).map(([blank]) => ({ blank, words: by[blank], line: line(by[blank]) }));
    took.forEach(l => { if (!fillers.some(f => f.line === l.n)) { const f = fillers.find(f => f.line === null); if (f) f.line = l.n; } });
    best = { score, label: id + ':' + took.map(l => l.n).join('+') + ':' + lower(sentence), fillers, from: took.map(l => l.n), reach: news, by: p.key, base: id, swaps: [], sentence };
  }
  (MEMORY.cache ??= new Map()).set(key, best); return best && { ...best, fillers: best.fillers.map(f => ({ ...f })) };
}
