/* ---------- what the LLM is asked, and how its reply is read ----------
   The same words as in experiments/thinking/ask.mjs, which were tuned there: every fact both ways round, and three
   sentences at a time. The names in the examples are in none of the stories. */
const READ_MOST = 400;
const TELL = `You read a story and write down how the people, things and places in it stand to each other.
- One fact on each line, as: Meera's husband is Tomas, and on the same line the same fact turned round: Tomas's wife is Meera.
- Use the shortest plain word: mother, not mom; son, not little boy.
- Always write names, never he, she or his. Find out from the story who is meant.
- Write only what the story says, each fact once. Leave out what is no such fact.`;
const EXAMPLES = [
  [
    'Priya drove her dad, Rohan, to the airport. Rohan called his wife Anjali when he landed. Anjali was cooking with Dev, who is her favorite nephew.',
    [
      ['Priya', 'father', 'Rohan', 'daughter'],
      ['Rohan', 'wife', 'Anjali', 'husband'],
      ['Anjali', 'nephew', 'Dev', 'aunt']
    ]
  ],
  [
    'Zofia visited her brothers Marek and Jonas at school.',
    [
      ['Zofia', 'brother', 'Marek', 'sister'],
      ['Zofia', 'brother', 'Jonas', 'sister']
    ]
  ],
  [
    "Olga's grandson Pavel won a prize. He thanked his sister. Her name is Vera. Igor, Vera's husband, took them all out to eat.",
    [
      ['Olga', 'grandson', 'Pavel', 'grandmother'],
      ['Pavel', 'sister', 'Vera', 'brother'],
      ['Vera', 'husband', 'Igor', 'wife']
    ]
  ],
  [
    "Kwame went fishing with his son. The son, Kofi, caught nothing. Kwame and his brother Yaw laughed about it. Kofi's sister Esi and her uncle Yaw had to cook something else.",
    [
      ['Kwame', 'son', 'Kofi', 'father'],
      ['Kwame', 'brother', 'Yaw', 'brother'],
      ['Kofi', 'sister', 'Esi', 'brother'],
      ['Esi', 'uncle', 'Yaw', 'niece']
    ]
  ]
];
const bothWays = ([a, w, b, v]) => `${a}'s ${w} is ${b}; ${b}'s ${v} is ${a}`;
/* With `before`, only the next part of a story is read, and what came before is there to know who is meant. */
const readRequest = (part, before) => [
  { role: 'system', content: TELL },
  ...EXAMPLES.flatMap(([story, facts]) => [
    { role: 'user', content: story },
    { role: 'assistant', content: facts.map(bothWays).join('\n') }
  ]),
  {
    role: 'user',
    content: before
      ? `The story so far, only to know who is meant:\n${before}\n\nWrite the facts of this next part only:\n${part}`
      : part
  }
];
/* "Leila's brother is Omar" as [Omar, brother, Leila]. */
function factsOf(text) {
  const seen = new Set();
  return text
    .split(/\n|; /)
    .map(l => /^(.+?)'s (.+?) is (.+?)\.?$/.exec(l.trim()))
    .filter(m => m && m[1] !== m[3] && m[2].split(' ').length < 4 && m[3].split(' ').length < 4)
    .map(m => [m[3], m[2].toLowerCase(), m[1]])
    .filter(f => !seen.has(f.join('|')) && seen.add(f.join('|')));
}
/* Whoever a fact is about has to stand in the story: "someone" is dropped, and a slip of the pen ("Michael" for "Micheal")
   is put right. */
function known(facts, story) {
  const names = [...new Set(story.match(/[A-Z][A-Za-z]+/g) ?? [])];
  const near = w => names.find(n => Math.abs(n.length - w.length) < 2 && slipsOfPen(n, w) <= 2);
  const find = w =>
    !/^[A-Z]/.test(w) // "his son"
      ? null
      : new RegExp(`\\b${w.replace(/[^\w ]/g, '.')}\\b`).test(story)
        ? w
        : /^[A-Z]\w{4,}$/.test(w)
          ? near(w)
          : null;
  const good = facts.map(([a, w, b]) => [find(a), w, find(b)]).filter(([a, , b]) => a && b && a !== b);
  return [...new Map(good.map(f => [f.join('|'), f])).values()];
}
function slipsOfPen(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0)));
    row = next;
  }
  return row.at(-1);
}
/* A few sentences at a time, each part with what came before it. */
function pieces(story, size = 3) {
  const all = story.match(/[^.!?]+[.!?]*["')]*\s*/g) ?? [story];
  const out = [];
  for (let i = 0; i < all.length; i += size)
    out.push([
      all
        .slice(i, i + size)
        .join('')
        .trim(),
      all.slice(0, i).join('').trim()
    ]);
  return out;
}
