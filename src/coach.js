/* ===== Coach: a second map that improves the first, and itself =====
   With how.coach, after every SET.coachEvery puzzles the coach looks at the map's latest wrong thoughts and fills one
   sentence: "[step] keeps failing when [situation], so [change]". It picks the parts by links it learns, the way the
   thinking map picks steps. It hears which thoughts went wrong, never what the right answer was.
   The judge stands outside everything the coach can change. A fix is weighed only on kinds of puzzle it was not made
   from: first a quick look, then two copies of the map, with and without it, practise a little more and are compared.
   It must win there and may not cost more than SET.coachCost on the rest. A fix never touches what was learned, so
   taking it out undoes it completely, and older ones are weighed again. The coach's own map takes the same kind of
   sentence, and that is how it changes itself. Such a change is on trial for SET.coachTrial sentences and is undone
   unless they earned more than the ones before. No language model is used here. */
const CHANGE = { 'hold it back': 0.5, 'try it first': 1.8 };
/* What the coach's own links gain or lose: when a fix was kept or refused, and when a question to the model led to a
   lesson or to nothing. Most ideas fail, so a failure costs a tenth. */
const PAY = { kept: 0.3, refused: -0.03, won: 0.2, lost: -0.02 };
const leftOver = th => {
  const used = new Set(th.lines.flatMap(l => l.from ?? l.fillers.map(f => f.line)));
  return th.lines.some(l => !l.template && !l.asks && !used.has(l.n));
};
const SITUATION = {
  always: () => true,
  after: (th, x) => th.last === x,
  word: (th, x) => askWords(th.puzzle).includes(x),
  unused: th => leftOver(th),
  early: th => th.hops.length < 3
};
const fixPull = (map, th, id) => {
  let f = 1;
  for (const x of map.fixes ?? []) if (x.step === id && SITUATION[x.when](th, x.of)) f *= CHANGE[x.change];
  return f;
};
const LOOK = [
  'look at the worst step',
  'look at the step a wrong thought ended on',
  'look at the one before that',
  'look at a step that is missing',
  'look at any step'
];
const LAYERS = [LOOK, Object.keys(SITUATION), Object.keys(CHANGE)];
const OWN = {
  always: 'Any time',
  after: 'Right after a certain step',
  word: 'A word in the question',
  unused: 'Unused parts of the story',
  early: 'The first steps',
  ...Object.fromEntries([...LOOK, ...Object.keys(CHANGE)].map(x => [x, x[0].toUpperCase() + x.slice(1)]))
}; // the coach's own steps
const nameOfStep = id => T[id]?.name ?? OWN[id] ?? id;
const WHERE = {
  always: () => '',
  after: x => ` right after “${nameOfStep(x)}”`,
  word: x => ` when the question says “${x}”`,
  unused: () => ' while part of the story is unused',
  early: () => ' in the first steps'
};
const say = f => `“${nameOfStep(f.step)}” keeps failing${WHERE[f.when](f.of)}, so ${f.change}.`;
const newCoach = () => ({ links: {}, fixes: [], tried: [], log: [], recent: [], rounds: 0, luck: 0, trial: null });
const linkIn = (c, k) => (c.links[k] ??= { strength: 0.5, uses: 0, wins: 0 });
const keyOfFix = f => [f.step, f.when, f.of, f.change].join('|');
const count = (m, k) => {
  m[k] = (m[k] ?? 0) + 1;
};
const top = (m, not) =>
  Object.entries(m)
    .filter(([k]) => !not(k))
    .sort((a, b) => b[1] - a[1])[0]?.[0];

