/* ----- what the queue shows ----- */
/* What the finished jobs say about the next ones. A guess before a job has shown anything is worked out once, and again
   when another job has finished. */
let past = { of: -1, rows: [] };
let firsts = new Map();
function pastRows() {
  const over = jobs.filter(j => j.over && j.asks);
  if (past.of !== over.length) {
    past = { of: over.length, rows: [...over.flatMap(rowsOf), ...past0()] };
    firsts = new Map();
  }
  return past.rows;
}
/* Seconds a request and seconds of the rest for a job, from what it and the others showed of this computer. */
const paceNow = job => {
  const own = j => paceOf(j, j.kind === 'speed' ? [] : seenRuns(j));
  return secondsIn(job, job.kind === 'speed' ? null : own(job), jobs.filter(j => j !== job).map(own));
};
function costOf(job) {
  const rows = pastRows();
  const size = sizesOf(job);
  const own = seenRuns(job);
  const known = firsts.get(job.id) ?? firsts.set(job.id, new Map()).get(job.id);
  const first = (i, map, part) => {
    const k = `${i}|${map}|${part}`;
    if (!known.has(k)) known.set(k, expected(job, size, i, map, part, rows));
    return known.get(k);
  };
  return costsIn(job, size, own, paceNow(job), first);
}
const leftIn = job => {
  if (job.over) return { left: 0, loose: 0 };
  if (job.kind === 'public') return publicLeft(seenRuns(job), job, paceNow(job));
  if (job.kind !== 'speed') return secondsLeft(seenRuns(job), job, sizesOf(job), job.spent, costOf(job));
  const all = 4 * SPEED.length;
  const did = job.spent ? (job.rows?.length ?? 0) : 0;
  const left = Math.max(1, all - did) * (did ? job.spent / did : paceNow(job).request);
  return { left, loose: left * 0.3 };
};
let shownTime = null; // the time left on show
const HUES = ['var(--side1)', 'var(--side2)', 'var(--side3)'];
let shownJob = null;
let over1 = null;
function drawQueue() {
  const job = jobs.find(j => j.id === look1) ?? (inQueue() ? waiting() : null) ?? waiting() ?? jobs.at(-1);
  const each = new Map(jobs.map(j => [j, leftIn(j)]));
  const spent = jobs.reduce((n, j) => n + j.spent, 0);
  const now = waiting();
  shownJob = job;
  queueButton();
  shownTime = now ? steady(shownTime, together([...each.values()]), spent) : null;
  $('qleft').textContent = !jobs.length ? 'Nothing in the queue' : !now ? 'All done' : leftSay(shownTime.left);
  const when = s => {
    const end = new Date(Math.round((Date.now() + s * 1000) / 3e5) * 3e5);
    return (
      (end.toDateString() === new Date().toDateString() ? '' : end.toLocaleDateString([], { weekday: 'long' }) + ' ') +
      end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    );
  };
  const ends = now ? [when(shownTime.left), when(shownTime.late)] : [];
  $('qdone').textContent = now
    ? inQueue()
      ? ends[0] === ends[1]
        ? `Done at about ${ends[0]}`
        : `Done at about ${ends[0]}, likely by ${ends[1]}`
      : 'You can pause at any time, or close the page. It carries on from there.'
    : '';
  $('qfill').style.width = (shownTime ? (spent / (spent + shownTime.left || 1)) * 100 : jobs.length ? 100 : 0) + '%';
  $('qnote').textContent = queueNote;
  $('qlist').textContent = '';
  for (const j of jobs) {
    const li = make('li', j === job ? 'on' : '');
    const b = make('button', 'qjob');
    const begun = !j.over && j.spent > 0;
    b.setAttribute('aria-pressed', j === job);
    b.onclick = () => {
      look1 = look1 === j.id ? null : j.id;
      drawQueue();
    };
    b.append(
      make('span', '', j.ask),
      make('small', '', j.over ? saysOf(j) : j === now && inQueue() ? 'Running' : begun ? 'Paused' : 'Waiting')
    );
    li.append(
      make('span', 'qmark', j.over ? '✓' : j === now && inQueue() ? '●' : ''),
      b,
      make('span', 'soft', j.over ? clock(j.spent) : clock(tidy(each.get(j).left)))
    );
    const x = make('button', 'small', 'Remove');
    x.setAttribute('aria-label', `Remove “${j.ask}”`);
    x.disabled = j === now && inQueue();
    x.hidden = j.over || begun;
    x.onclick = () => {
      jobs = jobs.filter(o => o !== j);
      saveJobs();
      drawQueue();
    };
    li.append(x);
    $('qlist').append(li);
  }
  $('qask').textContent = job?.ask ?? 'Paste a plan to begin';
  $('qnums').textContent = '';
  const compares = job?.kind === 'compare';
  $('queue').classList.toggle('public', job?.kind === 'public');
  if (!compares) $('qmap').textContent = $('qstages').textContent = '';
  $('qchart').style.visibility = compares ? '' : 'hidden';
  // room for the numbers and curves only once a comparison is in the queue
  $('queue').classList.toggle('brief', !jobs.some(j => j.kind !== 'speed'));
  if (!job) {
    $('qnow').textContent = '';
    return;
  }
  if (job.kind === 'public') {
    drawPublic(job);
    if (guest) drawScores();
    return;
  }
  if (!compares) {
    const did = job.rows?.length ?? 0;
    $('qnow').textContent =
      job.says ??
      (did
        ? `${did} of ${4 * SPEED.length} requests timed. The last took ${(job.rows.at(-1).ms / 1000).toFixed(1)} seconds.`
        : 'Times 30 real requests, then tries a faster way and checks that it always gives the same answers.');
    return;
  }
  const got = seenRuns(job);
  const size = sizesOf(job);
  const c = compare(got, size);
  const tested = c.maps > 0;
  job.sides.forEach((s, i) => {
    const d = make('div');
    const dot = make('i');
    const last = got[i].maps.filter(m => m.first).at(-1);
    dot.style.background = HUES[i];
    const now = job.over ? null : testOf(last, size);
    const far = now && `${now.right === null ? '' : `${pct(now.right)} so far, `}${now.done} of ${now.of}`;
    const v = tested
      ? pct(c.sides[i].test)
      : now?.part === 'fresh'
        ? pct(shareOf(last.test))
        : now
          ? now.right === null
            ? '–'
            : pct(now.right)
          : last
            ? pct(shareOf(last.first.slice(-24)))
            : '–';
    d.append(
      dot,
      make('b', '', v),
      make('span', '', s.name),
      make(
        'small',
        '',
        tested
          ? `${pct(c.sides[i].fresh)} on new puzzles`
          : now?.part === 'fresh'
            ? `New puzzles: ${far}`
            : now
              ? `right in the test, ${now.done} of ${now.of}`
              : 'right on its latest tries'
      )
    );
    if (tested && !job.over && last)
      d.append(
        make(
          'small',
          '',
          `Map ${got[i].maps.indexOf(last) + 1}${now ? `, ${now.part === 'test' ? 'test' : 'new puzzles'}: ${far}` : `: ${pct(shareOf(last.first.slice(-24)))} on its latest tries`}`
        )
      );
    if (s.settings.fills === 'stuck') d.append(make('small', 'qcalls', callsSay(got[i], SETS[job.puzzles][1].length)));
    $('qnums').append(d);
  });
  $('qnow').textContent = verdictOf(job, c, job.over);
  drawStages(job, got, size);
  drawCurves(job, got, size.practice);
  if (guest) drawScores();
}
/* Where the map on show stands, and what each stage still takes. */
let stageShown = { key: '' };
function drawStages(job, got, size) {
  const { map: k, stages } = stagesOf(got, job, size, costOf(job));
  const now = job.over ? -1 : stages.findIndex(s => s.done < s.of);
  const key = `${job.id}|${k}|${now}`;
  if (stageShown.key !== key) stageShown = { key };
  if (now >= 0) stageShown.time = steady(stageShown.time, { left: stages[now].left, loose: 0 }, job.spent);
  $('qmap').textContent = job.over ? '' : `Map ${k} of ${job.maps}`;
  $('qstages').textContent = '';
  stages.forEach((s, i) => {
    const li = make('li', i === now ? 'on' : '');
    const done = job.over || i < now || now < 0;
    li.append(
      make('span', '', s.name),
      make(
        'small',
        '',
        done
          ? 'Done'
          : i === now
            ? `${s.done} of ${s.of}, ${leftSay(stageShown.time.left)
                .replace(/^[AU]/, x => x.toLowerCase())
                .replace(/ left$/, '')}`
            : `about ${clock(tidy(s.left)).replace('under a', 'a')}`
      )
    );
    $('qstages').append(li);
  });
}
const saysOf = job =>
  job.says ??
  (job.kind === 'public'
    ? publicVerdict(seenRuns(job), job, true)
    : verdictOf(job, compare(seenRuns(job), sizesOf(job)), true));
