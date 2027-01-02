const ROUTE_PACE = 0.3; // how fast the share right of a whole route follows its latest result
/* The steps a thought took, as one name for that way of thinking. */
const wayOf = th => th.hops.map(h => th.lines[h.line - 1].template).join('>');
const lifted = new WeakMap(); // for each map, how many patterns had been born when all its strengths were last within bounds
/* A wrong answer blames the step that stated it in full, and each step before it by SET.earlyBlame (0 to 1). Set it to
   1 for the rule of versions 1 to 1.4. Right answers credit every step in full.
   A thought that ran out of steps rests on no answer. SET.runOut 'light' blames every step it took by SET.outBlame, so
   the map learns to leave dead ends; 'none' teaches nothing, as up to 2.2.
   how.fade says when old habits weaken: 'none', only when they lead to a wrong answer; 'similar', also when another
   step wins at a point where they were possible, for the words of that question; 'all', every habit after every puzzle,
   as up to 1.6. */
function learn(map, th, how = {}) {
  const right = isRight(th);
  const ranOut = th.answer === null && (how.runOut ?? SET.runOut) === 'light';
  const hormone = (how.hormone ?? SET.hormone) !== 'off' && th.hops.length > 0;
  const apart = (how.hormone ?? SET.hormone) === 'apart';
  const placed = hormone && !apart && !right && (ranOut || th.answer !== null);
  const rested = ranOut || placed ? new Set(th.hops.map(h => h.line)) : restedOn(th);
  const route = wayOf(th);
  const rate = map.routes[route] ?? 0.5;
  const surprise = 1 + Math.abs((right ? 1 : 0) - rate);
  const fade = how.fade ?? SET.fade;
  const everywhere = fade === 'all' ? SET.decay : 0;
  const rivals = new Set();
  if (fade === 'similar' && right)
    for (const h of th.hops)
      for (const o of h.options)
        if (!h.link.endsWith('>' + o.id)) for (const w of askWords(th.puzzle)) rivals.add(w + '>' + o.id);
  const used = new Set();
  const changes = {};
  const ends = id => find(map, id.split('>')[1])?.makes === 'answer';
  /* When runs disagreed somewhere on the way to a wrong answer, the blurriest step takes the full blame instead of the
     last. */
  const blurred = right ? 0 : Math.max(0, ...th.hops.filter(h => rested.has(h.line)).map(h => h.blur ?? 0));
  const guilty =
    blurred > 0
      ? new Set(th.hops.filter(h => rested.has(h.line) && h.blur === blurred).map(h => h.link.split('>')[1]))
      : null;
  /* With the hormone rule, the share of a link is the most any of its hops got, and the same for a step. */
  const share = {};
  const shareOfStep = {};
  if (placed)
    blameShares(map, th).forEach((x, i) => {
      const link = th.hops[i].link;
      const id = link.split('>')[1];
      share[link] = Math.max(share[link] ?? 0, x);
      shareOfStep[id] = Math.max(shareOfStep[id] ?? 0, x);
    });
  const part = (id, ofStep = false) =>
    placed
      ? ofStep
        ? shareOfStep[id.split('>')[1]]
        : share[id]
      : right || (guilty ? guilty.has(id.split('>')[1]) : ends(id))
        ? 1
        : ranOut
          ? SET.outBlame
          : SET.earlyBlame;
  th.hops.forEach(h => {
    const l = map.links[h.link];
    l.uses++;
    if (right) l.wins++;
    else if (part(h.link) < 1) l.eased = (l.eased || 0) + 1 - part(h.link);
    if (rested.has(h.line)) used.add(h.link);
  });
  /* Without fading only what was used can change. The strengths of a newborn pattern may start below the floor, so the
     first time after a birth the whole map is gone through, which lifts them. */
  const all = everywhere > 0 || (map.born > 0 && lifted.get(map) !== map.born);
  if (all) lifted.set(map, map.born);
  for (const id of all ? Object.keys(map.links) : used) {
    const l = map.links[id];
    const before = l.strength;
    const push = used.has(id)
      ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1) * part(id)))
      : 0;
    l.strength = inBounds(before + push - everywhere * before);
    if (push) changes[id] = [before, l.strength];
  }
  for (const id of used) {
    const key = mistakeKey(th.puzzle, id);
    if (right) delete map.mistakes[key];
    else map.mistakes[key] = (map.mistakes[key] ?? 0) + part(id);
    if (map.mistakes[key] === 0) delete map.mistakes[key];
  }
  const called = new Set();
  const askedWords = askWords(th.puzzle);
  for (const w of askedWords)
    for (const id of [...TO, ...(SET.unused === 'on' ? [LAST_CHECK.id] : []), ...map.grown.map(t => t.id)])
      map.words[w + '>' + id] ??= wordStart(map, w + '>' + id);
  for (const id of new Set([...used].map(l => l.split('>')[1]))) {
    const t = map.grown.find(t => t.id === id);
    if (t) {
      t.uses++;
      if (right) t.wins++;
      t.last = map.puzzlesSeen;
    }
  }
  th.hops.forEach(h => {
    if (rested.has(h.line)) askedWords.forEach(w => called.add(w + '>' + h.link.split('>')[1]));
  });
  for (const key of called) {
    const r = (map.wordRecord[key] ??= [0, 0]);
    r[1] += part(key, true);
    if (right) r[0]++;
  }
  for (const key of all ? Object.keys(map.words) : new Set([...called, ...rivals])) {
    const s = map.words[key];
    const push = called.has(key)
      ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1) * part(key, true)))
      : 0;
    map.words[key] = inBounds(s + push - (rivals.has(key) ? SET.fadeRivals : everywhere) * s);
  }
  if (SET.board === 'on') {
    const hops = th.hops.filter(h => rested.has(h.line));
    if (chainsOn()) MEM.noteEnd(map, th, right);
    noteSigns(map, hops, right, id => part(id, true));
  }
  map.routes[route] = rate + ROUTE_PACE * ((right ? 1 : 0) - rate);
  if (hormone) feel(map, th, right, share, apart);
  if (SET.patterns === 'on') noteTaken(map, th);
  if ((how.curious ?? SET.curious) > 0) noteTried(map, th);
  return { right, surprise, changes, ...(placed ? { blame: share } : {}) };
}
