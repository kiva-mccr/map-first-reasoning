/* ===== Asking for help =====
   With how.help the map thinks alone first. Only when that went badly it thinks again, and may then also pick a step
   its memory cannot fill, which a language model fills. What the model writes becomes a lesson only if the thought
   ended right and rested on it. A lesson is on trial until it has helped on two other puzzles, and it is dropped if it
   mostly ends in wrong answers. */
// their blanks are invented, so there is nothing to look up or to teach
const MADE_UP = new Set([...CROWD, LAST_CHECK.id]);
/* A step is only worth a question if the memory has no pattern at all that fits these lines. If one fits, the step is
   known and there is simply nothing new to say. The answer is the exception: it is asked for when the newest thing
   worked out has an unknown shape. */
const known = (mem, th, t, pool, ask) =>
  [...at(mem).patterns.values()].some(
    p => p.t === t && (!th.sure || trusted(p)) && inUse(p, th) && fitsLines(p, pool, ask).length > 0
  );
const knows = (mem, t, th) => {
  const lines = seenLines(th.lines);
  const ask = shapeOf(th.puzzle);
  if (t.id === 'event') {
    const next = linesFor(t, 'X', th.lines)[0];
    return !next || known(mem, th, 'event', [lines[next.n - 1]], ask);
  } // the next happening is what counts
  if (t.id === 'answer') {
    const from = answerLine(th, lines);
    return !!from && known(mem, th, 'answer', [from], ask);
  }
  return known(mem, th, t.id, lines, ask);
};
const canAsk = (mem, t, th) =>
  !MADE_UP.has(t.id) &&
  (th.asks?.length ?? 0) < SET.maxAsks &&
  !th.gaveUp?.has(t.id) &&
  hasSource(t, th.lines) &&
  (th.pushed || !knows(mem, t, th));
/* With SET.askMore 'on', a puzzle that keeps going wrong is a reason to ask more, and for something else: in practice,
   once it was tried SET.pushAfter times and is hardly ever right, the map asks about it even when it believes it knows,
   and avoids every reply that failed before. At most SET.pushMost times a puzzle, so one it can't do doesn't ask
   forever. A right answer starts the count again. */
const stubborn = (map, mem, p) => {
  const r = map.practice[p.id];
  return !!r && r[1] >= SET.pushAfter && r[0] < HOPELESS && (mem.pushed?.[p.id] ?? 0) < SET.pushMost;
};
const trusted = p => !p.trial || p.helped.size >= 2;
/* The fewest lines that hold all the words the model copied. */
function sourcesOf(t, by, lines) {
  const need = Object.entries(by)
    .filter(([b]) => T[t].blanks[b] && T[t].blanks[b][0] !== 'open')
    .map(([, w]) => low(w));
  const pool = lines.filter(l => l.kind !== 'ask' && l.kind !== 'goal');
  if (sumOf({ id: t })) {
    // what there was comes from a fact and what was added from a happening, also when both are "two"
    const took = SUMS[t]
      .slice(0, 2)
      .map(b =>
        pool.findLast(l => T[t].blanks[b].includes(l.kind) && numbersIn(l.text).some(x => x.words === low(by[b])))
      );
    return took.every(Boolean) ? took : null;
  }
  const hits = need.map(w => pool.filter(l => within(w, l.text)));
  if (hits.some(h => !h.length)) return null;
  const took = [];
  for (const h of [...hits].sort((a, b) => a.length - b.length))
    if (!h.some(l => took.includes(l))) took.push(h[h.length - 1]);
  if (t === 'rule' || t === 'because' || t === 'ruleout' || t === 'liar') {
    const other = pool.find(
      l => !took.includes(l) && took.length === 1 && shareWord({ sentence: l.text }, { sentence: took[0].text })
    );
    if (other) took.push(other);
  }
  return took;
}
/* Whether the lines a thought rests on hold everything the question names. "What is Winona afraid of?" can't rest on
   Emily alone, even if the answer is right by luck. */
