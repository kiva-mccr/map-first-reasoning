const PACK = /*{{packs/harder-puzzles-1.json}}*/;
/* ===== Firmware: the kinds, the templates and the settings. Changes need sign-off. ===== */
const VERSION = '2.14', READS = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, '2.10', '2.11', '2.12', '2.13', '2.14'];  // older maps load too; whatever they did not store starts fresh. From 2.10 on a version is text, because as a number 2.10 is 2.1
const KINDS = ['question', 'event', 'fact', 'goal', 'note', 'choice', 'answer'];
const SET = { rate: .1, maxChange: .35, decay: .01, low: .02, high: .98, startLow: .2, startHigh: .5, noiseFloor: .1, maxHops: 12, mistakeWeight: 1 / 3, earlyBlame: .25, runOut: 'light', outBlame: .25, hormone: 'off', reach: .1, reachHalf: 200, reachMost: 12, reachNew: 5, feelGood: .1, feelBad: .1, feelTries: 10, curious: 0, hopeKeep: .98, fixedNoise: .5,
  trouble: .25, shaky: .3,                                                                             // repeated runs
  growEvery: 100, keepCases: 500, minUses: 6, minWin: .65, margin: .02, tries: 3, longest: 4, room: 14, quiet: 700, fade: 'none', names: 'ignore', steps: 'all', fadeRivals: .1, luck: .25, splitErrors: .3, splitMargin: .06, fill: 'given', starter: 'easy', lessons: 'off', unused: 'off', patterns: 'off', askWhen: 'wrong too', notes: 'off', askMore: 'off', pushAfter: 4, pushMost: 6, noteFails: 3, noteKeep: 1000, maxAsks: 8, dropAfter: 20, dropRatio: 4,
  coach: 'learned', coachEvery: 50, coachLooks: 200, coachCost: .03, coachTrial: 10, coachTools: 'order', coachWhen: 'always', coachAsks: 6, kin: 'off', idle: 'keep', idleAfter: 6 };   // growing patterns

/* needs: every entry must be in the thread; an entry that is a list means "any one of these".
   blanks: name -> [type, kinds of line it may be filled from]. "copy" takes a few words, "whole" takes a whole line,
   "open" is supplied, by the puzzle table or by the model, and marked so. "story" is any given line except the question. */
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
].concat(PACK.templates).map(t => ({ version: 1, kind: t.triggers ? 'knowledge' : 'method', status: 'taught', triggers: [], ...t }));
const T = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
const ASLEEP = ['similar', 'use'];             // nothing yet can supply a past case, so these never run
const FROM = ['start', ...TEMPLATES.map(t => t.id).filter(i => i !== 'answer' && !ASLEEP.includes(i))];
const TO = FROM.slice(1).concat('answer');
const ADDED = new Set(PACK.templates.map(t => t.id)), touchesNew = id => id.split('>').some(x => ADDED.has(x));
const LINK_IDS = (all => [...all.filter(id => !touchesNew(id)), ...all.filter(touchesNew)])(FROM.flatMap(a => TO.map(b => a + '>' + b)));   // old links keep their numbers, so old maps and old luck stay the same

/* ===== The puzzles and the hop table =====
   Each family is a list of hand-chosen words plus one hand-written set of fillings, spelled out per puzzle.
   A filling is [template, label, {blank: [words, source]}, label that must come first].
   A source is "s1" (story line 1), "q" (the question), the label of an earlier filling, or null for an open blank.
   Wrong fillings are left in on purpose; they are what makes a bad route fail. */
const lower = s => s.toLowerCase();
const cap = s => s[0].toUpperCase() + s.slice(1);
const FAMILIES = { swap: 'Who ran away', chaser: 'Who did the chasing', place: 'Two facts', late: 'Late clue' };
const PUZZLES = [];

function askFills(ask, one, two) {
  return [
    ['goal', 'goal', { thing: [ask, 'q'] }],
    ['split', 'split', { problem: [ask, 'q'], 'part 1': [one, null], 'part 2': [two, null] }],
    ['need', 'need', { goal: [ask, 'goal'], need: [one, null] }],
    ['need', 'need2', { goal: [ask, 'split'], need: [two, null] }]
  ];
}
function chaseFills(n, a, b, verb = 'chased') {   // story line n says that a chased b
  return [
    ['event', 'event' + n, { X: [a, 's' + n], did: [verb, 's' + n], Y: [b, 's' + n] }, n > 1 ? 'event1' : null],
    ['runs', 'runs' + n, { X: [a, 'event' + n], Y: [b, 'event' + n] }],
    ['catches', 'catches' + n, { X: [a, 'event' + n], Y: [b, 'event' + n] }],
    ['check', 'notruns' + n, { claim: [`${b} runs away`, 'runs' + n], result: [`${a} runs away`, null] }],       // wrong about this chase
    ['check', 'notcatches' + n, { claim: [`${a} catches ${b}`, 'catches' + n], result: [`${b} got away`, null] }],
    ['follows', 'joined' + n, { 'fact 1': [`${b} runs away`, 'runs' + n], 'fact 2': [`${a} catches ${b}`, 'catches' + n], 'new fact': [`${a} wins`, null] }], // wrong
    ['answer', 'a1' + n, { thing: [b, 'runs' + n] }],
    ['answer', 'a2' + n, { thing: [a, 'catches' + n] }],                                                          // wrong: names the chaser
    ['answer', 'a3' + n, { thing: [a, 'notruns' + n] }],                                                          // wrong
    ['answer', 'a4' + n, { thing: [b, 'notcatches' + n] }],
    ['answer', 'a5' + n, { thing: [a, 'joined' + n] }]                                                            // wrong
  ];
}
function placeFills([thing, box, room, other], moved) {
  const f1 = `${thing} is in ${box}`, f2 = `${box} is in ${room}`, mv = `${box} was moved to ${other}`, inRoom = `${thing} is in ${room}`, inOther = `${thing} is in ${other}`;
  const rows = [
    ['event', 'event1', moved ? { X: [box, 's3'], did: ['was moved to', 's3'], Y: [other, 's3'] } : { X: [thing, 's1'], did: ['is in', 's1'], Y: [box, 's1'] }],
    ['follows', 'joined1', { 'fact 1': [f1, 's1'], 'fact 2': [f2, 's2'], 'new fact': [inRoom, null] }],           // wrong if the box was moved
    ['check', 'not1', { claim: [f1, 's1'], result: [`${thing} is somewhere else`, null] }],                       // a dead end
    ['check', 'notroom', { claim: [inRoom, 'joined1'], result: [inOther, null] }],                                // right only if the box was moved
    ['answer', 'a1', { thing: [box, 's1'] }],                                                                     // wrong: stops too early
    ['answer', 'a2', { thing: [room, 'joined1'] }],
    ['answer', 'a3', { thing: ['somewhere else', 'not1'] }],
    ['answer', 'a4', { thing: [other, 'notroom'] }]
  ];
  if (moved) rows.push(
    ['follows', 'joined2', { 'fact 1': [f1, 's1'], 'fact 2': [mv, 'event1'], 'new fact': [inOther, null] }],
    ['check', 'notother', { claim: [inOther, 'joined2'], result: [inRoom, null] }],
    ['answer', 'a5', { thing: [other, 'joined2'] }],
    ['answer', 'a6', { thing: [room, 'notother'] }]);
  return rows;
}
const addChase = (id, a, b) => PUZZLES.push({
  id, family: 'swap', answer: b, ask: 'Which one ran away?', story: [[`${cap(a)} chased ${b}.`, 'question']],
  table: [...askFills('which one ran away', 'who was chasing', 'who was chased'), ...chaseFills(1, a, b)]
});
const addChaser = (id, a, b) => PUZZLES.push({      // the same stories with the opposite question, so the right step depends on what was asked
  id, family: 'chaser', answer: a, ask: 'Which one did the chasing?', story: [[`${cap(a)} chased ${b}.`, 'question']],
  table: [...askFills('which one did the chasing', 'who was chasing', 'who was chased'), ...chaseFills(1, a, b)]
});
const addTurned = (id, a, b) => PUZZLES.push({
  id, family: 'late', answer: a, ask: 'Which one ran away in the end?', story: [[`${cap(a)} chased ${b}.`, 'question'], [`Then ${b} turned and chased ${a}.`, 'question']],
  table: [...askFills('which one ran away in the end', 'who was chasing last', 'who was chased last'), ...chaseFills(1, a, b), ...chaseFills(2, b, a)]
});
const addPlace = (id, w, moved) => {
  const [thing, box, room, other] = w, ask = `which room holds ${thing}`;
  PUZZLES.push({
    id, family: moved ? 'late' : 'place', answer: moved ? other : room, ask: cap(ask) + '?',
    story: [[`${cap(thing)} is in ${box}.`, 'fact'], [`${cap(box)} is in ${room}.`, 'fact'], ...(moved ? [[`Then ${box} was moved to ${other}.`, 'question']] : [])],
    table: [...askFills(ask, `where ${thing} is`, `where ${box} is`), ...placeFills(w, moved)]
  });
};
[['the dog', 'the cat'], ['the fox', 'the rabbit'], ['the wolf', 'the sheep'], ['the girl', 'the boy'], ['the guard', 'the thief'], ['the goose', 'the farmer'], ['the bear', 'the hiker']]
  .forEach(([a, b], i) => { addChase(`swap-${i + 1}a`, a, b); addChase(`swap-${i + 1}b`, b, a); addChaser(`chaser-${i + 1}a`, a, b); addChaser(`chaser-${i + 1}b`, b, a); });
[['the ball', 'the box', 'the kitchen', 'the hall'], ['the key', 'the drawer', 'the study', 'the garage'], ['the ring', 'the jar', 'the pantry', 'the attic'], ['the map', 'the chest', 'the cellar', 'the study'],
 ['the coin', 'the purse', 'the bedroom', 'the hall'], ['the letter', 'the folder', 'the office', 'the kitchen'], ['the spoon', 'the bowl', 'the dining room', 'the pantry'],
 ['the torch', 'the bag', 'the garage', 'the cellar'], ['the book', 'the crate', 'the attic', 'the bedroom'], ['the cup', 'the basket', 'the hall', 'the office'],
 ['the toy', 'the bucket', 'the bathroom', 'the garage'], ['the watch', 'the case', 'the library', 'the attic'], ['the shell', 'the tin', 'the workshop', 'the library'], ['the ticket', 'the wallet', 'the lounge', 'the bathroom']]
  .forEach((w, i) => addPlace(`place-${i + 1}`, w));
[['the dog', 'the cat'], ['the hen', 'the fox'], ['the goat', 'the bull'], ['the knight', 'the dragon'], ['the pirate', 'the sailor'], ['the crab', 'the gull'], ['the clown', 'the juggler']]
  .forEach(([a, b], i) => addTurned(`late-${i + 1}`, a, b));
[['the ball', 'the box', 'the kitchen', 'the hall'], ['the key', 'the drawer', 'the study', 'the garage'], ['the ring', 'the jar', 'the pantry', 'the attic'], ['the coin', 'the purse', 'the bedroom', 'the lounge'],
 ['the letter', 'the folder', 'the office', 'the library'], ['the cup', 'the basket', 'the dining room', 'the cellar'], ['the torch', 'the bag', 'the garage', 'the workshop']]
  .forEach((w, i) => addPlace(`late-${i + 8}`, w, true));

const OLD = [...PUZZLES];
/* The short stories of version 2, with fillings, so they can be run with or without a model. Their ids begin with "m-", because some
   of version 1's ids stand for other stories. FRESH and REWORDED are kept aside: never practised, only used by tests. */
