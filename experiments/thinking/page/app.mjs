// The page: draws what the queue does, keeps every reply in the browser, and saves the results as a file.
import { allowed, canPick, folderName, ready, recall, pick } from './folder.mjs';
import { noCard, wasReset } from './card.mjs';
import { linesOf, liveMap } from './live.mjs';
import { LLMS, open } from './llms.mjs';
import { left, requests, result, run, speed } from './queue.mjs';

const $ = id => document.getElementById(id), data = JSON.parse($('data').textContent), list = requests(data), state = {}, results = {}, skipped = new Set(JSON.parse(localStorage.getItem('map-against-llm-skip') ?? '[]'));
const NAMES = { read: 'reading a story', word16: 'answering with one word', steps16: 'answering step by step, with examples', steps0: 'answering step by step', thinking0: 'thinking long' };
const WAYS = { word16: 'one word', steps16: 'step by step, 16 examples', steps0: 'step by step', thinking0: 'long thinking' };
let going = false, stop = false, turn = 0;
// After a reset of the graphics card the page loads itself again, at most so often in a row, and goes on alone.
const AFRESH = 4, RESUME = 'map-against-llm-resume', troubles = JSON.parse(localStorage.getItem('map-against-llm-troubles') ?? '[]');
let resume = JSON.parse(sessionStorage.getItem(RESUME) ?? 'null');
sessionStorage.removeItem(RESUME);

