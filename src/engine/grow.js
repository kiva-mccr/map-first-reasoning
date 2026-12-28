/* ===== Growing patterns =====
   how.grow is a list of moves: 'merge', 'split', 'specialise', 'fade'. Every so often the map looks over its saved
   cases, proposes changes, and puts the best through a test gate: the same saved puzzles are replayed with and without
   the change. It is kept only if it gets more of them right, or as many in fewer steps. Taught patterns are never
   deleted. */
const PUZZLE = Object.fromEntries(PUZZLES.map(p => [p.id, p]));
function remember(map, th) {
  const rested = restedOn(th);
  map.cases.push({
    p: th.puzzle.id,
    right: isRight(th),
    hops: th.hops.map(h => {
      const l = th.lines[h.line - 1];
      return { id: l.template, used: rested.has(l.n), fills: l.labels ? [] : l.fillers.map(f => [f.blank, f.words]) };
    })
  });
  if (map.cases.length > SET.keepCases) map.cases.shift();
}
const partsOf = t => t.steps ?? [{ id: t.id, base: t.base ?? t.id, text: t.text, lock: t.lock, triggers: t.triggers }];
const joined = texts =>
  texts
    .map((s, i) => {
      const x = s.replace(/\.$/, '');
      return i ? x[0].toLowerCase() + x.slice(1) : x;
    })
    .join('; ') + '.';
/* A newborn starts with its parents' links and records: into it as into the first parent, out of it as out of the
   last. */
function adopt(map, child, first, last) {
  for (const l of Object.values(map.links)) {
    if (l.to === first) map.links[l.from + '>' + child] = { ...l, to: child };
    if (l.from === last) map.links[child + '>' + l.to] = { ...l, from: child };
  }
  for (const store of ['words', 'wordRecord', 'mistakes'])
    for (const key of Object.keys(map[store])) {
      const cut = key.lastIndexOf('>');
      if (key.slice(cut + 1) !== first) continue;
      const v = map[store][key];
      map[store][key.slice(0, cut + 1) + child] = Array.isArray(v) ? [...v] : v;
    }
}
/* Then the saved cases say how it would have done, and that replaces what it inherited. */
function credit(map, seen, from, to, words, right) {
  const l = linkOf(map, from, to);
  if (!seen.has(l)) {
    seen.add(l);
    l.uses = l.wins = 0;
    delete l.eased;
  }
  l.uses++;
  if (right) l.wins++;
  l.strength = Math.min(SET.high, winShare(l.wins, l.uses));
  for (const w of words) {
    const key = w + '>' + to;
    if (!seen.has(key)) {
      seen.add(key);
      map.wordRecord[key] = [0, 0];
    }
    const r = map.wordRecord[key];
    r[1]++;
    if (right) r[0]++;
    map.words[key] = Math.min(SET.high, winShare(...r));
  }
}
/* What a change has to show. special: the puzzles that must have the same words in the same blank. gap: how much better
   each half of a split must do in its own place. seen: how often a next step must have been taken to count. replayed:
   how many puzzles are replayed that used the parents, and as many others. shorter: the steps a puzzle it must save if
   it gets no more right. failing: a pattern right less often than this may go at once. */
