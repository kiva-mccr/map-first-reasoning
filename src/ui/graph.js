/* ---------- the graph: a point after every puzzle ----------
   Each point is the share right over every puzzle's latest first try, so a hard puzzle that comes up often still counts
   once. A point is { n: puzzles run, tried: different puzzles tried, all: share right, and one share for each kind }. */
const FAMS = [...new Set([...PRACTICE, ...SHORT, ...THINKING.puzzles].map(p => p.family))];
const KEYS = ['all', ...FAMS];
const MOST = 600;
let stride = 1;
let points = [];
let hover = null; // points stand this many puzzles apart; it doubles when there are too many to draw
function addPoint() {
  const tried = practising.filter(p => p.id in latest);
  const s = { n: ++ran, tried: tried.length, all: average(tried.map(p => latest[p.id])) };
  const sums = {};
  for (const p of tried) {
    const f = (sums[p.family] ??= [0, 0]);
    f[0] += latest[p.id];
    f[1]++;
  }
  for (const f in sums) s[f] = sums[f][0] / sums[f][1];
  const asked = tried.filter(p => p.id in callsOf);
  // calls to the model in the latest go at each puzzle
  if (asked.length) s.calls = average(asked.map(p => callsOf[p.id]));
  const walked = tried.filter(p => p.id in stepsOf);
  if (walked.length) {
    s.steps = average(walked.map(p => stepsOf[p.id]));
    s.links = linksInUse(map);
  }
  // the newest point is always there, on the grid or not, and so is the last one before a change of puzzles
  if (scores.length > 1 && scores.at(-1).n % stride && scores.at(-1).n > spanFrom()) scores.pop();
  scores.push(s);
  if (scores.length > MOST) {
    stride *= 2;
    scores = scores.filter((x, i) => x.n % stride === 0 || i === scores.length - 1 || spans.some(s => s.at === x.n));
  }
  return s;
}
const svgEl = (tag, attrs, parent, text) => {
  const e = document.createElementNS(SVG, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};
const small = {};
for (const f of FAMS) {
  const row = make('div', 'mini');
  const svg = document.createElementNS(SVG, 'svg');
  const v = make('span', 'val');
  svg.setAttribute('aria-hidden', 'true');
  row.append(make('span', '', FAMILIES[f]), svg, v);
  $('minis').append(row);
  small[f] = { svg, v, row };
}
const trace = (key, list, X, Y) =>
  list
    .filter(p => key in p)
    .map((p, i) => `${i ? 'L' : 'M'}${X(p.n).toFixed(1)} ${Y(p[key]).toFixed(1)}`)
    .join('');
function drawScores() {
  const svg = $('chart');
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const L = 44;
  const R = 12;
  const top = 10;
  const base = H - 26;
  const total = practising.length;
  const end = Math.max(2, ran);
  if (guest) {
    points = [];
    drawQueueScores();
    return;
  }
  $('minis').style.minHeight = '';
  $('minis').style.removeProperty('--values');
  points = scores;
  if (hover !== null && hover >= points.length) hover = null;
  const parts = spansOf(points);
  const here = parts.at(-1);
  const p = hover === null ? here.at(-1) : points[hover];
  const many = p ? SETS[setAt(p)][1].length : total;
  const X = n => L + ((n - 1) / (end - 1)) * (W - L - R);
  const Y = v => base - v * (base - top);
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  [0, 0.5, 1].forEach(v => {
    svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }, svg);
    svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, svg, pct(v));
  });
  svgEl('text', { x: L, y: H - 6 }, svg, 'Start');
  // the puzzles changed here
  for (const s of spans.slice(1))
    svgEl('line', { x1: X(s.at + 0.5), x2: X(s.at + 0.5), y1: top, y2: base, class: 'turned' }, svg);
  if (points.length)
    svgEl(
      'text',
      { x: W - R, y: H - 6, 'text-anchor': 'end' },
      svg,
      `${ran.toLocaleString('en')} ${ran === 1 ? 'puzzle' : 'puzzles'}`
    );
  for (const part of parts) {
    const all = SETS[part.length ? setAt(part[0]) : setName][1].length;
    const full = part.findIndex(x => x.tried === all);
    // paler until every puzzle has had a try
    svgEl('path', { d: trace('all', full < 0 ? part : part.slice(0, full + 1), X, Y), class: 'trace early' }, svg);
    const settled = full < 0 ? [] : part.slice(full);
    const trend = smooth(settled, all);
    if (full >= 0)
      svgEl('path', { d: trace('all', settled, X, Y), class: 'trace' + (trend.length ? ' faint' : '') }, svg);
    if (trend.length) svgEl('path', { d: trace('all', trend, X, Y), class: 'trace trend' }, svg);
  }
  if (p) {
    if (hover !== null) svgEl('line', { x1: X(p.n), x2: X(p.n), y1: top, y2: base, class: 'cross' }, svg);
    svgEl('circle', { cx: X(p.n), cy: Y(p.all), r: 4.5, class: 'dot' }, svg);
  }
  $('scorenote').textContent = !p
    ? emptySays(total)
    : p.tried < many
      ? `${p.tried} of ${many} puzzles tried so far, ${pct(p.all)} of them right on the latest first try${setAt(p) === setName ? '' : `, on “${SETS[setAt(p)][0]}”`}`
      : `After ${p.n.toLocaleString('en')} puzzles: ${pct(p.all)} of the ${many} right on the latest first try${setAt(p) === setName ? '' : `, on “${SETS[setAt(p)][0]}”`}. ${hover === null ? trendWords(trendNow()) : ''}`;
  $('cost').textContent = [order === 'lessons' && lessonSays(map), costSays(p)].filter(Boolean).join(' ');
  const strip = $('calls');
  const shows = helping() || points.some(x => 'calls' in x);
  $('callsbox').hidden = !shows;
  if (shows) {
    const h = strip.clientHeight;
    const most = Math.max(1, Math.ceil(Math.max(0, ...points.map(x => x.calls ?? 0))));
    const y = v => h - 6 - (v / most) * (h - 16);
    strip.textContent = '';
    strip.setAttribute('viewBox', `0 0 ${W} ${h}`);
    [0, most].forEach(v => {
      svgEl('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }, strip);
      svgEl('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, strip, v);
    });
    svgEl('path', { d: parts.map(l => trace('calls', l, X, y)).join(''), class: 'trace' }, strip);
    if (p && 'calls' in p) {
      if (hover !== null) svgEl('line', { x1: X(p.n), x2: X(p.n), y1: 0, y2: h, class: 'cross' }, strip);
      svgEl('circle', { cx: X(p.n), cy: y(p.calls), r: 4, class: 'dot' }, strip);
    }
    $('callsnow').textContent = p && 'calls' in p ? p.calls.toFixed(1) : '–';
  }
  const kinds = new Set(practising.map(x => x.family));
  for (const f in small) {
    small[f].row.hidden = !kinds.has(f);
    if (small[f].row.hidden) continue;
    const m = small[f].svg;
    const w = m.clientWidth;
    const h = m.clientHeight;
    const x = n => 3 + ((n - 1) / (end - 1)) * (w - 6);
    const y = v => h - 4 - v * (h - 8);
    const has = p && f in p;
    m.textContent = '';
    m.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgEl('line', { x1: 0, x2: w, y1: h - 1, y2: h - 1, class: 'grid' }, m);
    if (points.length) svgEl('path', { d: parts.map(l => trace(f, l, x, y)).join(''), class: 'trace' }, m);
    if (has) svgEl('circle', { cx: x(p.n), cy: y(p[f]), r: 3, class: 'dot' }, m);
    small[f].v.textContent = has ? pct(p[f]) : '–';
  }
}
/* The lines about joined concepts and lessons set aside. In a queue each stays on the first side that has its switch
   on, whichever side is thinking. */
function drawConcepts() {
  const line = (box, id, to, say) => {
    const i = guest ? (shownJob?.sides?.findIndex(s => s.settings[id] === to) ?? -1) : -1;
    const on = guest ? i >= 0 : helping() && SET[id] === to;
    const mem = guest ? on && seenRuns(shownJob)[i].map?.memory : map.memory;
    $(box).hidden = !on;
    if (on) $(box).textContent = say(mem);
  };
  line('concepts', 'kin', 'on', mem => conceptsSay(mem?.links ? MEM.unified(mem).pairs : []));
  line('asideline', 'idle', 'aside', mem => asideSay([...(mem?.patterns?.values() ?? [])]));
}
$('chart').addEventListener('pointermove', e => {
  if (!points.length) return;
  const r = $('chart').getBoundingClientRect();
  const n = 1 + ((e.clientX - r.left - 44) / (r.width - 56)) * (Math.max(2, ran) - 1);
  hover = points.reduce((best, p, i) => (Math.abs(p.n - n) < Math.abs(points[best].n - n) ? i : best), 0);
  drawScores();
});
$('chart').addEventListener('pointerleave', () => {
  hover = null;
  drawScores();
});

function drawName() {
  const by = Object.entries(map.raisedWith)
    .sort((a, b) => b[1] - a[1])
    .map(([m, n]) => `${n.toLocaleString('en')} with ${nameOf(m)}`);
  $('mapname').textContent =
    `${guest ? 'The queue’s map' : 'Map'} ${map.seed}, ${seenBy(map).toLocaleString('en')} ${seenBy(map) === 1 ? 'puzzle' : 'puzzles'} seen` +
    (map.doing ? `. Now ${map.doing}` : by.length ? ` (${by.join(', ')})` : '');
}
/* The line that says the map made a puzzle up. Its place is kept for as long as the switch is on, so nothing jumps. */
const madeLine = make('p', 'soft');
madeLine.id = 'madeup';
$('asked').after(madeLine);
function drawMade() {
  madeLine.hidden = !(guest ? shownJob?.sides?.some(s => s.settings.dream === 'on') : helping() && SET.dream === 'on');
  madeLine.textContent = th.puzzle.from ? 'Made up by the map, from two puzzles it solved.' : '\u00a0';
}