const SHORT = [], FRESH = [], REWORDED = [];
Object.assign(FAMILIES, { where: 'Where is it now', whatkind: 'What kind is it' });
const ANIMALS = [['the dog', 'the cat'], ['the fox', 'the rabbit'], ['the guard', 'the thief'], ['the goose', 'the farmer']];
const chase = (list, tag, verb, who = ANIMALS) => who.forEach(([a, b], i) => [[a, b, 'a'], [b, a, 'b']].forEach(([x, y, z]) => {
  const story = [[`${cap(x)} ${verb} ${y}.`, 'question']];
  list.push({ id: `swap${tag}-${i + 1}${z}`, family: 'swap', answer: y, ask: 'Which one ran away?', story }, { id: `chaser${tag}-${i + 1}${z}`, family: 'chaser', answer: x, ask: 'Which one did the chasing?', story });
}));
chase(SHORT, '', 'chased'); chase(REWORDED, '-pursued', 'pursued'); chase(REWORDED, '-ranafter', 'ran after');
chase(FRESH, '-fresh', 'chased', [['the wolf', 'the sheep'], ['the horse', 'the donkey']]);
const PLACES = [['the ball', 'the box', 'the kitchen', 'the hall'], ['the key', 'the drawer', 'the study', 'the garage'], ['the ring', 'the jar', 'the pantry', 'the attic'], ['the map', 'the chest', 'the cellar', 'the study'], ['the coin', 'the purse', 'the bedroom', 'the hall'], ['the letter', 'the folder', 'the office', 'the kitchen'], ['the spoon', 'the bowl', 'the dining room', 'the pantry'], ['the torch', 'the bag', 'the garage', 'the cellar']];
const placeStories = (list, places, moved, from) => places.forEach(([thing, box, room, other], i) => {
  const story = [[`${cap(thing)} is in ${box}.`, 'fact'], [`${cap(box)} is in ${room}.`, 'fact']], ask = `Which room holds ${thing}?`;
  list.push(moved ? { id: `late-${i + from}`, family: 'late', answer: other, ask, story: [...story, [`Then ${box} was moved to ${other}.`, 'question']] } : { id: `place-${i + from}`, family: 'place', answer: room, ask, story });
});
const turned = (list, who, from) => who.forEach(([a, b], i) => list.push({ id: `late-${i + from}`, family: 'late', answer: a, ask: 'Which one ran away in the end?', story: [[`${cap(a)} chased ${b}.`, 'question'], [`Then ${b} turned and chased ${a}.`, 'question']] }));
placeStories(SHORT, PLACES, false, 1); turned(SHORT, [['the hen', 'the fox'], ['the goat', 'the bull'], ['the knight', 'the dragon'], ['the pirate', 'the sailor']], 1); placeStories(SHORT, PLACES.slice(0, 4), true, 5);
placeStories(FRESH, [['the book', 'the crate', 'the attic', 'the bedroom'], ['the toy', 'the bucket', 'the bathroom', 'the garage'], ['the watch', 'the case', 'the library', 'the attic'], ['the shell', 'the tin', 'the workshop', 'the library']], false, 9);
turned(FRESH, [['the crab', 'the gull'], ['the clown', 'the juggler']], 9); placeStories(FRESH, [['the ticket', 'the wallet', 'the lounge', 'the bathroom'], ['the glove', 'the basket', 'the cellar', 'the study']], true, 11);
/* From the bAbI tasks 2 and 15 (Weston and others, 2015), licensed CC BY 3.0: the shortest different puzzles of each. */
const BABI = [
 [ "babi2-1", "where", [ "Sandra grabbed the milk there.", "Sandra moved to the garden."], "Where is the milk?", "garden"
 ],
 [ "babi2-2", "where", [ "Daniel went back to the office.", "John went back to the bathroom.", "Mary took the milk there.", "Mary moved to the hallway."], "Where is the milk?", "hallway"
 ],
 [ "babi2-3", "where", [ "Sandra grabbed the milk there.", "Sandra moved to the garden.", "Sandra grabbed the football there.", "Sandra dropped the milk."], "Where is the milk?", "garden"
 ],
 [ "babi2-4", "where", [ "Daniel went to the bathroom.", "Mary picked up the football there.", "Mary travelled to the hallway.", "Sandra moved to the garden."], "Where is the football?", "hallway"
 ],
 [ "babi2-5", "where", [ "Mary grabbed the apple there.", "Mary grabbed the football there.", "Mary went back to the hallway.", "Sandra went back to the office."], "Where is the apple?", "hallway"
 ],
 [ "babi2-6", "where", [ "Sandra journeyed to the bathroom.", "Daniel picked up the apple there.", "Daniel journeyed to the kitchen.", "Daniel put down the apple."], "Where is the apple?", "kitchen"
 ],
 [ "babi2-7", "where", [ "Daniel went back to the office.", "John went back to the bathroom.", "Mary took the milk there.", "Mary moved to the hallway.", "John got the apple there.", "John left the apple."], "Where is the apple?", "bathroom"
 ],
 [ "babi2-8", "where", [ "Mary took the milk there.", "John went to the garden.", "Daniel grabbed the football there.", "Mary left the milk there.", "Daniel went back to the hallway.", "John journeyed to the hallway."], "Where is the football?", "hallway"
 ],
 [ "babi15-1", "whatkind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is emily afraid of?", "mouse"
 ],
 [ "babi15-2", "whatkind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is gertrude afraid of?", "mouse"
 ],
 [ "babi15-3", "whatkind", [ "Cats are afraid of mice.", "Jessica is a cat.", "Sheep are afraid of mice.", "Mice are afraid of sheep.", "Wolves are afraid of mice.", "Emily is a cat.", "Winona is a sheep.", "Gertrude is a wolf."], "What is jessica afraid of?", "mouse"
 ],
 [ "babi15-4", "whatkind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is winona afraid of?", "cat"
 ],
 [ "babi15-5", "whatkind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is emily afraid of?", "sheep"
 ],
 [ "babi15-6", "whatkind", [ "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of sheep.", "Emily is a cat.", "Gertrude is a wolf.", "Sheep are afraid of mice.", "Mice are afraid of cats.", "Jessica is a sheep."], "What is jessica afraid of?", "mouse"
 ],
 [ "babi15-7", "whatkind", [ "Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is winona afraid of?", "cat"
 ],
 [ "babi15-8", "whatkind", [ "Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is emily afraid of?", "mouse"
 ]
];
const BABI_FRESH = [["babi2-9", "where", ["Sandra grabbed the milk there.", "Sandra moved to the garden.", "Sandra grabbed the football there.", "Sandra dropped the milk.", "Sandra discarded the football.", "Sandra went to the hallway."], "Where is the milk?", "garden"], ["babi2-10", "where", ["Sandra travelled to the kitchen.", "Daniel grabbed the football there.", "Daniel took the milk there.", "John went to the bathroom.", "Daniel travelled to the hallway.", "Daniel dropped the milk."], "Where is the milk?", "hallway"], ["babi2-11", "where", ["Sandra moved to the hallway.", "Daniel journeyed to the garden.", "Daniel went back to the office.", "Sandra got the apple there.", "Sandra discarded the apple.", "Daniel travelled to the kitchen."], "Where is the apple?", "hallway"], ["babi2-12", "where", ["Daniel went to the bathroom.", "Mary picked up the football there.", "Mary travelled to the hallway.", "Sandra moved to the garden.", "Daniel journeyed to the kitchen.", "Mary travelled to the bedroom."], "Where is the football?", "bedroom"], ["babi15-9", "whatkind", ["Sheep are afraid of cats.", "Mice are afraid of sheep.", "Jessica is a mouse.", "Wolves are afraid of cats.", "Winona is a wolf.", "Cats are afraid of mice.", "Emily is a cat.", "Gertrude is a wolf."], "What is gertrude afraid of?", "cat"], ["babi15-10", "whatkind", ["Mice are afraid of wolves.", "Wolves are afraid of cats.", "Cats are afraid of mice.", "Emily is a wolf.", "Sheep are afraid of cats.", "Winona is a cat.", "Jessica is a sheep.", "Gertrude is a cat."], "What is emily afraid of?", "cat"], ["babi15-11", "whatkind", ["Mice are afraid of wolves.", "Wolves are afraid of cats.", "Cats are afraid of mice.", "Emily is a wolf.", "Sheep are afraid of cats.", "Winona is a cat.", "Jessica is a sheep.", "Gertrude is a cat."], "What is jessica afraid of?", "cat"], ["babi15-12", "whatkind", ["Mice are afraid of cats.", "Sheep are afraid of wolves.", "Cats are afraid of mice.", "Gertrude is a sheep.", "Emily is a cat.", "Jessica is a cat.", "Wolves are afraid of cats.", "Winona is a sheep."], "What is gertrude afraid of?", "wolf"]];
[[BABI, SHORT], [BABI_FRESH, FRESH]].forEach(([from, list]) => from.forEach(([id, family, story, ask, answer]) => list.push({ id, family, answer, ask, story: story.map(s => [s, 'fact']) })));
/* The fillings for the bAbI stories, worked out from their fixed wording. As above, some fillings are wrong on purpose. */
function carryFills({ story, ask, answer }) {
  const says = story.map(([s], i) => { const [, who, did, what] = /^(\w+) (.+?) the (\w+)(?: there)?\.$/.exec(s); return { n: i + 1, s: bareLine(s), who, did, what, moves: / to$/.test(did), takes: /^(grabbed|took|got|picked up)$/.test(did) }; });
  const thing = /the (\w+)\?/.exec(ask)[1], q = `where is the ${thing}`, took = says.find(l => l.takes && l.what === thing), went = says.filter(l => l.moves && l.who === took.who), hit = went.filter(l => l.what === answer).pop(), other = says.filter(l => l.moves && l !== hit).pop();
  const join = (label, b, after) => [['follows', label, { 'fact 1': [took.s, 's' + took.n], 'fact 2': [b.s, 's' + b.n], 'new fact': [`the ${thing} is in the ${b.what}`, null] }, after], ['answer', 'a-' + label, { thing: [`the ${b.what}`, label] }]];
  return [...askFills(q, `who has the ${thing}`, 'where they went'),
    ...join('joined1', hit, null), ...(other ? join('joined2', other, 'joined1') : []),      // the second join is about somebody else, or an earlier place
    ['check', 'not1', { claim: [took.s, 's' + took.n], result: [`the ${thing} is somewhere else`, null] }], ['answer', 'a-not', { thing: ['somewhere else', 'not1'] }],
    ['answer', 'a-early', { thing: [took.who, 's' + took.n] }]];                                // wrong: names the person
}
function kindFills({ story, ask }) {
  const who = /What is (\w+) /.exec(ask)[1], one = { cat: 'cats', mouse: 'mice', wolf: 'wolves', sheep: 'sheep' }, at = f => { const i = story.findIndex(([s]) => f(lower(bareLine(s)))); return { n: i + 1, s: bareLine(story[i][0]) }; };
  const is = at(s => s.startsWith(who + ' is a ')), sort = is.s.split(' ').pop(), fears = k => { const l = at(s => s.startsWith(one[k] + ' are ')); return { ...l, what: l.s.split(' ').pop() }; }, mine = fears(sort), next = Object.keys(one).find(k => one[k] === mine.what), far = fears(next);
  return [...askFills(`what is ${who} afraid of`, `what ${who} is`, `what a ${sort} is afraid of`),
    ['follows', 'joined1', { 'fact 1': [is.s, 's' + is.n], 'fact 2': [mine.s, 's' + mine.n], 'new fact': [`${who} is afraid of ${mine.what}`, null] }], ['answer', 'a1', { thing: [mine.what, 'joined1'] }],
    ['follows', 'joined2', { 'fact 1': [mine.s, 's' + mine.n], 'fact 2': [far.s, 's' + far.n], 'new fact': [`${who} is afraid of ${far.what}`, null] }, 'joined1'], ['answer', 'a2', { thing: [far.what, 'joined2'] }],   // wrong: one step too far
    ['check', 'not1', { claim: [is.s, 's' + is.n], result: [`${who} is something else`, null] }], ['answer', 'a3', { thing: ['something else', 'not1'] }],
    ['answer', 'a4', { thing: [sort, 's' + is.n] }]];                                         // wrong: says what it is
}
const bareLine = s => s.replace(/\.$/, '');
for (const list of [SHORT, FRESH, REWORDED]) for (const p of list) {
  const ask = lower(bareLine(p.ask.replace('?', ''))), line = i => /^(?:Then )?(.+?) (?:turned and )?(chased|pursued|ran after) (.+)\.$/.exec(p.story[i][0]), names = i => { const m = line(i); return [lower(m[1]), m[3]]; };
  if (p.family === 'where') p.table = carryFills(p);
  else if (p.family === 'whatkind') p.table = kindFills(p);
  else if (/holds/.test(p.ask)) {
    const parts = p.story.map(([s]) => /^(?:Then )?(.+?) (?:is in|was moved to) (.+)\.$/.exec(s)), moved = parts.length > 2;
    p.table = [...askFills(ask, `where ${lower(parts[0][1])} is`, `where ${lower(parts[1][1])} is`), ...placeFills([lower(parts[0][1]), parts[0][2], parts[1][2], moved ? parts[2][2] : ''], moved)];
  } else p.table = [...line(0)[2] !== 'chased' ? askFills(ask, 'who was in front', 'who was behind') : askFills(ask, p.story.length > 1 ? 'who was chasing last' : 'who was chasing', p.story.length > 1 ? 'who was chased last' : 'who was chased'), ...p.story.flatMap((_, i) => chaseFills(i + 1, ...names(i), line(i)[2]))];
  p.id = 'm-' + p.id; p.short = true;
}

PUZZLES.push(...PACK.puzzles, ...SHORT); Object.assign(FAMILIES, PACK.families);const PRACTICE = PUZZLES.filter(p => !p.held && !p.short), HARDER = PACK.puzzles.filter(p => !p.held), HELD = k => PUZZLES.filter(p => p.held === k);
/* Eleven kinds of puzzle that need a way of thinking: test a claim, suppose, a rule that fails, plan back from a goal, tell apart, more than one explanation,
   what makes the difference, what they have in common, either way, seen rather than heard, one thing with two names.
   Not among PRACTICE. With SET.lessons 'on' their worked examples also go into the map's memory (memory.js). */
const THINKING = /*{{packs/thinking-puzzles-1.json}}*/;
PUZZLES.push(...THINKING.puzzles); Object.assign(FAMILIES, THINKING.families);

/* ===== The model's part: fill the blanks of one sentence, and nothing else ===== */
const EXAMPLE = {                                  // finished examples shown to the model. Their stories are never used in a puzzle.
  front: ['The boy followed the girl.', 'Which one was in front?'], bear: ['The bear chased the deer.', 'Which one ran away?'], pen: ['The pen is in the cup.', 'The cup is in the attic.', 'Which room holds the pen?'],
  hunt: ['The bear chased the deer.', 'Which one was the hunter?'], shed: ['Then the cup was moved to the shed.', 'Which place has the cup?'], crow: ['Owls are fond of nuts.', 'Rex is a crow.', 'Crows are fond of seeds.', 'What is rex fond of?'], lamp: ['Ben walked to the shop.', 'Ann picked up the lamp.', 'Ann went to the barn.', 'Where is the lamp?']
};
/* The newer steps came with whole sentences as examples. The model stops at the last new blank, so the examples do too. */
const shortened = (t, said) => { const n = asked(t).filter(p => p.blank).length; let at = 0; for (let i = 0; i < n; i++) at = said.indexOf(']', at) + 1; return said.slice(0, at).replace(/\[[^\]]+\]/g, lower); };
const SHOWN = {
  event: [[EXAMPLE.front, 'The event is: [the boy] [followed] [the girl]'], [EXAMPLE.shed, 'The event is: [the cup] [was moved to] [the shed]']],
  goal: [[EXAMPLE.front, 'The question asks for [which one was in front]']],
  split: [[EXAMPLE.pen, 'Split [which room holds the pen] into [where the pen is] and [where the cup is]']],
  runs: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  catches: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  need: [[[...EXAMPLE.pen, 'The question asks for which room holds the pen.'], 'To find [which room holds the pen], first find [where the cup is]']],
  follows: [[EXAMPLE.pen, 'From [the pen is in the cup] and [the cup is in the attic], it follows that [the pen is in the attic]'], [EXAMPLE.lamp, 'From [ann picked up the lamp] and [ann went to the barn], it follows that [the lamp is in the barn]'], [EXAMPLE.crow, 'From [rex is a crow] and [crows are fond of seeds], it follows that [rex is fond of seeds]']],
  check: [[EXAMPLE.pen, 'Check: if not [the pen is in the cup], then [the pen is somewhere else]']],
  ...Object.fromEntries(PACK.templates.map(t => [t.id, t.shown.map(([lines, said]) => [lines, shortened(t, said)])])),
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
const stem = w => ({ mice: 'mouse', wolves: 'wolf' })[w] ?? (w.length > 3 ? w.replace(/s$/, '') : w);
const keyWords = s => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => !SMALL.has(w)).map(stem));
const shareWord = (a, b) => { const x = keyWords(wholeLine(a)); return [...keyWords(wholeLine(b))].some(w => x.has(w)); };
const isKind = (l, kinds) => l.template ? kinds.includes(l.kind) : l.asks ? kinds.includes('question') : kinds.includes('story') ? l.kind === 'question' : l.kind === 'fact' && kinds.includes('fact');
const newestMade = (lines, kinds) => lines.filter(l => l.template && kinds.includes(l.kind)).slice(-1);
function linesFor(t, blank, lines) {
  const kinds = t.blanks[blank].slice(1), used = new Set();
  if (ADDED.has(t.id)) return lines.filter(l => isKind(l, kinds));                     // the newer steps, not yet tried with a real model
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
  if (t.id === 'runs' || t.id === 'catches') return ['root ::= "When " both', 'both ::= ' + inOrder(linesFor(t, 'X', lines)[0]).map(([x, y]) => quote(`[${x}] chases [${y}]`)).join(' | ')].join('\n');
  if (t.id === 'event') return ['root ::= "The event is: " happening', 'happening ::= ' + happenings(linesFor(t, 'X', lines)[0]).map(p => quote(p.map(w => `[${w}]`).join(' '))).join(' | ')].join('\n');
  if (t.id === 'follows') return ['root ::= "From " pair ", it follows that [" open "]"', 'pair ::= ' + pairs(t, lines).map(([a, b]) => quote(`[${wholeLine(a)}] and [${wholeLine(b)}]`)).join(' | '), 'open ::= word (" " word){0,7}', "word ::= [a-zA-Z] [a-zA-Z'-]*"].join('\n');
  ps.filter(p => p.blank && !p.again && t.blanks[p.blank][0] !== 'open').forEach((p, i) => { name[p.blank] = 'copy' + 'abc'[i]; rules.push(`copy${'abc'[i]} ::= ${choices(t, p.blank, lines).map(quote).join(' | ')}`); });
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
function* fill(t, th) {
  const wrote = yield [promptFor(t, th.lines), grammar(t, th.lines)], names = [];
  const re = asked(t).map(p => { if (p.fixed !== undefined) return escapeRe(p.fixed); names.push(p.blank); return '\\[([^\\]]+)\\]'; }).join(''), m = new RegExp('^' + re + '$').exec(wrote.trim());
  if (!m) return null;
  const fillers = names.map((blank, i) => {
    const words = m[i + 1]; if (t.blanks[blank][0] === 'open') return { blank, words, line: null };
    const from = linesFor(t, blank, th.lines).filter(l => (t.blanks[blank][0] === 'whole' ? [wholeLine(l)] : phrases([l], t.id === 'answer')).includes(words.toLowerCase())).pop();
    return { blank, words, line: from ? from.n : undefined };
  });
  if (t.id === 'follows') { const hit = pairs(t, th.lines).filter(([a, b]) => wholeLine(a) === fillers[0].words.toLowerCase() && wholeLine(b) === fillers[1].words.toLowerCase()).pop(); if (!hit) return null; hit.forEach((l, i) => { fillers[i].line = l.n; }); }
  if (fillers.some(f => f.line === undefined) || (t.id === 'follows' && fillers[0].line === fillers[1].line)) return null;
  const by = Object.fromEntries([...fillers].reverse().map(f => [f.blank, f.words]));
  return { fillers: fillers.filter((f, i) => names.indexOf(f.blank) === i), sentence: t.text.replace(/\[([^\]]+)\]/g, (_, b) => by[b]).replace(/^./, c => c.toUpperCase()) };
}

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
/* A map's own patterns sit beside the taught ones. A split pattern rests while its two halves stand in for it. */
const find = (map, id) => T[id] ?? map.grown.find(t => t.id === id);
/* SET.steps: 'all'; 'first', the nine from before the harder puzzles; 'few', those nine without the four that crowded a real model. */
const FIRST = new Set(TO.filter(id => !ADDED.has(id))), CROWD = new Set(['goal', 'split', 'need', 'check']), stepIn = id => SET.steps === 'all' || FIRST.has(id) && !(SET.steps === 'few' && CROWD.has(id));
const awake = (map, model) => model ? TO.filter(stepIn).map(id => T[id])     // patterns a map grew sit out while a model or the memory fills the blanks
  : TO.filter(id => stepIn(id) && !map.resting.includes(id)).map(id => T[id]).concat(map.grown.filter(t => !map.resting.includes(t.id) && (t.steps ?? [t]).every(x => stepIn(x.base ?? x.id))));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return h | 0; };
