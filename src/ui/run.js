const loaded = hear => {
  const mine = job;
  return asModel(engine, modelId, () => mine === job, hear, remembers);
};
/* Whether the examples are really remembered: the switch asks for it, and it works on this computer. */
const remembers = () => reading === 'once' && !!engine?.keeps && mayRemember();
const readsNow = () => (remembers() ? 'once' : 'again');
/* Takes steps with whatever fills the blanks now: the model, or the table played back at a pace that can be followed. */
/* A step written by the table or from memory is played back if paced. While the coach weighs a fix, the page gets a
   turn every few milliseconds. */
const take = (steps, ask, paced = true) => {
  const mine = job;
  let turned = performance.now();
  const rest = async () => {
    if (performance.now() - turned < TURN) return;
    coachBusy(true);
    await nextTurn();
    turned = performance.now();
    if (mine !== job) throw new Stopped();
  };
  return later(steps, (what, ...more) =>
    what === 'rest'
      ? rest()
      : what === 'show'
        ? paced
          ? live.play(more[0], () => mine === job)
          : null
        : ask(what, ...more)
  ).finally(() => coachBusy(false));
};

const opened = new Set(); // lines of the thread whose logic is shown under the plain words
function open(p) {
  th = startThread(p);
  th.spent = th.asked = th.remembered = 0;
  seenHop = null;
  lit = null;
  opened.clear();
  $('puzzle').value = p.id;
}
const nextPuzzle = () => open(nextPick(map, practising, order));
/* Adds a finished puzzle to the graph. A second go after being told it was wrong does not count. */
// now and then the model has to be asked twice. The coach's own calls count for the puzzle it came after
const callsIn = t => (t.asks ?? []).reduce((n, a) => n + a.requests, t.coached ?? 0);
function count(t) {
  latest[t.puzzle.id] = isRight(t.first ?? t) ? 1 : 0;
  if (helping()) callsOf[t.puzzle.id] = callsIn(t);
  else delete callsOf[t.puzzle.id];
  stepsOf[t.puzzle.id] = stepsIn(t);
  const s = addPoint();
  const was = trendKept.state;
  const now = trendNow();
  if (ranHere() % practising.length === 0 && s.tried === practising.length) keepBest(s.all);
  if (now.state !== was && (now.state || was))
    store
      .put('log', {
        type: 'trend',
        at: new Date().toISOString(),
        map: map.seed,
        seen: map.puzzlesSeen,
        state: now.state,
        since: now.since,
        score: now.score && +now.score.toFixed(3),
        pauses: $('pause').checked,
        quiets: $('quiet').checked
      })
      .catch(console.error);
  return s;
}
/* The best map so far is judged over its last 5 whole rounds, because the best of many single rounds is mostly luck.
   Only a copy is kept: the map in use changes when the button is pressed, and then the one it replaces is kept in
   turn. */
const BEST = { rounds: 5, by: 0.005 };
let best = null;
let newer = null;
let lately = [];
let copiesRead = false; // best and newer: { score, seen, map as text }
const keepCopies = () => copiesRead && store.put('state', { best, newer, lately }, 'copies').catch(console.error);
function keepBest(right) {
  lately = [...lately, right].slice(-BEST.rounds);
  if (lately.length < BEST.rounds) return;
  const score = average(lately);
  if (best && score < best.score + BEST.by) return;
  best = { score, seen: map.puzzlesSeen, map: saveMap(map) };
  keepCopies();
  bestButton();
}
function bestButton() {
  const b = $('best');
  const at = x => `${x.seen.toLocaleString('en')} puzzles`;
  b.disabled = !!running || loading || !(newer ?? best);
  b.textContent = newer ? 'Return to newer map' : 'Go back to best map';
  b.title = newer
    ? `The map you left, after ${at(newer)}`
    : best
      ? `After ${at(best)}, about ${pct(best.score)} right over ${BEST.rounds} rounds`
      : `Needs ${BEST.rounds} whole rounds first`;
}
async function swapBest() {
  const to = newer ?? best;
  const back = !newer;
  const left = { seen: map.puzzlesSeen, map: saveMap(map) };
  map = loadMap(to.map);
  newer = back ? left : null;
  lately = [];
  picked = null;
  nextPuzzle();
  await Promise.all([
    keepState(),
    keepCopies(),
    store.put('log', {
      type: 'best',
      at: new Date().toISOString(),
      map: map.seed,
      move: back ? 'to the best map' : 'to the newer map',
      from: left.seen,
      to: to.seen,
      score: to.score && +to.score.toFixed(3)
    })
  ]);
  say(
    back
      ? `This is the map after ${to.seen.toLocaleString('en')} puzzles, when it got about ${pct(to.score)} right. The newer one is kept too.`
      : `This is the newer map again, after ${to.seen.toLocaleString('en')} puzzles.`
  );
  buttons();
  draw();
}
/* How the graph is going, worked out once for each whole round (trend.js). */
let trendKept = { key: '', state: null };
function trendNow() {
  const total = practising.length;
  const key = Math.floor(ranHere() / total) + '|' + total;
  if (trendKept.key === key) return trendKept;
  const here = spansOf(scores).at(-1);
  const full = here.findIndex(p => p.tried === total);
  return (trendKept = { ...trendOf(full < 0 ? [] : here.slice(full), total), key });
}
/* Watches a long run for the moment improvement stops. Two boxes to tick, both off to start. "quiet" turns the made-up
   mistakes off and the run goes on; "pause" pauses the first time it stops during the run, and carrying on after that
   is up to the person. With both ticked, quiet comes first and the pause waits for the next time. Returns whether to
   pause. */