/* One sentence. seen: [{ steps, words, right }]. SET.coach 'random' picks the parts by pure luck, for comparison. */
function propose(c, seen, draw, random) {
  const bad = seen.filter(s => !s.right);
  const good = seen.filter(s => s.right);
  const share = (l, id) => l.filter(s => s.steps.includes(id)).length / Math.max(1, l.length);
  const ids = [...new Set(seen.flatMap(s => s.steps))];
  if (!bad.length) return null;
  const gap = Object.fromEntries(ids.map(id => [id, share(bad, id) - share(good, id)]));
  const missing = Object.fromEntries(ids.map(id => [id, -gap[id]]));
  const last = {};
  const prior = {};
  const before = {};
  const words = {};
  const tried = new Set(c.tried);
  for (const s of bad) {
    if (s.steps.length) count(last, s.steps.at(-1));
    if (s.steps.length > 1) count(prior, s.steps.at(-2));
    s.steps.forEach((id, i) => count((before[id] ??= {}), i ? s.steps[i - 1] : 'start'));
    s.words.forEach(w => count(words, w));
  }
  for (let go = 0; go < 60; go++) {
    let at = 'start';
    const path = [];
    for (const layer of LAYERS) {
      const opts = layer.map(id => {
        let pull = random ? 0.5 : linkPull(linkIn(c, at + '>' + id));
        if (!random)
          for (const f of c.fixes) if (f.step === id && (f.when === 'always' || f.of === at)) pull *= CHANGE[f.change];
        return { id, strength: pull, draw: draw() };
      });
      const next = random ? opts[Math.floor(draw() * opts.length)].id : rank(opts, 'settled', 1)[0].id;
      path.push(at + '>' + next);
      at = next;
    }
    const [look, when, change] = path.map(p => p.split('>')[1]);
    const tries = Math.floor(go / 12);
    const worn = k => tries > 0 && c.tried.filter(x => x.startsWith(k + '|')).length > tries * 3;
    const step =
      look === LOOK[4]
        ? ids[Math.floor(draw() * ids.length)]
        : top([gap, last, prior, missing][LOOK.indexOf(look)], worn);
    if (!step) continue;
    const used = k => tried.has(keyOfFix({ step, when, of: k, change }));
    const of = when === 'after' ? top(before[step] ?? {}, used) : when === 'word' ? top(words, used) : null;
    const fix = { step, when, of: of ?? null, change };
    if ((when === 'after' && (!of || of === 'start')) || (when === 'word' && !of) || tried.has(keyOfFix(fix))) continue;
    c.tried.push(keyOfFix(fix));
    if (c.tried.length > 400) c.tried.shift();
    return { fix, path };
  }
  return null;
}
function paid(c, path, kept) {
  for (const p of path) {
    const l = linkIn(c, p);
    l.uses++;
    if (kept) l.wins++;
    l.strength = inBounds(l.strength + (kept ? PAY.kept : PAY.refused));
  }
}

/* The judge's tools. A copy shares the memory, because nothing here can change it: every thought is the map alone. */
const twin = (map, fixes) => {
  const { memory, coach, templates, cases, log, ...rest } = map;
  return { ...structuredClone(rest), memory, templates, cases: [], log: [], fixes };
};
function* scored(map, list, from, draws, how) {
  const out = [];
  for (let d = 0; d < draws; d++)
    for (const [i, p] of list.entries()) {
      map.puzzlesSeen = from + d * 1000 + i;
      out.push(isRight(solve(map, p, { hormone: how.hormone, learning: false })) ? 1 : 0);
      if (how.show && i % 10 === 9) yield ['rest'];
    }
  return out;
}
const compared = (a, b) => {
  const up = b.filter((x, i) => x > a[i]).length;
  const down = b.filter((x, i) => x < a[i]).length;
  return { gain: (up - down) / a.length, z: (up - down) / Math.sqrt(up + down || 1) };
};
function* practised(map, fixes, list, how) {
  const m = twin(map, fixes);
  for (let i = 0; i < 2; i++)
    for (const [k, p] of shuffled(list, map.seed, 900 + i).entries()) {
      solve(m, p, { hormone: how.hormone, fade: how.fade });
      if (how.show && k % 10 === 9) yield ['rest'];
    }
  return m;
}
function* weigh(map, next, gate, rest, need, how) {
  const at = 1e6 + map.coach.rounds * 1e4;
  const one = compared(
    yield* scored(twin(map, map.fixes), gate, at, 2, how),
    yield* scored(twin(map, next), gate, at, 2, how)
  );
  if (one.z < need) return null;
  const all = [...gate, ...rest];
  const plain = yield* practised(map, map.fixes, all, how);
  const other = yield* practised(map, next, all, how);
  const two = compared(yield* scored(plain, gate, 3 * at, 4, how), yield* scored(other, gate, 3 * at, 4, how));
  const old = compared(yield* scored(plain, rest, 5 * at, 2, how), yield* scored(other, rest, 5 * at, 2, how));
  return two.z >= need + 0.5 && old.gain > -SET.coachCost ? two.gain : null;
}

