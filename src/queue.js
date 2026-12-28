/* ---------- the queue: one button that works through a list of questions (plan.js has the plan format and the sums) ----------
   It has its own maps and its own store. While it runs, the map and the thread on the page show the queue's map, and they stay on it
   after a pause until something else on the page is used. The person's own map waits in guest and is put back untouched. */
const RULES = Object.keys(SWITCH).filter(id => !(id in SIDES.table) || id === 'steps');            // the switches that change how a map thinks or learns
const shelf = makeStore('thought-map-queue', db => { for (const name of ['state', 'runs', 'log']) db.createObjectStore(name); });
const HELD_BACK = ['story', 'wording', 'mix'].flatMap(HELD), newFor = set => ({ short: FRESH, thinking: THINKING.held, both: [...HELD_BACK, ...THINKING.held] })[set] ?? HELD_BACK;
const sizesOf = job => sizeOf(job, SETS[job.puzzles][1].length, newFor(job.puzzles).length);
const SPEED = /*{{src/speed-requests.json}}*/;
let jobs = [], runs = {}, keeps = {}, look1 = null, queueNote = '';
const waiting = () => jobs.find(j => !j.over), keyOf = (job, side) => job.id + '|' + side;
const inQueue = () => running === 'queue';
const saveJobs = () => shelf.put('state', { jobs, keeps }, 'queue');
const planRules = {
  models: MODELS.map(m => m[0]), sets: Object.keys(SETS), tableOnly: TABLE_ONLY, modelOnly: MODEL_ONLY, modelSets: ['worded'],
  get menus() { return Object.fromEntries([...RULES, 'practice'].map(id => [id, [...$(id).options].map(o => o.value)])); },
  fill(model, base) { const p = PRESETS[base]; return p && Object.fromEntries([...RULES, 'practice'].filter(id => !(model === 'none' ? MODEL_ONLY : TABLE_ONLY).includes(id)).map(id => [id, p[id] ?? SIDES0[model === 'none' ? 'table' : 'model'][id]])); }
}, SIDES0 = structuredClone(START);
let serial = 0;
/* A speed check goes ahead of whatever is not running, because the jobs after it use what it finds. */
const addJobs = list => { for (const j of list) { const now = inQueue() ? jobs.indexOf(waiting()) : -1, next = jobs.findIndex((o, i) => !o.over && i !== now && o.kind !== 'speed'); jobs.splice(j.kind === 'speed' && next >= 0 ? next : jobs.length, 0, { ...j, id: Date.now().toString(36) + '-' + ++serial, spent: 0, over: false }); } };

/* ----- the page's own map steps aside, and comes back ----- */
function stepAside() { guest ??= { map, th, seenHop, picked, model: $('model').value, rules: Object.fromEntries(RULES.map(id => [id, SWITCH[id][0]()])) }; picked = null; lit = null; $('web').style.minHeight = $('web').style.height; }      // the queue's maps may show fewer steps, and the page should not jump
function stepBack() {
  if (!guest) return; const g = guest; guest = null; $('web').style.minHeight = ''; ({ map, th, seenHop, picked } = g); lit = null; $('model').value = g.model; fromMemory();
  for (const id of RULES) SWITCH[id][1](g.rules[id]); $('puzzle').value = th.puzzle.id; modelNote(); buttons(); draw();
}
/* Anything on the page that works on the person's own map brings that map back first. Saving a map saves the one on show. */
const OWN = '.controls button:not(#save),#runtests,#copy,#loadmodel,#ownmap';
document.addEventListener('click', e => { if (guest && !running && e.target.closest?.(OWN)) stepBack(); }, true);
document.addEventListener('pointerdown', e => { if (guest && !running && e.target.closest?.('#switches,#setups,.top select,#model')) stepBack(); }, true);
document.addEventListener('focusin', e => { if (guest && !running && e.target.closest?.('#switches select,#setups input,.top select,#model')) stepBack(); }, true);

