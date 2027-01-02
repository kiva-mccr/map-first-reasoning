/* ===== The board =====
   With SET.board 'on' every line is read as a card with named parts, and one board says what is so now: who has what
   and where everyone is. It does three things.
   - A blank may only be filled with a whole part of a card in the thread, letter for letter (onCards). And a step goes
     by what a card says: "Max has the ball", worked out from a gift, is as good a start as "Max picked up the ball".
   - A thought may not rest on something that was over by then, nor say "now" about what has changed since (stillSo).
   - When the map picks a step, it sees a few plain signs read off the board (signsOf). choose.js weighs them and
     learn.js keeps how each step did under each.
   Lines in words that no card knows change nothing on the board. The trial behind it is experiments/board/.
   All texts are in small letters, as the memory sees them. */
const CARDS = [
  [/^(.+?) gave (.+?) to (.+)$/, ['who', 'what', 'to']],
  [/^(.+?) (?:picked up|grabbed|took) (.+)$/, ['who', 'what']],
  [/^(.+?) (?:put down|dropped) (.+)$/, ['who', 'what']],
  [/^(.+?) (?:(?:went|moved|walked|travelled|journeyed)(?: back)?|was moved) to (.+)$/, ['who', 'where']],
  [/^(.+?) (?:found|lost) (\S+) (?:more|of them)$/, ['who', 'how many']],
  [/^(.+?) has (?!the |a |an )(\S+) (\S+)$/, ['who', 'how many', 'what']],
  [/^every (\S+) (.+)$/, ['kind', 'trait']],
  [/^(.*?)(?:is |are )?(?:not )?afraid of (.+)$/, ['who', 'what']],
  [/^(.+?) (?:has|had|ate|chased|chases|needs) (.+)$/, ['who', 'what']],
  [/^if (.+?) , (.+)$/, ['if', 'then']],
  [/^(.+?) says (.+)$/, ['who', 'claim']],
  [/^(.+?) is (?:not )?(\S+) than (.+)$/, ['who', 'how', 'than']],
  [/^(.+?) is (?:not )?in (.+)$/, ['who', 'where']],
  [/^(.+?) (?:is not|is|are) (?:an? )?(.+)$/, ['who', 'what']]
];
const readCard = text => {
  for (const [re, names] of chainsOn() ? [...ROOM_CARDS, ...CARDS] : CARDS) {
    const m = re.exec(text);
    if (m) return Object.fromEntries(names.map((name, i) => [name, m[i + 1]]));
  }
  return {};
};
/* What was read with more wordings (chains.js) is kept apart, because the sides of a queue take turns. */
const apart = make => {
  const kept = [make(), make()];
  return () => kept[+chainsOn()];
};
const cards = apart(() => new Map());
const cardOf = text => keepText(cards(), text, () => readCard(text));
const EACH = / , or | , | or /; // between the things of a list
/* The whole line, the parts of its card, the parts of those, and its numbers. */
function partsOf(text) {
  const out = new Set([text]);
  const add = t => {
    for (const w of Object.values(cardOf(t)))
      if (!out.has(w)) {
        out.add(w);
        add(w);
        w.split(EACH).forEach(x => out.add(x));
      }
  };
  add(text);
  bigIn(text).forEach(w => out.add(w));
  return out;
}
const NEW_WORDS = new Set(['event', 'follows', 'ruleout']); // these put a sentence together, so there is no part to copy
const WORKED_OUT = new Set(['did', 'total']);
function onCards(id, by, th) {
  if (MADE_UP.has(id) || NEW_WORDS.has(id)) return true;
  const parts = new Set(
    seenLines(th.lines)
      .filter(l => l.kind !== 'ask' && l.kind !== 'goal')
      .flatMap(l => [...partsOf(l.text)])
  );
  return Object.entries(by).every(([b, said]) => {
    if (T[id].blanks[b]?.[0] !== 'copy' || WORKED_OUT.has(b)) return true;
    const w = low(said);
    return parts.has(w) || parts.has(w.replace(/^(is|are) (not )?/, ''));
  });
}
/* What a happening changes: a place on the board, and what stands there from then on. */
const CHANGES = [
  [/^(.+?) gave (.+?) to (.+)$/, m => ['who has ' + m[2], m[3]]],
  [/^(.+?) (?:picked up|grabbed|took) (.+)$/, m => ['who has ' + m[2], m[1]]],
  [/^(.+?) (?:put down|dropped) (.+)$/, m => ['who has ' + m[2], 'nobody']],
  [/^(.+?) (?:(?:went|moved|walked|travelled|journeyed)(?: back)?|was moved) to (.+)$/, m => ['where is ' + m[1], m[2]]]
];
function changeOf(text) {
  for (const [re, say] of chainsOn() ? [...ROOM_CHANGES, ...CHANGES] : CHANGES) {
    const m = re.exec(text);
    if (m) return say(m);
  }
  return null;
}
/* The board of a story. at[n] is how it stands after line n, end how it stands at the end. */
const boards = apart(() => new WeakMap());
const boardOf = p =>
  keep(boards(), p, () => {
    const at = [];
    let end = {};
    for (const l of seenLines(startThread(p).lines)) {
      const c = l.kind === 'ask' ? null : changeOf(l.text);
      if (c) end = { ...end, [c[0]]: { is: c[1], since: l.n } };
      at[l.n] = end;
    }
    return { at, end };
  });
