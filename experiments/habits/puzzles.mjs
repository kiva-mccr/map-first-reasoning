// Six new kinds of puzzle that need a habit of thinking, not only one more fact. node puzzles.mjs writes held.json, the puzzles used for scoring, and prints its hash.
// Only story, question and answer are made here. No step is named, so the held-back puzzles don't depend on how any habit is written.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
export const cap = s => s[0].toUpperCase() + s.slice(1), or = l => l.slice(0, -1).join(', ') + ' or ' + l.at(-1);
export const PEOPLE = ['Ana', 'Ben', 'Cal', 'Dora', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'June', 'Kai', 'Lena', 'Max', 'Nia', 'Omar', 'Pia'];
export const THINGS = ['the ball', 'the key', 'the ring', 'the map', 'the coin', 'the letter', 'the torch', 'the book', 'the shell', 'the ticket', 'the lamp'];
export const CUPS = ['the red cup', 'the blue cup', 'the green cup', 'the white cup', 'the black cup'], BOXES = ['the chest', 'the crate', 'the suitcase', 'the cupboard', 'the basket', 'the jar', 'the tin'];
export const ROOMS = ['the kitchen', 'the garden', 'the garage', 'the cellar', 'the attic', 'the library', 'the office', 'the hall', 'the barn', 'the yard'];
const PRIZES = ['the gold', 'the crown', 'the honey', 'the treasure', 'the medal'], TOOLS = ['the ladder', 'the rope', 'the hammer', 'the key', 'the torch', 'the shovel', 'the hook', 'the saw'];
export const STATES = [['the gate', 'open'], ['the stove', 'hot'], ['the floor', 'wet'], ['the window', 'broken'], ['the radio', 'loud'], ['the path', 'muddy'], ['the candle', 'lit'], ['the bucket', 'empty'], ['the fence', 'painted'], ['the clock', 'late']];
const KINDS = ['mouse', 'sheep', 'frog', 'rabbit', 'cat', 'goose', 'hen', 'deer'], FEARS = ['wolves', 'dogs', 'snakes', 'foxes', 'storms', 'hawks', 'fire', 'owls'], PETS = ['Pip', 'Moss', 'Tuck', 'Wren', 'Biscuit', 'Clover', 'Dot', 'Fern', 'Hazel', 'Juniper'];
export const ROLES = ['the thief', 'the winner', 'the cook', 'the captain', 'the painter', 'the spy'], TRAITS = ['tall', 'young', 'bald', 'rich', 'shy', 'left-handed'];
export const is = ([x, y]) => `${x} is ${y}`, isnt = ([x, y]) => `${x} is not ${y}`, when = (a, b) => `If ${a}, ${b}`;

