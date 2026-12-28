/* ---------- the learning graph while the queue's map is on show ----------
   It draws the maps the sides of a job are raising now, a line for each side, in the queue's colours: right answers,
   calls to the model and every kind of puzzle. run.now holds what that takes, for the newest map only: the puzzles it
   practised, in order, and the calls for each. */
/* The same measure as for a map of your own: the share right on the latest first try, over the puzzles tried so far. */
function pointsOf(run) {
  const right = run.maps.at(-1)?.first ?? '';
  const { ids = [], calls = [] } = run.now ?? {};
  const n = Math.min(ids.length, right.length);
  const every = Math.max(1, Math.ceil(n / 300));
  const last = {};
  const sum = {};
  const out = [];
  const add = (key, by, more) => {
    const s = (sum[key] ??= [0, 0]);
    s[0] += by;
    s[1] += more;
  };
  for (let i = 0; i < n; i++) {
    const id = ids[i];
    const was = last[id];
    const now = (last[id] = { r: +right[i], c: calls[i] ?? null });
    const more = was ? 0 : 1;
    for (const key of ['all', PUZZLE[id].family]) add(key, now.r - (was?.r ?? 0), more);
    if (now.c !== null) add('calls', now.c - (was?.c ?? 0), more);
    if (i === n - 1 || (i + 1) % every === 0)
      out.push({ n: i + 1, ...Object.fromEntries(Object.entries(sum).map(([k, [a, b]]) => [k, a / b])) });
  }
  return out;
}
/* How many different puzzles of each kind a side has tried so far. */
const triedOf = run => {
  const n = {};
  for (const id of new Set((run.now?.ids ?? []).slice(0, run.maps.at(-1)?.first.length ?? 0)))
    n[PUZZLE[id].family] = (n[PUZZLE[id].family] ?? 0) + 1;
  return n;
};
const helps = s => s.settings.fills === 'stuck';
const kindsOf = job => new Set(SETS[job.puzzles][1].map(p => p.family));
function drawQueueScores() {
  const job = shownJob?.kind === 'compare' ? shownJob : jobs.findLast(j => j.kind === 'compare' && j.spent > 0);
  const runs1 = job ? seenRuns(job) : [];
  const lines = runs1.map(pointsOf);
  const size = job && sizesOf(job);
  const end = Math.max(2, size?.practice ?? 2);
  const svg = $('chart');
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const L = 44;
  const R = 12;
  const top = 10;
  const base = H - 26;
  const X = n => L + ((n - 1) / (end - 1)) * (W - L - R);
  const side = i => `stroke:${HUES[i]}`;
  const draw1 = (key, to, x, y) =>
    lines.forEach((l, i) => {
      const d = trace(key, l, x, y);
      if (d) svgEl('path', { d, class: 'trace', style: side(i) }, to);
    });
  const each = (box, key, say) => {
    box.textContent = '';
    lines.forEach((l, i) => {
      const e = make('span', '', l.length && key in l.at(-1) ? say(l.at(-1)[key]) : '–');
      e.style.color = HUES[i];
      box.append(e, ' ');
    });
  };
  const tests = runs1.map(r => testOf(r.maps.at(-1), size));
  const slow =
    !job?.over && tests.length && tests.every(Boolean)
      ? tests.reduce((a, b) => ((a.part === b.part ? b.done < a.done : b.part === 'test') ? b : a))
      : null;
  $('scorenote').textContent = !job
    ? 'The queue is timing the model, so there is no learning to show.'
    : `The queue, map ${Math.max(1, ...runs1.map(r => r.maps.length))} of ${job.maps}${slow ? `: practice is finished, ${slow.done} of ${slow.of} ${slow.part === 'test' ? 'test' : 'new'} puzzles done` : `: right answers after ${Math.min(...lines.map(l => l.at(-1)?.n ?? 0)).toLocaleString('en')} of ${size.practice.toLocaleString('en')} practice puzzles`}`;
  $('cost').textContent = '';
  job?.sides.forEach((s, i) => {
    const dot = make('i', 'sideline');
    const l = lines[i].at(-1);
    dot.style.background = HUES[i];
    const e = make('span', 'sidename');
    e.append(dot, `${s.name} ${l ? pct(l.all) : '–'}`);
    $('cost').append(e);
  });
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  [0, 0.5, 1].forEach(v => {
    svgEl('line', { x1: L, x2: W - R, y1: base - v * (base - top), y2: base - v * (base - top), class: 'grid' }, svg);
    svgEl('text', { x: L - 8, y: base - v * (base - top) + 4, 'text-anchor': 'end' }, svg, pct(v));
  });
  svgEl('text', { x: L, y: H - 6 }, svg, 'Start');
  if (job)
    svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, `${size.practice.toLocaleString('en')} puzzles`);
  draw1('all', svg, X, v => base - v * (base - top));
  /* Room for the calls and for the kinds of every job in the queue, so the page keeps still when the next job starts. */
  const compares = jobs.filter(j => j.kind === 'compare');
  const strip = $('calls');
  $('callsbox').hidden = !compares.some(j => j.sides.some(helps));
  if (!$('callsbox').hidden) {
    const h = strip.clientHeight;
    const most = Math.max(1, Math.ceil(Math.max(0, ...lines.flat().map(p => p.calls ?? 0))));
    const y = v => h - 6 - (v / most) * (h - 16);
    strip.textContent = '';
    strip.setAttribute('viewBox', `0 0 ${W} ${h}`);
    [0, most].forEach(v => {
      svgEl('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }, strip);
      svgEl('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, strip, v);
    });
    draw1('calls', strip, X, y);
    each($('callsnow'), 'calls', v => v.toFixed(1));
  }
  const kinds = job ? kindsOf(job) : new Set();
  const most = Math.max(0, ...compares.map(j => kindsOf(j).size));
  const columns = getComputedStyle($('minis')).gridTemplateColumns.split(' ').length;
  $('minis').style.setProperty('--values', `${Math.max(1, lines.length) * 44}px`);
  $('minis').style.minHeight = `${Math.ceil(most / columns) * 32 - 4}px`;
  const tried = runs1.map(triedOf);
  for (const f in small) {
    small[f].row.hidden = !kinds.has(f);
    if (small[f].row.hidden) continue;
    const m = small[f].svg;
    const w = m.clientWidth;
    const h = m.clientHeight;
    m.textContent = '';
    m.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgEl('line', { x1: 0, x2: w, y1: h - 1, y2: h - 1, class: 'grid' }, m);
    draw1(
      f,
      m,
      n => 3 + ((n - 1) / (end - 1)) * (w - 6),
      v => h - 4 - v * (h - 8)
    );
    each(small[f].v, f, pct);
    const ends = lines.map(l => l.at(-1));
    const best = ends.every(e => e && f in e)
      ? winners(
          ends.map(e => e[f]),
          Math.min(...tried.map(t => t[f]))
        )
      : [];
    [...small[f].v.children].forEach((e, i) => e.classList.toggle('won', best.includes(i)));
  }
}
