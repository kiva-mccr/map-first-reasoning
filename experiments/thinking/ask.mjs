// What the LLM is asked, as a reader and when it answers alone. The names in the examples are in none of the puzzles.
const KIN = both => `You read a story and write down how the people, things and places in it stand to each other.
- One fact on each line, as: Meera's husband is Tomas${both ? `, and on the same line the same fact turned round: Tomas's wife is Meera` : ''}.
- Use the shortest plain word: mother, not mom; son, not little boy.
- Always write names, never he, she or his. Find out from the story who is meant.
- Write only what the story says, each fact once. Leave out what is no such fact.`;
const SHOWN = [
  ['Priya drove her dad, Rohan, to the airport. Rohan called his wife Anjali when he landed. Anjali was cooking with Dev, who is her favorite nephew.', [['Priya', 'father', 'Rohan', 'daughter'], ['Rohan', 'wife', 'Anjali', 'husband'], ['Anjali', 'nephew', 'Dev', 'aunt']]],
  ['Zofia visited her brothers Marek and Jonas at school.', [['Zofia', 'brother', 'Marek', 'sister'], ['Zofia', 'brother', 'Jonas', 'sister']]],
  ["Olga's grandson Pavel won a prize. He thanked his sister. Her name is Vera. Igor, Vera's husband, took them all out to eat.", [['Olga', 'grandson', 'Pavel', 'grandmother'], ['Pavel', 'sister', 'Vera', 'brother'], ['Vera', 'husband', 'Igor', 'wife']]],
  ['Kwame went fishing with his son. The son, Kofi, caught nothing. Kwame and his brother Yaw laughed about it. Kofi\'s sister Esi and her uncle Yaw had to cook something else.', [['Kwame', 'son', 'Kofi', 'father'], ['Kwame', 'brother', 'Yaw', 'brother'], ['Kofi', 'sister', 'Esi', 'brother'], ['Esi', 'uncle', 'Yaw', 'niece']]],
];
const SPACE = `You read where things are and write each sentence down in a fixed form.
- One line for each sentence, as: K is upper-left of 7; 7 is lower-right of K.
- The word is one of: left, right, above, below, upper-left, upper-right, lower-left, lower-right.
- On a clock face, 12 o'clock is above, 3 o'clock is right, 6 o'clock is below, 9 o'clock is left, and 2 o'clock is upper-right.`;
const PLACES = [
  ['The lamp hangs over the desk. A chair stands at the 9 o\'clock position of the desk.', [['lamp', 'above', 'desk', 'below'], ['chair', 'left', 'desk', 'right']]],
  ['Box 5 and box 8 are next to each other, with 8 on the left. There is a box 6, and 4 is under it and to the right.', [['8', 'left', '5', 'right'], ['4', 'lower-right', '6', 'upper-left']]],
  ['The cup is down and to the left of the jar. If the jar were the middle of a clock, the spoon would lie between 4 and 5. The plate is on the right and the fork is on the left.', [['cup', 'lower-left', 'jar', 'upper-right'], ['spoon', 'lower-right', 'jar', 'upper-left'], ['plate', 'right', 'fork', 'left']]],
];
const line = both => ([a, w, b, v]) => `${a}'s ${w} is ${b}` + (both ? `; ${b}'s ${v} is ${a}` : '');
/* With `before`, only the next part of a story is read, and what came before is there to know who is meant. */
const part = (story, before) => (before ? `The story so far, only to know who is meant:\n${before}\n\nWrite the facts of this next part only:\n${story}` : story);
export const readSpace = story => [{ role: 'system', content: SPACE }, ...PLACES.flatMap(([s, f]) => [{ role: 'user', content: s }, { role: 'assistant', content: f.map(([a, w, b, v]) => `${a} is ${w} of ${b}; ${b} is ${v} of ${a}`).join('\n') }]), { role: 'user', content: story }];
export const spaceFactsOf = text => [...new Map(text.split(/\n|; /).map(l => /^(?:the )?(\S+) is (\S+) of (?:the )?(\S+?)\.?$/i.exec(l.trim())).filter(m => m && m[1] !== m[3]).map(m => [m[1], m[2], m[3]]).map(f => [f.join('|'), f])).values()];
export const read = (story, both, before = '') => [{ role: 'system', content: KIN(both) }, ...SHOWN.flatMap(([s, f]) => [{ role: 'user', content: s }, { role: 'assistant', content: f.map(line(both)).join('\n') }]), { role: 'user', content: part(story, before) }];
/* A fact is [who, word, whom]: “whom's word is who”. */
export const factsOf = text => { const seen = new Set(); return text.split(/\n|; /).map(l => /^(.+?)'s (.+?) is (.+?)\.?$/.exec(l.trim())).filter(m => m && m[1] !== m[3] && m[2].split(' ').length < 4 && m[3].split(' ').length < 4).map(m => [m[3], m[2].toLowerCase(), m[1]]).filter(f => !seen.has(f.join('|')) && seen.add(f.join('|'))); };

const task = (words, form) => `Read the story and answer the question. The answer is one of these words: ${words.join(', ')}.\n${form}`;
/* The question says which way round it is meant, because the LLM often answered the other way round. */
const shown = p => `${p.story}\n${p.question} ${p.ask[0]} is the ___ of ${p.ask[1]}.`;
/* steps: think in a few sentences. careful: first write down who is what to whom, then go along from one to the next. */
const WAYS = {
  steps: 'Think step by step in a few short sentences, then end with "Answer: " and the word.',
  careful: 'First list who is related to whom, one line each. Then start at the last name in the question and go along those lines, one person at a time, saying at each step what that person is to the first. End with "Answer: " and the word.',
};
export const alone = (p, words, examples, steps) => [
  { role: 'system', content: task(words, steps ? WAYS[steps] ?? WAYS.steps : 'Reply with the word only.') + (steps && examples.length ? `\n\nSolved examples:\n\n${examples.map(e => `${shown(e)}\nAnswer: ${e.answer}`).join('\n\n')}` : '') },
  ...(steps ? [] : examples.flatMap(e => [{ role: 'user', content: shown(e) }, { role: 'assistant', content: e.answer }])),
  { role: 'user', content: shown(p) }];
/* Whoever a fact is about has to stand in the story: “someone” is dropped, and a slip of the pen (“Michael” for “Micheal”) is put right. */
export function known(facts, story) {
  const names = [...new Set(story.match(/[A-Z][A-Za-z]+/g) ?? [])], near = w => names.find(n => Math.abs(n.length - w.length) < 2 && slips(n, w) <= 2);
  const find = w => (new RegExp(`\\b${w.replace(/[^\w ]/g, '.')}\\b`).test(story) ? w : /^[A-Z]\w{4,}$/.test(w) ? near(w) : null);
  return [...new Map(facts.map(([a, w, b]) => [find(a), w, find(b)]).filter(([a, , b]) => a && b && a !== b).map(f => [f.join('|'), f])).values()];
}
function slips(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) row = row.reduce((out, _, j) => [...out, j ? Math.min(out[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])) : i], []);
  return row.at(-1);
}
