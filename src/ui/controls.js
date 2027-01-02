/* ---------- controls ---------- */
const IN_ROOMS = [...ROOMS.puzzles, ...ROOMS.held];
const listed = [...OLD, ...PUZZLES.filter(p => !OLD.includes(p) && !IN_ROOMS.includes(p))];
for (const [tag, list] of [
  ['', listed.filter(p => !p.short)],
  ['Short stories: ', SHORT],
  ['In new words: ', MEANING.WORDED],
  ['Escape room: ', ROOMS.puzzles],
  ['Longer escape room, only for Lifeline: ', ROOMS.held]
])
  for (const f in FAMILIES) {
    const mine = list.filter(p => p.family === f);
    if (!mine.length) continue;
    const g = make('optgroup');
    g.label = tag + FAMILIES[f];
    if (list === ROOMS.held) g.className = 'lifeline';
    mine.forEach(p => {
      const o = make('option', '', (p.held ? 'Held back: ' : '') + p.story.map(s => s[0]).join(' ') + ' ' + p.ask);
      o.value = p.id;
      g.append(o);
    });
    $('puzzle').append(g);
  }
for (const k in SETS) $('set').append(new Option(`${SETS[k][0]}, ${SETS[k][1].length} puzzles`, k));
const say = t => {
  $('filenote').textContent = t;
};
/* Sets switches, shows them in their menus, and starts the graph again if the puzzles changed. */
function turn(to, start = true) {
  const was = setName;
  fromMemory();
  for (const id in to)
    if (to[id] !== null && SWITCH[id] && [...$(id).options].some(o => o.value === to[id])) {
      SWITCH[id][1](to[id]);
      if (id in SIDES.table) SIDES[side()][id] = to[id];
    }
  for (const id in SWITCH) $(id).value = SWITCH[id][0]();
  // the only menus that other menus turn on and off
  for (const id of ['lessons', 'chains']) $(id).disabled = !!running || loading || unused(id);
  const like = Object.keys(PRESETS).find(k =>
    Object.entries(PRESETS[k]).every(([id, v]) => unused(id) || (v ?? START[side()][id]) === SWITCH[id][0]())
  );
  $('preset').value = like ?? 'own';
  forgetRaised();
  modelNote();
  showSetup();
  if (was !== setName) {
    newSpan(was);
    if (start) nextPuzzle();
  }
}
for (const id in SWITCH)
  $(id).onchange = e => {
    const was = side();
    turn({ [id]: e.target.value });
    if (side() !== was) {
      turn(SIDES[side()]);
      buttons();
    }
    keepState();
    draw();
  };
$('preset').onchange = e => {
  const p = PRESETS[e.target.value];
  if (!p) return;
  turn(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? START[side()][k]])));
  keepState();
  draw();
};
function modelNote() {
  if (relayOn()) {
    $('modelnote').textContent = relay.modelSays();
    return;
  }
  /* Most harder puzzles cannot be solved with the first 9 steps. That pairing stays possible, but it is said. */
  $('modelnote').textContent = helping()
    ? `${ready() ? `${nameOf(using())} is loaded. It is` : 'The first time, the model is downloaded from Hugging Face. It is'} asked only when the map is stuck, and the map remembers what it learns from each answer.`
    : using() && SET.steps !== 'all' && ['all', 'harder', 'thinking', 'both', 'rooms', 'every'].includes(setName)
      ? 'Most of the harder puzzles need the newer steps, which are switched off. Choose “The short stories” below, or “All 24” under Switches.'
      : !using()
        ? 'Nothing to download. Every step is filled from a table worked out in advance, so runs take moments and mistakes have to be added on purpose.'
        : ready()
          ? `${nameOf(using())} is loaded. The map is the same whichever model you load.${reading === 'once' && !remembers() ? ' Remembering the examples does not work here, so they are read every time.' : ''}`
          : 'The first time, the model is downloaded from Hugging Face. Nothing you do here is sent anywhere.';
}
$('model').onchange = () => {
  trouble('');
  turn(SIDES[side()]);
  modelNote();
  buttons();
  if (canLoad === false) canLoad = null;
  look().catch(e => trouble(String(e?.message ?? e)));
  nextPuzzle();
  keepState();
  draw();
};
$('puzzle').onchange = e => {
  open(PUZZLE[e.target.value]);
  draw();
};
$('step').onclick = () =>
  during('step', async ask => {
    if (th.done) {
      nextPuzzle();
      return;
    }
    await readStory();
    await timed(ask, () => take(hopSteps(map, th, { ...howNow(), show: true, watch: live.step }), ask));
    seenHop = null;
    lit = null;
    await finish(ask);
  });
$('one').onclick = () => during('one', ask => runOne(ask));
/* The map alone solves hundreds of puzzles a second. It thinks in short turns, so the page can move and be used in
   between, and the page is drawn at a pace that can be followed, however fast the puzzles go. The list of puzzles is
   slow to change, so it follows at the end. Only a line for each full round goes into the log. */
