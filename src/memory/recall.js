const shapeOf = p => askShape(p).join(' ');
const namesIn = p =>
  new Set(
    p.story.flatMap(([s]) => s.replace(/^(The|If|Every|Then|A|An|To) /, '').match(/\b[A-Z][a-z]+/g) ?? []).map(lower)
  );
/* The lines of a thread, as the memory sees them. */
const seenLines = lines =>
  lines.map(
    l =>
      (l.seen ??= asLine(
        l.n,
        l.template ? l.kind : l.asks ? 'ask' : l.kind === 'question' ? 'told' : l.kind,
        l.template
          ? saysNew(l.base ?? l.template, Object.fromEntries(l.fillers.map(f => [f.blank, f.words])))
          : low(l.sentence)
      ))
  );
/* Every row of a puzzle's table as a worked example. */
function examplesFrom(p) {
  const made = {};
  const names = namesIn(p);
  const ask = shapeOf(p);
  seenLines(startThread(p).lines).forEach(l => {
    made[l.n > p.story.length ? 'q' : 's' + l.n] = l;
  });
  const out = [];
  let n = p.story.length + 1;
  let left = p.table;
  let was = -1;
  while (left.length && left.length !== was) {
    was = left.length;
    left = left.filter(([t, label, blanks, , about]) => {
      const labels = about?.from ?? [
        ...new Set(
          Object.values(blanks)
            .map(b => b[1])
            .filter(Boolean)
        )
      ];
      if (!labels.every(s => made[s])) return true;
      const by = Object.fromEntries(Object.entries(blanks).map(([b, w]) => [b, w[0]]));
      made[label] = asLine(++n, T[t].makes, saysNew(t, by));
      if (t === 'event' && made[labels[0]].kind === 'fact') return false; // a fact is not a happening
      out.push({ t, label, by, from: labels.map(s => made[s]), ask, names, true: about?.true !== false });
      return false;
    });
  }
  return out;
}
const ONWARD = new Set(['follows', 'top', 'bottom']); // using one of these again must start from something newer
const SPENT = { adds: 1, takes: 1, ruleout: 1 }; // the line a step uses up: a coin found is only added once
/* The filling the memory offers now. Rules: say something new; happenings in the order of the story; stay with what the
   question names, if it names anything in the story; then use the newest line. */
const topics = new WeakMap();
const topicOf = p =>
  keep(topics, p, () => {
    const told = new Set(p.story.flatMap(([s]) => [...keyWords(s)]));
    return [...keyWords(p.ask)].filter(w => told.has(w));
  });
/* What a line is about: its own words, and those of the lines it came from. "Six" is still about Fay's coins. */
const aboutLines = th => {
  for (const l of th.lines)
    l.topic ??= new Set([...keyWords(l.sentence), ...(l.from ?? []).flatMap(n => [...th.lines[n - 1].topic])]);
};
/* Once something is worked out, the answer comes from that: the line closest to the question, and the newest of
   those. */