/* Lessons: with SET.coachTools 'lessons' the coach asks the model about a puzzle that keeps failing. The model sees
   only two or three lines that belong together and writes one step about them, the map finishes the thought alone, and
   this goes on for up to SET.coachAsks lines. The coach hears only whether a thought ended right. What the model wrote
   on the way to a right one becomes a lesson. The judge tries it in a copy of the memory: it is refused if other
   puzzles suffer, trusted at once if it helps others of its kind, and else on trial like any lesson. Which step to ask
   for after which other step is what the coach learns here, in the same links. */
const { stems, near } = MEM;
/* Small groups of lines: one that shares a word with the question, or the newest line, with one that shares a word with
   it, and each line alone. */
function groups(th) {
  const q = stems(th.lines.find(l => l.asks).sentence);
  const ls = th.lines.filter(l => !l.asks && l.kind !== 'goal').map(l => ({ l, s: stems(l.sentence) }));
  const newest = ls.at(-1);
  const out = new Map();
  const put = g => {
    const k = g.map(x => x.l.n).sort((a, b) => a - b);
    out.set(k.join(), k);
  };
  const start = newest?.l.template ? [newest] : ls.filter(x => near(x.s, q));
  for (const a of start.length ? start : ls) {
    for (const b of ls) if (b !== a && near(b.s, a.s)) put([a, b]);
    put([a]);
  }
  for (const x of ls) if (!x.l.template) put([x]);
  return [...out.values()];
}
const shown = (th, lines) => th.lines.filter(l => l.asks || lines.includes(l.n));
function waysToAsk(th) {
  const out = [];
  const events = new Set(th.lines.filter(l => l.template === 'event').flatMap(l => l.from));
  for (const lines of groups(th))
    for (const id of TO) {
      const t = T[id];
      const ls = shown(th, lines);
      if (
        MEM.MADE_UP.has(id) ||
        (id === 'answer' && !(lines.length === 1 && th.lines[lines[0] - 1].template)) ||
        !fits(t, th.puzzle) ||
        !needsMet(t, ls) ||
        !hasSource(t, ls) ||
        (id === 'event' && (lines.length > 1 || events.has(lines[0])))
      )
        continue;
      out.push({ id, lines });
    }
  return out;
}
/* A puzzle keeps failing if it is hardly ever right, or if its latest right answers all came by luck, from lines that
   leave out what the question names. */