const PACE = 400;
const bell = new MessageChannel();
const nextTurn = () =>
  new Promise(r => {
    bell.port1.onmessage = () => r();
    bell.port2.postMessage(0);
  });
async function runFast(enough) {
  live.stop();
  const mine = job;
  const enoughNow = pauser();
  let left = enough;
  let over = false;
  let drawn = 0;
  const how = howNow();
  try {
    while (left > 0 && !over) {
      if (mine !== job) throw new Stopped();
      const until = performance.now() + TURN;
      do {
        const p = nextPick(map, practising, order);
        const t = weighsNext()
          ? await take(solveSteps(map, p, { ...how, show: true }), null, false)
          : solve(map, p, how);
        if (left === enough) noteSettings();
        th = t;
        seenHop = null;
        lit = null;
        left--;
        const s = count(t);
        if (ranHere() % practising.length === 0)
          await store.put('log', {
            type: 'round',
            at: new Date().toISOString(),
            map: map.seed,
            seen: map.puzzlesSeen,
            ...settingsNow(),
            right: s
          });
        over = enoughNow();
      } while (left > 0 && !over && performance.now() < until);
      if (performance.now() - drawn > PACE) {
        draw();
        drawn = performance.now();
      } else if (performance.now() - savedAt > 5000) await keepState();
      await nextTurn();
    }
  } finally {
    $('puzzle').value = th.puzzle.id;
  }
}
async function runLong(ask, enough) {
  if (!ask) return runFast(enough);
  let drawn = 0;
  const start = map.puzzlesSeen;
  const enoughNow = pauser();
  await stayAwake(async () => {
    while (map.puzzlesSeen - start < enough) {
      await runOne(ask, false);
      if (enoughNow() || !alive()) break; // a map that asks the model nothing is stopped here
      if (performance.now() - drawn > 250) {
        drawn = performance.now();
        say(
          `${(map.puzzlesSeen - start).toLocaleString('en')} puzzles this run. The model wrote ${ask.asked.toLocaleString('en')} steps${ask.asked ? `, ${(ask.seconds / ask.asked).toFixed(1)} seconds each` : ''}, and ${ask.known.toLocaleString('en')} were remembered. Everything is being saved.`
        );
        await pause();
      }
    }
  });
}
/* Keeps the screen on while work() runs, so the computer does not go to sleep. */
async function stayAwake(work) {
  let awake = null;
  const hold = async () => {
    try {
      awake = await navigator.wakeLock?.request('screen');
    } catch {
      /* the browser may refuse, and the run goes on */
    }
  };
  const back = () => {
    if (!document.hidden) hold();
  };
  await hold();
  document.addEventListener('visibilitychange', back);
  try {
    return await work();
  } finally {
    document.removeEventListener('visibilitychange', back);
    awake?.release().catch(() => {});
  }
}
$('pause').onchange = $('quiet').onchange = () => keepState();
$('best').onclick = swapBest;
$('all').onclick = () => during('all', ask => runLong(ask, practising.length));
$('keep').onclick = () => during('keep', ask => runLong(ask, Infinity));
$('reset').onclick = async () => {
  seed = map.seed + 1;
  picked = null;
  reset();
  await keepState();
  say('');
  draw();
};
let downloads = null;
if (window.claude?.use)
  window.claude
    .use('downloads')
    .then(d => {
      downloads = d;
    })
    .catch(() => {});
async function saveFile(filename, data, type) {
  try {
    if (downloads) await downloads.save({ filename, data });
    else if (window.claude?.use) {
      say('This view cannot save files. Open the downloaded page in Chrome to save them.');
      return;
    } else {
      const a = make('a');
      a.href = URL.createObjectURL(new Blob([data], { type }));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    say(`Saved as ${filename}.`);
  } catch {
    say('The file was not saved.');
  }
}
$('save').onclick = () =>
  saveFile(
    `thought-map-${map.seed}-after-${seenBy(map)}.json`,
    saveMap({ ...map, puzzlesSeen: seenBy(map), practised: undefined, doing: undefined }),
    'application/json'
  );
/* One line of JSON per puzzle, round or test, with the map as the last line. */
async function ownRows(own = map) {
  const log = (await store.all('log')) ?? [];
  const about = {
    type: 'about',
    page: VERSION,
    saved: new Date().toISOString(),
    browser: navigator.userAgent,
    now: settingsNow(),
    ...(using() && { form: engine?.form }),
    entries: log.length
  };
  return [about, ...log, ...relay.rows(), { type: 'map', map: JSON.parse(saveMap(own)) }];
}
const saveRows = (name, rows) =>
  saveFile(
    `${name}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jsonl`,
    rows.map(x => JSON.stringify(x)).join('\n') + '\n',
    'application/x-ndjson'
  );
$('data').onclick = async () => saveRows('thought-map-data', await ownRows());
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const got = loadMap(await f.text());
    map = got;
    newer = null;
    clearScores();
    picked = null;
    open(practising[0]);
    await keepState();
    say(`Loaded ${f.name}.`);
    draw();
  } catch (err) {
    say(err.message);
  }
};
