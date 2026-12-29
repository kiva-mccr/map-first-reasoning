// Thoughts that split and meet, for the map that answers (improver/story.mjs).
// One question becomes several lines of thought. Each line follows one thing through the story and writes small notes on
// a board. The lines meet when one has what another needs. There are three ways to meet, each with its own switch:
//   chain   end to end: the first line finds who or what the next line has to follow
//   ends    from both ends: one line starts at the first thing the question names, one at the last, until they share a thing
//   gather  one line for each thing around what was asked, all brought together in a list, which code counts
//   moments the same smaller question at every moment of the story, put in a row
// No way knows a word of any story. What a sentence means for a line ("holds it", "holds it no more", "go east") is
// counted from practice, and so is when to split at all: a way is an option beside the map's own steps, picked by the same links.
import { chance } from '../improver/mind.mjs';
import { LITTLE as FEW, isRight, low, same } from '../improver/story.mjs';
import { learnMade, stepOfMade, thinkMade } from './made.mjs';

export const WAY = { chain: true, ends: true, gather: true, moments: true, careful: false, made: false };
/* careful: it splits only where splitting was right more often than its one path, for each form of question.
   made: only the ways that the improving map built (builder.mjs), and none of the four above. */
const LITTLE = new Set([...FEW, 'than']);
export const NUMBERS = 'none one two three four five six seven eight nine ten'.split(' ');
const SEEN = 2; // a reading counts from this many examples on
const FAR = 4; // the longest way between two ends

/* Everything learned here is counts, in map.ways:
   ask, thing: which words of the questions are things
   read: what a sentence says to a line, by question, sentence form and direction
   rec: how often a choice was right */
export const newWays = () => ({ asks: {}, words: {}, thing: {}, read: {}, rec: {} });
const waysOf = map => (map.ways ??= newWays());
export const note = (table, key, what) => {
  const r = (table[key] ??= {});
  r[what] = (r[what] ?? 0) + 1;
  r['#'] = (r['#'] ?? 0) + 1;
};
export const top = r => {
  let best = null;
  for (const k in r) if (k !== '#' && (best === null || r[k] > r[best])) best = k;
  return best;
};
export const record = (w, key, right) => {
  const r = (w.rec[key] ??= [0, 0]);
  r[0] += right ? 1 : 0;
  r[1]++;
};
export const share = (w, key) => {
  const r = w.rec[key] ?? [0, 0];
  return (r[0] + 0.5) / (r[1] + 2);
};

/* ===== Things =====
   A thing is a word that questions of one frame change ("Where is Mary", "Where is John"), and that then stands in the story. */
const frameOf = l => l.filter(x => LITTLE.has(x)).join(' ');
function noteWords(w, p) {
  const words = low(p.ask).split(' ');
  const frame = frameOf(words);
  const told = new Set(p.story.flatMap(s => low(s).split(' ')).map(same));
  w.asks[frame] = (w.asks[frame] ?? 0) + 1;
  for (const x of new Set(words.filter(x => !LITTLE.has(x) && x !== ',').map(same))) {
    const r = (w.words[x] ??= { told: 0, n: 0, in: {} });
    r.n++;
    if (told.has(x)) r.told++;
    r.in[frame] = (r.in[frame] ?? 0) + 1;
    const often = Math.min(...Object.keys(r.in).map(f => (w.asks[f] > 5 ? r.in[f] / w.asks[f] : 1)));
    if (r.n >= SEEN && r.told / r.n >= 0.84 && often < 0.8) w.thing[x] = 1;
    else delete w.thing[x];
  }
  w.key = Object.keys(w.thing).sort().join(' ');
}
/* A text with its things taken out: { form, items }. Things side by side are one, as in "pink square". */
function split(text, thing) {
  const items = [];
  const form = [];
  let open = false;
  for (const x of low(text).split(' ')) {
    const s = same(x);
    if (!LITTLE.has(x) && thing[s]) {
      if (open) items[items.length - 1] += ' ' + s;
      else {
        items.push(s);
        form.push('[' + items.length + ']');
      }
      open = true;
    } else {
      form.push(x);
      open = false;
    }
  }
  return { form: form.join(' '), items };
}
const views = new WeakMap();
export function viewOf(w, p) {
  let by = views.get(p.story);
  if (!by) views.set(p.story, (by = new Map()));
  const key = w.key + '|' + p.ask;
  let v = by.get(key);
  if (!v) by.set(key, (v = { ask: split(p.ask, w.thing), lines: p.story.map((s, i) => ({ at: i, ...split(s, w.thing) })) }));
  return v;
}
export const pairs = l => l.items.flatMap((a, i) => l.items.flatMap((b, j) => (i !== j && a !== b ? [[i, j]] : [])));
export const sayForm = (l, i, j) => l.form + '|' + i + '>' + j;

