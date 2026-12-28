const OLD = [...PUZZLES];
/* The short stories of version 2, with fillings, so they can be run with or without a model. Their ids begin with "m-",
   because some of version 1's ids stand for other stories. FRESH and REWORDED are kept aside: never practised, only
   used by tests. */
const SHORT = [];
const FRESH = [];
const REWORDED = [];
Object.assign(FAMILIES, { where: 'Where is it now', whatkind: 'What kind is it' });
const ANIMALS = [
  ['the dog', 'the cat'],
  ['the fox', 'the rabbit'],
  ['the guard', 'the thief'],
  ['the goose', 'the farmer']
];
const chase = (list, tag, verb, who = ANIMALS) =>
  who.forEach(([a, b], i) =>
    [
      [a, b, 'a'],
      [b, a, 'b']
    ].forEach(([x, y, z]) => {
      const story = [[`${cap(x)} ${verb} ${y}.`, 'question']];
      list.push(
        { id: `swap${tag}-${i + 1}${z}`, family: 'swap', answer: y, ask: 'Which one ran away?', story },
        { id: `chaser${tag}-${i + 1}${z}`, family: 'chaser', answer: x, ask: 'Which one did the chasing?', story }
      );
    })
  );
chase(SHORT, '', 'chased');
chase(REWORDED, '-pursued', 'pursued');
chase(REWORDED, '-ranafter', 'ran after');
chase(FRESH, '-fresh', 'chased', [
  ['the wolf', 'the sheep'],
  ['the horse', 'the donkey']
]);
const PLACES = [
  ['the ball', 'the box', 'the kitchen', 'the hall'],
  ['the key', 'the drawer', 'the study', 'the garage'],
  ['the ring', 'the jar', 'the pantry', 'the attic'],
  ['the map', 'the chest', 'the cellar', 'the study'],
  ['the coin', 'the purse', 'the bedroom', 'the hall'],
  ['the letter', 'the folder', 'the office', 'the kitchen'],
  ['the spoon', 'the bowl', 'the dining room', 'the pantry'],
  ['the torch', 'the bag', 'the garage', 'the cellar']
];
const placeStories = (list, places, moved, from) =>
  places.forEach(([thing, box, room, other], i) => {
    const story = [
      [`${cap(thing)} is in ${box}.`, 'fact'],
      [`${cap(box)} is in ${room}.`, 'fact']
    ];
    const ask = `Which room holds ${thing}?`;
    list.push(
      moved
        ? {
            id: `late-${i + from}`,
            family: 'late',
            answer: other,
            ask,
            story: [...story, [`Then ${box} was moved to ${other}.`, 'question']]
          }
        : { id: `place-${i + from}`, family: 'place', answer: room, ask, story }
    );
  });
const turned = (list, who, from) =>
  who.forEach(([a, b], i) =>
    list.push({
      id: `late-${i + from}`,
      family: 'late',
      answer: a,
      ask: 'Which one ran away in the end?',
      story: [
        [`${cap(a)} chased ${b}.`, 'question'],
        [`Then ${b} turned and chased ${a}.`, 'question']
      ]
    })
  );
