const saveMap = map =>
  ['cases', ...['hormones', 'memory', 'coach'].filter(k => map[k])].reduce(
    (text, k) =>
      text.replace(`"${k}": 0`, () => `"${k}": ` + JSON.stringify(k === 'memory' ? MEM.pack(map.memory) : map[k])),
    JSON.stringify(
      {
        ...map,
        cases: 0,
        ...(map.hormones ? { hormones: 0 } : {}),
        ...(map.memory ? { memory: 0 } : {}),
        ...(map.coach ? { coach: 0 } : {})
      },
      null,
      1
    )
  ); // the long parts on one line each
const LONGEST_TEXT = 900; // a saved text longer than this is not trusted
const MOST_GROWN = 60;
function loadMap(text) {
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    throw new Error('That file is not a saved map.');
  }
  if (!m || m.format !== 'thought-map' || !m.links) throw new Error('That file is not a saved map.');
  if (!READS.includes(m.version))
    throw new Error(
      `That map was saved by version ${Number(m.version) ? m.version : '?'}. This page reads versions ${READS.join(' and ')}.`
    );
  const fresh = newMap(Number(m.seed) | 0);
  // versions 2 and 2.1 had only the first steps and the short stories
  const older = m.version === 2 || m.version === 2.1;
  fresh.puzzlesSeen = Math.max(0, Number(m.puzzlesSeen) | 0);
  /* Patterns the map grew. Anything that does not fit together is left out rather than trusted. */
  const isText = x => typeof x === 'string' && x.length < LONGEST_TEXT;
  const taught = s => T[s?.base ?? s?.id] && isText(s.text) && Array.isArray(s.triggers);
  const okGrown = t =>
    /^p\d+[ab]?$/.test(t?.id) &&
    isText(t.name) &&
    isText(t.text) &&
    isText(t.sig) &&
    KINDS.includes(t.makes) &&
    Array.isArray(t.needs) &&
    Array.isArray(t.triggers) &&
    Array.isArray(t.parents) &&
    (t.steps ? Array.isArray(t.steps) && t.steps.length <= SET.longest && t.steps.every(taught) : !!T[t.base]);
  fresh.grown = (Array.isArray(m.grown) ? m.grown : []).filter(okGrown).slice(0, MOST_GROWN);
  const has = id => id === 'start' || !!find(fresh, id);
  fresh.resting = (Array.isArray(m.resting) ? m.resting : []).filter(id =>
    fresh.grown.some(t => t.move === 'split' && t.parents[0] === id)
  );
  fresh.cases = (Array.isArray(m.cases) ? m.cases : [])
    .filter(c => PUZZLE[c?.p] && Array.isArray(c.hops))
    .slice(-SET.keepCases);
  fresh.log = (Array.isArray(m.log) ? m.log : []).filter(x => isText(x?.name) && isText(x.move));
  fresh.refused = (Array.isArray(m.refused) ? m.refused : []).filter(isText);
  fresh.born = Math.max(0, Number(m.born) | 0);
  fresh.settings = (Array.isArray(m.settings) ? m.settings : []).filter(
    x => x && x.from >= 0 && Object.values(x).every(v => ['number', 'boolean'].includes(typeof v) || isText(v))
  );
  for (const id of [
    ...LINK_IDS,
    ...Object.keys(m.links).filter(k => !(k in linkNo) && k.split('>').length === 2 && k.split('>').every(has))
  ]) {
    const l = m.links[id];
    const s = Number(l?.strength);
    if (!l && (m.version < 1.4 || older) && touchesNew(id)) continue; // an older map has never met the new templates
    if (!l || !(s >= SET.low && s <= SET.high)) throw new Error(`The saved map has a missing or broken link: ${id}.`);
    Object.assign(
      linkOf(fresh, ...id.split('>')),
      { strength: s, uses: Number(l.uses) | 0, wins: Number(l.wins) | 0 },
      l.eased > 0 && l.eased <= l.uses - l.wins ? { eased: Number(l.eased) } : {},
      l.cut ? { cut: true } : {}
    );
  }
  for (const [k, v] of Object.entries(m.words || {})) {
    const [w, id] = k.split('>');
    if (/^[a-z]+$/.test(w) && id !== 'start' && has(id) && v >= SET.low && v <= SET.high) fresh.words[k] = v;
  }
  for (const [k, r] of Object.entries(m.wordRecord || {})) {
    const [w, id] = k.split('>');
    if (/^[a-z]+$/.test(w) && id !== 'start' && has(id) && Array.isArray(r) && r[0] >= 0 && r[1] >= r[0])
      fresh.wordRecord[k] = [Number(r[0]), Number(r[1])];
  }
  for (const [k, r] of Object.entries(m.signs || {})) {
    const id = /^[a-z, ]{3,80}>([a-z0-9]+)$/.exec(k)?.[1];
    if (id && id !== 'start' && has(id) && Array.isArray(r) && r.slice(0, 2).every(Number.isFinite))
      if (r[0] >= 0 && r[1] >= r[0]) (fresh.signs ??= {})[k] = [r[0], r[1]];
  }
  for (const [k, r] of Object.entries(m.ends || {}))
    if (/^(told|worked out), [^<>]{1,400}$/.test(k) && Array.isArray(r) && r.every(Number.isInteger))
      if (r.length === 2 && r[0] >= 0 && r[1] >= r[0]) (fresh.ends ??= {})[k] = [r[0], r[1]];
  if (fresh.ends && m.endsNoted > 0) fresh.endsNoted = Math.floor(m.endsNoted);
  for (const [k, n] of Object.entries(m.mistakes || {})) {
    const [ask, link] = k.split('|');
    if (/^[a-z ]+$/.test(ask) && fresh.links[link] && n > 0) fresh.mistakes[k] = Number(n);
  }
  for (const [r, v] of Object.entries(m.routes || {}))
    if (/^[a-z0-9>]+$/.test(r) && v >= 0 && v <= 1) fresh.routes[r] = v;
  for (const name of ['tried', 'taken'])
    for (const [k, n] of Object.entries(m[name] || {})) {
      const [ask, link] = k.split('|');
      if (/^[a-z ]+$/.test(ask) && fresh.links[link] && n > 0) (fresh[name] ??= {})[k] = n | 0;
    }
  for (const [k, v] of Object.entries(m.practice || {})) {
    const id = older ? 'm-' + k : k;
    if (PUZZLE[id] && Array.isArray(v) && v[0] >= 0 && v[0] <= 1 && v[1] > 0)
      fresh.practice[id] = [Number(v[0]), v[1] | 0, v[2] | 0];
  }
  for (const [k, n] of Object.entries(m.raisedWith || {}))
    if (/^[\w.-]+$/.test(k) && n > 0) fresh.raisedWith[k] = Math.floor(n);
  if (m.hormones && typeof m.hormones === 'object') {
    const h = hormones(fresh);
    const pair = r => Array.isArray(r) && r.length === 2 && r.every(x => Number.isFinite(x) && x >= 0);
    h.thoughts = Math.max(0, Number(m.hormones.thoughts) | 0);
    for (const [k, r] of Object.entries(m.hormones.hope || {}))
      if (/^(step|pair|ask|route)\|[a-z0-9>| ]*$/.test(k) && pair(r) && r[0] <= r[1] + 1e-9) h.hope[k] = [r[0], r[1]];
    for (const [id, r] of Object.entries(m.hormones.felt || {}))
      if (has(id) && pair(r) && r[0] <= SET.reachMost) h.felt[id] = [r[0], Math.min(r[1], h.thoughts)];
    for (const [id, r] of Object.entries(m.hormones.glad || {}))
      if (has(id) && pair(r) && r[0] <= SET.reachMost) (h.glad ??= {})[id] = [r[0], Math.min(r[1], h.thoughts)];
  }
  if (Array.isArray(m.fixes))
    fresh.fixes = m.fixes
      .filter(f => COACH.okFix(f) && has(f.step))
      .map(({ step, when, of, change }) => ({ step, when, of, change }));
  if (m.coach && typeof m.coach === 'object') fresh.coach = COACH.openCoach(m.coach);
  DREAM.openDreams(m, fresh);
  const lesson = openLesson(m.lesson);
  if (lesson) fresh.lesson = lesson;
  if (m.memory && typeof m.memory === 'object') fresh.memory = MEM.unpack(m.memory);
  return fresh;
}
