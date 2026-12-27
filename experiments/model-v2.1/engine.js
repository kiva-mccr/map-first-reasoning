/* ===== Firmware: the kinds, the templates and the settings. Changes need sign-off. ===== */
const VERSION = 2.1, READS = [1, 1.1, 1.2, 1.3, 2, 2.1];  // older maps load too, and a map does not depend on which model fills the blanks
const KINDS = ['question', 'event', 'fact', 'goal', 'note', 'choice', 'answer'];
const SET = { rate: .1, maxChange: .35, decay: .01, low: .02, high: .98, startLow: .2, startHigh: .5, noiseFloor: .1, maxHops: 12, mistakeWeight: 1 / 3, fixedNoise: .5 };

/* needs: every entry must be in the thread; an entry that is a list means "any one of these".
   blanks: name -> [type, kinds of line it may be filled from]. "copy" takes a few words, "whole" takes a whole line,
   "open" is written by the model and marked as supplied. "story" is any given line except the question. */
const CHASE = ['chases', 'chased'];
const TEMPLATES = [
  { id: 'event',   name: 'Name the event',     text: 'The event is: [X] [did] [Y].', needs: ['question'], makes: 'event', blanks: { X: ['copy', 'story'], did: ['copy', 'story'], Y: ['copy', 'story'] } },
  { id: 'goal',    name: 'Name the goal',      text: 'The question asks for [thing].', needs: ['question'], makes: 'goal', blanks: { thing: ['copy', 'question'] } },
  { id: 'split',   name: 'Split the problem',  text: 'Split [problem] into [part 1] and [part 2].', needs: ['question'], makes: 'goal', blanks: { problem: ['copy', 'question'], 'part 1': ['open'], 'part 2': ['open'] } },
  { id: 'runs',    name: 'The chased one runs', text: 'When [X] chases [Y], [Y] runs away.', needs: ['event'], triggers: CHASE, makes: 'fact', blanks: { X: ['copy', 'event'], Y: ['copy', 'event'] } },
  { id: 'catches', name: 'The chaser catches', text: 'When [X] chases [Y], [X] catches [Y].', needs: ['event'], triggers: CHASE, makes: 'fact', blanks: { X: ['copy', 'event'], Y: ['copy', 'event'] } },
  { id: 'need',    name: 'Work backwards',     text: 'To find [goal], first find [need].', needs: ['goal'], makes: 'goal', blanks: { goal: ['copy', 'goal'], need: ['open'] } },
  { id: 'follows', name: 'Join two facts',     text: 'From [fact 1] and [fact 2], it follows that [new fact].', needs: ['fact', 'fact'], makes: 'fact', blanks: { 'fact 1': ['whole', 'fact'], 'fact 2': ['whole', 'fact', 'event'], 'new fact': ['open'] } },
  { id: 'check',   name: 'Check the opposite', text: 'Check: if not [claim], then [result].', needs: ['fact'], makes: 'fact', blanks: { claim: ['whole', 'fact'], result: ['open'] } },
  { id: 'similar', name: 'Spot what is shared', text: 'Both have [shared feature].', needs: ['question', 'past case'], makes: 'note', blanks: { 'shared feature': ['open'] } },
  { id: 'use',     name: 'Pick by the note',   text: 'So use [template].', needs: ['note'], makes: 'choice', blanks: { template: ['copy', 'note'] } },
  { id: 'answer',  name: 'State the answer',   text: 'So the answer is [thing].', needs: [['goal', 'question'], 'fact'], makes: 'answer', blanks: { thing: ['copy', 'fact'] } }
].map(t => ({ version: 1, kind: t.triggers ? 'knowledge' : 'method', status: 'taught', triggers: [], ...t }));
const T = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
const ASLEEP = ['similar', 'use'];             // nothing in version 2 can supply a past case, so these never run
const FROM = ['start', ...TEMPLATES.map(t => t.id).filter(i => i !== 'answer' && !ASLEEP.includes(i))];
const TO = FROM.slice(1).concat('answer');
const LINK_IDS = FROM.flatMap(a => TO.map(b => a + '>' + b));

