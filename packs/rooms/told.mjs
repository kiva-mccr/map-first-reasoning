// A room in two wordings. Plain: one short line for each fact, always worded the same. Told: a small story with other
// words, two happenings in one sentence, and a pronoun here and there. The facts are the same.
import { PLACES } from './words.mjs';

const cap = s => s[0].toUpperCase() + s.slice(1);
export const HAPPENS = new Set(['put', 'took', 'went']);
const PLAIN = {
  opens: f => `${f.a} opens ${f.b}`,
  in: f => `${f.a} is in ${f.b}`,
  on: f => `${f.a} is on ${f.b}`,
  must: f => `to ${f.a}, you need to ${f.b}`,
  once: f => `it is too late to ${f.b} after you ${f.a}`,
  put: f => `${f.who} put down ${f.a} in ${f.b}`,
  took: f => `${f.who} picked up ${f.a}`,
  went: f => `${f.who} went to ${f.b}`
};
export const plain = facts => facts.map(f => [cap(PLAIN[f.t](f)) + '.', HAPPENS.has(f.t) ? 'question' : 'fact']);

const TOLD = {
  opens: [
    f => `${f.b} gives way only to ${f.a}.`,
    f => `There is one way to get ${f.b} open, and that is ${f.a}.`,
    f => `${f.a} is made for ${f.b}.`,
    f => `${f.b} is locked. ${f.a} will open it.`
  ],
  in: [
    f => `Somebody shut ${f.a} away in ${f.b}.`,
    f => `${f.b} holds ${f.a}.`,
    f => `Through a crack in ${f.b} you can see ${f.a}.`,
    f => `Whoever opens ${f.b} will find ${f.a}.`
  ],
  on: [
    f => `${f.a} lies on ${f.b}, for anyone to take.`,
    f => `On ${f.b} you notice ${f.a}.`,
    f => `Someone left ${f.a} on ${f.b}.`
  ],
  must: [
    f => `There is no way to ${f.a} unless you ${f.b}.`,
    f => `You can ${f.a} only after you ${f.b}.`,
    f => `If you want to ${f.a}, you have to ${f.b}.`,
    f => `A note says: nobody will ever ${f.a} who did not ${f.b}.`
  ],
  once: [
    f => `After you ${f.a}, it is too late to ${f.b}.`,
    f => `If you ${f.a}, you lose the chance to ${f.b} for good.`,
    f => `You can ${f.b} now, but never again after you ${f.a}.`
  ],
  put: [
    f => `${f.who} hid ${f.a} in ${f.b}.`,
    f => `${f.who} slipped ${f.a} into ${f.b}.`,
    f => `When nobody looked, ${f.who} left ${f.a} in ${f.b}.`
  ],
  again: [
    f => `Then ${f.who} moved ${f.a} into ${f.b}.`,
    f => `${f.who} thought again, took ${f.a} out and put it in ${f.b}.`
  ],
  took: [f => `${f.who} picked up ${f.a}.`, f => `${f.who} came by for ${f.a} and took it along.`],
  went: [f => `${f.who} went to ${f.b}.`, f => `${f.who} walked over to ${f.b}.`, f => `${f.who} was off to ${f.b}.`],
  carried: [(f, g) => `${f.who} carried ${f.a} to ${g.b}.`, (f, g) => `${f.who} took ${f.a} along to ${g.b}.`]
};
/* No wording comes twice in a story while there is another one. */
export function told(facts, { pick }) {
  const used = new Set();
  const say = (t, ...about) => {
    const left = TOLD[t].filter(w => !used.has(w));
    const [w] = pick(left.length ? left : TOLD[t], 1);
    used.add(w);
    return w(...about).replace(/(^|[.:] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
  };
  const [place] = pick(PLACES, 1);
  const locked = facts.some(f => f.b === 'the door' || f.a === 'open the door');
  const out = [
    locked ? `You want to get out of ${place}, and the only way is the door.` : `This happened in ${place}.`
  ];
  const moved = new Set();
  for (let i = 0; i < facts.length; i++) {
    const f = facts[i];
    const g = facts[i + 1];
    if (f.t === 'took' && g?.t === 'went' && g.who === f.who) {
      out.push(say('carried', f, g));
      i++;
    } else if (f.t === 'put' && moved.has(f.a)) out.push(say('again', f));
    else out.push(say(f.t, f));
    if (f.t === 'put') moved.add(f.a);
  }
  return out.join(' ');
}
