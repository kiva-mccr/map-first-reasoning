/* ---------- careful reading ----------
   Three repairs around the LLM's reading, tried in experiments/thinking/BETTER.md: code mends broken text, a place that
   looks misread is read again by itself, and a fact about two people who never stand close together is dropped. Nothing in
   here thinks with the facts, so any setup can use it: readCarefully needs a story, a way to ask, and what solved questions told. */
const PERSON =
  'mother father son daughter brother sister aunt uncle niece nephew husband wife grandmother grandfather grandson granddaughter mom dad grandma grandpa grandad granddad sibling siblings child children kid kids parent parents spouse'.split(
    ' '
  );
// words a name can follow in the middle of a sentence
const GOES_ON = new Set([
  ...PERSON,
  ...PERSON.map(w => w + 's'),
  ...'and or but so that who when while if because as than with without to for of from by at in on about after before like named called name is was are were the a an his her their my then since until though although where how whether not'.split(
    ' '
  )
]);
const DOES =
  /^(is|was|has|had|and|went|took|loves?|likes?|asked|called|gave|got|bought|wanted|can|could|will|would|did|does|just|who|[a-z]+ed|[a-z]+ing)$/;
const NO_NAME =
  /^(He|She|His|Her|They|Their|The|It|When|But|And|So|After|One|Afterwards|Then|Both|This|That|As|In|On|At|If|We|My|Nobody|Sometimes|Asia|House|Christmas|Mothers?|Fathers?|Day|Monday|Tuesday|Wednesday|Thursday|Friday|Saturdays?|Sundays?|Aunt|Uncle|Grandma|Grandpa|Mom|Dad|Mother|Father|I)$/;
const HE_OR_SHE = /\b(he|she|his|her|him|hers|they|their|them)\b/i;
const sentencesOf = story => pieces(story, 1).map(([now]) => now);
const names = (s, who) => new RegExp(`\\b${who.replace(/\W/g, '.')}\\b`).test(s);

/* Who a story is about, as far as code can see: words with a capital inside a sentence, or that come back. With `bold`,
   also those that only start a sentence, unless a comma follows ("Unfortunately, ..."). */