/* ===== The model's part: fill the blanks of one sentence, and nothing else ===== */
const EXAMPLE = {                                  // finished examples shown to the model. Their stories are never used in a puzzle.
  front: ['The boy followed the girl.', 'Which one was in front?'], bear: ['The bear chased the deer.', 'Which one ran away?'], pen: ['The pen is in the cup.', 'The cup is in the attic.', 'Which room holds the pen?'],
  hunt: ['The bear chased the deer.', 'Which one was the hunter?'], shed: ['Then the cup was moved to the shed.', 'Which place has the cup?'], crow: ['Owls are fond of nuts.', 'Rex is a crow.', 'Crows are fond of seeds.', 'What is rex fond of?'], lamp: ['Ben walked to the shop.', 'Ann picked up the lamp.', 'Ann went to the barn.', 'Where is the lamp?']
};
const SHOWN = {
  event: [[EXAMPLE.front, 'The event is: [the boy] [followed] [the girl]'], [EXAMPLE.shed, 'The event is: [the cup] [was moved to] [the shed]']],
  goal: [[EXAMPLE.front, 'The question asks for [which one was in front]']],
  split: [[EXAMPLE.pen, 'Split [which room holds the pen] into [where the pen is] and [where the cup is]']],
  runs: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  catches: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  need: [[[...EXAMPLE.pen, 'The question asks for which room holds the pen.'], 'To find [which room holds the pen], first find [where the cup is]']],
  follows: [[EXAMPLE.pen, 'From [the pen is in the cup] and [the cup is in the attic], it follows that [the pen is in the attic]'], [EXAMPLE.lamp, 'From [ann picked up the lamp] and [ann went to the barn], it follows that [the lamp is in the barn]'], [EXAMPLE.crow, 'From [rex is a crow] and [crows are fond of seeds], it follows that [rex is fond of seeds]']],
  check: [[EXAMPLE.pen, 'Check: if not [the pen is in the cup], then [the pen is somewhere else]']],
  answer: [[[...EXAMPLE.front, 'When the boy follows the girl, the girl is in front.'], 'So the answer is [the girl]'], [[...EXAMPLE.pen, 'From the pen is in the cup and the cup is in the attic, it follows that the pen is in the attic.'], 'So the answer is [the attic]'], [[...EXAMPLE.hunt, 'When the bear chases the deer, the bear catches the deer.'], 'So the answer is [the bear]']]
};
const bare = s => s.replace(/[.?!,:]+$/, ''), quote = s => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"', escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* What a copy blank may take: every run of one to four words from the lines it is allowed to use, and each whole line. */
function phrases(lines, claims = false) {
  const out = new Set(), add = w => { if (!/^(the|a|an)$/.test(w[w.length - 1])) out.add(w.join(' ')); };   // never stop on "the"
  for (const l of lines) {
    const w = (claims ? wholeLine(l) : l.sentence).trim().split(/\s+/).map(x => bare(x).toLowerCase()).filter(Boolean);
    for (let i = 0; i < w.length; i++) for (let n = 1; n <= 4 && i + n <= w.length; n++) add(w.slice(i, i + n));
    add(w);
  }
  return [...out];
}
/* ---- Which lines a blank may use ----
   1. A template never uses the same line twice, so using it again has to say something new.
   2. "The event is" takes one happening at a time, in the order of the story. A step about an event uses the newest event.
   3. A join uses the newest thing worked out, if there is one, and the two facts must have a word in common.
   4. The answer comes from the newest fact worked out. Only when there is none may it come from the given facts. */
const SMALL = new Set('the a an is are was were of in at to and there then back went it one which where what who did'.split(' '));
const stem = w => ({ mice: 'mouse', wolves: 'wolf' })[w] ?? (w.length > 3 ? w.replace(/s$/, '') : w);
const keyWords = s => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => !SMALL.has(w)).map(stem));
const shareWord = (a, b) => { const x = keyWords(wholeLine(a)); return [...keyWords(wholeLine(b))].some(w => x.has(w)); };
const isKind = (l, kinds) => l.template ? kinds.includes(l.kind) : l.asks ? kinds.includes('question') : kinds.includes('story') ? l.kind === 'question' : l.kind === 'fact' && kinds.includes('fact');
const newestMade = (lines, kinds) => lines.filter(l => l.template && kinds.includes(l.kind)).slice(-1);
function linesFor(t, blank, lines) {
  const kinds = t.blanks[blank].slice(1), used = new Set();
  if (t.id === 'answer') { const made = newestMade(lines, ['fact']); return made.length ? made : lines.filter(l => l.kind === 'fact'); }
  if (blank === 'fact 2') { const made = newestMade(lines, kinds); if (made.length) return made; }
  if (t.id !== 'follows') lines.forEach(l => { if (l.template === t.id) l.fillers.forEach(f => used.add(f.line)); });
  const open = lines.filter(l => isKind(l, kinds) && !used.has(l.n));
  return t.id === 'event' ? open.slice(0, 1) : kinds.includes('event') && t.id !== 'follows' ? open.slice(-1) : open;
}
/* An event keeps the order of its line: who, then what they did, then to whom, up to the end of the line. */
function happenings(line) {
  const w = wholeLine(line).split(/\s+/), out = [], ok = p => p.length && !/^(the|a|an)$/.test(p[p.length - 1]);
  for (let y = 2; y < w.length; y++) for (let d = Math.max(1, y - 3); d < y; d++) for (let e = 1; e <= d; e++) for (let x = Math.max(0, e - 3); x < e; x++) {
    const p = [w.slice(x, e), w.slice(d, y), w.slice(y)]; if (p[2].length <= 4 && p.every(ok)) out.push(p.map(q => q.join(' ')));
  }
  return out;
}
/* A step about an event keeps the order too: the first blank comes before the second in the event's own words. */
function inOrder(line) {
  const w = wholeLine(line).split(/\s+/), out = [], ok = p => !/^(the|a|an)$/.test(p[p.length - 1]);
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= Math.min(w.length, i + 4); j++) for (let k = j; k < w.length; k++) for (let l = k + 1; l <= Math.min(w.length, k + 4); l++) { const p = [w.slice(i, j), w.slice(k, l)]; if (p.every(ok)) out.push(p.map(q => q.join(' '))); }
  return out;
}
/* The pairs of facts that may be joined: never a line with itself, never a pair that was joined before. */
function pairs(t, lines) {
  const done = new Set(lines.filter(l => l.template === t.id).map(l => l.fillers[0].line + '+' + l.fillers[1].line)), out = [];
  for (const a of linesFor(t, 'fact 1', lines)) for (const b of linesFor(t, 'fact 2', lines)) if (a.n !== b.n && wholeLine(a) !== wholeLine(b) && !done.has(a.n + '+' + b.n) && !done.has(b.n + '+' + a.n) && shareWord(a, b)) out.push([a, b]);
  return out;
}
const hasSource = (t, lines) => t.id === 'follows' ? pairs(t, lines).length > 0 : Object.keys(t.blanks).every(b => t.blanks[b][0] === 'open' || linesFor(t, b, lines).length > 0);
/* What a line claims, without the words around it: "When X chases Y, Y runs away" claims "Y runs away". */
const wholeLine = l => bare(l.sentence).toLowerCase().replace(/^(then |the event is: |when [^,]*, |from .* it follows that |check: if not .*, then )/, '');
/* What may be given as the answer: up to four words, none of them from the question, because repeating the question answers nothing.
   The model on its own gets the same rule. */
