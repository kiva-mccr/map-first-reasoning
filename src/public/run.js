/* ----- running the public test ----- */
/* One puzzle for the LLM alone. Its reply is remembered like any other, so a test that starts over catches up. */
async function alonePuzzle(job, i, run, at, ask) {
  const p = publicTests(job.each)[at.at];
  if (!at.at) run.maps.push(blankMap(1));
  const { way } = job.sides[i];
  const t0 = performance.now();
  const reply = await ask(aloneRequest(p, way), undefined, WAYS[way].most);
  const said = answerIn(reply);
  const right = judge(p, said);
  const m = run.maps.at(-1);
  m.test += right ? '1' : '0';
  m.seconds += (performance.now() - t0) / 1000;
  const row = { type: 'alone', at: new Date().toISOString(), model: job.model, form: engine?.form, way };
  await shelf.put(
    'log',
    {
      ...row,
      id: p.id,
      kind: PUBLIC.kinds[p.kind].name,
      right,
      answer: said,
      wanted: p.answer,
      reply,
      job: job.id,
      side: job.sides[i].name
    },
    [job.id, i, 0, 'test', at.at]
  );
}
async function runPublic(job) {
  const runsNow = job.sides.map((_, i) => wake(runs[keyOf(job, i)] ?? blankRun()));
  Object.defineProperty(job, 'live', { value: runsNow, configurable: true, enumerable: false });
  const quiet = loaded(null);
  const shown = loaded(live.text);
  live.start();
  let t0 = performance.now();
  try {
    for (let at; (at = nextPublic(runsNow, job));) {
      if (!alive()) throw new Stopped();
      const run = runsNow[at.side];
      const alone = job.sides[at.side].way !== 'map';
      const before = { ...run.maps[at.map] };
      await (alone ? alonePuzzle(job, at.side, run, at, quiet) : modelPuzzle(job, at.side, run, at, shown));
      await keepRun(job, at.side, run);
      /* As in a comparison, the clock runs on from puzzle to puzzle, but not while a backup is written. */
      const now = performance.now();
      const took = (now - t0) / 1000;
      t0 = now;
      job.spent += took;
      timePublic(job, at, took);
      const m = run.maps[at.map];
      if (!alone)
        paceIt(job, { took, asked: m.asked - (before.asked ?? 0), seconds: m.seconds - (before.seconds ?? 0) });
      await saveJobs();
      drawQueue();
      const saved = performance.now();
      await backUp();
      t0 += performance.now() - saved;
    }
    job.over = true;
  } finally {
    delete job.live;
  }
}
