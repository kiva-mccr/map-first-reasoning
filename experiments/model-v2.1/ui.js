(async () => {
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SVG = 'http://www.w3.org/2000/svg';

/* Where each template sits on the map, as % across and row down. */
const SPOT = { start: [50, 0], goal: [17, 1], event: [50, 1], split: [83, 1], need: [17, 2], runs: [50, 2], catches: [83, 2], follows: [17, 3], check: [83, 3], answer: [50, 4], similar: [17, 5], use: [83, 5] };
let seed = 1, map, th, scores, latest, seenHop, picked = null, lit = null;
let engine = null, modelId = null, job = 0, running = null, sinceDraw = 0;   // job goes up whenever a run is stopped

/* ---------- running ---------- */
const nameOf = id => MODELS.find(m => m[0] === id)?.[1].split(',')[0] ?? id;
const live = () => { const mine = job; return asModel(engine, modelId, () => mine === job); };
function open(p) { th = startThread(p); th.from = performance.now(); seenHop = null; lit = null; $('puzzle').value = p.id; }
const nextPuzzle = () => open(nextPick(map, PUZZLES, $('practice').value));
/* Learn from a finished thought, keep it for the graph, and write it to this browser's log. */
async function finish(model) {
  if (!th.done || th.learned) return;
  th.learned = learn(map, th); noteTry(map, th, modelId); map.puzzlesSeen++;
  latest[th.puzzle.id] = isRight(th) ? 1 : 0;
  if (++sinceDraw >= PUZZLES.length && Object.keys(latest).length === PUZZLES.length) { sinceDraw = 0; const s = { all: average(PUZZLES.map(p => latest[p.id])) }; for (const f in FAMILIES) s[f] = average(only(f).map(p => latest[p.id])); scores.push(s); }
  await store.put('log', { type: 'puzzle', at: new Date().toISOString(), map: map.seed, seen: map.puzzlesSeen, model: modelId, practice: $('practice').value, id: th.puzzle.id, family: th.puzzle.family, right: isRight(th), answer: th.answer, wanted: th.puzzle.answer, seconds: +((performance.now() - th.from) / 1000).toFixed(1), asked: model.asked, remembered: model.known, steps: th.hops.map(h => ({ step: h.link.split('>')[1], sentence: th.lines[h.line - 1].sentence, copied: th.lines[h.line - 1].fillers.map(f => f.line), used: restedOn(th).has(h.line), choices: h.options.map(o => [o.id, +o.strength.toFixed(3), +o.score.toFixed(3)]) })) });
  if (performance.now() - savedAt > 3000) await keepState();
}
let savedAt = 0;
const keepState = () => { savedAt = performance.now(); return store.put('state', { map: saveMap(map), scores, latest, practice: $('practice').value }, 'mine'); };
function reset() { map = newMap(seed); scores = []; latest = {}; sinceDraw = 0; open(PUZZLES[0]); }
/* Runs work(model) with the buttons set for it. Anything that goes wrong is said on the page, and what was learned so far is kept. */
async function during(name, work) {
  if (!engine) return; if (running) { const same = running === name; halt(); if (same) return; await idle; }
  const mine = ++job; running = name; buttons(); let free; idle = new Promise(ok => { free = ok; });
  try { await work(live()); }
  catch (e) { if (!(e instanceof Stopped)) { say(`The model stopped: ${e?.message ?? e}. Your map is kept. Press “Load model” to go on.`); engine = null; } }
  if (mine === job) job++; await keepState(); running = null; free(); buttons(); draw();
}
let idle = Promise.resolve();
const halt = () => { job++; };
function buttons() {
  for (const id of ['step', 'one', 'keep', 'runtests']) $(id).disabled = !engine || (!!running && running !== id);
  $('one').textContent = running === 'one' ? 'Stop' : 'Run one puzzle'; $('keep').textContent = running === 'keep' ? 'Stop' : 'Keep running'; $('runtests').textContent = running === 'runtests' ? 'Stop the tests' : 'Run the tests';
  for (const id of ['puzzle', 'reset', 'load', 'loadmodel', 'model']) $(id).disabled = !!running;
  document.body.classList.toggle('running', running === 'keep');
}
async function runOne(model, show) { if (th.done) nextPuzzle(); while (!th.done) { if (show) draw(); await hop(map, th, model); } seenHop = null; lit = null; await finish(model); }

/* ---------- thread view ---------- */
function drawThread() {
  const box = $('thread'); box.textContent = '';
  const rested = th.done ? restedOn(th) : null;
  th.lines.forEach(l => {
    const li = make('li', l.template ? 'thought' : 'given'); li.id = 'line' + l.n;
    if (lit && lit.line === l.n) li.classList.add('source');
    if (rested && l.template && !rested.has(l.n)) li.classList.add('idle');
    li.append(make('span', 'num', l.n));
    const body = make('div'), p = make('p');
    if (l.template) {
      const b = make('button', 'tag', T[l.template].name); b.title = 'Show this choice on the map';
      const h = th.hops.findIndex(x => x.line === l.n);
      b.setAttribute('aria-pressed', seenHop === h);
      b.onclick = () => { seenHop = seenHop === h ? null : h; picked = null; draw(); };
      body.append(b);
      T[l.template].text.split(/(\[[^\]]+\])/).forEach(part => {
        const m = /^\[(.+)\]$/.exec(part);
        if (!m) { p.append(part); return; }
        const f = l.fillers.find(x => x.blank === m[1]), key = l.n + ':' + l.fillers.indexOf(f) + ':' + p.childNodes.length;
        const w = make('button', f.line === null ? 'fill open' : 'fill', f.words);
        w.title = f.line === null ? 'Supplied by the model' : 'Copied from line ' + f.line;
        w.setAttribute('aria-pressed', !!lit && lit.key === key);
        w.onclick = () => { lit = lit && lit.key === key ? null : { key, line: f.line, text: f.line === null ? `“${f.words}” was supplied by the model. It was not copied from the thread.` : `“${f.words}” was copied from line ${f.line}.` }; draw(); };
        p.append(w);
      });
    } else {
      const s = l.sentence, src = lit && lit.line === l.n; p.textContent = s; if (src) p.className = 'lit';
    }
    body.append(p); li.append(body); box.append(li);
  });
  const v = $('verdict'); v.className = '';
  if (lit) v.textContent = lit.text;
  else if (!th.done) v.textContent = th.hops.length ? '' : 'Nothing has been thought yet. Step to take the first hop.';
  else if (th.answer === null) { v.className = 'wrong'; v.textContent = 'No answer. The map ran out of steps, so nothing could be traced and no link was credited or blamed.'; }
  else {
    const n = Object.keys(th.learned.changes).length, idle = th.hops.filter(h => !rested.has(h.line)).length;
    v.className = th.learned.right ? 'right' : 'wrong';
    v.textContent = (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) + `The ${n} ${n === 1 ? 'link' : 'links'} the answer rested on got ${th.learned.right ? 'stronger' : 'weaker'}.` + (idle ? ` ${idle} faded ${idle === 1 ? 'hop was' : 'hops were'} not used by the answer, so ${idle === 1 ? 'it earns' : 'they earn'} nothing.` : '');
  }
}

/* ---------- web view ---------- */
const nodes = {};
for (const id in SPOT) {
  const b = make('button', 'node'); b.style.left = SPOT[id][0] + '%'; b.dataset.id = id;
  if (id === 'start') b.append('The question');
  else T[id].text.split(/(\[[^\]]+\])/).forEach(p => { const m = /^\[(.+)\]$/.exec(p); b.append(m ? make('i', '', m[1]) : p); });
  if (T[id]?.kind === 'knowledge') b.classList.add('known');
  if (ASLEEP.includes(id)) { b.classList.add('asleep'); b.title = 'Asleep until version 4, when there are past cases to compare'; }
  b.append(make('span', 'score'));
  b.onclick = () => { picked = picked === id ? null : id; draw(); };
  $('nodes').append(b); nodes[id] = b;
}
function shown() {                                   // the choice being looked at: a past hop, or the one about to be made
  const h = seenHop ?? (th.done ? th.hops.length - 1 : null);
  if (h !== null && th.hops[h]) return { opts: th.hops[h].options, chosen: th.hops[h].options[0].id, from: th.hops[h].link.split('>')[0], upto: h };
  return { opts: options(map, th), chosen: null, from: th.last, upto: th.hops.length };
}
const swayText = s => s.length ? ` Question ${s.length > 1 ? 'words' : 'word'} that favoured it: ${s.slice(0, 2).map(x => `“${x.word}”`).join(' and ')}.` : '';
const heldText = o => { const h = o.filter(x => x.missed > 0).sort((a, b) => b.missed - a.missed)[0]; return h ? ` Held back on this question: “${T[h.id].name}”, wrong ${h.missed === 1 ? 'last time' : h.missed + ' times in a row'}.` : ''; };
function drawMap() {
  const now = shown(), used = new Set(['start']), path = new Set();
  th.hops.slice(0, now.upto + (now.chosen ? 1 : 0)).forEach(h => { path.add(h.link); used.add(h.link.split('>')[1]); });
  for (const id in nodes) {
    const n = nodes[id], o = now.opts.find(x => x.id === id);
    n.classList.toggle('used', used.has(id)); n.classList.toggle('chosen', (now.chosen ?? th.last) === id && id !== 'start');
    n.classList.toggle('eligible', !!o && now.chosen !== id); n.setAttribute('aria-pressed', picked === id);
    n.lastChild.textContent = o ? o.score.toFixed(2) : '';
  }
  const box = $('web'), W = box.clientWidth, svg = $('links'); if (!W) return;
  const rows = [0, 1, 2, 3, 4, 5].map(r => Math.max(...Object.keys(SPOT).filter(i => SPOT[i][1] === r).map(i => nodes[i].offsetHeight)));
  let y = 12; const mid = rows.map(h => { const m = y + h / 2; y += h + 46; return m; });
  box.style.height = y - 34 + 'px';
  const at = {};
  for (const id in SPOT) { nodes[id].style.top = mid[SPOT[id][1]] + 'px'; at[id] = { x: SPOT[id][0] / 100 * W, y: mid[SPOT[id][1]], w: nodes[id].offsetWidth / 2 + 3, h: nodes[id].offsetHeight / 2 + 3 }; }
  svg.setAttribute('viewBox', `0 0 ${W} ${y - 34}`);
  const edge = (n, cx, cy) => { const dx = cx - n.x, dy = cy - n.y, k = Math.min(n.w / (Math.abs(dx) || 1e-6), n.h / (Math.abs(dy) || 1e-6), 1); return [n.x + dx * k, n.y + dy * k]; };
  svg.querySelectorAll('path.link').forEach(p => p.remove());
  const list = LINK_IDS.map(id => map.links[id]).filter(l => !l.cut).sort((a, b) => path.has(a.from + '>' + a.to) - path.has(b.from + '>' + b.to));
  for (const l of list) {
    const id = l.from + '>' + l.to, a = at[l.from], b = at[l.to], on = path.has(id), mine = picked === l.from; let d;
    if (l.from === l.to) { if (l.from !== 'event' || !(on || mine)) continue; d = `M${a.x + a.w - 14} ${a.y - a.h} c 0 -22 34 -22 22 ${a.h * .8}`; }
    else {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), bend = Math.min(46, len * .16), cx = (a.x + b.x) / 2 - dy / len * bend, cy = (a.y + b.y) / 2 + dx / len * bend;
      const [x1, y1] = edge(a, cx, cy), [x2, y2] = edge(b, cx, cy); d = `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`;
    }
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d); p.setAttribute('class', 'link' + (on ? ' on' : mine ? ' mine' : ''));
    p.style.strokeWidth = .5 + linkPull(l) * 6; p.style.opacity = on || mine ? 1 : picked ? .05 : Math.max(.05, linkPull(l) * .85 - .1);
    if (on || linkPull(l) > .45 || mine) p.setAttribute('marker-end', `url(#${on ? 'tipOn' : mine ? 'tipMine' : 'tip'})`);
    svg.append(p);
  }
  $('mapnote').textContent = now.chosen
    ? `Hop ${now.upto + 1}: “${T[now.chosen].name}” ${now.opts.length > 1 ? `scored highest of ${now.opts.length}` : 'was the only step possible'}.` + swayText(th.hops[now.upto].sway)
    : now.opts.length ? `Next: ${now.opts.length} ${now.opts.length === 1 ? 'step is' : 'steps are'} possible from here. The highest score goes next.` : 'No step is possible from here.';
  const again = now.chosen ? th.hops[now.upto].repeats : []; $('mapnote').textContent += heldText(now.opts) + (again.length ? ` Dropped because it said nothing new: ${again.map(i => `“${T[i].name}”`).join(', ')}.` : '');
}
function drawPicked() {
  const box = $('picked'); box.textContent = ''; box.hidden = !picked; if (!picked) return;
  const t = T[picked];
  box.append(make('h3', '', t ? t.name : 'The question'));
  if (t) {
    const a = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w, need = t.needs.map(n => a(Array.isArray(n) ? n.join(' or ') : n));
    const list = need[0] === need[1] ? 'two facts' : need.join(' and ');
    box.append(make('p', '', `${cap(t.kind)} template. Needs ${list}${t.triggers.length ? `, with the word ${t.triggers.map(x => `“${x}”`).join(' or ')}` : ''}. Makes ${a(t.makes)}.`));
  }
  const calls = picked === 'start' || ASLEEP.includes(picked) ? [] : Object.entries(map.words).filter(([k]) => k.endsWith('>' + picked)).map(([k]) => [k.split('>')[0], wordPull(map, k)]).sort((x, y) => y[1] - x[1]).slice(0, 5);
  if (calls.length) {
    const ul = make('ul', 'calls');
    calls.forEach(([w, v]) => { const li = make('li'), bar = make('span', 'bar'), i = make('i'); i.style.width = v * 100 + '%'; bar.append(i); li.append(make('span', 'to', w), bar, make('span', 'val', v.toFixed(2))); ul.append(li); });
    box.append(make('p', '', 'Question words that call for it most:'), ul);
  }
  if (ASLEEP.includes(picked)) { box.append(make('p', '', 'Asleep until version 4, when there are past cases to compare.')); return; }
  const out = LINK_IDS.map(i => map.links[i]).filter(l => l.from === picked).sort((a, b) => linkPull(b) - linkPull(a));
  if (!out.length) { box.append(make('p', '', 'The thought ends here, so nothing follows it.')); return; }
  const ul = make('ul');
  out.forEach(l => {
    const li = make('li', l.cut ? 'cut' : ''), bar = make('span', 'bar'), i = make('i'); i.style.width = linkPull(l) * 100 + '%'; bar.append(i);
    const b = make('button', 'small', l.cut ? 'Restore' : 'Cut'); b.setAttribute('aria-label', `${l.cut ? 'Restore' : 'Cut'} the link to ${T[l.to].name}`);
    b.onclick = () => { if (l.cut) delete l.cut; else l.cut = true; draw(); };
    li.append(make('span', 'to', T[l.to].name), bar, make('span', 'val', linkPull(l).toFixed(2)), make('span', 'wins', `${l.wins} right of ${l.uses}`), b); ul.append(li);
  });
  box.append(make('p', '', 'What tends to follow it, strongest first:'), ul);
}
/* ---------- the graph: right answers in each run of all puzzles ---------- */
const KEYS = ['all', ...Object.keys(FAMILIES)];
const svgEl = (tag, attrs, parent, text) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.append(e); return e; };
const small = {};
for (const f in FAMILIES) {
  const row = make('div', 'mini'), svg = document.createElementNS(SVG, 'svg'), v = make('span', 'val'); svg.setAttribute('aria-hidden', 'true');
  row.append(make('span', '', FAMILIES[f]), svg, v); $('minis').append(row); small[f] = { svg, v };
}
let points = [], hover = null;
/* At most one point for every 3 pixels. Longer runs are averaged into even groups. */
function grouped(width) {
  const size = Math.max(1, Math.ceil(scores.length / Math.max(20, width / 3))), out = [];
  for (let i = 0; i < scores.length; i += size) { const g = scores.slice(i, i + size), p = { from: i + 1, to: i + g.length }; KEYS.forEach(k => { p[k] = average(g.map(s => s[k])); }); out.push(p); }
  return out;
}
const trace = (key, X, Y) => points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[key]).toFixed(1)}`).join('');
function drawScores() {
  $('graph').hidden = !scores.length; if (!scores.length) return;
  const svg = $('chart'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const L = 44, R = 12, top = 10, base = H - 26;
  points = grouped(W - L - R); if (hover !== null && hover >= points.length) hover = null;
  const at = hover ?? points.length - 1, p = points[at];
  const X = i => L + (points.length < 2 ? 0 : i / (points.length - 1) * (W - L - R)), Y = v => base - v * (base - top);
  svg.textContent = ''; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  [0, .5, 1].forEach(v => { svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }, svg); svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, svg, pct(v)); });
  svgEl('text', { x: L, y: H - 6 }, svg, 'Start');
  if (points.length > 1) svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, (scores.length * PUZZLES.length).toLocaleString('en') + ' puzzles');
  svgEl('path', { d: trace('all', X, Y), class: 'trace' }, svg);
  if (hover !== null) svgEl('line', { x1: X(at), x2: X(at), y1: top, y2: base, class: 'cross' }, svg);
  svgEl('circle', { cx: X(at), cy: Y(p.all), r: 4.5, class: 'dot' }, svg);
  $('scorenote').textContent = `After ${(p.to * PUZZLES.length).toLocaleString('en')} puzzles: ${pct(p.all)} of the ${PUZZLES.length} puzzles right on their latest try`;
  for (const f in small) {
    const m = small[f].svg, w = m.clientWidth, h = m.clientHeight, x = i => 3 + (points.length < 2 ? 0 : i / (points.length - 1) * (w - 6)), y = v => h - 4 - v * (h - 8);
    m.textContent = ''; m.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgEl('line', { x1: 0, x2: w, y1: h - 1, y2: h - 1, class: 'grid' }, m);
    svgEl('path', { d: trace(f, x, y), class: 'trace' }, m); svgEl('circle', { cx: x(at), cy: y(p[f]), r: 3, class: 'dot' }, m);
    small[f].v.textContent = pct(p[f]);
  }
}
$('chart').addEventListener('pointermove', e => { const r = $('chart').getBoundingClientRect(), n = points.length - 1; hover = Math.max(0, Math.min(n, Math.round((e.clientX - r.left - 44) / (r.width - 56) * n))); drawScores(); });
$('chart').addEventListener('pointerleave', () => { hover = null; drawScores(); });

function drawName() { const by = Object.entries(map.raisedWith).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${n.toLocaleString('en')} with ${nameOf(m)}`); $('mapname').textContent = `Map ${map.seed}, ${map.puzzlesSeen.toLocaleString('en')} ${map.puzzlesSeen === 1 ? 'puzzle' : 'puzzles'} seen` + (by.length ? ` (${by.join(', ')})` : ''); }
function draw() {
  drawThread(); drawMap(); drawPicked(); drawScores();
  drawName();
  $('step').textContent = th.done ? 'Next puzzle' : 'Step';
}

