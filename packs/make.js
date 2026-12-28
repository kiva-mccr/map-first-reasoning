// Writes the harder puzzles, without their routes; make-harder.mjs runs it and adds those. Every puzzle is a short
// story in plain facts;
// the rules below work out every sentence each template could write about it, true or false. The trials in experiments/
// run a copy of it as a .cjs file.
const fs = require('fs');
const out = process.argv[2];
let seed = 20261226;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list, n) => {
  const a = [...list];
  const r = [];
  while (r.length < n) r.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
  return r;
};
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- the new templates. "shown" stories use words that appear in no puzzle. ---------- */
const N = (id, name, text, needs, triggers, blanks, shown) => ({
  id,
  name,
  text,
  needs,
  triggers,
  makes: 'fact',
  blanks,
  shown
});
const TEMPLATES = [
  N(
    'carries',
    'It goes where they go',
    '[X] has [thing] and went to [place], so [thing] is in [place].',
    ['event'],
    ['went'],
    { X: ['copy', 'event', 'fact'], thing: ['copy', 'event', 'fact'], place: ['copy', 'event'] },
    [
      [
        ['The event is: Otto picked up the violin.', 'The event is: Otto went to the chapel.'],
        '[Otto] has [the violin] and went to [the chapel], so [the violin] is in [the chapel].'
      ]
    ]
  ),
  N(
    'stays',
    'It stays where it was left',
    '[X] put down [thing] in [place], so [thing] is in [place].',
    ['event', 'event'],
    ['put'],
    { X: ['copy', 'event'], thing: ['copy', 'event'], place: ['copy', 'event'] },
    [
      [
        [
          'The event is: Otto went to the chapel.',
          'The event is: Otto put down the violin.',
          'The event is: Otto went to the harbour.'
        ],
        '[Otto] put down [the violin] in [the chapel], so [the violin] is in [the chapel].'
      ]
    ]
  ),
  N(
    'gets',
    'The receiver has it',
    '[X] gave [thing] to [Y], so now [Y] has [thing].',
    ['event'],
    ['gave'],
    { X: ['copy', 'event'], thing: ['copy', 'event'], Y: ['copy', 'event'] },
    [
      [
        ['The event is: Otto gave the violin to Greta.'],
        '[Otto] gave [the violin] to [Greta], so now [Greta] has [the violin].'
      ]
    ]
  ),
  N(
    'hadit',
    'The giver had it before',
    '[X] gave [thing] to [Y], so [X] had [thing] before that.',
    ['event'],
    ['gave'],
    { X: ['copy', 'event'], thing: ['copy', 'event'], Y: ['copy', 'event'] },
    [
      [
        ['The event is: Otto gave the violin to Greta.'],
        '[Otto] gave [the violin] to [Greta], so [Otto] had [the violin] before that.'
      ]
    ]
  ),
  N(
    'flip',
    'Turn it around',
    '[X] is [this] than [Y], so [Y] is [that] than [X].',
    ['fact'],
    ['than'],
    { X: ['copy', 'fact'], this: ['copy', 'fact'], Y: ['copy', 'fact'], that: ['open'] },
    [[['Otto is stronger than Greta.'], '[Otto] is [stronger] than [Greta], so [Greta] is [weaker] than [Otto].']]
  ),
  N(
    'top',
    'Nobody beats this one',
    '[X] is [more] than [Y], and nobody is [more] than [X].',
    ['fact'],
    ['than'],
    { X: ['copy', 'fact'], more: ['copy', 'fact'], Y: ['copy', 'fact'] },
    [
      [
        ['Otto is stronger than Greta.', 'Greta is stronger than Hugo.', 'Otto is stronger than Hugo.'],
        '[Otto] is [stronger] than [Hugo], and nobody is [stronger] than [Otto].'
      ]
    ]
  ),
  N(
    'bottom',
    'This one beats nobody',
    '[X] is [more] than [Y], and [Y] is not [more] than anyone.',
    ['fact'],
    ['than'],
    { X: ['copy', 'fact'], more: ['copy', 'fact'], Y: ['copy', 'fact'] },
    [
      [
        ['Otto is stronger than Greta.', 'Greta is stronger than Hugo.', 'Otto is stronger than Hugo.'],
        '[Otto] is [stronger] than [Hugo], and [Hugo] is not [stronger] than anyone.'
      ]
    ]
  ),
  N(
    'rule',
    'Follow the rule',
    'Since [cause], [result].',
    ['fact', 'fact'],
    ['if'],
    { cause: ['whole', 'fact'], result: ['copy', 'fact'] },
    [
      [
        ['If the whistle blows, the train leaves.', 'The whistle blows.'],
        'Since [the whistle blows], [the train leaves].'
      ]
    ]
  ),
  N(
    'because',
    'Look for the cause',
    '[result] because [cause].',
    ['fact', 'fact'],
    ['if'],
    { result: ['whole', 'fact'], cause: ['copy', 'fact'] },
    [
      [
        ['If the whistle blows, the train leaves.', 'The train leaves.'],
        '[The train leaves] because [the whistle blows].'
      ]
    ]
  ),
  N(
    'ruleout',
    'Rule one out',
    'That rules out [one], so [what is left].',
    ['fact', 'fact'],
    ['or'],
    { one: ['copy', 'fact'], 'what is left': ['open'] },
    [
      [
        ['The violin is in the trunk or the closet.', 'The violin is not in the trunk.'],
        'That rules out [the trunk], so [the violin is in the closet].'
      ]
    ]
  ),
  N(
    'liar',
    'A liar said it',
    '[who] lies, so it is not true that [claim].',
    ['fact', 'fact'],
    ['lies'],
    { who: ['copy', 'fact'], claim: ['copy', 'fact'] },
    [
      [
        ['Hugo always lies.', 'Hugo says the violin is in the trunk.'],
        '[Hugo] lies, so it is not true that [the violin is in the trunk].'
      ]
    ]
  ),
  N(
    'trust',
    'Take their word',
    '[who] says so, so [claim].',
    ['fact'],
    ['says'],
    { who: ['copy', 'fact'], claim: ['copy', 'fact'] },
    [
      [
        ['Greta always tells the truth.', 'Greta says the violin is in the closet.'],
        '[Greta] says so, so [the violin is in the closet].'
      ]
    ]
  ),
  N(
    'belongs',
    'What holds for the kind',
    'Every [kind] [trait], and [X] is one, so [X] [trait].',
    ['fact', 'fact'],
    ['every'],
    { kind: ['copy', 'fact'], trait: ['copy', 'fact'], X: ['copy', 'fact'] },
    [
      [
        ['Every otter is afraid of thunder.', 'Momo is an otter.'],
        'Every [otter] [is afraid of thunder], and [Momo] is one, so [Momo] [is afraid of thunder].'
      ]
    ]
  ),
  N(
    'adds',
    'Add them up',
    '[number] and [more] more makes [total].',
    ['fact', 'event'],
    ['found'],
    { number: ['copy', 'fact'], more: ['copy', 'event'], total: ['open'] },
    [[['Otto has five buttons.', 'The event is: Otto found one more.'], '[five] and [one] more makes [six].']]
  ),
  N(
    'takes',
    'Take it away',
    '[number] take away [less] leaves [total].',
    ['fact', 'event'],
    ['lost'],
    { number: ['copy', 'fact'], less: ['copy', 'event'], total: ['open'] },
    [[['Otto has five buttons.', 'The event is: Otto lost one of them.'], '[five] take away [one] leaves [four].']]
  )
];
const TEXT = Object.fromEntries(TEMPLATES.map(t => [t.id, t.text]));
Object.assign(TEXT, {
  event: 'The event is: [X] [did] [Y].',
  follows: 'From [fact 1] and [fact 2], it follows that [new fact].',
  answer: 'So the answer is [thing].'
});