const GATE = { special: 5, gap: 0.5, seen: 5, replayed: 30, shorter: 0.1, failing: 0.4 };
function proposals(map, moves) {
  const out = [];
  const C = map.cases.map(c => ({ ...c, puzzle: PUZZLE[c.p] }));
  const have = new Set([...map.grown.map(t => t.sig), ...map.refused]);
  const active = new Set(awake(map).map(t => t.id));
  const add = p => {
    if (!have.has(p.sig)) out.push(p);
  };
  if (moves.includes('specialise'))
    for (const id of active) {
      const t = find(map, id);
      const seen = {};
      if (t.steps || t.lock) continue;
      for (const c of C)
        if (c.right)
          for (const h of c.hops)
            if (h.id === id && h.used)
              for (const [b, w] of h.fills) {
                const e = (seen[b + '|' + w] ??= { b, w, n: 0, puzzles: new Set() });
                e.n++;
                e.puzzles.add(c.p);
              }
      /* The same words in the same blank, right every time and in at least five puzzles: bake them in. */
      for (const e of Object.values(seen))
        if (e.n >= SET.minUses && e.puzzles.size >= GATE.special)
          add({
            move: 'specialise',
            worth: e.n,
            sig: `spec|${id}|${e.b}|${e.w}`,
            parents: [id],
            make: x => [
              {
                id: x,
                base: t.base ?? id,
                name: `${t.name}: ${e.w}`,
                text: t.text.replace(`[${e.b}]`, e.w),
                needs: t.needs,
                triggers: [e.w.split(' ').find(w => !['the', 'was', 'is'].includes(w)) ?? e.w.split(' ')[0]].map(lower),
                makes: t.makes,
                lock: [e.b, e.w],
                when: t.when ?? []
              }
            ]
          });
    }
  if (moves.includes('merge')) {
    /* A chain is a run of steps the answer rested on, with idle steps left out. It must keep winning, overall or
       whenever one word is in the question. */
    const chains = {};
    for (const c of C) {
      const used = c.hops.filter(h => h.used).map(h => h.id);
      const words = askWords(c.puzzle);
      for (let a = 0; a < used.length; a++)
        for (let n = 2; n <= SET.longest && a + n <= used.length; n++) {
          const e = (chains[used.slice(a, a + n).join('>')] ??= { ids: used.slice(a, a + n), rows: [], by: {} });
          e.rows.push({ from: a ? used[a - 1] : 'start', words, right: c.right });
          for (const w of [' ', ...words]) {
            const r = (e.by[w] ??= [0, 0]);
            r[1]++;
            if (c.right) r[0]++;
          }
        }
    }
    for (const e of Object.values(chains)) {
      const wins = Math.max(
        0,
        ...Object.values(e.by)
          .filter(r => r[0] / r[1] >= SET.minWin)
          .map(r => r[0])
      );
      if (wins < SET.minUses || e.ids.some(id => !active.has(id))) continue;
      const ts = e.ids.map(id => find(map, id));
      const steps = ts.flatMap(partsOf);
      const end = ts[ts.length - 1];
      if (steps.length > SET.longest) continue;
      const when = ts
        .flatMap(t => t.when ?? [])
        .filter((x, i, all) => all.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i);
      add({
        move: 'merge',
        worth: wins * (ts.length - 1),
        sig: 'merge|' + steps.map(s => s.id).join('+') + '|' + when.join(),
        parents: [ts[0].id, end.id],
        make: x => [
          {
            id: x,
            name: ts.map((t, i) => (i ? lower(t.name) : t.name)).join(', then '),
            text: joined(steps.map(s => s.text)),
            needs: ts[0].needs,
            triggers: ts[0].triggers,
            makes: end.makes,
            steps,
            when
          }
        ],
        teach: (m, x) => {
          const seen = new Set();
          for (const r of e.rows) credit(m, seen, r.from, x, r.words, r.right);
        }
      });
    }
  }
  if (moves.includes('split'))
    for (const id of active) {
      /* Two ideas in one pattern: with some word in the puzzle one next step wins, without it another does. */
      const t = find(map, id);
      const rows = [];
      if (t.makes === 'answer') continue;
      for (const c of C)
        c.hops.forEach((h, i) => {
          if (h.id === id && h.used && c.hops[i + 1])
            rows.push({ words: storyWords(c.puzzle), next: c.hops[i + 1].id, right: c.right });
        });
      if (
        rows.length < 2 * SET.minUses ||
        (SET.splitErrors && rows.filter(r => !r.right).length / rows.length < SET.splitErrors)
      )
        continue;
      const names = SET.splitErrors
        ? new Set(C.flatMap(c => c.puzzle.story.flatMap(x => x[0].match(/(?<!^)\b[A-Z][a-z]+/g) ?? [])).map(lower))
        : new Set();
      const words = {};
      rows.forEach(r =>
        r.words.forEach(w => {
          words[w] = (words[w] ?? 0) + 1;
        })
      );
      const tally = list => {
        const m = {};
        list.forEach(r => {
          const e = (m[r.next] ??= [0, 0]);
          e[1]++;
          if (r.right) e[0]++;
        });
        return m;
      };
      const top = m =>
        Object.entries(m)
          .filter(([, e]) => e[1] >= GATE.seen)
          .sort((x, y) => winShare(...y[1]) - winShare(...x[1]))[0];
      let best = null;
      for (const w in words)
        if (!names.has(w) && words[w] >= SET.minUses && rows.length - words[w] >= SET.minUses) {
          const yes = tally(rows.filter(r => r.words.has(w)));
          const no = tally(rows.filter(r => !r.words.has(w)));
          const a = top(yes);
          const b = top(no);
          if (!a || !b || a[0] === b[0]) continue;
          const gap =
            winShare(...a[1]) -
            winShare(...(no[a[0]] ?? [0, 2])) +
            winShare(...b[1]) -
            winShare(...(yes[b[0]] ?? [0, 2]));
          if (gap > GATE.gap && (!best || gap > best.gap)) best = { gap, w };
        }
      if (best)
        add({
          move: 'split',
          worth: ((SET.splitErrors ? 2 * rows.filter(r => !r.right).length : rows.length) * best.gap) / 2,
          sig: `split|${id}|${best.w}`,
          parents: [id],
          replaces: id,
          make: x =>
            [true, false].map(yes => ({
              ...t,
              id: x + (yes ? 'a' : 'b'),
              base: t.base ?? (t.steps ? undefined : id),
              name: `${t.name}, ${yes ? 'with' : 'without'} “${best.w}”`,
              when: [...(t.when ?? []), [best.w, yes]]
            })),
          teach: (m, x) => {
            const yes = x.endsWith('a');
            const seen = new Set();
            for (const l of Object.values(m.links))
              if (l.from === x) {
                l.uses = l.wins = 0;
                delete l.eased;
              }
            for (const r of rows) if (r.words.has(best.w) === yes) credit(m, seen, x, r.next, [], r.right);
          }
        });
    }
  return out.sort((a, b) => b.worth - a.worth);
}
const copyMap = m => {
  const { cases, log, templates, ...rest } = m;
  return { ...structuredClone(rest), cases, log, templates };
};
function born(map, p) {
  const m = copyMap(map);
  const ts = p.make('p' + ++m.born);
  for (const t of ts) {
    m.grown.push({
      version: 1,
      kind: 'grown',
      status: 'earned',
      move: p.move,
      sig: p.sig,
      parents: p.parents,
      born: m.puzzlesSeen,
      last: m.puzzlesSeen,
      ...t,
      uses: 0,
      wins: 0
    });
    adopt(m, t.id, p.parents[0], p.parents[p.parents.length - 1]);
    p.teach?.(m, t.id);
  }
  if (p.replaces) m.resting.push(p.replaces);
  return m;
}
function forget(map, id) {
  const t = map.grown.find(x => x.id === id);
  if (!t) return;
  const gone = t.move === 'split' ? map.grown.filter(x => x.sig === t.sig) : [t];
  map.grown = map.grown.filter(x => !gone.includes(x));
  if (t.move === 'split') map.resting = map.resting.filter(x => x !== t.parents[0]);
  const lost = new Set(gone.map(x => x.id));
  for (const k of Object.keys(map.links)) if (k.split('>').some(x => lost.has(x))) delete map.links[k];
  for (const s of ['words', 'wordRecord', 'mistakes'])
    for (const k of Object.keys(map[s])) if (lost.has(k.slice(k.lastIndexOf('>') + 1))) delete map[s][k];
}
const REPLAY_FROM = 100000; // luck follows puzzlesSeen, so replays count from here and always meet the same luck
/* Replays saved puzzles without learning, with fixed luck. Half of them, where possible, are ones that used the
   parents. It stops and returns null as soon as the share right can no longer reach atLeast. */