/* ----- running ----- */
const blankRun = () => ({ maps: [], map: null }), kept = run => ({ ...run, map: run.map && { ...structuredClone({ ...run.map, templates: null }) } });
const wake = run => { const r = structuredClone(run); if (r.map) r.map.templates = TEMPLATES; return r; };
const keepRun = (job, i, run) => { const k = keyOf(job, i); runs[k] = kept(run); return shelf.put('runs', runs[k], k); };
/* What was saved of a run, without the map itself. */
const seenRuns = job => job.sides.map((_, i) => job.live?.[i] ?? runs[keyOf(job, i)] ?? blankRun());
async function modelFor(id) {
  $('model').value = id; fromMemory(); if (id === 'none' || ready()) { modelNote(); return; }
  canLoad = null; await look(); if (!canLoad) throw new Error(`this browser offers no graphics chip for the model. ${chipAdvice().replace(/\.$/, '')}`);
  const ok = await loadModel(id); if (!alive()) throw new Stopped(); if (!ok) throw new Error('the model did not load. The reason is under “What fills the blanks”');
}
/* keeps holds what the speed check found for each model. Once it has found that remembering the examples does not work here, nothing on
   the page does it. A comparison goes on the way it began, because the two ways of reading word a few answers differently. One that has
   not finished a map yet starts over instead. */
const works = id => keeps[id] !== false, mayRemember = () => inQueue() && waiting()?.kind === 'compare' ? waiting().kept : works(modelId);
const early = job => job.kind === 'compare' && job.model !== 'none' && job.spent > 0 && (job.kept ? !works(job.model) : !!keeps[job.model]) && !seenRuns(job).some(r => r.maps.some(m => doneIn(m) === sizesOf(job).map));
/* A job saved by an older page knows nothing of newer switches. They get their usual setting, never the one chosen by hand. */
const fillIn = job => { for (const s of job.sides ?? []) s.settings = { ...planRules.fill(job.model, 'here'), ...s.settings }; };
async function startOver(job) { for (const i of job.sides?.keys() ?? []) { delete runs[keyOf(job, i)]; await shelf.run('runs', 'readwrite', s => s.delete(keyOf(job, i))); } job.spent = 0; delete job.asks; delete job.pace; delete job.form; }
async function dropModel() { try { await engine?.unload(); } catch { /* it may be gone already */ } engine = null; modelId = null; }

/* One puzzle for one side. Practice teaches the map. The test and the new puzzles do not, and each has its own fixed luck: luck follows
   puzzlesSeen, so that starts at 5,000 there, and practised keeps the true count for the page. */
