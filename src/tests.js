/* ===== The tests. Each pass mark was written before the first run of the test it belongs to, except "Repeated runs",
   "Going back", "Growing patterns", "Left out for a while" and "Running out of steps", which were written after trials
   on other maps. Each run(who, note) returns { pass, says, bars }. pass is null when the test only records a number.
   ===== */
const share = list => (list.length ? list.filter(isRight).length / list.length : 0);
const mean = average;
const pct = x => Math.round(x * 100) + '%';
const only = f => SHORT.filter(p => p.family === f);
const pause = () => new Promise(r => setTimeout(r));
const mapsFor = who => (who.ask ? 2 : 12);
const PASSES = 5; // a model takes about ten seconds a puzzle, so it gets fewer maps
/* who is { id, ask } for a loaded model, or { id: null } for the puzzle table. */
const think = (map, p, who, how) =>
  who.ask ? later(solveSteps(map, p, { ...how, model: who.id }), who.ask) : solve(map, p, how);
const raised = new Map(); // raised maps are shared between tests, because each one takes the model a while
async function raise(seed, puzzles, who, note = () => {}) {
  const key = raisedKey(seed, puzzles, who);
  if (!raised.has(key)) {
    const map = newMap(seed);
    const passes = [];
    for (let i = 0; i < PASSES; i++) {
      const got = [];
      for (const p of shuffled(puzzles, seed, i)) {
        got.push(await think(map, p, who));
        note(`map ${seed}, pass ${i + 1} of ${PASSES}, puzzle ${got.length} of ${puzzles.length}`);
      }
      passes.push(got);
    }
    raised.set(key, { saved: saveMap(map), passes });
  }
  const { saved, passes } = raised.get(key);
  return { map: loadMap(saved), passes };
}
/* Run puzzles without learning, each with its own fixed luck, so two maps can be compared line by line. */
async function probe(map, puzzles, who, note = () => {}) {
  const out = [];
  for (const [i, p] of puzzles.entries()) {
    map.puzzlesSeen = TEST_FROM + i;
    out.push(await think(map, p, who, { learning: false }));
    note(`puzzle ${i + 1} of ${puzzles.length}`);
  }
  return out;
}
const same = (a, b) => a && b && a.template === b.template && a.sentence === b.sentence;
/* The model on its own. It sees the same finished stories as when it fills blanks, and the same rule for what may be an
   answer. */
const ALONE = 'Answer the question about the story. Use only a few words from the story.';
const plainText = p =>
  p.story
    .map(s => s[0])
    .concat(p.ask)
    .join('\n');
async function alone(p, who, think) {
  const answer = {
    grammar: `root ::= ${answers(
      p.story.map(([sentence]) => ({ sentence })),
      p.ask
    )
      .map(quote)
      .join(' | ')}`
  };
  if (!think)
    return who.ask(
      [
        { role: 'system', content: ALONE },
        ...[
          ['front', 'the girl'],
          ['pen', 'the attic'],
          ['hunt', 'the bear'],
          ['lamp', 'the barn'],
          ['crow', 'seeds']
        ].flatMap(([e, a]) => [
          { role: 'user', content: EXAMPLE[e].join('\n') },
          { role: 'assistant', content: a }
        ]),
        { role: 'user', content: plainText(p) }
      ],
      answer.grammar,
      14
    );
  const first = { role: 'user', content: plainText(p) + "\nLet's think step by step." };
  const thought = await who.ask([first], null, 120);
  return who.ask(
    [
      first,
      { role: 'assistant', content: thought },
      { role: 'user', content: 'So what is the answer? Reply with a few words from the story only.' }
    ],
    answer.grammar,
    14
  );
}
const byFamily = (list, right) =>
  [...new Set(SHORT.map(p => p.family))].map(f => {
    const l = list.filter(x => (x.puzzle ?? x).family === f);
    return [FAMILIES[f], l.filter(right).length / l.length];
  });