function replay(map, ids, how, atLeast = 0) {
  const m = copyMap(map);
  const share = n => n / ids.length / 2;
  let left = 2 * ids.length;
  let right = 0;
  let steps = 0;
  for (let k = 0; k < 2; k++)
    for (const [i, id] of ids.entries()) {
      if (share(right + left--) < atLeast) return null;
      m.puzzlesSeen = REPLAY_FROM + 1000 * k + i;
      const th = solve(m, PUZZLE[id], { ...how, learning: false, back: false, retry: false });
      if (isRight(th)) right++;
      steps += th.hops.length;
    }
  return { right: share(right), steps: share(steps) };
}
function grow(map, how) {
  const moves = how.grow;
  const at = map.puzzlesSeen;
  const fade = moves.includes('fade');
  const note = (move, t, more) => map.log.push({ at, move, name: t.name, ...more });
  const busy = t => at - t.last < SET.quiet && !(t.uses >= SET.minUses && t.wins / t.uses < GATE.failing);
  if (fade)
    for (const t of [...map.grown])
      if (
        map.grown.includes(t) &&
        !map.resting.includes(t.id) &&
        at - t.born >= SET.quiet &&
        !map.grown.some(x => x.sig === t.sig && busy(x)) &&
        !map.grown.some(x => x.parents.includes(t.id) && map.resting.includes(t.id))
      ) {
        forget(map, t.id);
        note('fade', t);
      }
  for (const p of proposals(map, moves).slice(0, SET.tries)) {
    const count = map.grown.filter(t => !map.resting.includes(t.id)).length;
    const needed = p.move === 'split' ? 2 : 1;
    let base = map;
    let out = null;
    if (count + needed > SET.room) {
      // full: the least used pattern has to make way, or nothing is added
      out =
        fade &&
        map.grown
          .filter(
            t =>
              t.move !== 'split' &&
              !map.resting.includes(t.id) &&
              !p.parents.includes(t.id) &&
              at - t.born >= SET.growEvery * 2
          )
          .sort((a, b) => a.uses / (at - a.born) - b.uses / (at - b.born))[0];
      if (!out || count + needed - 1 > SET.room) continue;
      base = copyMap(map);
      forget(base, out.id);
    }
    const next = born(base, p);
    if (how.gate !== false) {
      const all = [...new Set(map.cases.map(c => c.p))];
      const near = new Set(map.cases.filter(c => c.hops.some(h => p.parents.includes(h.id))).map(c => c.p));
      const mixed = list => shuffled(list, map.seed, at);
      const ids = [
        ...mixed(all.filter(i => near.has(i))).slice(0, GATE.replayed),
        ...mixed(all.filter(i => !near.has(i))).slice(0, GATE.replayed)
      ];
      const was = replay(map, ids, how);
      const now = replay(next, ids, how, was.right);
      const better =
        now && now.right >= was.right + (p.move === 'split' ? (SET.splitMargin ?? SET.margin) : SET.margin);
      const shorter = now && p.move !== 'split' && now.right >= was.right && now.steps <= was.steps - GATE.shorter;
      if (!better && !shorter) {
        map.refused = [...map.refused, p.sig].slice(-SET.tries * 3);
        continue;
      }
      note(p.move, next.grown[next.grown.length - 1], { was, now });
    } else note(p.move, next.grown[next.grown.length - 1]);
    if (out) note('fade', out);
    Object.assign(map, next);
    return; // one change at a time, so what it did can be seen
  }
}
