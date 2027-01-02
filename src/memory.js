/* ===== Remembered fillings: filling blanks without a model and without the puzzle table =====
   Used when SET.fill is 'memory'. A worked example is one filled sentence and the lines it was filled from. The part
   that changes from story to story becomes a gap, the rest stays as words: "omar picked up the ring" + "omar went to
   the barn" teaches "1 picked up 2" + "1 went to 3". When the lines of a new story have a known shape, the blanks
   follow. When they do not, the step is unknown, and that is where a language model can be asked (helper.js). Only
   examplesFrom reads a puzzle's table, for the easy puzzles a memory starts with. */
const CLAIM = {
  event: '[X] [did] [Y]',
  goal: '[thing]',
  split: '[problem]',
  need: '[need]',
  runs: '[Y] runs away',
  catches: '[X] catches [Y]',
  follows: '[new fact]',
  check: '[result]',
  carries: '[thing] is in [place]',
  stays: '[thing] is in [place]',
  gets: '[Y] has [thing]',
  hadit: '[X] had [thing]',
  flip: '[Y] is [that] than [X]',
  rule: '[result]',
  because: '[cause]',
  ruleout: '[what is left]',
  liar: 'it is not true that [claim]',
  trust: '[claim]',
  belongs: '[X] [trait]',
  adds: '[total]',
  takes: '[total]'
}; // what a finished sentence says that is new; the whole sentence where none is given
const low = s =>
  s
    .toLowerCase()
    .replace(/[.?!]+$/, '')
    .replace(/,(?!\d{3}(?!\d))/g, ' ,') // the comma in 1,200 stays
    .replace(/\s+/g, ' ')
    .trim();
const saysNew = (id, by) => low(fillIn(CLAIM[id] ?? T[id].text, by));
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(
  ' '
);
const SPLITS = new Set('is are was were in of at to than has had and or if not be been , says that'.split(' '));
const ARTICLE = new Set(['the', 'a', 'an']);
const within = (small, big) => (' ' + big + ' ').includes(' ' + small + ' ');

function shared(a, b) {
  // the longest runs of words two lines have in common, cut at small words such as "is in"
  const x = a.split(' ');
  const y = b.split(' ');
  const out = new Set();
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < y.length; j++)
      if (x[i] === y[j] && !(i && j && x[i - 1] === y[j - 1])) {
        let n = 0;
        while (i + n < x.length && x[i + n] === y[j + n]) n++;
        let run = [];
        for (const w of [...x.slice(i, i + n), ','])
          if (SPLITS.has(w)) {
            while (run.length && ARTICLE.has(run[run.length - 1])) run.pop();
            if (run.length) out.add(run.join(' '));
            run = [];
          } else run.push(w);
      }
  return out;
}
const WORD = "(?!(?:the|a|an|if|every) )[a-z0-9'-]+";
// a gap holds a small word like "is" only if the example's did
const PLAIN = `(?!(?:${[...SPLITS].filter(w => w !== ',').join('|')})\\b)[a-z0-9'-]+`;
const gapOf = v => {
  if (SET.sums === 'exact' && isNumber(v)) return WORD; // see fitsLines for numbers of several words
  const w = v.split(' ');
  return ARTICLE.has(w[0]) && w.length < 4
    ? `(?:the|a|an) ${WORD}(?: ${WORD})?`
    : w.length === 1
      ? WORD
      : w.some(x => SPLITS.has(x))
        ? '[^|,]+?'
        : `${PLAIN}(?: ${PLAIN})+?`;
};

const LITTLE = new Set(
  'the a an is was are in of to and or it that what where who which does did do has have had there now at by for from on so not if then than one end start happens many how'.split(
    ' '
  )
);
const stems = s =>
  new Set(
    (s.toLowerCase().match(/[a-z]+/g) ?? [])
      .filter(w => !LITTLE.has(w))
      .map(w =>
        (w === 'mice' ? 'mouse' : w)
          .replace(/ves$/, 'f')
          .replace(/(ie)?s$/, '')
          .slice(0, 5)
      )
  );