const keepsFailing = (map, id) => {
  const r = map.practice[id];
  if (!r || r[1] < SET.pushAfter) return false;
  if (r[0] < HOPELESS) return true;
  const l = (map.coach?.recent ?? []).filter(s => s.p === id);
  return l.length > 1 && l.every(s => !s.right || s.luck);
};
function* lesson(map, c, p, draw, random, how) {
  const mem = MEM.memoryOf(map);
  const quiet = { ...how, watch: undefined, show: false };
  const path = [];
  let th = Object.assign(startThread(p), { at: map.puzzlesSeen });
  let calls = 0;
  let right = null;
  for (let i = 0; i < 12 && calls < SET.coachAsks && !th.done && !right; i++) {
    const ways = waysToAsk(th);
    if (!ways.length) break;
    const key = id => 'ask ' + th.last + '>' + id;
    const ids = [...new Set(ways.map(w => w.id))];
    const id = random
      ? ways[Math.floor(draw() * ways.length)].id
      : ids.map(id => ({ id, score: linkPull(linkIn(c, key(id))) + draw() * 0.5 })).sort((a, b) => b.score - a.score)[0]
          .id;
    const some = ways.filter(w => w.id === id);
    const w = some[Math.floor(draw() * some.length)];
    /* What the memory can write is mostly taken from there. */
    const knows = MEM.recall(mem, T[id], th);
    const thin = { ...th, lines: shown(th, w.lines), asks: [], gaveUp: new Set() };
    const r =
      knows && knows.from.every(n => w.lines.includes(n)) && draw() < 0.7
        ? knows
        : yield* MEM.askModel(mem, T[id], thin, quiet);
    calls += thin.asks[0]?.requests ?? 0;
    path.push(key(id));
    if (!r || th.lines.some(l => lower(l.sentence) === lower(r.sentence))) continue;
    place(th, T[id], r, { noise: 0, runs: 1, repeats: [], blur: 0, tries: [], runner: null, options: [] });
    const end = { ...th, lines: [...th.lines], hops: [...th.hops], skip: new Set() };
    while (!end.done) yield* hopSteps(map, end, {});
    if (isRight(end) && MEM.onTopic(end)) right = end;
  }
  return { right, calls, path };
}
function* lessonSteps(map, known, draw, random, note, how) {
  const c = map.coach;
  const ids = [...new Set(known.map(s => s.p))];
  const stuck = ids.filter(id => keepsFailing(map, id));
  if (!stuck.length) return null;
  c.asked ??= {};
  const least = Math.min(...stuck.map(id => c.asked[id] ?? 0));
  const pick = stuck.filter(id => (c.asked[id] ?? 0) === least);
  const p = PUZZLE[pick[Math.floor(draw() * pick.length)]];
  c.asked[p.id] = least + 1;
  how.watch?.({ is: 'coach asks', puzzle: p.id });
  const got = yield* lesson(map, c, p, draw, random, how);
  const pay = won => {
    if (!random)
      for (const k of got.path) {
        const l = linkIn(c, k);
        l.uses++;
        if (won) l.wins++;
        l.strength = inBounds(l.strength + (won ? PAY.won : PAY.lost));
      }
  };
  const about = { puzzle: p.id, calls: got.calls };
  if (!got.right) {
    pay(false);
    return note({ what: 'no lesson', says: `Asked about “${p.ask}”, and no thought ended right.`, gain: 0, ...about });
  }
  const xs = MEM.lessonsOf(got.right);
  if (!xs.length) {
    pay(true);
    return note({
      what: 'no lesson',
      says: `Asked about “${p.ask}”, and what the map knew was enough.`,
      gain: 0,
      ...about
    });
  }
  const others = ids.map(id => PUZZLE[id]).filter(q => q.id !== p.id);
  const kin = others.filter(q => q.family === p.family);
  const rest = others.filter(q => q.family !== p.family);
  const from = 1e6 + c.rounds * 1e4;
  const copy = trust => {
    const m = twin(map, map.fixes);
    m.memory = MEM.unpack(MEM.pack(map.memory));
    MEM.teach(
      m.memory,
      xs.map(x => ({ ...x, trial: !trust }))
    );
    return m;
  };
  const plain = twin(map, map.fixes);
  const taught = copy(true);
  const on = l => shuffled(l, map.seed, 800 + c.rounds).slice(0, 40);
  const a = on(kin);
  const b = on(rest);
  const own = compared(yield* scored(plain, a, from, 2, how), yield* scored(taught, a, from, 2, how));
  const all = compared(yield* scored(plain, b, from, 2, how), yield* scored(taught, b, from, 2, how));
  const says = `From “${p.ask}”: ` + xs.map(x => MEM.put(T[x.t].text, x.by)).join(' ');
  const harm = (own.gain || 0) < 0 || (all.gain || 0) < -SET.coachCost;
  pay(!harm);
  if (harm) return note({ what: 'refused', says, gain: Math.min(own.gain || 0, all.gain || 0), ...about });
  const sure = (own.gain || 0) > 0;
  MEM.teach(
    map.memory,
    xs.map(x => ({ ...x, trial: !sure }))
  ).forEach(q => {
    if (q && sure) delete q.trial;
  });
  return note({ what: sure ? 'lesson kept' : 'lesson on trial', says, gain: own.gain || 0, ...about });
}

