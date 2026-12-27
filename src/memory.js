/* ===== Remembered fillings: filling blanks without a model and without the puzzle table =====
   Used when SET.fill is 'memory'. A worked example is one filled sentence and the lines it was filled from. The part that changes
   from story to story becomes a gap, the rest stays as words: "omar picked up the ring" + "omar went to the barn" teaches
   "1 picked up 2" + "1 went to 3". When the lines of a new story have a known shape, the blanks follow. When they do not, the step is
   unknown, and that is where a language model can be asked (helper.js). Only examplesFrom reads a puzzle's table, for the easy
   puzzles a memory starts with. */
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

const LITTLE = new Set('the a an is was are in of to and or it that what where who which does did do has have had there now at by for from on so not if then than one end start happens many how'.split(' '));
const stems = s => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => !LITTLE.has(w)).map(w => (w === 'mice' ? 'mouse' : w).replace(/ves$/, 'f').replace(/(ie)?s$/, '').slice(0, 5))), near = (a, b) => [...a].some(x => b.has(x));
/* With SET.kin 'on' the memory finds out by itself which words are one concept, such as "wolves" and "a wolf". Nothing is said about spelling.
   When two facts with no word in common led to a new fact, and one word of each dropped out on the way, those two words were the link. Two
   puzzles must say so, and if a word could go with several others, the one with the most puzzles counts.
   A pattern keeps this: gaps that held one concept in the example must hold one concept in every fit, and facts with no link are never joined. */
const content = s => s.split(' ').filter(w => /^[a-z]/.test(w) && !LITTLE.has(w)), bonds = new WeakMap();
function dropped(x) {
  if (x.t !== 'follows' || x.from.length !== 2) return null;
  const end = new Set(content(low(x.by['new fact'] ?? ''))), [a, b] = x.from.map(l => content(l.text)); if (a.some(w => b.includes(w))) return null;
  const [p, q] = [a, b].map(l => l.filter(w => !end.has(w))); return p.length === 1 && q.length === 1 && a.length > 1 && b.length > 1 ? [p[0], q[0]].sort() : null;
}
/* mem.links: for each pair of words, the puzzles that spoke for it. The joined pairs are worked out from that. */
const speakFor = (mem, x, who) => { const d = dropped(x); if (!d) return; const k = d.join('|'), l = mem.links; if (!l.has(k)) l.set(k, new Set()); if (!l.get(k).has(who)) { l.get(k).add(who); bonds.delete(mem); } };
function unified(mem) {
  if (!mem.links) { mem.links = new Map(); for (const [k, { x }] of mem.examples) speakFor(mem, x, x.puzzle ?? k); }
  if (bonds.has(mem)) return bonds.get(mem);
  const most = new Map(), pairs = new Set(); for (const [k, who] of mem.links) for (const w of k.split('|')) most.set(w, Math.max(most.get(w) ?? 0, who.size));
  for (const [k, who] of mem.links) if (who.size > 1 && k.split('|').every(w => most.get(w) === who.size)) pairs.add(k);
  const now = { pairs, key: [...pairs].sort().join() }; bonds.set(mem, now); return now;
}
/* A right thought speaks for its links too, also when it asked nobody. If that joins two words, the lessons that rest on them are read again. */
function thoughtLinks(mem, th) {
  const lines = seenLines(th.lines), rested = restedOn(th), before = unified(mem).key;
  for (const h of th.hops) { const l = th.lines[h.line - 1]; if (l.template === 'follows' && rested.has(l.n) && l.from.length === 2) speakFor(mem, { t: 'follows', from: l.from.map(n => lines[n - 1]), by: Object.fromEntries(l.fillers.map(f => [f.blank, f.words])) }, th.puzzle.id); }
  readAgain(mem, before);
}
function readAgain(mem, before) {
  at(mem); if (unified(mem).key === before) return;
  const moved = []; for (const [k, p] of mem.patterns) if (dropped(p.x)) { mem.patterns.delete(k); moved.push(p); }
  for (const p of moved) { const q = draw(mem, p.x); if (!q) continue; if (!p.trial) delete q.trial; else if (q.trial) p.helped.forEach(id => q.helped.add(id)); }      // they keep the trust they earned
  caches.delete(mem);
}
let bond = null;                                      // what the memory at work has unified; set on the way in, by at()
const at = mem => { if (SET.kin === 'on') bond = unified(mem).pairs; return mem; };
const areKin = (a, b) => { const x = content(a), y = content(b); return x.some(v => y.some(w => v === w || bond?.has([v, w].sort().join('|')))); };

