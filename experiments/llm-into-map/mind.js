/* The thought map: which move comes next. Plain script, needs think.js before it.
   A dot is a move. It learns how strongly each sign of the moment pulls to each move, from the large LLM's sorted thoughts
   and from its corrections. The strongest pull wins. No LLM is asked for that. */
const SMALL = new Set('a an the of to in on at is are was it its you your i and or but if then so that this there here for with from by be been has have had do does did not no never now only must need needs can will would what which who where when how get gets got into out up down off one way after before'.split(' '));

/* The things a text names: what stands between small words, as "glass key" or "basket", and names of people. */
function things(text) {
  const out = new Set();
  for (const m of text.matchAll(/\b(?!^)[A-Z][a-z]+\b|^[A-Z][a-z]+(?= (?:has|is|went|put|took|picked|carried)\b)/g)) out.add(m[0].toLowerCase());
  let run = [];
  const close = () => {
    if (run.length) out.add(run.slice(-2).join(' '));
    run = [];
  };
  for (const w of plain(text).split(' ')) SMALL.has(w) ? close() : run.push(w);
  close();
  return out;
}
const touch = (a, b) => {
  const A = things(a);
  return [...things(b)].some(x => A.has(x));
};
/* The words of a sentence without the names: how it is put, and with it what kind of thing happens. */
const wording = text => new Set(plain(text.replace(/\b(?!^)[A-Z][a-z]+/g, '')).split(' ').filter(Boolean));

/* What the map sees of the moment. All of it is read off by code. */
function signs(s) {
  const live = s.board.filter(f => !f.gone);
  const ended = s.sentence === ENDED;
  const fact = live.at(-1)?.text ?? '';
  const spot = ended ? 'the story has ended' : s.turn ? 'same sentence' : 'new sentence';
  const list = ['always', spot, `after: ${s.prev}`, `after: ${s.prev}, ${spot}`];
  const say = (on, text) => on && list.push(text, `${text}, ${spot}`);
  const met = live.filter(f => touch(f.text, s.sentence)).length;
  say(!ended && met > 0, `the sentence meets ${met > 1 ? 'two or more facts' : 'one fact'} on the board`);
  // The words themselves: how a sentence is put hints at what to do with it.
  if (!ended) for (const w of wording(s.sentence)) list.push(`word: ${w}${s.turn ? ', same sentence' : ''}`);
  say(!ended && touch(s.ask, s.sentence), 'the sentence names something asked about');
  say(fact && touch(s.ask, fact), 'the newest fact names something asked about');
  say(live.slice(0, -1).some(f => touch(f.text, fact)), 'the newest fact shares something with another');
  say(s.idle > 0, 'the last thought brought nothing new');
  say(s.turn >= 2, 'two or more thoughts here already');
  return list;
}

const newMind = moves => ({ moves, pull: {} });
function strength(mind, list, move) {
  return list.reduce((sum, x) => sum + (mind.pull[x]?.[move] ?? 0), 0);
}
function allowed(mind, s) {
  const ended = s.sentence === ENDED;
  if (ended) return mustAnswer(s) ? [ANSWER] : [...mind.moves.map(m => m.name), ANSWER];
  if (!s.turn) return mind.moves.map(m => m.name);
  return s.turn >= MOST.perSentence ? [READ] : [...mind.moves.map(m => m.name), READ];
}
function choose(mind, s, list = signs(s)) {
  return allowed(mind, s)
    .map(name => ({ name, pull: strength(mind, list, name) }))
    .sort((a, b) => b.pull - a.pull);
}
function nudge(mind, list, move, by) {
  for (const x of list) {
    mind.pull[x] ??= {};
    mind.pull[x][move] = (mind.pull[x][move] ?? 0) + by;
  }
}
/* The moments of a sorted run, with "read the next bit" and "give the answer" as moves of their own. */
function moments(trail) {
  const out = [];
  let prev = 'start';
  trail.forEach((t, i) => {
    const ended = t.state.sentence === ENDED;
    const name = ended && t.answer ? ANSWER : t.name;
    if (!name) return;
    out.push({ state: { ...t.state, prev }, name, thought: t });
    prev = name;
    const next = trail[i + 1];
    if (!next || next.state.at === t.state.at) return;
    const s = structuredClone(t.state);
    apply(s, structuredClone(t));
    s.turn++;
    s.idle = t.useful ? 0 : (t.state.idle ?? 0) + 1;
    out.push({ state: { ...s, prev }, name: READ });
    prev = READ;
  });
  return out;
}
/* Learns from a list of moments. Only where the map would have picked another move does anything change: the right one
   gains, the one it picked loses. The result is the average over all rounds, so the last moments don't weigh more. */
function teach(mind, list, rounds = 20) {
  for (const m of list) m.signs ??= signs(m.state);
  const sum = {};
  mind.pull = {};
  for (let k = 0; k < rounds; k++) {
    for (const m of list) {
      const first = choose(mind, m.state, m.signs)[0].name;
      if (first === m.name) continue;
      nudge(mind, m.signs, m.name, 1);
      nudge(mind, m.signs, first, -1);
    }
    for (const x in mind.pull) for (const y in mind.pull[x]) (sum[x] ??= {})[y] = (sum[x][y] ?? 0) + mind.pull[x][y] / rounds;
  }
  mind.pull = sum;
  return mind;
}
/* How often the map picks the same move as the large LLM in the same moment. */
const agree = (mind, list) => ({ same: list.filter(m => choose(mind, m.state)[0].name === m.name).length, of: list.length });

/* The map goes through a room. fill(state, move) asks the tiny LLM for the words of one thought. From a saved spot, `first`
   is the corrected thought that is used there. fill may give the thought another name, if it had a better idea. `choice` ranks the moves, in case more than the pulls has a say. */
async function goWithMap(mind, room, fill, from, first, choice = x => choose(mind, x)) {
  const list = [...sentences(room.told), ENDED];
  const s = from ? structuredClone(from) : { ask: room.ask, board: [], last: '', at: 0, turn: 0, idle: 0, prev: 'start' };
  const trail = [];
  while (trail.length < 80) {
    s.sentence = list[s.at];
    const state = structuredClone(s);
    const name = first ? first.name : choice(s)[0].name;
    if (name === READ) {
      trail.push({ state, name });
      Object.assign(s, { at: s.at + 1, turn: 0, idle: 0, prev: READ });
    } else {
      const t = first ? { ...first } : { name, ...(await fill(s, name)) };
      const useful = apply(s, t);
      trail.push({ state, ...t, useful });
      if (t.name === ANSWER) return { answer: t.answer, trail };
      Object.assign(s, { turn: s.turn + 1, idle: useful ? 0 : s.idle + 1, prev: t.name });
    }
    first = null;
  }
  return { answer: '', trail };
}
