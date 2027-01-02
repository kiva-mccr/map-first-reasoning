// The page's engine with +Relay put in. A puzzle that has `read` (facts an LLM read from a story) gets six more steps,
// and the map sees a few plain signs about those facts when it picks one. Which step comes when is learned, in the same
// way as for every other step. Without `read` nothing changes (node check.mjs).
import { read } from '../../parts.mjs';
import { near, pairsOf, suspects } from '../thinking/better.mjs';
import { namesIn, tidy } from '../thinking/tidy.mjs';
import { known, pieces } from '../thinking/ask.mjs';
import { engineText } from '../engine-2.16.mjs';
import { finishing } from '../rooms/finish.mjs';

const swap = (s, a, b) => {
  if (s.split(a).length !== 2) throw new Error('Expected once in the engine: ' + a.slice(0, 80));
  return s.replace(a, () => b);
};
export const sentencesOf = story => pieces(story, 1).map(([now]) => now);
const has = (s, name) => new RegExp(`\\b${name.replace(/\W/g, '.')}\\b`).test(s);

const STEPS = String.raw`
const NOT_SURE = "I'm not sure";
const READ_STEPS = [
  { id: 'join', name: 'Join two facts', text: '[one], and [two]. So [new].', makes: 'fact', blanks: { one: ['whole', 'fact'], two: ['whole', 'fact'], new: ['open'] } },
  { id: 'other', name: 'Try another way', text: 'Is there another way from [X] to [Y]?', makes: 'goal', blanks: { X: ['copy', 'question'], Y: ['copy', 'question'] } },
  { id: 'clash', name: 'Notice a clash', text: '[one] and [two] do not go together.', makes: 'note', blanks: { one: ['whole', 'fact'], two: ['whole', 'fact'] } },
  { id: 'reread', name: 'Read a sentence again', text: 'Read again: [line] It says: [facts].', makes: 'fact', blanks: { line: ['open'], facts: ['open'] } },
  { id: 'tell', name: 'State the answer', text: 'So the answer is [thing].', makes: 'answer', blanks: { thing: ['copy', 'fact'] } },
  { id: 'unsure', name: 'Say so when unsure', text: 'So the answer is [thing].', makes: 'answer', blanks: { thing: ['open'] } }
].map(t => ({ version: 1, kind: 'method', status: 'taught', triggers: [], needs: ['question'], ...t }));
for (const t of READ_STEPS) T[t.id] = t;
/* For a story of happenings: what is so now, read off the board. One thing at a time, starting from what was asked. */
const LOOK = { version: 1, id: 'look', name: 'See what is so now', kind: 'method', status: 'taught', triggers: [], needs: ['question'], text: 'Now [fact].', makes: 'fact', blanks: { fact: ['open'] } };
T.look = LOOK;
function look(th) {
  const have = new Set(th.lines.map(l => low_(l.sentence)));
  const p = th.puzzle;
  if (p.nowRooms) return lookFrom(th, have);
  const about = low_(p.ask + ' ' + th.lines.filter(l => l.template === 'look').map(l => l.sentence).join(' ')).split(/[^a-z]+/);
  for (const [who, fact, line] of [...p.now].reverse()) {
    const sentence = 'Now ' + fact + '.';
    if (!about.includes(who.toLowerCase()) || have.has(low_(sentence))) continue;
    return { label: 'look' + th.lines.length, base: 'look', fillers: [{ blank: 'fact', words: fact, line }], from: [line], swaps: [], sentence };
  }
  return null;
}
/* In escape rooms (../rooms/look.mjs) names can have more than one word, and the thing to look for may be one the map
   worked out. So it starts from its newest thought and goes back to the question. */
function lookFrom(th, have) {
  const p = th.puzzle;
  const mine = th.lines.slice(p.story.length).map(l => l.sentence).reverse();
  for (const text of [...mine, p.ask].map(low_))
    for (const [who, fact, line] of p.now) {
      const sentence = 'Now ' + fact + '.';
      if (have.has(low_(sentence)) || !new RegExp('\\b' + low_(who) + '\\b').test(text)) continue;
      return { label: 'look' + th.lines.length, base: 'look', fillers: [{ blank: 'fact', words: fact, line }], from: [line], swaps: [], sentence };
    }
  return null;
}
const low_ = s => s.toLowerCase();
const READ_IDS = READ_STEPS.map(t => t.id);
const own = id => READ_IDS.includes(id);
`;

/* The state of a thought is kept on its lines, so going back to an earlier line also goes back to what was known there.
     facts      what was read, as it stands now
     again      sentences read again
     ends       conclusions about the two people asked about: { word, sure, line, pairs }
     way        the joins of the way it is on, and how many are done */