let shownSide = 0, shownKey = '';      // the side whose map is on show
function setUp(job, i, run, at) {
  shownSide = i; shownKey = keyOf(job, i);
  for (const id of RULES) if (job.sides[i].settings[id] !== undefined) SWITCH[id][1](job.sides[i].settings[id]);
  if (at.part === 'first' && !at.at) { run.maps.push({ seed: at.map + 1, first: '', end: '', test: '', fresh: '', steps: 0, asked: 0, remembered: 0, seconds: 0 }); run.now = { ids: [], calls: [] }; run.map = newMap(at.map + 1); run.map.settings = [{ from: 0, setup: setupOf(job.model, job.sides[i].settings), model: job.model, set: job.puzzles, ...job.sides[i].settings }]; }
  const list = SETS[job.puzzles][1]; if (at.part === 'first') return { on: run.map, p: nextPick(run.map, list, job.sides[i].settings.practice), learning: true };
  const p = (at.part === 'test' ? list : newFor(job.puzzles))[at.at]; return { on: { ...run.map, puzzlesSeen: 5000 + at.at, practised: run.map.puzzlesSeen, doing: `${at.part === 'test' ? 'test' : 'new'} puzzle ${at.at + 1} of ${sizesOf(job)[at.part]}` }, p, learning: false };
}
function writeDown(run, at, t, more) {
  const m = run.maps.at(-1), bit = x => isRight(x) ? '1' : '0'; m[at.part] += bit(t.first ?? t); if (at.part === 'first') { m.end += bit(t); run.now?.ids.push(t.puzzle.id); run.now?.calls.push(more?.calls ?? null); }
  if (run.map.memory?.lessons) m.taught = run.map.memory.lessons;          // which lessons in thinking the map was given, and when
  if (SET.kin === 'on' && run.map.memory?.links) m.joined = [...MEM.unified(run.map.memory).pairs];          // the words it has found to be one concept
  if (SET.idle === 'aside' && run.map.memory) { const all = [...run.map.memory.patterns.values()]; m.aside = [all.filter(p => p.aside).length, all.length]; }          // lessons set aside, of how many
  if (SET.dream === 'on' && run.map.dreams) m.dreams = { made: run.map.dreams.made, right: run.map.dreams.right };          // the puzzles it made up, which are in no score
  m.steps += t.hops.length; m.asked += more?.asked ?? 0; m.remembered += more?.remembered ?? 0; m.seconds += more?.seconds ?? 0; if (more && 'calls' in more) (m.calls ??= { first: 0, test: 0, fresh: 0 })[at.part] += more.calls;
  if (more?.round !== undefined) { m.rounds ??= []; m.rounds[more.round] = (m.rounds[more.round] ?? 0) + more.calls; }
}
const logPuzzle = (job, i, at, more) => shelf.put('log', { ...entry(th, more), ...job.sides[i].settings, reading: readsNow(), ...(helping() && { story: storyNow() }), steps: undefined, allowed: SET.steps, set: job.puzzles, job: job.id, side: job.sides[i].name, part: at.part, path: entry(th).steps }, [job.id, i, at.map, at.part, at.at]);
async function modelPuzzle(job, i, run, at, ask) {
  const { on, p, learning } = setUp(job, i, run, at), how = helping() ? { help: true, helper: job.model, coach: HOW.coach, learning, show: true, watch: live.step } : { model: job.model, back: HOW.back && learning, show: true, learning, watch: live.step };
  map = on; if (learning) { const row = await dreamFirst(ask, false); if (row) await shelf.put('log', { ...row, job: job.id, side: job.sides[i].name }, [job.id, i, at.map, 'dream', at.at]); } open(p); await readStory();
  while (!th.done) await timed(ask, () => take(hopSteps(map, th, how), ask, false));
  const first = th; seenHop = null; lit = null; th = await timed(ask, () => take(settleSteps(map, first, how), ask, false)); if (!learning) { th.exam = true; th.learned = { right: isRight(th), changes: {} }; }
  const more = { seconds: +first.spent.toFixed(1), asked: first.asked, remembered: first.remembered, ...(helping() && { calls: callsIn(th), asks: th.asks, ...(th.coached && { coachCalls: th.coached }), ...(at.part === 'first' && { round: Math.floor(at.at / SETS[job.puzzles][1].length) }) }) }; writeDown(run, at, th, more); await logPuzzle(job, i, at, more);
  live.finished();
}
async function tablePuzzle(job, i, run, at) {
  const { on, p, learning } = setUp(job, i, run, at); map = on; const how = { ...HOW, ...(learning ? {} : { back: false, grow: null }), learning }; th = learning && weighsNext() ? await take(solveSteps(map, p, { ...how, show: true }), null, false) : solve(map, p, how); seenHop = null; lit = null;
  if (!learning) { th.exam = true; th.learned = { right: isRight(th), changes: {} }; } writeDown(run, at, th);
}
async function runCompare(job) {
  const size = sizesOf(job), live1 = job.sides.map((_, i) => wake(runs[keyOf(job, i)] ?? blankRun())), table = job.model === 'none'; Object.defineProperty(job, 'live', { value: live1, configurable: true, enumerable: false });
  const ask = table ? null : loaded(live.text); if (table) live.stop(); else live.start(); let i, drawn = 0, side = 0, t0, turned = performance.now(), savedLast = performance.now();
  const store1 = async () => { savedLast = performance.now(); for (const k of live1.keys()) await keepRun(job, k, live1[k]); await saveJobs(); };
  try {
    while ((i = nextSide(live1, job, size, job.spent)) >= 0) {
      if (!alive()) throw new Stopped(); if (table) t0 = performance.now(); else t0 ??= performance.now();
      if (table) {
        const did = []; let more = 0; do { const at = nextIn(live1[i], job, size); await tablePuzzle(job, i, live1[i], at); did.push([i, at.map, partOf(at, size)]); i = nextSide(live1, job, size, job.spent); } while (i >= 0 && (performance.now() - t0 < TURN || performance.now() - drawn > PACE && shownSide !== side && ++more < job.sides.length));      // the page follows one side for a while, so it does not flicker between them
        if (performance.now() - drawn > PACE) { draw(); drawQueue(); drawn = performance.now(); if (drawn - turned > 6000) { side = (side + 1) % job.sides.length; turned = drawn; } } await nextTurn(); const took = (performance.now() - t0) / 1000; job.spent += took; for (const d of did) timeIt(job, ...d, { took: took / did.length });
        if (performance.now() - savedLast > 3000) { await store1(); await backUp(); }
      } else {
        const at = nextIn(live1[i], job, size), before = live1[i].maps[at.map] ?? {}, asked = before.asked ?? 0, seconds = before.seconds ?? 0; await modelPuzzle(job, i, live1[i], at, ask); await keepRun(job, i, live1[i]);
        /* The clock runs on from puzzle to puzzle, so saving and drawing count too. A backup is not part of any puzzle. */
        const m = live1[i].maps[at.map], now = performance.now(), took = (now - t0) / 1000; t0 = now; job.spent += took; timeIt(job, i, at.map, partOf(at, size), { took, asked: m.asked - asked, seconds: m.seconds - seconds }); await saveJobs();
        drawQueue(); const saved = performance.now(); await backUp(); t0 += performance.now() - saved;
      }
    }
    job.over = true;
  } finally { if (table) { $('puzzle').value = th.puzzle.id; await store1(); } delete job.live; }          // with a model, a puzzle that was cut off is not saved, so it starts again
}
/* The speed check: the same 30 real requests as the page sends today, twice, to see if today's way repeats itself. Then read in two parts,
   first with nothing remembered and then with the finished examples remembered. Those two must agree on every answer. */
