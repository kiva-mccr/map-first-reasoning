/* ===== The model's part: fill the blanks of one sentence, and nothing else ===== */
const EXAMPLE = {
  // finished examples shown to the model. Their stories are never used in a puzzle.
  front: ['The boy followed the girl.', 'Which one was in front?'],
  bear: ['The bear chased the deer.', 'Which one ran away?'],
  pen: ['The pen is in the cup.', 'The cup is in the attic.', 'Which room holds the pen?'],
  hunt: ['The bear chased the deer.', 'Which one was the hunter?'],
  shed: ['Then the cup was moved to the shed.', 'Which place has the cup?'],
  crow: ['Owls are fond of nuts.', 'Rex is a crow.', 'Crows are fond of seeds.', 'What is rex fond of?'],
  lamp: ['Ben walked to the shop.', 'Ann picked up the lamp.', 'Ann went to the barn.', 'Where is the lamp?']
};
/* The newer steps came with whole sentences as examples. The model stops at the last new blank, so the examples do
   too. */
const shortened = (t, said) => {
  const n = asked(t).filter(p => p.blank).length;
  let at = 0;
  for (let i = 0; i < n; i++) at = said.indexOf(']', at) + 1;
  return said.slice(0, at).replace(/\[[^\]]+\]/g, lower);
};
const SHOWN = {
  event: [
    [EXAMPLE.front, 'The event is: [the boy] [followed] [the girl]'],
    [EXAMPLE.shed, 'The event is: [the cup] [was moved to] [the shed]']
  ],
  goal: [[EXAMPLE.front, 'The question asks for [which one was in front]']],
  split: [[EXAMPLE.pen, 'Split [which room holds the pen] into [where the pen is] and [where the cup is]']],
  runs: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  catches: [[[...EXAMPLE.bear, 'The event is: the bear chased the deer.'], 'When [the bear] chases [the deer]']],
  need: [
    [
      [...EXAMPLE.pen, 'The question asks for which room holds the pen.'],
      'To find [which room holds the pen], first find [where the cup is]'
    ]
  ],
  follows: [
    [
      EXAMPLE.pen,
      'From [the pen is in the cup] and [the cup is in the attic], it follows that [the pen is in the attic]'
    ],
    [
      EXAMPLE.lamp,
      'From [ann picked up the lamp] and [ann went to the barn], it follows that [the lamp is in the barn]'
    ],
    [EXAMPLE.crow, 'From [rex is a crow] and [crows are fond of seeds], it follows that [rex is fond of seeds]']
  ],
  check: [[EXAMPLE.pen, 'Check: if not [the pen is in the cup], then [the pen is somewhere else]']],
  ...Object.fromEntries(PACK.templates.map(t => [t.id, t.shown.map(([lines, said]) => [lines, shortened(t, said)])])),
  answer: [
    [[...EXAMPLE.front, 'When the boy follows the girl, the girl is in front.'], 'So the answer is [the girl]'],
    [
      [
        ...EXAMPLE.pen,
        'From the pen is in the cup and the cup is in the attic, it follows that the pen is in the attic.'
      ],
      'So the answer is [the attic]'
    ],
    [[...EXAMPLE.hunt, 'When the bear chases the deer, the bear catches the deer.'], 'So the answer is [the bear]']
  ]
};
const bare = s => s.replace(/[.?!,:]+$/, '');
const quote = s => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
/* What a copy blank may take: every run of one to four words from the lines it is allowed to use, and each whole
   line. */
