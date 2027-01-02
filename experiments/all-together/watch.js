/* What is there to watch: one story at a time, thought by thought, on the 3D map of the main page (views/). It only reads.
   Plain script, needs parts.js, shared.js of llm-into-map, and ThoughtViews. */
const KIND = {
  opens: 'What opens what',
  now: 'Where it is now',
  first: 'What comes first',
  opensNow: 'Locks and places',
  opensFirst: 'Locks and order',
  nest: 'Nested boxes',
  carry: 'Carried along',
  drop: 'Left behind',
  gifts: 'Who has it',
  giver: 'Who had it first',
  most: 'Who is the most',
  least: 'Who is the least',
  next: 'What happens next',
  cause: 'What set it off',
  cups: 'Which cup',
  kinds: 'What holds for a kind',
  mixCarry: 'Carried, in a box',
  mixGift: 'Given, in a place',
  mixLiar: 'Liar, in a place',
  test: 'Which test fits',
  suppose: 'Suppose it is so',
  counter: 'Who is wrong',
  plan: 'Where to go first',
  apart: 'Who is who',
  explain: 'What explains it',
  difference: 'What made the difference',
  agreement: 'What they share',
  either: 'One or the other',
  seen: 'Who saw it'
};
const kindOf = room => KIND[room.family] ?? room.family[0].toUpperCase() + room.family.slice(1);
const WORDINGS = 7; // shown around each move
const PATIENCE = 60000; // how long it waits for the next thought of a story before it shows another one
/* Smooth while someone is there. After three minutes without a hand on the page it draws only a few times a second, because
   two LLMs want the same graphics card. */
