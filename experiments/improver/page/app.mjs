import { handle } from './engine.mjs'; import { run } from './queue.mjs'; import { queue } from './queue-ui.mjs';
if (typeof document === 'undefined') self.onmessage = e => { try { if (e.data.is === 'run') run(e.data.data, e.data.run, m => self.postMessage(m)); else for (const r of handle(e.data)) self.postMessage(r); } catch (x) { self.postMessage({ is: 'trouble', text: String(x.message ?? x) }); } };
else start();
function start() {
  const $ = id => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }, pc = x => Math.round(100 * x) + '%', data = JSON.parse($('data').textContent);
  let send, running = false, wait = 0, last = null, timer = null, older = [], busy = false, asked = false;
  const code = URL.createObjectURL(new Blob([$('app').textContent], { type: 'text/javascript' })), newWorker = () => new Worker(code);
  try { const w = newWorker(); send = m => w.postMessage(m); w.onmessage = e => hear(e.data); w.onerror = () => { if (!last) beside(); }; } catch { beside(); }
  function beside() { send = m => setTimeout(() => { try { handle(m).forEach(hear); } catch (x) { hear({ is: 'trouble', text: String(x.message ?? x) }); } }); send({ is: 'load', data }); }
  if (!last) send({ is: 'load', data });
  function chosen() { const o = id => $(id).selectedOptions[0].textContent, side = { improver: $('side').value, wide: +$('wide').value, blocks: $('blocks').checked, patient: $('patient').checked }; return { part: +$('part').value, side, name: `${o('side')}, ${side.wide} at once${side.blocks ? ', blocks' : ''}${side.patient ? ', patience' : ''}` }; }
  queue({ $, el, data, newWorker, settings: chosen });
  const next = () => { if (busy) return; busy = true; send({ is: 'step' }); }, slow = () => $('pace').value === 'read';
  function run(on) { running = on; $('go').textContent = on ? 'Pause' : 'Start'; if (on) next(); else clearTimeout(timer); }
  $('go').onclick = () => run(!running); $('one').onclick = () => { run(false); next(); };
  $('fresh').onclick = () => { if (last?.round > 20 && !confirmed($('fresh'), 'Start over? Press again')) return; run(false); remember(); send({ is: 'new', seed: (last?.seed ?? 0) + 1, side: $('side').value, part: last?.part }); };
  $('side').onchange = () => { run(false); remember(); send({ is: 'new', seed: last.seed, side: $('side').value, part: last.part }); };
  $('swap').onclick = $('part').onchange = () => { run(false); remember(); send({ is: 'blank', part: +$('part').value }); };
  $('lab').onclick = () => { if (last?.round > 20 && !confirmed($('lab'), 'Replace this run? Press again')) return; run(false); remember(); send({ is: 'open', text: $('labmap').textContent }); };
  $('save').onclick = () => send({ is: 'save' }); $('open').onclick = () => $('file').click(); $('file').onchange = async e => { const f = e.target.files[0]; if (f) { run(false); send({ is: 'open', text: await f.text() }); } e.target.value = ''; };
  $('wide').onchange = $('blocks').onchange = $('patient').onchange = () => send({ is: 'switch', wide: +$('wide').value, blocks: $('blocks').checked, patient: $('patient').checked });
  $('another').onclick = () => { asked = false; send({ is: 'think' }); }; $('ownask').onclick = () => { const story = $('ownstory').value.split(/\n|(?<=[.!])\s+/).map(s => s.trim()).filter(Boolean), ask = $('ownq').value.trim(); if (story.length && ask) { asked = true; $('question').scrollIntoView({ block: 'center', behavior: 'smooth' }); send({ is: 'think', own: { story, ask, answer: '' } }); } };
  const confirmed = (b, text) => { if (b.dataset.sure) { b.textContent = b.dataset.sure; delete b.dataset.sure; return true; } b.dataset.sure = b.textContent; b.textContent = text; setTimeout(() => { if (b.dataset.sure) { b.textContent = b.dataset.sure; delete b.dataset.sure; } }, 4000); return false; };
  const remember = () => { if (last?.round > 3) { older.push(last.curve); older = older.slice(-6); } };
  let had = null; try { had = localStorage.getItem('map-improves-map'); } catch { }
  function hear(m) {
    if (m.is === 'trouble') { busy = false; run(false); $('note').textContent = m.text; return; }
    if (m.is === 'saved') { if (m.auto) { try { localStorage.setItem('map-improves-map', m.text); } catch { } return; } const a = el('a'); a.href = URL.createObjectURL(new Blob([m.text], { type: 'application/json' })); a.download = `map-improves-map-round-${last.round}.json`; a.click(); return; }
    if (m.is === 'state') { const first = !last; last = m; showState(m); if (first && had) { const t = had; had = null; send({ is: 'open', text: t }); return; } if (!asked) send({ is: 'think' }); if (m.round && !running) send({ is: 'save', auto: true }); if (m.done) { run(false); $('note').textContent = 'Nothing left that it fails often. Try other puzzles.'; } }
    if (m.is === 'thought') showThought(m);
    if (m.is === 'round') { last.round = m.round; if (m.curve) last.curve = m.curve; if (m.moves) last.moves = m.moves; showRound(m); drawCurve(); $('round').textContent = m.round; if (m.round % 10 === 0) send({ is: 'save', auto: true }); }
  }
  function showState(m) {
    $('round').textContent = m.round; $('side').value = m.side; $('nsteps').textContent = m.steps.length; const now = m.kinds.reduce((a, k) => a + k.right, 0) / m.kinds.length; $('right').textContent = pc(now); $('luck').textContent = pc(m.kinds.reduce((a, k) => a + k.guess, 0) / m.kinds.length); showWaiting(m.waiting);
    $('kinds').replaceChildren(...m.kinds.map(k => { const r = el('div', undefined, 'kind'), bar = el('i'); bar.style.width = 100 * k.right + '%'; const b = el('span', undefined, 'bar'), mark = el('u'); mark.style.left = `min(${100 * k.guess}%, calc(100% - 2px))`; b.append(bar, mark); r.append(el('span', k.name), b, el('b', pc(k.right))); r.title = `For example: ${k.ask} Always giving one answer would get ${pc(k.guess)}.`; return r; }));
    $('steps').replaceChildren(...(m.steps.length ? m.steps.map(s => { const li = el('li', s.says); if (s.uses >= 1) li.append(el('small', ` Right ${pc(s.wins / s.uses)} of the time it was used.`)); return li; }) : [el('li', 'None yet. It starts with nothing.', 'soft')]));
    $('recipes').replaceChildren(...(m.recipes.length ? m.recipes.map(r => el('li', `Recipe ${r.no}: ${r.says}.`)).reverse() : [el('li', m.side === 'self' ? 'None yet.' : 'Only with “learns and changes itself”.', 'soft')]));
    if (!m.selfTries || m.opened) $('selflog').replaceChildren(el('li', 'They show up here as they happen.', 'soft')); $('part').value = m.part; if (m.opened) { $('wide').value = m.wide; $('blocks').checked = m.blocks; $('patient').checked = m.patient; } drawCurve(); drawMoves(m.moves, []);
  }
  const showWaiting = l => $('waiting').replaceChildren(...(l.length ? l.map(w => { const li = el('li', w.says); li.append(el('small', `${w.left} rounds left to prove itself`)); return li; }) : [el('li', 'None right now.', 'soft')]));
  function showRound(m) {
    showWaiting(m.waiting);
    const list = $('lines'), v = m.verdict, rows = m.lines.filter(l => l.about).map(l => { const li = el('li'); li.append(el('b', l.name + '. '), document.createTextNode(l.about)); return li; });
    const end = el('li', undefined, v.kept ? 'kept' : 'refused'), up = Math.round(100 * v.up); end.append(el('b', v.kept ? 'The judge keeps it. ' : m.draft ? 'The judge refuses it. ' : 'Nothing to judge. '), document.createTextNode(v.kept ? `On ${v.up >= 0.1 ? 'many' : 'some'} other puzzles it does better, ${up} points beyond guessing.${v.together ? ' It works together with steps refused earlier.' : ''}${v.dropped ? ' An older step is dropped.' : ''}` : !m.draft ? 'No draft came out of it.' : v.again ? 'The same draft was refused before.' : v.luck ? 'It looked good once, but not on a second set of puzzles.' : 'On other puzzles it brings too little.')); rows.push(end);
    if (m.late) { const li = el('li', undefined, 'kept'); li.append(el('b', 'Patience paid off. '), document.createTextNode(`After ${m.late.waited} rounds on trial, this step proved itself: ${m.late.says}`)); rows.push(li); }
    $('best').textContent = `Best of ${m.rivals} thoughts about this story.`; list.replaceChildren(); clearTimeout(timer); let i = 0; const token = (showRound.token = {});
    const after = () => { busy = false; if (v.kept || m.late) flash($('steps').firstChild); if (running) timer = setTimeout(next, slow() ? 1400 : 0); };
    drawMoves(last.moves, m.path); if (m.self) { const li = el('li', undefined, m.self.kept ? 'kept' : ''); li.append(el('b', m.self.kept ? 'Kept: ' : 'Not better: '), document.createTextNode(`${m.self.says}, ${m.self.what}.`)); $('selflog').querySelector('.soft')?.remove(); $('selflog').prepend(li); while ($('selflog').children.length > 40) $('selflog').lastChild.remove(); }
    if (slow()) { const one = () => { if (showRound.token !== token) return; if (i < rows.length) { list.append(rows[i++]); list.scrollTop = list.scrollHeight; timer = setTimeout(one, 420); } else after(); }; one(); } else { list.append(...rows); list.scrollTop = list.scrollHeight; requestAnimationFrame ? requestAnimationFrame(after) : after(); }
  }
  const flash = e => { if (!e) return; e.classList.add('new'); setTimeout(() => e.classList.remove('new'), 1600); };
  function showThought(m) {
    $('story').replaceChildren(...m.story.map((s, i) => { const li = el('li', s); if (m.lines.some(l => l.from?.includes(i + 1))) li.className = 'used'; return li; })); $('question').textContent = m.ask;
    $('think').replaceChildren(...(m.lines.length ? m.lines.map(l => { const li = el('li'); for (const a of l.asks) li.append(el('small', `It asks itself: ${a.ask}? It says: ${a.said}.`)); li.append(document.createTextNode(l.answer ? `So the answer is ${l.says}.` : `So ${l.says}.`), el('small', ` Step used: ${l.by}`)); return li; }) : [el('li', 'No step it has can read this.', 'soft')]));
    const a = $('answer'); a.className = m.right === null ? '' : m.right ? 'good' : 'bad'; a.textContent = m.own ? (m.said ? `It says: ${m.said}` : 'It has no answer.') : m.right ? 'Right.' : m.said ? `Wrong. The right answer is ${m.want}.` : `No answer. The right answer is ${m.want}.`;
  }
  const svg = (tag, at, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; return e; };
  function drawCurve() {
    const s = $('curve'), W = 640, H = 240, L = 40, B = 26, most = Math.max(60, last.round, ...older.map(c => c.length - 1)), x = r => L + (W - L - 12) * r / most, y = v => 10 + (H - B - 10) * (1 - v / 0.8), path = c => c.map((v, i) => v == null ? '' : `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(Math.min(0.8, v)).toFixed(1)}`).join('');
    s.replaceChildren(...[0, 0.2, 0.4, 0.6, 0.8].flatMap(v => [svg('line', { x1: L, x2: W - 12, y1: y(v), y2: y(v), class: 'grid' }), svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, pc(v))]), svg('text', { x: W - 12, y: H - 6, 'text-anchor': 'end' }, `round ${most}`), ...older.map(c => svg('path', { d: path(c), class: 'old' })), svg('path', { d: path(last.curve), class: 'now' }), svg('circle', { cx: x(last.round), cy: y(Math.min(0.8, last.curve[last.round] ?? 0)), r: 4, class: 'dot' }));
  }
  const COL = { most: 0, some: 0, least: 0, short: 1, any: 1, holds: 2, holds2: 2, literal: 2, known: 2, undo: 4, hand: 4 }, SAY = { most: 'fails most', some: 'sometimes right', least: 'tried least', short: 'a short story', any: 'any story', holds: 'newest with answer', holds2: 'any with answer', literal: 'the answer itself', known: 'change a step', ask: 'add question', about: 'add about question', linked: 'add linked line', self: 'ask itself', shared: 'blank: shared', differ: 'blank: differs', word: 'blank: one word', less: 'leave one out', bridge: 'say it differently', undo: 'back to best', hand: 'hand it in' };
  function drawMoves(m, path) {
    const s = $('moves'), W = 760, cols = [[], [], [], [], []]; for (const x of m.all) cols[x.recipe ? 2 : COL[x.id] ?? 3].push(x); const H = 40 + 34 * Math.max(...cols.map(c => c.length)), at = {}; cols.forEach((c, i) => c.forEach((x, j) => { at[x.id] = [8 + i * 150, 34 + (H - 40) * (j + 0.5) / c.length]; }));
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); const on = new Set(path.slice(1).map((b, i) => path[i] + '>' + b)), most = Math.max(1, ...m.links.map(l => l.uses)), out = ['Pick a kind', 'Pick a story', 'Begin a draft', 'Work on it', 'Finish'].map((t, i) => svg('text', { x: 8 + i * 150, y: 16, class: 'head' }, t));
    for (const l of m.links.filter(l => at[l.a] && at[l.b] && l.a !== l.b).sort((a, b) => on.has(a.a + '>' + a.b) - on.has(b.a + '>' + b.b))) { const [ax, ay] = at[l.a], [bx, by] = at[l.b], back = bx <= ax, x1 = back ? ax : ax + 132, x2 = back ? bx + (bx === ax ? 0 : 132) : bx, bow = back ? -34 : 0, hot = on.has(l.a + '>' + l.b); if (!hot && l.pull < 0.3) continue; out.push(svg('path', { d: `M${x1} ${ay}C${x1 + (back ? bow : 24)} ${ay} ${x2 + (back ? bow : -24)} ${by} ${x2} ${by}`, class: hot ? 'hot' : 'link', 'stroke-width': (0.6 + 5 * Math.max(0, l.pull - 0.25)).toFixed(1), 'stroke-opacity': hot ? 1 : Math.min(0.7, 0.1 + 0.6 * Math.sqrt(l.uses / most)).toFixed(2) })); }
    for (const c of cols) for (const x of c) { const [px, py] = at[x.id], g = svg('g', { class: 'node' + (path.includes(x.id) ? ' on' : '') + (x.recipe ? ' recipe' : '') }), short = SAY[x.id] ?? x.name; g.append(svg('rect', { x: px, y: py - 12, width: 132, height: 24, rx: 6 }), svg('text', { x: px + 7, y: py + 4 }, short), svg('title', {}, x.name)); out.push(g); } s.replaceChildren(...out);
  }
}