const onTopic = th => {
  aboutLines(th);
  const rested = restedOn(th);
  const held = new Set(th.lines.filter(l => rested.has(l.n)).flatMap(l => [...l.topic]));
  return topicOf(th.puzzle).every(w => held.has(w));
};
function lessonsOf(th) {
  const rested = restedOn(th);
  const lines = seenLines(th.lines);
  const names = namesIn(th.puzzle);
  const ask = shapeOf(th.puzzle);
  const out = [];
  for (const h of th.hops) {
    const l = th.lines[h.line - 1];
    if (!l.asked || !rested.has(l.n)) continue;
    const by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words]));
    const from = sourcesOf(l.template, by, lines.slice(0, l.n - 1));
    if (from) out.push({ at: l.n, t: l.template, by, from, ask, names, puzzle: th.puzzle.id });
  }
  return out;
}
/* With SET.idle 'aside', lessons written by us that never led to a right answer step aside, once the map had time to
   try them: SET.idleAfter thoughts for each puzzle it practised. They are not thrown away. A thought that finds no
   answer without them starts again with all of them (th.wide), and one that then helps is back in use. A lesson from
   the model isn't touched, it has a trial of its own. */
const inUse = (p, th) => !p.aside || th?.wide || SET.idle !== 'aside'; // with the switch off again, all are in use
const LOOK_EVERY = 25; // thoughts between two looks
function stepAside(map, mem) {
  mem.turns = (mem.turns ?? 0) + 1;
  const due = SET.idleAfter * Object.keys(map.practice).length;
  if (mem.turns < due || mem.turns % LOOK_EVERY) return;
  let n = 0;
  for (const p of mem.patterns.values())
    if (!p.aside && !p.trial && !p.x.puzzle && !p.helped?.size && mem.turns - (p.from ?? 0) >= due) {
      p.aside = true;
      n++;
    }
  if (n) caches.delete(mem);
}
const anyAside = map =>
  SET.idle === 'aside' && SET.fill === 'memory' && [...memoryOf(map).patterns.values()].some(p => p.aside);
/* After a thought: patterns that were used get their mark, and those on trial that mostly fail are dropped. */
function mark(mem, th, right) {
  const rested = restedOn(th);
  let dropped = 0;
  for (const h of th.hops) {
    const l = th.lines[h.line - 1];
    const p = l.by && mem.patterns.get(l.by);
    if (!p || !rested.has(l.n)) continue;
    p.helped ??= new Set();
    p.failed ??= new Set();
    if (right) {
      if (th.puzzle.id !== p.x.puzzle) p.helped.add(th.puzzle.id);
      p.failed.delete(th.puzzle.id);
    } else p.failed.add(th.puzzle.id);
    if (p.aside && p.helped.size) {
      delete p.aside;
      caches.delete(mem);
    }
    if (p.trial && p.failed.size >= SET.dropAfter && p.failed.size > SET.dropRatio * p.helped.size) {
      mem.patterns.delete(l.by);
      dropped++;
    }
  }
  if (dropped) caches.delete(mem);
  if (SET.kin === 'on' && right && onTopic(th)) thoughtLinks(mem, th);
  return dropped;
}
/* A story line that no remembered shape can take in: the plainest sign of being out of its depth. */
const unread = (mem, p) =>
  seenLines(startThread(p).lines).filter(
    l =>
      l.kind !== 'ask' &&
      ![...mem.patterns.values()].some(
        q =>
          trusted(q) &&
          inUse(q) &&
          q.t !== 'answer' &&
          !MADE_UP.has(q.t) &&
          ready(q).some((re, i) => q.kinds[i] === l.kind && re.test(l.text))
      )
  ).length;
