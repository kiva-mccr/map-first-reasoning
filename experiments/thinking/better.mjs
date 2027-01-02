// Three ways to make the LLM misread less, and one to keep less of what it makes up. Each has a switch of its own, all off to start.
import { factsOf, known, pieces, read } from './ask.mjs';
import { namesIn, tidy } from './tidy.mjs';

export const READ = {
  tidy: false,    // put back missing full stops and mended words before reading (tidy.mjs), no LLM needed
  who: false,     // first put a name where a sentence that lacks one says he or her
  reread: false,  // read a sentence again by itself if its facts clash or leave someone out
  near: false,    // drop a fact about two people who share no sentence, no LLM needed
  piece: 3,       // sentences read at a time
  rare: 0.1,      // a pair of words seen less often than this together counts as a clash
};
const BOTH = s => read(s, true);
const sentencesOf = story => pieces(story, 1).map(([now]) => now);
const has = (s, name) => new RegExp(`\\b${name.replace(/\W/g, '.')}\\b`).test(s);

/* How often two words stand on the two ends of one fact (“husband” and “wife”), counted over the practice stories. Nobody tells it which belong together. */
export function pairsOf(practice) {
  const both = new Map(), alone = new Map();
  for (const { facts } of practice) {
    const back = new Map(facts.map(([a, w, b]) => [a + '|' + b, w]));
    for (const [a, w, b] of facts) {
      const v = back.get(b + '|' + a);
      if (v) { both.set(w + '|' + v, (both.get(w + '|' + v) ?? 0) + 1); alone.set(w, (alone.get(w) ?? 0) + 1); }
    }
  }
  return { both, alone };
}
const clash = (pairs, w, v, rare) => (pairs.both.get(w + '|' + v) ?? 0) / ((pairs.alone.get(w) ?? 0) + 1) < rare;

const PRONOUN = /\b(he|she|his|her|him|hers|they|their|them)\b/i;
const NAMES_IN = `You get a sentence and the story before it. Write the sentence again with names instead of he, she, him, her, his, they and their. Change nothing else. If you can't tell who is meant, leave the word as it is.`;
const SHOWN = [
  ['Priya drove her dad, Rohan, to the airport.', 'He called his wife Anjali.', 'Rohan called Rohan\'s wife Anjali.'],
  ['Kwame went fishing with his son.', "The son's name is Kofi.", "Kwame's son's name is Kofi."],
  ["Olga's grandson Pavel won a prize. He thanked his sister.", 'Her name is Vera.', "Pavel's sister's name is Vera."],
  ['Zofia visited Marek at school.', 'She brought her brother some soup.', 'Zofia brought Zofia\'s brother Marek some soup.'],
];
const askWho = (sentence, before) => [{ role: 'system', content: NAMES_IN }, ...SHOWN.flatMap(([b, s, out]) => [{ role: 'user', content: `The story before: ${b}\n\nThe sentence: ${s}` }, { role: 'assistant', content: out }]), { role: 'user', content: `The story before: ${before}\n\nThe sentence: ${sentence}` }];
/* Only sentences that start with he or her and name fewer than two people. An answer that loses a name is not used. */
async function withNames(story, ask, count) {
  const names = namesIn(story), all = sentencesOf(story);
  const out = await Promise.all(all.map((s, i) => {
    const here = names.filter(n => has(s, n));
    if (!i || !/^(he|she|his|her|they|their)\b/i.test(s) || here.length > 1) return s;
    count.who++;
    return ask(askWho(s, all.slice(Math.max(0, i - 3), i).join(' ')), '', 80).then(t => t.trim().split('\n')[0]).then(t => (here.every(n => has(t, n)) ? t : s));
  }));
  return out.join(' ');
}

/* Which sentences look misread: two words that don't go together for the same two people, or a name that is in no fact. */
export function suspects(story, facts, pairs) {
  const names = [...new Set([...namesIn(story), ...facts.flatMap(f => [f[0], f[2]])])].filter(n => /^[A-Z]\w+$/.test(n)), said = new Map();
  for (const [a, w, b] of facts) said.set(a + '|' + b, [...(said.get(a + '|' + b) ?? []), w]);
  const bad = ([a, w, b]) => said.get(a + '|' + b).length > 1 || (said.get(b + '|' + a) ?? []).some(v => clash(pairs, w, v, READ.rare));
  return sentencesOf(story).filter(s => {
    const here = names.filter(n => has(s, n)), about = facts.filter(f => has(s, f[0]) && has(s, f[2]));
    return here.length > 1 && (about.some(bad) || here.some(n => !about.some(f => f[0] === n || f[2] === n)));
  });
}
export const near = (story, facts) => {
  const all = sentencesOf(story), says = (s, n) => has(s, n);
  return facts.filter(([a, , b]) => all.some((s, i) => (says(s, a) && says(s, b)) || (i && PRONOUN.test(s) && ((says(s, a) && says(all[i - 1], b)) || (says(s, b) && says(all[i - 1], a))))));
};

/* Reads one story into facts. ask: the LLM. pairs: from pairsOf, only for reread. count: how often the LLM was asked for what. */
export async function readBetter(story, ask, pairs, count) {
  let text = READ.tidy ? tidy(story) : story;
  if (READ.who) text = await withNames(text, ask, count);
  const parts = pieces(text, READ.piece);
  count.read += parts.length;
  let facts = known(factsOf((await Promise.all(parts.map(([now, before]) => ask(read(now, true, before), '', 400)))).join('\n')), text);
  if (READ.reread) for (const s of suspects(text, facts, pairs)) {
    count.reread++;
    const again = known(factsOf(await ask(BOTH(s), '', 400)), s);
    if (!again.length) continue;
    facts = [...facts.filter(f => !(has(s, f[0]) && has(s, f[2]))), ...again];
  }
  if (READ.near) facts = near(text, facts);
  return [...new Map(facts.map(f => [f.join('|'), f])).values()];
}
