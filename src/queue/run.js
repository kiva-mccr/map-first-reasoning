/* ----- running ----- */
const blankRun = () => ({ maps: [], map: null });
const kept = run => ({ ...run, map: run.map && { ...structuredClone({ ...run.map, templates: null }) } });
const wake = run => {
  const r = structuredClone(run);
  if (r.map) r.map.templates = TEMPLATES;
  return r;
};
const keepRun = (job, i, run) => {
  const k = keyOf(job, i);
  runs[k] = kept(run);
  return shelf.put('runs', runs[k], k);
};
/* What was saved of a run, without the map itself. */
const seenRuns = job => job.sides.map((_, i) => job.live?.[i] ?? runs[keyOf(job, i)] ?? blankRun());
async function modelFor(id) {
  $('model').value = id;
  fromMemory();
  if (id === 'none' || ready()) {
    modelNote();
    return;
  }
  const out = outside();
  if (!out) {
    canLoad = null;
    await look();
    if (!canLoad)
      throw new Error(`this browser offers no graphics chip for the model. ${chipAdvice().replace(/\.$/, '')}`);
  }
  const ok = await loadModel(id);
  if (!alive()) throw new Stopped();
  if (!ok && out) throw new Error($('trouble').textContent);
  if (!ok) throw new Error('the model did not load. The reason is under “What fills the blanks”');
}
/* keeps holds what the speed check found for each model. Once it has found that remembering the examples does not work
   here, nothing on the page does it. A comparison goes on the way it began, because the two ways of reading word a few
   answers differently. One that has not finished a map yet starts over instead. None of this is about the program
   outside Chrome, which remembers by itself. */
const works = id => keeps[id] !== false;
const mayRemember = () => (inQueue() && waiting() && waiting().kind !== 'speed' ? waiting().kept : works(modelId));
const early = job =>
  job.form !== 'outside' &&
  job.kind !== 'speed' &&
  job.model !== 'none' &&
  job.spent > 0 &&
  (job.kept ? !works(job.model) : !!keeps[job.model]) &&
  !finishedIn(job);
/* A job saved by an older page knows nothing of newer switches. They get their usual setting, never the one chosen by
   hand. */
const fillIn = job => {
  for (const s of job.sides ?? []) s.settings = { ...planRules.fill(job.model, 'here'), ...s.settings };
};
async function startOver(job) {
  for (const i of job.sides?.keys() ?? []) {
    delete runs[keyOf(job, i)];
    await shelf.run('runs', 'readwrite', s => s.delete(keyOf(job, i)));
  }
  job.spent = 0;
  delete job.asks;
  delete job.cells;
  delete job.pace;
  delete job.form;
}
async function dropModel() {
  try {
    await engine?.unload();
  } catch {
    /* it may be gone already */
  }
  engine = null;
  modelId = null;
}

/* One puzzle for one side. Practice teaches the map. The test and the new puzzles do not, and each has its own fixed
   luck: luck follows puzzlesSeen, so that starts at 5,000 there, and practised keeps the true count for the page. */