const MORE = {
  follows: [
    [
      ['Otto is stronger than Greta.', 'Hugo is stronger than Otto.', 'Who is the weakest?'],
      'From [hugo is stronger than otto] and [otto is stronger than greta], it follows that [hugo is stronger than greta]'
    ],
    [
      [
        'The violin is in the trunk.',
        'The rope is in the cart.',
        'The trunk is in the chapel.',
        'Where is the violin?'
      ],
      'From [the violin is in the trunk] and [the trunk is in the chapel], it follows that [the violin is in the chapel]'
    ]
  ],
  carries: [
    [
      [
        'The event is: Greta picked up the rope.',
        'The event is: Hugo went to the harbour.',
        'The event is: Greta went to the mill.'
      ],
      '[Greta] has [the rope] and went to [the mill]'
    ]
  ],
  stays: [
    [
      [
        'The event is: Greta picked up the rope.',
        'The event is: Greta went to the mill.',
        'The event is: Greta put down the rope.'
      ],
      '[Greta] put down [the rope] in [the mill]'
    ]
  ],
  gets: [
    [
      ['The event is: Hugo gave the rope to Otto.', 'The event is: Otto gave the rope to Greta.'],
      '[Otto] gave [the rope] to [Greta]'
    ]
  ],
  hadit: [[['The event is: Hugo gave the rope to Otto.'], '[Hugo] gave [the rope] to [Otto]']],
  flip: [
    [
      ['Hugo is richer than Otto.', 'Greta is richer than Hugo.'],
      '[Greta] is [richer] than [Hugo], so [Hugo] is [poorer]'
    ]
  ],
  rule: [
    [
      ['If the rope snaps, the cart rolls away.', 'If the whistle blows, the rope snaps.', 'The whistle blows.'],
      'Since [the whistle blows], [the rope snaps]'
    ]
  ],
  because: [
    [
      ['If the rope snaps, the cart rolls away.', 'If the whistle blows, the train leaves.', 'The cart rolls away.'],
      '[the cart rolls away] because [the rope snaps]'
    ]
  ],
  ruleout: [
    [
      ['The rope is in the trunk, the closet or the cart.', 'The rope is not in the closet.'],
      'That rules out [the closet], so [the rope is in the trunk or the cart]'
    ],
    [
      ['Hugo lies, so it is not true that the rope is in the cart.', 'The rope is in the cart or the trunk.'],
      'That rules out [the cart], so [the rope is in the trunk]'
    ]
  ],
  liar: [
    [
      ['The rope is in the cart or the trunk.', 'Otto says the rope is in the cart.', 'Otto always lies.'],
      '[Otto] lies, so it is not true that [the rope is in the cart]'
    ]
  ],
  trust: [
    [
      ['Otto says the rope is not in the cart.', 'Otto always tells the truth.'],
      '[Otto] says so, so [the rope is not in the cart]'
    ]
  ],
  belongs: [
    [
      ['Every otter is a climber.', 'Every newt is afraid of thunder.', 'Momo is a newt.'],
      'Every [newt] [is afraid of thunder], and [momo]'
    ]
  ],
  adds: [[['Greta has two buttons.', 'The event is: Greta found three more.'], '[two] and [three] more makes [five]']],
  takes: [
    [['Greta has seven buttons.', 'The event is: Greta lost two of them.'], '[seven] take away [two] leaves [five]'],
    [['Otto has five buttons.', 'The event is: Otto lost three of them.'], '[five] take away [three] leaves [two]']
  ],
  answer: [
    [
      [
        'Hugo is stronger than Otto.',
        'Who is the strongest?',
        'From hugo is stronger than otto and otto is stronger than greta, it follows that hugo is stronger than greta.'
      ],
      'So the answer is [hugo]'
    ],
    [
      [
        'If the rope snaps, the cart rolls away.',
        'What happens in the end?',
        'Since the rope snaps, the cart rolls away.'
      ],
      'So the answer is [the cart rolls away]'
    ]
  ]
};
const betterPrompt = (t, lines) => [
  promptFor(t, lines)[0],
  ...[...(MORE[t.id] ?? []), ...SHOWN[t.id]].flatMap(([l, wrote]) => [
    askFor(t, l),
    { role: 'assistant', content: upTo(t, wrote) }
  ]),
  askFor(
    t,
    lines.map(l => l.sentence)
  )
];
const CLAUSE = { liar: 'claim', trust: 'claim', rule: 'result', because: 'cause', belongs: 'trait' };
/* A clause: what comes after "says", between "if" and the comma, after the comma, or after "Every <one word>". */
const clauses = lines => {
  const out = new Set();
  for (const l of lines) {
    const s = bare(l.sentence).toLowerCase();
    for (const re of [/ says (?:that )?(.+)$/, /^if (.+?), (.+)$/, /^every \S+ (.+)$/]) {
      const m = re.exec(s);
      if (m) m.slice(1).forEach(x => out.add(x));
    }
  }
  return [...out];
};
function betterGrammar(t, lines, not = {}) {
  const words = ls =>
    [
      ...new Set(
        ls
          .flatMap(l => wholeLine(l).match(hasDigits(lines) ? /[a-z'-]+|\d+(?:,\d+)*/g : /[a-z'-]+/g) ?? [])
          .concat(['is', 'in', 'the', 'has', 'of', 'or', 'than'])
      )
    ]
      .map(quote)
      .join(' | ');
  if (t.id === 'follows') {
    const ps = pairs(t, lines);
    return [
      'root ::= ' + ps.map((_, i) => 'pair' + i).join(' | '),
      ...ps.map(
        ([a, b], i) =>
          `pair${i} ::= ${quote(`From [${wholeLine(a)}] and [${wholeLine(b)}], it follows that [`)} word${i} (" " word${i}){1,8} "]"\nword${i} ::= ${words([a, b])}`
      )
    ].join('\n');
  }
  if (t.id === 'event' || t.id === 'runs' || t.id === 'catches') return grammar(t, lines);
  const rules = [];
  const ps = asked(t);
  const name = {};
  let i = 0;
  ps.filter(p => p.blank && !p.again).forEach(p => {
    const b = p.blank;
    const id = 'fill' + 'abcd'[i++];
    name[b] = id;
    if (b === 'what is left') {
      rules.push(`${id} ::= wordx (" " wordx){1,12}`, `wordx ::= ${words(lines.filter(l => !l.asks))}`);
      return;
    }
    if (t.blanks[b][0] === 'open') {
      rules.push(`${id} ::= openword (" " openword){0,2}`, "openword ::= [a-zA-Z] [a-zA-Z'-]*");
      return;
    }
    const from = linesFor(t, b, lines);
    const found = CLAUSE[t.id] === b ? clauses(from) : [];
    const all = (found.length ? found : choices(t, b, lines)).filter(w => !(not[b] ?? []).includes(w));
    rules.push(`${id} ::= ${(all.length ? all : choices(t, b, lines)).map(quote).join(' | ')}`);
  });
  return [
    'root ::= ' + ps.map(p => (p.fixed !== undefined ? quote(p.fixed) : `"[" ${name[p.blank]} "]"`)).join(' '),
    ...rules
  ].join('\n');
}
/* The newest line these words may have come from. */
const lineWith = (t, b, words, th) =>
  (sumOf(t)
    ? b !== 'total' && linesFor(t, b, th.lines).findLast(l => numbersOn([l]).includes(low(words)))
    : seenLines(th.lines).findLast(l => l.kind !== 'ask' && within(low(words), l.text))
  )?.n ?? null;
/* Asks, reads the blanks back, and asks once more if one thing was put in two blanks. */
function* fillBetter(t, th, ask, avoid = []) {
  const names = [];
  const re = new RegExp(
    '^' +
      asked(t)
        .map(p => {
          if (p.fixed !== undefined) return escapeRe(p.fixed);
          names.push(p.blank);
          return '\\[([^\\]]+)\\]';
        })
        .join('') +
      '$'
  );
  const not = {};
  for (const n of avoid) {
    const b = Object.keys(n.by)
      .filter(b => b !== 'total' || !sumOf(t))
      .at(-1);
    (not[b] ??= []).push(n.by[b].toLowerCase());
  } // a new question may not get the old reply
  for (let go = 0; go < 2; go++) {
    if (go) ask.requests++;
    const m = re.exec((yield [betterPrompt(t, th.lines), betterGrammar(t, th.lines, not)]).trim());
    if (!m) return null;
    const by = {};
    names.forEach((b, i) => {
      by[b] ??= m[i + 1].replace(/ ,/g, ',');
    });
    const ns = Object.keys(by);
    const twice = ns.find(
      (b, i) => t.id !== 'adds' && t.id !== 'takes' && ns.slice(0, i).some(c => low(by[c]) === low(by[b]))
    );
    if (twice) {
      const first = ns.find(b => low(by[b]) === low(by[twice]));
      (not[first] ??= []).push(by[first].toLowerCase());
      continue;
    }
    const fillers = ns.map(b => ({ blank: b, words: by[b], line: lineWith(t, b, by[b], th) }));
    return { fillers, sentence: fillSentence(t.text, by) };
  }
  return null;
}
/* Notes: with SET.notes 'on' every reply is kept for a while, also after a wrong answer, with the lines it was about.
   When the map is stuck at the same step with those lines there again, the note is used and nobody is asked. A note
   that ends in a right answer becomes a lesson like any other reply. One that was in SET.noteFails wrong thoughts
   running is avoided: the model may then be asked again, but not say the same. A question whose reply was of no use,
   because it was no sentence or said what was there already, is noted too and not asked again.
   Notes fade after SET.noteKeep puzzles. In a test they are used, but nothing is written down. */
const notesOf = mem => (mem.notes ??= new Map());
const said = l => l.kind + ':' + l.text;
const noteKey = (t, by) =>
  t +
  '|' +
  JSON.stringify(
    Object.entries(by)
      .map(([b, w]) => [b, low(w)])
      .sort()
  );
function noted(mem, t, th) {
  const lines = seenLines(th.lines);
  const have = new Set(lines.map(said));
  const told = new Set(th.lines.map(l => lower(l.sentence)));
  const out = { use: null, avoid: [] };
  let news = -1;
  for (const n of notesOf(mem).values())
    if (
      n.t === t.id &&
      n.puzzle === th.puzzle.id &&
      th.at - n.at < SET.noteKeep &&
      n.from.every(f => have.has(f)) &&
      exactly(n.t, n.by)
    ) {
      if (n.failed >= (th.pushed ? 1 : SET.noteFails)) {
        out.avoid.push(n);
        continue;
      }
      const at = Math.max(...n.from.map(f => lines.findIndex(l => said(l) === f)));
      if (!told.has(lower(fillIn(t.text, n.by))) && at > news) {
        news = at;
        out.use = n;
      }
    }
  return out;
}
const askedBefore = (t, th) => `${th.puzzle.id}|${t.id}|${hash(th.lines.map(l => l.sentence).join('|'))}`;
const MOST_NOTES = 2000;
function writeNotes(mem, th, right) {
  const lines = seenLines(th.lines);
  const notes = notesOf(mem);
  for (const l of th.lines)
    if (l.asked) {
      const by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words]));
      const from = [...new Set(l.fillers.map(f => f.line).filter(Boolean))].map(n => said(lines[n - 1]));
      const k = th.puzzle.id + '|' + noteKey(l.template, by);
      if (!from.length) continue;
      const n = notes.get(k) ?? { t: l.template, puzzle: th.puzzle.id, by, from, failed: 0 };
      n.failed = right ? 0 : n.failed + 1;
      n.at = th.at;
      notes.delete(k);
      notes.set(k, n);
    }
  for (const [k, at] of mem.useless ?? [])
    if (mem.useless.size > MOST_NOTES || th.at - at >= SET.noteKeep) mem.useless.delete(k);
  for (const [k, n] of notes) if (notes.size > MOST_NOTES || th.at - n.at >= SET.noteKeep) notes.delete(k);
}
/* One question to the model. It is written down in th.asks: at, the line it is for; try, 1 or 2; step; why; wrote, the
   sentence; requests, how often the model had to be asked, 0 when a note was used; learned, the pattern kept from it,
   or null. how.teacher stands in for the model in tests. */
