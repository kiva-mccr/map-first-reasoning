/* ----- plans in, results out ----- */
$('qadd').onclick = async () => {
  try {
    const p = readPlan($('qplan').value, planRules);
    const was = jobs.length;
    if (p.replace) jobs = jobs.filter(j => j.over || j.spent > 0 || (j === waiting() && inQueue()));
    const gone = was - jobs.length;
    addJobs(p.jobs);
    await saveJobs();
    $('qplan').value = '';
    look1 = null;
    queueNote =
      `${p.jobs.length} ${p.jobs.length === 1 ? 'job' : 'jobs'} added.` +
      (gone ? ` ${gone} that had not started made way.` : '');
  } catch (e) {
    queueNote = e.message;
  }
  drawQueue();
};
const forClaude = () =>
  jobs.map(j => ({
    id: j.id,
    ask: j.ask,
    kind: j.kind,
    model: j.model,
    form: j.form,
    page: j.page,
    state: j.over ? 'done' : j.spent ? 'part done' : 'waiting',
    minutes: +(j.spent / 60).toFixed(1),
    rememberedExamples: j.kept && j.sides.some(s => s.settings.reading !== 'again'),
    troubles: j.troubles,
    ...(j.kind === 'speed'
      ? { result: j.result, says: j.says }
      : {
          puzzles: j.puzzles,
          maps: j.maps,
          passes: j.passes,
          each: j.each,
          hours: j.hours,
          verdict: j.spent ? saysOf(j) : undefined,
          sides: j.sides.map((s, i) => ({
            name: s.name,
            settings: s.settings,
            maps: seenRuns(j)[i].maps.map(m => ({ ...m, seconds: Math.round(m.seconds) }))
          }))
        })
  }));
$('qcopy').onclick = async () => {
  const text = `Map-First Reasoning queue results, version ${VERSION}, ${new Date().toLocaleString('en')}\n${navigator.userAgent}\n1 is right and 0 is wrong, one letter a puzzle.\n${JSON.stringify(forClaude())}`;
  try {
    await navigator.clipboard.writeText(text);
    queueNote = 'Copied. Paste it into your chat with Claude.';
  } catch {
    $('qplan').value = text;
    $('qplan').select();
    queueNote = 'The browser blocked copying. Copy the text in the box yourself.';
  }
  drawQueue();
};
/* What a saved queue holds: head, then the log, then the maps. */
function queueParts() {
  // as in a map's own file, so it can be loaded again with its memory
  const plain = map => JSON.parse(saveMap({ ...map, templates: TEMPLATES }));
  return {
    head: () => [
      { type: 'about', page: VERSION, saved: new Date().toISOString(), browser: navigator.userAgent },
      ...forClaude().map(j => ({ type: 'job', ...j })),
      ...jobs.filter(j => j.rows).map(j => ({ type: 'speed', job: j.id, rows: j.rows }))
    ],
    *maps() {
      for (const j of jobs)
        if (j.kind !== 'speed')
          for (const [i, s] of j.sides.entries()) {
            const { map } = seenRuns(j)[i];
            if (map) yield { type: 'map', job: j.id, side: s.name, map: plain(map) };
          }
    }
  };
}
async function queueRows() {
  const { head, maps } = queueParts();
  return [...head(), ...((await shelf.all('log')) ?? []), ...maps()];
}
$('qsave').onclick = async () => {
  await saveRows('thought-map-queue', await queueRows());
  queueNote = $('filenote').textContent;
  drawQueue();
};
$('queue').ontoggle = () => {
  if ($('queue').open) drawQueue();
};
async function openQueue() {
  try {
    await shelf.open();
    const was = await shelf.get('state', 'queue');
    if (was) {
      ({ jobs, keeps, place = 'chrome' } = was);
      for (const j of jobs)
        for (const i of j.sides?.keys() ?? []) {
          const r = await shelf.get('runs', keyOf(j, i));
          if (r) runs[keyOf(j, i)] = r;
        }
    }
  } catch (e) {
    console.error(e);
    queueNote = 'This browser will not keep the queue between visits.';
  }
  if (!jobs.length) {
    addJobs(readPlan(JSON.stringify(/*{{src/first-queue.json}}*/), planRules).jobs);
    await saveJobs();
  }
  drawQueue();
}