function namesIn(story, bold) {
  const seen = new Map();
  for (const m of story.matchAll(/(^|[.!?]["')]*\s+|\s|^["'(])([A-Z][a-z]+)(,?)/g)) {
    const first = m[1] === '' || /[.!?]/.test(m[1]);
    seen.set(m[2], (seen.get(m[2]) ?? 0) + (first && !(bold && !m[3]) ? 1 : 2));
  }
  return [...seen].filter(([w, n]) => n > 1 && !NO_NAME.test(w)).map(([w]) => w);
}
/* Puts back a full stop between two sentences that run together, and mends words such as "Mary 'daughter". */
function mend(story) {
  const whole = story
    .replace(/´/g, "'")
    .replace(/ n't\b/g, "n't")
    .replace(/\b([A-Z][a-z]+) '(?=[a-z]{2,})/g, "$1's ")
    .replace(/  +/g, ' ');
  const people = new Set(namesIn(whole));
  const words = whole.split(' ');
  return words
    .map((w, i) => {
      const next = words[i + 1];
      if (!next || /[.,!?;:"]$/.test(w) || !people.has(next.replace(/('s|')?[,.!?;:]*$/, ''))) return w;
      if (!/('s?|,)$/.test(next) && !DOES.test(words[i + 2] ?? '')) return w;
      if (people.has(w) || w === 'House' || w === 'Asia') return w + '.';
      const ends = /^[a-z]{2,}$/.test(w) && !GOES_ON.has(w) && !/(ed|ing|ly|[^s]s)$/.test(w) && !DOES.test(w);
      return ends ? w + '.' : w;
    })
    .join(' ');
}

/* What solved questions tell about facts, without anyone telling it what the words mean. fit: two words stand on the two
   ends of one fact often enough, such as husband and wife. knows: the word has been an answer, which "friend" never is. A
   word it has hardly seen, or a map that has hardly begun, says nothing yet. */
const ENOUGH = 5;
function toldBy(solved) {
  const both = new Map();
  const alone = new Map();
  const answers = new Set(solved.map(p => p.answer));
  const more = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const { facts } of solved) {
    const back = new Map(facts.map(([a, w, b]) => [a + '|' + b, w]));
    for (const [a, w, b] of facts) {
      const v = back.get(b + '|' + a);
      if (!v) continue;
      more(both, w + '|' + v);
      more(alone, w);
    }
  }
  return {
    fit: (w, v) => (alone.get(w) ?? 0) < ENOUGH || (both.get(w + '|' + v) ?? 0) / (alone.get(w) + 1) >= 0.1,
    knows: w => solved.length < 100 || answers.has(w)
  };
}

/* The sentences of a story, who each names, and where two belong together: one names a single person and says he or she, as
   in "It was for her niece, and Flora kept it". A link is the number of the first of the two. */
function laidOut(story, facts) {
  const all = sentencesOf(story);
  const people = [...new Set([...namesIn(story, true), ...facts.flatMap(f => [f[0], f[2]])])].filter(n =>
    /^[A-Z]\w+$/.test(n)
  );
  const here = all.map(s => people.filter(n => names(s, n)));
  const links = new Set();
  all.forEach((s, i) => {
    if (here[i].length !== 1 || !HE_OR_SHE.test(s)) return;
    const starts = /^(he|she|it|his|her|they|their)\b/i.test(s);
    const back = i > 0 && (starts || here[i - 1].includes(here[i][0]));
    if (back) links.add(i - 1);
    // "Bruno is proud of his daughter. Nadia has won": whoever is meant comes next
    const next = here[i + 1]?.length === 1 && here[i + 1][0] !== here[i][0] && !HE_OR_SHE.test(all[i + 1]);
    if (i + 1 < all.length && (!back || (!starts && next))) links.add(i);
  });
  return { all, here, links: [...links] };
}
/* The places of a story that look misread: a sentence whose people are in two facts that don't go together, or that leaves
   someone out of every fact there. Two sentences that belong together are looked at as one. */
function suspects(story, facts, told) {
  const { all, here, links } = laidOut(story, facts);
  const said = new Map();
  for (const [a, w, b] of facts) said.set(a + '|' + b, [...(said.get(a + '|' + b) ?? []), w]);
  const odd = ([a, w, b]) =>
    said.get(a + '|' + b).length > 1 || (said.get(b + '|' + a) ?? []).some(v => !told.fit(w, v));
  const factsOn = who => facts.filter(f => who.includes(f[0]) && who.includes(f[2]));
  const leavesOut = (who, list) => who.length > 1 && who.some(n => !list.some(f => f[0] === n || f[2] === n));
  const places = new Map(); // where it starts: how many sentences
  const linked = new Set();
  for (const at of links) {
    linked.add(at).add(at + 1);
    const who = [...new Set([...here[at], ...here[at + 1]])];
    const list = factsOn(who);
    if (
      list.some(odd) ||
      leavesOut(
        who,
        list.filter(f => told.knows(f[1]))
      )
    )
      places.set(at, 2);
  }
  all.forEach((s, i) => {
    if (linked.has(i) && (places.get(i) === 2 || places.get(i - 1) === 2)) return;
    const list = factsOn(here[i]);
    if ((here[i].length > 1 && list.some(odd)) || leavesOut(here[i], list)) places.set(i, 1);
  });
  return [...places].sort((a, b) => a[0] - b[0]).map(([at, n]) => all.slice(at, at + n).join(' '));
}
/* What the second reading of a place says replaces what the first said about the same people. */
const putRight = (facts, place, again) =>
  again.length ? [...facts.filter(f => !(names(place, f[0]) && names(place, f[2]))), ...again] : facts;
/* Keeps a fact only if its two people share a sentence, or two that belong together. */
function closeBy(story, facts) {
  const { all, links } = laidOut(story, facts);
  const places = [...all, ...links.map(at => all[at] + ' ' + all[at + 1])];
  return facts.filter(([a, , b]) => places.some(s => names(s, a) && names(s, b)));
}
/* ask(part, before) gives the LLM's reply to one request. */
async function readCarefully(story, ask, told) {
  const text = mend(story);
  const first = await Promise.all(pieces(text).map(([part, before], i) => ask(part, before, i)));
  let facts = known(factsOf(first.join('\n')), text);
  const places = suspects(text, facts, told);
  const again = await Promise.all(places.map(place => ask(place, '')));
  places.forEach((place, i) => (facts = putRight(facts, place, known(factsOf(again[i]), place))));
  facts = closeBy(text, facts);
  return { facts: [...new Map(facts.map(f => [f.join('|'), f])).values()], again: places.length };
}
