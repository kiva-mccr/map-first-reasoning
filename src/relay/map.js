/* ---------- the map that learns from facts ----------
   It learns steps such as "when [A] is the sister of [B] and [B] is the mother of [C], then [A] is the aunt of [C]" from
   questions with their answers. Nothing here knows what the words mean. A fact is [who, word, whom]: "who is the word of
   whom". The same rules as in experiments/thinking/map.mjs, and test/relay.mjs holds the two against each other. */
const HOW = {
  check: true, // before thinking, hold every read fact against what the others say, and doubt it if they disagree
  careful: false, // broken text is mended, places that look misread are read again, far-apart people are left out (careful.js)
  hide: true, // practice also hides a fact of a story and works it out from the others
  rounds: 3, // times the map goes through its practice, because later rounds can use what earlier ones taught
  doubt: 1, // how much a step has to prove itself before it is trusted
  most: 400, // facts written down for one question before the map gives up
  floor: 0.02, // a thought less sure than this is not worth writing down
  keeps: 600 // solved questions it goes on practising with; the oldest are let go
};
/* solved: the questions it practises with. seen: how many it ever answered in practice. at: how many practice stories
   of each set it has had. tried: whether each first try was right, for the graph. taken: how often each pathway was
   used for each answer, for the colours of the 3D map. */
const newKinMap = seed => ({
  seed,
  seen: 0,
  at: { own: 0, file: 0 },
  steps: new Map(),
  solved: [],
  fresh: 0, // solved since the steps were last worked out
  taken: {},
  tried: [],
  settings: []
});
const pairOf = (who, whom) => who + '|' + whom;

// The two ways a fact can be read once its people are blanks.
const sideOf = (fact, a) => (fact.who === a ? '>' : '<') + fact.word;
// A step is found by what it needs: two facts that meet in the middle, seen from the one the conclusion is about.
// a tab between the two, because an LLM's word may be two ("little brother")
const needOf = (one, two, a, c) => sideOf(one, a) + '\t' + (two.whom === c ? '>' : '<') + two.word;
const trust = (step, word) => (step.words.get(word) ?? 0) / (step.tries + HOW.doubt);

function teach(steps, need, word, weight) {
  let step = steps.get(need);
  if (!step) steps.set(need, (step = { tries: 0, words: new Map() }));
  step.tries += weight;
  step.words.set(word, (step.words.get(word) ?? 0) + weight);
}

/* Two facts that share someone: the one, the shared one, the other. */
function middle(one, two) {
  const [a, b] = [one.who, one.whom];
  const [c, d] = [two.who, two.whom];
  if (a === c) return b === d ? null : [b, a, d];
  if (a === d) return b === c ? null : [b, a, c];
  if (b === c) return [a, b, d];
  if (b === d) return [a, b, c];
  return null;
}

const asRead = facts => facts.map(([who, word, whom]) => ({ who, word, whom, sure: 1, from: null }));
/* The facts as they were read, with a doubt on those the others speak against. */
function weighed(steps, facts) {
  const out = asRead(facts);
  if (!HOW.check || !steps.size) return out;
  const sure = out.map(f => {
    let yes = 0;
    let no = 0;
    for (const one of out)
      for (const two of out) {
        const m = one !== two && one !== f && two !== f && middle(one, two);
        const step = m && m[0] === f.who && m[2] === f.whom && steps.get(needOf(one, two, f.who, f.whom));
        if (step)
          for (const word of step.words.keys())
            if (word === f.word) yes = Math.max(yes, trust(step, word));
            else no = Math.max(no, trust(step, word));
      }
    return (1 + yes) / (1 + yes + no);
  });
  return out.map((f, i) => ({ ...f, sure: sure[i] }));
}

/* Best first: of all thoughts that are possible now, write down the one the map is surest of, then look again. So nothing
   written down ever has to be taken back, and thinking stops as soon as the question is answered. */
function think({ steps }, facts, ask = null) {
  const wait = weighed(steps, facts);
  const notes = [];
  const had = new Map();
  const about = new Map();
  while (wait.length && notes.length < HOW.most) {
    let best = 0;
    for (let i = 1; i < wait.length; i++) if (wait[i].sure > wait[best].sure) best = i;
    const now = wait.splice(best, 1)[0];
    const pair = pairOf(now.who, now.whom);
    const was = had.get(pair) ?? [];
    if (was.length && (now.from || was.some(n => n.word === now.word))) continue;
    had.set(pair, [...was, now]);
    notes.push(now);
    if (ask && now.who === ask[0] && now.whom === ask[1]) return { answer: now.word, sure: now.sure, last: now, notes };
    for (const other of new Set([...(about.get(now.who) ?? []), ...(about.get(now.whom) ?? [])])) {
      const m = middle(now, other);
      if (!m) continue;
      for (const [a, c, one, two] of [
        [m[0], m[2], now, other],
        [m[2], m[0], other, now]
      ]) {
        const step = steps.get(needOf(one, two, a, c));
        if (!step || had.has(pairOf(a, c))) continue;
        for (const word of step.words.keys()) {
          const sure = now.sure * other.sure * trust(step, word);
          if (sure > HOW.floor)
            wait.push({ who: a, word, whom: c, sure, from: [one, two], need: needOf(one, two, a, c) });
        }
      }
    }
    for (const w of [now.who, now.whom]) about.set(w, [...(about.get(w) ?? []), now]);
  }
  return { answer: null, sure: 0, last: null, notes };
}

