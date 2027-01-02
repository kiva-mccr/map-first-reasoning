/* What the pages of the trials share: what is kept in the browser, the two LLMs, the drawn map and the thought of the moment.
   Plain script. */
const AT = { tiny: ['http://127.0.0.1:8490', 'Qwen3-1.7B'], big: ['http://127.0.0.1:8491', 'Qwen3.6-35B'] };
const VERSION = 2;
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
/* What the LLMs are writing right now, one entry for each request, and when each piece of it came. */
const writing = { big: new Set(), tiny: new Set() };
const came = { big: [], tiny: [] };
/* Pieces come one by one as lines of `data:`. An answer that breaks off is an error, so half a thought is never kept. */
async function pieces(r, piece) {
  let left = '';
  let done = false;
  let used = null;
  const read = line => {
    if (!line.startsWith('data:')) return;
    const said = line.slice(5).trim();
    if (said === '[DONE]') return (done = true);
    const j = JSON.parse(said);
    if (j.error) throw new Error(`An LLM stopped with an error: ${String(j.error.message ?? '').slice(0, 200)}`);
    used = j.usage ?? used;
    const words = j.choices?.[0]?.delta?.content;
    if (words) piece(words);
  };
  const from = r.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done: end } = await from.read();
    if (end) break;
    const lines = (left + value).split('\n');
    left = lines.pop();
    lines.forEach(read);
  }
  if (!done) throw new TypeError('fetch broke off');
  return used;
}
const asker = who => async (messages, { max, heat = 0 }) => {
  const from = performance.now();
  const now = { messages, text: '' };
  const r = await fetch(`${AT[who][0]}/v1/chat/completions`, {
    method: 'POST',
    signal: stopping.signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages, temperature: heat, seed: 1, max_tokens: max, chat_template_kwargs: { enable_thinking: false }, stream: true, stream_options: { include_usage: true } })
  });
  if (!r.ok) throw new Error(`The ${who === 'big' ? 'large' : 'tiny'} LLM answered with an error (${r.status}): ${(await r.text()).slice(0, 200)}`);
  writing[who].add(now);
  try {
    const used = await pieces(r, words => {
      now.text += words;
      came[who].push(performance.now());
    });
    count[who][1] += used?.completion_tokens ?? 0;
  } finally {
    writing[who].delete(now);
  }
  count[who][0]++;
  count[who][2] += performance.now() - from;
  return now.text;
};
/* Tokens a second over the last five seconds, all stories of this LLM together. */
function speed(who) {
  const now = performance.now();
  while (came[who].length && came[who][0] < now - 5000) came[who].shift();
  return Math.round(came[who].length / 5);
}

/* ---------- the map and the thought of the moment ---------- */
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
