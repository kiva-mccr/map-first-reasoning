/* The page around the trial: the two LLMs, what is kept in the browser, and what is shown. Plain script. */
const AT = { tiny: ['http://127.0.0.1:8490', 'Qwen3-1.7B'], big: ['http://127.0.0.1:8491', 'Qwen3.6-35B'] };
const VERSION = 1;
const $ = id => document.getElementById(id);
const safe = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- kept in the browser ---------- */
const store = new Promise((ok, no) => {
  const r = indexedDB.open(`llm-into-map-${VERSION}`, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kept');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const kept = async (mode, work) => {
  const t = (await store).transaction('kept', mode);
  const q = work(t.objectStore('kept'));
  return new Promise((ok, no) => {
    t.oncomplete = () => ok(q.result);
    t.onerror = t.onabort = () => no(t.error);
  });
};
async function keep(key, make) {
  const had = await kept('readonly', s => s.get(key));
  if (had !== undefined) return had;
  const made = await make();
  await kept('readwrite', s => s.put(made, key));
  return made;
}

/* ---------- the LLMs ---------- */
let stopping = null;
const count = { tiny: [0, 0, 0], big: [0, 0, 0] };
async function ready(who) {
  const [at, id] = AT[who];
  const r = await fetch(`${at}/v1/models`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!r) throw new Error(`The ${who === 'big' ? 'large' : 'tiny'} LLM does not answer. Is the start-two-llms.bat window open, and does it say "Both LLMs are ready"?`);
  if (r.status === 503) throw new Error('The LLMs are still getting ready. Try again in a moment.');
  const has = (await r.json()).data?.[0]?.id;
  if (has !== id) throw new Error(`Another LLM is running (${has}). Close the other start-llm window and open start-two-llms.bat.`);
}
const asker = who => async (messages, { max, heat = 0 }) => {
  const from = performance.now();
  const r = await fetch(`${AT[who][0]}/v1/chat/completions`, {
    method: 'POST',
    signal: stopping.signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages, temperature: heat, seed: 1, max_tokens: max, chat_template_kwargs: { enable_thinking: false } })
  });
  if (!r.ok) throw new Error(`The ${who === 'big' ? 'large' : 'tiny'} LLM answered with an error (${r.status}): ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  count[who][0]++;
  count[who][1] += j.usage.completion_tokens;
  count[who][2] += performance.now() - from;
  return j.choices[0].message.content;
};

/* ---------- what is shown ---------- */
const STEPS = [
  ['think', 'The large LLM thinks through stories'],
  ['sort', 'It sorts its thoughts into moves'],
  ['tries', 'The map tries new stories and is corrected'],
  ...SIDES.map(([s, name]) => [s, `Test: ${name.toLowerCase().replace(/llm/g, 'LLM')}`])
];
const at = {};
function steps() {
  $('steps').innerHTML = STEPS.map(([k, name]) => {
    const [n, of, more] = at[k] ?? [0, 0, ''];
    return `<li><span>${name}</span><span>${of ? (n === of ? 'done' : `${n} of ${of}`) : ''}</span><i><b style="width:${of ? (100 * n) / of : 0}%"></b></i><small>${safe(more)}</small></li>`;
  }).join('');
}
const LOBES = { hear: [5, 5, 200, 150], place: [215, 5, 340, 215], check: [5, 165, 200, 230], solve: [215, 230, 340, 165] };
let drawn = null;
let picked = READ;
function drawMap() {
  const mind = drawn;
  const dots = [{ name: READ, stage: 'hear' }, ...(mind?.moves ?? []), { name: ANSWER, stage: 'check' }];
  const spot = {};
  let out = '';
  for (const k in LOBES) {
    const [x, y, w, h] = LOBES[k];
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="40" fill="var(--${k})" fill-opacity=".13" stroke="var(--${k})" stroke-opacity=".5"/><text x="${x + 22}" y="${y + 30}" font-size="17" font-weight="600" fill="var(--${k})">${k[0].toUpperCase() + k.slice(1)}</text>`;
    const own = dots.filter(d => d.stage === k);
    const wide = w > 250 && own.length > 1 ? 2 : 1;
    const rows = Math.ceil(own.length / wide);
    own.forEach((d, i) => (spot[d.name] = [x + (w * ((i % wide) + 0.5)) / wide, y + 46 + ((h - 62) * (Math.floor(i / wide) + 0.4)) / rows, k]));
  }
  const pull = (a, b) => mind?.pull[`after: ${a}`]?.[b] ?? 0;
  const links = dots.flatMap(a => dots.map(b => [a.name, b.name, pull(a.name, b.name)])).filter(l => l[0] !== l[1] && l[2] > 0.4).sort((a, b) => b[2] - a[2]).slice(0, 26);
  const most = links[0]?.[2] ?? 1;
  for (const [a, b, p] of links) {
    const [x1, y1] = spot[a], [x2, y2] = spot[b], on = a === picked || b === picked;
    out += `<path d="M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) * 0.15} ${(y1 + y2) / 2 - (x2 - x1) * 0.15} ${x2} ${y2}" fill="none" stroke="#fbeee2" stroke-opacity="${on ? 0.9 : 0.25}" stroke-width="${1 + (4 * p) / most}"/>`;
  }
  for (const d of dots) {
    const [x, y, k] = spot[d.name], on = d.name === picked;
    out += `<g tabindex="0" role="button" data-move="${safe(d.name)}"><circle cx="${x}" cy="${y}" r="${on ? 10 : 7}" fill="var(--${k})"/><text x="${x}" y="${y + 24}" text-anchor="middle" font-size="13" fill="#fbeee2" stroke="#351724" stroke-width="4" paint-order="stroke"${on ? ' font-weight="600"' : ''}>${safe(d.name)}</text></g>`;
  }
  $('map').innerHTML = out;
  const why = mind && Object.entries(mind.pull).filter(([s, p]) => p[picked] > 0.3 && s !== 'always').sort((a, b) => b[1][picked] - a[1][picked]).slice(0, 5).map(([s]) => s);
  const say = mind?.moves.find(m => m.name === picked)?.does;
  $('why').innerHTML = mind ? `<b>${safe(picked)}</b>${say ? `: ${safe(say)}` : ''}<br>${why.length ? `Strongest signs for it: ${why.map(safe).join('; ')}.` : ''}` : 'The moves appear here once the large LLM has sorted its thoughts.';
}
const choosing = e => {
  const g = e.target.closest?.('[data-move]');
  if (!g || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  picked = g.dataset.move;
  drawMap();
};
$('map').addEventListener('click', choosing);
$('map').addEventListener('keydown', choosing);

function thought({ who, room, state, t }) {
  const stage = drawn?.moves.find(m => m.name === t.name)?.stage ?? (t.name === ANSWER ? 'check' : t.stage || 'place');
  $('who').textContent = `${who} is at "${room.id.replace(/^room-/, '')}"`;
  const board = state.board.map(f => `<li class="${f.gone ? 'gone' : ''}">${safe(f.text)}</li>`).join('') || '<li class="soft">Empty board</li>';
  $('see').innerHTML = `<p><span class="soft">It sees:</span> ${safe(state.sentence)}</p><p class="soft">Board</p><ul>${board}</ul><p class="soft">${safe(room.ask)}</p><div id="new" style="background:var(--${stage})"><b>${safe(t.name ?? t.move)}</b>${safe(t.thought)}${t.answer ? ` <b>Answer: ${safe(t.answer)}</b>` : ''}</div>`;
}
function table(results) {
  const held = g => ROOMS.filter(r => r.held && r.group === g).map(r => r.id);
  const cell = (g, side, w) => `<td>${Math.round((100 * held(g).filter(i => results[side][i] === w).length) / held(g).length)}%</td>`;
  const rows = SIDES.map(([s, name]) => `<tr><td>${name}</td>${cell('rooms', s, 'right')}${cell('rooms', s, 'tempting')}${cell('older', s, 'right')}</tr>`).join('');
  $('result').innerHTML = `<h2>Right on stories nobody practised on</h2><table><tr><th></th><th>${held('rooms').length} rooms</th><th>Tempting</th><th>${held('older').length} older</th></tr>${rows}</table><p class="soft">In the rooms, luck between the right and the tempting answer would give 50%.</p>`;
}
let notes = {};
function tell(what, ...x) {
  if (what === 'see') return thought(x[0]);
  if (what === 'fix') return;
  if (what === 'map') {
    drawn = structuredClone(x[0].mind);
    notes.check = x[0].check;
    at.sort = [at.sort[0], at.sort[1], `In runs it had not learned from, the map picks the large LLM's move ${x[0].check.same} of ${x[0].check.of} times`];
    drawMap();
  } else if (what === 'test') at[x[0]] = [x[1], x[2], x[1] ? `${x[3]} right` : ''];
  else at[what] = x;
  steps();
}

/* ---------- running ---------- */
let on = false;
let lock = null;
const buttons = () => {
  $('go').disabled = on;
  $('stop').disabled = !on;
};
$('go').onclick = async () => {
  on = true;
  stopping = new AbortController();
  $('msg').textContent = '';
  buttons();
  try {
    await Promise.all([ready('big'), ready('tiny')]);
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    $('save').disabled = false;
    const out = await runTrial({ rooms: ROOMS, big: asker('big'), tiny: asker('tiny'), keep, tell });
    notes = { check: out.check, score: out.score, results: out.results, mind: out.mind, before: out.before };
    table(out.results);
    $('msg').textContent = 'Done. Press "Save results" and send the file back.';
  } catch (e) {
    if (!stopping.signal.aborted) $('msg').textContent = e instanceof TypeError && /fetch/i.test(e.message) ? 'An LLM stopped answering. Open start-two-llms.bat again, then press Start. Nothing is lost.' : e.message;
    stopping.abort();
  }
  lock?.release();
  on = false;
  $('go').textContent = 'Go on';
  buttons();
};
$('stop').onclick = () => stopping.abort();
$('save').onclick = async () => {
  const keys = await kept('readonly', s => s.getAllKeys());
  const values = await kept('readonly', s => s.getAll());
  const file = { version: VERSION, llms: AT, count, ...notes, kept: Object.fromEntries(keys.map((k, i) => [k, values[i]])) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  a.download = 'llm-into-map-results.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 9000);
};
kept('readonly', s => s.count()).then(n => {
  if (!n) return;
  $('go').textContent = 'Go on';
  $('save').disabled = false;
});
steps();
drawMap();