/* What one solved question teaches: every pair of facts that joins the two it asks about could have been the last step.
   Hiding turns that round: the answer and one fact teach what the other fact must have been. */
function lessonsFrom(steps, { facts, ask, answer }) {
  const out = [];
  const goal = { who: ask[0], word: answer, whom: ask[1], sure: 1 };
  const first = weighed(steps, facts);
  const all = think({ steps }, facts).notes;
  for (const t of HOW.hide ? [goal, ...asRead(facts)] : [goal]) {
    const rest = t === goal ? all : [...first.filter(f => pairOf(f.who, f.whom) !== pairOf(t.who, t.whom)), goal];
    const found = [];
    for (const one of rest)
      for (const two of rest) {
        const m = one !== two && middle(one, two);
        if (m && m[0] === t.who && m[2] === t.whom) found.push([needOf(one, two, t.who, t.whom), one.sure * two.sure]);
      }
    for (const [need, weight] of found) out.push([need, t.word, weight / found.length]);
  }
  return out;
}

/* Works out all steps again from the solved questions. It stops after every question, so a page can move in between. */
function* practiseSteps(puzzles, steps = new Map()) {
  for (let round = 0; round < HOW.rounds; round++) {
    const next = new Map();
    for (const p of puzzles) {
      for (const [need, word, weight] of lessonsFrom(steps, p)) if (weight > 0.05) teach(next, need, word, weight);
      yield;
    }
    steps = next;
  }
  return steps;
}
function practise(puzzles) {
  const all = practiseSteps(puzzles);
  let s = all.next();
  while (!s.done) s = all.next();
  return s.value;
}

const asSentence = f => `${f.who} is the ${f.word} of ${f.whom}`;
/* The thoughts an answer rests on, in the order they were written, without the facts that were read. */
function usedIn(last) {
  const used = new Set();
  const walk = f => {
    if (!f?.from || used.has(f)) return;
    f.from.forEach(walk);
    used.add(f);
  };
  walk(last);
  return [...used];
}

/* ---------- what the page draws of it ---------- */
/* The words it can answer with, oldest generation first. Only for the order on the page: the map learns any word. */
const WORDS = [
  ['grandfather', 'grandmother'],
  ['father-in-law', 'father', 'mother', 'mother-in-law'],
  ['uncle', 'husband', 'wife', 'aunt'],
  ['brother', 'sister'],
  ['son-in-law', 'son', 'daughter', 'daughter-in-law'],
  ['nephew', 'niece'],
  ['grandson', 'granddaughter']
];
const DRAWN = new Set(WORDS.flat());
/* A pathway from one word to another: a fact with the first word helps to work out one with the second. Its strength is how
   much practice speaks for it, against the strongest one, on a scale where weak ones can still be seen. */
function drawLinks({ steps }) {
  const sums = {};
  const add = (from, to, n) => {
    if (from !== to && DRAWN.has(from) && DRAWN.has(to)) sums[from + '>' + to] = (sums[from + '>' + to] ?? 0) + n;
  };
  for (const [need, step] of steps) {
    const [one, two] = need.split('\t').map(s => s.slice(1));
    for (const [word, n] of step.words)
      if (trust(step, word) > 0.2) {
        add(one, word, n);
        if (two !== one) add(two, word, n);
      }
  }
  const most = Math.max(1, ...Object.values(sums));
  return Object.entries(sums)
    .filter(([, n]) => n > 0.5)
    .map(([id, n]) => {
      const [from, to] = id.split('>');
      return { from, to, pull: 0.1 + 0.85 * Math.sqrt(n / most) };
    });
}
/* The steps that end in a word, surest first, in words. */
function rulesFor({ steps }, word, most = 8) {
  const out = [];
  for (const [need, step] of steps) {
    const n = step.words.get(word) ?? 0;
    if (n < 0.5) continue;
    const [one, two] = need.split('\t');
    const first = one[0] === '>' ? `A is the ${one.slice(1)} of B` : `B is the ${one.slice(1)} of A`;
    const then = two[0] === '>' ? `B is the ${two.slice(1)} of C` : `C is the ${two.slice(1)} of B`;
    out.push({ says: `${first}, and ${then}`, trust: trust(step, word), n });
  }
  return out.sort((a, b) => b.trust - a.trust || b.n - a.n).slice(0, most);
}