/* ---------- facts. Each has a type, its words, and "bad" when it is false in the story. ---------- */
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const OPPOSITE = { taller: 'shorter', older: 'younger', heavier: 'lighter', faster: 'slower' };
const say = {
  in: f => `${f.a} is in ${f.b}`,
  not: f => `${f.a} is not in ${f.b}`,
  cmp: f => `${f.a} is ${f.dim} than ${f.b}`,
  among: f => `${f.a} is in ${f.of.length > 1 ? f.of.slice(0, -1).join(', ') + ' or ' + f.of.at(-1) : f.of[0]}`,
  if: f => `If ${f.a}, ${f.b}`,
  now: f => f.a,
  lies: f => `${f.a} always lies`,
  honest: f => `${f.a} always tells the truth`,
  says: f => `${f.a} says ${say[f.claim.t](f.claim)}`,
  every: f => `Every ${f.a} ${f.b}`,
  isa: f => `${f.a} is a ${f.b}`,
  count: f => `${f.a} has ${NUM[f.n]} ${f.of}`,
  got: f => `${f.a} picked up ${f.b}`,
  put: f => `${f.a} put down ${f.b}`,
  went: f => `${f.a} went to ${f.b}`,
  gave: f => `${f.a} gave ${f.thing} to ${f.b}`,
  found: f => `${f.a} found ${NUM[f.n]} more`,
  lost: f => `${f.a} lost ${NUM[f.n]} of them`
};
const DID = { got: 'picked up', put: 'put down', went: 'went to', found: 'found', lost: 'lost' };
const EVENT = new Set(['got', 'put', 'went', 'gave', 'found', 'lost']);
const both = (p, q) => p.bad || q.bad || undefined;

