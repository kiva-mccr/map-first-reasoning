// Repairs of the text before the LLM reads it, by code alone. The puzzle set glues its pieces together carelessly.
const PEOPLE = 'mother father son daughter brother sister aunt uncle niece nephew husband wife grandmother grandfather grandson granddaughter mom dad grandma grandpa grandad granddad sibling siblings child children kid kids parent parents spouse'.split(' ');
const GOES_ON = new Set([...PEOPLE, ...PEOPLE.map(w => w + 's'), ...'and or but so that who when while if because as than with without to for of from by at in on about after before like named called name is was are were the a an his her their my then since until though although where how whether not'.split(' ')]);
const DOES = /^(is|was|has|had|and|went|took|loves?|likes?|asked|called|gave|got|bought|wanted|can|could|will|would|did|does|just|who|[a-z]+ed|[a-z]+ing)$/;
/* Words with a capital that also stand inside a sentence, or stand there more than once: who a story is about, as far as code can see. */
export function namesIn(story) {
  const out = new Map();
  for (const m of story.matchAll(/(^|[.!?]["')]*\s+|\s|^["'(])([A-Z][a-z]+)/g)) {
    const start = m[1] === '' || /[.!?]/.test(m[1]);
    out.set(m[2], (out.get(m[2]) ?? 0) + (start ? 1 : 2));
  }
  const NOT = /^(He|She|His|Her|They|Their|The|It|When|But|And|So|After|One|Afterwards|Then|Both|This|That|As|In|On|At|If|We|My|Sometimes|Asia|House|Christmas|Mothers?|Fathers?|Day|Monday|Tuesday|Wednesday|Thursday|Friday|Saturdays?|Sundays?|Aunt|Uncle|Grandma|Grandpa|Mom|Dad|Mother|Father|I)$/;
  return [...out].filter(([w, n]) => n > 1 && !NOT.test(w)).map(([w]) => w);
}
export function tidy(story) {
  const text = story.replace(/´/g, "'").replace(/ n't\b/g, "n't").replace(/\b([A-Z][a-z]+) '(?=[a-z]{2,})/g, "$1's ").replace(/  +/g, ' ');
  const names = new Set(namesIn(text)), words = text.split(' ');
  const bare = w => w?.replace(/('s|')?[,.!?;:]*$/, '');
  return words.map((w, i) => {
    const next = words[i + 1], after = words[i + 2];
    if (!next || /[.,!?;:"]$/.test(w) || !names.has(bare(next))) return w;
    const owner = /'s?$/.test(next), goes = owner || DOES.test(after ?? '') || /,$/.test(next);
    if (!goes) return w;
    // A name straight after a name, or after “House”, or after a plain word that no name can follow.
    if (names.has(w) || w === 'House' || w === 'Asia') return w + '.';
    return /^[a-z]{2,}$/.test(w) && !GOES_ON.has(w) && !/(ed|ing|ly|[^s]s)$/.test(w) && !DOES.test(w) ? w + '.' : w;
  }).join(' ');
}