/* After each practised puzzle. Returns what the coach did, or null. */
function* coachSteps(map, th, how) {
  const c = (map.coach ??= newCoach());
  const first = th.alone ?? th.first ?? th;
  map.fixes ??= [];
  c.recent.push({
    p: th.puzzle.id,
    steps: first.hops.map(h => h.link.split('>')[1]),
    words: [...askWords(th.puzzle)],
    right: isRight(first),
    ...(SET.coachTools === 'lessons' && isRight(first) && SET.fill === 'memory' && !MEM.onTopic(first)
      ? { luck: true }
      : {})
  });
  if (c.recent.length > SET.coachLooks) c.recent.shift();
  if (map.puzzlesSeen % SET.coachEvery) return null;
  const known = c.recent.filter(s => PUZZLE[s.p] && !PUZZLE[s.p].held);
  const kinds = shuffled([...new Set(known.map(s => PUZZLE[s.p].family))], map.seed, 700 + c.rounds);
  if (kinds.length < 4) return null;
  const mine = new Set(kinds.slice(0, kinds.length >> 1));
  const puzzles = [...new Set(known.map(s => s.p))].map(id => PUZZLE[id]);
  const gate = puzzles.filter(p => !mine.has(p.family));
  const rest = puzzles.filter(p => mine.has(p.family));
  const draw = () => chance(map.seed, LUCK.coach, c.luck++);
  const random = SET.coach === 'random';
  const note = x => {
    c.log.push({ at: map.puzzlesSeen, ...x });
    if (c.log.length > 200) c.log.shift();
    if (x.calls) th.coached = (th.coached ?? 0) + x.calls;
    how.watch?.({ is: 'coach', ...x });
    return x;
  };
  c.rounds++;
  if (SET.coachTools === 'lessons' && how.help) {
    const did = yield* lessonSteps(map, known, draw, random, note, how);
    if (did) return did;
  }
  if (SET.coachWhen === 'stuck' && !known.some(s => keepsFailing(map, s.p))) return null;
  /* Every sixth time an older fix is weighed again. */
  if (c.rounds % 6 === 0 && map.fixes.length) {
    const i = Math.floor(draw() * map.fixes.length);
    const gain = yield* weigh(
      map,
      map.fixes.filter((_, j) => j !== i),
      puzzles,
      [],
      1,
      how
    );
    if (gain !== null) {
      const [out] = map.fixes.splice(i, 1);
      return note({ what: 'undone', says: say(out), gain });
    }
    return null;
  }
  const got = propose(
    c,
    known.filter(s => mine.has(PUZZLE[s.p].family)),
    draw,
    random
  );
  if (!got) return null;
  const gain = yield* weigh(map, [...map.fixes, got.fix], gate, rest, 1, how);
  const kept = gain !== null;
  if (kept) map.fixes = [...map.fixes, got.fix];
  const did = note({ what: kept ? 'kept' : 'refused', says: say(got.fix), gain: gain ?? 0 });
  if (!random) paid(c, got.path, kept);
  if (!random) yield* selfSteps(c, got.path, gain ?? 0, draw, note);
  return did;
}
/* The coach on itself: its own refused sentences are the thoughts that went wrong. */
function* selfSteps(c, path, gain, draw, note) {
  (c.past ??= []).push({ path, gain });
  const n = SET.coachTrial;
  const total = l => l.reduce((a, x) => a + x.gain, 0);
  if (c.past.length > 4 * n) c.past.shift();
  if (c.trial) {
    if (++c.trial.tries < n) return;
    const better = total(c.past.slice(-n)) > c.trial.was;
    const says = c.trial.says;
    if (!better) c.fixes = c.trial.fixes;
    c.trial = null;
    note({ what: better ? 'kept about itself' : 'undone about itself', says, gain: 0 });
    return;
  }
  if (c.past.length < n || c.past.length % n) return;
  const seen = c.past.map(x => ({ steps: x.path.map(k => k.split('>')[1]), words: [], right: x.gain > 0 }));
  const own = { ...c, links: {}, fixes: [], tried: c.fixes.map(keyOfFix) };
  const out = propose(own, seen, draw, true);
  if (!out || (out.fix.when !== 'always' && out.fix.when !== 'after')) return;
  c.trial = { tries: 0, was: total(c.past.slice(-n)), fixes: c.fixes, says: say(out.fix) };
  c.fixes = [...c.fixes, out.fix];
  note({ what: 'trying about itself', says: c.trial.says, gain: 0 });
}
const okFix = f =>
  f &&
  typeof f === 'object' &&
  typeof f.step === 'string' &&
  Object.hasOwn(SITUATION, f.when) &&
  Object.hasOwn(CHANGE, f.change) &&
  (f.of === null || (typeof f.of === 'string' && f.of.length < 60));