/* The story line that a line of the thread tells of: itself, or the newest one it came from. */
const toldAt = (th, n) => {
  if (n <= th.puzzle.story.length) return n;
  const l = th.lines[n - 1];
  const from = l.from ?? l.fillers.map(f => f.line);
  return Math.max(0, ...from.filter(m => m && m < n).map(m => toldAt(th, m)));
};
/* The lines as a step may know them: when each happened, and "Max has the ball" also as "Max picked up the ball". */
function inOtherWords(th, lines) {
  const out = lines.map((l, i) => ({ ...l, when: toldAt(th, i + 1) }));
  for (const l of [...out]) {
    const m = th.lines[l.n - 1].template && l.kind === 'fact' && /^(\S+) has (the .+)$/.exec(l.text);
    if (m) out.push({ n: l.n, kind: 'event', text: `${m[1]} picked up ${m[2]}`, when: l.when });
  }
  return out;
}
const PAST = new Set(['event', 'answer', 'hadit', 'follows']); // these don't say how things are now
function stillSo(id, took, th) {
  if (chainsOn() && id === 'follows' && took.some(l => placeIsOver(l, th))) return false;
  if (PAST.has(id)) return true;
  const from = took.map(l => [toldAt(th, l.n), changeOf(l.text)?.[0]]).filter(([n, place]) => n && place);
  const last = Math.max(...from.map(([n]) => n));
  const { at, end } = boardOf(th.puzzle);
  const stays = id === 'stays' && !(chainsOn() && PUT_IN.test(took[0].text));
  return from.every(([n, place]) => at[last][place]?.since === n && (stays || end[place]?.since === n));
}
const offBoard = (id, by, took, th) => SET.board === 'on' && !(onCards(id, by, th) && stillSo(id, took, th));
/* The signs. Each is a plain sentence, so what the map learns reads "when ..., then ...". */
const NO_ANSWER = 'there is nothing to answer with yet';
const LEFT = {
  none: 'nothing in the story goes on from what it could answer',
  unseen: 'something that happened has not been looked at',
  more: 'the story goes on from what it could answer'
};
const ASKERS = ['who', 'where', 'which', 'what', 'why', 'how'];
const askerOf = p => ASKERS.find(w => askShape(p).includes(w)) ?? 'other';
const isPlace = (w, p) =>
  seenLines(startThread(p).lines).some(l => (cardOf(l.text).where ?? '').split(EACH).includes(w));
const sortIn = (w, p) =>
  namesIn(p).has(w)
    ? 'a name'
    : NUMBERS.includes(w) || (SET.sums === 'exact' && isNumber(w))
      ? 'a number'
      : isPlace(w, p)
        ? 'a place'
        : / (is|are) |^the \S+ \S+/.test(w)
          ? 'something that happens'
          : 'a thing';
const sortsSeen = apart(() => new WeakMap());
const sortSeen = (w, p) =>
  keepText(
    keep(sortsSeen(), p, () => new Map()),
    w,
    () => sortIn(w, p)
  );
/* What the story still holds for the line an answer would come from. */
function leftSign(th, source) {
  const left = leftToUse(th, source);
  if (!left) return LEFT.none;
  return left.template === null && left.kind === 'question' ? LEFT.unseen : LEFT.more;
}
/* Whether the board says where this itself is: "in the van", and the van is in the office. With chains, a thing that
   somebody carries is where they went. */
const goesFurther = (w, th) =>
  !!boardOf(th.puzzle).end['where is ' + w] ||
  (chainsOn() && !!boardOf(th.puzzle).end['where is ' + boardOf(th.puzzle).end['who has ' + w]?.is]) ||
  seenLines(th.lines).some(
    l => l.kind !== 'ask' && / is in /.test(l.text) && !/^if | says | or /.test(l.text) && cardOf(l.text).who === w
  );
/* answer is what the map would answer now, or null. */
function signsOf(th, answer) {
  if (!answer) return [NO_ANSWER];
  const p = th.puzzle;
  const asks = `asked ${askerOf(p)}, `;
  const w = low(answer.fillers[0].words);
  const signs = [
    `${asks}it could answer with ${sortSeen(w, p)}`,
    `${asks}and the board ${goesFurther(w, th) ? 'says' : 'does not say'} where that itself is`
  ];
  const source = th.lines[answer.from?.[0] - 1];
  if (!source) return signs;
  if (chainsOn()) signs.push(endSign(th, source.n, answer.fillers[0].words));
  aboutLines(th);
  const about = topicOf(p).every(x => source.topic.has(x));
  return [...signs, leftSign(th, source), `what it could answer is ${about ? '' : 'not '}about what was asked`];
}