const CHECKS = ['reread', 'other', 'clash'];
export function engine({ near: dropFar = true, idle = 0.25, rooms = false, ends = false } = {}) {
  let s = engineText('2.24'); // the two changes of ../rooms/finish.mjs are in the page since 2.25
  if (rooms) {
    // the shared board also reads the lines of the escape rooms
    s = swap(s, 'const CARDS = [', String.raw`const CARDS = [
  [/^to (.+) , you need to (.+)$/, ['aim', 'need']],
  [/^it is too late to (.+) after you (.+)$/, ['lost', 'after']],
  [/^you need to (.+) before you (.+)$/, ['need', 'after']],
  [/^(.+?) put down (.+) in (.+)$/, ['who', 'what', 'where']],
  [/^(.+?) opens (.+)$/, ['who', 'what']],
  [/^(.+?) gets you (.+)$/, ['who', 'what']],`);
    s = swap(s, 'const CHANGES = [', String.raw`const CHANGES = [
  [/^(.+?) put down (.+) in (.+)$/, m => ['where is ' + m[2], m[3]]],`);
    // a thing that somebody carried along is where they went
    if (ends) s = swap(s, "  !!boardOf(th.puzzle).end['where is ' + w] ||", "  !!boardOf(th.puzzle).end['where is ' + w] ||\n  !!boardOf(th.puzzle).end['where is ' + boardOf(th.puzzle).end['who has ' + w]?.is] ||");
    // and a fact about where something is doesn't hold once the story moved it
    if (ends) s = swap(s, "  if (PAST.has(id)) return true;", `  if (id === 'follows')
    for (const l of took) {
      const m = l.n <= th.puzzle.story.length && /^(the \\S+(?: \\S+)?) is in the /.exec(l.text);
      if (m && ['', 'then '].some(t => boardOf(th.puzzle).end['where is ' + t + m[1]]?.since > l.n)) return false;
    }
  if (PAST.has(id)) return true;`);
    // what was put somewhere else since is no longer where it was put first
    if (ends) s = swap(s, "(id === 'stays' || end", "((id === 'stays' && !/ put down .+ in /.test(took[0].text)) || end");
  }
  s = swap(s, 'T[LAST_CHECK.id] = LAST_CHECK;', 'T[LAST_CHECK.id] = LAST_CHECK;' + STEPS);
  s = swap(s, '  if (t === LAST_CHECK) return lastCheck(th);', '  if (own(t.id)) return READER.fill(map, t, th);\n  if (t === LOOK) return look(th);\n  if (t === LAST_CHECK) return lastCheck(th);');
  s = swap(s, "...(SET.unused === 'on' && !model ? [LAST_CHECK] : [])\n  ]) {", "...(SET.unused === 'on' && !model && !th.puzzle.read ? [LAST_CHECK] : []),\n    ...(th.puzzle.read ? READ_STEPS : []),\n    ...(th.puzzle.now ? [LOOK] : [])\n  ]) {\n    if (th.puzzle.read && (t.id === 'answer' || t.id === 'follows')) continue; // join and tell stand in for these");
  s = swap(s, "    SET.board === 'on' && SET.fill === 'memory' && !model ? MEM", "    th.puzzle.read ? (READER.blind ? [NO_SIGN] : READER.signs(map, th)) : SET.board === 'on' && SET.fill === 'memory' && !model ? MEM");
  s = swap(s, "for (const id of [...TO, ...(SET.unused", "for (const id of [...TO, ...(th.puzzle.read ? READ_IDS : []), ...(th.puzzle.now ? ['look'] : []), ...(SET.unused");
  s = swap(s, "  if (SET.board === 'on') {\n    const hops", "  if (SET.board === 'on' || th.puzzle.read) {\n    const hops");
  s = swap(s, '  const right = isRight(th);\n  const ranOut', '  const right = th.puzzle.read ? READER.goodEnd(th) : isRight(th);\n  const ranOut');
  s = swap(s, 'new Set(th.hops.map(h => h.line)) : restedOn(th);', 'new Set(th.hops.map(h => h.line)) : restedOn(th);\n  if (th.puzzle.read) READER.worth(th, rested);');
  s = swap(s, '  map.routes[route] = rate + ROUTE_PACE', '  if (th.puzzle.read) READER.idle(map, th, rested);\n  map.routes[route] = rate + ROUTE_PACE');
  s = swap(s, 'th.hops.length >= SET.maxHops) {', 'th.hops.length >= mostHops(th)) {');
  s = swap(s, 'th.hops.length >= SET.maxHops) th.done', 'th.hops.length >= mostHops(th)) th.done');
  s = swap(s, 'function startThread(p) {', "const NO_SIGN = 'nothing is looked at';\nconst mostHops = th => (th.puzzle.read ? 40 : SET.maxHops);\nfunction startThread(p) {");
  s = swap(s, 'new Set([...CROWD, LAST_CHECK.id])', 'new Set([...CROWD, LAST_CHECK.id, LOOK.id])');
  s = swap(s, "  carries: '[thing] is in [place]',", "  look: '[fact]',\n  carries: '[thing] is in [place]',");
  if (ends) s = finishing(s, ends);
  const E = new Function(
    'READER',
    s + '\nreturn { SET, MEM, T, PRACTICE, SHORT, FRESH, HELD, THINKING, newMap, solve, solveSteps, later, isRight, shuffled, restedOn, chance, plain, NOT_SURE, startThread, saveMap };'
  );
  const R = new Function(
    `${read('src/relay/map.js')}\nreturn { HOW, practise, think, usedIn, asSentence, weighed, trust };`
  )();

  const pairKey = f => [f[0], f[2]].sort().join('|');
  const factKey = f => f.join('|');
  const sameFacts = (a, b) => a.length === b.length && a.every(f => b.some(g => factKey(f) === factKey(g)));
  const said = ([a, w, b]) => `${a} is the ${w} of ${b}`;
  const kept = new WeakMap();
  const once = (obj, name, make) => {
    let m = kept.get(obj);
    if (!m) kept.set(obj, (m = {}));
    return (m[name] ??= { v: make() }).v;
  };

  /* What the map knows about joining (the steps of today's Relay) and which words go together. */
  const READER = { skill: null, pairs: null, blind: false, missing: new Set() };
  const begin = th =>
    once(th.puzzle, 'begin', () => {
      const facts = dropFar ? near(th.puzzle.text, th.puzzle.read) : th.puzzle.read;
      return { facts, again: [], ends: [], way: wayFrom(facts, th.puzzle, [], 0), focus: null };
    });
  const stateOf = th => th.lines.findLast(l => l.state)?.state ?? begin(th);

  /* The surest way to an answer that uses none of the facts in `without`. */
  function wayFrom(facts, p, without, done) {
    const r = R.think({ steps: READER.skill }, facts.filter(f => !without.includes(pairKey(f))), p.asked);
    if (r.answer === null) return null;
    const joins = R.usedIn(r.last);
    const pairs = new Set();
    const walk = f => (f.from ? f.from.forEach(walk) : pairs.add(pairKey([f.who, f.word, f.whom])));
    walk(r.last);
    return { joins, done, word: r.answer, sure: r.sure, pairs: [...pairs], read: !joins.length };
  }
  /* After a fact changed, joins that still rest on facts that stand need not be written again. */
  function carryOn(th, facts, p) {
    const stands = new Set(facts.map(said));
    for (const l of th.lines)
      if (l.template === 'join' && l.fillers.slice(0, 2).every(f => stands.has(f.words))) stands.add(l.fillers[2].words);
    const way = wayFrom(facts, p, [], 0);
    if (!way) return { way };
    const joins = way.joins.filter(j => !stands.has(R.asSentence(j)));
    if (joins.length || way.read) return { way: { ...way, joins } };
    const text = `${p.asked[0]} is the ${way.word} of ${p.asked[1]}`;
    const line = th.lines.findLast(l => l.template === 'join' && l.says?.includes(text))?.n;
    return { way: null, ends: [{ word: way.word, sure: way.sure, line, pairs: way.pairs, text }] };
  }
  const clashes = st =>
    once(st, 'clash', () => {
      const out = [];
      const at = Map.groupBy(st.facts, pairKey);
      for (const list of at.values())
        for (const a of list)
          for (const b of list)
            if (a !== b && a[0] === b[0] && a[1] !== b[1]) out.push([a, b]);
            else if (a[0] === b[2] && a[0] < b[0] && oddPair(a[1], b[1])) out.push([a, b]);
      return out;
    });
  const oddPair = (w, v) => (READER.pairs.both.get(w + '|' + v) ?? 0) / ((READER.pairs.alone.get(w) ?? 0) + 1) < 0.1;
  const lines = p => once(p, 'lines', () => sentencesOf(p.text));
  const leftOut = (st, p) => {
    const people = once(p, 'people', () => namesIn(p.text));
    return people.some(n => !st.facts.some(f => f[0] === n || f[2] === n));
  };
  const agree = st => st.ends.length > 1 && st.ends.every(e => e.word === st.ends[0].word);
  const best = st => [...new Set(st.ends.map(e => e.word))].map(w => st.ends.filter(e => e.word === w)).sort((a, b) => b.length - a.length || b[0].sure - a[0].sure)[0];

  /* The sentence most worth reading again: one that looks misread, then one the way rests on, least sure first. */
  const nextToRead = (st, p) =>
    once(st, 'next', () => {
      const open = lines(p).filter(l => !st.again.includes(l) && (!p.again[l] || p.again[l].length));
      const odd = suspects(p.text, st.facts, READER.pairs).filter(l => open.includes(l));
      if (odd.length) return odd[0];
      const sure = new Map(R.weighed(READER.skill, st.facts).map(f => [pairKey([f.who, f.word, f.whom]), f.sure]));
      const used = [...new Set([...st.ends.flatMap(e => e.pairs), ...(st.way?.pairs ?? [])])].sort((a, b) => (sure.get(a) ?? 1) - (sure.get(b) ?? 1));
      for (const pair of used) {
        const line = open.find(l => pair.split('|').every(n => has(l, n)));
        if (line) return line;
      }
      return used.length ? null : (open[0] ?? null); // no way at all: any sentence may be the one
    });

  const at = (th, text) => th.lines.find(l => l.says?.includes(text) || l.sentence === text)?.n ?? null;
  READER.fill = (map, t, th) => {
    const st = stateOf(th);
    const p = th.puzzle;
    const make = (words, state, more = {}) => {
      const fillers = Object.entries(words).map(([blank, w]) => ({ blank, words: w, line: at(th, w) }));
      const sentence = t.text.replace(/\[(.+?)\]/g, (_, b) => words[b]);
      return { label: t.id + th.lines.length, base: t.id, fillers, from: fillers.map(f => f.line).filter(Boolean), swaps: [], sentence, state, ...more };
    };
    if (t.id === 'join') {
      const w = st.way;
      if (!w || w.done >= w.joins.length) return null;
      const j = w.joins[w.done];
      const text = R.asSentence(j);
      const last = w.done + 1 === w.joins.length;
      const line = th.lines.length + 1;
      return make({ one: R.asSentence(j.from[0]), two: R.asSentence(j.from[1]), new: text }, {
        ...st,
        way: last ? null : { ...w, done: w.done + 1 },
        ends: last ? [...st.ends, { word: w.word, sure: w.sure, line, pairs: w.pairs, text }] : st.ends
      }, { says: [text] });
    }
    if (t.id === 'other') {
      if (!st.ends.length || st.way || st.looked) return null;
      const way = wayFrom(st.facts, p, st.ends.flatMap(e => e.pairs), 0);
      return make({ X: p.asked[0], Y: p.asked[1] }, { ...st, way: way?.joins.length ? way : null, looked: !way, tried: true });
    }
    if (t.id === 'clash') {
      const [pair] = clashes(st);
      if (pair && !st.noticed) return make({ one: said(pair[0]), two: said(pair[1]) }, { ...st, noticed: true });
      if (st.ends.length > 1 && !agree(st) && !st.noticedEnds) {
        const [a, b] = [st.ends[0], st.ends.find(e => e.word !== st.ends[0].word)];
        return make({ one: a.text, two: b.text }, { ...st, noticedEnds: true });
      }
      return null;
    }
    if (t.id === 'reread') {
      const line = nextToRead(st, p);
      if (!line) return null;
      const again = p.again[line];
      if (!again) {
        READER.missing.add(line); // the LLM hasn't read this one alone yet: trial.mjs asks, and thinks again
        return null;
      }
      const facts = [...new Map([...st.facts.filter(f => !(has(line, f[0]) && has(line, f[2]))), ...again].map(f => [factKey(f), f])).values()];
      const same = sameFacts(facts, st.facts);
      const next = { ...st, facts, again: [...st.again, line] };
      if (!same) Object.assign(next, { ends: [], looked: false, noticed: false, noticedEnds: false, ...carryOn(th, facts, p) });
      return make({ line, facts: again.map(said).join('; ') }, next, { says: again.map(said) });
    }
    if (t.id === 'tell') {
      const group = st.ends.length ? best(st) : null;
      if (group) {
        const r = make({ thing: group[0].word }, st);
        r.fillers = group.map(e => ({ blank: 'thing', words: e.word, line: e.line }));
        return r;
      }
      return st.way?.read && !st.way.joins.length ? { ...make({ thing: st.way.word }, st), fillers: [{ blank: 'thing', words: st.way.word, line: null }] } : null;
    }
    return make({ thing: E_.NOT_SURE }, st); // unsure
  };
  /* Plain sentences about what the facts look like now. */
  READER.signs = (map, th) => {
    const st = stateOf(th);
    const answer = !st.ends.length
      ? st.way ? 'it is on a way to an answer' : 'it sees no way to an answer'
      : st.way ? 'it has an answer and is on another way'
        : st.ends.length === 1 ? (st.looked ? 'there is only one way to the answer' : 'it has one way to the answer')
          : agree(st) ? 'two ways lead to the same answer' : 'two ways lead to different answers';
    const facts = clashes(st).length ? 'two facts do not go together' : leftOut(st, th.puzzle) ? 'someone in the story is in no fact' : 'the facts go together';
    const sure = st.ends.length ? [best(st)[0].sure > 0.6 ? 'the joins on the way nearly always held' : 'the joins on the way did not always hold'] : [];
    return [answer, facts, ...sure, `${answer}, and ${facts}`, st.again.length ? 'a sentence was read again' : 'nothing was read again'];
  };
  /* What counts as a good end when the map learns. "I'm not sure" was good if the answer it had was wrong, or it had none. */
  READER.goodEnd = th => {
    if (th.answer !== E_.NOT_SURE) return E_.isRight(th);
    const st = stateOf(th);
    const word = st.ends.length ? best(st)[0].word : (st.way?.word ?? null);
    return word !== th.puzzle.answer;
  };
  /* What a check was worth. Reading again counts as used if it changed a fact, looking for another way if it found one,
     noticing a clash if a fact changed next. They then share the credit or the blame, as every step that was used. */
  READER.worth = (th, rested) => {
    const lineOf = h => th.lines[h.line - 1];
    const changed = h => {
      if (!h || lineOf(h).template !== 'reread') return false;
      const was = th.lines.slice(0, h.line - 1).findLast(l => l.state)?.state ?? begin(th);
      return was.facts !== lineOf(h).state.facts && !sameFacts(was.facts, lineOf(h).state.facts);
    };
    th.hops.forEach((h, i) => {
      const l = lineOf(h);
      if (!CHECKS.includes(l.template)) return;
      const use = l.template === 'reread' ? changed(h) : l.template === 'other' ? !!l.state.way : changed(th.hops[i + 1]);
      if (use) rested.add(h.line);
      else rested.delete(h.line);
    });
  };
  /* A check that brought nothing cost time, so the pull to it weakens a little, and the signs remember it. */
  READER.idle = (map, th, rested) => {
    if (!idle) return;
    for (const h of th.hops) {
      const id = h.link.split('>')[1];
      if (!CHECKS.includes(id) || rested.has(h.line)) continue;
      const l = map.links[h.link];
      l.strength = Math.max(E_.SET.low, l.strength - E_.SET.rate * idle);
      for (const s of ['any', ...h.signs]) ((map.signs ??= {})[s + '>' + id] ??= [0, 0])[1] += 1;
    }
  };
  const E_ = E(READER);
  return { ...E_, READER, R, pairsOf, tidy, known };
}

