/* The map's memory for words. Two finished thoughts of the same kind that differ only in the things they are about give a
   wording with gaps: "Mia went to the barn", with "Mia is in the hall" on the board, gives "Mia is in the barn". Later the
   map fills such a thought in by itself, and the tiny LLM is asked only where no wording fits. Plain script, needs think.js. */
const split = new Map();
const tokens = t => {
  if (!split.has(t)) split.set(t, t.match(/[\w'-]+|[^\s\w]/g) ?? []);
  return split.get(t);
};
const low = l => l.map(x => x.toLowerCase());
const live = s => s.board.map((f, i) => ({ text: f.text, n: i + 1, gone: f.gone })).filter(f => !f.gone);

/* A moment with its finished thought, as what went in and what came out. */
function example(m) {
  const { state: s, thought: t, name } = m;
  if (!t || (!t.add && !t.answer)) return null;
  const facts = [...new Set([...t.from, ...t.old])].map(n => s.board[n - 1]).filter(f => f && !f.gone).map(f => f.text);
  const old = t.old.map(n => facts.indexOf(s.board[n - 1]?.text)).filter(i => i >= 0);
  const ended = s.sentence === ENDED;
  if (ended && !facts.length) return null;
  // At the end there is no sentence, so the question stands in its place.
  return { name, ended, sentence: tokens(ended ? s.ask : s.sentence), facts: facts.map(tokens), old, out: tokens(name === ANSWER ? t.answer : t.add), state: s };
}

/* Lines two texts up: shared words, and the pairs of stretches where they differ. */
function differ(a, b) {
  const A = low(a), B = low(b), L = Array.from({ length: A.length + 1 }, () => new Uint8Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0, x = [], y = [];
  const close = () => {
    if (x.length || y.length) out.push([x, y]);
    x = [];
    y = [];
  };
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) {
      close();
      out.push(a[i]);
      i++;
      j++;
    } else if (j >= B.length || (i < A.length && L[i + 1][j] >= L[i][j + 1])) x.push(A[i++]);
    else y.push(B[j++]);
  }
  close();
  return out;
}

/* One wording out of two examples, or null where they differ in more than their things. A number is a gap. */
function join(a, b) {
  if (a.ended !== b.ended || a.facts.length !== b.facts.length || a.old.join() !== b.old.join()) return null;
  const gaps = [];
  const part = (x, y) => {
    const d = differ(x, y);
    const out = [];
    for (const e of d) {
      if (typeof e === 'string') {
        out.push(e);
        continue;
      }
      const [p, q] = e;
      if (!p.length || !q.length || p.length > 3 || q.length > 3 || [...p, ...q].some(w => !/\w/.test(w))) return null;
      let g = gaps.findIndex(([u, v]) => u === p.join(' ') && v === q.join(' '));
      if (g < 0) g = gaps.push([p.join(' '), q.join(' ')]) - 1;
      if (typeof out.at(-1) === 'number') return null;
      out.push(g);
    }
    return out;
  };
  const sentence = part(a.sentence, b.sentence);
  if (!sentence || sentence.filter(x => typeof x === 'string' && /\w/.test(x)).length < 2) return null;
  const facts = [];
  for (let i = 0; i < a.facts.length; i++) {
    const f = part(a.facts[i], b.facts[i]);
    if (!f) return null;
    facts.push(f);
  }
  const known = gaps.length;
  const out = part(a.out, b.out);
  // What comes out may hold nothing that did not go in.
  if (!known || !out || gaps.length > known) return null;
  return { name: a.name, ended: a.ended, sentence, facts, old: a.old, out };
}

/* All ways a pattern fits a text, given what some gaps already hold. */
function fits(pattern, text, held, at = 0, pos = 0, found = []) {
  if (at === pattern.length) {
    if (pos === text.length) found.push(held);
    return found;
  }
  const p = pattern[at];
  if (typeof p === 'string') return text[pos]?.toLowerCase() === p.toLowerCase() ? fits(pattern, text, held, at + 1, pos + 1, found) : found;
  if (held[p]) {
    const h = held[p];
    return h.every((w, k) => text[pos + k]?.toLowerCase() === w.toLowerCase()) ? fits(pattern, text, held, at + 1, pos + h.length, found) : found;
  }
  for (let n = 1; n <= 3 && pos + n <= text.length && /\w/.test(text[pos + n - 1]); n++) fits(pattern, text, { ...held, [p]: text.slice(pos, pos + n) }, at + 1, pos + n, found);
  return found;
}
const write = (out, held) => out.flatMap(x => (typeof x === 'number' ? held[x] : [x])).join(' ').replace(/ ([^\w\s])/g, '$1');

/* What a wording says at this moment: one thought, or null if it does not fit or fits in more than one way. */
function say(w, s) {
  const ended = s.sentence === ENDED;
  if (ended !== w.ended) return null;
  const sentence = tokens(ended ? s.ask : s.sentence);
  if (sentence.length < w.sentence.length || (typeof w.sentence[0] === 'string' && w.sentence[0].toLowerCase() !== sentence[0].toLowerCase())) return null;
  const board = live(s);
  const ways = new Map();
  const go = (i, held, used) => {
    if (i === w.facts.length) {
      const text = write(w.out, held);
      if (w.name === ANSWER || !board.some(f => plain(f.text) === plain(text))) ways.set(plain(text) + '|' + w.old.map(k => used[k]).join(), { text, used });
      return;
    }
    for (const f of board) if (!used.includes(f.n)) for (const h of fits(w.facts[i], tokens(f.text), held)) go(i + 1, h, [...used, f.n]);
  };
  for (const h of fits(w.sentence, sentence, {})) go(0, h, []);
  if (ways.size !== 1) return null;
  const { text, used } = [...ways.values()][0];
  const end = w.name === ANSWER;
  return { stage: '', move: '', from: used, thought: end ? `That settles it: ${text}.` : `${text}.`, add: end ? '' : text, old: w.old.map(k => used[k]), then: '', answer: end ? text : '', by: 'memory' };
}

const same = (t, x) => plain(t.add || t.answer) === plain(x.out.join(' ')) && t.old.length === x.old.length;
const sound = w => w.good >= 2 && w.bad <= w.good * 0.1;
/* Learns wordings from finished moments. Each is tried on every example of its kind: one that would often have said something
   else than what was thought there is not used. An example that a sound wording already explains brings no new one. */
const newMemory = () => ({ examples: {}, wordings: {} });
function remember(memory, moments) {
  const check = (w, x) => {
    const t = say(w, x.state);
    if (t) w[same(t, x) ? 'good' : 'bad']++;
    return !!t && same(t, x);
  };
  for (const x of moments.map(example).filter(Boolean)) {
    const examples = (memory.examples[x.name] ??= []);
    const wordings = (memory.wordings[x.name] ??= new Map());
    let known = false;
    for (const w of wordings.values()) known = (check(w, x) && sound(w)) || known;
    if (!known)
      for (const y of examples) {
        const w = join(y, x);
        const key = w && JSON.stringify(w);
        if (!w || wordings.has(key)) continue;
        Object.assign(w, { good: 0, bad: 0 });
        wordings.set(key, w);
        for (const z of [...examples, x]) check(w, z);
      }
    examples.push(x);
  }
  // Those that could never be used again make everything slow.
  memory.sound = {};
  for (const name in memory.wordings) memory.sound[name] = [...memory.wordings[name].values()].filter(sound).sort((a, b) => b.good - a.good);
  return memory;
}
/* The best sound wording that fits. Two that are as good but disagree mean it does not know. */
function recall(memory, s, name) {
  let first = null;
  for (const w of memory.sound[name] ?? []) {
    if (first && w.good < first[0].good) break;
    const t = say(w, s);
    if (!t) continue;
    const key = plain(t.add || t.answer) + t.old.join();
    if (first && key !== first[2]) return null;
    first ??= [w, t, key];
  }
  return first?.[1] ?? null;
}
