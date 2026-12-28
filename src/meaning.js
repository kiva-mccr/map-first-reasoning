/* ===== Reading a story by meaning =====
   The memory (memory.js) matches words exactly, so "grabbed" is new to it even when it knows "picked up". With the
   switch "Reading the story" on "by meaning", each story line said in an unknown way is put into the closest wording
   the practice stories use, before the map starts to think. Names, things and numbers go over as they are, all of them,
   each once. Only the words between them are judged, by a small model that says whether each sentence follows from the
   other (checker.js). A line nothing comes close to stays as it is. */
const MEANING = (() => {
  // how sure the checker must be. Set on one list of wordings, tested on another (experiments/by-meaning)
  const BAR = 0.451;
  const COUNTS = new Set('one two three four five six seven eight nine ten eleven twelve'.split(' '));
  const COLOURS = 'red|blue|green|white|black';
  const { low, within } = MEM;
  const LINKING = new Set(
    'the a an of to is are was were in it if and or not from them more than every that any each some afraid'.split(' ')
  );
  const STARTERS =
    /^(The|If|Every|Then|A|An|When|Whenever|Once|As|Each|Any|Inside|Nothing|Everything|According|Some|Few|No) /;
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const namesOf = lines =>
    new Set(lines.flatMap(s => s.replace(STARTERS, '').match(/\b[A-Z][a-z]+/g) ?? []).map(w => w.toLowerCase()));
  /* Cuts a line into its parts and the words between them. A part is a name, a thing ("the red cup"), a kind ("a hen"),
     a number or a clause. */
  function cut(text, names, clauses = []) {
    let s = ` ${text} `;
    const parts = [];
    const slot = (words, kind) => `{${parts.push({ words, kind }) - 1}}`;
    for (const c of [...clauses].sort((a, b) => b.length - a.length))
      s = s.replace(` ${c} `, () => ` ${slot(c, 'clause')} `);
    s = s.replace(
      new RegExp(` (the|an?) (?:(?:${COLOURS}) )?(?!truth |liar )[a-z]+(?= )`, 'g'),
      (m, a) => ' ' + slot(m.trim(), a === 'the' ? 'thing' : 'kind')
    );
    s = s
      .trim()
      .split(' ')
      .map(w => (names.has(w) ? slot(w, 'name') : COUNTS.has(w) ? slot(w, 'number') : w))
      .join(' ');
    const order = [...s.matchAll(/\{(\d+)\}/g)].map(m => +m[1]);
    return { shape: s.replace(/\{(\d+)\}/g, (_, i) => `{${order.indexOf(+i)}}`), parts: order.map(i => parts[i]) };
  }
  const FIXED = [
    [/^if .+? , .+$/, 'if {0} , {1}', ['clause', 'clause']],
    [/^\w+ says the .+$/, '{0} says {1}', ['name', 'clause']],
    [/^every \w+ is afraid of \w+$/, 'every {0} is afraid of {1}', ['word', 'word']],
    [/^every \w+ is a \w+$/, 'every {0} is a {1}', ['word', 'word']]
  ];
  /* The wordings of the practice stories: shape, kinds of its parts, and what kind of line it is. */
  const KNOWN = new Map();
  for (const p of PRACTICE)
    if (p.level)
      for (const [s, kind] of p.story) {
        const t = low(s);
        const f = FIXED.find(x => x[0].test(t));
        if (f) {
          KNOWN.set(f[1], { shape: f[1], kinds: f[2], kind });
          continue;
        }
        const c = cut(t, namesOf(p.story.map(l => l[0])));
        // a list of places, or a plain happening
        if (/ or /.test(c.shape) || (c.parts.length === 1 && c.parts[0].kind === 'thing')) continue;
        KNOWN.set(c.shape, { shape: c.shape, kinds: c.parts.map(x => x.kind), kind });
      }
  const plain = [...KNOWN.values()].filter(k => !k.kinds.some(x => x === 'clause' || x === 'word'));
  const isShape = (k, c) => k.shape === c.shape && k.kinds.join() === c.parts.map(x => x.kind).join();
  /* Is this line said in a known way? A happening such as "The dog wakes up" is, if another line of the story uses
     it. */
  function isKnown(line, story) {
    const t = low(line);
    const c = cut(t, namesOf(story));
    if (FIXED.some(x => x[0].test(t)) || (/ or /.test(t) && within('is in', t)) || plain.some(k => isShape(k, c)))
      return true;
    return story.some(l => l !== line && low(l) !== t && low(l).includes(t));
  }
  const orders = a =>
    a.length < 2 ? [a] : a.flatMap((x, i) => orders(a.filter((_, j) => j !== i)).map(r => [x, ...r]));
  /* Every way to say the line in a known wording. "how" names the change without the names and things, so one answer
     serves every story. */
  function waysToSay(line, story) {
    const t = low(line);
    const names = namesOf(story);
    const words = t.split(' ');
    const others = story.filter(l => l !== line).map(low);
    const out = new Map();
    const add = (k, parts, take) => {
      const said = k.shape.replace(/\{(\d+)\}/g, (_, i) => parts[take[i]].words);
      if (said !== t)
        out.set(said, {
          text:
            cap(
              said
                .split(' ')
                .map(w => (names.has(w) ? cap(w) : w))
                .join(' ')
                .replace(/ ,/g, ',')
            ) + '.',
          kind: k.kind,
          how: k.shape + '|' + take.join()
        });
    };
    /* A clause is a stretch from "the" that another line has too, or that is a known sentence itself. */
    const found = new Set();
    for (let i = 0; i < words.length; i++)
      if (words[i] === 'the')
        for (let j = i + 3; j <= words.length; j++) {
          const v = words.slice(i, j).join(' ');
          if (
            v !== t &&
            !v.endsWith(',') &&
            ((others.some(o => within(v, o)) && !/^the \w+ (is|was)$/.test(v)) ||
              plain.some(k => /^\{0\} is (not )?in \{1\}$/.test(k.shape) && isShape(k, cut(v, names))))
          )
            found.add(v);
        }
    const halves = / or /.test(t) ? null : /^(?!the )[^,]*?(the [^,]+ [^,]+) , (the \w+ .+)$/.exec(t);
    if (halves) {
      found.clear();
      found.add(halves[1]);
      found.add(halves[2]);
    } // "when the owl flies off, the mouse comes out"
    const clauses = [...found].filter(v => ![...found].some(o => o !== v && within(v, o)));
    const cuts = [cut(t, names), ...(clauses.length ? [cut(t, names, clauses)] : [])];
    let from = cuts.map(c => c.shape).join(' / ');
    cuts.forEach((c, n) => {
      for (const k of KNOWN.values())
        if (k.kinds.length === c.parts.length && !k.kinds.includes('word') && k.kinds.includes('clause') === (n === 1))
          for (const take of orders(c.parts.map((_, i) => i)))
            if (take.every((i, at) => c.parts[i].kind === k.kinds[at])) add(k, c.parts, take);
    });
    if (
      /^(every|each|any|all|some|few|no|most|\w+ \w+ every)\b/.test(t) &&
      !words.some(w => names.has(w) || w === 'the' || w === ',')
    ) {
      const free = words.map((w, i) => i).filter(i => !LINKING.has(words[i]));
      const parts = words.map(w => ({ words: w }));
      from =
        'every: ' +
        words
          .map(w =>
            others.some(o => within(w, o)) || w === words.at(-1) || (w === words[0] && !LINKING.has(w)) ? '_' : w
          )
          .join(' ');
      for (const k of KNOWN.values())
        if (k.kinds[0] === 'word')
          for (const a of free)
            for (const b of free)
              if (a !== b && (k.shape.endsWith('a {1}') || /s$|^fire$/.test(words[b]))) add(k, parts, [a, b]);
    }
    return { from, options: [...out.values()] };
  }
  /* The puzzle with its story in known wordings. judge(line, options) gives a number for each option. kept holds what
     was decided before, by wording: get(from) and put(from, how), where how is '' if nothing came close. said keeps the
     lines as they were written, by place. */
  async function read(p, judge, kept) {
    const story = p.story.map(l => l[0]);
    const said = {};
    const now = [];
    for (const [i, [line, kind]] of p.story.entries()) {
      now.push([line, kind]);
      if (isKnown(line, story)) continue;
      const { from, options } = waysToSay(line, story);
      if (!options.length) continue;
      let how = await kept.get(from);
      if (how === undefined || (how && !options.some(o => o.how === how))) {
        const s = await judge(
          line,
          options.map(o => o.text)
        );
        const at = s.indexOf(Math.max(...s));
        how = s[at] >= BAR ? options[at].how : '';
        await kept.put(from, how);
      }
      const o = options.find(x => x.how === how);
      if (o) {
        said[i] = line;
        now[i] = [o.text, o.kind];
      }
    }
    return { ...p, story: now, said };
  }
  /* ----- practice stories in new words ----- $1, $2 and $3 are the parts of the known line. */
  const NEW_WORDS = [
    [
      /^(\w+) picked up (the \w+)\.$/,
      '$1 grabbed $2.',
      '$1 took $2.',
      '$1 got hold of $2.',
      '$1 scooped up $2.',
      '$1 collected $2.',
      '$1 snatched $2.',
      '$1 gathered up $2.'
    ],
    [
      /^(\w+) went to (the \w+)\.$/,
      '$1 travelled to $2.',
      '$1 headed to $2.',
      '$1 strolled to $2.',
      '$1 hurried to $2.',
      '$1 made their way to $2.',
      '$1 moved to $2.',
      '$1 entered $2.'
    ],
    [
      /^(\w+) put down (the \w+)\.$/,
      '$1 dropped $2.',
      '$1 set down $2.',
      '$1 let go of $2.',
      '$1 laid down $2.',
      '$1 left $2 behind.',
      '$1 discarded $2.'
    ],
    [
      /^(\w+) gave (the \w+) to (\w+)\.$/,
      '$1 handed $2 to $3.',
      '$1 passed $2 to $3.',
      '$3 got $2 from $1.',
      '$1 presented $2 to $3.',
      '$3 received $2 from $1.',
      '$3 was given $2 by $1.'
    ],
    [
      /^(\w+) is older than (\w+)\.$/,
      '$2 is younger than $1.',
      '$1 was born before $2.',
      '$1 has lived longer than $2.',
      '$2 is not as old as $1.'
    ],
    [
      /^(\w+) is taller than (\w+)\.$/,
      '$2 is shorter than $1.',
      '$1 towers over $2.',
      '$1 stands taller than $2.',
      '$2 is not as tall as $1.'
    ],
    [
      /^(\w+) is heavier than (\w+)\.$/,
      '$1 weighs more than $2.',
      '$2 is lighter than $1.',
      '$2 weighs less than $1.',
      '$2 is not as heavy as $1.'
    ],
    [
      /^(\w+) is faster than (\w+)\.$/,
      '$1 is quicker than $2.',
      '$2 is slower than $1.',
      '$1 outruns $2.',
      '$2 is not as fast as $1.'
    ],
    [
      /^(The \w+) is in (the \w+)\.$/,
      '$1 is inside $2.',
      '$1 can be found in $2.',
      '$2 contains $1.',
      '$1 sits in $2.',
      '$1 is kept in $2.',
      '$2 holds $1.'
    ],
    [
      /^(The \w+) is not in (the .+)\.$/,
      "$1 isn't in $2.",
      '$1 is not inside $2.',
      '$1 cannot be found in $2.',
      '$1 is absent from $2.'
    ],
    [/^If (.+), (.+)\.$/, 'When $1, $2.', 'Once $1, $2.', '$2 if $1.', 'Whenever $1, $2.', 'As soon as $1, $2.'],
    [/^(\w+) always lies\.$/, '$1 never tells the truth.', '$1 is never honest.', '$1 only tells lies.'],
    [/^(\w+) always tells the truth\.$/, '$1 is honest.', '$1 never lies.', '$1 is always truthful.'],
    [/^(\w+) says (the .+)\.$/, '$1 claims $2.', '$1 tells us that $2.', '$1 states that $2.', 'According to $1, $2.'],
    [
      /^Every (\w+) is afraid of (\w+)\.$/,
      'Every $1 is scared of $2.',
      'Each $1 fears $2.',
      'Every $1 is frightened of $2.',
      'Every $1 dreads $2.'
    ],
    [/^(\w+) found (\w+) more\.$/, '$1 got $2 more.', '$1 gained $2 more.', '$1 came across $2 more.'],
    [/^(\w+) lost (\w+) of them\.$/, '$1 dropped $2 of them.', '$1 gave away $2 of them.', '$1 misplaced $2 of them.']
  ];
  const reword = (line, pick) => {
    for (const [from, ...ways] of NEW_WORDS) {
      const m = from.exec(line);
      if (m)
        return cap(ways[Math.floor(pick * ways.length)].replace(/\$(\d)/g, (_, i) => m[i].replace(/^The /, 'the ')));
    }
    return line;
  };
  const WORDED = HARDER.map(p => ({
    ...p,
    id: p.id + '-w',
    story: p.story.map(([s, k], i) => [reword(s, chance(hash(p.id), 53, i)), k])
  }));
  return { read, isKnown, waysToSay, WORDED, BAR };
})();
for (const p of MEANING.WORDED) PUZZLE[p.id] = p; // so a saved map may hold them