const near = (a, b) => [...a].some(x => b.has(x));
/* With SET.kin 'on' the memory finds out by itself which words are one concept, such as "wolves" and "a wolf". Nothing
   is said about spelling. When two facts with no word in common led to a new fact, and one word of each dropped out on
   the way, those two words were the link. Two puzzles must say so, and if a word could go with several others, the one
   with the most puzzles counts. A pattern keeps this: gaps that held one concept in the example must hold one concept
   in every fit, and facts with no link are never joined. */
const content = s => s.split(' ').filter(w => /^[a-z]/.test(w) && !LITTLE.has(w));
const bonds = new WeakMap();
function dropped(x) {
  if (x.t !== 'follows' || x.from.length !== 2) return null;
  const end = new Set(content(low(x.by['new fact'] ?? '')));
  const [a, b] = x.from.map(l => content(l.text));
  if (a.some(w => b.includes(w))) return null;
  const [p, q] = [a, b].map(l => l.filter(w => !end.has(w)));
  return p.length === 1 && q.length === 1 && a.length > 1 && b.length > 1 ? [p[0], q[0]].sort() : null;
}
/* mem.links: for each pair of words, the puzzles that spoke for it. The joined pairs are worked out from that. */
const speakFor = (mem, x, who) => {
  const d = dropped(x);
  if (!d) return;
  const k = d.join('|');
  const l = mem.links;
  if (!l.has(k)) l.set(k, new Set());
  if (!l.get(k).has(who)) {
    l.get(k).add(who);
    bonds.delete(mem);
  }
};
function unified(mem) {
  if (!mem.links) {
    mem.links = new Map();
    for (const [k, { x }] of mem.examples) speakFor(mem, x, x.puzzle ?? k);
  }
  if (bonds.has(mem)) return bonds.get(mem);
  const most = new Map();
  const pairs = new Set();
  for (const [k, who] of mem.links) for (const w of k.split('|')) most.set(w, Math.max(most.get(w) ?? 0, who.size));
  for (const [k, who] of mem.links) if (who.size > 1 && k.split('|').every(w => most.get(w) === who.size)) pairs.add(k);
  const now = { pairs, key: [...pairs].sort().join() };
  bonds.set(mem, now);
  return now;
}
/* A right thought speaks for its links too, also when it asked nobody. If that joins two words, the lessons that rest
   on them are read again. */
function thoughtLinks(mem, th) {
  const lines = seenLines(th.lines);
  const rested = restedOn(th);
  const before = unified(mem).key;
  for (const h of th.hops) {
    const l = th.lines[h.line - 1];
    if (l.template === 'follows' && rested.has(l.n) && l.from.length === 2)
      speakFor(
        mem,
        {
          t: 'follows',
          from: l.from.map(n => lines[n - 1]),
          by: Object.fromEntries(l.fillers.map(f => [f.blank, f.words]))
        },
        th.puzzle.id
      );
  }
  readAgain(mem, before);
}
function readAgain(mem, before) {
  at(mem);
  if (unified(mem).key === before) return;
  const moved = [];
  for (const [k, p] of mem.patterns)
    if (dropped(p.x)) {
      mem.patterns.delete(k);
      moved.push(p);
    }
  for (const p of moved) {
    const q = draw(mem, p.x);
    if (!q) continue;
    if (!p.trial) delete q.trial;
    else if (q.trial) p.helped.forEach(id => q.helped.add(id));
  } // they keep the trust they earned
  caches.delete(mem);
}
let bond = null; // what the memory at work has unified; set on the way in, by at()
const at = mem => {
  if (SET.kin === 'on') bond = unified(mem).pairs;
  return mem;
};
const areKin = (a, b) => {
  const x = content(a);
  const y = content(b);
  return x.some(v => y.some(w => v === w || bond?.has([v, w].sort().join('|'))));
};

/*{{src/memory/patterns.js}}*/
/*{{src/memory/learn.js}}*/
/*{{src/memory/whole.js}}*/
/*{{src/memory/chains.js}}*/
/*{{src/memory/board.js}}*/
/*{{src/memory/recall.js}}*/
/*{{src/memory/board-shown.js}}*/
/*{{src/memory/sure.js}}*/
/*{{src/memory/save.js}}*/