/* ways: three to practise with, the fourth for choosing habits, the fifth only for the final score. */
const where = t => [`Which one holds ${t}?`, `Where must ${t} be?`, `Where does ${t} have to be?`, `What would you open to get ${t}?`, `In which one will ${t} turn up?`];
export const MAKE = {
  test: ['Put it to the test', (i, { pick }) => {          // a claim that would show, and doesn't
    const n = i % 3 === 2 ? 3 : 2, cups = pick(CUPS, n), [yes, ...no] = pick(cups, n), [t] = pick(THINGS, 1), s = pick(STATES, n), at = c => `${t} is in ${c}`;
    const facts = [`${t} is in ${or(cups)}`, ...no.flatMap((c, k) => [when(at(c), is(s[k])), isnt(s[k])]), ...(i % 3 === 1 ? [when(at(yes), is(s.at(-1))), is(s.at(-1))] : [])];
    return { facts: pick(facts, facts.length), answer: yes, ways: where(t) };
  }],
  suppose: ['Suppose it and see', (i, { pick }) => {       // nothing says "not": the clash only shows once something is supposed
    const boxes = pick(BOXES, 2), [yes, no] = pick(boxes, 2), [t, a, b, c] = pick(THINGS, 4), [p, q, r] = pick(ROOMS, 3), long = i % 2, at = c => `${t} is in ${c}`;
    const facts = [`${t} is in ${or(boxes)}`, when(at(no), `${a} is in ${p}`), ...(long ? [when(`${a} is in ${p}`, `${b} is in ${q}`), `${b} is in ${r}`] : [`${a} is in ${q}`]), ...(i % 3 ? [when(at(yes), `${c} is in ${p}`), `${c} is in ${p}`] : [])];
    return { facts: pick(facts, facts.length), answer: yes, ways: where(t) };
  }],
  counter: ['Whose rule fails', (i, { pick }) => {         // one case that breaks the rule is enough
    const [w, v] = pick(PEOPLE, 2), [k, l] = pick(KINDS, 2), [f, g] = pick(FEARS, 2), [a, b, c] = pick(PETS, 3), rule = (k, f) => `every ${k} is afraid of ${f}`;
    const facts = [`${w} says ${rule(k, f)}`, `${v} says ${rule(l, g)}`, `${a} is a ${k}`, `${a} is not afraid of ${f}`, `${b} is a ${l}`, ...(i % 3 === 0 ? [`${b} is afraid of ${g}`] : i % 3 === 1 ? [`${b} is not afraid of ${f}`] : [`${c} is a ${k}`, `${c} is not afraid of ${g}`])];
    return { facts: pick(facts, facts.length), answer: w, ways: ['Who is wrong?', 'Whose rule fails?', 'Who made a mistake?', 'Who has to think again?', 'Who should take it back?'] };
  }],
  plan: ['What to do first', (i, { pick }) => {            // start from the goal and go back to something that needs nothing else
    const n = 1 + i % 3, [a] = pick(PEOPLE, 1), [z] = pick(PRIZES, 1), tools = pick(TOOLS, n + 2), chain = [z, ...tools.slice(0, n)], rooms = pick(ROOMS, n + 3);
    const need = (x, y) => `To get ${x}, ${a} needs ${y}`, facts = [...chain.slice(1).map((y, k) => need(chain[k], y)), ...chain.map((x, k) => `${x} is in ${rooms[k]}`), ...(n < 3 ? [need(tools[n], tools[n + 1]), `${tools[n + 1]} is in ${rooms[n + 2]}`] : [])];
    return { facts: pick(facts, facts.length), answer: rooms[n], ways: [`Where should ${a} go first to get ${z}?`, `To get ${z}, where must ${a} start?`, `Which place comes first if ${a} wants ${z}?`, `Where does the way to ${z} begin for ${a}?`, `What is the first stop on the way to ${z}?`] };
  }],
  apart: ['Tell them apart', (i, { pick }) => {            // if one has it and the other hasn't, they are not the same
    const n = i % 3 === 2 ? 3 : 2, who = pick(PEOPLE, n), [yes, ...no] = pick(who, n), [r] = pick(ROLES, 1), t = pick(TRAITS, 3);
    const facts = [`${r} is ${or(who)}`, ...no.flatMap((x, k) => [`${r} is ${t[k]}`, `${x} is not ${t[k]}`]), ...(i % 3 === 0 ? [`${yes} is not ${t[2]}`] : [`${yes} is ${t[0]}`])];
    return { facts: pick(facts, facts.length), answer: yes, ways: [`Who is ${r}?`, `Which of them is ${r}?`, `Who must ${r} be?`, `Who turns out to be ${r}?`, `What is the name of ${r}?`] };
  }],
  explain: ['More than one explanation', (i, { pick }) => {  // two things could be behind it, and one of them can't
    const [r, a, b, c, d] = pick(STATES, 5), facts = [when(is(a), is(r)), when(is(b), is(r)), is(r), isnt(b), ...(i % 3 ? [when(is(c), is(d))] : []), ...(i % 3 === 2 ? [is(d)] : [])];
    return { facts: pick(facts, facts.length), answer: is(a), ways: ['What explains it?', 'What is behind it?', 'What brought this about?', 'What made this happen?', 'What is the reason for this?'] };
  }]
};
/* Never practised: a new kind joined to something else. The first two are for choosing, the last four only for the final score. */
export const MIXES = {
  testInside: ['Mix: tested, then inside', (i, { pick }) => {
    const [yes, no] = pick(BOXES, 2), [t] = pick(THINGS, 1), [s] = pick(STATES, 1), [r, q] = pick(ROOMS, 2);
    return { facts: pick([`${t} is in ${or(pick([yes, no], 2))}`, when(`${t} is in ${no}`, is(s)), isnt(s), `${yes} is in ${r}`, `${no} is in ${q}`], 5), answer: r, ways: [`Which room is ${t} in?`] };
  }],
  explainCause: ['Mix: explained, then its cause', (i, { pick }) => {
    const [r, a, b, c, d] = pick(STATES, 5);
    return { facts: pick([when(is(a), is(r)), when(is(b), is(r)), is(r), isnt(b), when(is(c), is(a)), when(is(d), is(b))], 6), answer: is(c), ways: ['What set it all off?'] };
  }],
  supposeInside: ['Mix: supposed, then inside', (i, { pick }) => {
    const [yes, no] = pick(BOXES, 2), [t, a] = pick(THINGS, 2), [r, q, x, y] = pick(ROOMS, 4);
    return { facts: pick([`${t} is in ${or(pick([yes, no], 2))}`, when(`${t} is in ${no}`, `${a} is in ${x}`), `${a} is in ${y}`, `${yes} is in ${r}`, `${no} is in ${q}`], 5), answer: r, ways: [`Which room is ${t} in?`] };
  }],
  apartRule: ['Mix: told apart, then a rule', (i, { pick }) => {
    const [yes, no] = pick(PEOPLE, 2), [w] = pick(ROLES, 1), [t] = pick(TRAITS, 1), [x] = pick(THINGS, 1), [r, q] = pick(ROOMS, 2);
    return { facts: pick([`${w} is ${or(pick([yes, no], 2))}`, `${w} is ${t}`, `${no} is not ${t}`, when(`${w} is ${yes}`, `${x} is in ${r}`), when(`${w} is ${no}`, `${x} is in ${q}`)], 5), answer: r, ways: [`Where is ${x}?`] };
  }],
  counterRule: ['Mix: a rule fails, then a rule', (i, { pick }) => {
    const [w, v] = pick(PEOPLE, 2), [k, l] = pick(KINDS, 2), [f, g] = pick(FEARS, 2), [a, b] = pick(PETS, 2), [x] = pick(THINGS, 1), [r, q] = pick(ROOMS, 2);
    return { facts: pick([`${w} says every ${k} is afraid of ${f}`, `${v} says every ${l} is afraid of ${g}`, `${a} is a ${k}`, `${a} is not afraid of ${f}`, `${b} is a ${l}`, when(`${w} is wrong`, `${x} is in ${r}`), when(`${v} is wrong`, `${x} is in ${q}`)], 7), answer: r, ways: [`Where is ${x}?`] };
  }],
  planInside: ['Mix: planned, then inside', (i, { pick }) => {
    const [a] = pick(PEOPLE, 1), [z] = pick(PRIZES, 1), [u] = pick(TOOLS, 1), [b] = pick(BOXES, 1), [r, q] = pick(ROOMS, 2);
    return { facts: pick([`To get ${z}, ${a} needs ${u}`, `${z} is in ${q}`, `${u} is in ${b}`, `${b} is in ${r}`], 4), answer: r, ways: [`Which room should ${a} go to first to get ${z}?`] };
  }]
};
export function make(seed, { stories = 0, wording = 0, way = 3, mixes = [], mixed = 8, held = 'story', kinds = MAKE, mixKinds = MIXES }) {
  let s = seed; const told = new Set(), out = [];
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, pick = (l, n) => { const a = [...l], r = []; while (r.length < n) r.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return r; };
  const add = (family, go, n, kind, ask) => { for (let i = 0; i < n;) { const w = go(i, { pick }), key = w.facts.join(); if (told.has(key)) continue; told.add(key); out.push({ id: `${family}-${seed}-${kind || 'practice'}-${i + 1}`, family, held: kind, story: w.facts.map(f => [cap(f) + '.', 'fact']), ask: w.ways[ask(i)], answer: w.answer, table: [] }); i++; } };
  for (const [f, [, go]] of Object.entries(kinds)) { add(f, go, stories, held, i => Math.floor(i / 3) % 3); add(f, go, wording, 'wording', () => way); }
  for (const f of mixes) add(f, mixKinds[f][1], mixed, 'mix', () => 0);
  return out;
}
export const practice = () => make(31001, { stories: 9, held: false });
export const choosing = () => make(31002, { stories: 9, wording: 9, way: 3, mixes: Object.keys(MIXES).slice(0, 2) });
export const final = (seed = 31003) => make(seed, { stories: 12, wording: 12, way: 4, mixes: Object.keys(MIXES).slice(2), mixed: 12 });
if (process.argv[1]?.endsWith('habits/puzzles.mjs')) {
  const text = JSON.stringify(final().map(({ table, ...p }) => p), null, 0); writeFileSync(new URL('held.json', import.meta.url), text);
  console.log(JSON.parse(text).length, 'held-back puzzles, sha256', createHash('sha256').update(text).digest('hex'));
}