/* One example, turned into a pattern. "fixed" lists the changing parts that must stay as they are. */
function patternOf(x, fixed, more = []) {
  const outs = Object.entries(x.by).map(([b, w]) => [b, low(w)]), values = new Set(more), texts = x.from.map(l => l.text), all = [...texts, ...outs.map(o => o[1])];
  outs.forEach(([, w]) => {
    if (x.t === 'answer' && texts.includes(w) && w.includes(' ') && !w.split(' ').some(y => SPLITS.has(y))) return void values.add(w);      // the answer is the whole line: "the vase falls"
    if (texts.includes(w) || !texts.some(s => within(w, s))) return;
    const held = / ((?:the|a|an) [a-z'-]+)/.exec(w); values.add(held && !SPLITS.has(w.split(' ')[0]) && x.t !== 'answer' && !ARTICLE.has(w.split(' ')[0]) ? held[1] : w);    // "gave the coin to" holds a thing of its own
  });
  texts.forEach((a, i) => all.forEach((b, j) => { if (j > i && a !== b) shared(a, b).forEach(v => values.add(v)); }));
  /* "wolves are afraid of cats" and "winona is a wolf" have no word in common, but the link between them is as good as if they had. */
  if (SET.kin === 'on') texts.forEach((a, i) => texts.slice(i + 1).forEach(b => a.split(' ').forEach(v => b.split(' ').forEach(w => { if (v !== w && areKin(v, w)) values.add(v).add(w); }))));
  if (SET.kin === 'on') { const d = dropped(x); if (d && !areKin(...d)) d.forEach(w => values.delete(w)); }      // a link seen only once stays as it was said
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
  const inOrder = [...order.keys()], kin = SET.kin === 'on' ? inOrder.flatMap((v, i) => inOrder.slice(i + 1).flatMap((w, j) => areKin(v, w) ? [[i, i + 1 + j]] : [])) : [];
  if (SET.kin === 'on' && x.t === 'follows' && texts.length === 2 && !areKin(...texts) && !dropped(x)) return { lost: true };
  const ask = fixed.has('?') ? x.ask : null, kinds = x.from.map(l => l.kind), rises = x.from.length > 1 && kinds.every(k => k === 'event') ? x.from[0].n < x.from[1].n : null;
  return { t: x.t, lost, src, out, gaps: used, vars, kinds, rises, ask, ...(kin.length && { kin }), key: JSON.stringify([x.t, src, out, used, kinds, rises, ask, ...(kin.length ? [kin] : [])]) };
}
const compiled = new WeakMap(), ready = p => keep(compiled, p, () => p.src.map(s => { const names = []; const re = new RegExp('^' + s.split(/(\{\d+\})/).map(q => { const m = /^\{(\d+)\}$/.exec(q); if (!m) return rx(q); const g = 'v' + m[1]; if (names.includes(g)) return `\\k<${g}>`; names.push(g); return `(?<${g}>${p.gaps[m[1]]})`; }).join('') + '$'); return re; }));
/* All ways the pattern fits these lines. */
function fitsLines(p, lines, ask) {
  if (p.ask && p.ask !== ask) return [];
  const res = ready(p), out = [];
  const go = (i, env, took) => {
    if (i === res.length) { if (p.kin?.some(([a, b]) => !areKin(env['v' + a] ?? '', env['v' + b] ?? ''))) return; if (p.rises === null || p.rises === took[0].n < took[1].n) out.push({ env, took }); return; }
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
   gaps is filled in again, words like "taller" before names, and for an answer the shape of the question may be fixed too.
   caches holds what recall found, until the memory learns something new. It is not part of the map. */
const caches = new WeakMap(), blank = () => ({ examples: new Map(), patterns: new Map(), taught: 0 });
/* A new memory knows the worked examples of the easy puzzles, or with SET.starter 'all' those of every practice puzzle, the same ones the map
   thinks with when no model is loaded. 'none' starts empty. Held-back puzzles are never among them. */
const newMemory = () => { const mem = blank(); if (SET.starter !== 'none') teach(mem, (SET.starter === 'all' ? PRACTICE : OLD).flatMap(examplesFrom)); return mem; };
/* With SET.lessons 'on' a memory, new or old, is also taught the worked examples of the thinking puzzles, each kind once. mem.lessons says which
   kinds it was given, and how many puzzles the map had seen by then. */
const memoryOf = map => { const mem = map.memory ??= newMemory(); if (SET.lessons === 'on') giveLessons(map, mem); return mem; };
function giveLessons(map, mem) {
  const given = mem.lessons ?? {}, kinds = Object.keys(THINKING.families).filter(k => !Object.hasOwn(given, k)); if (!kinds.length) return;
  mem.lessons = { ...given, ...Object.fromEntries(kinds.map(k => [k, map.puzzlesSeen])) }; teach(mem, THINKING.puzzles.filter(p => kinds.includes(p.family)).flatMap(examplesFrom));
}
const FIRST_LESSONS = ['test', 'suppose', 'counter', 'plan', 'apart', 'explain'];        // what a map was given when it saved only "true"; when is not known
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
  let p = attempt([]); if (!p) return null; const more = new Set();
  for (let round = 0; round < 3; round++) {
    let wider = null; for (const q of mem.patterns.values()) { const d = differences(p, q); if (d) { const w = attempt([...more, ...d]); if (w && w.key !== p.key && w.vars.length > more.size) { d.forEach(v => more.add(v)); wider = w; break; } } }
    if (!wider || wider.gaps.length <= p.gaps.length) break; p = wider;
  }
  if (!mem.patterns.has(p.key)) mem.patterns.set(p.key, x.trial ? { ...p, trial: true, helped: new Set(), failed: new Set() } : p);
  if (SET.idle === 'aside') { const q = mem.patterns.get(p.key); delete q.aside; if (mem.turns) q.from = mem.turns; }
  return mem.patterns.get(p.key);
}
/* Returns the pattern each example led to, or null where it taught nothing new. */
function teach(mem, xs) {
  const drawn = new Map(), before = SET.kin === 'on' ? unified(mem).key : '';
  for (const x of xs) { const k = linesKey(x), e = mem.examples.get(k) ?? { x, says: new Set() }; if (e.says.has(byKey(x.by))) continue; e.says.add(byKey(x.by)); mem.examples.set(k, e); mem.taught++; x.fresh = true; }
  if (SET.kin === 'on') { xs.filter(x => x.fresh).forEach(x => speakFor(mem, x, x.puzzle ?? linesKey(x))); readAgain(mem, before); }
  const redo = []; for (const [k, p] of mem.patterns) if (wrongOn(p, new Map(xs.filter(x => x.fresh).map(x => [linesKey(x), mem.examples.get(linesKey(x))])))) { mem.patterns.delete(k); redo.push(p.x); }
  for (const x of [...redo, ...xs.filter(x => x.fresh)]) { delete x.fresh; drawn.set(x, draw(mem, x)); }
  caches.delete(mem); return xs.map(x => drawn.get(x) ?? null);
}
const shapeOf = p => askShape(p).join(' ');
const namesIn = p => new Set(p.story.flatMap(([s]) => s.replace(/^(The|If|Every|Then|A|An|To) /, '').match(/\b[A-Z][a-z]+/g) ?? []).map(lower));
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
function recall(mem, t, th) {
  at(mem);
  const id = t.base ?? t.id, lines = seenLines(th.lines), key = (th.sure ? '' : '+') + (th.wide || SET.idle !== 'aside' ? '*' : '') + th.puzzle.id + '|' + id + '|' + lines.map((l, i) => (th.lines[i].template ?? '') + ':' + l.text).join('|');
  const found = keep(caches, mem, () => new Map()); if (found.has(key)) { const c = found.get(key); return c && { ...c, fillers: c.fillers.map(f => ({ ...f })) }; }
  aboutLines(th); const worked = id === 'answer' ? answerLine(th, lines) : null, have = new Set(th.lines.map(l => lower(l.sentence))), known = new Set(lines.filter(l => l.kind === 'fact').map(l => l.text)), used = th.lines.filter(l => l.template === id), about = topicOf(th.puzzle), ask = shapeOf(th.puzzle); let best = null;
  for (const p of mem.patterns.values()) if (p.t === id && (!th.sure || trusted(p)) && inUse(p, th)) for (const { by, took } of fitsLines(p, lines, ask)) {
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
  if (found.size > 20000) found.clear(); found.set(key, best); return best && { ...best, fillers: best.fillers.map(f => ({ ...f })) };
}
/* A pattern in words, for the page. */
function inWords(p) {
  const letters = s => s.replace(/\{(\d+)\}/g, (_, i) => 'ABCDEFGHIJ'[i] ?? '?'), by = Object.fromEntries(Object.entries(p.out).map(([b, o]) => [b, typeof o === 'string' ? letters(o) : o.sum > 0 ? 'the two added up' : 'what is left']));
  return `From ${p.src.map(s => `“${letters(s)}”`).join(' and ')}: ${put(T[p.t].text, by).replace(/^./, c => c.toUpperCase())}`;
}
/* Saving and loading. Whatever does not fit together is left out rather than trusted. */
const packX = x => ({ ...x, names: [...x.names] });
const pack = mem => ({ taught: mem.taught, ...(mem.turns ? { turns: mem.turns } : {}), ...(mem.lessons ? { lessons: { ...mem.lessons } } : {}), ...(mem.notes ? { notes: [...mem.notes.entries()] } : {}), ...(mem.pushed ? { pushed: mem.pushed } : {}), ...(mem.useless ? { useless: [...mem.useless.entries()] } : {}), ...(mem.links ? { links: [...mem.links].map(([k, who]) => [k, [...who]]) } : {}), examples: [...mem.examples.values()].map(e => ({ x: packX(e.x), says: [...e.says] })), patterns: [...mem.patterns.values()].map(p => ({ ...p, x: packX(p.x), ...(p.helped ? { helped: [...p.helped], failed: [...p.failed] } : {}) })) });
function unpack(m) {
  const mem = blank(), text = s => typeof s === 'string' && s.length < 900, texts = (l, most = 40) => Array.isArray(l) && l.length <= most && l.every(text), gaps = [`(?:the|a|an) ${WORD}(?: ${WORD})?`, WORD, '[^|,]+?', `${PLAIN}(?: ${PLAIN})+?`];
  const line = l => l && Number.isInteger(l.n) && text(l.kind) && text(l.text), blanks = (t, o, ok) => o && typeof o === 'object' && Object.entries(o).every(([b, w]) => T[t].blanks[b] && ok(w));
  const okX = x => x && Object.hasOwn(T, x.t) && blanks(x.t, x.by, text) && Array.isArray(x.from) && x.from.length > 0 && x.from.length < 9 && x.from.every(line) && text(x.ask) && texts(x.names), openX = x => ({ ...x, names: new Set(x.names) });
  const okP = p => p && Object.hasOwn(T, p.t) && okX(p.x) && texts(p.src, 8) && p.src.length > 0 && texts(p.kinds, 8) && p.kinds.length === p.src.length && texts(p.gaps) && p.gaps.every(g => gaps.includes(g)) && p.src.every(s => [...s.matchAll(/\{(\d+)\}/g)].every(g => p.gaps[g[1]]))
    && blanks(p.t, p.out, o => text(o) || o && [1, -1].includes(o.sum) && texts(o.of, 2) && o.of.length === 2 && o.of.every(b => typeof p.out[b] === 'string')) && [true, false, null].includes(p.rises) && (p.ask === null || text(p.ask)) && text(p.key) && (p.kin === undefined || Array.isArray(p.kin) && p.kin.length < 40 && p.kin.every(k => Array.isArray(k) && k.length === 2 && k.every(i => p.gaps[i])));
  for (const e of Array.isArray(m?.examples) ? m.examples : []) if (okX(e?.x) && texts(e.says)) { const x = openX(e.x); mem.examples.set(linesKey(x), { x, says: new Set(e.says) }); }
  for (const p of Array.isArray(m?.patterns) ? m.patterns : []) if (okP(p)) mem.patterns.set(p.key, { ...p, x: openX(p.x), ...(p.trial || p.helped ? { helped: new Set(texts(p.helped, 1e5) ? p.helped : []), failed: new Set(texts(p.failed, 1e5) ? p.failed : []) } : {}) });
  if (Array.isArray(m?.notes)) mem.notes = new Map(m.notes.filter(e => Array.isArray(e) && text(e[0]) && e[1] && Object.hasOwn(T, e[1].t) && blanks(e[1].t, e[1].by, text) && texts(e[1].from) && e[1].from.length > 0 && text(e[1].puzzle) && e[1].failed >= 0 && e[1].at >= 0));
  if (m?.pushed && typeof m.pushed === 'object') mem.pushed = Object.fromEntries(Object.entries(m.pushed).filter(([k, n]) => text(k) && n > 0));
  if (Array.isArray(m?.useless)) mem.useless = new Map(m.useless.filter(e => Array.isArray(e) && text(e[0]) && e[1] >= 0));
  if (m?.turns > 0) mem.turns = Math.floor(m.turns);
  if (Array.isArray(m?.links)) mem.links = new Map(m.links.filter(e => Array.isArray(e) && text(e[0]) && e[0].split('|').length === 2 && texts(e[1], 1e5)).map(([k, who]) => [k, new Set(who)]));
  const given = m?.lessons === true ? Object.fromEntries(FIRST_LESSONS.map(k => [k, null])) : m?.lessons;
  if (given && typeof given === 'object' && !Array.isArray(given)) mem.lessons = Object.fromEntries(Object.entries(given).filter(([k, at]) => Object.hasOwn(THINKING.families, k) && (at === null || at >= 0)));
  mem.taught = Math.max(0, Number(m?.taught) | 0); return mem;
}