placeStories(SHORT, PLACES, false, 1);
turned(
  SHORT,
  [
    ['the hen', 'the fox'],
    ['the goat', 'the bull'],
    ['the knight', 'the dragon'],
    ['the pirate', 'the sailor']
  ],
  1
);
placeStories(SHORT, PLACES.slice(0, 4), true, 5);
placeStories(
  FRESH,
  [
    ['the book', 'the crate', 'the attic', 'the bedroom'],
    ['the toy', 'the bucket', 'the bathroom', 'the garage'],
    ['the watch', 'the case', 'the library', 'the attic'],
    ['the shell', 'the tin', 'the workshop', 'the library']
  ],
  false,
  9
);
turned(
  FRESH,
  [
    ['the crab', 'the gull'],
    ['the clown', 'the juggler']
  ],
  9
);
placeStories(
  FRESH,
  [
    ['the ticket', 'the wallet', 'the lounge', 'the bathroom'],
    ['the glove', 'the basket', 'the cellar', 'the study']
  ],
  true,
  11
);
/* From the bAbI tasks 2 and 15 (Weston and others, 2015), licensed CC BY 3.0: the shortest different puzzles of each. */
const BABI = [
  [
    'babi2-1',
    'where',
    ['Sandra grabbed the milk there.', 'Sandra moved to the garden.'],
    'Where is the milk?',
    'garden'
  ],
  [
    'babi2-2',
    'where',
    [
      'Daniel went back to the office.',
      'John went back to the bathroom.',
      'Mary took the milk there.',
      'Mary moved to the hallway.'
    ],
    'Where is the milk?',
    'hallway'
  ],
  [
    'babi2-3',
    'where',
    [
      'Sandra grabbed the milk there.',
      'Sandra moved to the garden.',
      'Sandra grabbed the football there.',
      'Sandra dropped the milk.'
    ],
    'Where is the milk?',
    'garden'
  ],
  [
    'babi2-4',
    'where',
    [
      'Daniel went to the bathroom.',
      'Mary picked up the football there.',
      'Mary travelled to the hallway.',
      'Sandra moved to the garden.'
    ],
    'Where is the football?',
    'hallway'
  ],
  [
    'babi2-5',
    'where',
    [
      'Mary grabbed the apple there.',
      'Mary grabbed the football there.',
      'Mary went back to the hallway.',
      'Sandra went back to the office.'
    ],
    'Where is the apple?',
    'hallway'
  ],
  [
    'babi2-6',
    'where',
    [
      'Sandra journeyed to the bathroom.',
      'Daniel picked up the apple there.',
      'Daniel journeyed to the kitchen.',
      'Daniel put down the apple.'
    ],
    'Where is the apple?',
    'kitchen'
  ],
  [
    'babi2-7',
    'where',
    [
      'Daniel went back to the office.',
      'John went back to the bathroom.',
      'Mary took the milk there.',
      'Mary moved to the hallway.',
      'John got the apple there.',
      'John left the apple.'
    ],
    'Where is the apple?',
    'bathroom'
  ],
  [
    'babi2-8',
    'where',
    [
      'Mary took the milk there.',
      'John went to the garden.',
      'Daniel grabbed the football there.',
      'Mary left the milk there.',
      'Daniel went back to the hallway.',
      'John journeyed to the hallway.'
    ],
    'Where is the football?',
    'hallway'
  ],
  [
    'babi15-1',
    'whatkind',
    [
      'Cats are afraid of mice.',
      'Jessica is a cat.',
      'Sheep are afraid of mice.',
      'Mice are afraid of sheep.',
      'Wolves are afraid of mice.',
      'Emily is a cat.',
      'Winona is a sheep.',
      'Gertrude is a wolf.'
    ],
    'What is emily afraid of?',
    'mouse'
  ],
  [
    'babi15-2',
    'whatkind',
    [
      'Cats are afraid of mice.',
      'Jessica is a cat.',
      'Sheep are afraid of mice.',
      'Mice are afraid of sheep.',
      'Wolves are afraid of mice.',
      'Emily is a cat.',
      'Winona is a sheep.',
      'Gertrude is a wolf.'
    ],
    'What is gertrude afraid of?',
    'mouse'
  ],
  [
    'babi15-3',
    'whatkind',
    [
      'Cats are afraid of mice.',
      'Jessica is a cat.',
      'Sheep are afraid of mice.',
      'Mice are afraid of sheep.',
      'Wolves are afraid of mice.',
      'Emily is a cat.',
      'Winona is a sheep.',
      'Gertrude is a wolf.'
    ],
    'What is jessica afraid of?',
    'mouse'
  ],
  [
    'babi15-4',
    'whatkind',
    [
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of sheep.',
      'Emily is a cat.',
      'Gertrude is a wolf.',
      'Sheep are afraid of mice.',
      'Mice are afraid of cats.',
      'Jessica is a sheep.'
    ],
    'What is winona afraid of?',
    'cat'
  ],
  [
    'babi15-5',
    'whatkind',
    [
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of sheep.',
      'Emily is a cat.',
      'Gertrude is a wolf.',
      'Sheep are afraid of mice.',
      'Mice are afraid of cats.',
      'Jessica is a sheep.'
    ],
    'What is emily afraid of?',
    'sheep'
  ],
  [
    'babi15-6',
    'whatkind',
    [
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of sheep.',
      'Emily is a cat.',
      'Gertrude is a wolf.',
      'Sheep are afraid of mice.',
      'Mice are afraid of cats.',
      'Jessica is a sheep.'
    ],
    'What is jessica afraid of?',
    'mouse'
  ],
  [
    'babi15-7',
    'whatkind',
    [
      'Sheep are afraid of cats.',
      'Mice are afraid of sheep.',
      'Jessica is a mouse.',
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of mice.',
      'Emily is a cat.',
      'Gertrude is a wolf.'
    ],
    'What is winona afraid of?',
    'cat'
  ],
  [
    'babi15-8',
    'whatkind',
    [
      'Sheep are afraid of cats.',
      'Mice are afraid of sheep.',
      'Jessica is a mouse.',
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of mice.',
      'Emily is a cat.',
      'Gertrude is a wolf.'
    ],
    'What is emily afraid of?',
    'mouse'
  ]
];
const BABI_FRESH = [
  [
    'babi2-9',
    'where',
    [
      'Sandra grabbed the milk there.',
      'Sandra moved to the garden.',
      'Sandra grabbed the football there.',
      'Sandra dropped the milk.',
      'Sandra discarded the football.',
      'Sandra went to the hallway.'
    ],
    'Where is the milk?',
    'garden'
  ],
  [
    'babi2-10',
    'where',
    [
      'Sandra travelled to the kitchen.',
      'Daniel grabbed the football there.',
      'Daniel took the milk there.',
      'John went to the bathroom.',
      'Daniel travelled to the hallway.',
      'Daniel dropped the milk.'
    ],
    'Where is the milk?',
    'hallway'
  ],
  [
    'babi2-11',
    'where',
    [
      'Sandra moved to the hallway.',
      'Daniel journeyed to the garden.',
      'Daniel went back to the office.',
      'Sandra got the apple there.',
      'Sandra discarded the apple.',
      'Daniel travelled to the kitchen.'
    ],
    'Where is the apple?',
    'hallway'
  ],
  [
    'babi2-12',
    'where',
    [
      'Daniel went to the bathroom.',
      'Mary picked up the football there.',
      'Mary travelled to the hallway.',
      'Sandra moved to the garden.',
      'Daniel journeyed to the kitchen.',
      'Mary travelled to the bedroom.'
    ],
    'Where is the football?',
    'bedroom'
  ],
  [
    'babi15-9',
    'whatkind',
    [
      'Sheep are afraid of cats.',
      'Mice are afraid of sheep.',
      'Jessica is a mouse.',
      'Wolves are afraid of cats.',
      'Winona is a wolf.',
      'Cats are afraid of mice.',
      'Emily is a cat.',
      'Gertrude is a wolf.'
    ],
    'What is gertrude afraid of?',
    'cat'
  ],
  [
    'babi15-10',
    'whatkind',
    [
      'Mice are afraid of wolves.',
      'Wolves are afraid of cats.',
      'Cats are afraid of mice.',
      'Emily is a wolf.',
      'Sheep are afraid of cats.',
      'Winona is a cat.',
      'Jessica is a sheep.',
      'Gertrude is a cat.'
    ],
    'What is emily afraid of?',
    'cat'
  ],
  [
    'babi15-11',
    'whatkind',
    [
      'Mice are afraid of wolves.',
      'Wolves are afraid of cats.',
      'Cats are afraid of mice.',
      'Emily is a wolf.',
      'Sheep are afraid of cats.',
      'Winona is a cat.',
      'Jessica is a sheep.',
      'Gertrude is a cat.'
    ],
    'What is jessica afraid of?',
    'cat'
  ],
  [
    'babi15-12',
    'whatkind',
    [
      'Mice are afraid of cats.',
      'Sheep are afraid of wolves.',
      'Cats are afraid of mice.',
      'Gertrude is a sheep.',
      'Emily is a cat.',
      'Jessica is a cat.',
      'Wolves are afraid of cats.',
      'Winona is a sheep.'
    ],
    'What is gertrude afraid of?',
    'wolf'
  ]
];
[
  [BABI, SHORT],
  [BABI_FRESH, FRESH]
].forEach(([from, list]) =>
  from.forEach(([id, family, story, ask, answer]) =>
    list.push({ id, family, answer, ask, story: story.map(s => [s, 'fact']) })
  )
);
/* The fillings for the bAbI stories, worked out from their fixed wording. As above, some fillings are wrong on
   purpose. */