/* ---------- controls ---------- */
for (const f in FAMILIES) {
  const g = make('optgroup'); g.label = FAMILIES[f];
  PUZZLES.filter(p => p.family === f).forEach(p => { const o = make('option', '', p.story.map(s => s[0]).join(' ') + ' ' + p.ask); o.value = p.id; g.append(o); });
  $('puzzle').append(g);
}
const say = t => { $('filenote').textContent = t; };
$('puzzle').onchange = e => { open(PUZZLES.find(p => p.id === e.target.value)); draw(); };
$('practice').onchange = keepState;
$('step').onclick = () => during('step', async model => { if (th.done) { nextPuzzle(); return; } $('mapnote').textContent = 'The model is filling the blanks.'; await hop(map, th, model); seenHop = null; lit = null; await finish(model); });
$('one').onclick = () => during('one', model => runOne(model, true));
$('keep').onclick = () => during('keep', async model => {
  let awake = null; const hold = async () => { try { awake = await navigator.wakeLock?.request('screen'); } catch { /* the browser may refuse, and the run goes on */ } }, back = () => { if (!document.hidden) hold(); };
  await hold(); document.addEventListener('visibilitychange', back);
  let drawn = 0; const start = map.puzzlesSeen;
  try { for (;;) { await runOne(model, false); if (performance.now() - drawn > 250) { drawn = performance.now(); draw(); say(`${(map.puzzlesSeen - start).toLocaleString('en')} puzzles this run. The model wrote ${model.asked.toLocaleString('en')} steps${model.asked ? `, ${(model.seconds / model.asked).toFixed(1)} seconds each` : ''}, and ${model.known.toLocaleString('en')} were remembered. Everything is being saved.`); await pause(); } } }
  finally { document.removeEventListener('visibilitychange', back); awake?.release().catch(() => {}); }
});
$('reset').onclick = async () => { seed = map.seed + 1; picked = null; reset(); await keepState(); say(''); draw(); };
let downloads = null;
if (window.claude?.use) window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
async function saveFile(filename, data, type) {
  try {
    if (downloads) await downloads.save({ filename, data });
    else { const a = make('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
    say(`Saved as ${filename}.`);
  } catch { say('The file was not saved.'); }
}
$('save').onclick = () => saveFile(`thought-map-${map.seed}-after-${map.puzzlesSeen}.json`, saveMap(map), 'application/json');
/* One line of JSON per puzzle or test, with the map as the last line. */
$('data').onclick = async () => {
  const log = await store.all('log') ?? [], about = { type: 'about', page: VERSION, saved: new Date().toISOString(), browser: navigator.userAgent, puzzles: PUZZLES.length, entries: log.length };
  await saveFile(`thought-map-data-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jsonl`, [about, ...log, { type: 'map', map: JSON.parse(saveMap(map)) }].map(x => JSON.stringify(x)).join('\n') + '\n', 'application/x-ndjson');
};
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const loaded = loadMap(await f.text()); map = loaded; scores = []; latest = {}; sinceDraw = 0; picked = null; open(PUZZLES[0]); await keepState(); say(`Loaded ${f.name}.`); draw(); } catch (err) { say(err.message); }
};

