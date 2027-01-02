/* ----- what Relay draws: the words of its map in 2D and 3D, the thread, the graph and its test ----- */
const capital = s => s[0].toUpperCase() + s.slice(1);
const count = (n, one, more = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;

/* The same page, in this setup's words. */
const WORDING = [
  ['hmodel', 'What reads the stories'],
  ['all', `Run ${RUN}`],
  ['one', 'Run one question']
];
const USUAL = { hmodel: $('hmodel').textContent, none: $('model').options[0].textContent };
let dressed = false;
function dress() {
  const on = relayOn();
  if (on === dressed) return;
  dressed = on;
  document.body.classList.toggle('relay', on);
  if (on !== picked in kinNodes) picked = null;
  $('hmodel').textContent = on ? WORDING[0][1] : USUAL.hmodel;
  $('model').options[0].textContent = on ? 'No LLM: the facts each story was made from' : USUAL.none;
  $('reset').title = on ? 'Starts a new Relay map. Your other map stays.' : '';
  if (on) USUAL.testsum = $('testsum').textContent;
  else $('testsum').textContent = USUAL.testsum;
  $('web').style.minHeight = '';
  if (on) {
    points = [];
    listQuestions();
    $('board').hidden = true;
    for (const id of ['coachbox', 'picked', 'grownbox', 'concepts', 'asideline']) $(id).hidden = true;
  }
}
function setButtons() {
  const busy = !!running || loading;
  for (const id of ['kinpuzzle', 'kinset', 'kinload']) $(id).disabled = busy;
  for (const id of Object.keys(SWITCH)) if (id !== 'patterns') $(id).disabled = true;
  $('preset').disabled = true;
  $('patterns').disabled = busy;
  $('runtests').disabled = loading || !ready() || (!!running && running !== 'runtests') || !map.seen;
  $('runtests').textContent = running === 'runtests' ? 'Stop the test' : 'Test on longer questions';
  if (running !== 'one') $('one').textContent = WORDING[2][1];
  if (running !== 'all') $('all').textContent = WORDING[1][1];
}
function listQuestions() {
  $('kinset').replaceChildren(
    new Option(OWN.name, 'own'),
    ...(file ? [new Option(`${file.name}, ${file.practice.length} to practise`, 'file')] : [])
  );
  $('kinset').value = chosen;
  const groups = {};
  for (const p of tests()) {
    groups[p.hops] ??= make('optgroup');
    groups[p.hops].label = `Held back, ${p.hops} steps`;
    groups[p.hops].append(new Option(p.question, p.id));
  }
  $('kinpuzzle').replaceChildren(new Option('The next one to practise, 2 or 3 steps', ''), ...Object.values(groups));
}

/* ----- the map ----- */
const wordLinks = () => (links ??= RELAY.drawLinks(map));
const kinNodes = {};
for (const word of RELAY.WORDS.flat()) {
  const b = make('button', 'node', capital(word));
  b.onclick = () => {
    picked = picked === word ? null : word;
    draw();
  };
  b.dataset.word = word;
  $('kinnodes').append(b);
  kinNodes[word] = b;
}
/* Where a thought is now: the last one, the pathways used so far, and the one that is lit. A thought rests on two facts. The
   lit pathway starts from the one that was itself worked out, so that it goes on from the thought before. */
function where() {
  const so = view?.lines.slice(0, view.at) ?? [];
  const now = so.at(-1) ?? null;
  const from = f => f.from.find(g => g.from && g.word !== f.word) ?? f.from.find(g => g.word !== f.word) ?? null;
  const wayOf = f => `${(from(f) ?? f).word}>${f.word}`;
  return { so, now, route: new Set(so.flatMap(pathOf)), lit: now && from(now) ? wayOf(now) : null, wayOf };
}
const otherWords = f =>
  [...(map.steps.get(f.need)?.words ?? [])]
    .filter(([word, n]) => word !== f.word && n >= 0.1 && word in kinNodes)
    .sort((a, b) => b[1] - a[1])
    .map(([word, n]) => ({ word, pull: n / (map.steps.get(f.need).tries + RELAY.HOW.doubt) }));
/* Links as both views draw them. A pathway in use always shows, even if the map has changed its mind since. */
function shownLinks(route) {
  const list = new Map(wordLinks().map(l => [l.from + '>' + l.to, l]));
  for (const id of route)
    if (!list.has(id)) {
      const [from, to] = id.split('>');
      if (from in kinNodes && to in kinNodes) list.set(id, { from, to, pull: 0.1 });
    }
  return list;
}
/* Everything the 3D map and the thread's branches need, in the shape of views/3d/join.js. */
function picture() {
  const { so, now, route, lit, wayOf } = where();
  const list = shownLinks(route);
  const used = new Set([...route].flatMap(id => id.split('>')));
  if (now) used.add(now.word);
  const ends = lit ? lit.split('>') : now ? [now.word] : [];
  const waysOf = f =>
    otherWords(f).map(o => ({
      from: wayOf(f).split('>')[0],
      to: o.word,
      name: capital(o.word),
      weight: o.pull,
      would: `${f.who} is the ${o.word} of ${f.whom}`
    }));
  const wins = now ? (map.steps.get(now.need)?.words.get(now.word) ?? 0) : 0;
  const all = now ? (map.steps.get(now.need)?.tries ?? 0) : 0;
  return {
    hormones: [],
    spot: id => kinNodes[id],
    lines: so.map((f, i) => ({ n: i + 1, link: wayOf(f), ways: most => waysOf(f).slice(0, most) })),
    web: {
      key: map,
      taken: SET.patterns === 'on' ? map.taken : null,
      hormones: {},
      count: map.seen,
      kinds: answer => ({ [capital(answer)]: 1 }),
      fast: quick,
      sparing: false,
      running: !!running,
      lit,
      trail: [...[...used].filter(w => !ends.includes(w)), ...ends],
      share: all ? wins / all : 1,
      ways: now ? waysOf(now).slice(0, 3) : [],
      working: null,
      nodes: Object.keys(kinNodes).map(word => ({
        id: word,
        name: capital(word),
        blur: 0,
        picked: picked === word,
        tip: `${capital(word)}. Lines lead to what it helps to work out.`,
        state: now?.word === word ? 'chosen' : used.has(word) ? 'used' : null
      })),
      links: [...list].map(([id, l]) => ({
        from: l.from,
        to: l.to,
        weight: l.pull,
        route: route.has(id),
        mine: picked === l.from,
        tip: `“${capital(l.from)}” helps to work out “${l.to}”`
      }))
    }
  };
}
/* The flat map: one row for each generation. */
const ROW = 78;
const MOST_LINES = 40;
function drawFlat() {
  const box = $('web');
  box.style.height = RELAY.WORDS.length * ROW + 'px';
  const wide = box.classList.contains('vflat') ? 0 : box.clientWidth;
  const { now, route } = where();
  const used = new Set([...route].flatMap(id => id.split('>')));
  const spots = {};
  const known = new Set(wordLinks().flatMap(l => [l.from, l.to]));
  RELAY.WORDS.forEach((row, y) =>
    row.forEach((word, x) => {
      const b = kinNodes[word];
      spots[word] = [((x + 0.5) / row.length) * 100, (y + 0.5) * ROW];
      b.style.left = spots[word][0] + '%';
      b.style.top = spots[word][1] + 'px';
      b.classList.toggle('used', used.has(word) && now?.word !== word);
      b.classList.toggle('chosen', now?.word === word);
      b.classList.toggle('asleep', !known.has(word));
      b.title = known.has(word) ? '' : 'The map has learned nothing about this yet';
      b.setAttribute('aria-pressed', String(picked === word));
    })
  );
  const svg = $('kinlinks');
  svg.textContent = '';
  if (!wide) return;
  svg.setAttribute('viewBox', `0 0 ${wide} ${RELAY.WORDS.length * ROW}`);
  const on = ([id, l]) => route.has(id) || picked === l.from || picked === l.to;
  const all = [...shownLinks(route)].sort((a, b) => b[1].pull - a[1].pull);
  const list = [
    ...all
      .filter(x => !on(x))
      .slice(0, MOST_LINES)
      .reverse(),
    ...all.filter(on)
  ];
  for (const [id, l] of list) {
    const [a, b] = [l.from, l.to].map(w => [(spots[w][0] / 100) * wide, spots[w][1], kinNodes[w]]);
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const bend = Math.min(40, Math.hypot(dx, dy) * 0.16) / Math.hypot(dx, dy);
    const c = [(a[0] + b[0]) / 2 - dy * bend, (a[1] + b[1]) / 2 + dx * bend];
    const edge = ([x, y, n]) => {
      const [ex, ey] = [c[0] - x, c[1] - y];
      const k = Math.min(
        (n.offsetWidth / 2 + 3) / (Math.abs(ex) || 1e-6),
        (n.offsetHeight / 2 + 3) / (Math.abs(ey) || 1e-6),
        1
      );
      return `${(x + ex * k).toFixed(1)} ${(y + ey * k).toFixed(1)}`;
    };
    const mine = route.has(id) ? ' on' : on([id, l]) ? ' mine' : '';
    const line = svgEl(
      'path',
      { d: `M${edge(a)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${edge(b)}`, class: 'link' + mine },
      svg
    );
    line.style.strokeWidth = (0.5 + l.pull * 5).toFixed(1);
    line.style.opacity = mine ? 1 : picked ? 0.05 : Math.max(0.05, l.pull * 0.6 - 0.1).toFixed(2);
    if (mine) line.setAttribute('marker-end', `url(#${mine === ' on' ? 'tipOn' : 'tipMine'})`);
  }
}
/* A picked word: the steps that end in it. */
function drawWord() {
  const box = $('picked');
  box.textContent = '';
  box.hidden = !picked;
  if (!picked) return;
  const list = RELAY.rulesFor(map, picked);
  box.append(make('h3', '', capital(picked)));
  if (!list.length) {
    box.append(make('p', '', 'The map has not learned when someone is this.'));
    return;
  }
  box.append(make('p', '', `When it thinks that A is the ${picked} of C, surest first:`));
  const ul = make('ul', 'rules');
  for (const r of list) {
    const li = make('li');
    const bar = make('span', 'bar');
    const i = make('i');
    i.style.width = r.trust * 100 + '%';
    bar.append(i);
    li.append(make('span', 'to', r.says), bar, make('span', 'val', r.trust.toFixed(2)));
    ul.append(li);
  }
  box.append(ul);
}

/* ----- the thread ----- */
const factSays = ([who, word, whom]) => `${whom}’s ${word} is ${who}`;
/* Each pair of people once, the way round the sentence most likely meant it. */
function readAs(facts) {
  const seen = new Set();
  return facts
    .filter(([a, , b]) => !seen.has(a + '|' + b) && seen.add(a + '|' + b) && seen.add(b + '|' + a))
    .map(factSays)
    .join('; ');
}
const shareSays = f => {
  const s = view.share(f.sure);
  return s === null ? '' : ` ${pct(s)}`;
};
function drawKinThread() {
  const box = $('thread');
  box.textContent = '';
  const v = $('verdict');
  v.className = '';
  v.textContent = '';
  if (!view) {
    v.textContent = 'No question left to practise here.';
    return;
  }
  const { p } = view;
  const story = make('li', 'given');
  const body = make('div');
  const read = make('div', 'readas');
  read.id = 'kinread';
  body.append(make('p', 'tale', p.story), read);
  story.append(make('span', 'num'), body);
  const ask = make('li', 'given');
  const asks = make('div');
  asks.append(make('p', '', p.question));
  ask.append(make('span', 'num'), asks);
  box.append(story, ask);
  drawReading();
  const so = view.lines.slice(0, view.at);
  so.forEach((f, i) => {
    const li = make('li', 'thought');
    const say = make('p', 'say', `${f.from.map(RELAY.asSentence).join(', and ')}. So ${RELAY.asSentence(f)}.`);
    const share = shareSays(f);
    if (share) {
      const s = make('span', 'kinsure', share);
      s.title = 'How often its answers were right when it was about this sure';
      say.append(s);
    }
    const inside = make('div');
    inside.append(say);
    li.id = 'line' + (i + 1);
    li.append(make('span', 'num', i + 1), inside);
    box.append(li);
  });
  if (!view.r) {
    v.textContent = running ? '' : 'Press Step to read this story.';
    return;
  }
  if (view.at < view.lines.length) return;
  v.className = view.right ? 'right' : 'wrong';
  v.textContent =
    (view.right
      ? `Right, ${p.answer}.`
      : `${view.r.answer ? `Wrong, it said ${view.r.answer}` : 'It found no answer'}. The answer is ${p.answer}.`) +
    (p.held
      ? ' This question is held back, so the map learned nothing from it.'
      : view.learned
        ? ' It answered before it was told, and has practised with this question since.'
        : '') +
    (view.spare > 0 ? ` It also had ${count(view.spare, 'thought')} that the answer didn’t need.` : '');
}
const nowReading = () => view?.reading !== null && view?.reading !== undefined;
function drawReading() {
  const box = document.getElementById('kinread');
  if (!box) return;
  box.textContent = view.facts
    ? view.facts.length
      ? `Read as: ${readAs(view.facts)}.`
      : 'Read as: no facts at all.'
    : nowReading()
      ? `${view.reading < 0 ? 'Reading a part again' : 'Reading'}: ${said || '…'}`
      : '';
}
/* The LLM writes many words a second, so only the words that changed are drawn, a few times a second. */
let hearing = null;
function hearSoon() {
  hearing ??= setTimeout(() => {
    hearing = null;
    if (!relayOn()) return;
    if (nowReading()) drawReading();
    $('mapnote').textContent = noteSays();
  }, 100);
}
function noteSays() {
  if (running && using() && said)
    return running === 'runtests'
      ? 'The LLM is reading a story of the test.'
      : nowReading()
        ? 'The LLM is reading this story.'
        : `Meanwhile the LLM reads the next story: ${said.split('\n').at(-1)}`;
  const { now } = where();
  if (now) return `From “${now.from[0].word}” and “${now.from[1].word}” it works out “${now.word}”.`;
  return map.steps.size
    ? 'Each dot is a family word. A line means that one fact helps to work out the other. Press a word to see how.'
    : 'This map knows nothing yet. Every word and line in it will come from practice.';
}

/* ----- the graph: the share right of the last fifty first tries ----- */
const OVER = 50;
const LEAST = 10;
function drawKinScores() {
  const svg = $('chart');
  const [W, H] = [svg.clientWidth, svg.clientHeight];
  const { tried, seen } = map;
  const lately = tried.slice(-OVER);
  $('scorenote').textContent = !seen
    ? 'No questions yet. Each one is answered before the map is told the answer.'
    : seen < LEAST
      ? `${count(seen, 'question')} so far.`
      : `After ${count(seen, 'question')}: ${pct(average(lately))} of the last ${lately.length} right, each before the map learned from it.`;
  $('cost').textContent = sureSays();
  if (!W) return;
  const [L, R, top, base] = [44, 12, 10, H - 26];
  const first = seen - tried.length;
  const X = n => L + ((n - first) / Math.max(1, tried.length)) * (W - L - R);
  const Y = x => base - x * (base - top);
  svg.textContent = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  for (const x of [0, 0.5, 1]) {
    svgEl('line', { x1: L, x2: W - R, y1: Y(x), y2: Y(x), class: 'grid' }, svg);
    svgEl('text', { x: L - 8, y: Y(x) + 4, 'text-anchor': 'end' }, svg, pct(x));
  }
  svgEl('text', { x: L, y: H - 6 }, svg, first ? `After ${first.toLocaleString('en')}` : 'Start');
  if (tried.length < LEAST) return;
  const sums = [0];
  for (const x of tried) sums.push(sums.at(-1) + x);
  const every = Math.max(1, Math.ceil(tried.length / 600));
  const line = [];
  for (let n = LEAST; n <= tried.length; n++)
    if (n === tried.length || n % every === 0) {
      const from = Math.max(0, n - OVER);
      line.push([X(first + n), Y((sums[n] - sums[from]) / (n - from))]);
    }
  svgEl('path', { d: 'M' + line.map(p => p.map(x => x.toFixed(1)).join(' ')).join('L'), class: 'trace' }, svg);
  const [cx, cy] = line.at(-1);
  svgEl('circle', { cx, cy, r: 4.5, class: 'dot' }, svg);
  svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, count(seen, 'question'));
}
function sureSays() {
  if (view?.p.held)
    return level.long.length
      ? `The % after a thought: of the longer questions in the last test, how many it got right when it was about this sure.`
      : 'Run the test below to see how often it is right on questions this long.';
  return level.cases
    ? `The % after a thought: of ${level.cases} practice questions it had not learned from, how many it got right when it was about this sure.`
    : `After ${RELAY.GROUP} questions, each thought also shows how often the map is right when it is this sure.`;
}