function pauser() {
  let known = trendNow().state === 'stopped';
  return () => {
    const stopped = trendNow().state === 'stopped';
    if (stopped && $('quiet').checked && !using() && HOW.slips !== 'none') {
      goQuiet();
      known = true;
      return false;
    }
    const stop = stopped && !known && $('pause').checked;
    if (stop) say(`Paused. ${trendWords(trendNow())} Press “Keep running” to go on anyway.`);
    if ($('pause').checked || !stopped) known = stopped;
    return stop;
  };
}
/* The same as picking "None" by hand, so the menu shows it and the map's settings say from which puzzle on. */
function goQuiet() {
  const was = HOW.slips;
  turn({ slips: 'none' });
  noteSettings();
  say(
    `${trendWords(trendNow())} So the made-up mistakes were turned off after puzzle ${map.puzzlesSeen.toLocaleString('en')}, and the run goes on.`
  );
  store
    .put('log', {
      type: 'quiet',
      at: new Date().toISOString(),
      map: map.seed,
      seen: map.puzzlesSeen,
      from: was,
      to: 'none'
    })
    .catch(console.error);
}
const counts = () => th.puzzle && practising.includes(th.puzzle);
const seenBy = m => m.practised ?? m.puzzlesSeen; // a map that the queue is testing has a count of its own for luck
const entry = (t, more) => ({
  type: 'puzzle',
  at: new Date().toISOString(),
  map: map.seed,
  seen: seenBy(map),
  ...settingsNow(),
  ...(using() && { form: engine?.form }),
  allowed: SET.steps,
  id: t.puzzle.id,
  family: t.puzzle.family,
  right: isRight(t.first ?? t),
  rightInTheEnd: isRight(t),
  answer: t.answer,
  wanted: t.puzzle.answer,
  ...((t.first ?? t).odds && { sure: (t.first ?? t).odds }),
  ...(t.puzzle.said && { readAs: Object.entries(t.puzzle.said).map(([i, said]) => [said, t.puzzle.story[i][0]]) }),
  ...more,
  steps: t.hops.map(h => {
    const l = t.lines[h.line - 1];
    return {
      step: h.link.split('>')[1],
      sentence: l.sentence,
      copied: l.fillers.map(f => f.line),
      used: restedOn(t).has(h.line),
      choices: h.options.map(o => [o.id, +o.strength.toFixed(3), +o.score.toFixed(3)])
    };
  })
});
/* Times only the thinking, and counts requests for this puzzle alone. */
async function timed(ask, work) {
  const t0 = performance.now();
  const was = th;
  const a = ask?.asked;
  const k = ask?.known;
  try {
    return await work();
  } finally {
    was.spent += (performance.now() - t0) / 1000;
    if (ask) {
      was.asked += ask.asked - a;
      was.remembered += ask.known - k;
    }
  }
}
/* Learn from a finished thought, going back once if that is on, keep it for the graph, and write it to this browser's
   log. */
