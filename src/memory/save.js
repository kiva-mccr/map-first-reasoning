/* Saving and loading. Whatever does not fit together is left out rather than trusted. */
const packX = x => ({ ...x, names: [...x.names] });
const pack = mem => ({
  taught: mem.taught,
  ...(mem.turns ? { turns: mem.turns } : {}),
  ...(mem.lessons ? { lessons: { ...mem.lessons } } : {}),
  ...(mem.notes ? { notes: [...mem.notes.entries()] } : {}),
  ...(mem.pushed ? { pushed: mem.pushed } : {}),
  ...(mem.useless ? { useless: [...mem.useless.entries()] } : {}),
  ...(mem.links ? { links: [...mem.links].map(([k, who]) => [k, [...who]]) } : {}),
  examples: [...mem.examples.values()].map(e => ({ x: packX(e.x), says: [...e.says] })),
  patterns: [...mem.patterns.values()].map(p => ({
    ...p,
    x: packX(p.x),
    ...(p.helped ? { helped: [...p.helped], failed: [...p.failed] } : {})
  }))
});
function unpack(m) {
  const mem = blank();
  const text = s => typeof s === 'string' && s.length < LONGEST_TEXT;
  const texts = (l, most = 40) => Array.isArray(l) && l.length <= most && l.every(text);
  const gaps = [`(?:the|a|an) ${WORD}(?: ${WORD})?`, WORD, '[^|,]+?', `${PLAIN}(?: ${PLAIN})+?`];
  const line = l => l && Number.isInteger(l.n) && text(l.kind) && text(l.text);
  const blanks = (t, o, ok) =>
    o && typeof o === 'object' && Object.entries(o).every(([b, w]) => T[t].blanks[b] && ok(w));
  const okX = x =>
    x &&
    Object.hasOwn(T, x.t) &&
    blanks(x.t, x.by, text) &&
    Array.isArray(x.from) &&
    x.from.length > 0 &&
    x.from.length < 9 &&
    x.from.every(line) &&
    text(x.ask) &&
    texts(x.names);
  const openX = x => ({ ...x, from: x.from.map(l => asLine(l.n, l.kind, l.text)), names: new Set(x.names) });
  const okP = p =>
    p &&
    Object.hasOwn(T, p.t) &&
    okX(p.x) &&
    texts(p.src, 8) &&
    p.src.length > 0 &&
    texts(p.kinds, 8) &&
    p.kinds.length === p.src.length &&
    texts(p.gaps) &&
    p.gaps.every(g => gaps.includes(g)) &&
    p.src.every(s => [...s.matchAll(/\{(\d+)\}/g)].every(g => p.gaps[g[1]])) &&
    blanks(
      p.t,
      p.out,
      o =>
        text(o) ||
        (o &&
          [1, -1].includes(o.sum) &&
          texts(o.of, 2) &&
          o.of.length === 2 &&
          o.of.every(b => typeof p.out[b] === 'string'))
    ) &&
    [true, false, null].includes(p.rises) &&
    (p.ask === null || text(p.ask)) &&
    text(p.key) &&
    (p.kin === undefined ||
      (Array.isArray(p.kin) &&
        p.kin.length < 40 &&
        p.kin.every(k => Array.isArray(k) && k.length === 2 && k.every(i => p.gaps[i]))));
  for (const e of Array.isArray(m?.examples) ? m.examples : [])
    if (okX(e?.x) && texts(e.says)) {
      const x = openX(e.x);
      mem.examples.set(linesKey(x), { x, says: new Set(e.says) });
    }
  for (const p of Array.isArray(m?.patterns) ? m.patterns : [])
    if (okP(p))
      mem.patterns.set(p.key, {
        ...p,
        x: openX(p.x),
        ...(p.trial || p.helped
          ? {
              helped: new Set(texts(p.helped, 1e5) ? p.helped : []),
              failed: new Set(texts(p.failed, 1e5) ? p.failed : [])
            }
          : {})
      });
  if (Array.isArray(m?.notes))
    mem.notes = new Map(
      m.notes.filter(
        e =>
          Array.isArray(e) &&
          text(e[0]) &&
          e[1] &&
          Object.hasOwn(T, e[1].t) &&
          blanks(e[1].t, e[1].by, text) &&
          texts(e[1].from) &&
          e[1].from.length > 0 &&
          text(e[1].puzzle) &&
          e[1].failed >= 0 &&
          e[1].at >= 0
      )
    );
  if (m?.pushed && typeof m.pushed === 'object')
    mem.pushed = Object.fromEntries(Object.entries(m.pushed).filter(([k, n]) => text(k) && n > 0));
  if (Array.isArray(m?.useless))
    mem.useless = new Map(m.useless.filter(e => Array.isArray(e) && text(e[0]) && e[1] >= 0));
  if (m?.turns > 0) mem.turns = Math.floor(m.turns);
  if (Array.isArray(m?.links))
    mem.links = new Map(
      m.links
        .filter(e => Array.isArray(e) && text(e[0]) && e[0].split('|').length === 2 && texts(e[1], 1e5))
        .map(([k, who]) => [k, new Set(who)])
    );
  const given = m?.lessons === true ? Object.fromEntries(FIRST_LESSONS.map(k => [k, null])) : m?.lessons;
  if (given && typeof given === 'object' && !Array.isArray(given))
    mem.lessons = Object.fromEntries(
      Object.entries(given).filter(
        ([k, at]) => Object.hasOwn({ ...THINKING.families, ...ROOMS.families }, k) && (at === null || at >= 0)
      )
    );
  mem.taught = Math.max(0, Number(m?.taught) | 0);
  return mem;
}
