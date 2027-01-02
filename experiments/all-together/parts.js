/* The parts that can be switched on around the map. Plain script, needs the files of llm-into-map and wordings.js. */
const PARTS = [
  ['memory', 'Memory first', 'The map fills in words itself where it knows a wording. The tiny LLM is asked only when it does not.'],
  ['ahead', 'Look ahead', 'Before it picks, the map sees which kinds of thought it could finish by itself right now.'],
  ['reread', 'Read again', 'A fact that names something from nowhere, clashes with the board, or is crossed out for nothing makes the tiny LLM look once more.'],
  ['second', 'Second thought', 'A thought that comes out empty, or an answer that is not on the board, is dropped and the next best kind is tried on the spot.'],
  ['feelings', 'Hormones', 'Good and bad feelings about a kind of step, felt only in moments the map hardly knows.'],
  ['hindsight', 'Hindsight', 'After a wrong answer the map first looks for its own mistake, where it was least sure.'],
  ['lifeline', 'Lifeline', 'If that does not help, the large LLM shows the first wrong step.'],
  ['coach', 'Coach', 'Kinds that keep failing get a new lesson, kept only if the map then does better on stories set apart.']
];

/* ---------- hormones: a coarse record of what went well and badly ---------- */
// Where feelings are kept: without the move before it or any words, so that they reach moments the map has never met.
const coarse = s => {
  const ended = s.sentence === ENDED;
  const fact = live(s).at(-1)?.text ?? '';
  return [ended ? 'ended' : s.turn ? 'same' : 'new', s.idle > 0 ? 'idle' : '', touch(s.ask, ended ? fact : s.sentence) ? 'asked' : ''].join(' | ');
};
// How often it met a moment that looked just like this, leaving the words of the sentence aside.
const look = list => list.filter(x => !x.startsWith('word: ')).join(' | ');
const newFeelings = () => ({ known: {}, felt: {} });
const familiar = (brain, s, list = sees(brain, s)) => brain.feelings.known[look(list)] ?? 0;
const HARDLY = 3;
const FEEL = 0.3;
function feel(feelings, s, name, by) {
  const f = ((feelings.felt[coarse(s)] ??= {})[name] ??= [0, 0]);
  f[by > 0 ? 0 : 1] += Math.abs(by);
}
const feeling = (feelings, s, name) => {
  const [good, bad] = feelings.felt[coarse(s)]?.[name] ?? [0, 0];
  return (good - bad) / (good + bad + 2);
};
/* The signs of the moment. Looking ahead adds which thoughts the memory could finish here: what fits says much about what
   belongs here. */
function sees(brain, s) {
  const list = signs(s);
  if (brain.on.ahead) for (const m of [...brain.moves.map(m => m.name), ANSWER]) if (recall(brain.memory, s, m)) list.push(`could: ${m}`);
  return list;
}
/* The moves ranked by the pulls, and in moments it hardly knows also by feeling. */
function rank(brain, s) {
  const seen = sees(brain, s);
  const list = choose(brain.mind, s, seen);
  if (!brain.on.feelings || list.length < 2 || familiar(brain, s, seen) >= HARDLY) return list;
  const wide = Math.max(1, list[0].pull - list.at(-1).pull);
  return list.map(x => ({ ...x, pull: x.pull + FEEL * wide * feeling(brain.feelings, s, x.name) })).sort((a, b) => b.pull - a.pull);
}

/* ---------- reading again ---------- */
/* Words the large LLM's facts use that were not in front of it, such as "opens": they join things and may be used anywhere. */
function joiners(lessons) {
  const out = new Set();
  for (const { state, thought } of lessons) {
    if (!thought?.add) continue;
    const had = new Set(plain(`${state.sentence} ${showBoard(state.board)} ${state.ask}`).split(' '));
    for (const w of plain(thought.add).split(' ')) if (!had.has(w)) out.add(w);
  }
  return out;
}
/* Two facts that put one thing in two places can't both be so. */
const isPlace = text => plain(text).match(/^(.+? (?:is|was)) (?:in|at|on|inside) /)?.[1];
function clashes(s, t) {
  const at = t.add && isPlace(t.add);
  return at && live(s).find(f => !t.old.includes(f.n) && isPlace(f.text) === at && plain(f.text) !== plain(t.add));
}
/* What is wrong with a fact, in words for the tiny LLM, or nothing. */
function problem(s, t, known) {
  if (!t.add) return t.old.length ? { odd: true, text: `You crossed out fact ${t.old.join(', ')}, but nothing new takes its place. Is it really no longer true?` } : null;
  // Only things and names count, so "lifting the plank is required" passes where the sentence has "lift the plank".
  const had = new Set(stem(plain(`${s.sentence} ${showBoard(s.board)} ${s.ask}`)).split(' '));
  const named = [...t.add.matchAll(/\b(?:the|a|an) ([\w'-]+)|\b(?!^)([A-Z][a-z]+)/g)].map(m => plain(m[1] ?? m[2]));
  const odd = named.filter(w => !had.has(stem(w)) && !SMALL.has(w) && !known.has(w));
  if (odd.length) return { odd: true, text: `"${odd.join(' ')}" is not in the sentence or on the board. Use only what is there.` };
  const clash = clashes(s, t);
  return clash ? { text: `Fact ${clash.n} says "${clash.text}". Both can't be so now. If the sentence changes it, put ${clash.n} under old. If not, leave the new fact out.` } : null;
}

/* ---------- a second thought ---------- */
/* The kinds of thought that hardly ever come without a new fact. */
function givers(lessons) {
  const n = {};
  for (const { name, thought } of lessons) if (thought) ((n[name] ??= [0, 0])[1]++, (n[name][0] += thought.add || thought.old.length ? 1 : 0));
  return new Set(Object.keys(n).filter(k => n[k][0] >= 0.8 * n[k][1]));
}
const onBoard = (s, answer) => live(s).some(f => isAnswer(f.text, answer));
const empty = (brain, s, t, name) => (name === ANSWER ? !t.answer || !onBoard(s, t.answer) : brain.givers.has(name) && !t.old.length && (!t.add || live(s).some(f => plain(f.text) === plain(t.add)))) || (brain.on.reread && !!clashes(s, t));

/* ---------- how sure it is ---------- */
/* What may give a run away: how clear its least clear pick was, how well it knew the moments, and how often it stumbled. */
function shaky(brain, run) {
  const own = run.trail.filter(t => t.name !== READ);
  const share = l => l.length / (own.length || 1);
  return share(own.filter(t => familiar(brain, t.state) < HARDLY)) + share(own.filter(t => !t.useful && t.name !== ANSWER)) + 2 * share(own.filter(t => t.odd)) + (run.answer && !onBoard(run.trail.at(-1).state, run.answer) ? 1 : 0);
}
/* How often it was right in the practice runs that were about as shaky. */
function sureness(past, x) {
  const near = [...past].sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x)).slice(0, 15);
  return near.length ? near.filter(p => p[1]).length / near.length : 0;
}
