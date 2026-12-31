// The map: it learns steps such as "when [A] is the sister of [B] and [B] is the mother of [C], then [A] is the aunt of [C]" from questions with their answers,
// and thinks by taking, again and again, the step it trusts most. Nothing here knows what the words mean.
// A fact is [who, word, whom]: "who is the word of whom".

export const HOW = {
  hide: true,        // practice also hides a fact of a story and works it out from the others
  check: true,       // before thinking, hold every read fact against what the others say about the same two, and doubt it if they say something else
  rounds: 3,         // times the map goes through its practice, because later rounds can use what earlier ones taught
  doubt: 1,          // how much a step has to prove itself before it is trusted
  most: 400,         // facts written down for one question before the map gives up
  floor: 0.02,       // a thought less sure than this is not worth writing down
};

export const newMap = () => ({ steps: new Map() });
const key = (who, whom) => who + '|' + whom;

// The two ways a fact can be read once its people are blanks.
const side = (fact, a) => (fact.who === a ? '>' : '<') + fact.word;
// A step is found by what it needs: two facts that meet in the middle, seen from the one the conclusion is about.
const needs = (one, two, a, c) => side(one, a) + ' ' + (two.whom === c ? '>' : '<') + two.word;
const strength = (step, word) => (step.words.get(word) ?? 0) / (step.tries + HOW.doubt);

export function teach(map, need, word, weight) {
  let step = map.steps.get(need);
  if (!step) map.steps.set(need, (step = { tries: 0, words: new Map() }));
  step.tries += weight;
  step.words.set(word, (step.words.get(word) ?? 0) + weight);
}

/* Two facts that share someone: the one, the shared one, the other. */
function middle(one, two) {
  const [a, b] = [one.who, one.whom], [c, d] = [two.who, two.whom];
  if (a === c) return b === d ? null : [b, a, d];
  if (a === d) return b === c ? null : [b, a, c];
  if (b === c) return [a, b, d];
  if (b === d) return [a, b, c];
  return null;
}

const asRead = facts => facts.map(([who, word, whom]) => ({ who, word, whom, sure: 1, from: null }));
/* The facts as they were read, with a doubt on those the others speak against. */
function start(map, facts) {
  const out = asRead(facts);
  if (!HOW.check || !map.steps.size) return out;
  const sure = out.map(f => {
    let yes = 0, no = 0;
    for (const one of out) for (const two of out) {
      const m = one !== two && one !== f && two !== f && middle(one, two);
      const step = m && m[0] === f.who && m[2] === f.whom && map.steps.get(needs(one, two, f.who, f.whom));
      if (step) for (const word of step.words.keys()) if (word === f.word) yes = Math.max(yes, strength(step, word)); else no = Math.max(no, strength(step, word));
    }
    return (1 + yes) / (1 + yes + no);
  });
  return out.map((f, i) => ({ ...f, sure: sure[i] }));
}

/* Best first: of all thoughts that are possible now, write down the one the map is surest of, then look again.
   So nothing written down ever has to be taken back, and thinking stops as soon as the question is answered. */
export function think(map, facts, ask = null) {
  const wait = start(map, facts), notes = [], known = new Map(), about = new Map();
  while (wait.length && notes.length < HOW.most) {
    let best = 0;
    for (let i = 1; i < wait.length; i++) if (wait[i].sure > wait[best].sure) best = i;
    const now = wait.splice(best, 1)[0], pair = key(now.who, now.whom), had = known.get(pair) ?? [];
    if (had.length && (now.from || had.some(n => n.word === now.word))) continue;
    known.set(pair, [...had, now]);
    notes.push(now);
    if (ask && now.who === ask[0] && now.whom === ask[1]) return { answer: now.word, sure: now.sure, last: now, notes };
    for (const other of new Set([...(about.get(now.who) ?? []), ...(about.get(now.whom) ?? [])])) {
      const m = middle(now, other);
      if (!m) continue;
      for (const [a, c, one, two] of [[m[0], m[2], now, other], [m[2], m[0], other, now]]) {
        const step = map.steps.get(needs(one, two, a, c));
        if (!step || known.has(key(a, c))) continue;
        for (const word of step.words.keys()) {
          const sure = now.sure * other.sure * strength(step, word);
          if (sure > HOW.floor) wait.push({ who: a, word, whom: c, sure, from: [one, two] });
        }
      }
    }
    for (const w of [now.who, now.whom]) about.set(w, [...(about.get(w) ?? []), now]);
  }
  return { answer: null, sure: 0, last: null, notes };
}

/* What one solved question teaches: every pair of facts that joins the two it asks about could have been the last step.
   Hiding turns that round: the answer and one fact teach what the other fact must have been. */
export function lessonsOf(map, { facts, ask, answer }) {
  const out = [], goal = { who: ask[0], word: answer, whom: ask[1], sure: 1 }, first = start(map, facts), all = think(map, facts).notes;
  for (const t of HOW.hide ? [goal, ...asRead(facts)] : [goal]) {
    const rest = t === goal ? all : [...first.filter(f => key(f.who, f.whom) !== key(t.who, t.whom)), goal], found = [];
    for (const one of rest) for (const two of rest) {
      const m = one !== two && middle(one, two);
      if (m && m[0] === t.who && m[2] === t.whom) found.push([needs(one, two, t.who, t.whom), one.sure * two.sure]);
    }
    for (const [need, weight] of found) out.push([need, t.word, weight / found.length]);
  }
  return out;
}

export function practise(puzzles, map = newMap()) {
  for (let round = 0; round < HOW.rounds; round++) {
    const next = newMap();
    for (const p of puzzles) for (const [need, word, weight] of lessonsOf(map, p)) if (weight > 0.05) teach(next, need, word, weight);
    map.steps = next.steps;
  }
  return map;
}

export const asSentence = f => `${f.who} is the ${f.word} of ${f.whom}`;
/* The thread of one answer: only the thoughts it rests on, in the order they were written. */
export function thread(result) {
  const used = new Set(), walk = f => { if (f && !used.has(f)) { f.from?.forEach(walk); used.add(f); } };
  walk(result.last);
  return [...used].map(f => (f.from ? `So ${asSentence(f)}, because ${f.from.map(asSentence).join(' and ')}. (${Math.round(100 * f.sure)}% sure)` : `${asSentence(f)}.`));
}
