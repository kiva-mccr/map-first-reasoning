// The queue on the page. Every run has a worker of its own, so the page stays smooth and all but the runs in progress are safe when it is closed.
import { FIRST, keyOf, readPlan, readTest, runsOf } from './queue.mjs';
/* A key of its own: pages opened as files share one store, and the page without splitting may have a queue going. */
const KEEP = 'map-improves-map-split-queue', pc = x => Math.round(100 * x) + '%', points = x => `${x >= 0 ? '+' : '−'}${Math.abs(100 * x).toFixed(1)}`;
export function queue({ $, el, data, newWorker, settings }) {
  let plan = readPlan(FIRST), results = {}, going = new Map(), on = false, awake = null, full = false, started = 0, failed = new Map();
  try { const s = JSON.parse(localStorage.getItem(KEEP)); if (s) { plan = readPlan(s.plan); results = s.results ?? {}; } } catch { }
  const many = navigator.hardwareConcurrency || 4; for (let i = 1; i <= Math.max(1, Math.min(16, many - 1)); i++) $('qmany').append(new Option(i, i)); $('qmany').value = Math.max(1, Math.min(4, many - 2));
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ plan, results })); full = false; } catch { full = true; } }, left = () => runsOf(plan).filter(r => !results[r.key]), mayRun = () => left().filter(r => !going.has(r.key) && (failed.get(r.key) ?? 0) < 2);
  /* How long: a finished run of the same setup, else how fast the running one goes, else the guess in the plan scaled by how far off the guesses were. */
  const like = r => r.key.slice(0, r.key.lastIndexOf('|'));
  function timeLeft() {
    const all = runsOf(plan), of = new Map(); for (const r of all) if (results[r.key]) (of.get(like(r)) ?? of.set(like(r), []).get(like(r))).push(results[r.key].ms / 6e4); const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
    for (const g of going.values()) if (!of.has(like(g.r)) && g.share > 0.2) of.set(like(g.r), [(Date.now() - g.since) / 6e4 / g.share]);
    const seen = new Map(all.filter(r => of.has(like(r))).map(r => [like(r), r])), off = seen.size ? mean([...seen].map(([k, r]) => mean(of.get(k)) / r.side.minutes)) : 1, one = r => of.has(like(r)) ? mean(of.get(like(r))) : r.side.minutes * off;
    const times = left().map(r => one(r) * (1 - (going.get(r.key)?.share ?? 0))), lanes = Array(+$('qmany').value).fill(0); for (const t of times) { lanes.sort((a, b) => a - b); lanes[0] += t; } return { minutes: Math.max(...lanes), rough: !seen.size };
  }
  const say = m => m < 1.5 ? 'about a minute' : m < 90 ? `about ${Math.round(m)} minutes` : `about ${(m / 60).toFixed(1)} hours`;
  function fill() {
    while (on && going.size < +$('qmany').value) {
      const r = mayRun()[0]; if (!r) break; const w = newWorker(), g = { r, w, share: 0, right: 0, since: Date.now() }; going.set(r.key, g);
      const bad = text => { if (going.get(r.key) !== g) return; w.terminate(); going.delete(r.key); failed.set(r.key, (failed.get(r.key) ?? 0) + 1); $('qnote').textContent = `A run stopped: ${text}`; fill(); show(); };
      w.onerror = e => bad(e.message || 'the browser gave no reason'); w.onmessage = ({ data: m }) => { if (going.get(r.key) !== g) return; if (m.is === 'trouble') return bad(m.text); if (m.is === 'progress') { g.share = m.share; g.right = m.right; soon(); } if (m.is === 'finished') { results[r.key] = m.result; w.terminate(); going.delete(r.key); keep(); fill(); show(); } };
      w.postMessage({ is: 'run', data, run: r });
    }
    if (on && !going.size) { on = false; awake?.release?.(); awake = null; show(); }
  }
  const wake = async () => { try { awake = on ? await navigator.wakeLock?.request('screen') : null; } catch { } }; document.addEventListener('visibilitychange', () => { if (on && !document.hidden) wake(); });
  function stop() { on = false; for (const g of going.values()) g.w.terminate(); going.clear(); awake?.release?.(); awake = null; }
  let timer = null; const soon = () => { timer ??= setTimeout(() => { timer = null; show(); }, 1000); };
  function show() {
    const all = runsOf(plan), done = all.length - left().length, t = left().length ? timeLeft() : null, part = [...going.values()].reduce((a, g) => a + g.share, 0);
    $('qgo').textContent = on ? 'Pause queue' : !left().length ? 'Queue finished' : done || going.size ? 'Go on' : 'Start queue'; $('qgo').disabled = !left().length; $('qbar').style.width = 100 * (done + part) / all.length + '%';
    $('qstate').textContent = `${done} of ${all.length} runs finished` + (going.size ? `, ${going.size} running` : '') + (t ? `. ${t.rough ? 'Very roughly' : 'Left:'} ${say(t.minutes)}${t.rough ? '' : on ? '' : ' of running'}.` : '. Save the results and send them to Claude.') + (full ? ' This browser has no room to remember the results, so save them before you close the page.' : ''); $('qsave').disabled = !done;
    $('qtests').replaceChildren(...plan.tests.map(test => {
      const r = readTest(test, results), box = el('div', undefined, 'test'), table = el('table'), head = el('tr'), many = test.restarts > 1; box.append(el('h3', r.ask), el('p', `${many ? `${test.restarts} restarts of ${test.rounds} rounds, ten kinds of puzzle at a time` : `${test.rounds} rounds, ${test.part === 2 ? 'all twenty kinds' : 'ten kinds'} of puzzle`}, ${test.runs} runs of each.`, 'soft'));
      head.append(...['Setup', 'Runs', many ? 'Right, last two restarts' : 'Right at the end', many ? 'Gain since the first two' : 'Beyond guessing', 'Minutes a run'].map(x => el('th', x))); table.append(head);
      for (const [i, x] of r.rows.entries()) { const tr = el('tr'), now = [...going.values()].filter(g => like(g.r) === keyOf(test, test.sides[i], 0).slice(0, -2)), pm = (v, e, f) => v === null ? '–' : f(v) + (e ? ` (±\u00a0${(100 * e).toFixed(1)})` : ''); tr.append(el('td', x.name), el('td', `${x.done} of ${x.of}${now.length ? `, ${now.length} at ${now.map(g => pc(g.share)).join(', ')}` : ''}`), el('td', pm(x.main, x.sure, pc)), el('td', many ? pm(x.gain, x.gainSure, points) : pm(x.beyond, null, pc)), el('td', x.minutes === null ? '–' : x.minutes.toFixed(1))); table.append(tr); }
      const wide = el('div', undefined, 'wide'); wide.append(table); box.append(wide); for (const s of r.says) box.append(el('p', s.verdict === 'too early' ? 'Too early to say.' : `“${s.name}” against “${s.than}”: ${points(s.diff)} points (±\u00a0${(100 * s.sure).toFixed(1)}), ${s.verdict}.`, s.verdict === 'better' ? 'good' : s.verdict === 'worse' ? 'bad' : '')); return box;
    }));
  }
  $('qgo').onclick = () => { if (on) stop(); else { on = true; $('qnote').textContent = ''; failed.clear(); fill(); wake(); } show(); };
  $('qmany').onchange = () => { while (going.size > +$('qmany').value) { const [k, g] = [...going].sort((a, b) => a[1].share - b[1].share)[0]; g.w.terminate(); going.delete(k); } fill(); show(); };
  $('qsave').onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'map-improves-map-queue', version: 1, plan, results: Object.values(results), read: plan.tests.map(t => readTest(t, results)) })], { type: 'application/json' })); a.download = `map-improves-map-queue-${Object.keys(results).length}-runs.json`; a.click(); };
  $('qadd').onclick = () => { const s = settings(); plan.tests.push(...readPlan({ plan: plan.plan, tests: [{ ask: `My test: ${s.name}`, part: s.part, rounds: 200, restarts: 1, runs: 4, sides: [{ name: 'My settings', ...s.side }] }] }).tests); keep(); show(); fill(); $('qnote').textContent = 'Added at the end of the queue, with 4 runs of 200 rounds.'; };
  $('qtake').onclick = () => { try { const p = readPlan($('qplan').value); stop(); plan = p; keep(); $('qplan').value = ''; $('qnote').textContent = 'New plan in the queue. Finished runs that fit it are kept.'; } catch (x) { $('qnote').textContent = x.message; } show(); };
  show(); return { get on() { return on; } };
}
