/* One thought at a time: what an LLM sees, and how its reply is read. Plain script, used by the page and by Node.
   A thinker sees the question, the board, its last thought and one sentence. What it does not put on the board is gone. */
const STAGES = ['place', 'solve', 'check'];
const ENDED = '(The story has ended.)';
const MOST = { perSentence: 4, atEnd: 8 };
const READ = 'read the next bit';
const ANSWER = 'give the answer';

const HOW = `You read a story one sentence at a time and think in small steps. You can NOT see earlier sentences. You see only the question, a board of facts, your last thought and the sentence you are at. What you will need later must be on the board.

Each time, think ONE small thought, in this form:
stage: place (write down what the sentence says), solve (put facts together) or check (see whether something still holds or matters)
move: the kind of thinking in two to five plain words that would fit any story, never with a thing from this one. Use a move you used before if it is the same kind of thinking, and a new one only if none fits
from: numbers of the board facts you used, or none
thought: one short sentence
new: one short new fact for the board, or none
old: numbers of board facts that are no longer true, or none
then: more (think again about this sentence) or read on

Facts are short and exact, and name each thing in full, never "it". When something moves, its old place goes under old. When someone carries a thing, whatever is inside goes along.
A hint such as "only X will do for Y" is the fact "X opens Y". Never guess: a fact must be said in the sentence or follow from the board.
When the story has ended, work back from the goal one step at a time: what does it need, where is that, what does that need in turn? Each such thought puts something new on the board. In the thought that settles it, write "then: answer", and below it one more line, "answer: ..." with only the thing, place, person or action asked for.`;

const SHOWN = [
  [
    `Question: How do you get into the shed?\nBoard:\n1. the red card opens the shed\nLast thought: The red card opens the shed.\nSentence: Nothing but the rake will move the crate.`,
    `stage: place\nmove: note what opens what\nfrom: none\nthought: The crate is opened with the rake.\nnew: the rake opens the crate\nold: none\nthen: read on`
  ],
  [
    `Question: Where is the ring now?\nBoard:\n1. the ring is in the purse\n2. Mia has the purse\n3. Mia is in the bakery\nLast thought: Mia is in the bakery with the purse.\nSentence: Mia strolled off to the harbour.`,
    `stage: place\nmove: note a new place\nfrom: 3\nthought: Mia left the bakery and is in the harbour now.\nnew: Mia is in the harbour\nold: 3\nthen: read on`
  ],
  [
    `Question: What do you have to do first?\nBoard:\n1. to enter the barn, you must feed the goat\n2. to feed the goat, you must fetch the hay\n3. the goal is to enter the barn\nLast thought: Entering the barn needs the goat to be fed.\nSentence: ${ENDED}`,
    `stage: solve\nmove: go one step back\nfrom: 1, 2\nthought: Feeding the goat needs the hay, so the hay comes before the goat.\nnew: the hay must be fetched before the goat is fed\nold: none\nthen: more`
  ],
  [
    `Question: What gets you into the tower?\nBoard:\n1. the lamp oil opens the tower\n2. the lamp oil is in the chest\n3. the wire opens the chest\n4. the wire is on the bench\n5. the chest must be opened to get the lamp oil\nLast thought: The lamp oil is in the chest, so the chest comes first.\nSentence: ${ENDED}`,
    `stage: check\nmove: see that nothing more is needed\nfrom: 3, 4, 5\nthought: The wire opens the chest and lies there for the taking, so it all starts with the wire.\nnew: none\nold: none\nthen: answer\nanswer: the wire`
  ]
];