/* What each template can write, given two different lines p and q (q is null for one-line templates). */
const TWO = {
  follows(p, q) {
    if (p.t === 'in' && q.t === 'in' && p.b === q.a && !q.depth)
      return {
        f: { t: 'in', a: p.a, b: q.b },
        fill: f => ({ 'fact 1': say.in(p), 'fact 2': say.in(q), 'new fact': null, _: say.in(f) })
      };
    if (p.t === 'cmp' && q.t === 'cmp' && p.b === q.a && !p.flipped && !q.flipped)
      return {
        f: { t: 'cmp', a: p.a, b: q.b, dim: p.dim },
        fill: f => ({ 'fact 1': say.cmp(p), 'fact 2': say.cmp(q), 'new fact': null, _: say.cmp(f) })
      };
  },
  carries(p, q, w) {
    // p says who has it, q where they went
    if (q.t !== 'went' || !q.named) return;
    const has =
      p.t === 'got' && p.named
        ? { a: p.a, thing: p.b, n: p.n0 }
        : p.t === 'has'
          ? { a: p.a, thing: p.b, n: p.n0 }
          : null;
    if (has && has.a === q.a && has.n < q.n0)
      return {
        f: { t: 'in', a: has.thing, b: q.b, trip: q.n0, bad: q.b !== w.at || undefined },
        fill: () => ({ X: has.a, thing: has.thing, place: { q: q.b } })
      };
  },
  stays(p, q, w) {
    // p is the putting down, q the last trip named before it
    if (p.t === 'put' && p.named && q.t === 'went' && q.named && q.a === p.a && q.n0 < p.n0)
      return {
        f: { t: 'in', a: p.b, b: q.b, trip: 99, bad: q.b !== w.at || undefined },
        fill: () => ({ X: p.a, thing: p.b, place: { q: q.b } })
      };
  },
  rule(p, q) {
    if (p.t === 'now' && !p.back && q.t === 'if' && p.a === q.a)
      return { f: { t: 'now', a: q.b }, fill: () => ({ cause: p.a, result: { q: q.b } }) };
  },
  because(p, q) {
    if (p.t === 'now' && q.t === 'if' && p.a === q.b)
      return { f: { t: 'now', a: q.a, back: true }, fill: () => ({ result: p.a, cause: { q: q.a } }) };
  },
  ruleout(p, q) {
    if (p.t !== 'not' || q.t !== 'among' || p.a !== q.a || !q.of.includes(p.b) || q.of.length < 2) return;
    const of = q.of.filter(x => x !== p.b);
    const f = of.length > 1 ? { t: 'among', a: q.a, of } : { t: 'in', a: q.a, b: of[0], last: true };
    return { f, fill: () => ({ one: p.b, 'what is left': null, _: say[f.t](f) }) };
  },
  liar(p, q) {
    if (p.t === 'lies' && q.t === 'says' && p.a === q.a && q.claim.t === 'in')
      return { f: { t: 'not', a: q.claim.a, b: q.claim.b }, fill: () => ({ who: p.a, claim: { q: say.in(q.claim) } }) };
  },
  belongs(p, q) {
    if (p.t === 'isa' && q.t === 'every' && p.b === q.a) {
      const m = /^is a (\w+)$/.exec(q.b);
      return {
        f: m ? { t: 'isa', a: p.a, b: m[1] } : { t: 'trait', a: p.a, b: q.b },
        fill: () => ({ kind: { q: q.a }, trait: { q: q.b }, X: p.a })
      };
    }
  },
  adds(p, q) {
    if (p.t === 'count' && q.t === 'found' && q.named && p.a === q.a && !p.used?.includes(q.n0))
      return {
        f: { t: 'count', a: p.a, n: p.n + q.n, of: p.of, used: [...(p.used || []), q.n0].sort() },
        fill: f => ({ number: NUM[p.n], more: { q: NUM[q.n] }, total: null, _: NUM[f.n] })
      };
  },
  takes(p, q) {
    if (p.t === 'count' && q.t === 'lost' && q.named && p.a === q.a && p.n >= q.n && !p.used?.includes(q.n0))
      return {
        f: { t: 'count', a: p.a, n: p.n - q.n, of: p.of, used: [...(p.used || []), q.n0].sort() },
        fill: f => ({ number: NUM[p.n], less: { q: NUM[q.n] }, total: null, _: NUM[f.n] })
      };
  }
};
const ONE = {
  gets: (p, w) =>
    p.t === 'gave' &&
    p.named && {
      f: { t: 'has', a: p.b, b: p.thing, n0: p.n0, bad: p.b !== w.holder || undefined },
      fill: { X: p.a, thing: p.thing, Y: p.b }
    },
  hadit: p =>
    p.t === 'gave' &&
    p.named && { f: { t: 'had', a: p.a, b: p.thing, n0: p.n0 }, fill: { X: p.a, thing: p.thing, Y: p.b } },
  flip: p =>
    p.t === 'cmp' &&
    !p.flipped && {
      f: { t: 'cmp', a: p.b, b: p.a, dim: OPPOSITE[p.dim], flipped: true },
      fill: { X: p.a, this: p.dim, Y: p.b, that: null, _: OPPOSITE[p.dim] }
    },
  trust: (p, w) =>
    p.t === 'says' && {
      f: { ...p.claim, bad: w.liars.includes(p.a) || undefined },
      fill: { who: p.a, claim: say[p.claim.t](p.claim) }
    }
};