/* Replies live in the browser, one for each LLM and request. VERSION goes up when the test itself changes. */
const VERSION = data.version, base = new Promise((yes, no) => { const r = indexedDB.open('map-against-llm', 1); r.onupgradeneeded = () => r.result.createObjectStore('replies'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
const store = async (mode, work) => { const t = (await base).transaction('replies', mode), r = work(t.objectStore('replies')); return new Promise((yes, no) => { t.oncomplete = () => yes(r.result); t.onerror = () => no(t.error); }); };
const place = (llm, i) => `${VERSION}/${llm.id}/${String(i).padStart(5, '0')}`;
async function kept(llm) {
  const range = IDBKeyRange.bound(place(llm, 0), place(llm, 99999)), [keys, values] = await Promise.all([store('readonly', s => s.getAllKeys(range)), store('readonly', s => s.getAll(range))]), out = [];
  keys.forEach((k, i) => { out[+k.split('/')[2]] = values[i]; });
  return out;
}

const lastOfKind = new Set(list.filter((r, i) => r.kind !== list[i + 1]?.kind || r.part !== list[i + 1]?.part));
const time = s => (s > 5400 ? `about ${Math.round(s / 3600)} hours` : s > 90 ? `about ${Math.round(s / 60)} minutes` : 'about a minute');
const perSecond = x => (x ? `${x < 10 ? x.toFixed(1) : Math.round(x)} tokens a second` : '');
const pc = x => (x === null || x === undefined ? '–' : `${Math.round(x)}%`), doing = () => LLMS.filter(l => !skipped.has(l.id));
const counts = llm => { const r = state[llm.id]?.replies ?? []; let n = 0; list.forEach((_, i) => { if (r[i] !== undefined) n++; }); return n; };
function row(llm) {
  const r = results[llm.id], s = state[llm.id], tr = $('row-' + llm.id), b = r?.best, first = Object.entries(r?.alone ?? {}).filter(([k]) => k !== 'thinking0').sort((x, y) => (y[1].never ?? 0) - (x[1].never ?? 0))[0], long = r?.alone.thinking0;
  const cells = [
    r?.map ? `<b>${pc(r.map.never)}</b><small>${pc(r.map.practised)} on 2 and 3 steps</small>` : '–',
    first ? `<b>${pc(first[1].never)}</b><small>${WAYS[first[0]]}${b ? '' : ', still going'}</small>${long ? `<small>${pc(long.never)} with long thinking, on ${long.done} questions</small>` : ''}` : '–',
    b ? `<b>${b.lead.by > 0 ? '+' : ''}${Math.round(b.lead.by)}</b><small>${Math.round(b.lead.low)} to ${Math.round(b.lead.high)}</small>` : '–',
    s?.failed ? `Left out<small></small>` : `${Math.floor((100 * counts(llm)) / list.length)}% done<small>${s?.doing ?? ''}</small>`,
  ];
  $('speed-' + llm.id).textContent = perSecond(speed(s?.wrote));
  cells.forEach((c, i) => { tr.children[i + 1].innerHTML = c; });
  if (s?.failed) tr.children[4].querySelector('small').textContent = `Tried again at the next Start. ${s.failed}`;
}
function total() {
  const l = doing().filter(x => !state[x.id]?.failed), n = l.reduce((a, x) => a + counts(x), 0), all = l.length * list.length;
  $('bar').style.width = `${(100 * n) / Math.max(1, all)}%`;
  $('left').textContent = n === all ? 'All done' : `${time(left(data, l, state))} left${Object.values(state).some(s => Object.keys(s.times ?? {}).length) ? '' : ', a rough guess'}`;
}
const news = llm => { results[llm.id] = result(data, list, state[llm.id].replies); row(llm); watch(); };

const host = {
  state, open: llm => open(llm, (part, text) => { $('state').textContent = `Getting ${llm.name} ready: ${Math.round(100 * part)}% ${text ?? ''}`; }), stopped: () => stop, kept,
  keep: (llm, i, reply, wrote) => store('readwrite', s => { s.put({ ...wrote }, `${VERSION}/${llm.id}/wrote`); return s.put(reply, place(llm, i)); }),
  wrote: llm => store('readonly', s => s.get(`${VERSION}/${llm.id}/wrote`)),
  live(text, fast) { const box = $('reply'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 30; box.textContent = text; if (low) box.scrollTop = box.scrollHeight; $('fast').textContent = perSecond(fast); },
  now(llm, r) { if (!r) return; state[llm.id].doing = NAMES[r.kind]; $('state').textContent = `${llm.name} is ${NAMES[r.kind]}.`; $('story').textContent = r.say.at(-1).content; $('reply').textContent = ''; if (r.kind !== 'read') see(llm, r.p); },
  trouble(llm, r, e) {
    troubles.push({ at: new Date().toISOString(), llm: llm.id, doing: r.kind, length: r.say.reduce((a, m) => a + m.content.length, 0), why: String(e?.message ?? e).slice(0, 400) });
    localStorage.setItem('map-against-llm-troubles', JSON.stringify(troubles.slice(-50)));
  },
  async rest(seconds) { for (let i = 0; i < seconds * 5 && !stop; i++) await new Promise(go => setTimeout(go, 200)); },
  async afresh() {
    const was = resume?.times ?? 0;
    if (stop) return true;
    if (was >= AFRESH) return false;
    sessionStorage.setItem(RESUME, JSON.stringify({ times: was + 1, llms: Object.fromEntries(LLMS.map(l => [l.id, { tries: state[l.id].tries, failed: state[l.id].failed }])) }));
    location.reload();
    return new Promise(() => {});
  },
  done(llm, r, reply) { resume = null; $('reply').textContent = reply; remember(r, reply); if (r.kind === 'read') see(llm, r.p); const n = counts(llm); if (n % 5 === 0 || n === list.length) row(llm); if (n % 25 === 0 || n === list.length || lastOfKind.has(r)) setTimeout(() => news(llm)); total(); },
  failed(llm, why) { $('state').textContent = `${llm.name} can't run here and is left out: ${why}`; row(llm); total(); },
};

/* What was written before stays below, newest first. Scrolled down, it stays where it is. */
function remember(r, reply) {
  const about = document.createElement('p'), said = document.createElement('p'), one = document.createElement('li');
  about.className = 'soft'; about.textContent = r.about; said.textContent = reply; one.append(about, said);
  $('before').prepend(one);
  while ($('before').children.length > 40) $('before').lastChild.remove();
}
const item = (text, kind) => { const li = document.createElement('li'); li.className = kind; li.textContent = text; return li; };
let view = null, shown = 0;
const { see, measured } = liveMap({ list, state, draw: v => { view = v; drawLive(); } });
/* What the numbers after the thoughts are, and how the map came along with practice. */
function drawHow({ marks, long, n, enough }) {
  $('track').textContent = marks.length ? `Right on practice stories it had not learned from: ${marks.map(m => `${Math.round(m.share)}% after ${m.n}`).join(', ')}.` : 'How often it is right shows after 25 stories.';
  $('sure').textContent = enough ? `The % after a thought: of ${n} ${long ? 'other test questions of 4 steps or more' : 'practice questions it had not learned from'}, how many it got right when it was about this sure. Only whole answers can be checked, not the thoughts in between.` : `Too few ${long ? 'longer questions' : 'questions'} so far to say how often a thought like this is right.`;
}
/* The newest thought is on top. Once there is an answer, the thoughts it does not rest on step back. */
function drawLive() {
  if ($('who').value || !view) return;
  const { llm, p, practised, of, lines, end, how } = view;
  $('q').textContent = `${p.question}\nThe map has practised on ${practised} of ${of} stories that ${llm} read.`;
  drawHow(how);
  const out = lines.map(l => item(l.text, (l.read ? 'read' : 'so') + (end?.answer && !l.used ? ' aside' : ''))).reverse();
  if (end) out.unshift(item(end.answer ? `The map says ${end.answer}. ${end.right ? 'That is right.' : `The right answer is ${p.answer}.`}` : `The map finds no answer. The right answer is ${p.answer}.`, 'end'));
  $('thread').replaceChildren(...out);
}
function watch() {
  const can = LLMS.filter(l => results[l.id]?.map), who = $('who');
  if (who.children.length !== can.length + 1) { const was = who.value; who.replaceChildren(new Option('Live', ''), ...can.map(l => new Option(`Test with ${l.name}`, l.id))); who.value = was; }
}
async function show() {
  const id = $('who').value, mine = ++shown;
  $('other').hidden = !id;
  if (!id) return drawLive();
  const t = results[id]?.map.threads; if (!t) return;
  const { p, r } = t[turn % t.length], how = await measured(LLMS.find(l => l.id === id), list.find(x => x.part === 'test' && x.p.id === p.id).p);
  if (mine !== shown) return;
  $('q').textContent = `${p.story}\n\n${p.question} The right answer is ${p.answer}. ${r.answer ? `The map says ${r.answer}.` : 'The map finds no answer.'}`;
  drawHow(how);
  $('thread').replaceChildren(...linesOf(r, how.level).filter(l => l.used).map(l => item(l.text, l.read ? 'read' : 'so')));
}

function drawFolder() {
  $('folder').textContent = !canPick ? 'This browser can\'t open folders, so the LLMs stay inside it. Chrome and Edge can.' : folderName() ? `The LLMs are kept in your folder “${folderName()}”.` : 'The LLMs go in a folder you pick, so other pages can use them too.';
  $('pick').hidden = !canPick; $('pick').textContent = folderName() ? 'Change folder' : 'Pick folder';
}
/* Asks for the folder, and says whether the page may go on. */
async function withFolder(ask) {
  try { await ask(); drawFolder(); return true; }
  catch (e) { $('state').textContent = e.name === 'AbortError' ? 'Pick a folder for the LLMs first, for example a new one called LLMs.' : `The browser did not open that folder: ${e.message}`; return false; }
}
$('pick').onclick = () => withFolder(pick);
$('go').onclick = async () => {
  if (going) { stop = true; $('go').disabled = true; $('state').textContent = 'Stopping after this answer.'; return; }
  $('go').disabled = true;
  const may = await withFolder(ready);
  $('go').disabled = false;
  if (!may) return;
  if (!resume) for (const s of Object.values(state)) { s.failed = null; s.tries = 0; }
  going = true; stop = false; $('go').textContent = 'Stop'; $('pick').disabled = true;
  let lock = null; const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the page still runs, but the computer may go to sleep */ } };
  const back = () => { if (going && document.visibilityState === 'visible') awake(); };
  document.addEventListener('visibilitychange', back); awake(); navigator.storage?.persist?.();
  try { const whole = await run({ data, llms: doing(), host }); if (whole) $('state').textContent = 'Everything is done. Press Save results and send the file to Claude.'; else $('state').textContent = 'Stopped. Start goes on where it was.'; }
  catch (e) {
    resume = null;
    $('state').textContent = noCard(e) || wasReset(e) ? 'Windows took the graphics card away and the browser can\'t get it back. Close every browser window, open this page again and press Start. If that doesn\'t help, restart the computer. Nothing is lost.' : `Something went wrong: ${e.message}. Start goes on where it was.`;
  }
  document.removeEventListener('visibilitychange', back); lock?.release?.();
  for (const l of doing()) { state[l.id].doing = ''; news(l); }
  going = false; $('pick').disabled = false; $('go').disabled = false; $('go').textContent = 'Start'; total();
};
$('save').onclick = () => {
  for (const l of LLMS) if (counts(l)) news(l); // the table only counts anew every 25 replies
  const out = { kind: 'map-against-llm', version: VERSION, troubles, llms: LLMS.map(l => { const s = state[l.id], r = results[l.id]; return { id: l.id, name: l.name, failed: s?.failed ?? null, times: s?.times ?? {}, tokensPerSecond: speed(s?.wrote), result: r && { alone: r.alone, best: r.best, fresh: r.fresh, map: r.map && { never: r.map.never, practised: r.map.practised, single: r.map.single } }, replies: Array.from(s?.replies ?? [], x => x ?? null) }; }) };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'map-against-llm-results.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('other').onclick = () => { turn++; show(); };
$('who').onchange = show;

for (const llm of LLMS) {
  const tr = document.createElement('tr'); tr.id = 'row-' + llm.id;
  tr.innerHTML = `<td><label><input type="checkbox"> <span></span></label><small></small><small id="speed-${llm.id}"></small></td><td class="m">–</td><td class="l">–</td><td>–</td><td>–</td>`;
  tr.querySelector('span').textContent = llm.name; tr.querySelector('small').textContent = `${llm.size.toFixed(1)} GB to download${llm.tight ? '. ' + llm.tight : ''}`;
  const box = tr.querySelector('input'); box.checked = !skipped.has(llm.id);
  box.onchange = () => { box.checked ? skipped.delete(llm.id) : skipped.add(llm.id); localStorage.setItem('map-against-llm-skip', JSON.stringify([...skipped])); total(); };
  $('rows').append(tr);
}
await recall(); drawFolder();
for (const llm of LLMS) { state[llm.id] = { replies: await kept(llm), times: {}, wrote: (await host.wrote(llm)) ?? { tokens: 0, ms: 0 }, failed: null, tries: 0 }; if (counts(llm)) news(llm); else row(llm); }
total();
if (resume) {
  for (const l of LLMS) { Object.assign(state[l.id], resume.llms[l.id]); row(l); }
  total();
  if (await allowed()) $('go').click();
  else $('state').textContent = 'Windows reset the graphics card. Press Start to go on: the browser asks for your folder again.';
}