async function runSpeed(job) {
  live.stop(); const t0 = performance.now(), before = job.spent, rows = job.rows = []; job.result = null;
  const go = async way => { for (const [k, r] of SPEED.entries()) {
    if (!alive()) throw new Stopped(); if (engine.keeps) engine.keeps.on = !way.startsWith('today'); if (way === 'two parts') engine.keeps.forget(); const t = performance.now(), reply = await engine.chat.completions.create({ messages: r.messages, temperature: 0, max_tokens: 80, response_format: { type: 'grammar', grammar: r.rule }, ...(modelId.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {}) });
    rows.push({ way, k, step: r.step, ms: Math.round(performance.now() - t), text: reply.choices[0].message.content ?? '', read: reply.usage?.prompt_tokens, wrote: reply.usage?.completion_tokens, extra: reply.usage?.extra }); job.spent = before + (performance.now() - t0) / 1000; drawQueue();
  } };
  await go('today'); await go('today again'); let why = null;
  try { if (!engine.keeps) throw new Error('the library offers no way to do it'); await go('two parts'); await go('remembering'); } catch (e) { if (e instanceof Stopped) throw e; why = String(e?.message ?? e); }
  const of = way => rows.filter(r => r.way === way), mid = way => { const s = of(way).map(r => r.ms).sort((a, b) => a - b); return s[s.length >> 1] / 1000; }, today = mid('today');
  const unlike = (a, b) => { const y = of(b); return of(a).filter((r, i) => r.text !== y[i]?.text).length; }, repeats = unlike('today again', 'today'), differ = why ? null : unlike('remembering', 'two parts'), other = why ? null : unlike('two parts', 'today'), faster = why ? null : mid('remembering'), use = !why && !differ && faster < today * .9;
  job.result = { today, remembering: faster, differ, other, repeats, why, use, changed: rows.filter(r => r.text !== rows[r.k].text).map(r => [r.way, r.step, rows[r.k].text, r.text]) }; keeps[job.model] = use;
  job.says = `${today.toFixed(1)} seconds a step as it was. ` + (why ? 'The faster way does not work here, so it stays off.' : differ ? `The faster way changed ${differ} of 30 answers, so it stays off.` : use ? `${faster.toFixed(1)} with a faster way, so the page uses it.${other ? ` It words ${other} of 30 answers differently from before, the same way every time.` : ' All 30 answers are the same.'}` : 'The faster way did not help, so it stays off.');
  if (why) await dropModel();
  job.over = true;
}
async function runQueue() {
  let fails = 0; queueNote = '';
  await stayAwake(async () => {
    for (let job; (job = waiting());) {
      if (job.page !== VERSION) { if (job.page) await startOver(job); job.page = VERSION; job.began = new Date().toISOString(); }      // two versions of the page never share a result
      if (early(job)) await startOver(job);
      if (!job.spent) fillIn(job);
      const before = job.spent; if (job.kind === 'compare' && job.model !== 'none' && !job.spent) job.kept = works(job.model); drawQueue();
      try { await modelFor(job.model); const now = job.model === 'none' ? undefined : engine.form; if (job.spent && job.form !== now) await startOver(job); job.form = now; if (job.kept && !engine.keeps) { if (job.spent) await startOver(job); job.kept = false; } await (job.kind === 'speed' ? runSpeed : runCompare)(job); fails = 0; job.ended = new Date().toISOString(); }
      catch (e) {
        if (e instanceof Stopped) throw e; (job.troubles ??= []).push({ at: new Date().toISOString(), why: String(e?.message ?? e) }); console.error(e); engine = null; modelId = null;
        if (job.spent > before) fails = 0; if (job.model === 'none' || ++fails >= 3) { queueNote = `The queue stopped: ${String(e?.message ?? e).replace(/\.$/, '')}. Nothing finished is lost. ${/Aborted\(/.test(e?.message) ? 'Reload the page, then press' : 'Press'} Start to go on.`; await saveJobs(); return; }        // a graphics chip that drops out is tried again
      }
      await saveJobs(); drawQueue();
    }
  });
  if (!waiting()) queueNote = 'All done. Press “Copy results” and paste them to Claude.';
}
$('qgo').onclick = async () => {
  if (inQueue()) { halt(); $('qgo').textContent = 'Pausing'; return; }
  if (running || loading || !waiting()) return; if (backs.folder) await openFolder();
  let free = null; try { const got = await new Promise((ok, no) => { navigator.locks.request('thought-map-queue', { ifAvailable: true }, l => { ok(!!l); return l && new Promise(r => { free = r; }); }).catch(no); }); if (!got) { queueNote = 'The queue is already running in another tab.'; drawQueue(); return; } } catch { /* no locks here, so go on without */ }
  stepAside(); $('model').value = 'none';                                 // runQueue picks the model for each job
  try { await during('queue', runQueue); } finally { free?.(); await saveJobs(); drawQueue(); await backUp(true); }
};
function queueButton() { $('qgo').disabled = !inQueue() && (!!running || loading || !waiting()); $('qgo').textContent = inQueue() ? 'Pause' : jobs.some(j => j.spent) && waiting() ? 'Carry on' : 'Start'; $('ownmap').style.visibility = guest && !inQueue() ? '' : 'hidden'; }