/* ---------- from a story to its table: every sentence that can be written, and whether it is true ---------- */
function table(w) {
  const rows = [];
  const facts = [];
  const seen = new Set();
  const key = f => JSON.stringify([f.t, f.a, f.b, f.thing, f.dim, f.of, f.n, f.used, f.claim, f.trip, f.back, f.last]);
  w.facts.forEach((f, i) => facts.push({ ...f, label: 's' + (i + 1), n0: i + 1, depth: 0, from: [] }));
  const add = (id, made, fills, sources) => {
    const label = id + ':' + sources.map(s => s.label).join('+');
    if (seen.has(label)) return;
    const mine = f => [f, ...f.from.flatMap(mine)];
    if (sources.flatMap(mine).some(f => key(f) === key(made))) return; // says nothing new
    seen.add(label);
    const blanks = {};
    const first = sources[0];
    const second = sources[1] ?? sources[0];
    for (const [b, v] of Object.entries(fills))
      if (b !== '_')
        blanks[b] =
          v === null
            ? [fills._, null]
            : typeof v === 'object'
              ? [v.q, second.label]
              : b === 'fact 2'
                ? [v, second.label]
                : [v, first.label];
    const f = {
      ...made,
      bad: made.bad || sources.some(s => s.bad) || undefined,
      label,
      n0: made.n0 ?? Math.max(...sources.map(s => s.n0)),
      depth: 1 + Math.max(...sources.map(s => s.depth)),
      from: sources
    };
    facts.push(f);
    rows.push([
      id,
      label,
      blanks,
      null,
      {
        true: !f.bad,
        from: sources.map(s => s.label),
        ...(id === 'ruleout' ? { spends: second.label } : {}),
        side:
          (id === 'stays' && !!made.bad) ||
          (id === 'follows' && f.t === 'in' && !w.about.includes(f.a)) ||
          !w.about.some(x => JSON.stringify([f.a, f.b, f.of, f.thing]).includes(x))
      }
    ]);
  };
  // happenings are named one at a time, in story order
  let before = null;
  w.facts.forEach((f, i) => {
    if (!EVENT.has(f.t)) return;
    const s = 's' + (i + 1);
    const label = 'event' + (i + 1);
    const Y =
      f.t === 'gave' ? f.b : f.t === 'found' ? NUM[f.n] + ' more' : f.t === 'lost' ? NUM[f.n] + ' of them' : f.b;
    rows.push([
      'event',
      label,
      { X: [f.a, s], did: [f.t === 'gave' ? `gave ${f.thing} to` : DID[f.t], s], Y: [Y, s] },
      before,
      { true: true, side: false }
    ]);
    facts.push({ ...f, named: true, label, n0: i + 1, depth: 0, from: [] });
    before = label;
  });
  for (let d = 0; d < 7; d++) {
    const now = [...facts];
    const size = facts.length;
    for (const p of now) {
      for (const [id, go] of Object.entries(ONE)) {
        const r = go(p, w);
        if (r) add(id, r.f, r.fill, [p]);
      }
      for (const q of now)
        if (p !== q)
          for (const [id, go] of Object.entries(TWO)) {
            const r = go(p, q, w);
            if (r) add(id, r.f, r.fill(r.f), [p, q]);
          }
    }
    if (facts.length === size) break;
    if (facts.length > 160) throw new Error('too many facts: ' + w.facts.map(f => say[f.t](f)));
  }
  // "nobody beats this one" is only safe once the two ends have been joined
  if (w.ends)
    for (const p of facts.filter(p => p.t === 'cmp' && !p.flipped)) {
      const whole = p.a === w.ends[0] && p.b === w.ends[1];
      for (const id of ['top', 'bottom']) {
        const label = id + ':' + p.label;
        const who = id === 'top' ? p.a : p.b;
        const ok = who === w.ends[id === 'top' ? 0 : 1];
        rows.push([
          id,
          label,
          { X: [p.a, p.label], more: [p.dim, p.label], Y: [p.b, p.label] },
          null,
          { true: ok, side: !whole }
        ]);
        facts.push({ t: 'end', a: who, bad: !ok || undefined, label, from: [p], whole });
      }
    }
  // the answer takes the part of a fact that the question asks for
  for (const f of facts) {
    if (EVENT.has(f.t) || f.t === 'lies' || f.t === 'honest') continue;
    const words = {
      place: { in: f.b, not: f.b, among: f.t === 'among' && f.of.find(x => x !== w.answer), says: f.claim?.b }[f.t],
      who: { has: f.a, had: f.a, cmp: f.a, end: f.a }[f.t],
      what: { now: f.a, if: f.b }[f.t],
      trait: { trait: f.b?.replace(/^is afraid of /, ''), every: f.b?.replace?.(/^is (afraid of |a )/, ''), isa: f.b }[
        f.t
      ],
      number: f.t === 'count' && NUM[f.n]
    }[w.asks];
    if (words)
      rows.push([
        'answer',
        'answer:' + f.label,
        { thing: [words, f.label] },
        null,
        {
          true: words === w.answer,
          side:
            f.t === 'end'
              ? !f.whole
              : f.t === 'if' || f.t === 'every' || !w.about.some(x => JSON.stringify([f.a, f.b, f.of]).includes(x))
        }
      ]);
  }
  // the four detours every puzzle has
  const ask = w.ask.replace(/\?$/, '');
  const low = ask[0].toLowerCase() + ask.slice(1);
  const [one, two] = w.parts;
  rows.push(
    ['goal', 'goal', { thing: [low, 'q'] }, null, { true: true, side: false }],
    [
      'split',
      'split',
      { problem: [low, 'q'], 'part 1': [one, null], 'part 2': [two, null] },
      null,
      { true: true, side: false }
    ],
    ['need', 'need', { goal: [low, 'goal'], need: [one, null] }, null, { true: true, side: false }],
    ['need', 'need2', { goal: [low, 'split'], need: [two, null] }, null, { true: true, side: false }]
  );
  return rows;
}