function phrases(lines, claims = false) {
  const out = new Set();
  const add = w => {
    if (!/^(the|a|an)$/.test(w[w.length - 1])) out.add(w.join(' '));
  }; // never stop on "the"
  for (const l of lines) {
    const w = (claims ? wholeLine(l) : l.sentence)
      .trim()
      .split(/\s+/)
      .map(x => bare(x).toLowerCase())
      .filter(Boolean);
    for (let i = 0; i < w.length; i++) for (let n = 1; n <= 4 && i + n <= w.length; n++) add(w.slice(i, i + n));
    add(w);
  }
  return [...out];
}
/* ---- Which lines a blank may use ----
   1. A template never uses the same line twice, so using it again has to say something new.
   2. "The event is" takes one happening at a time, in the order of the story. A step about an event uses the newest
   event.
   3. A join uses the newest thing worked out, if there is one, and the two facts must have a word in common.
   4. The answer comes from the newest fact worked out. Only when there is none may it come from the given facts. */
const stem = w => ({ mice: 'mouse', wolves: 'wolf' })[w] ?? (w.length > 3 ? w.replace(/s$/, '') : w);
const keyWords = s => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => !SMALL.has(w)).map(stem));
const shareWord = (a, b) => {
  const x = keyWords(wholeLine(a));
  return [...keyWords(wholeLine(b))].some(w => x.has(w));
};
const isKind = (l, kinds) =>
  l.template
    ? kinds.includes(l.kind)
    : l.asks
      ? kinds.includes('question')
      : kinds.includes('story')
        ? l.kind === 'question'
        : l.kind === 'fact' && kinds.includes('fact');
const newestMade = (lines, kinds) => lines.filter(l => l.template && kinds.includes(l.kind)).slice(-1);
function linesFor(t, blank, lines) {
  const kinds = t.blanks[blank].slice(1);
  const used = new Set();
  if (sumOf(t)) return lines.filter(l => isKind(l, kinds) && numbersIn(wholeLine(l)).length);
  if (ADDED.has(t.id)) return lines.filter(l => isKind(l, kinds)); // the newer steps, not yet tried with a real model
  if (t.id === 'answer') {
    const made = newestMade(lines, ['fact']);
    return made.length ? made : lines.filter(l => l.kind === 'fact');
  }
  if (blank === 'fact 2') {
    const made = newestMade(lines, kinds);
    if (made.length) return made;
  }
  if (t.id !== 'follows')
    lines.forEach(l => {
      if (l.template === t.id) l.fillers.forEach(f => used.add(f.line));
    });
  const open = lines.filter(l => isKind(l, kinds) && !used.has(l.n));
  return t.id === 'event' ? open.slice(0, 1) : kinds.includes('event') && t.id !== 'follows' ? open.slice(-1) : open;
}
/* An event keeps the order of its line: who, then what they did, then to whom, up to the end of the line. */
function happenings(line) {
  const w = wholeLine(line).split(/\s+/);
  const out = [];
  const ok = p => p.length && !/^(the|a|an)$/.test(p[p.length - 1]);
  for (let y = 2; y < w.length; y++)
    for (let d = Math.max(1, y - 3); d < y; d++)
      for (let e = 1; e <= d; e++)
        for (let x = Math.max(0, e - 3); x < e; x++) {
          const p = [w.slice(x, e), w.slice(d, y), w.slice(y)];
          if (p[2].length <= 4 && p.every(ok)) out.push(p.map(q => q.join(' ')));
        }
  return out;
}
/* A step about an event keeps the order too: the first blank comes before the second in the event's own words. */
function inOrder(line) {
  const w = wholeLine(line).split(/\s+/);
  const out = [];
  const ok = p => !/^(the|a|an)$/.test(p[p.length - 1]);
  for (let i = 0; i < w.length; i++)
    for (let j = i + 1; j <= Math.min(w.length, i + 4); j++)
      for (let k = j; k < w.length; k++)
        for (let l = k + 1; l <= Math.min(w.length, k + 4); l++) {
          const p = [w.slice(i, j), w.slice(k, l)];
          if (p.every(ok)) out.push(p.map(q => q.join(' ')));
        }
  return out;
}
/* The pairs of facts that may be joined: never a line with itself, never a pair that was joined before. */
function pairs(t, lines) {
  const done = new Set(lines.filter(l => l.template === t.id).map(l => l.fillers[0].line + '+' + l.fillers[1].line));
  const out = [];
  for (const a of linesFor(t, 'fact 1', lines))
    for (const b of linesFor(t, 'fact 2', lines))
      if (
        a.n !== b.n &&
        wholeLine(a) !== wholeLine(b) &&
        !done.has(a.n + '+' + b.n) &&
        !done.has(b.n + '+' + a.n) &&
        shareWord(a, b)
      )
        out.push([a, b]);
  return out;
}
const hasSource = (t, lines) =>
  t.id === 'follows'
    ? pairs(t, lines).length > 0
    : Object.keys(t.blanks).every(b => t.blanks[b][0] === 'open' || linesFor(t, b, lines).length > 0);