/* ----- what the queue shows ----- */
/* What the finished jobs say about the next ones. A guess before a job has shown anything is worked out once, and again when another job has finished. */
let past = { of: -1, rows: [] }, firsts = new Map();
function pastRows() { const over = jobs.filter(j => j.over && j.asks); if (past.of !== over.length) { past = { of: over.length, rows: [...over.flatMap(rowsOf), ...past0()] }; firsts = new Map(); } return past.rows; }
function costOf(job) {
  const rows = pastRows(), size = sizesOf(job), own = seenRuns(job), known = firsts.get(job.id) ?? firsts.set(job.id, new Map()).get(job.id);
  const first = (i, map, part) => { const k = `${i}|${map}|${part}`; if (!known.has(k)) known.set(k, expected(job, size, i, map, part, rows)); return known.get(k); };
  return costsIn(job, size, own, secondsIn(job, paceOf(job, own), jobs.filter(j => j !== job).map(j => paceOf(j, j.kind === 'speed' ? [] : seenRuns(j)))), first);
}
const leftIn = job => {
  if (job.over) return { left: 0, loose: 0 }; if (job.kind !== 'speed') return secondsLeft(seenRuns(job), job, sizesOf(job), job.spent, costOf(job));
  const all = 4 * SPEED.length, did = job.spent ? job.rows?.length ?? 0 : 0, left = Math.max(1, all - did) * (did ? job.spent / did : secondsIn(job, null, jobs.filter(j => j !== job).map(j => paceOf(j, j.kind === 'speed' ? [] : seenRuns(j)))).request); return { left, loose: left * .3 };
};
let shownTime = null;           // the time left on show
const HUES = ['var(--side1)', 'var(--side2)', 'var(--side3)'];
let shownJob = null, over1 = null;
function drawQueue() {
  const job = jobs.find(j => j.id === look1) ?? (inQueue() ? waiting() : null) ?? waiting() ?? jobs.at(-1), each = new Map(jobs.map(j => [j, leftIn(j)])), spent = jobs.reduce((n, j) => n + j.spent, 0), now = waiting(); shownJob = job; queueButton();
  shownTime = now ? steady(shownTime, together([...each.values()]), spent) : null; $('qleft').textContent = !jobs.length ? 'Nothing in the queue' : !now ? 'All done' : leftSay(shownTime.left);
  const when = s => { const end = new Date(Math.round((Date.now() + s * 1000) / 3e5) * 3e5); return (end.toDateString() === new Date().toDateString() ? '' : end.toLocaleDateString([], { weekday: 'long' }) + ' ') + end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }, ends = now ? [when(shownTime.left), when(shownTime.late)] : [];
  $('qdone').textContent = now ? inQueue() ? ends[0] === ends[1] ? `Done at about ${ends[0]}` : `Done at about ${ends[0]}, likely by ${ends[1]}` : 'You can pause at any time, or close the page. It carries on from there.' : '';
  $('qfill').style.width = (shownTime ? spent / (spent + shownTime.left || 1) * 100 : jobs.length ? 100 : 0) + '%'; $('qnote').textContent = queueNote;
  $('qlist').textContent = '';
  for (const j of jobs) {
    const li = make('li', j === job ? 'on' : ''), b = make('button', 'qjob'), begun = !j.over && j.spent > 0; b.setAttribute('aria-pressed', j === job); b.onclick = () => { look1 = look1 === j.id ? null : j.id; drawQueue(); };
    b.append(make('span', '', j.ask), make('small', '', j.over ? saysOf(j) : j === now && inQueue() ? 'Running' : begun ? 'Paused' : 'Waiting'));
    li.append(make('span', 'qmark', j.over ? '✓' : j === now && inQueue() ? '●' : ''), b, make('span', 'soft', j.over ? clock(j.spent) : clock(tidy(each.get(j).left))));
    const x = make('button', 'small', 'Remove'); x.setAttribute('aria-label', `Remove “${j.ask}”`); x.disabled = j === now && inQueue(); x.hidden = j.over || begun; x.onclick = () => { jobs = jobs.filter(o => o !== j); saveJobs(); drawQueue(); }; li.append(x); $('qlist').append(li);
  }
  $('qask').textContent = job?.ask ?? 'Paste a plan to begin'; $('qnums').textContent = ''; const compares = job?.kind === 'compare'; if (!compares) $('qmap').textContent = $('qstages').textContent = ''; $('qchart').style.visibility = compares ? '' : 'hidden'; $('queue').classList.toggle('brief', !jobs.some(j => j.kind === 'compare'));      // room for the numbers and curves only once a comparison is in the queue
  if (!job) { $('qnow').textContent = ''; return; }
  if (!compares) { const did = job.rows?.length ?? 0; $('qnow').textContent = job.says ?? (did ? `${did} of ${4 * SPEED.length} requests timed. The last took ${(job.rows.at(-1).ms / 1000).toFixed(1)} seconds.` : 'Times 30 real requests, then tries a faster way and checks that it always gives the same answers.'); return; }
  const got = seenRuns(job), size = sizesOf(job), c = compare(got, size), tested = c.maps > 0;
  job.sides.forEach((s, i) => { const d = make('div'), dot = make('i'), last = got[i].maps.filter(m => m.first).at(-1); dot.style.background = HUES[i]; const now = job.over ? null : testOf(last, size), far = now && `${now.right === null ? '' : `${pct(now.right)} so far, `}${now.done} of ${now.of}`, v = tested ? pct(c.sides[i].test) : now?.part === 'fresh' ? pct(shareOf(last.test)) : now ? now.right === null ? '–' : pct(now.right) : last ? pct(shareOf(last.first.slice(-24))) : '–'; d.append(dot, make('b', '', v), make('span', '', s.name), make('small', '', tested ? `${pct(c.sides[i].fresh)} on new puzzles` : now?.part === 'fresh' ? `New puzzles: ${far}` : now ? `right in the test, ${now.done} of ${now.of}` : 'right on its latest tries')); if (tested && !job.over && last) d.append(make('small', '', `Map ${got[i].maps.indexOf(last) + 1}${now ? `, ${now.part === 'test' ? 'test' : 'new puzzles'}: ${far}` : `: ${pct(shareOf(last.first.slice(-24)))} on its latest tries`}`)); if (s.settings.fills === 'stuck') d.append(make('small', 'qcalls', callsSay(got[i], SETS[job.puzzles][1].length))); $('qnums').append(d); });
  $('qnow').textContent = verdictOf(job, c, job.over); drawStages(job, got, size);
  drawCurves(job, got, size.practice); if (guest) drawScores();
}
/* Where the map on show stands, and what each stage still takes. */
let stageShown = { key: '' };
function drawStages(job, got, size) {
  const { map: k, stages } = stagesOf(got, job, size, costOf(job)), now = job.over ? -1 : stages.findIndex(s => s.done < s.of), key = `${job.id}|${k}|${now}`; if (stageShown.key !== key) stageShown = { key }; if (now >= 0) stageShown.time = steady(stageShown.time, { left: stages[now].left, loose: 0 }, job.spent);
  $('qmap').textContent = job.over ? '' : `Map ${k} of ${job.maps}`; $('qstages').textContent = '';
  stages.forEach((s, i) => { const li = make('li', i === now ? 'on' : ''), done = job.over || i < now || now < 0; li.append(make('span', '', s.name), make('small', '', done ? 'Done' : i === now ? `${s.done} of ${s.of}, ${leftSay(stageShown.time.left).replace(/^[AU]/, x => x.toLowerCase()).replace(/ left$/, '')}` : `about ${clock(tidy(s.left)).replace('under a', 'a')}`)); $('qstages').append(li); });
}
const saysOf = job => job.says ?? verdictOf(job, compare(seenRuns(job), sizesOf(job)), true);
function drawCurves(job, got, length) {
  const svg = $('qchart'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const L = 44, R = 12, top = 10, base = H - 26, X = n => L + (n - 1) / (length - 1) * (W - L - R), Y = v => base - v * (base - top), both = got.map(r => linesOf(r, length, job.over)), lines = both.map(b => b.now), map = Math.max(...both.map(b => b.map)), faint = both.some(b => b.before.length), rests = !job.over && got.every(r => testOf(r.maps.at(-1), sizesOf(job)));
  svg.textContent = ''; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); [0, .5, 1].forEach(v => { svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }, svg); svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, svg, pct(v)); });
  const n = over1 && Math.max(1, Math.min(length, Math.round(1 + (over1 - L) / (W - L - R) * (length - 1)))), every = Math.max(1, Math.floor(length / 400));
  svgEl('text', { x: L, y: H - 6 }, svg, n ? `After ${n} puzzles: ${job.sides.map((s, i) => `${s.name} ${lines[i][n - 1] === undefined ? '–' : pct(lines[i][n - 1])}`).join(', ')}` : rests ? W < 480 ? 'Practice is finished' : 'Practice is finished, so the lines stand still while the maps are tested' : faint ? W < 480 ? `Bright: map ${map}. Faint: before it` : `Bright: map ${map}, over its last 24 tries. Faint: ${map > 2 ? 'average of the maps' : 'the map'} before it` : 'Right in practice, over the last 24 tries'); if (!n) svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, `${length} puzzles`);
  const draw = (l, i, faint) => { const d = l.map((v, k) => k % every && k < l.length - 1 ? '' : `${k ? 'L' : 'M'}${X(k + 1).toFixed(1)} ${Y(v).toFixed(1)}`).join(''); if (d) svgEl('path', { d, class: 'trace', style: `stroke:${HUES[i]}${faint ? ';opacity:.35' : ''}` }, svg); };
  both.forEach((b, i) => draw(b.before, i, true)); lines.forEach((l, i) => draw(l, i));
  if (n) svgEl('line', { x1: X(n), x2: X(n), y1: top, y2: base, class: 'cross' }, svg);
}
for (const [on, f] of [['pointermove', e => e.clientX - $('qchart').getBoundingClientRect().left], ['pointerleave', () => null]]) $('qchart').addEventListener(on, e => { over1 = f(e); if (shownJob?.kind === 'compare') drawCurves(shownJob, seenRuns(shownJob), sizesOf(shownJob).practice); });