/* ---------- tests ---------- */
const rows = {};
TESTS.forEach(t => {
  const li = make('li'), head = make('div', 'thead'), res = make('p', 'says'), bars = make('div', 'bars'), mark = make('strong', 'mark', 'Not run');
  head.append(make('h3', '', t.name), mark); li.append(head, make('p', 'how', t.how + ' ' + t.mark), res, bars); $('testlist').append(li); rows[t.id] = { li, mark, res, bars };
});
const results = {};
async function runTests(model) {
  const start = performance.now(), took = () => { const m = Math.round((performance.now() - start) / 60000); return m < 1 ? 'under a minute' : `${m} ${m === 1 ? 'minute' : 'minutes'}`; };
  for (const t of TESTS) { const r = rows[t.id]; r.li.className = ''; r.mark.textContent = 'Waiting'; r.res.textContent = ''; r.bars.textContent = ''; delete results[t.id]; }
  try {
    for (const t of TESTS) {
      const r = rows[t.id]; r.mark.textContent = 'Running'; let last = 0;
      const note = text => { if (performance.now() - last > 200) { last = performance.now(); $('testsum').textContent = `${t.name}: ${text}. ${took()} so far. You can stop and start again, because finished steps are remembered.`; } };
      let out; try { out = await t.run(model, note); } catch (e) { if (e instanceof Stopped || !(e instanceof TypeError || e instanceof ReferenceError)) throw e; out = { pass: false, says: 'The test itself broke: ' + e.message }; }
      results[t.id] = { ...out, model: modelId }; await store.put('log', { type: 'test', at: new Date().toISOString(), model: modelId, test: t.id, ...out });
      r.li.className = out.pass === null ? '' : out.pass ? 'pass' : 'fail'; r.mark.textContent = out.pass === null ? 'Recorded' : out.pass ? 'Pass' : 'Fail'; r.res.textContent = out.says;
      (out.bars || []).forEach(([name, v]) => { const d = make('div', 'hbar'), b = make('span', 'bar'), i = make('i'); i.style.width = v * 100 + '%'; b.append(i); d.append(make('span', '', name), b, make('span', 'val', pct(v))); r.bars.append(d); });
    }
    const marked = TESTS.filter(t => results[t.id].pass !== null), failed = marked.filter(t => !results[t.id].pass);
    $('testsum').textContent = (failed.length ? `${marked.length - failed.length} of ${marked.length} pass. Failed: ${failed.map(t => t.name).join(', ')}.` : `All ${marked.length} pass.`) + ` Run with ${nameOf(modelId)} in ${took()}.`;
  } catch (e) { for (const t of TESTS) if (!results[t.id]) rows[t.id].mark.textContent = 'Not run'; $('testsum').textContent = 'Stopped. Start again and it picks up from what is remembered.'; throw e; }
}
$('runtests').onclick = () => during('runtests', runTests);