function openCoach(m) {
  const c = newCoach();
  const text = s => typeof s === 'string' && s.length < 400;
  const list = (l, ok) => (Array.isArray(l) ? l : []).filter(ok);
  const whole = n => Math.max(0, Number(n) | 0);
  const fixes = l => list(l, okFix).map(({ step, when, of, change }) => ({ step, when, of, change }));
  const steps = LAYERS.flat();
  c.fixes = fixes(m.fixes).filter(f => steps.includes(f.step));
  c.tried = list(m.tried, text).slice(-400);
  c.rounds = whole(m.rounds);
  c.luck = whole(m.luck);
  c.log = list(m.log, x => x && text(x.what) && text(x.says) && Number.isFinite(x.gain) && x.at >= 0).slice(-200);
  c.recent = list(
    m.recent,
    s =>
      s &&
      PUZZLE[s.p] &&
      list(s.steps, id => T[id]).length === s.steps?.length &&
      list(s.words, text).length === s.words?.length &&
      typeof s.right === 'boolean'
  ).slice(-SET.coachLooks);
  for (const [k, l] of Object.entries(m.links || {}))
    if (
      k.split('>').every(x => x === 'start' || steps.includes(x)) &&
      l?.strength >= SET.low &&
      l.strength <= SET.high &&
      l.wins >= 0 &&
      l.uses >= l.wins
    )
      c.links[k] = { strength: l.strength, uses: l.uses | 0, wins: l.wins | 0 };
  for (const [k, l] of Object.entries(m.links || {})) {
    const [a, b, more] = k.replace(/^ask /, '').split('>');
    if (
      k.startsWith('ask ') &&
      !more &&
      (a === 'start' || T[a]) &&
      T[b] &&
      l?.strength >= SET.low &&
      l.strength <= SET.high &&
      l.wins >= 0 &&
      l.uses >= l.wins
    )
      c.links[k] = { strength: l.strength, uses: l.uses | 0, wins: l.wins | 0 };
  }
  for (const [id, n] of Object.entries(m.asked || {})) if (PUZZLE[id] && n > 0) (c.asked ??= {})[id] = whole(n);
  c.past = list(
    m.past,
    x => x && list(x.path, k => text(k) && k.split('>').length === 2).length === 3 && Number.isFinite(x.gain)
  );
  if (!c.past.length) delete c.past;
  if (m.trial && text(m.trial.says) && Number.isFinite(m.trial.was))
    c.trial = { tries: whole(m.trial.tries), was: m.trial.was, fixes: fixes(m.trial.fixes), says: m.trial.says };
  return c;
}