/* What a line claims, without the words around it: "When X chases Y, Y runs away" claims "Y runs away". */
const wholeLine = l =>
  bare(l.sentence)
    .toLowerCase()
    .replace(/^(then |the event is: |when [^,]*, |from .* it follows that |check: if not .*, then )/, '');
/* What may be given as the answer: up to four words, none of them from the question, because repeating the question
   answers nothing. The model on its own gets the same rule. */
const answers = (from, question) => {
  const all = phrases(from, true).filter(w => w.split(' ').length <= 4);
  const q = keyWords(question);
  const ok = all.filter(w => {
    const k = [...keyWords(w)];
    return (k.length || (SET.sums === 'exact' && isNumber(w))) && !k.some(x => q.has(x));
  });
  return ok.length ? ok : all;
};
/* The numbers a sum may take from these lines. From an earlier sum that is only its total. */
const numbersOn = lines => [
  ...new Set(
    lines.flatMap(l => {
      const all = numbersIn(wholeLine(l)).map(x => x.words);
      return SUMS[l.base ?? l.template] ? all.slice(-1) : all;
    })
  )
];
const choices = (t, blank, lines) =>
  t.blanks[blank][0] === 'whole'
    ? [...new Set(linesFor(t, blank, lines).map(wholeLine))]
    : sumOf(t)
      ? numbersOn(linesFor(t, blank, lines))
      : t.id === 'answer'
        ? answers(linesFor(t, blank, lines), lines.find(l => l.asks).sentence)
        : phrases(linesFor(t, blank, lines));