/* ---------- words ---------- */
const PEOPLE = [
  'Ana',
  'Ben',
  'Cal',
  'Dora',
  'Eli',
  'Fay',
  'Gus',
  'Hana',
  'Ivo',
  'June',
  'Kai',
  'Lena',
  'Max',
  'Nia',
  'Omar',
  'Pia'
];
const THINGS = [
  'the ball',
  'the key',
  'the ring',
  'the map',
  'the coin',
  'the letter',
  'the torch',
  'the book',
  'the cup',
  'the shell',
  'the ticket',
  'the lamp'
];
const SMALL = ['the box', 'the jar', 'the purse', 'the tin', 'the pouch', 'the folder'];
const BIG = ['the chest', 'the crate', 'the suitcase', 'the cupboard', 'the basket', 'the trunk of the car'].slice(
  0,
  5
);
const HUGE = ['the van', 'the boat', 'the tent', 'the shed', 'the wagon'];
const ROOMS = [
  'the kitchen',
  'the garden',
  'the garage',
  'the cellar',
  'the attic',
  'the library',
  'the office',
  'the hall',
  'the barn',
  'the yard'
];
const CUPS = ['the red cup', 'the blue cup', 'the green cup', 'the white cup', 'the black cup'];
const CHAIN = [
  ['the bell rings', 'the dog wakes up', 'the cat hides', 'the vase falls', 'the baby cries'],
  ['the wind blows', 'the door slams', 'the light goes out', 'the owl flies off', 'the mouse comes out'],
  ['the rain falls', 'the river rises', 'the bridge closes', 'the bus stops', 'the school shuts'],
  ['the sun comes out', 'the snow melts', 'the path clears', 'the shop opens', 'the baker sells bread'],
  ['the fire starts', 'the alarm sounds', 'the doors unlock', 'the guard runs in', 'the thief gets away'],
  ['the kettle boils', 'the window steams up', 'the cook looks away', 'the soup burns', 'the guests leave']
];
const LONE = [
  ['the clock stops', 'the train is late'],
  ['the milk spills', 'the floor gets wet'],
  ['the phone rings', 'the meeting ends'],
  ['the flag drops', 'the race begins']
];
const KINDS = ['mouse', 'sheep', 'frog', 'rabbit', 'cat', 'goose', 'hen', 'deer'];
const FEARS = ['wolves', 'dogs', 'snakes', 'foxes', 'storms', 'hawks', 'fire', 'owls'];
const GROUPS = ['jumper', 'digger', 'singer', 'runner', 'climber', 'swimmer'];
const PETS = ['Pip', 'Moss', 'Tuck', 'Wren', 'Biscuit', 'Clover', 'Dot', 'Fern', 'Hazel', 'Juniper'];
const GOODS = ['apples', 'marbles', 'coins', 'stamps', 'cards', 'shells'];
const DIMS = {
  taller: ['tallest', 'shortest', 'height'],
  older: ['oldest', 'youngest', 'age'],
  heavier: ['heaviest', 'lightest', 'weight'],
  faster: ['fastest', 'slowest', 'speed']
};