function* askModel(mem, t, th, how) {
  const ask = {
    at: th.lines.length + 1,
    try: th.tried + 1,
    step: t.id,
    why: 'nothing it remembers fits these lines',
    wrote: null,
    learned: null,
    requests: 0
  };
  (th.asks ??= []).push(ask);
  const keeps = SET.notes === 'on';
  const note = keeps ? noted(mem, t, th) : { use: null, avoid: [] };
  const exact = askedBefore(t, th);
  const give = r => {
    ask.wrote = r.sentence;
    return r;
  };
  const useless = () => {
    (th.gaveUp ??= new Set()).add(t.id);
    if (keeps && ask.requests && !th.sure && !th.puzzle.held) (mem.useless ??= new Map()).set(exact, th.at);
    return null;
  };
  const usable = note.use && !offBoard(t.id, note.use.by, sourcesOf(t.id, note.use.by, seenLines(th.lines)) ?? [], th);
  if (usable) {
    const r = give(asReply(t, th, note.use.by));
    how.watch?.({ is: 'noted', step: t.id, wrote: r.sentence });
    return r;
  }
  if (keeps && th.at - mem.useless?.get(exact) < SET.noteKeep) return useless();
  how.watch?.({ is: 'asking', step: t.id, why: ask.why });
  ask.requests = 1;
  const said = how.teacher ? how.teacher(t, th, note.avoid) : yield* fillBetter(t, th, ask, note.avoid);
  const fillers = said && exactFillers(t.id, said.fillers);
  if (!fillers) return useless();
  const r = fillers === said.fillers ? said : { fillers, sentence: wording(t, fillers) };
  const by = Object.fromEntries(r.fillers.map(f => [f.blank, f.words]));
  if (held(mem, t.id, by, th) || offBoard(t.id, by, sourcesOf(t.id, by, seenLines(th.lines)) ?? [], th))
    return useless();
  const says = noteKey(t.id, by);
  const old =
    note.avoid.some(n => noteKey(t.id, n.by) === says) ||
    (keeps && th.lines.some(l => lower(l.sentence) === lower(r.sentence)));
  return old ? useless() : give(reply(t, th, r));
}
const reply = (t, th, r) => {
  const from = [...new Set(r.fillers.map(f => f.line).filter(Boolean))];
  return {
    ...r,
    from,
    reach: Math.max(0, ...from),
    asked: true,
    label: 'asked:' + th.lines.length,
    base: t.id,
    swaps: []
  };
};
/* The words of a note, with the lines they stand in now. */
const asReply = (t, th, said) => {
  const by = exactly(t.id, said);
  return reply(t, th, {
    fillers: Object.keys(by).map(b => ({ blank: b, words: by[b], line: lineWith(t, b, by[b], th) })),
    sentence: fillSentence(t.text, by)
  });
};
/* One puzzle with help, from the end of the first try, which the map did alone. If that has no answer or a story line
   is new to the map, it thinks again and may ask. In practice it is also told when the answer was wrong, and may then
   ask too. Only that case leaves th.first, because only then was the answer given away. A gap in the memory is not the
   map's mistake, so a try that stuck on one teaches the map nothing. */