let shownSide = 0;
let shownKey = ''; // the side whose map is on show
const blankMap = seed => ({
  seed,
  first: '',
  end: '',
  test: '',
  fresh: '',
  steps: 0,
  asked: 0,
  remembered: 0,
  seconds: 0
});
function setUp(job, i, run, at) {
  shownSide = i;
  shownKey = keyOf(job, i);
  for (const id of RULES) if (job.sides[i].settings[id] !== undefined) SWITCH[id][1](job.sides[i].settings[id]);
  if (at.part === 'first' && !at.at) {
    run.maps.push(blankMap(at.map + 1));
    run.now = { ids: [], calls: [] };
    run.map = newMap(at.map + 1);
    run.map.settings = [
      {
        from: 0,
        setup: setupOf(job.model, job.sides[i].settings),
        model: job.model,
        set: job.puzzles,
        ...job.sides[i].settings
      }
    ];
  }
  const isPublic = job.kind === 'public';
  const list = schoolIn(job, i);
  if (at.part === 'first')
    return { on: run.map, p: nextPick(run.map, list, job.sides[i].settings.practice), learning: true };
  const tests = isPublic ? publicTests(job.each) : at.part === 'test' ? list : newFor(job.puzzles);
  return {
    on: {
      ...run.map,
      puzzlesSeen: TEST_FROM + at.at,
      practised: run.map.puzzlesSeen,
      doing: `${at.part === 'test' ? 'test' : 'new'} puzzle ${at.at + 1} of ${tests.length}`
    },
    p: tests[at.at],
    learning: false
  };
}
/* The public test has a judge of its own, the same one that scores the LLM alone. */
const rightIn = t => (t.puzzle.family === 'public' && t.puzzle.held ? judge(t.puzzle, t.answer) : isRight(t));
function writeDown(run, at, t, more) {
  const m = run.maps.at(-1);
  const bit = x => (rightIn(x) ? '1' : '0');
  m[at.part] += bit(t.first ?? t);
  if (at.part === 'first') {
    m.end += bit(t);
    run.now?.ids.push(t.puzzle.id);
    run.now?.calls.push(more?.calls ?? null);
  }
  // which lessons in thinking the map was given, and when
  if (run.map.memory?.lessons) m.taught = run.map.memory.lessons;
  // the words it has found to be one concept
  if (SET.kin === 'on' && run.map.memory?.links) m.joined = [...MEM.unified(run.map.memory).pairs];
  if (SET.idle === 'aside' && run.map.memory) {
    const all = [...run.map.memory.patterns.values()];
    m.aside = [all.filter(p => p.aside).length, all.length];
  } // lessons set aside, of how many
  // the puzzles it made up, which are in no score
  if (SET.dream === 'on' && run.map.dreams) m.dreams = { made: run.map.dreams.made, right: run.map.dreams.right };
  /* How sure its answers were, next to how many were right: for each fifth, [answers, right, chances added up]. */
  const said = (t.first ?? t).odds?.chance;
  if (said !== undefined) {
    const five = ((m.sure ??= {})[at.part] ??= Array.from({ length: 5 }, () => [0, 0, 0]));
    const f = five[Math.min(4, Math.floor(said * 5))];
    f[0]++;
    f[1] += +rightIn(t.first ?? t);
    f[2] = +(f[2] + said).toFixed(3);
  }
  m.steps += t.hops.length;
  m.asked += more?.asked ?? 0;
  m.remembered += more?.remembered ?? 0;
  m.seconds += more?.seconds ?? 0;
  if (more && 'calls' in more) (m.calls ??= { first: 0, test: 0, fresh: 0 })[at.part] += more.calls;
  if (more?.round !== undefined) {
    m.rounds ??= [];
    m.rounds[more.round] = (m.rounds[more.round] ?? 0) + more.calls;
  }
}
const logPuzzle = (job, i, at, more) =>
  shelf.put(
    'log',
    {
      ...entry(th, more),
      ...job.sides[i].settings,
      reading: readsNow(),
      ...(helping() && { story: storyNow() }),
      steps: undefined,
      allowed: SET.steps,
      set: job.puzzles,
      job: job.id,
      side: job.sides[i].name,
      part: at.part,
      right: rightIn(th.first ?? th),
      rightInTheEnd: rightIn(th),
      path: entry(th).steps
    },
    [job.id, i, at.map, at.part, at.at]
  );