/* ----- plans in, results out ----- */
$('qadd').onclick = async () => {
  try { const p = readPlan($('qplan').value, planRules), was = jobs.length; if (p.replace) jobs = jobs.filter(j => j.over || j.spent > 0 || j === waiting() && inQueue()); const gone = was - jobs.length; addJobs(p.jobs); await saveJobs(); $('qplan').value = ''; look1 = null; queueNote = `${p.jobs.length} ${p.jobs.length === 1 ? 'job' : 'jobs'} added.` + (gone ? ` ${gone} that had not started made way.` : ''); }
  catch (e) { queueNote = e.message; }
  drawQueue();
};
const forClaude = () => jobs.map(j => ({ id: j.id, ask: j.ask, kind: j.kind, model: j.model, form: j.form, page: j.page, state: j.over ? 'done' : j.spent ? 'part done' : 'waiting', minutes: +(j.spent / 60).toFixed(1), rememberedExamples: j.kept && j.sides.some(s => s.settings.reading !== 'again'), troubles: j.troubles,
  ...(j.kind === 'speed' ? { result: j.result, says: j.says } : { puzzles: j.puzzles, maps: j.maps, passes: j.passes, hours: j.hours, verdict: j.spent ? saysOf(j) : undefined, sides: j.sides.map((s, i) => ({ name: s.name, settings: s.settings, maps: seenRuns(j)[i].maps.map(m => ({ ...m, seconds: Math.round(m.seconds) })) })) }) }));
