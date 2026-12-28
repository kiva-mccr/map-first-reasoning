/* ===== "Nothing left in the story changes [claim]" =====
   One more step, used only while SET.unused is 'on'. It is offered only when a simple rule on the words of the lines
   says it is true: no line of the story is left that goes on from the claim. The rule reads no puzzle table and asks no
   model. The step stays out of TEMPLATES and of a new map's links, so with the switch off nothing differs. Its links
   appear in a map the first time it is possible. */
const LAST_CHECK = {
  id: 'settled',
  name: 'Nothing left',
  text: 'Nothing left in the story changes [claim].',
  version: 1,
  kind: 'method',
  status: 'taught',
  needs: ['question', 'fact'],
  triggers: [],
  makes: 'note',
  blanks: { claim: ['whole', 'fact'] }
};
T[LAST_CHECK.id] = LAST_CHECK;
/* What a claim ends on: the last thing it says, without "the". "so the key is in the hall" ends on "hall". */
const conclusion = c =>
  bare(c.sentence)
    .replace(
      /^(From .* it follows that |The event is: |Every .*, so |Since [^,]*, |.* because |.*, so (now )?(it is not true that )?)/,
      ''
    )
    .replace(/ before that$/, '')
    .toLowerCase();
const endOf = s =>
  s
    .split(/ (?:is in|is not in|is a|is|has|had|than|to) /)
    .pop()
    .replace(/^(the|a|an) /, '');
/* The first line that is still to be used after claim c, or null. */
function leftToUse(th, c) {
  const L = th.lines;
  const used = new Set();
  const walk = n => {
    if (n == null || used.has(n)) return;
    used.add(n);
    L[n - 1].fillers.forEach(f => walk(f.line));
  };
  walk(c.n);
  if (/^That rules out /.test(c.sentence))
    L.forEach(l => {
      if (!l.template && / or /.test(l.sentence)) used.add(l.n);
    }); // the list it picked from is spent
  const has = (line, p) =>
    (
      ' ' +
      bare(line.sentence)
        .toLowerCase()
        .replace(/[^a-z ]/g, ' ') +
      ' '
    ).includes(' ' + p + ' ');
  const say = conclusion(c);
  const end = endOf(say);
  const ends = / than /.test(say) ? [end, say.split(' ')[0]] : [end];
  const given = L.filter(l => !l.template && !l.asks);
  const events = L.filter(l => l.template === 'event');
  const named = new Set(events.flatMap(l => l.fillers.map(f => f.line)));
  const news = given.find(l => l.kind === 'question' && !named.has(l.n));
  if (news) return news; // something that happened has not been looked at
  if (/ (makes|leaves) /.test(c.sentence)) {
    const e = events.find(l => !used.has(l.n));
    if (e) return e;
  } // a sum has not taken in every change
  else if (!/ put down /.test(c.sentence)) {
    const last = Math.max(0, ...events.filter(l => used.has(l.n)).map(l => l.n));
    const who = c.fillers.map(f => lower(f.words)).filter(w => !/ /.test(w));
    const e = events.find(l => !used.has(l.n) && l.n > last && [...who, end].some(w => has(l, w)));
    if (e) return e; // something happened later to the same one
  }
  const told = [...used].map(n => wholeLine(L[n - 1]));
  return (
    given.find(l => l.kind === 'fact' && !used.has(l.n) && !told.includes(wholeLine(l)) && ends.some(p => has(l, p))) ??
    null
  ); // a fact goes on from where the claim ends
}
const ASIDES = new Set(['goal', 'split', 'need', LAST_CHECK.id]);
function lastCheck(th) {
  const c = [...th.lines].reverse().find(l => l.template && !ASIDES.has(l.base ?? l.template));
  if (!c || c.kind !== 'fact') return null;
  const label = LAST_CHECK.id + ':' + c.n;
  if (th.lines.some(l => l.label === label)) return null;
  const claim = wholeLine({ sentence: conclusion(c) });
  if (/ or /.test(claim) || leftToUse(th, c)) return null;
  const fillers = [
    { blank: 'claim', words: claim.replace(/\b[a-z]+\b/g, w => (namesOf(th.puzzle).has(w) ? cap(w) : w)), line: c.n }
  ];
  return {
    label,
    fillers,
    from: [c.n],
    reach: c.n,
    base: LAST_CHECK.id,
    swaps: [],
    sentence: wording(LAST_CHECK, fillers)
  };
}
const namesMet = new WeakMap();
const namesOf = p =>
  keep(
    namesMet,
    p,
    () =>
      new Set(
        p.story
          .flatMap(([s]) => s.replace(/^(The|If|Every|Then|A|An|To) /, '').match(/\b[A-Z][a-z]+/g) ?? [])
          .map(lower)
      )
  );