/* ===== End to end =====
   The first line takes the newest sentence about the thing asked for and finds who has to do with it. The next line follows
   that one to the answer: as things are now, or as they were then. Which of the two is learned for each form of sentence. */
function* links(w, v, ask, x, until) {
  const first = v.lines.findLast(l => l.at <= until && l.items.includes(x) && l.items.length > 1);
  if (!first) return;
  const i = first.items.indexOf(x);
  for (let j = 0; j < first.items.length; j++) {
    if (j === i) continue;
    const who = first.items[j];
    for (const mode of ['now', 'then']) {
      const end = mode === 'now' ? until : first.at;
      const next = v.lines.findLast(
        l => l.at <= end && l !== first && l.items.includes(who) && pairs(l).some(([a, b]) => l.items[a] === who && leads(w, ask, l, a, b))
      );
      if (!next) continue;
      const [, b] = pairs(next).find(([a, b]) => next.items[a] === who && leads(w, ask, next, a, b));
      yield { first, who, mode, next, answer: next.items[b], key: ask + '|' + sayForm(first, i, j) + '|' + mode };
    }
  }
}
const leads = (w, ask, l, a, b) => {
  const r = w.read['leads|' + ask + '|' + sayForm(l, a, b)];
  return r && r['#'] >= SEEN && (r.yes ?? 0) / r['#'] > 0.12;
};
function chainOnce(w, v, ask, x, until) {
  let best = null;
  for (const c of links(w, v, ask, x, until)) {
    const s = share(w, 'chain|' + c.key);
    if (!best || s > best.s) best = { ...c, s };
  }
  return best;
}
const chain = {
  think(w, p, v) {
    if (v.ask.items.length !== 1) return null;
    const c = chainOnce(w, v, v.ask.form, v.ask.items[0], Infinity);
    if (!c) return null;
    return {
      answer: c.answer,
      used: [c.first.at, c.next.at],
      sign: 'chain ' + c.key,
      tell: () => [
        { line: v.ask.items[0], says: [p.story[c.first.at], `So follow ${c.who}, as things ${c.mode === 'now' ? 'are now' : 'were then'}.`] },
        { line: c.who, says: [p.story[c.next.at]] },
        { meet: `${v.ask.items[0]} is where ${c.who} ${c.mode === 'now' ? 'is' : 'was'}: ${c.answer}.` }
      ]
    };
  },
  learn(w, p, v, answer) {
    if (v.ask.items.length !== 1) return;
    const ask = v.ask.form;
    const newest = new Set();
    for (const l of v.lines.toReversed())
      for (const [a, b] of pairs(l)) {
        const k = sayForm(l, a, b);
        if (newest.has(k + l.items[a])) continue;
        newest.add(k + l.items[a]);
        note(w.read, 'leads|' + ask + '|' + k, l.items[b] === answer ? 'yes' : 'no');
      }
    for (const c of links(w, v, ask, v.ask.items[0], Infinity)) record(w, 'chain|' + c.key, c.answer === answer);
  }
};

/* ===== From both ends =====
   Two lines take turns, one step each, until they reach the same thing. Then the way between the ends is read from the first
   to the last: each sentence on it gives a word, or speaks for one of the answers. */