const linkNo = Object.fromEntries(LINK_IDS.map((id, i) => [id, i])), drawKey = id => linkNo[id] ?? hash(id);
const linkOf = (map, a, b) => map.links[a + '>' + b] ??= { from: a, to: b, strength: SET.startLow + (SET.startHigh - SET.startLow) * chance(map.seed, 101, drawKey(a + '>' + b)), uses: 0, wins: 0 };
function newMap(seed) {
  const links = {};
  LINK_IDS.forEach((id, i) => {
    const [from, to] = id.split('>');
    links[id] = { from, to, strength: SET.startLow + (SET.startHigh - SET.startLow) * chance(seed, 101, i), uses: 0, wins: 0 };
  });
  return { format: 'thought-map', version: VERSION, seed, puzzlesSeen: 0, templates: TEMPLATES, links, words: {}, wordRecord: {}, mistakes: {}, routes: {}, grown: [], resting: [], cases: [], log: [], refused: [], born: 0, settings: [], practice: {}, raisedWith: {} };
}
/* Every word of the question has its own learned link to every step: "chasing>catches".
   Every link also keeps its whole record of wins and tries. Its pull is half strength, which follows recent
   results, and half record, which remembers all of them. A step's strength is the average of the pull of its
   habit link and the pull of its question-word links. */