async function modelPuzzle(job, i, run, at, ask) {
  const { on, p, learning } = setUp(job, i, run, at);
  const how = helping()
    ? { help: true, helper: job.model, coach: HOW.coach, learning, show: true, watch: live.step }
    : { model: job.model, back: HOW.back && learning, show: true, learning, watch: live.step };
  map = on;
  if (learning) {
    const row = await dreamFirst(ask, false);
    if (row)
      await shelf.put('log', { ...row, job: job.id, side: job.sides[i].name }, [job.id, i, at.map, 'dream', at.at]);
  }
  open(p);
  await readStory();
  while (!th.done) await timed(ask, () => take(hopSteps(map, th, how), ask, false));
  const first = th;
  seenHop = null;
  lit = null;
  th = await timed(ask, () => take(settleSteps(map, first, how), ask, false));
  if (!learning) {
    th.exam = true;
    th.learned = { right: rightIn(th), changes: {} };
  }
  const more = {
    seconds: +first.spent.toFixed(1),
    asked: first.asked,
    remembered: first.remembered,
    ...(helping() && {
      calls: callsIn(th),
      asks: th.asks,
      ...(th.coached && { coachCalls: th.coached }),
      ...(at.part === 'first' && { round: Math.floor(at.at / schoolIn(job, i).length) })
    })
  };
  writeDown(run, at, th, more);
  await logPuzzle(job, i, at, more);
  live.finished();
}
async function tablePuzzle(job, i, run, at) {
  const { on, p, learning } = setUp(job, i, run, at);
  map = on;
  const how = { ...HOW, ...(learning ? {} : { back: false, grow: null }), learning };
  th =
    learning && weighsNext() ? await take(solveSteps(map, p, { ...how, show: true }), null, false) : solve(map, p, how);
  seenHop = null;
  lit = null;
  if (!learning) {
    th.exam = true;
    th.learned = { right: isRight(th), changes: {} };
  }
  writeDown(run, at, th);
}
async function runCompare(job) {
  const size = sizesOf(job);
  const live1 = job.sides.map((_, i) => wake(runs[keyOf(job, i)] ?? blankRun()));
  const table = job.model === 'none';
  Object.defineProperty(job, 'live', { value: live1, configurable: true, enumerable: false });
  const ask = table ? null : loaded(live.text);
  if (table) live.stop();
  else live.start();
  let i;
  let drawn = 0;
  let side = 0;
  let t0;
  let turned = performance.now();
  let savedLast = performance.now();
  const store1 = async () => {
    savedLast = performance.now();
    for (const k of live1.keys()) await keepRun(job, k, live1[k]);
    await saveJobs();
  };
  try {
    while ((i = nextSide(live1, job, size, job.spent)) >= 0) {
      if (!alive()) throw new Stopped();
      if (table) t0 = performance.now();
      else t0 ??= performance.now();
      if (table) {
        const did = [];
        let more = 0;
        do {
          const at = nextIn(live1[i], job, size);
          await tablePuzzle(job, i, live1[i], at);
          did.push([i, at.map, partOf(at, size)]);
          i = nextSide(live1, job, size, job.spent);
        } while (
          i >= 0 &&
          (performance.now() - t0 < TURN ||
            (performance.now() - drawn > PACE && shownSide !== side && ++more < job.sides.length))
        ); // the page follows one side for a while, so it does not flicker between them
        if (performance.now() - drawn > PACE) {
          draw();
          drawQueue();
          drawn = performance.now();
          if (drawn - turned > 6000) {
            side = (side + 1) % job.sides.length;
            turned = drawn;
          }
        }
        await nextTurn();
        const took = (performance.now() - t0) / 1000;
        job.spent += took;
        for (const d of did) timeIt(job, ...d, { took: took / did.length });
        if (performance.now() - savedLast > 3000) {
          await store1();
          await backUp();
        }
      } else {
        const at = nextIn(live1[i], job, size);
        const before = live1[i].maps[at.map] ?? {};
        const asked = before.asked ?? 0;
        const seconds = before.seconds ?? 0;
        await modelPuzzle(job, i, live1[i], at, ask);
        await keepRun(job, i, live1[i]);
        /* The clock runs on from puzzle to puzzle, so saving and drawing count too. A backup is not part of any
           puzzle. */
        const m = live1[i].maps[at.map];
        const now = performance.now();
        const took = (now - t0) / 1000;
        t0 = now;
        job.spent += took;
        timeIt(job, i, at.map, partOf(at, size), { took, asked: m.asked - asked, seconds: m.seconds - seconds });
        await saveJobs();
        drawQueue();
        const saved = performance.now();
        await backUp();
        t0 += performance.now() - saved;
      }
    }
    job.over = true;
  } finally {
    if (table) {
      $('puzzle').value = th.puzzle.id;
      await store1();
    }
    delete job.live;
  } // with a model, a puzzle that was cut off is not saved, so it starts again
}
/* The speed check: the same 30 real requests as the page sends today, twice, to see if today's way repeats itself. Then
   read in two parts, first with nothing remembered and then with the finished examples remembered. Those two must agree
   on every answer. */
