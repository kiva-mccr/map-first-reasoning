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
/* What the map noticed or worked out, in that order. A story line that says again what an earlier one said can't be
   noticed twice, so it counts as noticed once everything before it was. */
function heard(th) {
  const lines = seenLines(th.lines);
  const out = lines
    .filter(l => l.kind === 'event' || l.kind === 'fact')
    .map(l => ({ kind: l.kind, text: l.text, when: toldAt(th, l.n), at: l.n }));
  const told = lines.filter(l => l.kind === 'told');
  told.forEach((l, i) => {
    const before = told.slice(0, i);
    if (!before.some(x => x.text === l.text)) return;
    const seen = before.map(x => out.find(e => e.kind === 'event' && e.text === x.text)?.at);
    if (seen.every(Boolean)) out.push({ kind: 'event', text: l.text, when: l.n, at: Math.max(...seen) });
  });
  return out.sort((a, b) => a.at - b.at || a.when - b.when);
}
/* The facts that stand now, the newest first: what each says, the line it came from and the line that put it there. */
function factsOf(th) {
  const now = new Map();
  const [HAS, WHERE] = ['who has ', 'where is '];
  /* A thing goes along with whoever has it, so where it was is no longer known. */
  const forget = (thing, when) => {
    if (now.get(WHERE + thing)?.when < when) now.delete(WHERE + thing);
  };
  const outdated = (thing, when) => {
    const holder = now.get(HAS + thing);
    return holder && (holder.when > when || now.get(WHERE + holder.is)?.when > when);
  };
  for (const { kind, text, when, at } of heard(th)) {
    const event = kind === 'event';
    const c = event ? changeOf(text) : nowSays(text);
    if (!c) {
      /* Something happened in words no card knows, so nothing about who or what it names is sure any more. */
      if (event && !Object.keys(cardOf(text)).length)
        for (const [place, f] of now)
          if (f.when < when && [place.replace(/^(who has|where is) /, ''), f.is].some(w => within(w, text)))
            now.delete(place);
      continue;
    }
    const [place, is] = c;
    const was = now.get(place);
    if (was && (was.when > when || was.is === is)) continue;
    if (!event && place.startsWith(WHERE) && outdated(place.slice(WHERE.length), when)) continue;
    if (event) {
      if (place.startsWith(HAS)) forget(place.slice(HAS.length), when);
      else {
        for (const [p, f] of now)
          if (p.startsWith(HAS) && f.is === place.slice(WHERE.length)) forget(p.slice(HAS.length), when);
        if (PUT_IN.test(text)) now.delete(HAS + place.slice(WHERE.length)); // nobody has what was put somewhere
      }
    }
    now.delete(place); // so that it goes last
    now.set(place, { is, when, line: event ? when : at, at });
  }
  return [...now]
    .map(([place, { is, line, at }]) => ({ says: cap(withNames(inFull(place, is), th.puzzle)), line, at }))
    .reverse();
}
/* What the map sees when it looks for its next step, in one sentence. goesOn is null if there is nothing to answer. */
function outlook(map, th) {
  if (th.done) return { says: th.answer === null ? 'It found no answer.' : 'It has answered.', goesOn: null };
  const mem = memoryOf(map);
  seeEnds(map, th);
  const answer = recall(mem, T.answer, th);
  if (!answer) return { says: 'Nothing to answer with yet.', goesOn: null };
  const could = `It could answer “${withNames(answer.fillers[0].words, th.puzzle)}”`;
  const signs = signsOf(th, answer);
  if (signs.includes(LEFT.more)) return { says: `${could}, but the story goes on from there.`, goesOn: true };
  if (signs.includes(LEFT.unseen)) return { says: `${could}, but not all that happened is noticed yet.`, goesOn: true };
  return { says: `${could}.${signs.includes(LEFT.none) ? ' Nothing goes on from there.' : ''}`, goesOn: false };
}
