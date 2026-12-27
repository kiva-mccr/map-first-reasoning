// Six more kinds of puzzle, for six more ways of thinking. node more-puzzles.mjs writes more-held.json, for scoring only, before any lesson about them exists.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { BOXES, PEOPLE, ROLES, ROOMS, STATES, THINGS, is, make, or, when } from './puzzles.mjs';
const FOODS = ['the soup', 'the fish', 'the bread', 'the cheese', 'the salad', 'the cake', 'the rice', 'the stew'];
const place = (t, more) => [`Where is ${t}?`, `Which place holds ${t}?`, `Where can you find ${t}?`, `Where would you look for ${t}?`, more ?? `In what place is ${t}?`];
const culprit = ['What is the cause?', 'What made them sick?', 'Which food did it?', 'What should nobody eat?', 'Which food was bad?'];
export const MAKE = {
  difference: ['What makes the difference', (i, { pick }) => {        // who ate it and is well clears it
    const n = i % 3 === 2 ? 3 : 2, food = pick(FOODS, n), [yes, ...no] = pick(food, n), who = pick(PEOPLE, n + 1);
    const facts = [`The cause is ${or(food)}`, ...no.flatMap((f, k) => [`${who[k]} ate ${f}`, `${who[k]} is not sick`]), `${who[n]} ate ${yes}`, `${who[n]} is sick`, ...(i % 3 === 1 ? [`${who[n]} ate ${no[0]}`] : [])];
    return { facts: pick(facts, facts.length), answer: yes, ways: culprit };
  }],
  agreement: ['What they have in common', (i, { pick }) => {          // the one thing all who are sick ate
    const [yes, x, y] = pick(FOODS, 3), [a, b, c] = pick(PEOPLE, 3), facts = [`${a} ate ${yes}`, `${b} ate ${yes}`, `${a} is sick`, `${b} is sick`, `${a} ate ${x}`, ...(i % 3 ? [`${b} ate ${y}`] : []), ...(i % 3 === 2 ? [`${c} ate ${x}`, `${c} is not sick`] : [])];
    return { facts: pick(facts, facts.length), answer: yes, ways: culprit };
  }],
  either: ['Either way', (i, { pick }) => {                           // two cases, and both lead to the same place
    const [a, b] = pick(PEOPLE, 2), [r, q, s] = pick(ROOMS, 3), [t] = pick(THINGS, 1), [yes, no] = pick(BOXES, 2), at = (x, y) => `${x} is in ${y}`;
    const facts = [`${a} is in ${or([r, q])}`, when(at(a, r), at(t, yes)), when(at(a, q), at(t, yes)), ...(i % 3 ? [when(at(b, i % 3 === 1 ? r : s), at(t, no))] : []), ...(i % 3 === 2 ? [at(b, q)] : [])];
    return { facts: pick(facts, facts.length), answer: yes, ways: place(t) };
  }],
  seen: ['Seen, not only heard', (i, { pick }) => {                   // what someone saw counts for more than what someone heard
    const [a, b, c] = pick(PEOPLE, 3), [t, u] = pick(THINGS, 2), [r, q, s] = pick(ROOMS, 3), facts = [`${a} saw ${t} in ${r}`, `${b} heard that ${t} is in ${q}`, ...(i % 3 ? [`${c} saw ${u} in ${s}`] : []), ...(i % 3 === 2 ? [`${a} heard that ${u} is in ${q}`] : [])];
    return { facts: pick(facts, facts.length), answer: r, ways: place(t) };
  }],
  names: ['One thing, two names', (i, { pick }) => {                  // what is true of the thief is true of Cal
    const [a, b] = pick(PEOPLE, 2), [x, y] = pick(ROLES, 2), [r, q] = pick(ROOMS, 2), facts = [`${x} is ${a}`, `${x} is in ${r}`, `${y} is ${b}`, ...(i % 3 ? [`${y} is in ${q}`] : [])];
    return { facts: pick(facts, facts.length), answer: r, ways: place(a) };
  }],
  onecause: ['One cause for both', (i, { pick }) => {                 // one thing that explains everything beats two that explain a part each
    const [r, q, a, b, c] = pick(STATES, 5), facts = [when(is(a), is(r)), when(is(a), is(q)), is(r), is(q), when(is(b), is(r)), ...(i % 3 ? [when(is(c), is(q))] : [])];
    return { facts: pick(facts, facts.length), answer: is(a), ways: ['What explains all of it?', 'What one thing is behind both?', 'What is the simplest explanation?', 'What could have done all this?', 'Which single cause is enough?'] };
  }]
};
export const MIXES = {
  seenInside: ['Mix: seen, then inside', (i, { pick }) => {
    const [a, b] = pick(PEOPLE, 2), [t] = pick(THINGS, 1), [x, y] = pick(BOXES, 2), [r, q] = pick(ROOMS, 2);
    return { facts: pick([`${a} saw ${t} in ${x}`, `${b} heard that ${t} is in ${y}`, `${x} is in ${r}`, `${y} is in ${q}`], 4), answer: r, ways: [`Which room is ${t} in?`] };
  }],
  eitherInside: ['Mix: either way, then inside', (i, { pick }) => {
    const [a] = pick(PEOPLE, 1), [r, q, s, u] = pick(ROOMS, 4), [t] = pick(THINGS, 1), [x, y] = pick(BOXES, 2);
    return { facts: pick([`${a} is in ${or([r, q])}`, `If ${a} is in ${r}, ${t} is in ${x}`, `If ${a} is in ${q}, ${t} is in ${x}`, `${x} is in ${s}`, `${y} is in ${u}`], 5), answer: s, ways: [`Which room is ${t} in?`] };
  }],
  namesRule: ['Mix: two names, then a rule', (i, { pick }) => {
    const [a, b] = pick(PEOPLE, 2), [x, y] = pick(ROLES, 2), [r, q] = pick(ROOMS, 2), [t] = pick(THINGS, 1), [c, d] = pick(BOXES, 2);
    return { facts: pick([`${x} is ${a}`, `${x} is in ${r}`, `${y} is ${b}`, `If ${a} is in ${r}, ${t} is in ${c}`, `If ${b} is in ${q}, ${t} is in ${d}`], 5), answer: c, ways: [`Where is ${t}?`] };
  }],
  differenceRule: ['Mix: the difference, then a rule', (i, { pick }) => {
    const [yes, no] = pick(FOODS, 2), [a] = pick(PEOPLE, 1), [t] = pick(THINGS, 1), [c, d] = pick(BOXES, 2);
    return { facts: pick([`The cause is ${or(pick([yes, no], 2))}`, `${a} ate ${no}`, `${a} is not sick`, `If the cause is ${yes}, ${t} is in ${c}`, `If the cause is ${no}, ${t} is in ${d}`], 5), answer: c, ways: [`Where is ${t}?`] };
  }]
};
export const practice = () => make(32001, { stories: 9, held: false, kinds: MAKE });
export const choosing = () => make(32002, { stories: 9, wording: 9, way: 3, kinds: MAKE });
export const final = () => make(32003, { stories: 12, wording: 12, way: 4, kinds: MAKE, mixKinds: MIXES, mixes: Object.keys(MIXES), mixed: 12 });
if (process.argv[1]?.endsWith('more-puzzles.mjs')) {
  const text = JSON.stringify(final().map(({ table, ...p }) => p)); writeFileSync(new URL('more-held.json', import.meta.url), text); console.log(JSON.parse(text).length, 'held back, sha256', createHash('sha256').update(text).digest('hex'));
}