async function runSpeed(job) {
  live.stop();
  const t0 = performance.now();
  const before = job.spent;
  const rows = (job.rows = []);
  job.result = null;
  const go = async way => {
    for (const [k, r] of SPEED.entries()) {
      if (!alive()) throw new Stopped();
      if (engine.keeps) engine.keeps.on = !way.startsWith('today');
      if (way === 'two parts') engine.keeps.forget();
      const t = performance.now();
      const reply = await engine.chat.completions.create({
        messages: r.messages,
        temperature: 0,
        max_tokens: 80,
        response_format: { type: 'grammar', grammar: r.rule },
        ...(modelId.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {})
      });
      rows.push({
        way,
        k,
        step: r.step,
        ms: Math.round(performance.now() - t),
        text: reply.choices[0].message.content ?? '',
        read: reply.usage?.prompt_tokens,
        wrote: reply.usage?.completion_tokens,
        extra: reply.usage?.extra
      });
      job.spent = before + (performance.now() - t0) / 1000;
      drawQueue();
    }
  };
  await go('today');
  await go('today again');
  let why = null;
  try {
    if (!engine.keeps) throw new Error('the library offers no way to do it');
    await go('two parts');
    await go('remembering');
  } catch (e) {
    if (e instanceof Stopped) throw e;
    why = String(e?.message ?? e);
  }
  const of = way => rows.filter(r => r.way === way);
  const mid = way => {
    const s = of(way)
      .map(r => r.ms)
      .sort((a, b) => a - b);
    return s[s.length >> 1] / 1000;
  };
  const today = mid('today');
  const unlike = (a, b) => {
    const y = of(b);
    return of(a).filter((r, i) => r.text !== y[i]?.text).length;
  };
  const repeats = unlike('today again', 'today');
  const differ = why ? null : unlike('remembering', 'two parts');
  const other = why ? null : unlike('two parts', 'today');
  const faster = why ? null : mid('remembering');
  const use = !why && !differ && faster < today * 0.9;
  job.result = {
    today,
    remembering: faster,
    differ,
    other,
    repeats,
    why,
    use,
    changed: rows.filter(r => r.text !== rows[r.k].text).map(r => [r.way, r.step, rows[r.k].text, r.text])
  };
  keeps[job.model] = use;
  job.says =
    `${today.toFixed(1)} seconds a step as it was. ` +
    (why
      ? 'The faster way does not work here, so it stays off.'
      : differ
        ? `The faster way changed ${differ} of 30 answers, so it stays off.`
        : use
          ? `${faster.toFixed(1)} with a faster way, so the page uses it.${other ? ` It words ${other} of 30 answers differently from before, the same way every time.` : ' All 30 answers are the same.'}`
          : 'The faster way did not help, so it stays off.');
  if (why) await dropModel();
  job.over = true;
}
async function runQueue() {
  let fails = 0;
  queueNote = '';
  await stayAwake(async () => {
    for (let job; (job = waiting());) {
      if (job.page !== VERSION) {
        if (job.page) await startOver(job);
        job.page = VERSION;
        job.began = new Date().toISOString();
      } // two versions of the page never share a result
      if (early(job)) await startOver(job);
      if (!job.spent) fillIn(job);
      const before = job.spent;
      if (job.kind !== 'speed' && job.model !== 'none' && !job.spent) job.kept = works(job.model);
      drawQueue();
      try {
        await modelFor(job.model);
        const now = job.model === 'none' ? undefined : engine.form;
        // one job never mixes answers from two copies of an LLM
        if (job.spent && job.form !== now) {
          await startOver(job);
          job.kept = works(job.model);
        }
        job.form = now;
        if (job.kept && !engine.keeps) {
          if (job.spent) await startOver(job);
          job.kept = false;
        }
        await { speed: runSpeed, public: runPublic, compare: runCompare }[job.kind](job);
        fails = 0;
        job.ended = new Date().toISOString();
      } catch (e) {
        if (e instanceof Stopped) throw e;
        (job.troubles ??= []).push({ at: new Date().toISOString(), why: String(e?.message ?? e) });
        console.error(e);
        engine = null;
        modelId = null;
        if (job.spent > before) fails = 0;
        if (job.model === 'none' || ++fails >= 3) {
          queueNote = `The queue stopped: ${String(e?.message ?? e).replace(/\.$/, '')}. Nothing finished is lost. ${/Aborted\(/.test(e?.message) ? 'Reload the page, then press' : 'Press'} Start to go on.`;
          await saveJobs();
          return;
        } // a graphics chip that drops out is tried again
      }
      await saveJobs();
      drawQueue();
    }
  });
  if (!waiting()) queueNote = 'All done. Press “Copy results” and paste them to Claude.';
}
$('qgo').onclick = async () => {
  if (inQueue()) {
    halt();
    $('qgo').textContent = 'Pausing';
    return;
  }
  if (running || loading || !waiting()) return;
  // the LLMs first: without them nothing runs, while backups can go to Downloads
  if (jobs.some(j => !j.over && j.model !== 'none' && !queueOutside(j))) {
    queueNote = await askFolder();
    drawQueue();
    if (queueNote) return;
  }
  if (backs.folder) await openFolder();
  let free = null;
  try {
    const got = await new Promise((ok, no) => {
      navigator.locks
        .request('thought-map-queue', { ifAvailable: true }, l => {
          ok(!!l);
          return (
            l &&
            new Promise(r => {
              free = r;
            })
          );
        })
        .catch(no);
    });
    if (!got) {
      queueNote = 'The queue is already running in another tab.';
      drawQueue();
      return;
    }
  } catch {
    /* no locks here, so go on without */
  }
  stepAside();
  $('model').value = 'none'; // runQueue picks the model for each job
  try {
    await during('queue', runQueue);
  } finally {
    free?.();
    await saveJobs();
    drawQueue();
    await backUp(true);
  }
};
$('qplace').onchange = () => {
  place = $('qplace').value;
  saveJobs();
  drawQueue();
};
function queueButton() {
  $('qplace').value = place;
  $('qplace').disabled = inQueue();
  $('qgo').disabled = !inQueue() && (!!running || loading || !waiting());
  $('qgo').textContent = inQueue() ? 'Pause' : jobs.some(j => j.spent) && waiting() ? 'Carry on' : 'Start';
  $('ownmap').style.visibility = guest && !inQueue() ? '' : 'hidden';
}
