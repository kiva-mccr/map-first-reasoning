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
function chaseFills(n, a, b, verb = 'chased') {
  // story line n says that a chased b
  return [
    ['event', 'event' + n, { X: [a, 's' + n], did: [verb, 's' + n], Y: [b, 's' + n] }, n > 1 ? 'event1' : null],
    ['runs', 'runs' + n, { X: [a, 'event' + n], Y: [b, 'event' + n] }],
    ['catches', 'catches' + n, { X: [a, 'event' + n], Y: [b, 'event' + n] }],
    // wrong about this chase
    ['check', 'notruns' + n, { claim: [`${b} runs away`, 'runs' + n], result: [`${a} runs away`, null] }],
    ['check', 'notcatches' + n, { claim: [`${a} catches ${b}`, 'catches' + n], result: [`${b} got away`, null] }],
    [
      'follows',
      'joined' + n,
      {
        'fact 1': [`${b} runs away`, 'runs' + n],
        'fact 2': [`${a} catches ${b}`, 'catches' + n],
        'new fact': [`${a} wins`, null]
      }
    ], // wrong
    ['answer', 'a1' + n, { thing: [b, 'runs' + n] }],
    ['answer', 'a2' + n, { thing: [a, 'catches' + n] }], // wrong: names the chaser
    ['answer', 'a3' + n, { thing: [a, 'notruns' + n] }], // wrong
    ['answer', 'a4' + n, { thing: [b, 'notcatches' + n] }],
    ['answer', 'a5' + n, { thing: [a, 'joined' + n] }] // wrong
  ];
}
function placeFills([thing, box, room, other], moved) {
  const f1 = `${thing} is in ${box}`;
  const f2 = `${box} is in ${room}`;
  const mv = `${box} was moved to ${other}`;
  const inRoom = `${thing} is in ${room}`;
  const inOther = `${thing} is in ${other}`;
  const rows = [
    [
      'event',
      'event1',
      moved
        ? { X: [box, 's3'], did: ['was moved to', 's3'], Y: [other, 's3'] }
        : { X: [thing, 's1'], did: ['is in', 's1'], Y: [box, 's1'] }
    ],
    // wrong if the box was moved
    ['follows', 'joined1', { 'fact 1': [f1, 's1'], 'fact 2': [f2, 's2'], 'new fact': [inRoom, null] }],
    ['check', 'not1', { claim: [f1, 's1'], result: [`${thing} is somewhere else`, null] }], // a dead end
    ['check', 'notroom', { claim: [inRoom, 'joined1'], result: [inOther, null] }], // right only if the box was moved
    ['answer', 'a1', { thing: [box, 's1'] }], // wrong: stops too early
    ['answer', 'a2', { thing: [room, 'joined1'] }],
    ['answer', 'a3', { thing: ['somewhere else', 'not1'] }],
    ['answer', 'a4', { thing: [other, 'notroom'] }]
  ];
  if (moved)
    rows.push(
      ['follows', 'joined2', { 'fact 1': [f1, 's1'], 'fact 2': [mv, 'event1'], 'new fact': [inOther, null] }],
      ['check', 'notother', { claim: [inOther, 'joined2'], result: [inRoom, null] }],
      ['answer', 'a5', { thing: [other, 'joined2'] }],
      ['answer', 'a6', { thing: [room, 'notother'] }]
    );
  return rows;
}
const addChase = (id, a, b) =>
  PUZZLES.push({
    id,
    family: 'swap',
    answer: b,
    ask: 'Which one ran away?',
    story: [[`${cap(a)} chased ${b}.`, 'question']],
    table: [...askFills('which one ran away', 'who was chasing', 'who was chased'), ...chaseFills(1, a, b)]
  });
const addChaser = (id, a, b) =>
  PUZZLES.push({
    // the same stories with the opposite question, so the right step depends on what was asked
    id,
    family: 'chaser',
    answer: a,
    ask: 'Which one did the chasing?',
    story: [[`${cap(a)} chased ${b}.`, 'question']],
    table: [...askFills('which one did the chasing', 'who was chasing', 'who was chased'), ...chaseFills(1, a, b)]
  });
