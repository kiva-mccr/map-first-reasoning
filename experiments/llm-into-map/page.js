/* The page around the first trial. Plain script, needs shared.js. */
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
    if (!stopping.signal.aborted) $('msg').textContent = e instanceof TypeError && /fetch|network/i.test(e.message) ? 'An LLM stopped answering. Open start-two-llms.bat again, then press Start. Nothing is lost.' : e.message;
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