async function finish(ask, show = true) {
  if (!th.done || th.learned) return;
  if (th.puzzle.held && helping()) {
    const first = th;
    const seen = map.puzzlesSeen;
    th = await timed(ask, () =>
      take(settleSteps(map, first, { ...howNow(), show: true, learning: false, watch: live.step }), ask, show)
    );
    map.puzzlesSeen = seen;
  } // it may still ask, but nothing is kept
  if (th.puzzle.held) {
    th.learned = { right: isRight(th), changes: {} };
    return;
  }
  noteSettings();
  const first = th;
  const seen = map.puzzlesSeen;
  try {
    th = await timed(ask, () =>
      take(settleSteps(map, first, { ...howNow(), show: true, watch: live.step }), ask, show)
    );
  } catch (e) {
    th = first;
    if (e instanceof Stopped && map.puzzlesSeen === seen) map.puzzlesSeen++;
    throw e;
  }
  if (counts()) count(th);
  await store.put(
    'log',
    entry(
      th,
      ask
        ? {
            seconds: +first.spent.toFixed(1),
            asked: first.asked,
            remembered: first.remembered,
            ...(helping() && { calls: callsIn(th), asks: th.asks, ...(th.coached && { coachCalls: th.coached }) })
          }
        : {}
    )
  );
  if (performance.now() - savedAt > 3000) await keepState();
}
let savedAt = 0;
let guest = null; // guest: a queue's map is on show, and this is what to put back (queue.js)
const keepState = () => {
  if (guest) return;
  savedAt = performance.now();
  return store.put(
    'state',
    {
      map: saveMap(map),
      scores,
      latest,
      calls: callsOf,
      stepsOf,
      ran,
      stride,
      spans,
      pause: $('pause').checked,
      quiet: $('quiet').checked,
      sides: SIDES,
      switches: Object.fromEntries(Object.keys(SWITCH).map(k => [k, SWITCH[k][0]()])),
      model: relayIsOn ? relay.left : $('model').value
    },
    'mine'
  );
};
const clearScores = () => {
  scores = [];
  latest = {};
  callsOf = {};
  stepsOf = {};
  ran = 0;
  stride = 1;
  spans = [];
  aside = null;
  trendKept = { key: '', state: null };
  best = null;
  lately = [];
  keepCopies();
  bestButton();
};
function reset() {
  map = newMap(seed);
  newer = null;
  clearScores();
  nextPuzzle();
}
/* Runs work(ask) with the buttons set for it. ask is the loaded model, or null for the puzzle table. Anything that goes
   wrong is said on the page, and what was learned so far is kept. */
let idle = Promise.resolve();
let alive = () => true;
async function during(name, work) {
  if (!ready()) return;
  if (running) {
    const same = running === name;
    halt();
    if (same) return;
    await idle;
  }
  const mine = ++job;
  alive = () => mine === job;
  running = name;
  buttons();
  let free;
  idle = new Promise(ok => {
    free = ok;
  });
  try {
    if (name !== 'runtests') live.start();
    await work(using() ? loaded(relayOn() || name === 'runtests' ? null : live.text) : null);
  } catch (e) {
    if (!(e instanceof Stopped)) {
      if (using()) {
        say(`The model stopped: ${e?.message ?? e}. Your map is kept. Press “${$('loadmodel').textContent}” to go on.`);
        engine = null;
        modelId = null;
      } else {
        say(`Something went wrong: ${e?.message ?? e}. Your map is kept.`);
        console.error(e);
      }
    }
  }
  live.stop();
  if (mine === job) job++;
  await keepState();
  running = null;
  free();
  buttons();
  draw();
}
const halt = () => {
  job++;
};
function buttons() {
  const off = loading || !ready();
  // the tests only know a model that fills every blank
  for (const id of ['step', 'one', 'all', 'keep', 'runtests'])
    $(id).disabled = off || (!!running && running !== id) || (helping() && id === 'runtests');
  $('one').textContent = running === 'one' ? 'Stop' : 'Run one puzzle';
  $('all').textContent = running === 'all' ? 'Stop' : 'Run all';
  $('keep').textContent = running === 'keep' ? 'Stop' : 'Keep running';
  $('runtests').textContent = running === 'runtests' ? 'Stop the tests' : 'Run the tests';
  // the puzzle table fills the blanks whatever the story says, so new words would test nothing
  [...$('set').options].find(o => o.value === 'worded').disabled = !using();
  // the longer rooms have no worked steps, so only a map that fills the blanks from memory can do them
  for (const g of $('puzzle').querySelectorAll('.lifeline')) g.disabled = !helping();
  queueButton(off);
  drawLLMs();
  bestButton();
  showSetup();
  for (const id of ['puzzle', 'reset', 'load', 'model', 'preset', ...Object.keys(SWITCH)])
    $(id).disabled = !!running || loading || unused(id);
  $('quiet').disabled = !!using(); // a model makes its own mistakes
  for (const id of ['kindoubt', 'kinhide']) $(id).disabled = !relayOn() || !!running || loading;
  $('kincareful').disabled = !relayOn() || !using() || !!running || loading;
  if (relayOn()) relay.buttons();
  $('loadmodel').hidden = !using() || (ready() && !loading);
  $('loadmodel').textContent = outside() ? 'Connect' : 'Load model';
  $('kinplace').hidden = !relayOn() || !using();
  $('kinwhere').disabled = !!running || loading;
  $('loadmodel').disabled = (!canLoad && !outside()) || !!running || loading;
}
/* Reading the story by meaning (meaning.js), before the first step. Each wording is judged once and remembered in this
   browser. The checker is loaded the first time a wording needs it. */
