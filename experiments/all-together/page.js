/* The page around all parts together. Plain script, needs shared.js of llm-into-map and watch.js. What the large LLM thought in the first
   trial is kept under the same names in the same place, so it is used here too. */
const STEPS = [
  ['think', 'The large LLM thinks through stories'],
  ['sort', 'It sorts its thoughts into moves'],
  ...Array.from({ length: ROUNDS }, (_, k) => [`round${k}`, `Practice, round ${k + 1} of ${ROUNDS}`]),
  ['test', 'Test on stories nobody practised on']
];
const at = {};
function steps() {
  $('steps').innerHTML = STEPS.map(([k, name]) => {
    const [n, of, more] = at[k] ?? [0, 0, ''];
    return `<li><span>${name}</span><span>${of ? (n === of ? 'done' : `${n} of ${of}`) : ''}</span><i class="bar"><i style="width:${of ? (100 * n) / of : 0}%"></i></i><small>${safe(more)}</small></li>`;
  }).join('');
  const now = STEPS.findLast(([k]) => at[k]?.[1]);
  const [n, of, more] = now ? at[now[0]] : [];
  watch.note = now ? `${now[1]}: ${n} of ${of}. ${more ?? ''}` : 'Press Start. Until the large LLM has sorted its thoughts, the map shows its own names for them.';
}

const saved = JSON.parse(localStorage.getItem('all-together-parts') ?? 'null') ?? {};
const on = Object.fromEntries(PARTS.map(([k]) => [k, saved[k] ?? true]));
$('parts').innerHTML = `${PARTS.map(([k, name, does]) => `<label><input type="checkbox" data-part="${k}"${on[k] ? ' checked' : ''}><b>${name}</b><small>${does}</small></label>`).join('')}`;
$('parts').onchange = e => {
  on[e.target.dataset.part] = e.target.checked;
  localStorage.setItem('all-together-parts', JSON.stringify(on));
};

const percent = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '');
function rounds(log) {
  const row = r => `<tr><td>Round ${r.round}</td><td>${r.right} of ${r.of}</td><td>${r.own}</td><td>${r.shown}</td><td>${percent(r.memory, 1)}</td><td>${r.coach ? (r.coach.kept ? `${r.coach.lessons} kept` : `${r.coach.lessons} dropped`) : 'none'}</td></tr>`;
  $('rounds').innerHTML = `<h2>Practice</h2><table><tr><th></th><th>Right at once</th><th>Mended by itself</th><th>Mended by the large LLM</th><th>Words from memory</th><th>Coach's lessons</th></tr>${log.map(row).join('')}</table>`;
}
function table({ sides, results }) {
  const held = g => ROOMS.filter(r => r.held && r.group === g).map(r => r.id);
  const cells = side => {
    const r = results[side];
    const share = (g, is) => percent(held(g).filter(i => r[i].is === is).length, held(g).length);
    const all = Object.values(r);
    const sure = all.filter(x => x.sure >= 0.5);
    const words = all.reduce((n, x) => n + x.words, 0);
    return [share('rooms', 'right'), share('rooms', 'tempting'), share('older', 'right'), side === 'whole' ? '' : percent(sure.filter(x => x.is === 'right').length, sure.length), percent(all.reduce((n, x) => n + x.memory, 0), words)];
  };
  const heads = ['', `${held('rooms').length} rooms`, 'Tempting', `${held('older').length} older`, 'Right when sure', 'Words from memory'];
  $('result').innerHTML = `<h2>Right on stories nobody practised on</h2><table><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr>${sides.map(([s, name]) => `<tr><td>${name}</td>${cells(s).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table><p class="soft">In the rooms, luck between the right and the tempting answer would give 50%.</p>`;
}
let notes = {};
const tested = {};
function tell(what, ...x) {
  if (what === 'see') return heard(x[0]);
  if (what === 'map') {
    const first = !watch.brain;
    watch.brain = x[0].brain;
    if (first) Object.assign(watch, { taken: {}, now: null, lit: null }), watch.rooms.clear();
    drawFlat();
    const { same, of } = x[0].check;
    at.sort = [at.sort[0], at.sort[1], of && `In runs it had not learned from, the map picks the large LLM's move ${same} of ${of} times`];
  } else if (what === 'round') rounds(x[0]);
  else if (what === 'tries') at[`round${x[0]}`] = [x[1], x[2], ''];
  else if (what === 'test') {
    const [side, n, of, right] = x;
    tested[side] = [n, of, right ?? 0];
    const list = Object.values(tested);
    at.test = [list.filter(t => t[0] === t[1]).length, sideCount(), `${n} of ${of} stories, ${right ?? 0} right`];
  } else at[what] = x;
  steps();
}
const sideCount = () => 3 + ['memory', 'ahead', 'reread', 'second', 'feelings'].filter(k => on[k]).length;

/* ---------- running ---------- */
let lock = null;
const buttons = () => {
  $('go').disabled = watch.running;
  $('stop').disabled = !watch.running;
  $('parts').disabled = watch.running;
};
$('go').onclick = async () => {
  watch.running = true;
  stopping = new AbortController();
  $('msg').textContent = $('msg').className = '';
  $('result').textContent = $('rounds').textContent = '';
  for (const o of [at, tested]) for (const k in o) delete o[k];
  buttons();
  try {
    await Promise.all([ready('big'), ready('tiny')]);
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    $('save').disabled = false;
    const out = await runAll({ rooms: ROOMS, on: { ...on }, big: asker('big'), tiny: asker('tiny'), keep, tell });
    notes = out;
    table(out);
    $('msg').className = 'good';
    $('msg').textContent = 'Done. Press "Save results" and send the file back.';
  } catch (e) {
    if (!stopping.signal.aborted) $('msg').textContent = e instanceof TypeError && /fetch|network/i.test(e.message) ? 'An LLM stopped answering. Open start-two-llms.bat again, then press Start. Nothing is lost.' : e.message;
    stopping.abort();
  }
  lock?.release();
  watch.running = false;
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
  a.download = 'all-together-results.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 9000);
};
kept('readonly', s => s.count()).then(n => {
  if (!n) return;
  $('go').textContent = 'Go on';
  $('save').disabled = false;
});
steps();
drawFlat();
drawWatch();
// It opens in 3D. The switch beside the map goes back to the flat one.
$('mapname').parentElement.querySelector('.vswitch button:last-child').click();