/* ---------- results as text, to paste to Claude ---------- */
function report() {
  const out = [`Thought-map version ${VERSION} results, ${new Date().toLocaleString('en')}`, `Browser: ${navigator.userAgent}`, `Model: ${modelId ?? 'none loaded'}`, '', 'Tests'];
  TESTS.forEach(t => { const r = results[t.id]; out.push(r ? `${r.pass === null ? 'RECORDED' : r.pass ? 'PASS' : 'FAIL'} ${t.name}: ${r.says}${(r.bars || []).map(([n, v]) => ` ${n} ${pct(v)}.`).join('')}` : `NOT RUN ${t.name}`); });
  out.push('', `My map: map ${map.seed}, ${map.puzzlesSeen} puzzles seen, raised with ${JSON.stringify(map.raisedWith)}`);
  if (scores.length) {
    const size = Math.max(1, Math.ceil(scores.length / 12));
    out.push(`Right on the latest try, one row for every ${PUZZLES.length * size} puzzles: ` + KEYS.map(k => k === 'all' ? 'all puzzles' : FAMILIES[k]).join(' / '));
    for (let i = 0; i < scores.length; i += size) { const g = scores.slice(i, i + size); out.push(`${i + 1}${g.length > 1 ? '-' + (i + g.length) : ''}: ${KEYS.map(k => pct(average(g.map(s => s[k])))).join(' / ')}`); }
  }
  const cuts = LINK_IDS.filter(i => map.links[i].cut); if (cuts.length) out.push('Links cut: ' + cuts.join(', '));
  return out.join('\n');
}
$('copy').onclick = async () => {
  const text = report(), box = $('copytext');
  try { await navigator.clipboard.writeText(text); box.hidden = true; $('copynote').textContent = 'Copied. Paste it into your chat with Claude.'; }
  catch { box.hidden = false; box.value = text; box.focus(); box.select(); $('copynote').textContent = 'The browser blocked copying. Select the text below and copy it yourself.'; }
};