/* ---------- families: how a story is made, and four ways to ask. The fourth is never practised. ---------- */
const place = t => [
  `Where is ${t}?`,
  `Which place holds ${t}?`,
  `Where can you find ${t}?`,
  `In what spot would ${t} turn up?`
];
const FAMILIES = {
  nest: [
    'Inside something inside',
    i => {
      const [t, other] = pick(THINGS, 2);
      const s = pick(SMALL, 2);
      const [b] = pick(BIG, 1);
      const [h] = pick(HUGE, 1);
      const [r, r2] = pick(ROOMS, 2);
      const F = (a, b) => ({ t: 'in', a, b });
      const chain = i % 3 === 0 ? [F(t, s[0]), F(s[0], b), F(b, r)] : [F(t, s[0]), F(s[0], b), F(b, h), F(h, r)];
      // the line that names the right room is never last, and the stray fact cannot be joined to anything
      const facts = pick(chain.slice(0, -1), chain.length - 1);
      facts.splice(Math.floor(rnd() * facts.length), 0, chain.at(-1));
      if (i % 2) facts.splice(1, 0, F(other, r2));
      return {
        facts,
        answer: r,
        asks: 'place',
        about: [t],
        waysAbout: chain.map(f => f.a),
        ways: place(t).map(q =>
          q
            .replace('Which place holds', 'Which room holds')
            .replace('Where is', 'Which room is')
            .replace(/^(Which room is .*)\?/, '$1 in?')
        ),
        parts: [`what ${t} is in`, 'where that is']
      };
    }
  ],
  carry: [
    'Carried along',
    i => {
      const [a, b] = pick(PEOPLE, 2);
      const [t] = pick(THINGS, 1);
      const n = 2 + (i % 3);
      const r = pick(ROOMS, n + 1);
      const facts = [{ t: 'got', a, b: t }, ...r.slice(0, n).map(b => ({ t: 'went', a, b }))];
      facts.splice(i % 2 ? facts.length : 2, 0, { t: 'went', a: b, b: r[n] });
      return {
        facts,
        at: r[n - 1],
        answer: r[n - 1],
        asks: 'place',
        about: [t],
        ways: place(t),
        parts: [`who has ${t}`, 'where they went last']
      };
    }
  ],
  drop: [
    'Left behind',
    i => {
      const [a] = pick(PEOPLE, 1);
      const [t] = pick(THINGS, 1);
      const n = 2 + (i % 2);
      const r = pick(ROOMS, n + 2);
      const went = b => ({ t: 'went', a, b });
      const facts = [
        { t: 'got', a, b: t },
        ...r.slice(0, n).map(went),
        { t: 'put', a, b: t },
        went(r[n]),
        ...(i % 3 ? [] : [went(r[n + 1])])
      ];
      return {
        facts,
        at: r[n - 1],
        answer: r[n - 1],
        asks: 'place',
        about: [t],
        ways: place(t),
        parts: [`where ${a} put it down`, `where ${a} went next`]
      };
    }
  ],
  gifts: [
    'Who has it now',
    i => {
      const n = 2 + (i % 3);
      const p = pick(PEOPLE, n + 1);
      const [t] = pick(THINGS, 1);
      const facts = p.slice(0, n).map((a, k) => ({ t: 'gave', a, thing: t, b: p[k + 1] }));
      return {
        facts,
        holder: p[n],
        answer: p[n],
        asks: 'who',
        about: [t],
        ways: [
          `Who has ${t} now?`,
          `Who ended up with ${t}?`,
          `Who is holding ${t} at the end?`,
          `Whose hands is ${t} in today?`
        ],
        parts: ['who gave it', 'who got it last']
      };
    }
  ],
  giver: [
    'Who had it first',
    i => {
      const n = 2 + (i % 3);
      const p = pick(PEOPLE, n + 1);
      const [t] = pick(THINGS, 1);
      const facts = p.slice(0, n).map((a, k) => ({ t: 'gave', a, thing: t, b: p[k + 1] }));
      return {
        facts,
        holder: p[n],
        answer: p[0],
        asks: 'who',
        about: [t],
        ways: [
          `Who had ${t} first?`,
          `Who had ${t} at the start?`,
          `Who gave ${t} away first?`,
          `Whose was ${t} originally?`
        ],
        parts: ['who gave it first', 'who got it']
      };
    }
  ],
  most: ['Top of the line', i => line(i, 0)],
  least: ['Bottom of the line', i => line(i, 1)],
  next: [
    'What it leads to',
    i => {
      const c = CHAIN[i % 6];
      const n = 2 + (i % 3);
      const k = Math.floor(rnd() * (5 - n));
      const s = c.slice(k, k + n + 1);
      const [x] = pick(LONE, 1);
      const facts = pick(
        s.slice(0, n).map((a, j) => ({ t: 'if', a, b: s[j + 1] })),
        n
      );
      facts.splice(1, 0, { t: 'if', a: x[0], b: x[1] });
      facts.push({ t: 'now', a: s[0] });
      return {
        facts,
        answer: s[n],
        asks: 'what',
        about: s,
        ways: [
          'What happens in the end?',
          'What does it all lead to?',
          'What is the last thing that happens?',
          'How does it finish?'
        ],
        parts: ['what is true now', 'what follows from it']
      };
    }
  ],
  cause: [
    'What set it off',
    i => {
      const c = CHAIN[(i + 3) % 6];
      const n = 2 + (i % 3);
      const k = Math.floor(rnd() * (5 - n));
      const s = c.slice(k, k + n + 1);
      const [x] = pick(LONE, 1);
      const facts = pick(
        s.slice(0, n).map((a, j) => ({ t: 'if', a, b: s[j + 1] })),
        n
      );
      facts.splice(1, 0, { t: 'if', a: x[0], b: x[1] }, { t: 'now', a: x[0] });
      facts.push({ t: 'now', a: s[n] });
      return {
        facts,
        answer: s[0],
        asks: 'what',
        about: s,
        ways: ['What set it all off?', 'What started it?', 'What was the first cause?', 'Why did this come about?'],
        parts: ['what is true now', 'what could cause it']
      };
    }
  ],
  cups: [
    'Rule it out',
    i => {
      const n = 2 + (i % 3);
      const c = pick(CUPS, n);
      const [t] = pick(
        THINGS.filter(t => t !== 'the cup'),
        1
      );
      const [ans, ...no] = pick(c, n);
      const facts = [...no.map(b => ({ t: 'not', a: t, b }))];
      facts.splice(Math.floor(rnd() * n), 0, { t: 'among', a: t, of: c });
      return {
        facts,
        answer: ans,
        asks: 'place',
        about: [t],
        ways: [
          `Which cup hides ${t}?`,
          `Which cup is ${t} under?`,
          `Where is ${t} hidden?`,
          `What should you lift to see ${t}?`
        ],
        parts: ['which cups there are', 'which cups are ruled out']
      };
    }
  ],
  liars: [
    'Who can you believe',
    i => {
      const mode = i % 3;
      const c = pick(CUPS, mode === 0 ? 2 : 3);
      const [ans, x, y] = pick(c, c.length);
      const [p, q] = pick(PEOPLE, 2);
      const [t] = pick(
        THINGS.filter(t => t !== 'the cup'),
        1
      );
      const at = b => ({ t: 'in', a: t, b });
      const among = { t: 'among', a: t, of: c };
      const lies = a => ({ t: 'lies', a });
      const honest = a => ({ t: 'honest', a });
      const says = (a, claim) => ({ t: 'says', a, claim });
      const facts =
        mode === 0
          ? [among, says(p, at(x)), lies(p)]
          : mode === 1
            ? [among, says(p, at(x)), says(q, at(y)), lies(p), lies(q)]
            : [among, says(p, at(x)), honest(q), says(q, { t: 'not', a: t, b: y }), lies(p)];
      return {
        facts,
        liars: mode === 1 ? [p, q] : [p],
        answer: ans,
        asks: 'place',
        about: [t],
        ways: [
          `Which cup really hides ${t}?`,
          `Which cup is ${t} truly under?`,
          `Who is right about ${t}, and which cup is it in?`.replace(/^.*$/, `Which cup is ${t} really in?`),
          `What should you lift to see ${t} for real?`
        ],
        parts: ['who is lying', 'which cup that leaves']
      };
    }
  ],
  kinds: [
    'What holds for the kind',
    i => {
      const [k, k2] = pick(KINDS, 2);
      const [f, f2, f3] = pick(FEARS, 3);
      const [a, b] = pick(PETS, 2);
      const [g, g2] = pick(GROUPS, 2);
      const E = (a, b) => ({ t: 'every', a, b });
      const fear = x => 'is afraid of ' + x;
      const I = (a, b) => ({ t: 'isa', a, b });
      const facts =
        i % 3 === 0
          ? [E(k, fear(f)), E(k2, fear(f2)), I(a, k), I(b, k2)]
          : i % 3 === 1
            ? [E(k, 'is a ' + g), E(g, fear(f)), E(g2, fear(f2)), I(a, k), I(b, g2)]
            : [E(k, 'is a ' + g), E(g, 'is a ' + g2), E(g2, fear(f)), E(k2, fear(f2)), I(a, k), I(b, k2)];
      return {
        facts: pick(facts, facts.length),
        answer: f,
        asks: 'trait',
        about: [a],
        ways: [`What is ${a} afraid of?`, `What scares ${a}?`, `What does ${a} fear?`, `What makes ${a} run off?`],
        parts: [`what ${a} is`, 'what holds for that kind']
      };
    }
  ],
  count: [
    'Keeping count',
    i => {
      const [a, b] = pick(PEOPLE, 2);
      const [g] = pick(GOODS, 1);
      const n = 2 + (i % 2);
      const facts = [{ t: 'count', a, n: 3 + Math.floor(rnd() * 3), of: g }];
      let total = facts[0].n;
      const start = total;
      const signs = [1, -1, i % 4 < 2 ? 1 : -1].slice(0, n);
      if (i % 2) signs.reverse();
      for (const s of signs) {
        const k = 1 + Math.floor(rnd() * 2);
        facts.push({ t: s > 0 ? 'found' : 'lost', a, n: k });
        total += s * k;
      }
      if (total === start || total < 1) return null;
      return {
        facts,
        answer: NUM[total],
        asks: 'number',
        about: [a],
        ways: [
          `How many ${g} does ${a} have now?`,
          `How many ${g} are left with ${a}?`,
          `What is the number of ${g} ${a} has?`,
          `Count up what ${a} still owns: how much is it?`
        ],
        parts: [`how many ${a} had`, 'what changed']
      };
    }
  ],
  /* never practised: each joins two kinds of route that were only ever practised apart */
  mixCarry: [
    'Mix: carried, then inside',
    i => {
      const [a, b] = pick(PEOPLE, 2);
      const [t] = pick(THINGS, 1);
      const [h, h2] = pick(HUGE, 2);
      const [r, r2] = pick(ROOMS, 2);
      return {
        facts: [
          { t: 'in', a: h, b: r },
          { t: 'got', a, b: t },
          { t: 'went', a, b: h },
          { t: 'went', a: b, b: h2 },
          { t: 'in', a: h2, b: r2 }
        ],
        at: h,
        answer: r,
        asks: 'place',
        about: [t],
        ways: [`Which room is ${t} in?`],
        parts: [`who has ${t}`, 'where that is'],
        mix: true
      };
    }
  ],
  mixGift: [
    'Mix: passed on, then carried',
    i => {
      const [a, b, c] = pick(PEOPLE, 3);
      const [t] = pick(THINGS, 1);
      const [r, r2, r3] = pick(ROOMS, 3);
      return {
        facts: [
          { t: 'gave', a, thing: t, b },
          { t: 'went', a: b, b: r2 },
          { t: 'gave', a: b, thing: t, b: c },
          { t: 'went', a: c, b: r },
          { t: 'went', a: i % 2 ? a : b, b: r3 }
        ],
        at: r,
        holder: c,
        answer: r,
        asks: 'place',
        about: [t],
        ways: [`Where is ${t}?`],
        parts: [`who has ${t}`, 'where they went'],
        mix: true
      };
    }
  ],
  mixLiar: [
    'Mix: a liar, then inside',
    i => {
      const [p] = pick(PEOPLE, 1);
      const [t] = pick(THINGS, 1);
      const [x, y] = pick(BIG, 2);
      const [r, r2] = pick(ROOMS, 2);
      return {
        facts: [
          { t: 'in', a: x, b: r },
          { t: 'in', a: y, b: r2 },
          { t: 'among', a: t, of: pick([x, y], 2) },
          { t: 'says', a: p, claim: { t: 'in', a: t, b: y } },
          { t: 'lies', a: p }
        ],
        liars: [p],
        answer: r,
        asks: 'place',
        about: [t],
        ways: [`Which room is ${t} in?`],
        parts: ['who is lying', 'where that is'],
        mix: true
      };
    }
  ]
};
function line(i, end) {
  const dim = Object.keys(DIMS)[i % 4];
  const n = 3 + (i % 3 ? 1 : 0);
  const p = pick(PEOPLE, n);
  const [hi, lo, word] = DIMS[dim];
  // the comparison that would give the answer away is never the last line
  let facts = p.slice(0, -1).map((a, k) => ({ t: 'cmp', a, b: p[k + 1], dim }));
  const give = end ? facts.pop() : facts.shift();
  facts = pick(facts, facts.length);
  facts.splice(Math.floor(rnd() * facts.length), 0, give);
  const w = end ? lo : hi;
  return {
    facts,
    ends: [p[0], p.at(-1)],
    answer: end ? p.at(-1) : p[0],
    asks: 'who',
    about: p,
    ways: end
      ? [`Who is the ${w}?`, `Who is the ${w} of them all?`, `Which one is the ${w}?`, `Who comes last by ${word}?`]
      : [`Who is the ${w}?`, `Who is the ${w} of them all?`, `Which one is the ${w}?`, `Who comes first by ${word}?`],
    parts: ['how each pair compares', `who is at the ${end ? 'bottom' : 'top'}`]
  };
}