function drawCurves(job, got, length) {
  const svg = $('qchart');
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const L = 44;
  const R = 12;
  const top = 10;
  const base = H - 26;
  const X = n => L + ((n - 1) / (length - 1)) * (W - L - R);
  const Y = v => base - v * (base - top);
  const both = got.map(r => linesOf(r, length, job.over));
  const lines = both.map(b => b.now);
  const map = Math.max(...both.map(b => b.map));
  const faint = both.some(b => b.before.length);
  const rests = !job.over && got.every(r => testOf(r.maps.at(-1), sizesOf(job)));
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  [0, 0.5, 1].forEach(v => {
    svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }, svg);
    svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, svg, pct(v));
  });
  const n = over1 && Math.max(1, Math.min(length, Math.round(1 + ((over1 - L) / (W - L - R)) * (length - 1))));
  const every = Math.max(1, Math.floor(length / 400));
  svgEl(
    'text',
    { x: L, y: H - 6 },
    svg,
    n
      ? `After ${n} puzzles: ${job.sides.map((s, i) => `${s.name} ${lines[i][n - 1] === undefined ? '–' : pct(lines[i][n - 1])}`).join(', ')}`
      : rests
        ? W < 480
          ? 'Practice is finished'
          : 'Practice is finished, so the lines stand still while the maps are tested'
        : faint
          ? W < 480
            ? `Bright: map ${map}. Faint: before it`
            : `Bright: map ${map}, over its last 24 tries. Faint: ${map > 2 ? 'average of the maps' : 'the map'} before it`
          : 'Right in practice, over the last 24 tries'
  );
  if (!n) svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, `${length} puzzles`);
  const draw = (l, i, faint) => {
    const d = l
      .map((v, k) => (k % every && k < l.length - 1 ? '' : `${k ? 'L' : 'M'}${X(k + 1).toFixed(1)} ${Y(v).toFixed(1)}`))
      .join('');
    if (d) svgEl('path', { d, class: 'trace', style: `stroke:${HUES[i]}${faint ? ';opacity:.35' : ''}` }, svg);
  };
  both.forEach((b, i) => draw(b.before, i, true));
  lines.forEach((l, i) => draw(l, i));
  if (n) svgEl('line', { x1: X(n), x2: X(n), y1: top, y2: base, class: 'cross' }, svg);
}
for (const [on, f] of [
  ['pointermove', e => e.clientX - $('qchart').getBoundingClientRect().left],
  ['pointerleave', () => null]
])
  $('qchart').addEventListener(on, e => {
    over1 = f(e);
    if (shownJob?.kind === 'compare') drawCurves(shownJob, seenRuns(shownJob), sizesOf(shownJob).practice);
  });
