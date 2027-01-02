/* One run of a step. attempt is 0 for the first run, 1 for the second and so on. known is what the hop table writes
   here without slips, if that was looked up already. */
function call(map, t, th, attempt, slips, known) {
  if (t === LAST_CHECK) return lastCheck(th);
  if (t.steps) return callMerged(map, t, th, attempt, slips);
  if (SET.fill === 'memory') return MEM.recall(MEM.memoryOf(map), t, th);
  const good = known ?? lookUp(t, th);
  if (!good || !SLIPS[slips ?? 'none']) return good;
  const base = good.base;
  const key = th.puzzle.id + '|' + base + '|' + good.label;
  const [rate, blind] = slipRate(slips, key);
  if (chance(map.seed, LUCK.slip, map.puzzlesSeen, th.tried, th.hops.length, th.part ?? 0, attempt, hash(base)) >= rate)
    return good;
  const ways = mixupsOf(th.puzzle, base, good.label);
  if (!ways.length) return good;
  const way =
    ways[
      Math.floor(
        (blind ? chance(hash(key), 5) : chance(map.seed, LUCK.slipWay, map.puzzlesSeen, th.tried, attempt, hash(key))) *
          ways.length
      )
    ];
  const fillers = good.fillers.map(f => {
    const words = swapped(f.words, [way]);
    if (words === f.words) return f;
    if (f.line === null || lower(th.lines[f.line - 1].sentence).includes(lower(words))) return { ...f, words };
    const src = th.lines.find(l => lower(l.sentence).includes(lower(words)));
    return { ...f, words, line: src ? src.n : null, stray: !src };
  });
  const sentence = wording(t, fillers);
  if (sentence === good.sentence) return good;
  const line = exactLine(t, { ...good, fillers, sentence, swaps: [...good.swaps, way], slipped: true });
  return !line || line.sentence === good.sentence ? good : line;
}
/* A merged pattern writes several steps as one sentence. Every part can slip, so merging gets no accuracy for free
   here. */
function callMerged(map, t, th, attempt, slips) {
  const inner = { ...th, lines: [...th.lines] };
  const own = th.lines.length + 1;
  const out = { fillers: [], labels: [], kinds: [], spent: [], swaps: [] };
  const said = [];
  for (let i = 0; i < t.steps.length; i++) {
    const s = t.steps[i];
    const taught = T[s.base ?? s.id];
    inner.part = i;
    if (!needsMet({ ...taught, ...s }, inner.lines)) return null;
    const r = call(map, s, inner, attempt, slips);
    if (!r) return null;
    inner.lines.push({ n: own + i, template: s.id, kind: taught.makes, ...r });
    said.push(r.sentence.replace(/\.$/, ''));
    out.labels.push(r.label);
    out.kinds.push(taught.makes);
    out.spent.push([r.base, r.from]);
    out.slipped ||= r.slipped;
    r.swaps.forEach(x => out.swaps.includes(x) || out.swaps.push(x));
    r.fillers.forEach(f => out.fillers.push({ ...f, part: i, line: f.line >= own ? own : f.line }));
    out.answer = r.fillers[0].words;
  }
  out.sentence =
    said
      .map((s, i) =>
        i && /^(The |So |When |From |Check|To |Since |That )/.test(s) ? s[0].toLowerCase() + s.slice(1) : s
      )
      .join('; ') + '.';
  return { ...out, label: out.labels[out.labels.length - 1] };
}
const fits = (t, p) => (t.when ?? []).every(([w, yes]) => storyWords(p).has(w) === yes);
/* Curiosity: while practising, a step gets an extra pull where it has hardly been tried for this kind of question:
   SET.curious at first, half of it after one try, a third after two. The count is kept only while SET.curious is above
   0. In a test, and on a puzzle held back, the map uses only what it knows. */
const triedHere = (map, p, link) => map.tried?.[mistakeKey(p, link)] ?? 0;
const count = (tally, th) => {
  for (const h of th.hops) {
    const k = mistakeKey(th.puzzle, h.link);
    tally[k] = (tally[k] ?? 0) + 1;
  }
};
const noteTried = (map, th) => count((map.tried ??= {}), th);
/* The same count, kept while SET.patterns is 'on'. Only the 3D picture reads it, to find the patterns in how a map
   thinks. No rule does. */
const noteTaken = (map, th) => count((map.taken ??= { ...map.tried }), th);
/* The signs on the board (memory/board.js). map.signs holds how often a step was right and used under each sign, and
   under any. A step does as usual, 1, until it was right less often under one of the signs that stand now than it is
   as a rule: then the worst of them holds it back. */