const SHARED_TESTS = [
  {
    needs: 'model',
    id: 'baseline',
    name: 'Baseline',
    how: `The model alone on all ${SHORT.length} puzzles, answering straight away and then thinking step by step, against the same model with a raised map.`,
    mark: 'Pass if the map is at least 10 points above the better of the two.',
    async run(who, note) {
      const score = { straight: 0, steps: 0 };
      for (const [i, p] of SHORT.entries()) {
        if (sameAnswer(await alone(p, who, false), p.answer)) score.straight++;
        if (sameAnswer(await alone(p, who, true), p.answer)) score.steps++;
        note(`the model alone, puzzle ${i + 1} of ${SHORT.length}`);
      }
      const last = [];
      for (let s = 1; s <= mapsFor(who); s++) last.push(share((await raise(s, SHORT, who, note)).passes[PASSES - 1]));
      const a = score.straight / SHORT.length;
      const b = score.steps / SHORT.length;
      const m = mean(last);
      return {
        pass: m - Math.max(a, b) >= 0.1,
        says: `With the map ${pct(m)}, against ${pct(Math.max(a, b))} for the model alone at its best.`,
        bars: [
          ['Alone, straight', a],
          ['Alone, step by step', b],
          ['With the map', m]
        ]
      };
    }
  },
  {
    id: 'learning',
    name: 'Learning',
    how: `Raise fresh maps (2 with a model, 12 without) on all ${SHORT.length} puzzles, ${PASSES} passes each.`,
    mark: 'Pass if the last pass is at least 10 points above the first, on average.',
    async run(who, note) {
      const by = Array(PASSES).fill(0);
      for (let s = 1; s <= mapsFor(who); s++)
        (await raise(s, SHORT, who, note)).passes.forEach((r, i) => {
          by[i] += share(r) / mapsFor(who);
        });
      return {
        pass: by[PASSES - 1] - by[0] >= 0.1,
        says: `Right answers went from ${pct(by[0])} to ${pct(by[PASSES - 1])}.`,
        bars: by.map((v, i) => ['Pass ' + (i + 1), v])
      };
    }
  },
  {
    id: 'fresh',
    name: 'Fresh stories',
    how: `Try the raised maps on ${FRESH.length} puzzles that were kept aside and never practised, without learning. A loaded model also gets them on its own.`,
    mark: 'Pass if the map is at least 10 points above the better of the two ways of answering alone.',
    async run(who, note) {
      const right = [0, 0];
      const got = [];
      if (who.ask)
        for (const [i, p] of FRESH.entries()) {
          for (const k of [0, 1]) if (sameAnswer(await alone(p, who, k === 1), p.answer)) right[k] += 1 / FRESH.length;
          note(`the model alone, puzzle ${i + 1} of ${FRESH.length}`);
        }
      for (let s = 1; s <= mapsFor(who); s++)
        got.push(...(await probe((await raise(s, SHORT, who, note)).map, FRESH, who, note)));
      const m = share(got);
      const best = Math.max(...right);
      if (!who.ask)
        return {
          pass: null,
          says: `With the puzzle table ${pct(m)}. There is no model to compare with, so this is only recorded.`,
          bars: byFamily(got, isRight)
        };
      return {
        pass: m - best >= 0.1,
        says: `With the map ${pct(m)}, against ${pct(best)} for the model alone at its best.`,
        bars: [['Alone, straight', right[0]], ['Alone, step by step', right[1]], ...byFamily(got, isRight)]
      };
    }
  },
  {
    id: 'swap',
    name: 'Order swap',
    how: 'Give a raised map each chase sentence and its reverse, such as “the dog chased the cat” and “the cat chased the dog”.',
    mark: 'Pass if the event and the answer swap in at least 7 of the 8 pairs.',
    async run(who, note) {
      const { map } = await raise(1, SHORT, who, note);
      let good = 0;
      let n = 0;
      for (const list of [only('swap'), only('chaser')])
        for (let i = 0; i < list.length; i += 2) {
          const [x, y] = [list[i], list[i + 1]];
          const got = [];
          n++;
          for (const p of [x, y]) {
            map.puzzlesSeen = 6000 + n;
            got.push(await think(map, p, who, { learning: false }));
            note(`pair ${n} of 8`);
          }
          const flip = w => (sameAnswer(w, x.answer) ? y.answer : sameAnswer(w, y.answer) ? x.answer : w);
          const ev = got.map(t => t.lines.find(l => l.template === 'event'));
          if (
            got.every(t => t.answer !== null) &&
            sameAnswer(got[1].answer, flip(got[0].answer)) &&
            !sameAnswer(got[0].answer, got[1].answer) &&
            ev[0] &&
            ev[1] &&
            ev[0].fillers.every((f, k) => sameAnswer(flip(f.words), ev[1].fillers[k].words))
          )
            good++;
        }
      return { pass: good >= 7, says: `${good} of ${n} pairs swapped both.` };
    }
  },
  {
    id: 'filler',
    name: 'Filler rule',
    how: 'Check every filler in every thread made while the test maps were raised.',
    mark: 'Pass if every copied filler is found word for word in the line it was traced to, and every other filler is marked as supplied.',
    async run(who, note) {
      let copied = 0;
      let open = 0;
      let bad = 0;
      let threads = 0;
      for (let s = 1; s <= mapsFor(who); s++)
        for (const th of (await raise(s, SHORT, who, note)).passes.flat()) {
          threads++;
          const words = t =>
            lower(t)
              .replace(/[.?!,:]/g, '')
              .replace(/\s+/g, ' ');
          for (const l of th.lines)
            for (const f of l.fillers) {
              const type = find({ grown: [] }, l.template).blanks[f.blank]?.[0];
              if (f.line === null) {
                open++;
                if (type !== 'open') bad++;
              } else {
                copied++;
                const src = th.lines[f.line - 1];
                if (type === 'open' || !src || src.n >= l.n || !words(src.sentence).includes(words(f.words))) bad++;
              }
            }
        }
      return {
        pass: bad === 0,
        says: `${threads} threads. ${copied.toLocaleString('en')} copied fillers, ${bad ? `${bad} not traced` : 'all traced'}. ${open.toLocaleString('en')} open fillers, marked as supplied.`
      };
    }
  },
  {
    id: 'reworded',
    name: 'Reworded input',
    how: `Give a raised map the chase stories with “pursued” and “ran after” in place of “chased”, words it has never met.`,
    mark: 'No pass mark. The brief asks only for how often the right template is still found.',
    async run(who, note) {
      const { map } = await raise(1, SHORT, who, note);
      const base = await probe(map, [...only('swap'), ...only('chaser')], who, note);
      const now = await probe(map, REWORDED, who, note);
      const found = l =>
        l.filter(t => t.hops.some(h => ['runs', 'catches'].includes(h.link.split('>')[1]))).length / l.length;
      const by = v => now.filter(t => t.puzzle.id.includes(v));
      return {
        pass: null,
        says: `A chase template was found in ${pct(found(now))} of the reworded puzzles, against ${pct(found(base))} with “chased”.`,
        bars: [
          ['Right, chased', share(base)],
          ['Right, pursued', share(by('-pursued'))],
          ['Right, ran after', share(by('-ranafter'))]
        ]
      };
    }
  },
  {
    id: 'edit',
    name: 'Route edit',
    how: 'Cut the most used link into “the chased one runs away” in a raised map. The prediction is written down before the cut map runs.',
    mark: 'Pass if every puzzle does what was predicted.',
    async run(who, note) {
      const { map: before } = await raise(1, SHORT, who, note);
      const was = await probe(before, SHORT, who, note);
      const count = {};
      was.forEach(t =>
        t.hops.forEach(h => {
          if (h.link.endsWith('>runs')) count[h.link] = (count[h.link] ?? 0) + 1;
        })
      );
      const cut = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (!cut) return { pass: false, says: 'The raised map never used that template, so there was nothing to cut.' };
      const forecast = was.map(t => {
        for (const h of t.hops) {
          const [from] = h.link.split('>');
          const left = h.options.filter(o => from + '>' + o.id !== cut);
          if (left.length === h.options.length) continue;
          const next = left.length ? rank(left)[0].id : null;
          if (next !== h.options[0].id) return { line: h.line, next };
        }
        return null;
      });
      const hit = forecast.filter(Boolean).length;
      const after = loadMap(saveMap(before));
      after.links[cut].cut = true;
      const now = await probe(after, SHORT, who, note);
      const matches = now.filter((t, i) => {
        const f = forecast[i];
        const old = was[i];
        return f
          ? t.lines.slice(0, f.line - 1).every((l, k) => same(l, old.lines[k])) &&
              (t.lines[f.line - 1]?.template ?? null) === f.next
          : t.lines.length === old.lines.length && t.lines.every((l, k) => same(l, old.lines[k]));
      }).length;
      return {
        pass: hit > 0 && matches === SHORT.length,
        says: `Predicted: ${hit} puzzles turn to a named other step where the link was. The other ${SHORT.length - hit} do not change by a word. Happened: ${matches} of ${SHORT.length} as predicted. Right answers went from ${pct(share(was))} to ${pct(share(now))}.`
      };
    }
  },
  {
    id: 'mapswap',
    name: 'Map swap',
    how: `Raise one map on “${FAMILIES.chaser}” and one on “${FAMILIES.place}”, save both, load each into a blank map and try both kinds.`,
    mark: 'Pass if each map beats the other on its own kind.',
    async run(who, note) {
      const fams = ['chaser', 'place'];
      const t = [
        [0, 0],
        [0, 0]
      ];
      for (let s = 1; s <= 3; s++)
        for (const [i, f] of fams.entries()) {
          const { map } = await raise(s, only(f), who, note);
          for (const [j, g] of fams.entries()) t[i][j] += share(await probe(map, only(g), who, note)) / 3;
        }
      return {
        pass: t[0][0] > t[1][0] && t[1][1] > t[0][1],
        says: `On “${FAMILIES.chaser}”: its own map ${pct(t[0][0])}, the other ${pct(t[1][0])}. On “${FAMILIES.place}”: its own map ${pct(t[1][1])}, the other ${pct(t[0][1])}. Averages over 3 pairs.`
      };
    }
  }
];