export function wayBetween(v) {
  const [a, b] = [v.ask.items[0], v.ask.items.at(-1)];
  if (v.ask.items.length !== 2 || a === b) return null;
  const from = [new Map([[a, []]]), new Map([[b, []]])];
  const edge = [[a], [b]];
  for (let n = 0; n < FAR; n++) {
    const side = n % 2;
    const next = [];
    for (const x of edge[side])
      for (const l of v.lines.toReversed())
        for (const [i, j] of pairs(l)) {
          if (l.items[i] !== x || from[side].has(l.items[j])) continue;
          from[side].set(l.items[j], [...from[side].get(x), { l, i, j }]);
          next.push(l.items[j]);
        }
    edge[side] = next;
    const met = next.find(x => from[1 - side].has(x));
    if (met) {
      const back = from[1].get(met);
      const path = [...from[0].get(met), ...back.toReversed().map(({ l, i, j }) => ({ l, i: j, j: i }))];
      return { a, b, met, path, left: from[0].get(met).length };
    }
  }
  return null;
}
const readKey = (v, h) => 'ends|' + v.ask.form + '|' + sayForm(h.l, h.i, h.j);
const tellEnds = (p, v, m, words, answer) => () => {
  const say = (h, k) => p.story[h.l.at] + (words ? ` So from ${h.l.items[h.i]} to ${h.l.items[h.j]}: ${words[k]}.` : '');
  const all = m.path.map(say);
  return [
    { line: m.a, says: all.slice(0, m.left) },
    { line: m.b, says: all.slice(m.left).reverse() },
    { meet: `Both reach ${m.met}. Put in order: ${answer}.` }
  ];
};
const endsWords = {
  think(w, p, v) {
    const m = wayBetween(v);
    if (!m) return null;
    const words = m.path.map(h => {
      const r = w.read[readKey(v, h)];
      return r && r['#'] >= SEEN ? top(r) : null;
    });
    if (words.some(x => x === null)) return null;
    const answer = words.join(' ');
    return { answer, used: m.path.map(h => h.l.at), sign: 'way of ' + m.path.length, tell: tellEnds(p, v, m, words, answer) };
  },
  learn(w, p, v, answer) {
    const m = wayBetween(v);
    const words = answer.split(' ');
    if (m && words.length === m.path.length) m.path.forEach((h, k) => note(w.read, readKey(v, h), words[k]));
  }
};
const endsVote = {
  think(w, p, v) {
    const m = wayBetween(v);
    if (!m) return null;
    let best = null;
    for (const h of m.path) {
      const r = w.read['vote|' + readKey(v, h)];
      if (!r || r['#'] < SEEN) continue;
      const a = top(r);
      const s = r[a] / (r['#'] + 1);
      if (!best || s > best.s) best = { a, s };
    }
    return best && { answer: best.a, used: m.path.map(h => h.l.at), sign: best.s > 0.8 ? 'clear' : 'unclear', tell: tellEnds(p, v, m, null, best.a) };
  },
  learn(w, p, v, answer) {
    const m = wayBetween(v);
    if (m) for (const h of m.path) note(w.read, 'vote|' + readKey(v, h), answer);
  }
};

/* ===== Gathered =====
   One line for each thing that is told together with what was asked. Its newest sentence says whether it belongs. */
function around(v) {
  const x = v.ask.items[0];
  if (v.ask.items.length !== 1) return null;
  const all = new Map();
  for (const l of v.lines)
    for (const [i, j] of pairs(l))
      if (l.items[i] === x) {
        const had = all.get(l.items[j]);
        all.set(l.items[j], { l, i, j, since: had?.since ?? l.at });
      }
  return all;
}
const holdKey = (ask, h) => 'hold|' + ask + '|' + sayForm(h.l, h.i, h.j);
function belongs(w, v, ask) {
  const all = around(v);
  if (!all?.size) return null;
  const out = [];
  for (const [x, h] of all) {
    const r = w.read[holdKey(ask, h)];
    if (!r || r['#'] < SEEN) continue;
    out.push({ x, ...h, yes: (r.yes ?? 0) / r['#'] > 0.5 });
  }
  return out.length ? out : null;
}
const tellGather = (p, l, end) => () => [
  ...l.map(h => ({ line: h.x, says: [p.story[h.l.at], h.yes ? 'So it belongs.' : 'So it does not belong.'] })),
  { meet: end }
];
const gatherList = {
  think(w, p, v) {
    const l = belongs(w, v, v.ask.form);
    if (!l) return null;
    const names = l.filter(h => h.yes).sort((a, b) => a.l.at - b.l.at).map(h => h.x);
    const empty = w.read['empty|' + v.ask.form];
    const answer = names.length ? names.join(',') : empty && top(empty);
    return answer && { answer, used: l.map(h => h.l.at), sign: names.length ? 'some' : 'nothing', tell: tellGather(p, l, `Together: ${answer}.`) };
  },
  learn(w, p, v, answer) {
    const all = around(v);
    if (!all) return;
    const list = answer.split(/ ?, ?/).map(same);
    let any = false;
    for (const [x, h] of all) {
      const yes = list.includes(x);
      any ||= yes;
      note(w.read, holdKey(v.ask.form, h), yes ? 'yes' : 'no');
    }
    if (!any) note(w.read, 'empty|' + v.ask.form, answer);
  }
};
/* Counting borrows what another question has taught: "What is Mary carrying?" tells what belongs, and code counts it. */
const lenders = w => [...new Set(Object.keys(w.read).filter(k => k.startsWith('empty|')).map(k => k.slice(6)))];
const gatherCount = {
  think(w, p, v) {
    if (v.ask.items.length !== 1) return null;
    let best = null;
    for (const ask of lenders(w)) {
      const s = share(w, 'count|' + v.ask.form + '|' + ask);
      if (s > 0.3 && (!best || s > best.s)) best = { ask, s };
    }
    const l = best && belongs(w, v, best.ask);
    if (!l) return null;
    const n = l.filter(h => h.yes).length;
    return { answer: NUMBERS[n], used: l.map(h => h.l.at), sign: 'count', tell: tellGather(p, l, `Counted: ${NUMBERS[n]}.`) };
  },
  learn(w, p, v, answer) {
    if (v.ask.items.length !== 1 || !NUMBERS.includes(answer)) return;
    for (const ask of lenders(w)) {
      const l = belongs(w, v, ask);
      if (l) record(w, 'count|' + v.ask.form + '|' + ask, NUMBERS[l.filter(h => h.yes).length] === answer);
    }
  }
};

