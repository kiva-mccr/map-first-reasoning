/* ---------- Relay on the page: its own map, its own stories, its own runs ----------
   While this setup is chosen (relayOn), the buttons, the map, the thread and the graph belong to it. The map of the other
   setups waits untouched. The thinking is in relay.js, the drawing in relay-view.js. */
const relay = (() => {
  const LLM = 'Qwen3-4B';
  const RUN = 50; // questions in "Run 50"
  const KEEPS = 5000; // how many first tries the graph goes back
  const LEVEL_AGAIN = 20; // new questions before it counts again how often it is right
  const OWN = { name: 'New family stories', test: null };

  /*{{src/ui/relay-view.js}}*/

  let map = RELAY.newKinMap(1);
  let file = null; // stories from a file: { name, practice, test }
  let chosen = 'own';
  let left = 'none'; // the model of the other setups, put back when this one is left
  let model = LLM;
  let level = { n: 0, share: () => null, long: [] }; // how often it is right, by how sure it is
  let tested = null;
  let built = 0; // solved questions the steps were last worked out from
  let links = null;
  let view = null; // the question on show
  let quick = false;
  let said = ''; // what the LLM is writing now

  const set = () => (chosen === 'file' && file ? file : OWN);
  const tests = () => (set() === OWN ? (OWN.test ??= RELAY.testStories()) : file.test);
  const reader = () => (using() ? 'llm' : 'given');
  const alone = () => running === 'step' || running === 'one';
  function settings() {
    const s = {
      model: using() ?? 'none',
      ...(using() && { where: place }),
      ...(using() && engine && { form: engine.form }),
      stories: set().name,
      doubt: RELAY.HOW.check ? 'on' : 'off',
      hide: RELAY.HOW.hide ? 'on' : 'off',
      careful: RELAY.HOW.careful ? 'on' : 'off'
    };
    return { setup: RELAY.HOW.check && RELAY.HOW.hide && !RELAY.HOW.careful ? 'Relay' : OWN_MIX, ...s };
  }
  function noteSettings() {
    const { from, ...last } = map.settings.at(-1) ?? {};
    const now = settings();
    if (JSON.stringify(last) !== JSON.stringify(now)) map.settings.push({ from: map.seen, ...now });
  }

  /* ----- questions ----- */
  const show = p => {
    view = p && { p, facts: null, reading: null, r: null, lines: [], at: 0, done: false };
    picked = null;
    seenHop = null;
  };
  /* The next practice question, or null when a file has no more. */
  function nextStory(skip = 0) {
    const n = map.at[chosen] + skip;
    if (set() === OWN) return RELAY.practiceStory(map.seed, n);
    if (n >= file.practice.length) return null;
    return shuffled(file.practice, map.seed, 0)[n];
  }
  const fresh = () => show(nextStory());
  /* The same question from the start. What the map has learned from once, it never learns from again. */
  const again = () => {
    const { p, learned } = view;
    show(p);
    view.learned = learned;
  };
  const finished = () => !view || view.done || view.learned || view.p.held;

  /* ----- work that gives the page a turn every few milliseconds ----- */
  async function inTurns(work) {
    const mine = job;
    let turned = performance.now();
    for (;;) {
      const s = work.next();
      if (s.done) return s.value;
      if (performance.now() - turned < TURN) continue;
      await nextTurn();
      turned = performance.now();
      if (mine !== job) throw new Stopped();
    }
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const check = mine => {
    if (mine !== job) throw new Stopped();
  };

  /*{{src/ui/relay-read.js}}*/

  function thinkIt(v, facts) {
    v.facts = facts;
    v.reading = null;
    v.r = RELAY.think(map, facts, v.p.ask);
    v.lines = RELAY.usedIn(v.r.last);
    v.spare = v.r.notes.filter(f => f.from).length - v.lines.length;
    v.right = v.r.answer === v.p.answer;
    v.share = shareFor(v.p);
  }
  const shareFor = p => (p.held ? RELAY.levels(level.long.filter(c => c.id !== p.id)) : level.share);

  /* ----- learning ----- */
  /* Works the steps out again from all solved questions. In a fast run only once there are 5% more of them. */
  async function build(soon) {
    const n = map.solved.length;
    if (soon && map.fresh < Math.max(1, n * 0.05)) return;
    map.steps = await inTurns(RELAY.practiseSteps(map.solved));
    map.fresh = 0;
    built = n;
    links = null;
    if (n >= RELAY.GROUP && map.seen - level.n >= LEVEL_AGAIN) {
      const cases = await inTurns(RELAY.heldOutSteps(map.solved));
      level = { ...level, n: map.seen, share: RELAY.levels(cases), cases: cases.length };
    }
  }
  const pathOf = f => f.from.filter(g => g.word !== f.word).map(g => g.word + '>' + f.word);
  /* Learns from a practice question, which was answered before the map knew the right answer. Each counts once. */
  async function learnFrom(v, soon) {
    v.done = true;
    if (v.p.held || v.learned) return;
    v.learned = true;
    noteSettings();
    map.at[chosen]++;
    map.seen++;
    map.tried.push(v.right ? 1 : 0);
    if (map.tried.length > KEEPS) map.tried.splice(0, map.tried.length - KEEPS);
    for (const id of v.lines.flatMap(pathOf)) {
      const key = v.r.answer + '|' + id;
      map.taken[key] = (map.taken[key] ?? 0) + 1;
    }
    const { id, hops, ask, answer } = v.p;
    map.solved.push({ id, hops, ask, answer, facts: v.facts });
    if (map.solved.length > RELAY.HOW.keeps) map.solved.shift();
    map.fresh = map.fresh + 1;
    if (using())
      await store.put('log', {
        type: 'relay',
        at: new Date().toISOString(),
        map: map.seed,
        seen: map.seen,
        ...settings(),
        id,
        steps: hops,
        right: v.right,
        answer: v.r.answer,
        wanted: answer,
        sure: +v.r.sure.toFixed(4),
        facts: v.facts,
        ...(RELAY.HOW.careful && { readAgain: places.get(id) ?? 0 })
      });
    places.delete(id);
    await build(soon);
  }

  /* ----- runs ----- */
  async function readShown(ask) {
    const v = view;
    const facts = await readFacts(ask, v.p, i => {
      v.reading = i;
      draw();
    });
    if (view === v) thinkIt(v, facts);
  }
  /* Once hurry is there, what is left shows at once. */
  async function playOut(v, each, hurry) {
    const mine = job;
    let late = false;
    hurry?.then(() => (late = true));
    while (v.at < v.lines.length) {
      v.at = late ? v.lines.length : v.at + 1;
      draw();
      await (late ? nextTurn() : Promise.race([wait(each), ...(hurry ? [hurry] : [])]));
      check(mine);
    }
    v.done = true;
    draw();
  }
  async function step(ask) {
    if (!view || view.done) {
      fresh();
      if (!view) say(allDone());
      return;
    }
    if (!view.r) await readShown(ask);
    else view.at = Math.min(view.at + 1, view.lines.length);
    if (view.at === view.lines.length) await learnFrom(view);
  }
  async function one(ask) {
    if (!view || view.done) fresh();
    if (!view) {
      say(allDone());
      return;
    }
    const v = view;
    if (!v.r) await readShown(ask);
    await playOut(v, views.pace);
    await learnFrom(v);
  }
  const allDone = () =>
    `All ${file.practice.length} practice questions of this file are done. Run the test below, or press Reset for a new map.`;
  /* With an LLM, reading takes seconds and thinking no time. So the thought about one story plays while the LLM already
     reads the next one. An LLM that reads several at once is not held up by it: the thought then ends early. */
  async function runReading(ask, enough) {
    let playing = Promise.resolve();
    let hurry = () => {};
    let broke = null;
    const first = finished() ? null : view.p;
    const from = map.at[chosen];
    const story = k => (k >= enough ? null : !k && first ? first : nextStory(from + k - map.at[chosen]));
    const factsOf = readInTurn(ask, story);
    try {
      await stayAwake(async () => {
        for (let n = 0; n < enough; n++) {
          const p = story(n);
          if (!p) {
            say(allDone());
            break;
          }
          const next = { p, facts: null, reading: null, r: null, lines: [], at: 0, done: false };
          const facts = await factsOf(n);
          if (atOnce() > 1) hurry();
          await playing;
          if (broke) throw broke;
          thinkIt(next, facts);
          await learnFrom(next);
          next.done = false;
          view = next;
          say(
            `${(n + 1).toLocaleString('en')} ${n ? 'questions' : 'question'} this run. The LLM wrote ${ask.asked.toLocaleString('en')} replies${ask.asked ? `, ${(ask.seconds / ask.asked).toFixed(1)} seconds each` : ''}, and ${ask.known.toLocaleString('en')} were remembered. Everything is being saved.`
          );
          await keepNow(3000);
          const pace = Math.min(views.pace, 5000 / Math.max(1, next.lines.length));
          playing = playOut(next, pace, new Promise(go => (hurry = go))).catch(e => {
            broke = e;
          });
        }
        await playing;
      });
    } finally {
      await playing;
    }
  }
  /* With no LLM the map answers hundreds of questions a second, and the page is drawn at a pace that can be followed. */
  async function runFastly(enough) {
    const mine = job;
    let drawn = 0;
    quick = true;
    try {
      for (let n = 0; n < enough; n++) {
        if (n || finished()) fresh();
        if (!view) {
          say(allDone());
          break;
        }
        if (!view.r) thinkIt(view, await readFacts(null, view.p));
        view.at = view.lines.length;
        await learnFrom(view, n + 1 < enough);
        if (performance.now() - drawn > PACE) {
          draw();
          drawn = performance.now();
          await keepNow(5000);
        }
        await nextTurn();
        check(mine);
      }
    } finally {
      quick = false;
      if (map.fresh) {
        map.steps = RELAY.practise(map.solved);
        map.fresh = 0;
        links = null;
      }
    }
  }
  const many = (ask, enough) => (ask ? runReading(ask, enough) : runFastly(enough));

  /*{{src/ui/relay-test.js}}*/

  /* ----- keeping it ----- */
  let savedLast = 0;
  let opened = false;
  const keep = () => {
    if (!opened) return undefined;
    savedLast = performance.now();
    return store.put(
      'state',
      {
        on: relayIsOn,
        map: RELAY.saveKinMap(map),
        chosen,
        model,
        place,
        long: level.long,
        tested,
        doubt: RELAY.HOW.check,
        hide: RELAY.HOW.hide,
        careful: RELAY.HOW.careful
      },
      'relay'
    );
  };
  const keepNow = async every => {
    if (performance.now() - savedLast > every) await keep();
  };
  /* Takes a map in and works out its steps. */
  function take(got) {
    map = got;
    map.steps = RELAY.practise(map.solved);
    map.fresh = 0;
    built = map.solved.length;
    links = null;
    level = { n: 0, share: () => null, long: [] };
    if (map.solved.length >= RELAY.GROUP) {
      const work = RELAY.heldOutSteps(map.solved);
      let s = work.next();
      while (!s.done) s = work.next();
      level = { n: map.seen, share: RELAY.levels(s.value), cases: s.value.length, long: [] };
    }
  }
  async function open() {
    try {
      const stories = await store.get('state', 'relay-stories');
      if (stories) file = RELAY.readStories(stories);
    } catch (e) {
      console.warn(e);
    }
    let kept = null;
    try {
      kept = await store.get('state', 'relay');
      if (kept) {
        RELAY.HOW.check = kept.doubt !== false;
        RELAY.HOW.hide = kept.hide !== false;
        RELAY.HOW.careful = kept.careful === true;
        $('kincareful').value = RELAY.HOW.careful ? 'on' : 'off';
        $('kindoubt').value = RELAY.HOW.check ? 'on' : 'off';
        $('kinhide').value = RELAY.HOW.hide ? 'on' : 'off';
        take(RELAY.loadKinMap(kept.map));
        chosen = kept.chosen === 'file' && file ? 'file' : 'own';
        if (kept.model === 'none' || MODELS.some(m => m.id === kept.model)) model = kept.model;
        if (kept.place === 'outside' && [LLM, 'none'].includes(model)) place = 'outside';
        $('kinwhere').value = place;
        level.long = Array.isArray(kept.long) ? kept.long : [];
        tested = kept.tested ?? null;
      }
    } catch (e) {
      console.warn(e);
      if (kept) await store.put('state', kept, 'relay-damaged'); // the next save would write over it
    }
    opened = true;
    if (kept?.on) enter();
  }
  function enter() {
    if (relayIsOn) return;
    left = $('model').value;
    relayIsOn = true;
    $('model').value = model;
    if (!view) fresh();
    picked = null;
    changedModel();
  }
  function leave() {
    if (!relayIsOn) return;
    relayIsOn = false;
    picked = null;
    $('model').value = left;
    changedModel();
  }
  function changedModel() {
    trouble('');
    dress();
    modelNote();
    buttons();
    if (canLoad === false) canLoad = null;
    look().catch(e => trouble(String(e?.message ?? e)));
  }
  const modelSays = () =>
    !using()
      ? 'Nothing to download. The map gets the facts each story was made from, so nothing is misread.'
      : place === 'outside'
        ? ready()
          ? `Connected to ${nameOf(using())} outside Chrome. It reads up to ${atOnce()} parts of stories at once, and the map does all the thinking.`
          : 'Start “start-llm.bat” on this computer, wait until its window says that the LLM is ready, and press Connect.'
        : ready()
          ? `${nameOf(using())} is loaded. It reads each story into facts, and the map does all the thinking.`
          : 'The first time, the LLM is downloaded from Hugging Face. To see the map learn right away, choose “No LLM”.';

  /* ----- the buttons, which do something else while this setup is on ----- */
  /* However a run ends, what the map learned in it is kept. */
  const run = (name, work) =>
    during(name, async ask => {
      newDesk();
      try {
        await work(ask);
      } finally {
        await keep();
      }
    });
  const instead = {
    step: () => run('step', step),
    one: () => run('one', one),
    all: () => run('all', ask => many(ask, RUN)),
    keep: () => run('keep', ask => many(ask, Infinity)),
    runtests: () => run('runtests', test),
    save: () => saveFile(`relay-map-${map.seed}-after-${map.seen}.json`, RELAY.saveKinMap(map), 'application/json'),
    async reset() {
      const from = map.seed + 1;
      map = RELAY.newKinMap(from);
      tested = null;
      take(map);
      fresh();
      await keep();
      say('');
      draw();
    }
  };
  for (const id in instead) {
    const usual = $(id).onclick;
    $(id).onclick = e => (relayOn() ? instead[id](e) : usual(e));
  }
  {
    const usual = $('model').onchange;
    $('model').onchange = e => {
      if (!relayOn()) {
        usual(e);
        return;
      }
      model = $('model').value;
      if (![LLM, 'none'].includes(model)) $('kinwhere').value = place = 'chrome'; // the program holds only the one
      if (view && !view.done) again(); // what was read so far came from the other one
      changedModel();
      keep();
      draw();
    };
    const load = $('file').onchange;
    $('file').onchange = async e => {
      if (!relayOn()) {
        load(e);
        return;
      }
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        await takeFile(await f.text());
        say(`Loaded ${f.name}.`);
      } catch (err) {
        say(err instanceof SyntaxError ? 'This file holds neither a Relay map nor stories.' : err.message);
      }
      buttons();
      draw();
    };
  }
  /* A file holds a map or a set of stories. */
  async function takeFile(words) {
    const d = JSON.parse(words);
    if (d?.format === 'relay-stories') {
      file = RELAY.readStories(d);
      map.at.file = 0;
      await store.put('state', { format: 'relay-stories', ...file }, 'relay-stories');
      pickSet('file');
      return;
    }
    take(RELAY.loadKinMap(d));
    tested = null;
    fresh();
    await keep();
  }
  function pickSet(to) {
    chosen = to;
    tested = null;
    level.long = [];
    listQuestions();
    fresh();
    keep();
    draw();
  }
  $('kinwhere').onchange = e => {
    place = e.target.value;
    if (place === 'outside') $('model').value = model = LLM;
    if (view && !view.done) again();
    changedModel();
    keep();
    draw();
  };
  $('kinset').onchange = e => pickSet(e.target.value);
  $('kinpuzzle').onchange = e => {
    const p = tests().find(x => x.id === e.target.value);
    if (p) show(p);
    else fresh();
    draw();
  };
  $('kinload').onclick = () => $('file').click();
  for (const [id, rule] of [
    ['kindoubt', 'check'],
    ['kinhide', 'hide']
  ])
    $(id).onchange = e => {
      RELAY.HOW[rule] = e.target.value === 'on';
      const { long } = level;
      take(map);
      level.long = long;
      if (view && !view.done) again();
      keep();
      showSetup();
      draw();
    };

  return {
    enter,
    leave,
    open,
    keep,
    draw: drawAll,
    dress,
    buttons: setButtons,
    settings,
    modelSays,
    picture,
    get outside() {
      return place === 'outside';
    },
    get left() {
      return left;
    },
    get fast() {
      return quick;
    },
    get changed() {
      return [RELAY.HOW.careful && 'kincareful', !RELAY.HOW.check && 'kindoubt', !RELAY.HOW.hide && 'kinhide'].filter(
        Boolean
      );
    },
    rows: () => (map.seen ? [{ type: 'relay map', map: JSON.parse(RELAY.saveKinMap(map)) }] : []),
    state: () => ({ map, view, level, tested, set: set().name, built, practice: nextStory })
  };
})();
