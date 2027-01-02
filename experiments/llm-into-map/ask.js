/* What the LLMs are asked besides thinking: naming the moves, filling in the words, finding the first wrong step. Plain
   script, needs think.js and mind.js before it. */
const line = (text, k) => text.match(new RegExp(`^\\W*${k}\\W*:[ \\t*]*(.*)$`, 'im'))?.[1].trim() ?? '';

/* ---------- sorting: the large LLM names the kinds of thought, then says which kind each thought is ---------- */
function kindsRequest(runs) {
  const seen = new Map();
  for (const t of runs.flatMap(r => r.trail)) if (!t.answer && t.move) {
    const e = seen.get(t.move) ?? { n: 0, stage: t.stage, thought: t.thought };
    e.n++;
    seen.set(t.move, e);
  }
  const list = [...seen].sort((a, b) => b[1].n - a[1].n).slice(0, 80);
  return [
    { role: 'system', content: 'You sort thoughts. Someone solved puzzles in small thoughts and gave each a loose label. Some labels are different words for the same kind of thinking. Make one list of 6 to 12 kinds that covers them all, never more than 12. A label used once or twice goes into the kind closest to it. Join only labels that do the same thing, and keep apart what differs: writing down a fact, replacing an old one, putting two facts together and working back from the goal are never one kind. Name a kind with the clearest of its labels, or with words just as plain and concrete, but no names from a story.\nWrite one kind a line, and nothing else:\nname in two to five words | place, solve or check | what this thought does, in one plain sentence' },
    { role: 'user', content: 'Labels, how often each was used, and one thought for each:\n' + list.map(([m, e]) => `${m} (${e.stage}, ${e.n}x): ${e.thought}`).join('\n') }
  ];
}
function readKinds(text) {
  const out = [];
  for (const l of text.split('\n')) {
    const p = l.replace(/^[\s\d.*-]+/, '').split('|').map(x => x.replace(/\*/g, '').trim());
    const name = (p[0] ?? '').toLowerCase();
    const stage = STAGES.find(s => (p[1] ?? '').toLowerCase().includes(s));
    if (p.length >= 3 && name && stage && ![READ, ANSWER, ...out.map(k => k.name)].includes(name)) out.push({ name, stage, does: p[2] });
  }
  return out;
}
const kindList = kinds => kinds.map((k, i) => `${i + 1}. ${k.name} (${k.stage}): ${k.does}`).join('\n');
function sortRequest(kinds, trail) {
  const rows = trail.map((t, i) => `${i + 1}. At "${t.state.sentence}" (${t.move || 'no label'}) it thought: ${t.thought}${t.add ? ` New fact: ${t.add}.` : ''}${t.old.length ? ` No longer true: ${t.old.map(n => t.state.board[n - 1]?.text).filter(Boolean).join('; ')}.` : ''}`);
  return [
    { role: 'system', content: `You sort thoughts into kinds. Only name the kind, never change or add a thought. The words in brackets are the label it got at first.\nKinds:\n${kindList(kinds)}\nWrite one line for each thought: its number, a colon and the number of its kind. Nothing else.` },
    { role: 'user', content: rows.join('\n') }
  ];
}
/* Gives each thought its name. One that was not sorted stays without, and teaches nothing. */
function readSorted(text, kinds, trail) {
  const got = new Map([...text.matchAll(/^\W*(\d+)\W*:\W*(\d+)/gm)].map(m => [+m[1], kinds[m[2] - 1]?.name]));
  return trail.map((t, i) => ({ ...t, name: got.get(i + 1) }));
}