const winShare = (wins, uses) => (wins + 1) / (uses + 2);      // starts at one half and firms up with use
const linkPull = (l, useRecord = true) => useRecord ? (l.strength + winShare(l.wins, l.uses - (l.eased || 0))) / 2 : l.strength;   // eased: the part of its losses it was let off
const wordPull = (map, key, useRecord = true) => useRecord ? (wordStrength(map, key) + winShare(...(map.wordRecord[key] ?? [0, 0]))) / 2 : wordStrength(map, key);
const keep = (store, p, make) => { if (!store.has(p)) store.set(p, make()); return store.get(p); }, told = new WeakMap();
const SMALL = new Set('the a an is are was were of in at to and there then back went it one which where what who did'.split(' '));
/* The words of the question. With SET.names 'ignore', the names that also stand in the story are left out, so that what is learned
   about one story helps with the next. 'keep' is the rule of versions 1 to 2. */
const shapes = { keep: new WeakMap(), ignore: new WeakMap() }, wordSets = { keep: new WeakMap(), ignore: new WeakMap() };
const askShape = p => keep(shapes[SET.names], p, () => {
  const all = p.ask.toLowerCase().match(/[a-z]+/g); if (SET.names === 'keep') return all;
  const inStory = new Set(p.story.flatMap(([sentence]) => sentence.toLowerCase().match(/[a-z]+/g))); return all.filter(w => SMALL.has(w) || !inStory.has(w));
});
const askWords = p => keep(wordSets[SET.names], p, () => [...new Set(askShape(p))]);
const storyWords = p => keep(told, p, () => new Set((p.story.map(s => s[0]).join(' ') + ' ' + p.ask).toLowerCase().match(/[a-z]+/g)));
const wordStart = (map, key) => SET.startLow + (SET.startHigh - SET.startLow) * chance(map.seed, 55, ...[...key].map(c => c.charCodeAt(0)));
const wordStrength = (map, key) => map.words[key] ?? wordStart(map, key);
/* For each question and link, how many times in a row it has led to a wrong answer. One right answer clears it.
   Every repeat holds the link back further on that question: after 3 its pull is halved, after 6 it is a third. */
const mistakeKey = (p, link) => (SET.names === 'keep' ? p.ask.toLowerCase().replace(/[^a-z ]/g, '') : askShape(p).join(' ')) + '|' + link;
const mistakesOf = (map, p, link) => map.mistakes[mistakeKey(p, link)] ?? 0;
const average = a => a.reduce((x, y) => x + y, 0) / a.length;
/* How much luck a choice gets, from the strengths of the links that are possible at that point.
   "settled" is the rule in use, chosen by Kiva on 25 December 2026: one trusted link quiets every choice there.
   Since version 1.7 it is multiplied by how.luck, a quarter unless set (1 is the rule of versions 1 to 1.6).
   "own" is the brief's first rule, kept only so the noise test can show why it was replaced. */
const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);
const NOISE = {
  settled: (own, strongest, luck) => luck * noiseFor(strongest),
  fixed: () => SET.fixedNoise,
  none: () => 0,
  own: own => noiseFor(own)
};
/* Scores a list of { id, strength, draw }, best first. draw is the 0 to 1 random number for that link. */
function rank(list, noise = 'settled', share = SET.luck) {
  const strongest = Math.max(...list.map(o => o.strength));
  return list.map(o => { const luck = o.draw * NOISE[noise](o.strength, strongest, share); return { ...o, luck, score: o.strength + luck }; }).sort((a, b) => b.score - a.score);
}

function startThread(p) {
  const lines = p.story.map(([sentence, kind], i) => ({ n: i + 1, label: 's' + (i + 1), template: null, sentence, kind, fillers: [], ...(p.said?.[i] ? { said: p.said[i] } : {}) }));      // said: the line as it was written, if it was read by meaning (meaning.js)
  lines.push({ n: lines.length + 1, label: 'q', template: null, sentence: p.ask, kind: 'question', asks: true, fillers: [] });
  return { puzzle: p, lines, last: 'start', hops: [], skip: new Set(), done: false, answer: null, calls: 0, tried: 0 };
}
/* What the lines of a thread hold: how many of each kind, and every word. Lines are only ever added, so only new ones are read. */
const holding = new WeakMap();
function heldBy(lines) {
  const h = keep(holding, lines, () => ({ read: 0, count: {}, words: new Set() }));
  for (; h.read < lines.length; h.read++) {
    const l = lines[h.read];
    (l.kinds ?? [l.kind]).forEach(k => { h.count[k] = (h.count[k] || 0) + 1; });
    lower(l.sentence).split(/[^a-z]+/).forEach(w => h.words.add(w));
  }
  return h;
}
function needsMet(t, lines) {
  const { count, words } = heldBy(lines), asked = {};
  for (const need of t.needs) {
    if (Array.isArray(need)) { if (!need.some(k => count[k])) return false; }
    else { asked[need] = (asked[need] || 0) + 1; if ((count[need] || 0) < asked[need]) return false; }
  }
  return !t.triggers.length || t.triggers.some(w => words.has(w));
}
/*{{src/unused.js}}*/
/* What the hop table would write for this template now: a filling that is not in the thread yet, about what was asked if there is one,
   and among those the one that uses the newest line. Returns null when there is none. */
function lookUp(t, th) {
  let best = null, bestNew = 0, bestSide = true;
  const at = label => th.lines.find(l => l.label === label || l.labels?.includes(label));
  for (const [id, label, blanks, after, about] of th.puzzle.table) {
    if (id !== (t.base ?? t.id) || at(label) || (after && !at(after))) continue;
    if (about?.from?.some(s => !at(s)) || about?.spends && th.lines.some(l => l.spent ? l.spent.some(([x, from]) => x === id && from?.includes(about.spends)) : (l.base ?? l.template) === id && l.from?.includes(about.spends))) continue;
    let newest = Math.max(0, ...(about?.from ?? []).map(s => at(s).n)), ok = true;
    const side = !!about?.side;
    const fillers = Object.entries(blanks).map(([blank, [words, source]]) => {
      if (source === null) return { blank, words, line: null };
      const l = at(source);
      if (!l) { ok = false; return null; }
      newest = Math.max(newest, l.n);
      return { blank, words, line: l.n };
    });
    if (!ok || !newest) continue;
    if (!best || (side !== bestSide ? !side : newest > bestNew)) { bestNew = newest; bestSide = side; best = { label, fillers, from: about?.from }; }
  }
  if (!best) return null;
  if (t.lock && !best.fillers.some(f => f.blank === t.lock[0] && f.words === t.lock[1])) return null;
  /* A slip in an earlier line is carried on: what is copied from that line is copied as it now reads. */
  const swaps = [], base = t.base ?? t.id;
  best.fillers.forEach(f => { const from = f.line && th.lines[f.line - 1].swaps; if (from?.length) { const w = swapped(f.words, from); if (lower(th.lines[f.line - 1].sentence).includes(lower(w))) f.words = w; from.forEach(s => swaps.includes(s) || swaps.push(s)); } });
  if (swaps.length) best.fillers.forEach(f => { if (f.line === null) f.words = swapped(f.words, swaps); });
  return { ...best, base, swaps, sentence: wording(t, best.fillers) };
}
const wording = (t, fillers) => { const by = Object.fromEntries(fillers.map(f => [f.blank, f.words])); return t.text.replace(/\[([^\]]+)\]/g, (_, b) => by[b]).replace(/^./, c => c.toUpperCase()); };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const swapped = (words, swaps) => swaps.reduce((w, [a, b]) => w.replace(new RegExp(`\\b(${esc(a)}|${esc(b)})\\b`, 'gi'), x => lower(x) === lower(a) ? b : a), words);

/* ===== Slips: standing in for a small model's mistakes =====
   The hop table never misreads anything, so there would be nothing for repeated runs to catch. With slips on, a step
   sometimes puts the wrong words in a blank. Each step of each puzzle is easy, shaky or a blind spot. A blind spot slips
   most of the time and always the same way, so running it again does not help. The rates are a guess at about 1 step in
   10, which is what Llama 1B did on a laptop. How the slips divide into the three sorts has not been measured. */
const SLIPS = {
  none: null,
  mixed: { easy: [.75, .02], shaky: [.20, .25], blind: [.05, .75] },
  loose: { easy: [0, 0], shaky: [1, .10], blind: [0, 0] },
  stuck: { easy: [.87, .02], shaky: [0, 0], blind: [.13, .65] }
};
function slipRate(kind, key) {
  const s = SLIPS[kind ?? 'none']; if (!s) return [0, false];
  const r = chance(hash(key), 17);
  if (r < s.easy[0]) return [s.easy[1], false];
  return r < s.easy[0] + s.shaky[0] ? [s.shaky[1], false] : [s.blind[1], true];
}
/* The wrong words this step could take: what the same step says elsewhere in this puzzle, or two of its own blanks the wrong way round. */
const mixups = new Map();
function mixupsOf(p, id, label) {
  const key = p.id + '|' + id + '|' + label; if (mixups.has(key)) return mixups.get(key);
  const mine = p.table.find(r => r[0] === id && r[1] === label), out = [];
  const add = (a, b) => {
    let x = a.split(' '), y = b.split(' ');
    while (x.length > 1 && y.length > 1 && x[0] === y[0] && x[0] !== 'the') { x.shift(); y.shift(); }
    while (x.length > 1 && y.length > 1 && x[x.length - 1] === y[y.length - 1]) { x.pop(); y.pop(); }
    x = x.join(' '); y = y.join(' ');
    if (x !== y && x.split(' ').length < 4 && y.split(' ').length < 4 && !x.includes(y) && !y.includes(x) && !out.some(o => o[0] === x && o[1] === y)) out.push([x, y]);
  };
  for (const r of p.table) if (r[0] === id && r[1] !== label) for (const b in r[2]) if (mine[2][b]) add(mine[2][b][0], r[2][b][0]);
  if (mine[2].X && mine[2].Y) add(mine[2].X[0], mine[2].Y[0]);
  mixups.set(key, out); return out;
}
/* One run of a step. attempt is 0 for the first run, 1 for the second and so on. */
function call(map, t, th, attempt, slips) {
  if (t === LAST_CHECK) return lastCheck(th);
  if (t.steps) return callMerged(map, t, th, attempt, slips);
  if (SET.fill === 'memory') return MEM.recall(MEM.memoryOf(map), t, th);
  const good = lookUp(t, th); if (!good || !SLIPS[slips ?? 'none']) return good;
  const base = good.base, key = th.puzzle.id + '|' + base + '|' + good.label, [rate, blind] = slipRate(slips, key);
  if (chance(map.seed, 71, map.puzzlesSeen, th.tried, th.hops.length, th.part ?? 0, attempt, hash(base)) >= rate) return good;
  const ways = mixupsOf(th.puzzle, base, good.label); if (!ways.length) return good;
  const way = ways[Math.floor((blind ? chance(hash(key), 5) : chance(map.seed, 73, map.puzzlesSeen, th.tried, attempt, hash(key))) * ways.length)];
  const fillers = good.fillers.map(f => {
    const words = swapped(f.words, [way]); if (words === f.words) return f;
    if (f.line === null || lower(th.lines[f.line - 1].sentence).includes(lower(words))) return { ...f, words };
    const src = th.lines.find(l => lower(l.sentence).includes(lower(words))); return { ...f, words, line: src ? src.n : null, stray: !src };
  }), sentence = wording(t, fillers);
  return sentence === good.sentence ? good : { ...good, fillers, sentence, swaps: [...good.swaps, way], slipped: true };
}
/* A merged pattern writes several steps as one sentence. Every part can slip, so merging gets no accuracy for free here. */
function callMerged(map, t, th, attempt, slips) {
  const inner = { ...th, lines: [...th.lines] }, own = th.lines.length + 1, out = { fillers: [], labels: [], kinds: [], spent: [], swaps: [] }, said = [];
  for (let i = 0; i < t.steps.length; i++) {
    const s = t.steps[i], taught = T[s.base ?? s.id]; inner.part = i;
    if (!needsMet({ ...taught, ...s }, inner.lines)) return null;
    const r = call(map, s, inner, attempt, slips); if (!r) return null;
    inner.lines.push({ n: own + i, template: s.id, kind: taught.makes, ...r });
    said.push(r.sentence.replace(/\.$/, '')); out.labels.push(r.label); out.kinds.push(taught.makes); out.spent.push([r.base, r.from]); out.slipped ||= r.slipped;
    r.swaps.forEach(x => out.swaps.includes(x) || out.swaps.push(x));
    r.fillers.forEach(f => out.fillers.push({ ...f, part: i, line: f.line >= own ? own : f.line })); out.answer = r.fillers[0].words;
  }
  out.sentence = said.map((s, i) => i && /^(The |So |When |From |Check|To |Since |That )/.test(s) ? s[0].toLowerCase() + s.slice(1) : s).join('; ') + '.';
  return { ...out, label: out.labels[out.labels.length - 1] };
}
const fits = (t, p) => (t.when ?? []).every(([w, yes]) => storyWords(p).has(w) === yes);
/* Curiosity: while practising, a step gets an extra pull where it has hardly been tried for this kind of question: SET.curious at first, half of it
   after one try, a third after two. The count is kept only while SET.curious is above 0. In a test, and on a puzzle held back, the map uses only what it knows. */