/* ---------- write them out ---------- */
const puzzles = [];
const told = new Set();
const PRACTICE = 9;
const NEW_STORY = 4;
const NEW_WORDING = 4;
const MIX = 8;
for (const [family, [, make]] of Object.entries(FAMILIES)) {
  const isMix = family.startsWith('mix');
  const total = isMix ? MIX : PRACTICE + NEW_STORY + NEW_WORDING;
  for (let i = 0, tries = 0; i < total;) {
    if (tries++ > 500) throw new Error('stuck on ' + family);
    const w = { liars: [], ...make(i) };
    if (!w.facts) continue;
    const lines = w.facts.map(f => cap(say[f.t](f)) + '.');
    const k = lines.join(' ');
    if (told.has(k) || lines.length > 8) continue;
    told.add(k);
    const held = isMix ? 'mix' : i < PRACTICE ? false : i < PRACTICE + NEW_STORY ? 'story' : 'wording';
    w.ask = w.ways[isMix ? 0 : held === 'wording' ? 3 : Math.floor(i / 3) % 3];
    puzzles.push({
      id: `${family}-${i + 1}`,
      family,
      held,
      story: w.facts.map((f, j) => [lines[j], EVENT.has(f.t) ? 'question' : 'fact']),
      ask: w.ask,
      answer: w.answer,
      table: table(w)
    });
    i++;
  }
}
fs.mkdirSync(out, { recursive: true });
const pack = {
  format: 'thought-map-pack',
  name: 'Harder puzzles',
  version: 1,
  templates: TEMPLATES,
  families: Object.fromEntries(Object.entries(FAMILIES).map(([k, v]) => [k, v[0]])),
  puzzles
};
fs.writeFileSync(out + '/harder-puzzles-1.json', JSON.stringify(pack));
console.log(
  puzzles.length,
  'puzzles; table rows max',
  Math.max(...puzzles.map(p => p.table.length)),
  'bytes',
  fs.statSync(out + '/harder-puzzles-1.json').size
);