const addTurned = (id, a, b) =>
  PUZZLES.push({
    id,
    family: 'late',
    answer: a,
    ask: 'Which one ran away in the end?',
    story: [
      [`${cap(a)} chased ${b}.`, 'question'],
      [`Then ${b} turned and chased ${a}.`, 'question']
    ],
    table: [
      ...askFills('which one ran away in the end', 'who was chasing last', 'who was chased last'),
      ...chaseFills(1, a, b),
      ...chaseFills(2, b, a)
    ]
  });
const addPlace = (id, w, moved) => {
  const [thing, box, room, other] = w;
  const ask = `which room holds ${thing}`;
  PUZZLES.push({
    id,
    family: moved ? 'late' : 'place',
    answer: moved ? other : room,
    ask: cap(ask) + '?',
    story: [
      [`${cap(thing)} is in ${box}.`, 'fact'],
      [`${cap(box)} is in ${room}.`, 'fact'],
      ...(moved ? [[`Then ${box} was moved to ${other}.`, 'question']] : [])
    ],
    table: [...askFills(ask, `where ${thing} is`, `where ${box} is`), ...placeFills(w, moved)]
  });
};
[
  ['the dog', 'the cat'],
  ['the fox', 'the rabbit'],
  ['the wolf', 'the sheep'],
  ['the girl', 'the boy'],
  ['the guard', 'the thief'],
  ['the goose', 'the farmer'],
  ['the bear', 'the hiker']
].forEach(([a, b], i) => {
  addChase(`swap-${i + 1}a`, a, b);
  addChase(`swap-${i + 1}b`, b, a);
  addChaser(`chaser-${i + 1}a`, a, b);
  addChaser(`chaser-${i + 1}b`, b, a);
});
[
  ['the ball', 'the box', 'the kitchen', 'the hall'],
  ['the key', 'the drawer', 'the study', 'the garage'],
  ['the ring', 'the jar', 'the pantry', 'the attic'],
  ['the map', 'the chest', 'the cellar', 'the study'],
  ['the coin', 'the purse', 'the bedroom', 'the hall'],
  ['the letter', 'the folder', 'the office', 'the kitchen'],
  ['the spoon', 'the bowl', 'the dining room', 'the pantry'],
  ['the torch', 'the bag', 'the garage', 'the cellar'],
  ['the book', 'the crate', 'the attic', 'the bedroom'],
  ['the cup', 'the basket', 'the hall', 'the office'],
  ['the toy', 'the bucket', 'the bathroom', 'the garage'],
  ['the watch', 'the case', 'the library', 'the attic'],
  ['the shell', 'the tin', 'the workshop', 'the library'],
  ['the ticket', 'the wallet', 'the lounge', 'the bathroom']
].forEach((w, i) => addPlace(`place-${i + 1}`, w));
[
  ['the dog', 'the cat'],
  ['the hen', 'the fox'],
  ['the goat', 'the bull'],
  ['the knight', 'the dragon'],
  ['the pirate', 'the sailor'],
  ['the crab', 'the gull'],
  ['the clown', 'the juggler']
].forEach(([a, b], i) => addTurned(`late-${i + 1}`, a, b));
[
  ['the ball', 'the box', 'the kitchen', 'the hall'],
  ['the key', 'the drawer', 'the study', 'the garage'],
  ['the ring', 'the jar', 'the pantry', 'the attic'],
  ['the coin', 'the purse', 'the bedroom', 'the lounge'],
  ['the letter', 'the folder', 'the office', 'the library'],
  ['the cup', 'the basket', 'the dining room', 'the cellar'],
  ['the torch', 'the bag', 'the garage', 'the workshop']
].forEach((w, i) => addPlace(`late-${i + 8}`, w, true));