const triedHere = (map, p, link) => map.tried?.[mistakeKey(p, link)] ?? 0;
const count = (tally, th) => { for (const h of th.hops) { const k = mistakeKey(th.puzzle, h.link); tally[k] = (tally[k] ?? 0) + 1; } };
const noteTried = (map, th) => count(map.tried ??= {}, th);
/* The same count, kept while SET.patterns is 'on'. Only the 3D picture reads it, to find the patterns in how a map thinks. No rule does. */
const noteTaken = (map, th) => count(map.taken ??= { ...map.tried }, th);
function options(map, th, { hormone = SET.hormone, curious = SET.curious, noise, luck, useWords = true, useRecord = true, useMistakes = true, model = false, help = false, learning = true } = {}) {
  const hop = th.hops.length, out = [], words = useWords ? askWords(th.puzzle) : [];
  const reach = hormone === 'off' || hormone === 'apart' ? 0 : SET.reach * (hormone === 'new' ? unfamiliar(map, th.puzzle) : 1);
  const wonders = curious > 0 && learning && !th.puzzle.held;
  const feels = hormone === 'apart' && triesOf(map, th.puzzle) < SET.feelTries;
  th.at = map.puzzlesSeen; th.sure = !learning;                                                          // in a test, lessons still on trial are left out
  for (const t of [...awake(map, model || SET.fill === 'memory'), ...(SET.unused === 'on' && !model ? [LAST_CHECK] : [])]) {
    const id = t.id, key = th.last + '>' + id;
    if (map.links[key]?.cut || !fits(t, th.puzzle) || !needsMet(t, th.lines)) continue;
    if (th.skip.has(id)) continue;
    const filled = model ? hasSource(t, th.lines) : call(map, t, th, 0, 'none');       // a model writes only the step that is chosen
    if (!filled && !(help && th.tried && MEM.canAsk(MEM.memoryOf(map), t, th))) continue;
    const missed = useMistakes ? mistakesOf(map, th.puzzle, key) : 0;
    const pull = words.length ? average(words.map(w => wordPull(map, w + '>' + id, useRecord))) : null, habit = linkPull(linkOf(map, th.last, id), useRecord);
    out.push({ id, strength: COACH.fixPull(map, th, id) * (pull === null ? habit : (habit + pull) / 2) / (1 + missed * SET.mistakeWeight) / (1 + (reach && reach * lingering(map, id))) * (feels ? feeling(map, id) : 1) + (wonders ? curious / (1 + triedHere(map, th.puzzle, key)) : 0), missed, draw: chance(map.seed, 31, map.puzzlesSeen, hop, drawKey(key), ...(th.tried ? [th.tried] : [])), filled });
  }
  return rank(out, noise, luck);
}
/* The question words that favoured the chosen step over the others that were possible, strongest first. */
function swayOf(map, th, opts, useRecord) {
  if (opts.length < 2) return [];
  return askWords(th.puzzle).map(word => {
    const s = opts.map(o => wordPull(map, word + '>' + o.id, useRecord));
    return { word, by: s[0] - average(s.slice(1)) };
  }).filter(x => x.by > .05).sort((a, b) => b.by - a.by);
}
/*{{src/lifeline.js}}*/
/* ===== One hop, with repeated runs =====
   how.repeat: 'once'; 'check' runs a step twice and a third time only if the two disagree; 'always' runs it three times;
   'noisy' is the brief's first idea, three runs only where the map is unsure of the route.
   Blur is the share of runs that disagree with the sentence the hop settled on. The runner-up is the next most common
   sentence or, when every run agreed, the step that came second.
   how.model: a model fills the blanks. It writes the same sentence every time, so a step runs once, and a sentence that breaks the
   rules or says nothing new is dropped and the next best step is tried. how.watch hears what was chosen, dropped and kept. */
function* hopSteps(map, th, how = {}) {
  if (th.done) return th;
  let opts, t, filled;
  for (;;) {
    opts = options(map, th, how); filled = null;
    if (!opts.length || th.hops.length >= SET.maxHops) { th.done = true; return th; }
    t = find(map, opts[0].id); how.watch?.({ is: 'chosen', id: t.id, opts });
    if (!how.model && opts[0].filled) break;
    filled = how.model ? yield* fill(t, th) : yield* MEM.askModel(MEM.memoryOf(map), t, th, how); th.calls++;
    if (filled && !th.lines.some(l => lower(l.sentence) === lower(filled.sentence))) break;
    how.watch?.({ is: 'dropped', id: t.id, sentence: filled?.sentence ?? null }); th.skip.add(t.id);
  }
  const noise = noiseFor(opts[0].strength), asked = filled ? 'once' : how.repeat ?? 'once', repeat = asked === 'trouble' ? (opts[0].missed >= (how.trouble ?? SET.trouble) ? 'check' : 'once') : asked, tally = new Map();
  let runs = repeat === 'always' || repeat === 'noisy' && noise >= SET.shaky ? 3 : repeat === 'check' ? 2 : 1;
  if (filled) tally.set(filled.sentence, { n: 1, r: filled });
  else for (let i = 0; i < runs; i++) {
    const r = call(map, t, th, i, how.slips) ?? opts[0].filled, e = tally.get(r.sentence); th.calls++;
    if (e) e.n++; else tally.set(r.sentence, { n: 1, r });
    if (repeat === 'check' && i === 1 && tally.size > 1) runs = 3;
  }
  const ranked = [...tally.values()].sort((a, b) => b.n - a.n), sway = how.useWords === false ? [] : swayOf(map, th, opts, how.useRecord);
  if (how.show && !filled) yield ['show', ranked[0].r];                     // the page may take a moment to show what the table wrote
  place(th, t, ranked[0].r, { sway, noise, runs, repeats: [...th.skip], blur: 1 - ranked[0].n / runs, tries: ranked.map((x, i) => ({ id: t.id, sentence: x.r.sentence, votes: x.n, kept: !i })), runner: ranked[1] ? { filled: ranked[1].r } : opts[1] ? { rival: opts[1].id } : null, options: opts.map(({ id, strength, missed, draw, luck, score }) => ({ id, strength, missed, draw, luck, score })) });
  th.skip = new Set(); how.watch?.({ is: 'kept', id: t.id });
  return th;
}
function place(th, t, filled, about) {
  const { answer, ...rest } = filled, line = { n: th.lines.length + 1, template: t.id, kind: t.makes, ...rest };
  th.lines.push(line); th.hops.push({ link: th.last + '>' + t.id, line: line.n, ...about }); th.last = t.id;
  if (t.makes === 'answer') { th.done = true; th.answer = answer ?? filled.fillers[0].words; }
  else if (th.hops.length >= SET.maxHops) th.done = true;
}
/* Go back to the blurriest hop and take its runner-up. When several are equally blurry, the hop the map was least sure of. */
function* backSteps(map, th, how = {}) {
  let at = -1, worst = -1;
  th.hops.forEach((h, i) => { const v = h.blur * 10 + h.noise; if (h.runner && v > worst) { worst = v; at = i; } });
  if (at < 0) return null;
  const h = th.hops[at], old = th.lines[h.line - 1], next = startThread(th.puzzle);
  Object.assign(next, { tried: th.tried + 1, calls: th.calls, lines: th.lines.slice(0, h.line - 1), hops: th.hops.slice(0, at), last: h.link.split('>')[0], dropped: [{ at: h.line, lines: th.lines.slice(h.line - 1), answer: th.answer }] });
  how.watch?.({ is: 'back', thread: next });
  if (h.runner.filled) place(next, find(map, old.template), h.runner.filled, { ...h, runner: null });
  else {
    const t = find(map, h.runner.rival); if (!t) return null;
    how.watch?.({ is: 'chosen', id: t.id, opts: [h.options.find(o => o.id === t.id), ...h.options.filter(o => o.id !== t.id)] });
    const r = how.model ? yield* fill(t, next) : call(map, t, next, 0, how.slips);
    if (!r || how.model && next.lines.some(l => lower(l.sentence) === lower(r.sentence))) return null; next.calls++;
    if (how.show && !how.model) yield ['show', r];
    place(next, t, r, { sway: [], noise: h.noise, runs: 1, repeats: [], blur: 0, tries: [{ id: t.id, sentence: r.sentence, votes: 1, kept: true }], runner: null, options: [h.options.find(o => o.id === t.id), ...h.options.filter(o => o.id !== t.id)] });
    how.watch?.({ is: 'kept', id: t.id });
  }
  while (!next.done) yield* hopSteps(map, next, how);
  return next;
}
/* "the kitchen", "kitchen" and "in the kitchen" count as the same answer. */
const plain = s => { let w = lower(s).replace(/[^a-z0-9 ]/g, '').trim(), was; do { was = w; w = w.replace(/^(in|at|to|by|of|is|a|an|the) /, ''); } while (w !== was); return { mice: 'mouse', wolves: 'wolf', cats: 'cat' }[w] ?? w; };
const sameAnswer = (a, b) => plain(a) === plain(b);
const isRight = th => th.answer !== null && sameAnswer(th.answer, th.puzzle.answer);
/* Lines the answer rested on, found by following each copied filler back to its source. */
function restedOn(th) {
  const seen = new Set(), end = th.lines[th.lines.length - 1];
  if (end.kind !== 'answer') return seen;
  const walk = n => { if (n === null || seen.has(n)) return; seen.add(n); th.lines[n - 1].fillers.forEach(f => walk(f.line)); };
  walk(end.n);
  th.lines.forEach(l => { if (l.template === LAST_CHECK.id && seen.has(l.fillers[0].line)) seen.add(l.n); });      // a remark shares the credit and blame of the line it is about
  return seen;
}
/* ===== The hormone rule =====
   SET.hormone 'new' or 'all' puts the blame where the hope was lost. The map remembers how often thoughts that passed a point ended right,
   from any thought ending in this step up to this very route for this question. After a wrong answer each step is blamed by how far
   that hope fell there, and the answer step by whatever hope was left. The blame also lingers in the step itself and makes it less
   tempting everywhere, halving every SET.reachHalf thoughts. With 'new' that counts mostly for questions the map hardly knows: after
   SET.reachNew tries of a question it is felt half as much. With 'all' it counts in full for every question. The two parts always go together,
   because the lingering alone made maps worse. 'off' leaves map.hormones out altogether, so nothing differs from a map without the rule. */