const answers = (from, question) => { const all = phrases(from, true).filter(w => w.split(' ').length <= 4), q = keyWords(question), ok = all.filter(w => { const k = [...keyWords(w)]; return k.length && !k.some(x => q.has(x)); }); return ok.length ? ok : all; };
const choices = (t, blank, lines) => t.blanks[blank][0] === 'whole' ? [...new Set(linesFor(t, blank, lines).map(wholeLine))] : t.id === 'answer' ? answers(linesFor(t, blank, lines), lines.find(l => l.asks).sentence) : phrases(linesFor(t, blank, lines));
function parts(text) {
  const seen = new Set();
  return text.split(/(\[[^\]]+\])/).filter(Boolean).map(p => { const m = /^\[(.+)\]$/.exec(p); if (!m) return { fixed: p }; const again = seen.has(m[1]); seen.add(m[1]); return { blank: m[1], again }; });
}
/* The model writes up to the last new blank and keeps the square brackets. The page adds the rest. */
function asked(t) { const ps = parts(t.text); let last = 0; ps.forEach((p, i) => { if (p.blank && !p.again) last = i; }); return ps.slice(0, last + 1); }
function grammar(t, lines) {
  const ps = asked(t), rules = [], name = {};
  if (t.needs[0] === 'event') return ['root ::= "When " both', 'both ::= ' + inOrder(linesFor(t, 'X', lines)[0]).map(([x, y]) => quote(`[${x}] chases [${y}]`)).join(' | ')].join('\n');
  if (t.id === 'event') return ['root ::= "The event is: " happening', 'happening ::= ' + happenings(linesFor(t, 'X', lines)[0]).map(p => quote(p.map(w => `[${w}]`).join(' '))).join(' | ')].join('\n');
  if (t.id === 'follows') return ['root ::= "From " pair ", it follows that [" open "]"', 'pair ::= ' + pairs(t, lines).map(([a, b]) => quote(`[${wholeLine(a)}] and [${wholeLine(b)}]`)).join(' | '), 'open ::= word (" " word){0,7}', "word ::= [a-zA-Z] [a-zA-Z'-]*"].join('\n');
  ps.filter(p => p.blank && t.blanks[p.blank][0] !== 'open').forEach((p, i) => { name[p.blank] = 'copy' + 'abc'[i]; rules.push(`copy${'abc'[i]} ::= ${choices(t, p.blank, lines).map(quote).join(' | ')}`); });
  if (ps.some(p => p.blank && !name[p.blank])) rules.push('open ::= word (" " word){0,7}', "word ::= [a-zA-Z] [a-zA-Z'-]*");
  return ['root ::= ' + ps.map(p => p.fixed !== undefined ? quote(p.fixed) : `"[" ${name[p.blank] ?? 'open'} "]"`).join(' '), ...rules].join('\n');
}
const instruct = (t, sentences) => 'Fill in the blanks in square brackets:';
const askFor = (t, sentences) => ({ role: 'user', content: `${sentences.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\n${instruct(t, sentences)}\n${t.text}` });
const promptFor = (t, lines) => [
  { role: 'system', content: 'You fill in the blanks of one sentence, using the numbered lines you are given. Keep the square brackets around the words you fill in, and keep every other word of the sentence exactly as it is. Reply with the sentence only.' },
  ...SHOWN[t.id].flatMap(([l, wrote]) => [askFor(t, l), { role: 'assistant', content: wrote }]), askFor(t, lines.map(l => l.sentence))
];
/* Reads the blanks back. Each copied phrase is traced to the newest line it may have come from. Null if the model broke the sentence. */
async function fill(t, th, model) {
  const wrote = await model(promptFor(t, th.lines), grammar(t, th.lines)), names = [];
  const re = asked(t).map(p => { if (p.fixed !== undefined) return escapeRe(p.fixed); names.push(p.blank); return '\\[([^\\]]+)\\]'; }).join(''), m = new RegExp('^' + re + '$').exec(wrote.trim());
  if (!m) return null;
  const fillers = names.map((blank, i) => {
    const words = m[i + 1]; if (t.blanks[blank][0] === 'open') return { blank, words, line: null };
    const from = linesFor(t, blank, th.lines).filter(l => (t.blanks[blank][0] === 'whole' ? [wholeLine(l)] : phrases([l], t.id === 'answer')).includes(words.toLowerCase())).pop();
    return { blank, words, line: from ? from.n : undefined };
  });
  if (t.id === 'follows') { const hit = pairs(t, th.lines).filter(([a, b]) => wholeLine(a) === fillers[0].words.toLowerCase() && wholeLine(b) === fillers[1].words.toLowerCase()).pop(); if (!hit) return null; hit.forEach((l, i) => { fillers[i].line = l.n; }); }
  if (fillers.some(f => f.line === undefined) || (t.id === 'follows' && fillers[0].line === fillers[1].line)) return null;
  const by = Object.fromEntries(fillers.map(f => [f.blank, f.words]));
  return { fillers, sentence: t.text.replace(/\[([^\]]+)\]/g, (_, b) => by[b]) };
}