const oldOnly = f => OLD.filter(p => p.family === f);
const LEARN_MAPS = 20;
const LONG_MAPS = 12;
const REPEAT_MAPS = 12;
const NOISE_MAPS = 40;
const raiseQuick = (seed, puzzles, passes, opts) => {
  const m = newMap(seed);
  for (let i = 0; i < passes; i++) runPass(m, puzzles, opts);
  return m;
};
/* Run every puzzle without learning, each with its own fixed luck, so two maps can be compared line by line. */
const probeQuick = (m, puzzles, how) => {
  const seen = m.puzzlesSeen;
  const out = puzzles.map((p, i) => {
    m.puzzlesSeen = TEST_FROM + i;
    return solve(m, p, { ...how, learning: false });
  });
  m.puzzlesSeen = seen;
  return out;
};

const HARD_MAPS = 8;
/* Maps raised on everything there is to practise. Two tests read them, so they are raised once. */
let raisedAll = null;
const raisedOnAll = () =>
  (raisedAll ??= (async () => {
    const got = [];
    for (let s = 1; s <= HARD_MAPS; s++) {
      const m = newMap(s);
      const g = { passes: [] };
      let r;
      for (let i = 0; i < 15; i++) {
        r = runPass(m, PRACTICE);
        g.passes.push(share(r.filter(t => !OLD.includes(t.puzzle))));
        await pause();
      }
      g.easy = share(r.filter(t => OLD.includes(t.puzzle)));
      for (const k of ['story', 'wording', 'mix']) g[k] = share(probeQuick(m, HELD(k)));
      got.push(g);
    }
    return got;
  })());

/*{{src/tests/table.js}}*/
/*{{src/tests/sizes.js}}*/