/* ----- the test ----- */
const testSays = () =>
  !map.seen
    ? 'Let the map practise first. The test then asks longer questions, of 4 to 10 steps, which it never learns from.'
    : !tested
      ? `${tests().length} questions of 4 to 10 steps. The map practises only 2 and 3 steps, and learns nothing from this test.${using() ? ' The LLM has to read them first, which takes a while.' : ''}`
      : `${pct(tested.rows.reduce((n, r) => n + r.right, 0) / tested.rows.reduce((n, r) => n + r.n, 0))} right on questions longer than it ever practised, after ${count(tested.seen, 'question')} of practice, ${tested.reader === 'none' ? 'with the facts the stories were made from or came with' : `read by ${nameOf(tested.reader)}`}.`;
function drawTest() {
  if (running !== 'runtests') $('testsum').textContent = testSays();
  $('kintest').replaceChildren(
    ...(tested?.rows ?? []).map(r => {
      const d = make('div', 'hbar');
      const bar = make('span', 'bar');
      const i = make('i');
      i.style.width = (100 * r.right) / r.n + '%';
      bar.append(i);
      d.append(make('span', '', `${r.hops} steps, ${r.n} asked`), bar, make('span', 'val', pct(r.right / r.n)));
      return d;
    })
  );
}

function drawAll() {
  dress();
  $('mapname').textContent =
    `Relay map ${map.seed}, ${count(map.seen, 'question')} seen, ${count(map.steps.size, 'step')} learned`;
  $('mapnote').textContent = noteSays();
  drawKinThread();
  drawFlat();
  drawWord();
  drawKinScores();
  drawTest();
  $('kinpuzzle').value = view?.p.held ? view.p.id : '';
  views.draw();
  $('step').textContent = view?.done || !view ? 'Next question' : 'Step';
}