/* ===== The puzzles ===== */
const cap = s => s[0].toUpperCase() + s.slice(1);
const FAMILIES = { swap: 'Who ran away', chaser: 'Who did the chasing', place: 'Two facts', late: 'Late clue', carry: 'Where is it now', kind: 'What kind is it' };
const PUZZLES = [], REWORDED = [], FRESH = [];             // FRESH is kept aside: never practised, only used by a test
const ANIMALS = [['the dog', 'the cat'], ['the fox', 'the rabbit'], ['the guard', 'the thief'], ['the goose', 'the farmer']];
const chase = (list, tag, verb, who = ANIMALS) => who.forEach(([a, b], i) => [[a, b, 'a'], [b, a, 'b']].forEach(([x, y, z]) => {
  const story = [[`${cap(x)} ${verb} ${y}.`, 'question']];
  list.push({ id: `swap${tag}-${i + 1}${z}`, family: 'swap', answer: y, ask: 'Which one ran away?', story }, { id: `chaser${tag}-${i + 1}${z}`, family: 'chaser', answer: x, ask: 'Which one did the chasing?', story });
}));
chase(PUZZLES, '', 'chased'); chase(REWORDED, '-pursued', 'pursued'); chase(REWORDED, '-ranafter', 'ran after');
chase(FRESH, '-fresh', 'chased', [['the wolf', 'the sheep'], ['the horse', 'the donkey']]);
const PLACES = [['the ball', 'the box', 'the kitchen', 'the hall'], ['the key', 'the drawer', 'the study', 'the garage'], ['the ring', 'the jar', 'the pantry', 'the attic'], ['the map', 'the chest', 'the cellar', 'the study'], ['the coin', 'the purse', 'the bedroom', 'the hall'], ['the letter', 'the folder', 'the office', 'the kitchen'], ['the spoon', 'the bowl', 'the dining room', 'the pantry'], ['the torch', 'the bag', 'the garage', 'the cellar']];
const place = (list, places, moved, from) => places.forEach(([thing, box, room, other], i) => {
  const story = [[`${cap(thing)} is in ${box}.`, 'fact'], [`${cap(box)} is in ${room}.`, 'fact']], ask = `Which room holds ${thing}?`;
  list.push(moved ? { id: `late-${i + from}`, family: 'late', answer: other, ask, story: [...story, [`Then ${box} was moved to ${other}.`, 'question']] } : { id: `place-${i + from}`, family: 'place', answer: room, ask, story });
});
const turned = (list, who, from) => who.forEach(([a, b], i) => list.push({ id: `late-${i + from}`, family: 'late', answer: a, ask: 'Which one ran away in the end?', story: [[`${cap(a)} chased ${b}.`, 'question'], [`Then ${b} turned and chased ${a}.`, 'question']] }));
place(PUZZLES, PLACES, false, 1); turned(PUZZLES, [['the hen', 'the fox'], ['the goat', 'the bull'], ['the knight', 'the dragon'], ['the pirate', 'the sailor']], 1); place(PUZZLES, PLACES.slice(0, 4), true, 5);
place(FRESH, [['the book', 'the crate', 'the attic', 'the bedroom'], ['the toy', 'the bucket', 'the bathroom', 'the garage'], ['the watch', 'the case', 'the library', 'the attic'], ['the shell', 'the tin', 'the workshop', 'the library']], false, 9);
turned(FRESH, [['the crab', 'the gull'], ['the clown', 'the juggler']], 9); place(FRESH, [['the ticket', 'the wallet', 'the lounge', 'the bathroom'], ['the glove', 'the basket', 'the cellar', 'the study']], true, 11);
/* From the bAbI tasks 2 and 15 (Weston and others, 2015), licensed CC BY 3.0: the shortest different puzzles of each. */
const BABI = [
 [ "babi2-1", "carry", [ "Sandra grabbed the milk there.", "Sandra moved to the garden."], "Where is the milk?", "garden"
 ],
 [ "babi2-2", "carry", [ "Daniel went back to the office.", "John went back to the bathroom.", "Mary took the milk there.", "Mary moved to the hallway."], "Where is the milk?", "hallway"
 ],
 [ "babi2-3", "carry", [ "Sandra grabbed the milk there.", "Sandra moved to the garden.", "Sandra grabbed the football there.", "Sandra dropped the milk."], "Where is the milk?", "garden"
 ],
 [ "babi2-4", "carry", [ "Daniel went to the bathroom.", "Mary picked up the football there.", "Mary travelled to the hallway.", "Sandra moved to the garden."], "Where is the football?", "hallway"
 ],
 [ "babi2-5", "carry", [ "Mary grabbed the apple there.", "Mary grabbed the football there.", "Mary went back to the hallway.", "Sandra went back to the office."], "Where is the apple?", "hallway"
 ],
 [ "babi2-6", "carry", [ "Sandra journeyed to the bathroom.", "Daniel picked up the apple there.", "Daniel journeyed to the kitchen.", "Daniel put down the apple."], "Where is the apple?", "kitchen"
 ],
 [ "babi2-7", "carry", [ "Daniel went back to the office.", "John went back to the bathroom.", "Mary took the milk there.", "Mary moved to the hallway.", "John got the apple there.", "John left the apple."], "Where is the apple?", "bathroom"
 ],
 [ "babi2-8", "carry", [ "Mary took the milk there.", "John went to the garden.", "Daniel grabbed the football there.", "Mary left the milk there.", "Daniel went back to the hallway.", "John journeyed to the hallway."], "Where is the football?", "hallway"
 ],
 [ "babi15-1", "kind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is emily afraid of?", "mouse"
 ],
 [ "babi15-2", "kind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is gertrude afraid of?", "mouse"
 ],
 [ "babi15-3", "kind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is jessica afraid of?", "mouse"
 ],
 [ "babi15-4", "kind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is winona afraid of?", "cat"
 ],
 [ "babi15-5", "kind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is emily afraid of?", "sheep"
 ],
 [ "babi15-6", "kind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is jessica afraid of?", "mouse"
 ],
 [ "babi15-7", "kind", [ "Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is winona afraid of?", "cat"
 ],
 [ "babi15-8", "kind", [ "Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is emily afraid of?", "mouse"
 ]
];
const BABI_FRESH = [["babi2-9", "carry", ["Sandra grabbed the milk there.", "Sandra moved to the garden.", "Sandra grabbed the football there.", "Sandra dropped the milk.", "Sandra discarded the football.", "Sandra went to the hallway."], "Where is the milk?", "garden"], ["babi2-10", "carry", ["Sandra travelled to the kitchen.", "Daniel grabbed the football there.", "Daniel took the milk there.", "John went to the bathroom.", "Daniel travelled to the hallway.", "Daniel dropped the milk."], "Where is the milk?", "hallway"], ["babi2-11", "carry", ["Sandra moved to the hallway.", "Daniel journeyed to the garden.", "Daniel went back to the office.", "Sandra got the apple there.", "Sandra discarded the apple.", "Daniel travelled to the kitchen."], "Where is the apple?", "hallway"], ["babi2-12", "carry", ["Daniel went to the bathroom.", "Mary picked up the football there.", "Mary travelled to the hallway.", "Sandra moved to the garden.", "Daniel journeyed to the kitchen.", "Mary travelled to the bedroom."], "Where is the football?", "bedroom"], ["babi15-9", "kind", ["Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is gertrude afraid of?", "cat"], ["babi15-10", "kind", ["Mice are afraid of wolves.", "Wolves are afraid of cats.", "Cats are afraid of mice.", "Emily is a wolf.", "Sheep are afraid of cats.", "Winona is a cat.", "Jessica is a sheep.", "Gertrude is a cat."], "What is emily afraid of?", "cat"], ["babi15-11", "kind", ["Mice are afraid of wolves.", "Wolves are afraid of cats.", "Cats are afraid of mice.", "Emily is a wolf.", "Sheep are afraid of cats.", "Winona is a cat.", "Jessica is a sheep.", "Gertrude is a cat."], "What is jessica afraid of?", "cat"], ["babi15-12", "kind", ["Mice are afraid of cats.", "Sheep are afraid of wolves.", "Cats are afraid of mice.", "Gertrude is a sheep.", "Emily is a cat.", "Jessica is a cat.", "Wolves are afraid of cats.", "Winona is a sheep."], "What is gertrude afraid of?", "wolf"]];
[[BABI, PUZZLES], [BABI_FRESH, FRESH]].forEach(([from, list]) => from.forEach(([id, family, story, ask, answer]) => list.push({ id, family, answer, ask, story: story.map(s => [s, 'fact']) })));

/* ===== The engine ===== */
/* Repeatable chance: the same seed, puzzle count, hop and link always draw the same number,
   so two runs that differ in one link can be compared fairly. */
function chance(...nums) {
  let h = 2166136261;
  for (const n of nums) { h = Math.imul(h ^ (n | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function shuffled(list, seed, pass) {
  return list.map((p, i) => [chance(seed, 7919, pass, i), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function newMap(seed) {
  const links = {};
  LINK_IDS.forEach((id, i) => {
    const [from, to] = id.split('>');
    links[id] = { from, to, strength: SET.startLow + (SET.startHigh - SET.startLow) * chance(seed, 101, i), uses: 0, wins: 0 };
  });
  return { format: 'thought-map', version: VERSION, seed, puzzlesSeen: 0, templates: TEMPLATES, links, words: {}, wordRecord: {}, mistakes: {}, routes: {}, practice: {}, raisedWith: {} };
}
/* Every word of the question has its own learned link to every step: "chasing>catches".
   Every link also keeps its whole record of wins and tries. Its pull is half strength, which follows recent
   results, and half record, which remembers all of them. A step's strength is the average of the pull of its
   habit link and the pull of its question-word links. */
const winShare = (wins, uses) => (wins + 1) / (uses + 2);      // starts at one half and firms up with use
const linkPull = (l, useRecord = true) => useRecord ? (l.strength + winShare(l.wins, l.uses)) / 2 : l.strength;
const wordPull = (map, key, useRecord = true) => useRecord ? (wordStrength(map, key) + winShare(...(map.wordRecord[key] ?? [0, 0]))) / 2 : wordStrength(map, key);
// The question without the names that also stand in the story, so that what is learned about one story helps with the next.
const askShape = p => {
  const inStory = new Set(p.story.flatMap(([sentence]) => sentence.toLowerCase().match(/[a-z]+/g)));
  return p.ask.toLowerCase().match(/[a-z]+/g).filter(w => SMALL.has(w) || !inStory.has(w));
};
const askWords = p => [...new Set(askShape(p))];
const wordStart = (map, key) => SET.startLow + (SET.startHigh - SET.startLow) * chance(map.seed, 55, ...[...key].map(c => c.charCodeAt(0)));
const wordStrength = (map, key) => map.words[key] ?? wordStart(map, key);
/* For each question and link, how many times in a row it has led to a wrong answer. One right answer clears it.
   Every repeat holds the link back further on that question: after 3 its pull is halved, after 6 it is a third. */
const mistakeKey = (p, link) => askShape(p).join(' ') + '|' + link;
const mistakesOf = (map, p, link) => map.mistakes[mistakeKey(p, link)] ?? 0;
const average = a => a.reduce((x, y) => x + y, 0) / a.length;
/* How much luck a choice gets, from the strengths of the links that are possible at that point.
   "settled" is the rule in use, chosen by Kiva on 25 December 2026: one trusted link quiets every choice there.
   "own" is the brief's first rule, kept only so the noise test can show why it was replaced. */
const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);
const NOISE = {
  settled: (own, strongest) => noiseFor(strongest),
  fixed: () => SET.fixedNoise,
  none: () => 0,
  own: own => noiseFor(own)
};
/* Scores a list of { id, strength, draw }, best first. draw is the 0 to 1 random number for that link. */
function rank(list, noise = 'settled') {
  const strongest = Math.max(...list.map(o => o.strength));
  return list.map(o => { const luck = o.draw * NOISE[noise](o.strength, strongest); return { ...o, luck, score: o.strength + luck }; }).sort((a, b) => b.score - a.score);
}
const lower = s => s.toLowerCase();

function startThread(p) {
  const lines = p.story.map(([sentence, kind], i) => ({ n: i + 1, template: null, sentence, kind, fillers: [] }));
  lines.push({ n: lines.length + 1, template: null, sentence: p.ask, kind: 'question', asks: true, fillers: [] });
  return { puzzle: p, lines, last: 'start', hops: [], skip: new Set(), done: false, answer: null };
}
function needsMet(t, lines) {
  const count = {}, asked = {};
  lines.forEach(l => { count[l.kind] = (count[l.kind] || 0) + 1; });
  for (const need of t.needs) {
    if (Array.isArray(need)) { if (!need.some(k => count[k])) return false; }
    else { asked[need] = (asked[need] || 0) + 1; if ((count[need] || 0) < asked[need]) return false; }
  }
  if (!t.triggers.length) return true;
  const words = lower(lines.map(l => l.sentence).join(' ')).split(/[^a-z]+/);
  return t.triggers.some(w => words.includes(w));
}
function options(map, th, { noise, useWords = true, useRecord = true, useMistakes = true } = {}) {
  const hop = th.hops.length, out = [], words = useWords ? askWords(th.puzzle) : [];
  for (const id of TO) {
    const link = map.links[th.last + '>' + id];
    if (!link || link.cut || !needsMet(T[id], th.lines)) continue;
    if (th.skip.has(id) || !hasSource(T[id], th.lines)) continue;
    const missed = useMistakes ? mistakesOf(map, th.puzzle, th.last + '>' + id) : 0;
    const pull = words.length ? average(words.map(w => wordPull(map, w + '>' + id, useRecord))) : null, habit = linkPull(link, useRecord);
    out.push({ id, strength: (pull === null ? habit : (habit + pull) / 2) / (1 + missed * SET.mistakeWeight), missed, draw: chance(map.seed, 31, map.puzzlesSeen, hop, LINK_IDS.indexOf(th.last + '>' + id)) });
  }
  return rank(out, noise);
}
/* The question words that favoured the chosen step over the others that were possible, strongest first. */
function swayOf(map, th, opts, useRecord) {
  if (opts.length < 2) return [];
  return askWords(th.puzzle).map(word => {
    const s = opts.map(o => wordPull(map, word + '>' + o.id, useRecord));
    return { word, by: s[0] - average(s.slice(1)) };
  }).filter(x => x.by > .05).sort((a, b) => b.by - a.by);
}
/* One hop: the map picks a template, the model fills its blanks, the sentence joins the thread.
   If the model only repeats a line that is already there, the hop is dropped and the next best template is tried. */
async function hop(map, th, model, how = {}) {
  if (th.done) return th;
  let opts, id, filled;
  for (;;) {
    opts = options(map, th, how);
    if (!opts.length || th.hops.length >= SET.maxHops) { th.done = true; return th; }
    id = opts[0].id; filled = await fill(T[id], th, model);
    if (filled && !th.lines.some(l => lower(l.sentence) === lower(filled.sentence))) break;
    th.skip.add(id);
  }
  const line = { n: th.lines.length + 1, template: id, sentence: filled.sentence, kind: T[id].makes, fillers: filled.fillers };
  th.lines.push(line);
  th.hops.push({ link: th.last + '>' + id, line: line.n, repeats: [...th.skip], sway: how.useWords === false ? [] : swayOf(map, th, opts, how.useRecord), options: opts.map(({ id, strength, missed, draw, luck, score }) => ({ id, strength, missed, draw, luck, score })) });
  th.last = id; th.skip = new Set();
  if (line.kind === 'answer') { th.done = true; th.answer = line.fillers[0].words; }
  else if (th.hops.length >= SET.maxHops) th.done = true;
  return th;
}
/* "the kitchen", "kitchen" and "in the kitchen" count as the same answer. */
const plain = s => { let w = lower(s).replace(/[^a-z ]/g, '').trim(), was; do { was = w; w = w.replace(/^(in|at|to|by|of|is|a|an|the) /, ''); } while (w !== was); return { mice: 'mouse', wolves: 'wolf', cats: 'cat' }[w] ?? w; };
const sameAnswer = (a, b) => plain(a) === plain(b);
const isRight = th => th.answer !== null && sameAnswer(th.answer, th.puzzle.answer);
/* Lines the answer rested on, found by following each copied filler back to its source. */
function restedOn(th) {
  const seen = new Set(), end = th.lines[th.lines.length - 1];
  if (end.kind !== 'answer') return seen;
  const walk = n => { if (n === null || seen.has(n)) return; seen.add(n); th.lines[n - 1].fillers.forEach(f => walk(f.line)); };
  walk(end.n);
  return seen;
}
/* practice: for each puzzle, its recent share of right answers, how often it was tried, and when it was last tried. */
function noteTry(map, th, modelId) {
  const id = th.puzzle.id, right = isRight(th) ? 1 : 0, was = map.practice[id];
  map.practice[id] = was ? [was[0] + .4 * (right - was[0]), was[1] + 1, map.puzzlesSeen] : [right, 1, map.puzzlesSeen];
  if (modelId) map.raisedWith[modelId] = (map.raisedWith[modelId] ?? 0) + 1;
}
/* Which puzzle to practise next. "turn" goes through all of them in a shuffled order. "worst" first tries each one once, then
   takes the one with the worst recent record, and the one waiting longest if several tie. One pick in four is random, so the
   map does not get stuck on a puzzle the model cannot do, or forget one it could. */
function nextPick(map, puzzles, how) {
  const n = map.puzzlesSeen, fresh = shuffled(puzzles, map.seed, Math.floor(n / puzzles.length));
  if (how !== 'worst') return fresh[n % puzzles.length];
  const untried = fresh.filter(p => !map.practice[p.id]); if (untried.length) return untried[0];
  if (chance(map.seed, 8111, n) < .25) return puzzles[Math.floor(chance(map.seed, 8112, n) * puzzles.length)];
  return [...puzzles].sort((a, b) => map.practice[a.id][0] - map.practice[b.id][0] || map.practice[a.id][2] - map.practice[b.id][2])[0];
}
function learn(map, th) {
  const right = isRight(th), rested = restedOn(th), route = th.hops.map(h => T[th.lines[h.line - 1].template].id).join('>');
  const rate = map.routes[route] ?? .5, surprise = 1 + Math.abs((right ? 1 : 0) - rate);
  const used = new Set(), changes = {};
  th.hops.forEach(h => { const l = map.links[h.link]; l.uses++; if (right) l.wins++; if (rested.has(h.line)) used.add(h.link); });
  for (const id of LINK_IDS) {
    const l = map.links[id], before = l.strength;
    const push = used.has(id) ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1))) : 0;
    l.strength = Math.min(SET.high, Math.max(SET.low, before + push - SET.decay * before));
    if (push) changes[id] = [before, l.strength];
  }
  for (const id of used) { const key = mistakeKey(th.puzzle, id); if (right) delete map.mistakes[key]; else map.mistakes[key] = (map.mistakes[key] ?? 0) + 1; }
  const called = new Set();
  const askedWords = askWords(th.puzzle);
  for (const w of askedWords) for (const id of TO) map.words[w + '>' + id] ??= wordStart(map, w + '>' + id);
  th.hops.forEach(h => { if (rested.has(h.line)) askedWords.forEach(w => called.add(w + '>' + h.link.split('>')[1])); });
  for (const key of called) { const r = map.wordRecord[key] ??= [0, 0]; r[1]++; if (right) r[0]++; }
  for (const key in map.words) {
    const s = map.words[key], push = called.has(key) ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1))) : 0;
    map.words[key] = Math.min(SET.high, Math.max(SET.low, s + push - SET.decay * s));
  }
  map.routes[route] = rate + .3 * ((right ? 1 : 0) - rate);
  return { right, surprise, changes };
}
async function solve(map, p, model, { learning = true, ...how } = {}) {
  const th = startThread(p);
  while (!th.done) await hop(map, th, model, how);
  if (learning) { th.learned = learn(map, th); noteTry(map, th, model.id); }
  map.puzzlesSeen++;
  return th;
}
async function runPass(map, puzzles, model, opts = {}) {
  const pass = Math.floor(map.puzzlesSeen / puzzles.length), done = [];
  for (const p of shuffled(puzzles, map.seed, pass)) done.push(await solve(map, p, model, opts));
  return done;
}
const saveMap = map => JSON.stringify(map, null, 1);
function loadMap(text) {
  let m;
  try { m = JSON.parse(text); } catch { throw new Error('That file is not a saved map.'); }
  if (!m || m.format !== 'thought-map' || !m.links) throw new Error('That file is not a saved map.');
  if (!READS.includes(m.version)) throw new Error(`That map was saved by version ${Number(m.version) || '?'}. This page reads versions ${READS.join(' and ')}.`);
  const fresh = newMap(Number(m.seed) | 0);
  fresh.puzzlesSeen = Math.max(0, Number(m.puzzlesSeen) | 0);
  for (const id of LINK_IDS) {
    const l = m.links[id], s = Number(l?.strength);
    if (!l || !(s >= SET.low && s <= SET.high)) throw new Error(`The saved map has a missing or broken link: ${id}.`);
    Object.assign(fresh.links[id], { strength: s, uses: Number(l.uses) | 0, wins: Number(l.wins) | 0 }, l.cut ? { cut: true } : {});
  }
  for (const [k, v] of Object.entries(m.words || {})) { const [w, id] = k.split('>'); if (/^[a-z]+$/.test(w) && TO.includes(id) && v >= SET.low && v <= SET.high) fresh.words[k] = v; }
  for (const [k, r] of Object.entries(m.wordRecord || {})) { const [w, id] = k.split('>'); if (/^[a-z]+$/.test(w) && TO.includes(id) && Array.isArray(r) && r[0] >= 0 && r[1] >= r[0]) fresh.wordRecord[k] = [r[0] | 0, r[1] | 0]; }
  for (const [k, n] of Object.entries(m.mistakes || {})) { const [ask, link] = k.split('|'); if (/^[a-z ]+$/.test(ask) && fresh.links[link] && n > 0) fresh.mistakes[k] = Math.floor(n); }
  for (const [r, v] of Object.entries(m.routes || {})) if (/^[a-z>]+$/.test(r) && v >= 0 && v <= 1) fresh.routes[r] = v;
  for (const [k, v] of Object.entries(m.practice || {})) if (PUZZLES.some(p => p.id === k) && Array.isArray(v) && v[0] >= 0 && v[0] <= 1 && v[1] > 0) fresh.practice[k] = [Number(v[0]), v[1] | 0, v[2] | 0];
  for (const [k, n] of Object.entries(m.raisedWith || {})) if (/^[\w.-]+$/.test(k) && n > 0) fresh.raisedWith[k] = Math.floor(n);
  return fresh;
}