/* ---------- the words of one thought ---------- */
const FILL = `You read a story one sentence at a time. You see only the question, a board of facts, the last thought and one sentence. You are told which kind of thought comes next. Write that one thought, in this form:
from: numbers of the board facts you used, or none
thought: one short sentence
new: one short new fact for the board, or none
old: numbers of board facts that are no longer true, or none
Facts name each thing in full. Never guess: a fact must be said in the sentence or follow from the board. Do it as in the examples.`;
const does = (mind, name) => (name === ANSWER ? 'say what the board shows, and add a last line "answer: ..." with only the thing, place or action' : mind.moves.find(m => m.name === name)?.does);
const words = t => new Set(plain(t).split(' ').filter(w => w.length > 2));
const told = s => `${s.ask} ${s.sentence} ${s.last}`;
/* Finished thoughts of the same kind in the most similar moments, the closest one last. */
function examples(moments, s, name, n = 3) {
  const here = words(told(s));
  const like = m => {
    const w = words(told(m.state));
    return [...w].filter(x => here.has(x)).length / Math.sqrt(w.size * here.size || 1);
  };
  return moments.filter(m => m.thought && (!name || m.name === name)).map(m => [like(m), m]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]).reverse();
}
const asked = (mind, s, name) => `${showState(s)}\nKind of thought: ${name}, ${does(mind, name)}`;
const written = (t, name) => `from: ${t.from.join(', ') || 'none'}\nthought: ${t.thought}\nnew: ${t.add || 'none'}\nold: ${t.old.join(', ') || 'none'}${name === ANSWER ? `\nanswer: ${t.answer}` : ''}`;
function fillRequest(mind, moments, s, name) {
  return [
    { role: 'system', content: FILL },
    ...examples(moments, s, name).flatMap(m => [{ role: 'user', content: asked(mind, m.state, name) }, { role: 'assistant', content: written(m.thought, name) }]),
    { role: 'user', content: asked(mind, s, name) }
  ];
}
/* The same examples without a map: the LLM picks the kind of thought itself. */
function alikeRequest(moments, s) {
  const shown = m => `stage: ${m.thought.stage || 'solve'}\nmove: ${m.name}\n${written(m.thought, m.name).replace(/\nanswer: .*/, '')}\nthen: ${m.name === ANSWER ? `answer\nanswer: ${m.thought.answer}` : m.thought.then}`;
  const all = thinkRequest(s);
  return [all[0], ...examples(moments, s).flatMap(m => [{ role: 'user', content: showState(m.state) }, { role: 'assistant', content: shown(m) }]), all.at(-1)];
}
/* A short reply without the word "answer" counts as the answer all the same. */
const readWhole = text => line(text, 'answer') || text.trim();
const wholeRequest = room => [
  { role: 'system', content: 'Answer the question about the story. Reply with one line: "answer: ..." with only the thing, place or action.' },
  { role: 'user', content: `${room.told}\n\nQuestion: ${room.ask}` }
];

/* ---------- correcting: the first step that went wrong, and what to think there instead ---------- */
function correctRequest(mind, room, trail) {
  const rows = trail.map((t, i) => `${i + 1}. At "${t.state.sentence}" [${t.name}] ${t.name === READ ? '' : `${t.thought}${t.add ? ` New fact: ${t.add}.` : ''}${t.old.length ? ` Crossed out: ${t.old.map(n => t.state.board[n - 1]?.text).filter(Boolean).join('; ')}.` : ''}${t.answer ? ` Answer: ${t.answer}.` : ''}`}`);
  return [
    { role: 'system', content: `A learner solves a puzzle in small thoughts. At each step it sees only one sentence and its board of facts. It ended up wrong. Find the FIRST step that went wrong: a false or missing fact, a fact left standing that is no longer true, a useless thought, or reading on or answering too soon. Say which kind of thought belongs there, and write it. It may only use the sentence of that step and facts noted before it. Don't give away the answer before it follows.\nKinds:\n${kindList(mind.moves)}\n${mind.moves.length + 1}. ${READ}: go on to the next sentence\n${mind.moves.length + 2}. ${ANSWER}: only when the story has ended\nReply in this form and nothing else:\nstep: number of the first wrong step\nkind: number of the kind that belongs there\nthought: one short sentence\nnew: one short new fact, or none\nold: the facts that are no longer true, in full, or none\nanswer: only for the last kind` },
    { role: 'user', content: `Story: ${room.told}\nQuestion: ${room.ask}\nRight answer: ${room.answer}\n\nThe learner's steps:\n${rows.join('\n')}` }
  ];
}
function readCorrection(text, mind, trail) {
  const at = +(line(text, 'step').match(/\d+/)?.[0] ?? 0) - 1;
  const names = [...mind.moves.map(m => m.name), READ, ANSWER];
  const name = names[+(line(text, 'kind').match(/\d+/)?.[0] ?? 0) - 1];
  const state = trail[at]?.state;
  if (!state || !allowed(mind, state).includes(name)) return null;
  const old = plain(line(text, 'old'));
  const t = readThought(text);
  const gone = state.board.flatMap((f, i) => (!f.gone && old && ` ${old} `.includes(` ${plain(f.text)} `) ? [i + 1] : []));
  return { at, first: { ...t, name, stage: mind.moves.find(m => m.name === name)?.stage ?? '', from: [], old: gone } };
}