function* helpSteps(map, first, how) {
  const { learning = true } = how;
  const mem = memoryOf(map);
  const ok = isRight(first);
  const keeps = learning && !first.puzzle.held;
  const doubt =
    first.answer === null ? 'it ran out of steps' : unread(mem, first.puzzle) ? 'part of the story is new to it' : null;
  const push = SET.askMore === 'on' && keeps && !ok && stubborn(map, mem, first.puzzle);
  const why = push
    ? 'it keeps getting this one wrong'
    : (doubt ?? (learning && !ok && SET.askWhen === 'wrong too' ? 'its answer was wrong' : null));
  let th = first;
  if (push) (mem.pushed ??= {})[first.puzzle.id] = (mem.pushed[first.puzzle.id] ?? 0) + 1;
  else if (ok && keeps && mem.pushed) delete mem.pushed[first.puzzle.id];
  if (learning) {
    first.learned = ok || !doubt ? learn(map, first, how) : { right: false, changes: {} };
    if (keeps) {
      mark(mem, first, ok);
      if (SET.idle === 'aside') stepAside(map, mem);
    }
  }
  if (why) {
    const second = Object.assign(startThread(first.puzzle), {
      tried: 1,
      calls: first.calls,
      pushed: push,
      wide: first.wide
    });
    how.watch?.({ is: 'again', why, thread: second });
    while (!second.done) yield* hopSteps(map, second, how);
    if (learning) {
      const right = isRight(second);
      second.learned = learn(map, second, how);
      if (keeps) {
        if (SET.notes === 'on') writeNotes(mem, second, right);
        mark(mem, second, right);
        const xs = right ? lessonsOf(second).map(x => ({ ...x, trial: true })) : [];
        if (xs.length)
          teach(mem, xs).forEach((p, i) => {
            if (!p) return;
            const ask = second.asks.find(a => a.at === xs[i].at && a.wrote);
            ask.learned = inWords(p);
            how.watch?.({ is: 'learned', step: ask.step, at: ask.at, learned: ask.learned });
          });
      }
    }
    if (second.answer !== null || first.answer === null) th = second;
    Object.assign(th, { again: why, asks: second.asks ?? [], alone: first });
    if (!doubt && th !== first) th.first = first;
  }
  th.asks ??= [];
  return th;
}
