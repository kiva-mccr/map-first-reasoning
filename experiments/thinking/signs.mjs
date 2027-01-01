/* What goes together about one person. Someone who is called a wife in one fact is called an aunt in another, never an uncle.
   Nobody tells the map so: it counts, over the stories it practised on, which words are said of the same person.
   A fact that is read one way round leaves this out (“Dev is Anjali's nephew” doesn't say aunt or uncle), so the map has to know it. */
const add = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n);

/* Every word said of each person: in the facts as read, and the small marks beside them, such as “her”. */
export function calledIn(facts, marks = []) {
  const out = new Map(), put = (who, word) => out.set(who, (out.get(who) ?? new Set()).add(word));
  for (const [who, word] of facts) put(who, word);
  for (const [who, mark] of marks) put(who, mark);
  return out;
}

export const newSigns = () => ({ people: 0, alone: new Map(), both: new Map() });

export function noteSigns(signs, { facts, marks, ask, answer }) {
  for (const words of calledIn([...facts, [ask[0], answer]], marks).values()) {
    signs.people++;
    for (const a of words) {
      add(signs.alone, a, 1);
      for (const b of words) if (a !== b) add(signs.both, a + '|' + b, 1);
    }
  }
}

/* How much more often than by luck this word is said of someone who is also called these. 1 means nothing is known. */
export function fits(signs, word, others, doubt) {
  let out = 1;
  for (const o of others ?? []) {
    if (o === word) continue;
    const luck = ((signs.alone.get(word) ?? 0) * (signs.alone.get(o) ?? 0)) / (signs.people || 1);
    out *= ((signs.both.get(word + '|' + o) ?? 0) + doubt) / (luck + doubt);
  }
  return out;
}