function carryFills({ story, ask, answer }) {
  const says = story.map(([s], i) => {
    const [, who, did, what] = /^(\w+) (.+?) the (\w+)(?: there)?\.$/.exec(s);
    return {
      n: i + 1,
      s: bareLine(s),
      who,
      did,
      what,
      moves: / to$/.test(did),
      takes: /^(grabbed|took|got|picked up)$/.test(did)
    };
  });
  const thing = /the (\w+)\?/.exec(ask)[1];
  const q = `where is the ${thing}`;
  const took = says.find(l => l.takes && l.what === thing);
  const went = says.filter(l => l.moves && l.who === took.who);
  const hit = went.filter(l => l.what === answer).pop();
  const other = says.filter(l => l.moves && l !== hit).pop();
  const join = (label, b, after) => [
    [
      'follows',
      label,
      {
        'fact 1': [took.s, 's' + took.n],
        'fact 2': [b.s, 's' + b.n],
        'new fact': [`the ${thing} is in the ${b.what}`, null]
      },
      after
    ],
    ['answer', 'a-' + label, { thing: [`the ${b.what}`, label] }]
  ];
  return [
    ...askFills(q, `who has the ${thing}`, 'where they went'),
    ...join('joined1', hit, null),
    ...(other ? join('joined2', other, 'joined1') : []), // the second join is about somebody else, or an earlier place
    ['check', 'not1', { claim: [took.s, 's' + took.n], result: [`the ${thing} is somewhere else`, null] }],
    ['answer', 'a-not', { thing: ['somewhere else', 'not1'] }],
    ['answer', 'a-early', { thing: [took.who, 's' + took.n] }]
  ]; // wrong: names the person
}
function kindFills({ story, ask }) {
  const who = /What is (\w+) /.exec(ask)[1];
  const one = { cat: 'cats', mouse: 'mice', wolf: 'wolves', sheep: 'sheep' };
  const at = f => {
    const i = story.findIndex(([s]) => f(lower(bareLine(s))));
    return { n: i + 1, s: bareLine(story[i][0]) };
  };
  const is = at(s => s.startsWith(who + ' is a '));
  const sort = is.s.split(' ').pop();
  const fears = k => {
    const l = at(s => s.startsWith(one[k] + ' are '));
    return { ...l, what: l.s.split(' ').pop() };
  };
  const mine = fears(sort);
  const next = Object.keys(one).find(k => one[k] === mine.what);
  const far = fears(next);
  return [
    ...askFills(`what is ${who} afraid of`, `what ${who} is`, `what a ${sort} is afraid of`),
    [
      'follows',
      'joined1',
      {
        'fact 1': [is.s, 's' + is.n],
        'fact 2': [mine.s, 's' + mine.n],
        'new fact': [`${who} is afraid of ${mine.what}`, null]
      }
    ],
    ['answer', 'a1', { thing: [mine.what, 'joined1'] }],
    [
      'follows',
      'joined2',
      {
        'fact 1': [mine.s, 's' + mine.n],
        'fact 2': [far.s, 's' + far.n],
        'new fact': [`${who} is afraid of ${far.what}`, null]
      },
      'joined1'
    ],
    ['answer', 'a2', { thing: [far.what, 'joined2'] }], // wrong: one step too far
    ['check', 'not1', { claim: [is.s, 's' + is.n], result: [`${who} is something else`, null] }],
    ['answer', 'a3', { thing: ['something else', 'not1'] }],
    ['answer', 'a4', { thing: [sort, 's' + is.n] }]
  ]; // wrong: says what it is
}
const bareLine = s => s.replace(/\.$/, '');
for (const list of [SHORT, FRESH, REWORDED])
  for (const p of list) {
    const ask = lower(bareLine(p.ask.replace('?', '')));
    const line = i => /^(?:Then )?(.+?) (?:turned and )?(chased|pursued|ran after) (.+)\.$/.exec(p.story[i][0]);
    const names = i => {
      const m = line(i);
      return [lower(m[1]), m[3]];
    };
    if (p.family === 'where') p.table = carryFills(p);
    else if (p.family === 'whatkind') p.table = kindFills(p);
    else if (/holds/.test(p.ask)) {
      const parts = p.story.map(([s]) => /^(?:Then )?(.+?) (?:is in|was moved to) (.+)\.$/.exec(s));
      const moved = parts.length > 2;
      p.table = [
        ...askFills(ask, `where ${lower(parts[0][1])} is`, `where ${lower(parts[1][1])} is`),
        ...placeFills([lower(parts[0][1]), parts[0][2], parts[1][2], moved ? parts[2][2] : ''], moved)
      ];
    } else
      p.table = [
        ...(line(0)[2] !== 'chased'
          ? askFills(ask, 'who was in front', 'who was behind')
          : askFills(
              ask,
              p.story.length > 1 ? 'who was chasing last' : 'who was chasing',
              p.story.length > 1 ? 'who was chased last' : 'who was chased'
            )),
        ...p.story.flatMap((_, i) => chaseFills(i + 1, ...names(i), line(i)[2]))
      ];
    p.id = 'm-' + p.id;
    p.short = true;
  }

PUZZLES.push(...PACK.puzzles, ...SHORT);
Object.assign(FAMILIES, PACK.families);
const PRACTICE = PUZZLES.filter(p => !p.held && !p.short);
const HARDER = PACK.puzzles.filter(p => !p.held);
const HELD = k => PUZZLES.filter(p => p.held === k);
/* Eleven kinds of puzzle that need a way of thinking: test a claim, suppose, a rule that fails, plan back from a goal,
   tell apart, more than one explanation, what makes the difference, what they have in common, either way, seen rather
   than heard, one thing with two names. Not among PRACTICE. With SET.lessons 'on' their worked examples also go into
   the map's memory (memory.js). */
const THINKING = /*{{packs/thinking-puzzles-1.json}}*/;
PUZZLES.push(...THINKING.puzzles);
Object.assign(FAMILIES, THINKING.families);