const hormones = map => map.hormones ??= { thoughts: 0, hope: {}, felt: {} };
const hopeKeys = (ask, steps) => { const last = steps.at(-1) ?? 'start', pair = (steps.at(-2) ?? 'start') + '>' + last; return new Set(['step|' + last, 'pair|' + pair, 'ask|' + ask + '|' + pair, 'route|' + ask + '|' + steps.join('>')]); };
function hopeAt(map, ask, steps) { let v = .5; for (const k of hopeKeys(ask, steps)) { const r = map.hormones?.hope[k]; if (r) v = (r[0] + 2 * v) / (r[1] + 2); } return v; }
const lingering = (map, id) => { const f = map.hormones?.felt[id]; return f ? f[0] * .5 ** ((map.hormones.thoughts - f[1]) / SET.reachHalf) : 0; };
const triesOf = (map, p) => map.hormones?.hope['route|' + hopeAsk(p) + '|']?.[1] ?? 0, unfamiliar = (map, p) => 1 / (1 + triesOf(map, p) / SET.reachNew);
/* 'apart' keeps the map's ordinary lessons exactly as with 'off'. Feelings are a record beside them: a step the right answer rested on feels
   good, a step where hope was lost feels bad, both linger and halve every SET.reachHalf thoughts, and they steer only while a question has
   been tried fewer than SET.feelTries times. */
const gladness = (map, id) => { const f = map.hormones?.glad?.[id]; return f ? f[0] * .5 ** ((map.hormones.thoughts - f[1]) / SET.reachHalf) : 0; };
const feeling = (map, id) => (1 + SET.feelGood * gladness(map, id)) / (1 + SET.feelBad * lingering(map, id));
const stepsOf = th => th.hops.map(h => h.link.split('>')[1]), hopeAsk = p => mistakeKey(p, '').slice(0, -1);
/* A share from 0 to 1 for each hop of a wrong thought. The steepest fall gets 1. */
function blameShares(map, th) {
  const ask = hopeAsk(th.puzzle), steps = stepsOf(th), hope = steps.map((_, i) => hopeAt(map, ask, steps.slice(0, i))).concat(0);
  const falls = steps.map((_, i) => Math.max(0, hope[i] - hope[i + 1])), most = Math.max(...falls);
  return falls.map((x, i) => most ? x / most : i === steps.length - 1 ? 1 : 0);
}
function feel(map, th, right, blame, apart) {
  const h = hormones(map), ask = hopeAsk(th.puzzle), steps = stepsOf(th), hurt = {}, glad = new Set();
  const hurts = (id, x) => { hurt[id] = Math.max(hurt[id] ?? 0, x); };
  if (!apart) for (const link in blame) hurts(link.split('>')[1], blame[link]);
  else if (right) { const rested = restedOn(th); steps.forEach((id, i) => { if (rested.has(th.hops[i].line)) glad.add(id); }); }
  else blameShares(map, th).forEach((x, i) => hurts(steps[i], x));
  for (let i = 0; i <= steps.length; i++) for (const k of hopeKeys(ask, steps.slice(0, i))) { const r = h.hope[k] ??= [0, 0]; r[0] = r[0] * SET.hopeKeep + (right ? 1 : 0); r[1] = r[1] * SET.hopeKeep + 1; }
  for (const id in hurt) if (hurt[id] > 0) h.felt[id] = [Math.min(SET.reachMost, lingering(map, id) + hurt[id]), h.thoughts];
  for (const id of glad) (h.glad ??= {})[id] = [Math.min(SET.reachMost, gladness(map, id) + 1), h.thoughts];
  h.thoughts++;
}
/* A wrong answer blames the step that stated it in full, and each step before it by SET.earlyBlame (0 to 1).
   Set it to 1 for the rule of versions 1 to 1.4. Right answers credit every step in full.
   A thought that ran out of steps rests on no answer. SET.runOut 'light' blames every step it took by SET.outBlame, so the map
   learns to leave dead ends; 'none' teaches nothing, as up to 2.2.
   how.fade says when old habits weaken: 'none', only when they lead to a wrong answer; 'similar', also when another step
   wins at a point where they were possible, for the words of that question; 'all', every habit after every puzzle, as up to 1.6. */
function learn(map, th, how = {}) {
  const right = isRight(th), ranOut = th.answer === null && (how.runOut ?? SET.runOut) === 'light', hormone = (how.hormone ?? SET.hormone) !== 'off' && th.hops.length > 0,
    apart = (how.hormone ?? SET.hormone) === 'apart', placed = hormone && !apart && !right && (ranOut || th.answer !== null), rested = ranOut || placed ? new Set(th.hops.map(h => h.line)) : restedOn(th), route = th.hops.map(h => th.lines[h.line - 1].template).join('>');
  const rate = map.routes[route] ?? .5, surprise = 1 + Math.abs((right ? 1 : 0) - rate);
  const fade = how.fade ?? SET.fade, everywhere = fade === 'all' ? SET.decay : 0, rivals = new Set();
  if (fade === 'similar' && right) for (const h of th.hops) for (const o of h.options) if (!h.link.endsWith('>' + o.id)) for (const w of askWords(th.puzzle)) rivals.add(w + '>' + o.id);
  const used = new Set(), changes = {}, ends = id => find(map, id.split('>')[1])?.makes === 'answer';
  /* When runs disagreed somewhere on the way to a wrong answer, the blurriest step takes the full blame instead of the last. */
  const blurred = right ? 0 : Math.max(0, ...th.hops.filter(h => rested.has(h.line)).map(h => h.blur ?? 0));
  const guilty = blurred > 0 ? new Set(th.hops.filter(h => rested.has(h.line) && h.blur === blurred).map(h => h.link.split('>')[1])) : null;
  /* With the hormone rule, the share of a link is the most any of its hops got, and the same for a step. */
  const share = {}, shareOfStep = {};
  if (placed) blameShares(map, th).forEach((x, i) => { const link = th.hops[i].link, id = link.split('>')[1]; share[link] = Math.max(share[link] ?? 0, x); shareOfStep[id] = Math.max(shareOfStep[id] ?? 0, x); });
  const part = (id, ofStep = false) => placed ? (ofStep ? shareOfStep[id.split('>')[1]] : share[id]) : right || (guilty ? guilty.has(id.split('>')[1]) : ends(id)) ? 1 : ranOut ? SET.outBlame : SET.earlyBlame;
  th.hops.forEach(h => { const l = map.links[h.link]; l.uses++; if (right) l.wins++; else if (part(h.link) < 1) l.eased = (l.eased || 0) + 1 - part(h.link); if (rested.has(h.line)) used.add(h.link); });
  /* Without fading only what was used can change. A map that has grown patterns is still gone through in full, because a newborn's strengths may start below the floor. */
  const all = everywhere > 0 || map.born > 0;
  for (const id of all ? Object.keys(map.links) : used) {
    const l = map.links[id], before = l.strength;
    const push = used.has(id) ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1) * part(id))) : 0;
    l.strength = Math.min(SET.high, Math.max(SET.low, before + push - everywhere * before));
    if (push) changes[id] = [before, l.strength];
  }
  for (const id of used) { const key = mistakeKey(th.puzzle, id); if (right) delete map.mistakes[key]; else map.mistakes[key] = (map.mistakes[key] ?? 0) + part(id); if (map.mistakes[key] === 0) delete map.mistakes[key]; }
  const called = new Set();
  const askedWords = askWords(th.puzzle);
  for (const w of askedWords) for (const id of [...TO, ...(SET.unused === 'on' ? [LAST_CHECK.id] : []), ...map.grown.map(t => t.id)]) map.words[w + '>' + id] ??= wordStart(map, w + '>' + id);
  for (const id of new Set([...used].map(l => l.split('>')[1]))) { const t = map.grown.find(t => t.id === id); if (t) { t.uses++; if (right) t.wins++; t.last = map.puzzlesSeen; } }
  th.hops.forEach(h => { if (rested.has(h.line)) askedWords.forEach(w => called.add(w + '>' + h.link.split('>')[1])); });
  for (const key of called) { const r = map.wordRecord[key] ??= [0, 0]; r[1] += part(key, true); if (right) r[0]++; }
  for (const key of all ? Object.keys(map.words) : new Set([...called, ...rivals])) {
    const s = map.words[key], push = called.has(key) ? Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1) * part(key, true))) : 0;
    map.words[key] = Math.min(SET.high, Math.max(SET.low, s + push - (rivals.has(key) ? SET.fadeRivals : everywhere) * s));
  }
  map.routes[route] = rate + .3 * ((right ? 1 : 0) - rate);
  if (hormone) feel(map, th, right, share, apart);
  if (SET.patterns === 'on') noteTaken(map, th); if ((how.curious ?? SET.curious) > 0) noteTried(map, th);
  return { right, surprise, changes, ...(placed ? { blame: share } : {}) };
}
/* ===== One puzzle, start to finish =====
   how.back: go back once to the blurriest hop when told the answer is wrong. how.retry: start over once instead, for comparison.
   Both attempts teach the map. how.grow: the map may grow patterns of its own. */
function* settleSteps(map, th, how = {}) {           // called when a thread is done; returns the thread that counts
  const { learning = true } = how;
  /* No answer without the lessons set aside, so it thinks again with all of them, however the thread was run. */
  if (th.answer === null && !th.wide && MEM.anyAside(map)) { th = Object.assign(startThread(th.puzzle), { wide: true, calls: th.calls }); how.watch?.({ is: 'start', thread: th }); while (!th.done) yield* hopSteps(map, th, how); }
  const first = th;
  if (how.help) {
    th = yield* MEM.helpSteps(map, th, how); if (learning) noteTry(map, th.first ?? th, how.helper);
    map.puzzlesSeen++; if (learning && how.coach) yield* COACH.coachSteps(map, th, how);
    return th;
  }
  if (learning) th.learned = learn(map, th, how);
  if ((how.back || how.retry) && !isRight(th)) {
    let next = how.back ? yield* backSteps(map, th, how) : Object.assign(startThread(th.puzzle), { tried: 1, calls: th.calls });
    if (next) { while (!next.done) yield* hopSteps(map, next, how); next.first = first; if (learning) next.learned = learn(map, next, how); th = next; }
  }
  if (learning) noteTry(map, first, how.model);
  map.puzzlesSeen++; if (learning && how.coach) yield* COACH.coachSteps(map, th, how);
  if (learning && how.grow && !how.model && SET.fill !== 'memory') { remember(map, th); if (map.puzzlesSeen % SET.growEvery === 0) grow(map, how); }
  return th;
}
function* solveSteps(map, p, how = {}) {
  let th = startThread(p); const aside = MEM.anyAside(map); how.watch?.({ is: 'start', thread: th });
  while (!th.done) yield* hopSteps(map, th, how);
  if (aside && th.answer === null) { th = Object.assign(startThread(p), { wide: true, calls: th.calls }); how.watch?.({ is: 'start', thread: th }); while (!th.done) yield* hopSteps(map, th, how); }
  return yield* settleSteps(map, th, how);
}
/* practice: for each puzzle, its recent share of right first tries, how often it was tried, and when it was last tried. */
function noteTry(map, th, model) {
  const id = th.puzzle.id, right = isRight(th) ? 1 : 0, was = map.practice[id];
  map.practice[id] = was ? [was[0] + .4 * (right - was[0]), was[1] + 1, map.puzzlesSeen] : [right, 1, map.puzzlesSeen];
  if (map.lesson) noteLesson(map, th.puzzle, right);
  if (model) map.raisedWith[model] = (map.raisedWith[model] ?? 0) + 1;
}
/* Which puzzle to practise next. "turn" goes through all of them in a shuffled order. "worst" first tries each one once, then
   takes the one with the worst recent record, and the one waiting longest if several tie. One pick in four is random, so the
   map does not get stuck on a puzzle the model cannot do, or forget one it could. "capped" is worst first, but a failing puzzle
   waits 12 puzzles for each time it was tried, up to 48, so that a few of them cannot take over. */
