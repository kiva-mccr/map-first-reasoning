/* ===== The tests. Each pass mark was written before the first run of the test it belongs to, except "Repeated runs", "Going back",
   "Growing patterns", "Left out for a while" and "Running out of steps", which were written after trials on other maps.
   Each run(who, note) returns { pass, says, bars }. pass is null when the test only records a number. ===== */
const share = list => list.length ? list.filter(isRight).length / list.length : 0;
const mean = average;
const pct = x => Math.round(x * 100) + '%';
const only = f => SHORT.filter(p => p.family === f);
const pause = () => new Promise(r => setTimeout(r));
const mapsFor = who => who.ask ? 2 : 12, PASSES = 5;    // a model takes about ten seconds a puzzle, so it gets fewer maps
/* who is { id, ask } for a loaded model, or { id: null } for the puzzle table. */
const think = (map, p, who, how) => who.ask ? later(solveSteps(map, p, { ...how, model: who.id }), who.ask) : solve(map, p, how);
const raised = new Map();                          // raised maps are shared between tests, because each one takes the model a while
async function raise(seed, puzzles, who, note = () => {}) {
  const key = raisedKey(seed, puzzles, who);
  if (!raised.has(key)) {
    const map = newMap(seed), passes = [];
    for (let i = 0; i < PASSES; i++) {
      const got = [];
      for (const p of shuffled(puzzles, seed, i)) { got.push(await think(map, p, who)); note(`map ${seed}, pass ${i + 1} of ${PASSES}, puzzle ${got.length} of ${puzzles.length}`); }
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
  for (const [i, p] of puzzles.entries()) { map.puzzlesSeen = 5000 + i; out.push(await think(map, p, who, { learning: false })); note(`puzzle ${i + 1} of ${puzzles.length}`); }
  return out;
}
const same = (a, b) => a && b && a.template === b.template && a.sentence === b.sentence;
/* The model on its own. It sees the same finished stories as when it fills blanks, and the same rule for what may be an answer. */
const ALONE = 'Answer the question about the story. Use only a few words from the story.';
const plainText = p => p.story.map(s => s[0]).concat(p.ask).join('\n');
async function alone(p, who, think) {
  const answer = { grammar: `root ::= ${answers(p.story.map(([sentence]) => ({ sentence })), p.ask).map(quote).join(' | ')}` };
  if (!think) return who.ask([{ role: 'system', content: ALONE }, ...[['front', 'the girl'], ['pen', 'the attic'], ['hunt', 'the bear'], ['lamp', 'the barn'], ['crow', 'seeds']].flatMap(([e, a]) => [{ role: 'user', content: EXAMPLE[e].join('\n') }, { role: 'assistant', content: a }]), { role: 'user', content: plainText(p) }], answer.grammar, 14);
  const first = { role: 'user', content: plainText(p) + "\nLet's think step by step." }, thought = await who.ask([first], null, 120);
  return who.ask([first, { role: 'assistant', content: thought }, { role: 'user', content: 'So what is the answer? Reply with a few words from the story only.' }], answer.grammar, 14);
}
const byFamily = (list, right) => [...new Set(SHORT.map(p => p.family))].map(f => { const l = list.filter(x => (x.puzzle ?? x).family === f); return [FAMILIES[f], l.filter(right).length / l.length]; });

const SHARED_TESTS = [
  {
    needs: 'model', id: 'baseline', name: 'Baseline', how: `The model alone on all ${SHORT.length} puzzles, answering straight away and then thinking step by step, against the same model with a raised map.`,
    mark: 'Pass if the map is at least 10 points above the better of the two.',
    async run(who, note) {
      const score = { straight: 0, steps: 0 };
      for (const [i, p] of SHORT.entries()) { if (sameAnswer(await alone(p, who, false), p.answer)) score.straight++; if (sameAnswer(await alone(p, who, true), p.answer)) score.steps++; note(`the model alone, puzzle ${i + 1} of ${SHORT.length}`); }
      const last = []; for (let s = 1; s <= mapsFor(who); s++) last.push(share((await raise(s, SHORT, who, note)).passes[PASSES - 1]));
      const a = score.straight / SHORT.length, b = score.steps / SHORT.length, m = mean(last);
      return { pass: m - Math.max(a, b) >= .1, says: `With the map ${pct(m)}, against ${pct(Math.max(a, b))} for the model alone at its best.`, bars: [['Alone, straight', a], ['Alone, step by step', b], ['With the map', m]] };
    }
  },
  {
    id: 'learning', name: 'Learning', how: `Raise fresh maps (2 with a model, 12 without) on all ${SHORT.length} puzzles, ${PASSES} passes each.`,
    mark: 'Pass if the last pass is at least 10 points above the first, on average.',
    async run(who, note) {
      const by = Array(PASSES).fill(0); for (let s = 1; s <= mapsFor(who); s++) (await raise(s, SHORT, who, note)).passes.forEach((r, i) => { by[i] += share(r) / mapsFor(who); });
      return { pass: by[PASSES - 1] - by[0] >= .1, says: `Right answers went from ${pct(by[0])} to ${pct(by[PASSES - 1])}.`, bars: by.map((v, i) => ['Pass ' + (i + 1), v]) };
    }
  },
  {
    id: 'fresh', name: 'Fresh stories', how: `Try the raised maps on ${FRESH.length} puzzles that were kept aside and never practised, without learning. A loaded model also gets them on its own.`,
    mark: 'Pass if the map is at least 10 points above the better of the two ways of answering alone.',
    async run(who, note) {
      const right = [0, 0], got = [];
      if (who.ask) for (const [i, p] of FRESH.entries()) { for (const k of [0, 1]) if (sameAnswer(await alone(p, who, k === 1), p.answer)) right[k] += 1 / FRESH.length; note(`the model alone, puzzle ${i + 1} of ${FRESH.length}`); }
      for (let s = 1; s <= mapsFor(who); s++) got.push(...await probe((await raise(s, SHORT, who, note)).map, FRESH, who, note));
      const m = share(got), best = Math.max(...right);
      if (!who.ask) return { pass: null, says: `With the puzzle table ${pct(m)}. There is no model to compare with, so this is only recorded.`, bars: byFamily(got, isRight) };
      return { pass: m - best >= .1, says: `With the map ${pct(m)}, against ${pct(best)} for the model alone at its best.`, bars: [['Alone, straight', right[0]], ['Alone, step by step', right[1]], ...byFamily(got, isRight)] };
    }
  },
  {
    id: 'swap', name: 'Order swap', how: 'Give a raised map each chase sentence and its reverse, such as “the dog chased the cat” and “the cat chased the dog”.',
    mark: 'Pass if the event and the answer swap in at least 7 of the 8 pairs.',
    async run(who, note) {
      const { map } = await raise(1, SHORT, who, note); let good = 0, n = 0;
      for (const list of [only('swap'), only('chaser')]) for (let i = 0; i < list.length; i += 2) {
        const [x, y] = [list[i], list[i + 1]], got = []; n++;
        for (const p of [x, y]) { map.puzzlesSeen = 6000 + n; got.push(await think(map, p, who, { learning: false })); note(`pair ${n} of 8`); }
        const flip = w => sameAnswer(w, x.answer) ? y.answer : sameAnswer(w, y.answer) ? x.answer : w, ev = got.map(t => t.lines.find(l => l.template === 'event'));
        if (got.every(t => t.answer !== null) && sameAnswer(got[1].answer, flip(got[0].answer)) && !sameAnswer(got[0].answer, got[1].answer) && ev[0] && ev[1] && ev[0].fillers.every((f, k) => sameAnswer(flip(f.words), ev[1].fillers[k].words))) good++;
      }
      return { pass: good >= 7, says: `${good} of ${n} pairs swapped both.` };
    }
  },
  {
    id: 'filler', name: 'Filler rule', how: 'Check every filler in every thread made while the test maps were raised.',
    mark: 'Pass if every copied filler is found word for word in the line it was traced to, and every other filler is marked as supplied.',
    async run(who, note) {
      let copied = 0, open = 0, bad = 0, threads = 0;
      for (let s = 1; s <= mapsFor(who); s++) for (const th of (await raise(s, SHORT, who, note)).passes.flat()) {
        threads++;
        const words = t => lower(t).replace(/[.?!,:]/g, '').replace(/\s+/g, ' ');
        for (const l of th.lines) for (const f of l.fillers) {
          const type = find({ grown: [] }, l.template).blanks[f.blank]?.[0];
          if (f.line === null) { open++; if (type !== 'open') bad++; }
          else { copied++; const src = th.lines[f.line - 1]; if (type === 'open' || !src || src.n >= l.n || !words(src.sentence).includes(words(f.words))) bad++; }
        }
      }
      return { pass: bad === 0, says: `${threads} threads. ${copied.toLocaleString('en')} copied fillers, ${bad ? `${bad} not traced` : 'all traced'}. ${open.toLocaleString('en')} open fillers, marked as supplied.` };
    }
  },
  {
    id: 'reworded', name: 'Reworded input', how: `Give a raised map the chase stories with “pursued” and “ran after” in place of “chased”, words it has never met.`,
    mark: 'No pass mark. The brief asks only for how often the right template is still found.',
    async run(who, note) {
      const { map } = await raise(1, SHORT, who, note), base = await probe(map, [...only('swap'), ...only('chaser')], who, note), now = await probe(map, REWORDED, who, note);
      const found = l => l.filter(t => t.hops.some(h => ['runs', 'catches'].includes(h.link.split('>')[1]))).length / l.length, by = v => now.filter(t => t.puzzle.id.includes(v));
      return { pass: null, says: `A chase template was found in ${pct(found(now))} of the reworded puzzles, against ${pct(found(base))} with “chased”.`, bars: [['Right, chased', share(base)], ['Right, pursued', share(by('-pursued'))], ['Right, ran after', share(by('-ranafter'))]] };
    }
  },
  {
    id: 'edit', name: 'Route edit', how: 'Cut the most used link into “the chased one runs away” in a raised map. The prediction is written down before the cut map runs.',
    mark: 'Pass if every puzzle does what was predicted.',
    async run(who, note) {
      const { map: before } = await raise(1, SHORT, who, note), was = await probe(before, SHORT, who, note), count = {};
      was.forEach(t => t.hops.forEach(h => { if (h.link.endsWith('>runs')) count[h.link] = (count[h.link] ?? 0) + 1; }));
      const cut = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (!cut) return { pass: false, says: 'The raised map never used that template, so there was nothing to cut.' };
      const forecast = was.map(t => {
        for (const h of t.hops) {
          const [from] = h.link.split('>'), left = h.options.filter(o => from + '>' + o.id !== cut); if (left.length === h.options.length) continue;
          const next = left.length ? rank(left)[0].id : null; if (next !== h.options[0].id) return { line: h.line, next };
        }
        return null;
      });
      const hit = forecast.filter(Boolean).length, after = loadMap(saveMap(before)); after.links[cut].cut = true;
      const now = await probe(after, SHORT, who, note);
      const matches = now.filter((t, i) => { const f = forecast[i], old = was[i]; return f ? t.lines.slice(0, f.line - 1).every((l, k) => same(l, old.lines[k])) && (t.lines[f.line - 1]?.template ?? null) === f.next : t.lines.length === old.lines.length && t.lines.every((l, k) => same(l, old.lines[k])); }).length;
      return { pass: hit > 0 && matches === SHORT.length, says: `Predicted: ${hit} puzzles turn to a named other step where the link was. The other ${SHORT.length - hit} do not change by a word. Happened: ${matches} of ${SHORT.length} as predicted. Right answers went from ${pct(share(was))} to ${pct(share(now))}.` };
    }
  },
  {
    id: 'mapswap', name: 'Map swap', how: `Raise one map on “${FAMILIES.chaser}” and one on “${FAMILIES.place}”, save both, load each into a blank map and try both kinds.`,
    mark: 'Pass if each map beats the other on its own kind.',
    async run(who, note) {
      const fams = ['chaser', 'place'], t = [[0, 0], [0, 0]];
      for (let s = 1; s <= 3; s++) for (const [i, f] of fams.entries()) { const { map } = await raise(s, only(f), who, note); for (const [j, g] of fams.entries()) t[i][j] += share(await probe(map, only(g), who, note)) / 3; }
      return { pass: t[0][0] > t[1][0] && t[1][1] > t[0][1], says: `On “${FAMILIES.chaser}”: its own map ${pct(t[0][0])}, the other ${pct(t[1][0])}. On “${FAMILIES.place}”: its own map ${pct(t[1][1])}, the other ${pct(t[0][1])}. Averages over 3 pairs.` };
    }
  }
];

const oldOnly = f => OLD.filter(p => p.family === f);
const LEARN_MAPS = 20, LONG_MAPS = 12, REPEAT_MAPS = 12, NOISE_MAPS = 40;
const raiseQuick = (seed, puzzles, passes, opts) => { const m = newMap(seed); for (let i = 0; i < passes; i++) runPass(m, puzzles, opts); return m; };
/* Run every puzzle without learning, each with its own fixed luck, so two maps can be compared line by line. */
const probeQuick = (m, puzzles, how) => { const seen = m.puzzlesSeen, out = puzzles.map((p, i) => { m.puzzlesSeen = 5000 + i; return solve(m, p, { ...how, learning: false }); }); m.puzzlesSeen = seen; return out; };

const HARD_MAPS = 8;
/* Maps raised on everything there is to practise. Two tests read them, so they are raised once. */
let raisedAll = null;
const raisedOnAll = () => raisedAll ??= (async () => {
  const got = [];
  for (let s = 1; s <= HARD_MAPS; s++) {
    const m = newMap(s), g = { passes: [] }; let r;
    for (let i = 0; i < 15; i++) { r = runPass(m, PRACTICE); g.passes.push(share(r.filter(t => !OLD.includes(t.puzzle)))); await pause(); }
    g.easy = share(r.filter(t => OLD.includes(t.puzzle)));
    for (const k of ['story', 'wording', 'mix']) g[k] = share(probeQuick(m, HELD(k)));
    got.push(g);
  }
  return got;
})();

/* These raise maps on thousands of puzzles, which only the puzzle table is quick enough for. */
const TABLE_TESTS = [
  {
    id: 'asked', name: 'Two questions', how: `Tell ${LEARN_MAPS} fresh maps the same chase stories with two questions, “which one ran away” and “which one did the chasing”, for five passes. Then do it again with the question ignored: no question words, and no count of mistakes per question.`,
    mark: 'Pass if seeing the question adds at least 20 points, and each question ends above 75%.',
    async run() {
      const both = [...oldOnly('swap'), ...oldOnly('chaser')], ran = [], chasing = [], deaf = [];
      const last = (s, opts) => { const m = newMap(s); let r; for (let i = 0; i < 5; i++) r = runPass(m, both, opts); return r; };
      for (let s = 1; s <= LEARN_MAPS; s++) {
        const r = last(s), kind = f => share(r.filter(t => t.puzzle.family === f));
        ran.push(kind('swap')); chasing.push(kind('chaser')); deaf.push(share(last(s, { useWords: false, useMistakes: false }))); await pause();
      }
      const a = mean(ran), b = mean(chasing), c = mean(deaf);
      return { pass: (a + b) / 2 - c >= .2 && Math.min(a, b) > .75, says: `Seeing the question, the map gets ${pct((a + b) / 2)} right. Without it, it is guessing.`, bars: [['Who ran away', a], ['Who chased', b], ['Question ignored', c]] };
    }
  },
  {
    id: 'long', name: 'Long run', how: `Raise ${LONG_MAPS} maps on the ${OLD.length} easy puzzles for 40 passes, then again as version 1.1 did, without its record or its count of repeat mistakes. Score the last 10 passes on “${FAMILIES.swap}”, the kind that kept slipping.`,
    mark: 'Pass if the average is above 75% and no map ends below half.',
    async run() {
      const end = async (s, opts) => { const m = newMap(s), got = []; for (let i = 0; i < 40; i++) { const r = runPass(m, OLD, opts); if (i > 29) got.push(share(r.filter(t => t.puzzle.family === 'swap'))); await pause(); } return mean(got); };
      const kept = [], ignored = [];
      for (let s = 1; s <= LONG_MAPS; s++) { kept.push(await end(s)); ignored.push(await end(s, { useRecord: false, useMistakes: false })); }
      const low = a => a.filter(x => x < .5).length;
      return { pass: mean(kept) > .75 && low(kept) === 0, says: `Maps ending below half: ${low(kept)} of ${LONG_MAPS} now, ${low(ignored)} of ${LONG_MAPS} the old way.`, bars: [['Now', mean(kept)], ['As in 1.1', mean(ignored)]] };
    }
  },
  {
    id: 'repeat', name: 'Repeat mistakes', how: `Raise ${REPEAT_MAPS} maps for 15 passes and count every wrong answer reached by a route that had already failed on that same puzzle. Then again without counting mistakes.`,
    mark: 'Pass if repeats fall by at least half.',
    async run() {
      const count = (s, opts) => { const m = newMap(s), failed = new Set(); let n = 0; for (let i = 0; i < 15; i++) for (const th of runPass(m, OLD, opts)) if (!isRight(th)) { const k = th.puzzle.id + th.hops.map(h => h.link).join(); if (failed.has(k)) n++; failed.add(k); } return n; };
      const now = [], old = [];
      for (let s = 1; s <= REPEAT_MAPS; s++) { now.push(count(s)); old.push(count(s, { useMistakes: false })); await pause(); }
      const a = mean(now), b = mean(old);
      return { pass: a <= b / 2, says: `Repeated mistakes per map: ${a.toFixed(1)} on average, against ${b.toFixed(1)} without the count, over ${15 * OLD.length} puzzles.` };
    }
  },
  {
    id: 'change', name: 'Change of rules', how: `Raise ${REPEAT_MAPS} maps for 20 passes, then make “which one did the chasing” mean the opposite and go on for 10 more. A map that holds a grudge would not recover.`,
    mark: 'Pass if that question is above 75% again by the tenth pass.',
    async run() {
      const other = p => oldOnly('chaser').find(q => q.story[0][0] !== p.story[0][0] && q.id.slice(0, -1) === p.id.slice(0, -1)).answer;
      const changed = OLD.map(p => p.family === 'chaser' ? { ...p, answer: other(p) } : p), at = [[], [], []], kind = r => share(r.filter(t => t.puzzle.family === 'chaser'));
      for (let s = 1; s <= REPEAT_MAPS; s++) {
        const m = newMap(s); let r; for (let i = 0; i < 20; i++) r = runPass(m, OLD); at[0].push(kind(r));
        for (let i = 0; i < 10; i++) { r = runPass(m, changed); if (i === 0) at[1].push(kind(r)); } at[2].push(kind(r)); await pause();
      }
      const [a, b, c] = at.map(mean);
      return { pass: c > .75, says: 'It lets go of an old habit once the habit stops working.', bars: [['Before', a], ['Just after', b], ['Tenth pass', c]] };
    }
  },
  {
    id: 'noise', name: 'Noise', how: `Raise ${NOISE_MAPS} maps each way: noise that quiets once a step is trusted, the same noise everywhere (${SET.fixedNoise}), and none. The first rule tried is shown for comparison.`,
    mark: 'Pass if the rule in use ends within 2 points of the better of the next two, or above it.',
    async run() {
      const end = { settled: [], fixed: [], none: [], own: [] };
      for (let s = 1; s <= NOISE_MAPS; s++) {
        for (const n in end) { const m = newMap(s); let last; for (let i = 0; i < 5; i++) last = share(runPass(m, OLD, { noise: n })); end[n].push(last); }
        await pause();
      }
      const t = mean(end.settled), f = mean(end.fixed), z = mean(end.none), pass = t >= Math.max(f, z) - .02;
      return { pass, says: pass ? 'The rule in use learned at least as well as the other two.' : 'The rule in use learned worse than one of the other two.',
        bars: [['Quiet once trusted', t], ['Same everywhere', f], ['None', z], ['First rule', mean(end.own)]] };
    }
  },
  {
    id: 'trace', name: 'Traceability', how: 'Check every filler in every thread, easy and harder, while a map is raised for five passes.',
    mark: 'Pass if every copied filler is found word for word in an earlier line, and every other filler is marked as supplied.',
    async run() {
      const m = newMap(1); let copied = 0, open = 0, bad = 0, threads = 0;
      for (let i = 0; i < 5; i++) for (const th of runPass(m, PRACTICE)) {
        threads++;
        for (const l of th.lines) for (const f of l.fillers) {
          const type = T[l.template].blanks[f.blank]?.[0];
          if (f.line === null) { open++; if (type !== 'open') bad++; }
          else { copied++; const src = th.lines[f.line - 1]; if (type === 'open' || !src || src.n >= l.n || !lower(src.sentence).includes(lower(f.words))) bad++; }
        }
      }
      return { pass: bad === 0, says: `${threads} threads. ${copied.toLocaleString('en')} copied fillers, all but ${bad} traced. ${open.toLocaleString('en')} open fillers, marked as supplied.`.replace('all but 0 traced', 'all traced') };
    }
  },
  {
    id: 'fair', name: 'Fair puzzles', how: `Take each of the ${PACK.puzzles.length} harder puzzles 300 times with steps picked at random.`,
    mark: 'Pass if every puzzle can come out right and can come out wrong.',
    async run() {
      let n = 0, luck = 0; const stuck = [];
      for (const p of PACK.puzzles) {
        let right = 0; const N = 300;
        for (let i = 0; i < N; i++) {
          const th = startThread(p);
          while (!th.done && th.hops.length < SET.maxHops) {
            const open = TO.filter(id => needsMet(T[id], th.lines) && lookUp(T[id], th)); if (!open.length) break;
            const id = open[Math.floor(chance(77, n, i, th.hops.length) * open.length)], f = lookUp(T[id], th);
            th.lines.push({ n: th.lines.length + 1, label: f.label, template: id, sentence: f.sentence, kind: T[id].makes, fillers: f.fillers, from: f.from }); th.hops.push(id);
            if (id === 'answer') { th.done = true; th.answer = f.fillers[0].words; }
          }
          if (isRight(th)) right++;
        }
        n++; luck += right / N; const wayThere = p.route.reduce((th, id) => { const f = th && lookUp(T[id], th); if (!f) return null; th.lines.push({ n: th.lines.length + 1, label: f.label, template: id, sentence: f.sentence, kind: T[id].makes, fillers: f.fillers, from: f.from }); if (id === 'answer') th.answer = f.fillers[0].words; return th; }, startThread(p));
        if (!wayThere || !isRight(wayThere) || right === N) stuck.push(p.id);
        if (n % 40 === 0) await pause();
      }
      return { pass: !stuck.length, says: stuck.length ? 'Not fair: ' + stuck.join(', ') : 'Every puzzle has a right route and a wrong one.', bars: [['Right by luck', luck / n]] };
    }
  },
  {
    id: 'harder', name: 'Harder puzzles', how: `Raise ${HARD_MAPS} fresh maps on all ${PRACTICE.length} practice puzzles, 15 passes each, and score the ${HARDER.length} harder ones.`,
    mark: 'Pass if the last pass is above 75%.',
    async run() {
      const got = await raisedOnAll(), at = i => mean(got.map(g => g.passes[i]));
      return { pass: at(14) > .75, says: `Right answers on the harder puzzles went from ${pct(at(0))} to ${pct(at(14))}. The easy ones ended at ${pct(mean(got.map(g => g.easy)))}.`, bars: [0, 4, 9, 14].map(i => ['Pass ' + (i + 1), at(i)]) };
    }
  },
  {
    id: 'unseen', name: 'Never practised', how: 'Give the same maps puzzles that were held back: new stories, questions worded in a new way, and mixes that need two kinds of route joined.',
    mark: 'Pass if each of the three is above 50%.',
    async run() {
      const got = await raisedOnAll(), v = ['story', 'wording', 'mix'].map(k => mean(got.map(g => g[k])));
      return { pass: Math.min(...v) > .5, says: 'These puzzles never teach a map anything, so the score is what carries over.', bars: [['New stories', v[0]], ['New wording', v[1]], ['Mixes', v[2]]] };
    }
  },
  {
    id: 'repeats', name: 'Repeated runs', how: `With mistakes added to about 1 step in 10, raise ${HARD_MAPS} maps on the ${OLD.length} easy puzzles for 10 passes, three ways: each step once, twice with a third run on disagreement, and always three times.`,
    mark: 'Pass if the middle way is within 2 points of always three, for fewer runs, and at least 5 points above once.',
    async run() {
      const got = {}; for (const w of ['once', 'check', 'always']) { got[w] = { right: [], runs: [] }; for (let s = 1; s <= HARD_MAPS; s++) { const how = { slips: 'mixed', repeat: w }, m = raiseQuick(s, OLD, 10, how), r = probeQuick(m, OLD, how); got[w].right.push(share(r)); got[w].runs.push(mean(r.map(t => t.calls))); await pause(); } }
      const v = w => mean(got[w].right), n = w => mean(got[w].runs).toFixed(1);
      return { pass: v('check') >= v('always') - .02 && +n('check') < +n('always') && v('check') >= v('once') + .05, says: `Runs per puzzle: ${n('once')} once, ${n('check')} with a third on disagreement, ${n('always')} always three.`, bars: [['Once', v('once')], ['Third if needed', v('check')], ['Always three', v('always')]] };
    }
  },
  {
    id: 'back', name: 'Going back', how: `Give ${HARD_MAPS} maps raised on every practice puzzle the held-back stories, with mistakes added. After a wrong answer, either go back to the shakiest step or start the puzzle again.`,
    mark: 'Pass if going back rescues at least as many as starting again, less 2 points, for fewer runs.',
    async run() {
      const how = { slips: 'mixed', repeat: 'check' }, ways = { none: {}, back: { back: true }, retry: { retry: true } }, got = { none: [], back: [], retry: [] }, runs = { none: [], back: [], retry: [] };
      for (let s = 1; s <= HARD_MAPS; s++) { const m = newMap(s); for (let i = 0; i < 8; i++) { runPass(m, PRACTICE, how); await pause(); } for (const w in ways) { const r = probeQuick(m, HELD('story'), { ...how, ...ways[w] }); got[w].push(share(r)); runs[w].push(mean(r.map(t => t.calls))); } await pause(); }
      const v = w => mean(got[w]), n = w => mean(runs[w]);
      return { pass: v('back') >= v('retry') - .02 && n('back') < n('retry'), says: `Runs per puzzle: ${n('back').toFixed(1)} going back, ${n('retry').toFixed(1)} starting again. Both need to be told the answer was wrong.`, bars: [['One try', v('none')], ['Going back', v('back')], ['Starting again', v('retry')]] };
    }
  },
  {
    id: 'grown', name: 'Growing patterns', how: 'Raise 4 maps on every practice puzzle for 15 passes with taught patterns only, and 4 that may join steps that keep winning. No mistakes added.',
    mark: `Pass if the growing maps are no more than 2 points worse, take at least 5% fewer steps, and never hold more than ${SET.room} patterns of their own.`,
    async run() {
      const got = { taught: [[], []], grown: [[], []] }; let most = 0;
      for (let s = 1; s <= 4; s++) for (const w in got) { const how = w === 'grown' ? { grow: ['merge', 'fade'] } : {}, m = newMap(s); for (let i = 0; i < 15; i++) { runPass(m, PRACTICE, how); most = Math.max(most, m.grown.length - m.resting.length); await pause(); } const r = probeQuick(m, PRACTICE, how); got[w][0].push(share(r)); got[w][1].push(mean(r.map(t => t.hops.length))); }
      const [a, b] = [got.taught, got.grown].map(g => g.map(mean));
      return { pass: b[0] >= a[0] - .02 && b[1] <= a[1] * .95 && most <= SET.room, says: `Steps per puzzle went from ${a[1].toFixed(1)} to ${b[1].toFixed(1)}. The fullest map had ${most} patterns of its own.`, bars: [['Taught only', a[0]], ['Growing', b[0]]] };
    }
  },
  {
    id: 'leftout', name: 'Left out for a while', how: 'Raise 6 maps on every practice puzzle for 15 passes, then leave four kinds out for 8 passes and ask them again. Once for each way habits can fade, with the luck set above, and once with the fading and luck of 1.6.',
    mark: 'Pass if maps that never fade still get at least 85% right, and at least 20 points more than under the rules of 1.6.',
    async run() {
      const kinds = ['chaser', 'giver', 'cause', 'next'], gone = PRACTICE.filter(p => kinds.includes(p.family)), rest = PRACTICE.filter(p => !kinds.includes(p.family));
      const ways = { none: { fade: 'none' }, similar: { fade: 'similar' }, old: { fade: 'all', luck: 1, runOut: 'none' } }, got = {}, before = {};
      for (const w in ways) { got[w] = []; before[w] = []; for (let s = 1; s <= 6; s++) { const m = newMap(s); for (let i = 0; i < 15; i++) { runPass(m, PRACTICE, ways[w]); await pause(); } before[w].push(share(probeQuick(m, gone, ways[w]))); for (let i = 0; i < 8; i++) { runPass(m, rest, ways[w]); await pause(); } got[w].push(share(probeQuick(m, gone, ways[w]))); } }
      const v = w => mean(got[w]);
      return { pass: v('none') >= .85 && v('none') >= v('old') + .2, says: `Before they were left out: ${pct(mean(before.none))} never fading, ${pct(mean(before.similar))} fading when similar, ${pct(mean(before.old))} as in 1.6.`, bars: [['Never', v('none')], ['When similar', v('similar')], ['As in 1.6', v('old')]] };
    }
  },
  {
    id: 'runout', name: 'Running out of steps', how: 'With mistakes added to about 1 step in 10, raise 4 maps on every practice puzzle for 10 passes. Once where running out of steps blames those steps lightly, and once where it teaches nothing. Count the first tries that ran out in the last 5 passes.',
    mark: 'Pass if light blame at least halves them, and right first tries are no more than 2 points lower.',
    async run() {
      const got = {};
      for (const w of ['light', 'none']) { got[w] = []; for (let s = 1; s <= 4; s++) { const m = newMap(s); for (let i = 0; i < 10; i++) { const r = runPass(m, PRACTICE, { slips: 'mixed', repeat: 'check', back: true, runOut: w }); if (i > 4) got[w].push(...r.map(t => t.first ?? t)); await pause(); } } }
      const out = w => got[w].filter(t => t.answer === null).length / got[w].length;
      return { pass: out('light') <= out('none') / 2 && share(got.light) >= share(got.none) - .02, says: `Out of 100 first tries, ${(out('light') * 100).toFixed(1)} ran out with light blame, against ${(out('none') * 100).toFixed(1)} without.`, bars: [['Right, light blame', share(got.light)], ['Right, no blame', share(got.none)]] };
    }
  },
  {
    id: 'hormone', name: 'Hormone-style blame', how: 'Raise 6 maps on every practice puzzle for 15 passes: with the rule off, lingering for new questions, and lingering for every question. Then ask the held-back puzzles with new wording or mixed kinds, and the practice puzzles again. No mistakes are added.',
    mark: 'Pass if, lingering for new questions, held-back puzzles go up by at least 5 points and practised ones drop by no more than 2.',
    async run() {
      const far = [...HELD('wording'), ...HELD('mix')], got = {}, near = {};
      for (const w of ['off', 'new', 'all']) { got[w] = []; near[w] = []; for (let s = 1; s <= 6; s++) { const m = newMap(s), how = { back: true, hormone: w }; for (let i = 0; i < 15; i++) { runPass(m, PRACTICE, how); await pause(); } got[w].push(share(probeQuick(m, far, how))); near[w].push(share(probeQuick(m, PRACTICE, how))); } }
      const v = w => mean(got[w]), n = w => mean(near[w]);
      return { pass: v('new') >= v('off') + .05 && n('new') >= n('off') - .02, says: `Practised puzzles: ${pct(n('off'))} off, ${pct(n('new'))} for new questions, ${pct(n('all'))} for every question. The bars show the held-back ones.`, bars: [['Off', v('off')], ['For new questions', v('new')], ['For every question', v('all')]] };
    }
  },
  {
    id: 'feelings', name: 'Good and bad feelings', how: 'Raise 6 maps on every practice puzzle for 15 passes: with hormones off, and with good and bad feelings. Then ask the held-back puzzles with new wording or mixed kinds, and the practice puzzles again. No mistakes are added.',
    mark: 'Pass if, with feelings, held-back puzzles go up by at least 5 points and practised ones drop by no more than 2.',
    async run() {
      const far = [...HELD('wording'), ...HELD('mix')], got = {}, near = {};
      for (const w of ['off', 'apart']) { got[w] = []; near[w] = []; for (let s = 1; s <= 6; s++) { const m = newMap(s), how = { back: true, hormone: w }; for (let i = 0; i < 15; i++) { runPass(m, PRACTICE, how); await pause(); } got[w].push(share(probeQuick(m, far, how))); near[w].push(share(probeQuick(m, PRACTICE, how))); } }
      const v = w => mean(got[w]), n = w => mean(near[w]);
      return { pass: v('apart') >= v('off') + .05 && n('apart') >= n('off') - .02, says: `Practised puzzles: ${pct(n('off'))} off, ${pct(n('apart'))} with feelings. The bars show the held-back ones.`, bars: [['Off', v('off')], ['Good and bad feelings', v('apart')]] };
    }
  }
];
/* How much work each shared test is, for the time left: puzzles thought through, then the maps it needs raised as [seed, puzzles].
   A raised map is shared, so it is counted only once. */
const seeds = n => Array.from({ length: n }, (_, i) => i + 1), whole = n => seeds(n).map(s => [s, SHORT]);
const WORK = {
  baseline: who => [SHORT.length, whole(mapsFor(who))], learning: who => [0, whole(mapsFor(who))], fresh: who => [FRESH.length * ((who.ask ? 1 : 0) + mapsFor(who)), whole(mapsFor(who))], swap: () => [16, whole(1)], filler: who => [0, whole(mapsFor(who))],
  reworded: () => [16 + REWORDED.length, whole(1)], edit: () => [2 * SHORT.length, whole(1)], mapswap: () => [3 * 2 * 16, seeds(3).flatMap(s => ['chaser', 'place'].map(f => [s, only(f)]))]
};
const raisedKey = (seed, puzzles, who) => who.id + '|' + seed + '|' + puzzles.map(p => p.id).join();
function workIn(list, who) {
  const seen = new Set(raised.keys()); let n = 0;
  for (const t of list) if (WORK[t.id]) { const [direct, maps] = WORK[t.id](who); n += direct; for (const [s, puzzles] of maps) { const k = raisedKey(s, puzzles, who); if (!seen.has(k)) { seen.add(k); n += PASSES * puzzles.length; } } }
  return n;
}
const TESTS = [...SHARED_TESTS, ...TABLE_TESTS.map(t => ({ ...t, needs: 'table' }))];
/* The rules changed, so maps raised under the old ones no longer count. */
const forgetRaised = () => { raised.clear(); raisedAll = null; };