const sentences = text => text.match(/[^.!?]+[.!?]+/g).map(s => s.trim());
const showBoard = board => board.map((f, i) => (f.gone ? null : `${i + 1}. ${f.text}`)).filter(Boolean).join('\n') || '(empty)';
const mustAnswer = s => s.sentence === ENDED && (s.turn >= MOST.atEnd - 1 || s.idle >= 2);
const nudgeOn = s => {
  if (!s.idle || mustAnswer(s)) return '';
  return s.sentence === ENDED ? '\n(That was thought already. Do not think it again: take the NEXT step from it, or answer.)' : '\n(The board says that already. What does this sentence say that is NOT on the board?)';
};
const showState = s => `Question: ${s.ask}\nBoard:\n${showBoard(s.board)}\nLast thought: ${s.last || 'none yet'}${nudgeOn(s)}\nSentence: ${s.sentence}`;
/* An LLM that goes round in circles at the end is asked for nothing but the answer. */
const settleRequest = s => [
  { role: 'system', content: 'You thought about a story and wrote down facts. Now answer the question from these facts alone. Work back from the goal: what does it need, and what does that need in turn, until something needs nothing more. Reply with two lines and nothing else:\nthought: one short sentence\nanswer: only the thing, place, person or action asked for' },
  { role: 'user', content: showState(s) }
];
/* `used` are the names it gave its moves so far, so that the same kind of thinking keeps one name. */
const thinkRequest = (s, used = []) => (mustAnswer(s) ? settleRequest(s) : [
  { role: 'system', content: HOW },
  ...SHOWN.flatMap(([a, b]) => [{ role: 'user', content: a }, { role: 'assistant', content: b }]),
  { role: 'user', content: `${used.length ? `Moves used before: ${used.join(', ')}\n` : ''}${showState(s)}` }
]);

/* Reads a reply line by line. Anything missing stays empty, so a sloppy reply still counts as a thought. */
function readThought(text) {
  const get = k => text.match(new RegExp(`^\\W*${k}\\W*:[ \\t*]*(.*)$`, 'im'))?.[1].trim() ?? '';
  const none = v => (/^\W*(none|no|nothing|n\/a)?\W*$/i.test(v) ? '' : v);
  const nums = v => [...new Set((v.match(/\d+/g) ?? []).map(Number))];
  const then = get('then').toLowerCase();
  return {
    stage: STAGES.find(s => get('stage').toLowerCase().includes(s)) ?? '',
    move: get('move').toLowerCase().replace(/[.]$/, ''),
    from: nums(get('from')),
    thought: get('thought'),
    // A bare number points at a fact that is there already.
    add: none(get('new').replace(/^[\d\s,.]+$/, '')).replace(/^\d+\.\s*/, '').replace(/\.$/, ''),
    old: nums(get('old')),
    then: then.startsWith('answer') ? 'answer' : then.startsWith('more') ? 'more' : 'read on',
    answer: none(get('answer')).replace(/\.$/, '')
  };
}

const plain = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const bare = t => plain(t).replace(/^(the|a|an) /, '');
// "Emptying the ashes" says the same as "empty the ashes".
const stem = t => t.replace(/[a-z]+/g, w => (w.length < 4 ? w : w.replace(/(ing|ed|es|s)$/, '').replace(/([b-df-hj-km-np-rtv-z])\1$/, '$1').replace(/e$/, '')));
const isAnswer = (got, want) => !!bare(want) && ` ${stem(plain(got))} `.includes(` ${stem(bare(want))} `);

/* Puts a thought on the board. Returns whether it changed anything. */
function apply(s, t) {
  let changed = false;
  for (const n of t.old) {
    const f = s.board[n - 1];
    if (f && !f.gone) changed = f.gone = true;
  }
  t.fresh = !!t.add && !s.board.some(f => !f.gone && plain(f.text) === plain(t.add));
  if (t.fresh) s.board.push({ text: t.add });
  s.last = t.thought;
  return changed || t.fresh;
}

/* Goes through one room. pick(state) gives the next thought, whoever thinks it. */
async function goThrough(room, pick) {
  const list = [...sentences(room.told), ENDED];
  const s = { ask: room.ask, board: [], last: '', at: 0, turn: 0, idle: 0 };
  const trail = [];
  while (s.at < list.length) {
    s.sentence = list[s.at];
    const end = s.at === list.length - 1;
    const saved = structuredClone(s);
    const t = await pick(s);
    const moved = apply(s, t);
    trail.push({ state: saved, ...t, useful: moved });
    s.turn++;
    if (end && t.answer) return { answer: t.answer, trail };
    // It said it was settled but left the answer out: then the next thought has to give it.
    s.idle = end && t.then === 'answer' ? 2 : moved ? 0 : s.idle + 1;
    // A fact that was there already, written down at a new sentence, is a slip: it gets one more look.
    const slip = !end && s.turn === 1 && t.add && !moved;
    if (end ? mustAnswer(saved) : !slip && (t.then !== 'more' || !moved || s.turn >= MOST.perSentence)) {
      s.at++;
      s.turn = 0;
      s.idle = 0;
    }
  }
  return { answer: '', trail };
}