/* ===== At every moment =====
   One line for each moment asks the same smaller question, end to end. In a row they show what changed, and in what order. */
const PICK = { 'the one before': [-1], 'the one after': [1] };
function row(w, v, ask, x) {
  const out = [];
  for (const l of v.lines) {
    if (!l.items.length) continue;
    const c = chainOnce(w, v, ask, x, l.at);
    if (c && c.answer !== out.at(-1)?.answer) out.push({ at: l.at, answer: c.answer, c });
  }
  return out;
}
const asksChain = w => [...new Set(Object.keys(w.rec).filter(k => k.startsWith('chain|')).map(k => k.split('|')[1]))];
const spot = (list, y, by) => {
  const k = list.findLastIndex(m => m.answer === y);
  return k < 0 ? null : (list[k + by] ?? null);
};
const moments = {
  think(w, p, v) {
    if (v.ask.items.length !== 2) return null;
    let best = null;
    for (const ask of asksChain(w))
      for (const pick in PICK) {
        const s = share(w, ['moments', v.ask.form, ask, pick].join('|'));
        if (s > 0.3 && (!best || s > best.s)) best = { ask, pick, s };
      }
    if (!best) return null;
    const [x, y] = v.ask.items;
    const list = row(w, v, best.ask, x);
    const got = spot(list, y, PICK[best.pick][0]);
    if (!got) return null;
    return {
      answer: got.answer,
      used: list.map(m => m.at),
      sign: 'moments',
      tell: () => [
        ...list.map(m => ({ line: 'After line ' + (m.at + 1), says: [p.story[m.at], `${best.ask.replace('[1]', x)}? ${m.answer}.`] })),
        { meet: `In a row: ${list.map(m => m.answer).join(', ')}. ${best.pick[0].toUpperCase() + best.pick.slice(1)} ${y}: ${got.answer}.` }
      ]
    };
  },
  learn(w, p, v, answer) {
    if (v.ask.items.length !== 2) return;
    const [x, y] = v.ask.items;
    for (const ask of asksChain(w)) {
      const list = row(w, v, ask, x);
      if (list.length < 2) continue;
      for (const pick in PICK) record(w, ['moments', v.ask.form, ask, pick].join('|'), spot(list, y, PICK[pick][0])?.answer === answer);
    }
  }
};

const ALL = [
  ['chain', 'chain', chain, 'Follow one thing to the next'],
  ['ends words', 'ends', endsWords, 'Start from both ends and put the way in words'],
  ['ends vote', 'ends', endsVote, 'Start from both ends and see which answer the way speaks for'],
  ['gather list', 'gather', gatherList, 'Follow every thing around it and bring them together'],
  ['gather count', 'gather', gatherCount, 'Follow every thing around it and count'],
  ['moments', 'moments', moments, 'Ask it at every moment and put the answers in a row']
].map(([id, part, way, name]) => ({ part, way, name, step: { id: 'way ' + id, if: [], then: { kind: 'answer', text: '[z]' }, way: name } }));
const right = p => low(p.answer).split(' ').map(same).join(' ').replace(/ , /g, ',');

