/* ===== One hop, with repeated runs =====
   how.repeat: 'once'; 'check' runs a step twice and a third time only if the two disagree; 'always' runs it three
   times; 'noisy' is the brief's first idea, three runs only where the map is unsure of the route.
   Blur is the share of runs that disagree with the sentence the hop settled on. The runner-up is the next most common
   sentence or, when every run agreed, the step that came second.
   how.model: a model fills the blanks. It writes the same sentence every time, so a step runs once, and a sentence that
   breaks the rules or says nothing new is dropped and the next best step is tried. how.watch hears what was chosen,
   dropped and kept. */
function* hopSteps(map, th, how = {}) {
  if (th.done) return th;
  let opts, t, filled;
  for (;;) {
    opts = options(map, th, how);
    filled = null;
    if (!opts.length || th.hops.length >= SET.maxHops) {
      th.done = true;
      return th;
    }
    t = find(map, opts[0].id);
    how.watch?.({ is: 'chosen', id: t.id, opts });
    if (!how.model && opts[0].filled) break;
    filled = how.model ? yield* fill(t, th) : yield* MEM.askModel(MEM.memoryOf(map), t, th, how);
    th.calls++;
    if (filled && !th.lines.some(l => lower(l.sentence) === lower(filled.sentence))) break;
    how.watch?.({ is: 'dropped', id: t.id, sentence: filled?.sentence ?? null });
    th.skip.add(t.id);
  }
  const noise = noiseFor(opts[0].strength);
  const asked = filled ? 'once' : (how.repeat ?? 'once');
  const repeat = asked === 'trouble' ? (opts[0].missed >= (how.trouble ?? SET.trouble) ? 'check' : 'once') : asked;
  const tally = new Map();
  let runs = repeat === 'always' || (repeat === 'noisy' && noise >= SET.shaky) ? 3 : repeat === 'check' ? 2 : 1;
  if (filled) tally.set(filled.sentence, { n: 1, r: filled });
  else
    for (let i = 0; i < runs; i++) {
      const r = call(map, t, th, i, how.slips, opts[0].filled) ?? opts[0].filled;
      const e = tally.get(r.sentence);
      th.calls++;
      if (e) e.n++;
      else tally.set(r.sentence, { n: 1, r });
      if (repeat === 'check' && i === 1 && tally.size > 1) runs = 3;
    }
  const ranked = [...tally.values()].sort((a, b) => b.n - a.n);
  const sway = how.useWords === false ? [] : swayOf(map, th, opts, how.useRecord);
  if (how.show && !filled) yield ['show', ranked[0].r]; // the page may take a moment to show what the table wrote
  place(th, t, ranked[0].r, {
    sway,
    noise,
    runs,
    repeats: [...th.skip],
    blur: 1 - ranked[0].n / runs,
    tries: ranked.map((x, i) => ({ id: t.id, sentence: x.r.sentence, votes: x.n, kept: !i })),
    runner: ranked[1] ? { filled: ranked[1].r } : opts[1] ? { rival: opts[1].id } : null,
    options: opts.map(({ id, strength, missed, draw, luck, score }) => ({ id, strength, missed, draw, luck, score }))
  });
  /* Before the map learns whether it was right. */
  if (SET.howSure === 'on' && SET.fill === 'memory' && th.answer !== null) th.odds = MEM.oddsOf(map, th);
  th.skip = new Set();
  how.watch?.({ is: 'kept', id: t.id });
  return th;
}
function place(th, t, filled, about) {
  const { answer, ...rest } = filled;
  const line = { n: th.lines.length + 1, template: t.id, kind: t.makes, ...rest };
  th.lines.push(line);
  th.hops.push({
    link: th.last + '>' + t.id,
    line: line.n,
    ...(th.signs && { signs: th.signs, held: th.held }),
    ...about
  });
  th.last = t.id;
  if (t.makes === 'answer') {
    th.done = true;
    th.answer = answer ?? filled.fillers[0].words;
  } else if (th.hops.length >= SET.maxHops) th.done = true;
}
/* Go back to the blurriest hop and take its runner-up. When several are equally blurry, the hop the map was least sure
   of. */
function* backSteps(map, th, how = {}) {
  let at = -1;
  let worst = -1;
  th.hops.forEach((h, i) => {
    const v = h.blur * 10 + h.noise;
    if (h.runner && v > worst) {
      worst = v;
      at = i;
    }
  });
  if (at < 0) return null;
  const h = th.hops[at];
  const old = th.lines[h.line - 1];
  const next = startThread(th.puzzle);
  Object.assign(next, {
    tried: th.tried + 1,
    calls: th.calls,
    lines: th.lines.slice(0, h.line - 1),
    hops: th.hops.slice(0, at),
    last: h.link.split('>')[0],
    dropped: [{ at: h.line, lines: th.lines.slice(h.line - 1), answer: th.answer }]
  });
  how.watch?.({ is: 'back', thread: next });
  if (h.runner.filled) place(next, find(map, old.template), h.runner.filled, { ...h, runner: null });
  else {
    const t = find(map, h.runner.rival);
    if (!t) return null;
    how.watch?.({
      is: 'chosen',
      id: t.id,
      opts: [h.options.find(o => o.id === t.id), ...h.options.filter(o => o.id !== t.id)]
    });
    const r = how.model ? yield* fill(t, next) : call(map, t, next, 0, how.slips);
    if (!r || (how.model && next.lines.some(l => lower(l.sentence) === lower(r.sentence)))) return null;
    next.calls++;
    if (how.show && !how.model) yield ['show', r];
    place(next, t, r, {
      sway: [],
      noise: h.noise,
      runs: 1,
      repeats: [],
      blur: 0,
      tries: [{ id: t.id, sentence: r.sentence, votes: 1, kept: true }],
      runner: null,
      options: [h.options.find(o => o.id === t.id), ...h.options.filter(o => o.id !== t.id)]
    });
    how.watch?.({ is: 'kept', id: t.id });
  }
  while (!next.done) yield* hopSteps(map, next, how);
  return next;
}
/* "the kitchen", "kitchen" and "in the kitchen" count as the same answer. */
const plain = s => {
  let w = lower(s)
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
  let was;
  do {
    was = w;
    w = w.replace(/^(in|at|to|by|of|is|a|an|the) /, '');
  } while (w !== was);
  return { mice: 'mouse', wolves: 'wolf', cats: 'cat' }[w] ?? w;
};
const sameAnswer = (a, b) => plain(a) === plain(b);
const isRight = th => th.answer !== null && sameAnswer(th.answer, th.puzzle.answer);
/* Lines the answer rested on, found by following each copied filler back to its source. */
function restedOn(th) {
  const seen = new Set();
  const end = th.lines[th.lines.length - 1];
  if (end.kind !== 'answer') return seen;
  const walk = n => {
    if (n === null || seen.has(n)) return;
    seen.add(n);
    th.lines[n - 1].fillers.forEach(f => walk(f.line));
  };
  walk(end.n);
  th.lines.forEach(l => {
    if (l.template === LAST_CHECK.id && seen.has(l.fillers[0].line)) seen.add(l.n);
  }); // a remark shares the credit and blame of the line it is about
  return seen;
}