/* What is so at the end of a story of happenings, oldest first: [who or what it is about, the fact, its line]. Only the
   set wordings count, which is what the LLM was asked to write. */
export function nowOf(lines) {
  const place = new Map();
  const holder = new Map();
  const left = new Map();
  lines.forEach((s, i) => {
    const t = s.replace(/[.]$/, '');
    let m;
    if ((m = /^(\S+) (?:went to|is in) (.+)$/.exec(t))) place.set(m[1], [m[2], i + 1]);
    else if ((m = /^(\S+) is not in (.+)$/.exec(t))) { if (place.get(m[1])?.[0] === m[2]) place.delete(m[1]); }
    else if ((m = /^(\S+) picked up (.+)$/.exec(t))) { holder.set(m[2], [m[1], i + 1]); left.delete(m[2]); }
    else if ((m = /^(\S+) gave (.+) to (\S+)$/.exec(t))) { holder.set(m[2], [m[3], i + 1]); left.delete(m[2]); }
    else if ((m = /^(\S+) put down (.+)$/.exec(t))) {
      holder.delete(m[2]);
      if (place.has(m[1])) left.set(m[2], [place.get(m[1])[0], i + 1]);
    }
  });
  const thing = t => t.replace(/^the /i, '');
  const the = t => t[0].toUpperCase() + t.slice(1);
  return [
    ...[...place].map(([who, [p, n]]) => [who, `${who} is in ${p}`, n]),
    ...[...holder].map(([t, [who, n]]) => [thing(t), `${who} has ${t}`, n]),
    ...[...left].map(([t, [p, n]]) => [thing(t), `${the(t)} is in ${p}`, n])
  ].sort((a, b) => a[2] - b[2]);
}