let checker = null;
let noChecker = false; // noChecker: it did not load, so this visit reads word for word, and saved data says so
async function loadChecker() {
  const lib = await (window.checkerLib?.() ??
    import(URL.createObjectURL(new Blob([$('checkerlib').textContent], { type: 'text/javascript' }))));
  say('Loading the checker that reads by meaning.');
  const judge = await lib.makeChecker(part => say(`Loading the checker that reads by meaning: ${pct(part)}.`));
  say('The checker is loaded.');
  return judge;
}
const storyNow = () => (helping() && !noChecker ? HOW.story : 'exact');
const wordings = {
  get: from => store.get('fills', 'meaning|' + from),
  put: (from, how) => store.put('fills', how, 'meaning|' + from)
};
async function readStory() {
  if (storyNow() !== 'meaning' || th.hops.length || th.puzzle.said) return;
  const was = th;
  const judge = async (line, options) => {
    checker ??= await loadChecker();
    if (!alive()) throw new Stopped();
    return checker(line, options);
  };
  try {
    const read = await MEANING.read(th.puzzle, judge, wordings);
    if (!alive()) throw new Stopped();
    if (th === was) open(read);
  } catch (e) {
    if (e instanceof Stopped) throw e;
    noChecker = true;
    checker = null;
    trouble(
      `Reading by meaning does not work now, so stories are read word for word. ${e?.message ?? e}. Reload the page to try again.`
    );
  }
}
/* With the switch on, the map now and then thinks through a puzzle it made up before the next one (dream.js). It is no
   part of the graph or the count of puzzles. Stopped halfway, it is dropped and nothing was learned from it. It asks no
   model, so it is over in a blink, while the thought before it is still in view. So every 20 seconds one waits its turn
   to be seen, but not in a queue, where time is measured. */
let dreamSeen = -Infinity;
async function dreamFirst(ask, show = true) {
  if (!helping()) return null;
  const t = await take(DREAM.dreamSteps(map, { show: true, watch: live.step }), ask, show);
  if (!t) return null;
  if (!guest && performance.now() - dreamSeen > 20000) {
    await new Promise(r => setTimeout(r, live.kept()));
    dreamSeen = performance.now();
  }
  th = t;
  seenHop = null;
  lit = null;
  live.finished();
  return {
    type: 'dream',
    at: new Date().toISOString(),
    map: map.seed,
    seen: seenBy(map),
    from: t.puzzle.from,
    story: t.puzzle.story.map(l => l[0]),
    ask: t.puzzle.ask,
    right: isRight(t),
    answer: t.answer,
    wanted: t.puzzle.answer,
    steps: t.hops.map(h => h.link.split('>')[1])
  };
}
async function runOne(ask, show = true) {
  if (th.done) {
    try {
      const row = await dreamFirst(ask, show);
      if (row) await store.put('log', row);
    } finally {
      nextPuzzle();
    }
  }
  await readStory();
  while (!th.done)
    await timed(ask, () => take(hopSteps(map, th, { ...howNow(), show: true, watch: live.step }), ask, show));
  seenHop = null;
  lit = null;
  await finish(ask, show);
  live.finished();
}
