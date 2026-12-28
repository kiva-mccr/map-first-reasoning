/* What the page shows of the board. No rule reads this. Unlike the board above, which reads the story at once, it fills
   as the map notices what happened, and holds what the map worked out too. */
const IS_NOW = [
  [/^((?:the )?\S+(?: \S+)?) is in (the .+)$/, m => ['where is ' + m[1], m[2]]],
  [/^(\S+) has (the .+)$/, m => ['who has ' + m[2], m[1]]]
];
const HEDGED = /^if |^it is | says | or | and | than | not /; // no plain word on how things are
function nowSays(text) {
  if (HEDGED.test(text)) return null;
  for (const [re, say] of IS_NOW) {
    const m = re.exec(text);
    if (m) return say(m);
  }
  return null;
}
const inFull = (place, is) =>
  place.startsWith('who has ') ? `${is} has ${place.slice(8)}` : `${place.slice(9)} is in ${is}`;
const withNames = (text, p) => low(text).replace(/[a-z]+/g, w => (namesIn(p).has(w) ? cap(w) : w));
/* The facts that stand now, the newest first: what each says, the line it came from and the line that put it there. */
function factsOf(th) {
  const now = new Map();
  /* A thing goes along with whoever has it, so where it was is no longer known. */
  const forget = (thing, when) => {
    const place = 'where is ' + thing;
    if (now.get(place)?.when < when) now.delete(place);
  };
  for (const l of seenLines(th.lines)) {
    if (l.kind !== 'event' && l.kind !== 'fact') continue;
    const c = l.kind === 'event' ? changeOf(l.text) : nowSays(l.text);
    if (!c) continue;
    const [place, is] = c;
    const when = toldAt(th, l.n);
    const was = now.get(place);
    if (was && (was.when > when || was.is === is)) continue;
    if (l.kind === 'event') {
      if (place.startsWith('who has ')) forget(place.slice(8), when);
      else for (const [p, f] of now) if (p.startsWith('who has ') && f.is === place.slice(9)) forget(p.slice(8), when);
    }
    now.delete(place); // so that it goes last
    now.set(place, { is, when, line: l.kind === 'event' ? when : l.n, at: l.n });
  }
  return [...now]
    .map(([place, { is, line, at }]) => ({ says: cap(withNames(inFull(place, is), th.puzzle)), line, at }))
    .reverse();
}
/* What the map sees when it looks for its next step, in one sentence. goesOn is null if there is nothing to answer. */
function outlook(map, th) {
  if (th.done) return { says: th.answer === null ? 'It found no answer.' : 'It has answered.', goesOn: null };
  const answer = recall(memoryOf(map), T.answer, th);
  if (!answer) return { says: 'Nothing to answer with yet.', goesOn: null };
  const could = `It could answer “${withNames(answer.fillers[0].words, th.puzzle)}”`;
  const signs = signsOf(th, answer);
  if (signs.includes(LEFT.more)) return { says: `${could}, but the story goes on from there.`, goesOn: true };
  if (signs.includes(LEFT.unseen)) return { says: `${could}, but not all that happened is noticed yet.`, goesOn: true };
  return { says: `${could}.${signs.includes(LEFT.none) ? ' Nothing goes on from there.' : ''}`, goesOn: false };
}
