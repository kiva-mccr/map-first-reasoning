// A smaller job for the LLM: it looks at one sentence and copies out who is said to be whose family, once, the way the sentence says it.
// Turning facts round, and working out what nobody said, is left to the map. “her” and “his” are kept, because they are the only
// clue to what the first person is to the second.
const TASK = word => `You copy out of one sentence who is said to be whose family.
- One fact on each line, as: Meera and her husband Tomas.
- Copy only what this sentence says, each fact once. Never turn a fact round and never work anything out.
- ${word}
- Always write names, never he or she. The story so far is only there to find out who is meant.
- If the sentence says nothing about family, write: none.`;
const FORMS = {
  plain: TASK('Use the shortest plain word: mother, not mom; son, not little boy.'),
  copied: TASK('Copy the family word exactly as it stands in the sentence.'),
};
// The story so far, the sentence, and its facts: whose, her or his, the word, who, and the word as it stood there.
const SHOWN = [
  ['', 'Priya drove her dad, Rohan, to the airport.', [['Priya', 'her', 'father', 'Rohan', 'dad']]],
  ['Priya drove her dad, Rohan, to the airport.', 'He called his wife Anjali when he landed.', [['Rohan', 'his', 'wife', 'Anjali']]],
  ['Rohan called his wife Anjali when he landed.', 'Anjali was cooking with Dev, who is her favorite nephew.', [['Anjali', 'her', 'nephew', 'Dev']]],
  ['', 'Zofia visited her brothers Marek and Jonas at school.', [['Zofia', 'her', 'brother', 'Marek'], ['Zofia', 'her', 'brother', 'Jonas']]],
  ["Olga's grandson Pavel won a prize. He thanked his sister.", 'Her name is Vera.', [['Pavel', 'his', 'sister', 'Vera']]],
  ['Her name is Vera. She came in late.', "Igor, Vera's husband, took them all out to eat.", [['Vera', 'her', 'husband', 'Igor']]],
  ['Kwame went fishing with his son.', 'It rained all day.', []],
  ['', "Kofi's sister Esi and her uncle Yaw had to cook something else.", [['Kofi', 'his', 'sister', 'Esi'], ['Esi', 'her', 'uncle', 'Yaw']]],
];
const task = (sentence, before) => `${before ? `The story so far: ${before}\n\n` : ''}The sentence: ${sentence}`;
const line = form => ([of, mark, word, who, stood]) => `${of} and ${mark} ${form === 'copied' ? stood ?? word : word} ${who}`;
export const readPlain = (form, sentence, before = '') => [
  { role: 'system', content: FORMS[form] },
  ...SHOWN.flatMap(([b, s, facts]) => [{ role: 'user', content: task(s, b) }, { role: 'assistant', content: facts.map(line(form)).join('\n') || 'none' }]),
  { role: 'user', content: task(sentence, before) },
];

/* Facts as [who, word, whom] and marks as [whom, 'her']. */
export function plainOf(text) {
  const facts = [], marks = [];
  for (const l of text.split('\n')) {
    const m = /^(.+?) and (his|her) ([a-z -]+?) ([A-Z].*?)\.?$/.exec(l.trim());
    if (!m) continue;
    const people = m[4].split(/, and |, | and /), word = people.length > 1 ? m[3].replace(/s$/, '') : m[3];
    for (const who of people) if (/^[A-Z]\w*$/.test(who) && who !== m[1]) facts.push([who, word, m[1]]);
    marks.push([m[1], m[2]]);
  }
  return { facts, marks };
}