let dealt = null;
function nextPick(map, puzzles, how) {
  const n = map.puzzlesSeen, pass = Math.floor(n / puzzles.length); if (dealt?.puzzles !== puzzles || dealt.pass !== pass || dealt.seed !== map.seed) dealt = { puzzles, pass, seed: map.seed, list: shuffled(puzzles, map.seed, pass) };
  if (how === 'lessons') { const p = lessonPick(map, puzzles); if (p) return p; }
  if (how !== 'worst' && how !== 'capped') return dealt.list[n % puzzles.length];
  const untried = dealt.list.find(p => !map.practice[p.id]); if (untried) return untried;
  if (chance(map.seed, 8111, n) < .25) return puzzles[Math.floor(chance(map.seed, 8112, n) * puzzles.length)];
  const rested = how === 'capped' ? puzzles.filter(p => { const [right, tries, at] = map.practice[p.id]; return n - at >= (right < .5 ? 12 * Math.min(4, tries) : 0); }) : [];
  return [...rested.length ? rested : puzzles].sort((a, b) => map.practice[a.id][0] - map.practice[b.id][0] || map.practice[a.id][2] - map.practice[b.id][2])[0];
}
/*{{src/lessons.js}}*/
/* ===== With or without a model =====
   Every part above is written once. Where a model has to fill a blank, it pauses and hands over the request. now() is for runs that
   never pause, because the puzzle table fills the blanks. later() asks the model and carries on with what it wrote. */
const now = steps => { const s = steps.next(); if (!s.done) throw new Error('A step asked for a model, but none is loaded.'); return s.value; };
async function later(steps, model) { let s = steps.next(); while (!s.done) s = steps.next(await model(...s.value)); return s.value; }
const hop = (map, th, how) => now(hopSteps(map, th, how)), settle = (map, th, how) => now(settleSteps(map, th, how)), solve = (map, p, how) => now(solveSteps(map, p, how));
function runPass(map, puzzles, opts = {}) {
  const pass = Math.floor(map.puzzlesSeen / puzzles.length);
  return (opts.inOrder ? puzzles : shuffled(puzzles, map.seed, pass)).map(p => solve(map, p, opts));
}
/* ===== Growing patterns =====
   how.grow is a list of moves: 'merge', 'split', 'specialise', 'fade'. Every so often the map looks over its saved cases,
   proposes changes, and puts the best through a test gate: the same saved puzzles are replayed with and without the change.
   It is kept only if it gets more of them right, or as many in fewer steps. Taught patterns are never deleted. */
const PUZZLE = Object.fromEntries(PUZZLES.map(p => [p.id, p]));
function remember(map, th) {
  const rested = restedOn(th);
  map.cases.push({ p: th.puzzle.id, right: isRight(th), hops: th.hops.map(h => { const l = th.lines[h.line - 1]; return { id: l.template, used: rested.has(l.n), fills: l.labels ? [] : l.fillers.map(f => [f.blank, f.words]) }; }) });
  if (map.cases.length > SET.keepCases) map.cases.shift();
}
const partsOf = t => t.steps ?? [{ id: t.id, base: t.base ?? t.id, text: t.text, lock: t.lock, triggers: t.triggers }];
const joined = texts => texts.map((s, i) => { const x = s.replace(/\.$/, ''); return i ? x[0].toLowerCase() + x.slice(1) : x; }).join('; ') + '.';
/* A newborn starts with its parents' links and records: into it as into the first parent, out of it as out of the last. */
function adopt(map, child, first, last) {
  for (const l of Object.values(map.links)) {
    if (l.to === first) map.links[l.from + '>' + child] = { ...l, to: child };
    if (l.from === last) map.links[child + '>' + l.to] = { ...l, from: child };
  }
  for (const store of ['words', 'wordRecord', 'mistakes']) for (const key of Object.keys(map[store])) {
    const cut = key.lastIndexOf('>'); if (key.slice(cut + 1) !== first) continue;
    const v = map[store][key]; map[store][key.slice(0, cut + 1) + child] = Array.isArray(v) ? [...v] : v;
  }
}
/* Then the saved cases say how it would have done, and that replaces what it inherited. */
function credit(map, seen, from, to, words, right) {
  const l = linkOf(map, from, to); if (!seen.has(l)) { seen.add(l); l.uses = l.wins = 0; delete l.eased; }
  l.uses++; if (right) l.wins++; l.strength = Math.min(SET.high, winShare(l.wins, l.uses));
  for (const w of words) { const key = w + '>' + to; if (!seen.has(key)) { seen.add(key); map.wordRecord[key] = [0, 0]; } const r = map.wordRecord[key]; r[1]++; if (right) r[0]++; map.words[key] = Math.min(SET.high, winShare(...r)); }
}
function proposals(map, moves) {
  const out = [], C = map.cases.map(c => ({ ...c, puzzle: PUZZLE[c.p] })), have = new Set([...map.grown.map(t => t.sig), ...map.refused]), active = new Set(awake(map).map(t => t.id));
  const add = p => { if (!have.has(p.sig)) out.push(p); };
  if (moves.includes('specialise')) for (const id of active) {
    const t = find(map, id), seen = {}; if (t.steps || t.lock) continue;
    for (const c of C) if (c.right) for (const h of c.hops) if (h.id === id && h.used) for (const [b, w] of h.fills) { const e = seen[b + '|' + w] ??= { b, w, n: 0, puzzles: new Set() }; e.n++; e.puzzles.add(c.p); }
    /* The same words in the same blank, right every time and in at least five puzzles: bake them in. */
    for (const e of Object.values(seen)) if (e.n >= SET.minUses && e.puzzles.size >= 5) add({ move: 'specialise', worth: e.n, sig: `spec|${id}|${e.b}|${e.w}`, parents: [id],
      make: x => [{ id: x, base: t.base ?? id, name: `${t.name}: ${e.w}`, text: t.text.replace(`[${e.b}]`, e.w), needs: t.needs, triggers: [e.w.split(' ').find(w => !['the', 'was', 'is'].includes(w)) ?? e.w.split(' ')[0]].map(lower), makes: t.makes, lock: [e.b, e.w], when: t.when ?? [] }] });
  }
  if (moves.includes('merge')) {
    /* A chain is a run of steps the answer rested on, with idle steps left out. It must keep winning, overall or whenever one word is in the question. */
    const chains = {};
    for (const c of C) {
      const used = c.hops.filter(h => h.used).map(h => h.id), words = askWords(c.puzzle);
      for (let a = 0; a < used.length; a++) for (let n = 2; n <= SET.longest && a + n <= used.length; n++) {
        const e = chains[used.slice(a, a + n).join('>')] ??= { ids: used.slice(a, a + n), rows: [], by: {} };
        e.rows.push({ from: a ? used[a - 1] : 'start', words, right: c.right });
        for (const w of [' ', ...words]) { const r = e.by[w] ??= [0, 0]; r[1]++; if (c.right) r[0]++; }
      }
    }
    for (const e of Object.values(chains)) {
      const wins = Math.max(0, ...Object.values(e.by).filter(r => r[0] / r[1] >= SET.minWin).map(r => r[0]));
      if (wins < SET.minUses || e.ids.some(id => !active.has(id))) continue;
      const ts = e.ids.map(id => find(map, id)), steps = ts.flatMap(partsOf), end = ts[ts.length - 1]; if (steps.length > SET.longest) continue;
      const when = ts.flatMap(t => t.when ?? []).filter((x, i, all) => all.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i);
      add({ move: 'merge', worth: wins * (ts.length - 1), sig: 'merge|' + steps.map(s => s.id).join('+') + '|' + when.join(), parents: [ts[0].id, end.id],
        make: x => [{ id: x, name: ts.map((t, i) => i ? lower(t.name) : t.name).join(', then '), text: joined(steps.map(s => s.text)), needs: ts[0].needs, triggers: ts[0].triggers, makes: end.makes, steps, when }],
        teach: (m, x) => { const seen = new Set(); for (const r of e.rows) credit(m, seen, r.from, x, r.words, r.right); } });
    }
  }
  if (moves.includes('split')) for (const id of active) {
    /* Two ideas in one pattern: with some word in the puzzle one next step wins, without it another does. */
    const t = find(map, id), rows = []; if (t.makes === 'answer') continue;
    for (const c of C) c.hops.forEach((h, i) => { if (h.id === id && h.used && c.hops[i + 1]) rows.push({ words: storyWords(c.puzzle), next: c.hops[i + 1].id, right: c.right }); });
    if (rows.length < 2 * SET.minUses || SET.splitErrors && rows.filter(r => !r.right).length / rows.length < SET.splitErrors) continue;
    const names = SET.splitErrors ? new Set(C.flatMap(c => c.puzzle.story.flatMap(x => x[0].match(/(?<!^)\b[A-Z][a-z]+/g) ?? [])).map(lower)) : new Set();
    const words = {}; rows.forEach(r => r.words.forEach(w => { words[w] = (words[w] ?? 0) + 1; }));
    const tally = list => { const m = {}; list.forEach(r => { const e = m[r.next] ??= [0, 0]; e[1]++; if (r.right) e[0]++; }); return m; };
    const top = m => Object.entries(m).filter(([, e]) => e[1] >= 5).sort((x, y) => winShare(...y[1]) - winShare(...x[1]))[0];
    let best = null;
    for (const w in words) if (!names.has(w) && words[w] >= SET.minUses && rows.length - words[w] >= SET.minUses) {
      const yes = tally(rows.filter(r => r.words.has(w))), no = tally(rows.filter(r => !r.words.has(w))), a = top(yes), b = top(no); if (!a || !b || a[0] === b[0]) continue;
      const gap = winShare(...a[1]) - winShare(...(no[a[0]] ?? [0, 2])) + winShare(...b[1]) - winShare(...(yes[b[0]] ?? [0, 2]));
      if (gap > .5 && (!best || gap > best.gap)) best = { gap, w };
    }
    if (best) add({ move: 'split', worth: (SET.splitErrors ? 2 * rows.filter(r => !r.right).length : rows.length) * best.gap / 2, sig: `split|${id}|${best.w}`, parents: [id], replaces: id,
      make: x => [true, false].map(yes => ({ ...t, id: x + (yes ? 'a' : 'b'), base: t.base ?? (t.steps ? undefined : id), name: `${t.name}, ${yes ? 'with' : 'without'} “${best.w}”`, when: [...(t.when ?? []), [best.w, yes]] })),
      teach: (m, x) => { const yes = x.endsWith('a'), seen = new Set(); for (const l of Object.values(m.links)) if (l.from === x) { l.uses = l.wins = 0; delete l.eased; } for (const r of rows) if (r.words.has(best.w) === yes) credit(m, seen, x, r.next, [], r.right); } });
  }
  return out.sort((a, b) => b.worth - a.worth);
}
const copyMap = m => { const { cases, log, templates, ...rest } = m; return { ...structuredClone(rest), cases, log, templates }; };
function born(map, p) {
  const m = copyMap(map), ts = p.make('p' + ++m.born);
  for (const t of ts) {
    m.grown.push({ version: 1, kind: 'grown', status: 'earned', move: p.move, sig: p.sig, parents: p.parents, born: m.puzzlesSeen, last: m.puzzlesSeen, ...t, uses: 0, wins: 0 });
    adopt(m, t.id, p.parents[0], p.parents[p.parents.length - 1]); p.teach?.(m, t.id);
  }
  if (p.replaces) m.resting.push(p.replaces);
  return m;
}
function forget(map, id) {
  const t = map.grown.find(x => x.id === id); if (!t) return;
  const gone = t.move === 'split' ? map.grown.filter(x => x.sig === t.sig) : [t];
  map.grown = map.grown.filter(x => !gone.includes(x));
  if (t.move === 'split') map.resting = map.resting.filter(x => x !== t.parents[0]);
  const lost = new Set(gone.map(x => x.id));
  for (const k of Object.keys(map.links)) if (k.split('>').some(x => lost.has(x))) delete map.links[k];
  for (const s of ['words', 'wordRecord', 'mistakes']) for (const k of Object.keys(map[s])) if (lost.has(k.slice(k.lastIndexOf('>') + 1))) delete map[s][k];
}
/* Replays saved puzzles without learning, with fixed luck. Half of them, where possible, are ones that used the parents. */
function replay(map, ids, how) {
  const m = copyMap(map); let right = 0, steps = 0;
  for (let k = 0; k < 2; k++) ids.forEach((id, i) => { m.puzzlesSeen = 100000 + 1000 * k + i; const th = solve(m, PUZZLE[id], { ...how, learning: false, back: false, retry: false }); if (isRight(th)) right++; steps += th.hops.length; });
  return { right: right / ids.length / 2, steps: steps / ids.length / 2 };
}
function grow(map, how) {
  const moves = how.grow, at = map.puzzlesSeen, fade = moves.includes('fade'), note = (move, t, more) => map.log.push({ at, move, name: t.name, ...more });
  const busy = t => at - t.last < SET.quiet && !(t.uses >= SET.minUses && t.wins / t.uses < .4);
  if (fade) for (const t of [...map.grown]) if (map.grown.includes(t) && !map.resting.includes(t.id) && at - t.born >= SET.quiet && !map.grown.some(x => x.sig === t.sig && busy(x)) && !map.grown.some(x => x.parents.includes(t.id) && map.resting.includes(t.id))) { forget(map, t.id); note('fade', t); }
  for (const p of proposals(map, moves).slice(0, SET.tries)) {
    const count = map.grown.filter(t => !map.resting.includes(t.id)).length, needed = p.move === 'split' ? 2 : 1; let base = map, out = null;
    if (count + needed > SET.room) {                 // full: the least used pattern has to make way, or nothing is added
      out = fade && map.grown.filter(t => t.move !== 'split' && !map.resting.includes(t.id) && !p.parents.includes(t.id) && at - t.born >= SET.growEvery * 2).sort((a, b) => a.uses / (at - a.born) - b.uses / (at - b.born))[0];
      if (!out || count + needed - 1 > SET.room) continue;
      base = copyMap(map); forget(base, out.id);
    }
    const next = born(base, p);
    if (how.gate !== false) {
      const all = [...new Set(map.cases.map(c => c.p))], near = new Set(map.cases.filter(c => c.hops.some(h => p.parents.includes(h.id))).map(c => c.p));
      const mixed = list => shuffled(list, map.seed, at), ids = [...mixed(all.filter(i => near.has(i))).slice(0, 30), ...mixed(all.filter(i => !near.has(i))).slice(0, 30)];
      const was = replay(map, ids, how), now = replay(next, ids, how);
      if (!(now.right >= was.right + (p.move === 'split' ? SET.splitMargin ?? SET.margin : SET.margin) || p.move !== 'split' && now.right >= was.right && now.steps <= was.steps - .1)) { map.refused = [...map.refused, p.sig].slice(-SET.tries * 3); continue; }
      note(p.move, next.grown[next.grown.length - 1], { was, now });
    } else note(p.move, next.grown[next.grown.length - 1]);
    if (out) note('fade', out);
    Object.assign(map, next); return;                // one change at a time, so what it did can be seen
  }
}