function parts(text) {
  const seen = new Set();
  return text
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map(p => {
      const m = /^\[(.+)\]$/.exec(p);
      if (!m) return { fixed: p };
      const again = seen.has(m[1]);
      seen.add(m[1]);
      return { blank: m[1], again };
    });
}
/* The model writes up to the last new blank and keeps the square brackets. The page adds the rest, and an exact total. */
function asked(t) {
  const ps = parts(t.text);
  let last = 0;
  ps.forEach((p, i) => {
    if (p.blank && !p.again && !(p.blank === 'total' && sumOf(t))) last = i;
  });
  return ps.slice(0, last + 1);
}
/* A joined fact may hold digits only where the thread does, so that other requests stay as they were. */
const hasDigits = lines => SET.sums === 'exact' && lines.some(l => /\d/.test(l.sentence));
/* An example ends where the model has to stop. */
const upTo = (t, said) => (sumOf(t) ? shortened(t, said) : said);
function grammar(t, lines) {
  const ps = asked(t);
  const rules = [];
  const name = {};
  if (t.id === 'runs' || t.id === 'catches')
    return [
      'root ::= "When " both',
      'both ::= ' +
        inOrder(linesFor(t, 'X', lines)[0])
          .map(([x, y]) => quote(`[${x}] chases [${y}]`))
          .join(' | ')
    ].join('\n');
  if (t.id === 'event')
    return [
      'root ::= "The event is: " happening',
      'happening ::= ' +
        happenings(linesFor(t, 'X', lines)[0])
          .map(p => quote(p.map(w => `[${w}]`).join(' ')))
          .join(' | ')
    ].join('\n');
  if (t.id === 'follows')
    return [
      'root ::= "From " pair ", it follows that [" open "]"',
      'pair ::= ' +
        pairs(t, lines)
          .map(([a, b]) => quote(`[${wholeLine(a)}] and [${wholeLine(b)}]`))
          .join(' | '),
      'open ::= word (" " word){0,7}',
      hasDigits(lines) ? `word ::= [a-zA-Z] [a-zA-Z'-]* | [0-9]+ ("," [0-9]+)*` : "word ::= [a-zA-Z] [a-zA-Z'-]*"
    ].join('\n');
  ps.filter(p => p.blank && !p.again && t.blanks[p.blank][0] !== 'open').forEach((p, i) => {
    name[p.blank] = 'copy' + 'abc'[i];
    rules.push(`copy${'abc'[i]} ::= ${choices(t, p.blank, lines).map(quote).join(' | ')}`);
  });
  if (ps.some(p => p.blank && !name[p.blank]))
    rules.push('open ::= word (" " word){0,7}', "word ::= [a-zA-Z] [a-zA-Z'-]*");
  return [
    'root ::= ' +
      ps.map(p => (p.fixed !== undefined ? quote(p.fixed) : `"[" ${name[p.blank] ?? 'open'} "]"`)).join(' '),
    ...rules
  ].join('\n');
}
const instruct = (t, sentences) => 'Fill in the blanks in square brackets:';
const askFor = (t, sentences) => ({
  role: 'user',
  content: `${sentences.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\n${instruct(t, sentences)}\n${t.text}`
});
const promptFor = (t, lines) => [
  {
    role: 'system',
    content:
      'You fill in the blanks of one sentence, using the numbered lines you are given. Keep the square brackets around the words you fill in, and keep every other word of the sentence exactly as it is. Reply with the sentence only.'
  },
  ...SHOWN[t.id].flatMap(([l, wrote]) => [askFor(t, l), { role: 'assistant', content: upTo(t, wrote) }]),
  askFor(
    t,
    lines.map(l => l.sentence)
  )
];
/* Reads the blanks back. Each copied phrase is traced to the newest line it may have come from. Null if the model broke
   the sentence. */
function* fill(t, th) {
  const wrote = yield [promptFor(t, th.lines), grammar(t, th.lines)];
  const names = [];
  const re = asked(t)
    .map(p => {
      if (p.fixed !== undefined) return escapeRe(p.fixed);
      names.push(p.blank);
      return '\\[([^\\]]+)\\]';
    })
    .join('');
  const m = new RegExp('^' + re + '$').exec(wrote.trim());
  if (!m) return null;
  const fillers = names.map((blank, i) => {
    const words = m[i + 1];
    if (t.blanks[blank][0] === 'open') return { blank, words, line: null };
    const from = linesFor(t, blank, th.lines)
      .filter(l =>
        (t.blanks[blank][0] === 'whole'
          ? [wholeLine(l)]
          : sumOf(t)
            ? numbersOn([l])
            : phrases([l], t.id === 'answer')
        ).includes(words.toLowerCase())
      )
      .pop();
    return { blank, words, line: from ? from.n : undefined };
  });
  if (t.id === 'follows') {
    const hit = pairs(t, th.lines)
      .filter(
        ([a, b]) => wholeLine(a) === fillers[0].words.toLowerCase() && wholeLine(b) === fillers[1].words.toLowerCase()
      )
      .pop();
    if (!hit) return null;
    hit.forEach((l, i) => {
      fillers[i].line = l.n;
    });
  }
  if (fillers.some(f => f.line === undefined) || (t.id === 'follows' && fillers[0].line === fillers[1].line))
    return null;
  const exact = exactFillers(
    t.id,
    fillers.filter((f, i) => names.indexOf(f.blank) === i)
  );
  if (!exact) return null;
  return { fillers: exact, sentence: wording(t, exact) };
}
