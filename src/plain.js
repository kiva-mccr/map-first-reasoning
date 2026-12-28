/* ===== The thread in plain words =====
   Each kind of step has one fixed wording for its blanks. Nothing is judged or mended here, so a wrong or garbled
   thought still reads as one. A step that is not listed is shown in its own words. */
const PLAIN = {
  event: 'It notices that [X] [did] [Y].',
  goal: 'The question is: [thing]?',
  split: '[problem] splits into two smaller questions: [part 1], and [part 2].',
  need: 'To work out [goal], it first needs to know [need].',
  runs: '[X] chases [Y], so [Y] runs away.',
  catches: '[X] chases [Y], so [X] catches [Y].',
  follows: '[fact 1], and [fact 2]. So [new fact].',
  check: 'What if it isn’t true that [claim]? Then [result].',
  answer: 'So its answer is [thing].',
  stays: '[X] put [thing] down in [place], so [thing] is in [place].',
  because: '[result], and the reason is that [cause].',
  ruleout: 'That rules out [one]. So [what is left].',
  liar: '[who] lies, so this isn’t true: [claim].',
  trust: '[who] says so. So [claim].',
  belongs: 'Every [kind] [trait]. [X] is one, so [X] [trait].',
  adds: '[number] plus [more] makes [total].',
  takes: '[number] minus [less] leaves [total].'
};
/* A narrower copy of a step (base) has one blank already filled (lock). */
const kindOf = t => t.base ?? t.id;
const plainWords = t => (PLAIN[kindOf(t)] ? PLAIN[kindOf(t)].replaceAll(`[${t.lock?.[0]}]`, t.lock?.[1]) : t.text);
const NOT_NAMES = /^(the|then|if|every|there|that|nobody|when|since|a|an)$/i;
const asSaid = s =>
  s
    .toLowerCase()
    .replace(/[.?]$/, '')
    .replace(/^then /, '');
/* Filled blanks lose their capitals. Names get theirs back from the story: a capital inside a sentence, or an opening
   word that is not an ordinary one. */
function namesIn(story) {
  const names = new Set();
  const ordinary = new Set(story.flatMap(s => s.split(/\W+/).slice(1)).filter(w => /^[a-z]/.test(w)));
  for (const s of story)
    s.split(/\W+/).forEach((w, i) => {
      if (!/^[A-Z][a-z]/.test(w) || NOT_NAMES.test(w)) return;
      // "Wolves are afraid of cats."
      if (i === 0 && (ordinary.has(w.toLowerCase()) || /^\w+s (are|have)\b/.test(s))) return;
      names.add(w);
    });
  return names;
}
const withNames = (s, names) => {
  for (const n of names) s = s.replace(new RegExp(`\\b${n}\\b`, 'gi'), n);
  return s;
};
/* t: the step. by: the words in each blank. story: the sentences the puzzle gave. */
function plainLine(t, by, story) {
  const low = Object.fromEntries(
    Object.entries({ ...by, ...(t.lock && { [t.lock[0]]: t.lock[1] }) }).map(([k, v]) => [k, v.toLowerCase()])
  );
  let text = plainWords(t);
  if (kindOf(t) === 'event') {
    const said = `${low.X} ${low.did} ${low.Y}`;
    if (!story.some(l => asSaid(l) === said)) text = `It picks out the words “${said}”.`;
  }
  // facts with commas of their own read better apart
  if (kindOf(t) === 'follows' && /,/.test(low['fact 1'] + low['fact 2'])) text = '[fact 1]. [fact 2]. So [new fact].';
  const s = text.replace(/\[([^\]]+)\]/g, (whole, b) => low[b] ?? whole);
  return withNames(s, namesIn(story)).replace(/(^|[.?] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
}