const saveMap = map => ['cases', ...['hormones', 'memory', 'coach'].filter(k => map[k])].reduce((text, k) => text.replace(`"${k}": 0`, () => `"${k}": ` + JSON.stringify(k === 'memory' ? MEM.pack(map.memory) : map[k])), JSON.stringify({ ...map, cases: 0, ...(map.hormones ? { hormones: 0 } : {}), ...(map.memory ? { memory: 0 } : {}), ...(map.coach ? { coach: 0 } : {}) }, null, 1));      // the long parts on one line each
function loadMap(text) {
  let m;
  try { m = JSON.parse(text); } catch { throw new Error('That file is not a saved map.'); }
  if (!m || m.format !== 'thought-map' || !m.links) throw new Error('That file is not a saved map.');
  if (!READS.includes(m.version)) throw new Error(`That map was saved by version ${Number(m.version) ? m.version : '?'}. This page reads versions ${READS.join(' and ')}.`);
  const fresh = newMap(Number(m.seed) | 0), older = m.version === 2 || m.version === 2.1;    // versions 2 and 2.1 had only the first steps and the short stories
  fresh.puzzlesSeen = Math.max(0, Number(m.puzzlesSeen) | 0);
  /* Patterns the map grew. Anything that does not fit together is left out rather than trusted. */
  const isText = x => typeof x === 'string' && x.length < 900, taught = s => T[s?.base ?? s?.id] && isText(s.text) && Array.isArray(s.triggers);
  const okGrown = t => /^p\d+[ab]?$/.test(t?.id) && isText(t.name) && isText(t.text) && isText(t.sig) && KINDS.includes(t.makes) && Array.isArray(t.needs) && Array.isArray(t.triggers) && Array.isArray(t.parents) && (t.steps ? Array.isArray(t.steps) && t.steps.length <= SET.longest && t.steps.every(taught) : !!T[t.base]);
  fresh.grown = (Array.isArray(m.grown) ? m.grown : []).filter(okGrown).slice(0, 60);
  const has = id => id === 'start' || !!find(fresh, id);
  fresh.resting = (Array.isArray(m.resting) ? m.resting : []).filter(id => fresh.grown.some(t => t.move === 'split' && t.parents[0] === id));
  fresh.cases = (Array.isArray(m.cases) ? m.cases : []).filter(c => PUZZLE[c?.p] && Array.isArray(c.hops)).slice(-SET.keepCases);
  fresh.log = (Array.isArray(m.log) ? m.log : []).filter(x => isText(x?.name) && isText(x.move));
  fresh.refused = (Array.isArray(m.refused) ? m.refused : []).filter(isText); fresh.born = Math.max(0, Number(m.born) | 0);
  fresh.settings = (Array.isArray(m.settings) ? m.settings : []).filter(x => x && x.from >= 0 && Object.values(x).every(v => ['number', 'boolean'].includes(typeof v) || isText(v)));
  for (const id of [...LINK_IDS, ...Object.keys(m.links).filter(k => !(k in linkNo) && k.split('>').length === 2 && k.split('>').every(has))]) {
    const l = m.links[id], s = Number(l?.strength);
    if (!l && (m.version < 1.4 || older) && touchesNew(id)) continue;                    // an older map has never met the new templates
    if (!l || !(s >= SET.low && s <= SET.high)) throw new Error(`The saved map has a missing or broken link: ${id}.`);
    Object.assign(linkOf(fresh, ...id.split('>')), { strength: s, uses: Number(l.uses) | 0, wins: Number(l.wins) | 0 }, l.eased > 0 && l.eased <= l.uses - l.wins ? { eased: Number(l.eased) } : {}, l.cut ? { cut: true } : {});
  }
  for (const [k, v] of Object.entries(m.words || {})) { const [w, id] = k.split('>'); if (/^[a-z]+$/.test(w) && id !== 'start' && has(id) && v >= SET.low && v <= SET.high) fresh.words[k] = v; }
  for (const [k, r] of Object.entries(m.wordRecord || {})) { const [w, id] = k.split('>'); if (/^[a-z]+$/.test(w) && id !== 'start' && has(id) && Array.isArray(r) && r[0] >= 0 && r[1] >= r[0]) fresh.wordRecord[k] = [Number(r[0]), Number(r[1])]; }
  for (const [k, n] of Object.entries(m.mistakes || {})) { const [ask, link] = k.split('|'); if (/^[a-z ]+$/.test(ask) && fresh.links[link] && n > 0) fresh.mistakes[k] = Number(n); }
  for (const [r, v] of Object.entries(m.routes || {})) if (/^[a-z0-9>]+$/.test(r) && v >= 0 && v <= 1) fresh.routes[r] = v;
  for (const name of ['tried', 'taken']) for (const [k, n] of Object.entries(m[name] || {})) { const [ask, link] = k.split('|'); if (/^[a-z ]+$/.test(ask) && fresh.links[link] && n > 0) (fresh[name] ??= {})[k] = n | 0; }
  for (const [k, v] of Object.entries(m.practice || {})) { const id = older ? 'm-' + k : k; if (PUZZLE[id] && Array.isArray(v) && v[0] >= 0 && v[0] <= 1 && v[1] > 0) fresh.practice[id] = [Number(v[0]), v[1] | 0, v[2] | 0]; }
  for (const [k, n] of Object.entries(m.raisedWith || {})) if (/^[\w.-]+$/.test(k) && n > 0) fresh.raisedWith[k] = Math.floor(n);
  if (m.hormones && typeof m.hormones === 'object') {
    const h = hormones(fresh), pair = r => Array.isArray(r) && r.length === 2 && r.every(x => Number.isFinite(x) && x >= 0); h.thoughts = Math.max(0, Number(m.hormones.thoughts) | 0);
    for (const [k, r] of Object.entries(m.hormones.hope || {})) if (/^(step|pair|ask|route)\|[a-z0-9>| ]*$/.test(k) && pair(r) && r[0] <= r[1] + 1e-9) h.hope[k] = [r[0], r[1]];
    for (const [id, r] of Object.entries(m.hormones.felt || {})) if (has(id) && pair(r) && r[0] <= SET.reachMost) h.felt[id] = [r[0], Math.min(r[1], h.thoughts)];
    for (const [id, r] of Object.entries(m.hormones.glad || {})) if (has(id) && pair(r) && r[0] <= SET.reachMost) (h.glad ??= {})[id] = [r[0], Math.min(r[1], h.thoughts)];
  }
  if (Array.isArray(m.fixes)) fresh.fixes = m.fixes.filter(f => COACH.okFix(f) && has(f.step)).map(({ step, when, of, change }) => ({ step, when, of, change }));
  if (m.coach && typeof m.coach === 'object') fresh.coach = COACH.openCoach(m.coach);
  const lesson = openLesson(m.lesson); if (lesson) fresh.lesson = lesson;
  if (m.memory && typeof m.memory === 'object') fresh.memory = MEM.unpack(m.memory);
  return fresh;
}