const ANY = 'any';
const SIGN_DOUBT = 4; // uses it takes for a sign to count about half
const underSign = (map, sign, id) => {
  const usual = winShare(...(map.signs?.[ANY + '>' + id] ?? [0, 0]));
  const [wins, uses] = map.signs?.[sign + '>' + id] ?? [0, 0];
  return (wins + SIGN_DOUBT * usual) / (uses + SIGN_DOUBT) / usual;
};
const signPull = (map, signs, id) => (signs ? Math.min(1, ...signs.map(s => underSign(map, s, id))) ** 2 : 1);
/* The step held back most, and the sign that does it, to show with the choice. */
const heldMost = (map, signs, opts) =>
  opts
    .flatMap(o => signs.map(sign => ({ id: o.id, sign, by: underSign(map, sign, o.id) })))
    .sort((a, b) => a.by - b.by)[0];
/* part: the share of the blame for a step, which is 1 after a right answer. */
function noteSigns(map, hops, right, part) {
  const seen = new Set();
  for (const h of hops) if (h.signs) for (const s of [ANY, ...h.signs]) seen.add(s + '>' + h.link.split('>')[1]);
  for (const key of seen) {
    const r = ((map.signs ??= {})[key] ??= [0, 0]);
    r[1] += part(key);
    if (right) r[0]++;
  }
}
function options(
  map,
  th,
  {
    hormone = SET.hormone,
    curious = SET.curious,
    noise,
    luck,
    useWords = true,
    useRecord = true,
    useMistakes = true,
    model = false,
    help = false,
    learning = true
  } = {}
) {
  const hop = th.hops.length;
  const out = [];
  const words = useWords ? askWords(th.puzzle) : [];
  const reach =
    hormone === 'off' || hormone === 'apart' ? 0 : SET.reach * (hormone === 'new' ? unfamiliar(map, th.puzzle) : 1);
  const wonders = curious > 0 && learning && !th.puzzle.held;
  const feels = hormone === 'apart' && triesOf(map, th.puzzle) < SET.feelTries;
  th.at = map.puzzlesSeen;
  th.sure = !learning; // in a test, lessons still on trial are left out
  MEM.seeEnds(map, th);
  th.signs =
    SET.board === 'on' && SET.fill === 'memory' && !model ? MEM.signsOf(th, call(map, T.answer, th, 0, 'none')) : null;
  for (const t of [
    ...awake(map, model || SET.fill === 'memory'),
    ...(SET.unused === 'on' && !model ? [LAST_CHECK] : [])
  ]) {
    const id = t.id;
    const key = th.last + '>' + id;
    if (map.links[key]?.cut || !fits(t, th.puzzle) || !needsMet(t, th.lines)) continue;
    if (th.skip.has(id)) continue;
    // a model writes only the step that is chosen
    const filled = model ? hasSource(t, th.lines) : call(map, t, th, 0, 'none');
    if (!filled && !(help && th.tried && MEM.canAsk(MEM.memoryOf(map), t, th))) continue;
    const missed = useMistakes ? mistakesOf(map, th.puzzle, key) : 0;
    const pull = words.length ? average(words.map(w => wordPull(map, w + '>' + id, useRecord))) : null;
    const habit = linkPull(linkOf(map, th.last, id), useRecord);
    out.push({
      id,
      strength:
        ((COACH.fixPull(map, th, id) * (pull === null ? habit : (habit + pull) / 2) * signPull(map, th.signs, id)) /
          (1 + missed * SET.mistakeWeight) /
          (1 + (reach && reach * lingering(map, id)))) *
          (feels ? feeling(map, id) : 1) +
        (wonders ? curious / (1 + triedHere(map, th.puzzle, key)) : 0),
      missed,
      draw: chance(map.seed, LUCK.step, map.puzzlesSeen, hop, drawKey(key), ...(th.tried ? [th.tried] : [])),
      filled
    });
  }
  th.held = th.signs && out.length > 1 ? heldMost(map, th.signs, out) : null;
  return rank(out, noise, luck);
}
/* The question words that favoured the chosen step over the others that were possible, strongest first. */
function swayOf(map, th, opts, useRecord) {
  if (opts.length < 2) return [];
  return askWords(th.puzzle)
    .map(word => {
      const s = opts.map(o => wordPull(map, word + '>' + o.id, useRecord));
      return { word, by: s[0] - average(s.slice(1)) };
    })
    .filter(x => x.by > 0.05)
    .sort((a, b) => b.by - a.by);
}