/* ---------- the model ---------- */
MODELS.forEach(([id, name]) => $('model').append(new Option(name, id)));
const HOME = location.protocol === 'file:' || ['127.0.0.1', 'localhost'].includes(location.hostname), FRAMED = window.top !== window.self;
const trouble = t => { $('trouble').hidden = !t; $('trouble').textContent = t; };
let small16 = false;
async function look() {
  if (FRAMED || !HOME) trouble('This page is open inside a preview, which blocks the model download. Save the file, then open the saved file in Chrome.');
  const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!gpu) { trouble('This browser offers no graphics chip the model can use. Open the saved file in Chrome.'); return; }
  small16 = gpu.features.has('shader-f16'); $('loadmodel').disabled = false;
}
$('loadmodel').onclick = async () => {
  const base = $('model').value; $('loadmodel').disabled = $('model').disabled = true; trouble(''); $('loadbar').hidden = false;
  try {
    if (engine) { const old = engine; engine = null; buttons(); await old.unload(); }
    engine = await window.makeEngine(`${base}-q4f${small16 ? '16' : '32'}_1-MLC`, p => { $('loadfill').style.width = Math.round(p.progress * 100) + '%'; $('modelnote').textContent = p.text; });
    modelId = base; $('modelnote').textContent = `${nameOf(base)} is loaded. The map is the same whichever model you load.`;
  } catch (e) { engine = null; trouble(`The model did not load. ${e?.message ?? e}. Check the connection, and that nothing blocks huggingface.co or raw.githubusercontent.com.`); $('modelnote').textContent = ''; }
  $('loadbar').hidden = true; $('loadmodel').disabled = $('model').disabled = false; buttons(); draw();
};
window.__state = () => ({ map, th, scores, running, engine: !!engine });
try { await store.open(); navigator.storage?.persist?.().catch(() => {}); } catch { say('This browser will not keep data between visits. Save the map and the data before you close the page.'); }
reset();
try { const kept = await store.get('state', 'mine'); if (kept) { map = loadMap(kept.map); scores = kept.scores ?? []; latest = kept.latest ?? {}; $('practice').value = kept.practice ?? 'worst'; nextPuzzle(); say('Your map from last time is back.'); } } catch { /* an unreadable map is left alone and a fresh one is used */ }
buttons(); draw(); look().catch(e => trouble(String(e?.message ?? e)));
const watchSize = new ResizeObserver(() => { drawMap(); drawScores(); }); watchSize.observe($('web'));
document.fonts?.ready.then(drawMap);
})();
