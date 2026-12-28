/* ----- the puzzles, what the LLM alone is told, and the judge ----- */
/* Every story line is handed to the map as a fact, the way the page's own stories from bAbI are. The step that states
   the answer needs a fact, so a story of happenings alone could never be answered. */
const asPuzzle = (part, held) => (p, i) => ({
  id: `public-${part}-${i + 1}`,
  family: 'public',
  kind: p.kind,
  text: p.text,
  story: (p.story ?? p.text.split('\n')).map(s => [s, 'fact']),
  ask: p.ask,
  answer: p.answer,
  options: p.options,
  held
});
const PUBLIC_TEST = PUBLIC.test.map(asPuzzle('test', 'story'));
const PUBLIC_PRACTICE = PUBLIC.practice.map(asPuzzle('practice', false));
const OWN_SCHOOL = [...PRACTICE, ...SHORT, ...THINKING.puzzles];
const WIDE_SCHOOL = [...OWN_SCHOOL, ...PUBLIC_PRACTICE];
const PUBLIC_EACH = Math.min(...PUBLIC.kinds.map((_, k) => PUBLIC_TEST.filter(p => p.kind === k).length));
/* The first so many of each kind, kind after kind in turn, so that a test which is under way already says something
   about them all. */
const publicTests = each => {
  const kinds = PUBLIC.kinds.map((_, k) => PUBLIC_TEST.filter(p => p.kind === k).slice(0, each));
  return Array.from({ length: each }, (_, i) => kinds.map(l => l[i])).flat();
};
const WAYS = {
  answer: { most: 24, say: 'Reply with the answer only, in as few words as possible.' },
  steps: {
    most: 400,
    say: 'Work it out step by step in a few short sentences. Then end with a line that says "Answer:" and the answer in as few words as possible.'
  }
};
/* What the shape of the answer is, where the question does not say so. */
function shapeHint(p) {
  const kind = PUBLIC.kinds[p.kind];
  if (p.options) return ' The answer is one of the choices.';
  if (kind.name === 'yes, no or maybe') return ' The answer is yes, no or maybe.';
  if (kind.yesNo) return ' The answer is yes or no.';
  return kind.name === 'finding the way' ? ' The answer is two directions, such as "north, east".' : '';
}
function aloneRequest(p, way) {
  const text = p.options
    ? `${p.text}\nChoices:\n${p.options.map((o, i) => `(${'ABC'[i]}) ${o}`).join('\n')}`
    : p.text.endsWith(p.ask)
      ? p.text
      : `${p.text}\n\n${p.ask}`;
  return [{ role: 'user', content: `${text}\n\n${WAYS[way].say}${shapeHint(p)}` }];
}
/* The answer in a reply: what follows the last "Answer:", or else its last line. */
function answerIn(reply) {
  const at = reply.toLowerCase().lastIndexOf('answer:');
  const end = at < 0 ? reply.trim().split('\n').pop() : reply.slice(at + 7);
  return end.replace(/\*/g, '').trim().split('\n')[0];
}
/* The judge is the same for the map and the LLM. Right is the same answer by the page's own comparison, or a reply of at
   most eight words that holds the right answer and no other answer to that kind of puzzle. A choice may also be named by
   its letter. No answer is wrong. */
const DIGITS = 'none one two three four five six seven eight nine'.split(' ');
const inWords = s => plain(s).replace(/\b\d\b/g, d => DIGITS[d]);
const ANSWERS = PUBLIC.kinds.map((_, k) => [
  ...new Set([...PUBLIC_TEST, ...PUBLIC_PRACTICE].filter(p => p.kind === k).map(p => p.answer))
]);
function judge(p, said) {
  if (said === null || said === undefined) return false;
  const letter = p.options && /^\(?([ABC])\)?(?:[\s).:]|$)/.exec(said.trim());
  if (letter) return p.options['ABC'.indexOf(letter[1])] === p.answer;
  const has = (big, small) => (' ' + big + ' ').includes(' ' + small + ' ');
  const a = inWords(said);
  const b = inWords(p.answer);
  if (a === b) return true;
  if (!a || (a.split(' ').length > 8 && !p.options)) return false;
  const rivals = (p.options ?? ANSWERS[p.kind]).map(inWords).filter(o => o !== b && !has(b, o));
  return has(a, b) && !rivals.some(o => has(a, o));
}