function answerLine(th, lines) {
  aboutLines(th);
  const about = topicOf(th.puzzle);
  let best = null;
  let top = -1;
  th.lines.forEach((l, i) => {
    if (l.template && l.kind === 'fact') {
      const s = about.filter(w => l.topic.has(w)).length * 1e4 + l.n;
      if (s > top) {
        top = s;
        best = lines[i];
      }
    }
  });
  return best;
}
function recall(mem, t, th) {
  at(mem);
  const id = t.base ?? t.id;
  const lines = seenLines(th.lines);
  const key =
    (th.sure ? '' : '+') +
    (SET.whole === 'on' ? 'w' : '') +
    (SET.board === 'on' ? 'b' : '') +
    (chainsOn() ? 'c' + (id === 'answer' ? th.endsNoted : '') : '') +
    (th.wide || SET.idle !== 'aside' ? '*' : '') +
    th.puzzle.id +
    '|' +
    id +
    '|' +
    lines.map((l, i) => (th.lines[i].template ?? '') + ':' + l.text).join('|');
  const found = keep(caches, mem, () => new Map());
  if (found.has(key)) {
    const c = found.get(key);
    return c && { ...c, fillers: c.fillers.map(f => ({ ...f })) };
  }
  aboutLines(th);
  const worked = id === 'answer' ? answerLine(th, lines) : null;
  const have = new Set(th.lines.map(l => lower(l.sentence)));
  const known = new Set(lines.filter(l => l.kind === 'fact').map(l => l.text));
  const used = th.lines.filter(l => l.template === id);
  const about = topicOf(th.puzzle);
  const ask = shapeOf(th.puzzle);
  const readable = SET.board === 'on' && id !== 'event' ? inOtherWords(th, lines) : lines;
  let best = null;
  // when nothing goes on from the newest thought, another chain may start (chains.js)
  for (const onward of id === 'follows' && chainsOn() ? [true, false] : [true]) {
    if (best) break;
    for (const p of mem.patterns.values())
      if (p.t === id && (!th.sure || trusted(p)) && inUse(p, th))
        for (const { by, took } of fitsLines(p, readable, ask)) {
          const sentence = fillSentence(T[id].text, by);
          if (have.has(lower(sentence)) || held(mem, id, by, th) || offBoard(id, by, took, th)) continue;
          const good = id === 'answer' && took.length && chainsOn() && goodEnd(th, took[0].n, Object.values(by)[0]);
          if (worked && took[0].n !== worked.n && !(good && th.lines[took[0].n - 1].template)) continue;
          if (T[id].makes === 'fact' && known.has(saysNew(id, by))) continue; // it would only repeat what is known
          if (took[SPENT[id]] && used.some(l => l.from.includes(took[SPENT[id]].n))) continue;
          if (
            onward &&
            ONWARD.has(id) &&
            used.length &&
            Math.max(...took.map(l => l.n)) <= Math.max(...used.map(l => l.reach))
          )
            continue;
          if (id === 'event' && th.lines.some(l => l.template === 'event' && l.fillers.some(f => f.line === took[0].n)))
            continue;
          const on = about.filter(w => took.some(l => th.lines[l.n - 1].topic.has(w))).length;
          const news = Math.max(...took.map(l => l.n));
          const sum = took.reduce((a, l) => a + l.n, 0);
          const score =
            (good ? 1e7 : 0) + (id === 'event' ? -news : on * 1e4 + news * 100 + sum + (trusted(p) ? 0.5 : 0));
          if (best && score <= best.score) continue;
          const line = w => (took.find(l => within(low(w), l.text)) ?? {}).n ?? null;
          const fillers = Object.entries(T[id].blanks)
            .filter(([b]) => by[b] !== undefined)
            .map(([blank]) => ({ blank, words: by[blank], line: line(by[blank]) }));
          took.forEach(l => {
            if (!fillers.some(f => f.line === l.n)) {
              const f = fillers.find(f => f.line === null);
              if (f) f.line = l.n;
            }
          });
          best = {
            score,
            label: id + ':' + took.map(l => l.n).join('+') + ':' + lower(sentence),
            fillers,
            from: took.map(l => l.n),
            reach: news,
            by: p.key,
            base: id,
            swaps: [],
            sentence
          };
        }
  }
  if (found.size > 20000) found.clear();
  found.set(key, best);
  return best && { ...best, fillers: best.fillers.map(f => ({ ...f })) };
}
/* A pattern in words, for the page. */
function inWords(p) {
  const letters = s => s.replace(/\{(\d+)\}/g, (_, i) => 'ABCDEFGHIJ'[i] ?? '?');
  const by = Object.fromEntries(
    Object.entries(p.out).map(([b, o]) => [
      b,
      typeof o === 'string' ? letters(o) : o.sum > 0 ? 'the two added up' : 'what is left'
    ])
  );
  return `From ${p.src.map(s => `“${letters(s)}”`).join(' and ')}: ${fillSentence(T[p.t].text, by)}`;
}