let touched = 0;
for (const e of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(e, () => (touched = performance.now()), { passive: true });
const watch = { brain: null, own: {}, taken: {}, seen: 0, rooms: new Map(), now: null, lit: null, timer: null, note: '', running: false };

/* ---------- what comes in ---------- */
/* Before the thoughts are sorted there is no map yet. Then the large LLM's own names for its moves make one, as they come. */
function link(from, to, room, state) {
  if (from === to) return;
  const id = `${from}>${to}`;
  if (!watch.brain) watch.own[id] = (watch.own[id] ?? 0) + 1;
  const ask = `${kindOf(room)}, ${state.sentence === ENDED ? 'working it out' : 'listening'}|${id}`;
  watch.taken[ask] = (watch.taken[ask] ?? 0) + 1;
}
const answers = ({ state, t }) => !!t.answer && state.sentence === ENDED; // before the end, an answer does not count
const moveOf = (state, t) => t.name ?? (answers({ state, t }) ? ANSWER : t.move || t.stage || 'think');
/* Which wording the map's memory used. */
function wordingOf(state, t) {
  if (t.by !== 'memory') return null;
  const w = (watch.brain?.memory?.sound[t.name] ?? []).find(w => {
    const x = say(w, state);
    return x && (x.add || x.answer) === (t.add || t.answer);
  });
  return w ? idOf(w) : null;
}
const idOf = w => `w:${w.name}:${w.sentence.join(' ')}`.replace(/>/g, '');
/* A thought as the stops it makes on the map: on to the next bit if it went on, then its kind, then the wording. */
function heard({ who, room, state: now, t }) {
  const state = structuredClone(now); // the one that comes in goes on changing
  let s = watch.rooms.get(room.id);
  const fresh = !state.at && !state.turn;
  // A story begun anew before it was finished goes on in the same thread, with the old thoughts taken back.
  if (!s || (fresh && s.done)) watch.rooms.set(room.id, (s = { who, room, steps: [], at: watch.seen, shown: !fresh }));
  // The same story from an earlier spot: the map looks for its mistake, or was shown it.
  const again = s.steps.findIndex(x => !x.undone && (x.state.at > state.at || (x.state.at === state.at && x.state.turn >= state.turn)));
  if (again >= 0) for (const x of s.steps.slice(again)) x.undone = true;
  const before = s.steps.findLast(x => !x.undone);
  const move = moveOf(state, t);
  const stops = [!before || before.state.at !== state.at ? READ : null, move, wordingOf(state, t)].filter(Boolean);
  const from = before ? before.move : READ;
  const ranked = watch.brain && t.name ? rank(watch.brain, state) : [];
  s.steps.push({ state, t, move, stops, from, ranked });
  [from, ...stops].reduce((a, b) => (link(a, b, room, state), b));
  s.done = answers({ state, t });
  s.heard = performance.now();
  watch.seen++;
  // Only a few stories are kept: the one on show and the newest.
  for (const [id, x] of watch.rooms) if (watch.rooms.size > 8 && x !== watch.now?.s && id !== room.id) watch.rooms.delete(id);
  if (!watch.timer) play();
}

/* ---------- played back at a speed one can follow ---------- */
/* The LLMs think several stories at once and faster than one can read. So one story is shown from its start to its end, then
   the newest one that has begun. */
function play() {
  const n = watch.now;
  let wait = views.pace;
  if (!n || (n.step >= n.s.steps.length && (n.s.done || performance.now() - n.s.heard > PATIENCE))) {
    const next = [...watch.rooms.values()].filter(s => s !== n?.s && !s.shown).sort((a, b) => b.at - a.at)[0];
    if (next) {
      next.shown = true;
      watch.now = { s: next, step: 0, stop: 0 };
      watch.lit = null;
    }
  } else if (n.step < n.s.steps.length) {
    const { stops, from } = n.s.steps[n.step];
    const a = n.stop ? stops[n.stop - 1] : from;
    if (a !== stops[n.stop]) watch.lit = `${a}>${stops[n.stop]}`;
    n.stop++;
    wait /= stops.length;
    if (n.stop >= stops.length) {
      n.stop = 0;
      n.step++;
    }
  } else wait = 300;
  watch.timer = setTimeout(play, wait);
  drawWatch();
}

/* ---------- the map ---------- */
const short = t => (t.length > 30 ? `${t.slice(0, 29).trimEnd()}…` : t);
const showWording = w => w.sentence.map(x => (typeof x === 'number' ? '…' : x)).join(' ').replace(/ ([^\w\s…])/g, '$1').replace(/[.,]$/, '');
const title = id => (id === READ ? 'Read on' : id === ANSWER ? 'Answer' : id[0].toUpperCase() + id.slice(1));
/* Dots and lines: [id, name, tip] and [from, to, strength]. */
function shape() {
  const b = watch.brain;
  if (!b) {
    const most = Math.max(1, ...Object.values(watch.own));
    const size = { [READ]: 0, [ANSWER]: 0 }; // the 3D map needs something to look at from the start
    for (const [id, n] of Object.entries(watch.own)) for (const x of id.split('>')) size[x] = (size[x] ?? 0) + n;
    const ids = Object.keys(size).sort((x, y) => size[y] - size[x]).slice(0, 40);
    return {
      dots: ids.map(id => [id, title(id), `${title(id)}. The large LLM's own name for this kind of thought.`]),
      lines: Object.entries(watch.own).map(([id, n]) => [...id.split('>'), Math.sqrt(n / most)]).filter(l => ids.includes(l[0]) && ids.includes(l[1]))
    };
  }
  const moves = [READ, ...b.moves.map(m => m.name), ANSWER];
  const dots = moves.map(id => [id, title(id), `${title(id)}. ${b.moves.find(m => m.name === id)?.does ?? ''}`]);
  const pulls = moves.flatMap(x => moves.map(y => [x, y, b.mind.pull[`after: ${x}`]?.[y] ?? 0])).filter(l => l[0] !== l[1] && l[2] > 0);
  const most = Math.max(1, ...pulls.map(l => l[2]));
  const lines = pulls.map(([x, y, p]) => [x, y, p / most]);
  for (const list of Object.values(b.memory?.sound ?? {}))
    for (const w of list.slice(0, WORDINGS)) {
      dots.push([idOf(w), showWording(w), `“${showWording(w)}” A wording the map knows by heart. It fitted ${w.good} times.`]);
      lines.push([w.name, idOf(w), Math.min(1, 0.25 + w.good / 30)]);
    }
  return { dots, lines };
}
/* Good and bad feelings about each move, over all moments. */
function feltNow() {
  const out = { comfort: {}, blame: {} };
  for (const all of Object.values(watch.brain?.on.feelings ? watch.brain.feelings.felt : {}))
    for (const [id, [good, bad]] of Object.entries(all)) {
      out.comfort[id] = (out.comfort[id] ?? 0) + good / 20;
      out.blame[id] = (out.blame[id] ?? 0) + bad / 20;
    }
  return out;
}
let chosen = null;
function picture() {
  // The other ways are hung on the thread anew at every drawing.
  for (const b of $('thread').querySelectorAll('.vtwig')) b.remove();
  const n = watch.now;
  const shown = n ? n.s.steps.slice(0, n.step + (n.stop ? 1 : 0)) : [];
  const live = shown.filter(x => !x.undone);
  const last = live.at(-1);
  const way = live.flatMap(x => [x.from, ...x.stops].slice(0, x === last && n.stop ? n.stop + 1 : 9).map((id, i, all) => (i ? `${all[i - 1]}>${id}` : null))).filter(Boolean);
  const used = new Set(way.flatMap(l => l.split('>')));
  const { dots, lines } = shape();
  const known = new Set(dots.map(d => d[0]));
  // What the thought has used is drawn even if it is not among the strongest.
  for (const id of used) if (!known.has(id)) dots.push([id, title(id.replace(/^w:[^:]*:/, '').replace(/\b\d+\b/g, '…')), '']);
  const ids = new Set(lines.map(l => `${l[0]}>${l[1]}`));
  const route = new Set(way);
  for (const id of route) if (!ids.has(id)) lines.push([...id.split('>'), 0.15]);
  const others = x => {
    const list = x?.ranked ?? [];
    const low = list.at(-1)?.pull ?? 0;
    const top = Math.max(1e-6, (list[0]?.pull ?? 0) - low);
    return list.map(r => ({ from: x.stops.at(0) === READ ? READ : x.from, to: r.name, name: title(r.name), weight: (r.pull - low) / top })).filter(r => r.to !== x.move && r.to !== r.from);
  };
  const near = others(last).slice(0, 3);
  const pulls = (last?.ranked ?? []).map(r => r.pull);
  const low = Math.min(...pulls);
  const own = pulls.length > 1 ? ((last.ranked.find(r => r.name === last.move)?.pull ?? low) - low) / (Math.max(...pulls) - low || 1) : 1;
  const lit = watch.lit && route.has(watch.lit) ? watch.lit : null;
  const held = feltNow();
  return {
    hormones: (watch.brain?.on ?? on).feelings ? ['comfort', 'blame'] : [],
    spot: () => null,
    lines: shown.map((x, i) => ({ n: i + 1, link: `${x.stops.at(0) === READ ? READ : x.from}>${x.move}`, ways: most => (x.undone ? [] : others(x).slice(0, most)) })),
    web: {
      key: watch.brain ? 'sorted' : 'own names',
      taken: watch.taken,
      hormones: held,
      count: watch.seen,
      kinds: ask => ({ [ask]: 1 }),
      fast: false,
      sparing: watch.running && performance.now() - touched > 180000,
      running: watch.running,
      lit,
      trail: [...used].filter(id => !lit?.split('>').includes(id)).concat(lit?.split('>') ?? []),
      share: own / (own + near.reduce((s, r) => s + r.weight, 0) || 1),
      ways: near,
      working: null,
      nodes: dots.map(([id, name, tip]) => ({ id, name: short(name), blur: 0, picked: chosen === id, tip, state: lit?.endsWith(`>${id}`) ? 'chosen' : used.has(id) ? 'used' : null })),
      links: lines.map(([from, to, weight]) => ({ from, to, weight, route: route.has(`${from}>${to}`), mine: chosen === from, tip: `${title(from)}, then ${title(to)}` }))
    }
  };
}

/* ---------- the thread ---------- */
const HOW_BY = { memory: 'from the map’s memory', tiny: 'words by the tiny LLM' };
function lineOf(x, i) {
  const li = make('li', `thought${x.undone ? ' undone' : ''}`);
  li.id = `line${i + 1}`;
  const body = make('div');
  const read = make('small', '', x.state.sentence === ENDED ? 'The story has ended' : x.state.sentence);
  const t = x.t;
  body.append(read, make('p', 'say', answers(x) ? `Answer: ${t.answer}` : t.add || t.thought || t.answer));
  const gone = t.old.map(n => x.state.board[n - 1]?.text).filter(Boolean);
  const notes = [title(x.move), HOW_BY[t.by], t.second && 'on second thought', t.again && 'after reading again', gone.length && `no longer true: ${gone.join('; ')}`, x.undone && 'taken back'];
  body.append(make('small', 'by', notes.filter(Boolean).join(', ')));
  li.append(make('span', 'num', i + 1), body);
  return li;
}
function drawWatch() {
  const n = watch.now;
  const list = $('thread');
  const verdict = $('verdict');
  const shown = n ? n.s.steps.slice(0, n.step + (n.stop ? 1 : 0)) : [];
  const as = n ? `${n.s.room.id}/${shown.length}/${shown.filter(x => x.undone).length}/${n.stop > 1 || !n.stop}` : '';
  if (list.dataset.as !== as) {
    list.dataset.as = as;
    const given = n ? [n.s.room.told, n.s.room.ask].map(text => (li => (li.append(make('span', 'num'), (d => (d.append(make('p', '', text)), d))(make('div'))), li))(make('li', 'given'))) : [];
    list.replaceChildren(...given, ...shown.map(lineOf));
    const end = n && !n.stop && shown.length && answers(shown.at(-1)) && shown.length === n.s.steps.length ? shown.at(-1).t.answer : null;
    const ok = end && isAnswer(end, n.s.room.answer);
    verdict.className = end ? (ok ? 'right' : 'wrong') : '';
    verdict.textContent = end ? (ok ? `Right, ${end}.` : `Wrong, it said ${end}. The answer is ${n.s.room.answer}.`) : '';
  }
  $('mapnote').textContent = watch.note;
  $('mapname').textContent = n ? `${n.s.who}: ${kindOf(n.s.room).toLowerCase()}` : 'Nobody is thinking yet';
  views.draw();
  if (chosen) drawPicked();
}
/* ---------- what is being written right now ---------- */
const WHO = { big: 'Large LLM', tiny: 'Tiny LLM' };
const askedOf = w => w.messages.findLast(m => m.role === 'user' && m.content.includes('\nSentence: '))?.content ?? '';
/* The thought the story on show is waiting for, if an LLM is writing it. */
function nextThought() {
  const n = watch.now;
  if (!n || n.step < n.s.steps.length || n.s.done) return null;
  const last = n.s.steps.at(-1)?.t.thought;
  const told = sentences(n.s.room.told);
  return [...writing.big, ...writing.tiny].find(w => {
    const q = askedOf(w);
    const at = q.split('\nSentence: ').at(-1).split('\n')[0];
    return q.includes(`Question: ${n.s.room.ask}\n`) && (at === ENDED ? q.includes(`Last thought: ${last}`) : told.includes(at));
  });
}
function drawWriting() {
  for (const who in WHO) {
    const newest = [...writing[who]].findLast(w => w.text);
    const row = $(`writing-${who}`);
    row.children[1].textContent = `${speed(who)} tokens/s`;
    if (newest) row.children[2].firstChild.textContent = newest.text.replace(/\s*\n\s*/g, ', ');
    row.classList.toggle('idle', !newest);
  }
  const list = $('thread');
  const now = nextThought();
  const had = list.querySelector('.now');
  if (!now?.text) return had?.remove();
  const li = had ?? make('li', 'thought now');
  const field = k => now.text.match(new RegExp(`^\\W*${k}\\W*:[ \\t*]*(.*)$`, 'im'))?.[1] ?? '';
  const words = field('answer').replace(/^(none)?$/i, '') || field('thought') || `${title(field('move') || 'Thinking')} …`;
  if (!had) {
    const body = make('div');
    body.append(make('small', '', 'Writing now'), make('p', 'say'));
    li.append(make('span', 'num'), body);
    list.append(li);
  }
  li.querySelector('.say').textContent = words;
}
setInterval(drawWriting, 150);
function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function drawPicked() {
  const box = $('picked');
  const d = chosen && shape().dots.find(x => x[0] === chosen);
  box.hidden = !d;
  if (!d) return;
  const pull = watch.brain?.mind.pull ?? {};
  const why = Object.entries(pull).filter(([s, p]) => p[chosen] > 0.3 && s !== 'always').sort((a, b) => b[1][chosen] - a[1][chosen]).slice(0, 5).map(([s]) => s.replace(/^word: (.*)$/, 'the word “$1”').replace(/^could: /, 'memory could write: '));
  box.replaceChildren(make('h3', '', d[1]), make('p', '', d[2]), ...(why.length ? [make('p', 'soft', `It comes up most with: ${why.join('; ')}.`)] : []));
}
/* The 2D map: the moves in their lobes, as buttons. */
const ROWS = ['hear', 'place', 'solve', 'check'];
function drawFlat() {
  const moves = watch.brain?.moves ?? [];
  const row = k => [...(k === 'hear' ? [READ] : []), ...moves.filter(m => m.stage === k).map(m => m.name), ...(k === 'check' ? [ANSWER] : [])];
  $('web').replaceChildren(
    ...ROWS.map(k => {
      const d = make('div', 'lobe');
      d.append(make('b', '', title(k)), ...row(k).map(id => Object.assign(make('button', 'move', title(id)), { ariaPressed: String(chosen === id), type: 'button', onclick: () => pick(id) })));
      return d;
    })
  );
}
function pick(id) {
  chosen = chosen === id ? null : id;
  drawFlat();
  drawPicked();
  views.draw();
}
const views = ThoughtViews.join({ plain: true, instead: picture, paced: () => true, redraw: () => (($('thread').dataset.as = ''), drawWatch()), onPick: pick });