$('qcopy').onclick = async () => {
  const text = `Map-First Reasoning queue results, version ${VERSION}, ${new Date().toLocaleString('en')}\n${navigator.userAgent}\n1 is right and 0 is wrong, one letter a puzzle.\n${JSON.stringify(forClaude())}`;
  try { await navigator.clipboard.writeText(text); queueNote = 'Copied. Paste it into your chat with Claude.'; } catch { $('qplan').value = text; $('qplan').select(); queueNote = 'The browser blocked copying. Copy the text in the box yourself.'; }
  drawQueue();
};
/* What a saved queue holds: head, then the log, then the maps. */
function queueParts() {
  const plain = map => JSON.parse(saveMap({ ...map, templates: TEMPLATES }));          // as in a map's own file, so it can be loaded again with its memory
  return { head: () => [{ type: 'about', page: VERSION, saved: new Date().toISOString(), browser: navigator.userAgent }, ...forClaude().map(j => ({ type: 'job', ...j })), ...jobs.filter(j => j.rows).map(j => ({ type: 'speed', job: j.id, rows: j.rows }))],
    *maps() { for (const j of jobs) if (j.kind === 'compare') for (const [i, s] of j.sides.entries()) { const { map } = seenRuns(j)[i]; if (map) yield { type: 'map', job: j.id, side: s.name, map: plain(map) }; } } };
}
async function queueRows() { const { head, maps } = queueParts(); return [...head(), ...await shelf.all('log') ?? [], ...maps()]; }
$('qsave').onclick = async () => { await saveRows('thought-map-queue', await queueRows()); queueNote = $('filenote').textContent; drawQueue(); };
$('queue').ontoggle = () => { if ($('queue').open) drawQueue(); };
async function openQueue() {
  try { await shelf.open(); const was = await shelf.get('state', 'queue'); if (was) { ({ jobs, keeps } = was); for (const j of jobs) for (const i of j.sides?.keys() ?? []) { const r = await shelf.get('runs', keyOf(j, i)); if (r) runs[keyOf(j, i)] = r; } } } catch (e) { console.error(e); queueNote = 'This browser will not keep the queue between visits.'; }
  if (!jobs.length) { addJobs(readPlan(JSON.stringify(/*{{src/first-queue.json}}*/), planRules).jobs); await saveJobs(); } drawQueue();
}