/* What story.mjs calls: the ways that can say something here, as options beside its steps, and what practice teaches them. */
const listOf = map =>
  WAY.made
    ? (map.made ?? []).map(m => ({ part: m.part, step: stepOfMade(m), think: (w, p, v) => thinkMade(m, w, p, v, map.made), learn: (w, p, v, a) => learnMade(m, w, p, v, a, map.made) }))
    : ALL.filter(a => WAY[a.part]).map(({ way, step }) => ({ step, ...way }));
const fitKey = (v, id) => 'fit|' + v.ask.form + '|' + id;
/* The same form of question can be about a person or a thing, or told with or without times of day. So it also looks at how the
   newest sentence about the first thing asked is told. With few examples of that, the form of the question counts more. */
const toldKey = (v, id) => {
  const x = v.ask.items[0];
  const l = (v.told ??= v.lines.findLast(l => l.items.includes(x)) ?? {});
  return 'told|' + v.ask.form + '|' + l.form + '|' + l.items?.indexOf(x) + '|' + id;
};
const FEW_TOLD = 4;
const fits = (w, v, id) => {
  const r = w.rec[toldKey(v, id)] ?? [0, 0];
  return (r[0] + FEW_TOLD * share(w, fitKey(v, id))) / (r[1] + FEW_TOLD);
};
/* Careful: a way is offered if it is right at least now and then, more often than the one path, and not far behind the best way. */
const LEAST = 0.25;
function worthIt(w, v, all) {
  const l = all.filter(x => x.r).map(x => ({ ...x, fit: fits(w, v, x.step.id) }));
  const least = Math.max(LEAST, fits(w, v, 'path'), ...l.map(x => x.fit / 2));
  return l.filter(x => x.fit >= least);
}
const noteFit = (w, v, id, right) => {
  lately(w, fitKey(v, id), right);
  lately(w, toldKey(v, id), right);
};
/* Newer tries count more, because the map gets better. */
export const lately = (w, key, right) => {
  const r = (w.rec[key] ??= [0, 0]);
  r[0] = 0.97 * r[0] + (right ? 1 : 0);
  r[1] = 0.97 * r[1] + 1;
};
export const WAYS = {
  options(map, th, learning) {
    const w = waysOf(map);
    const v = viewOf(w, th.puzzle);
    /* In practice it goes by its one path half of the time, or it would never find out which of the two is better. */
    if (WAY.careful && learning && chance(map.seed, 71, map.seen) < 0.5) return [];
    /* What the ways say changes only with practice, and a story is often thought about many times in between. */
    const made = map.made?.length ?? 0;
    if (v.said?.w !== w || v.said.n !== w.n || v.said.made !== made) {
      const all = listOf(map).filter(x => !x.part).map(x => ({ step: x.step, r: x.think(w, th.puzzle, v) }));
      v.said = { w, n: w.n, made, all: WAY.careful ? worthIt(w, v, all) : all.filter(x => x.r) };
    }
    return v.said.all.map(({ step, r }) => {
      const took = r.used.map(i => th.lines[i]);
      const signs = [r.sign, ...th.style];
      return { id: step.id, step, signs, f: { env: { '[z]': r.answer }, text: r.answer, took, when: Math.max(0, ...took.map(l => l.when)), signs, tell: r.tell } };
    });
  },
  /* A copy of the map, made to judge a step, reads with what the map knows and learns nothing new about reading. */
  learn(map, p, th) {
    if (map.copy) return;
    const w = waysOf(map);
    w.n = (w.n ?? 0) + 1;
    const v = viewOf(w, p);
    if (WAY.careful && !th.hops.some(h => h.id.startsWith('way '))) noteFit(w, v, 'path', isRight(th));
    for (const x of listOf(map)) teach(w, p, v, x);
    noteWords(w, p);
  }
};
/* One way learns from one puzzle. Whether it would have been right is noted before it learns from the answer. */
export function teach(w, p, v, x) {
  if (WAY.careful) {
    const r = x.think(w, p, v);
    noteFit(w, v, x.step.id, !!r && isRight({ answer: r.answer, puzzle: p }));
  }
  x.learn(w, p, v, right(p));
}
