// Ways to meet that the map builds itself, out of small parts. A way is a row of parts, such as
//   first, every, count       start one line at the first thing asked, follow it to everything it is told with, count what belongs
// Lines of thought are { x: the thing it is at, until: the moment up to which it reads, path: the sentences it went along }.
// What a sentence means for a line is counted from practice, for each way apart, as in ways.mjs.
import { same } from '../improver/story.mjs';
import { NUMBERS, note, pairs, record, sayForm, share, top, wayBetween } from './ways.mjs';

/* where: 'start' begins the lines, 'walk' moves them, 'say' makes an answer of them, 'pick' chooses from a row of answers. */
export const PARTS = {
  first: { where: 'start', name: 'start a line at the first thing asked' },
  last: { where: 'start', name: 'start a line at the last thing asked' },
  each: { where: 'start', name: 'start a line at each thing asked' },
  newest: { where: 'walk', name: 'follow the newest sentence' },
  every: { where: 'walk', name: 'split up and follow everything it is told with' },
  then: { where: 'walk', name: 'stay at that moment' },
  fits: { where: 'walk', name: 'stay at that moment or come back to now, whichever fits the sentence' },
  meet: { where: 'walk', name: 'walk on until two lines share a thing' },
  thing: { where: 'say', name: 'say the thing it got to' },
  list: { where: 'say', name: 'say all that belong' },
  count: { where: 'say', name: 'count all that belong' },
  words: { where: 'say', name: 'put the way in words' },
  length: { where: 'say', name: 'count the sentences on the way' },
  vote: { where: 'say', name: 'see which answer the way speaks for' },
  before: { where: 'pick', name: 'take the one before the last thing asked' },
  after: { where: 'pick', name: 'take the one after the last thing asked' },
  oldest: { where: 'pick', name: 'take the first one' },
  latest: { where: 'pick', name: 'take the last one' },
  different: { where: 'pick', name: 'count the different ones' }
};
const ROW = 'row:'; // "row:way 3" asks what way 3 answers, at every moment of the story
export const idOf = parts => 'way ' + parts.join(', ');
export const isRow = m => m.parts[0].startsWith(ROW);
const inner = (m, made) => made?.find(x => x.id === m.parts[0].slice(ROW.length));
export const stepOfMade = m => ({ id: m.id, if: [], then: { kind: 'answer', text: '[z]' }, way: sayMade(m) });
export const sayMade = m => m.parts.map(p => (p.startsWith(ROW) ? `ask “${p.slice(ROW.length + 4)}” at every moment` : PARTS[p].name)).join(', then ');
/* Which part can come next. */
export function nextParts(parts, made) {
  const now = parts.at(-1);
  const by = where => Object.keys(PARTS).filter(k => PARTS[k].where === where);
  if (!now) return [...by('start'), ...(made ?? []).filter(m => m.parts.at(-1) === 'thing').map(m => ROW + m.id)];
  if (now.startsWith(ROW)) return by('pick');
  const where = PARTS[now].where;
  if (where === 'say' || where === 'pick') return [];
  const walked = parts.some(p => p === 'newest' || p === 'every' || p === 'meet');
  const turned = now === 'then' || now === 'fits';
  const walks = by('walk').filter(p => (p === 'then' || p === 'fits' ? walked && !turned && !parts.includes('meet') : p === 'meet' ? parts[0] === 'each' && !walked : !parts.includes('meet')));
  return [...(parts.length < 5 ? walks : []), ...(walked && !turned ? by('say') : [])];
}

const MOST = 60; // lines at once
function run(parts, v, x, until) {
  let lines = [];
  const end = until ?? Infinity;
  for (const p of parts) {
    if (p === 'first' || p === 'last') lines = v.ask.items.length ? [{ x: x ?? v.ask.items.at(p === 'first' ? 0 : -1), until: end, path: [] }] : [];
    else if (p === 'each') lines = v.ask.items.map(y => ({ x: y, until: end, path: [] }));
    else if (p === 'then') lines = lines.map(l => ({ ...l, until: l.path.at(-1).l.at, mode: 'then' }));
    else if (p === 'fits') lines = lines.flatMap(l => [{ ...l, mode: 'now' }, { ...l, until: l.path.at(-1).l.at, mode: 'then' }]);
    else if (p === 'meet') {
      const m = wayBetween(v);
      lines = m ? [{ x: m.b, path: m.path, met: m.met, left: m.left }] : [];
    } else {
      const next = [];
      for (const l of lines) {
        const seen = new Set([l.x, ...l.path.map(h => h.l.items[h.i])]);
        for (let k = v.lines.length - 1; k >= 0; k--) {
          const s = v.lines[k];
          if (s.at > l.until || !s.items.includes(l.x) || l.path.some(h => h.l === s)) continue;
          let any = false;
          for (const [i, j] of pairs(s))
            if (s.items[i] === l.x && !seen.has(s.items[j])) {
              if (p === 'every') seen.add(s.items[j]);
              next.push({ ...l, x: s.items[j], path: [...l.path, { l: s, i, j }] });
              any = true;
            }
          if (any && p === 'newest') break;
        }
      }
      lines = next.slice(0, MOST);
    }
  }
  return lines;
}
const lastForm = l => sayForm(l.path.at(-1).l, l.path.at(-1).i, l.path.at(-1).j);
/* Lines that began the same way: by the same form of sentence, and looking at the same time. */
const group = l => (l.path.length < 2 ? '' : l.path.slice(0, -1).map(h => sayForm(h.l, h.i, h.j)).join(' & ') + '|' + (l.mode ?? ''));
const can = (w, m, ask, l) => {
  const r = w.read[['in', m.id, ask, lastForm(l)].join('|')];
  return r && r['#'] >= 2 ? (r.yes ?? 0) / r['#'] : 0;
};
const newest = l => l.reduce((a, b) => (b.path.at(-1).l.at > a.path.at(-1).l.at ? b : a));
function ends(w, m, ask, lines) {
  const by = Map.groupBy(lines.filter(l => can(w, m, ask, l) > 0.12), group);
  return [...by].map(([key, l]) => ({ key: ['group', m.id, ask, key].join('|'), line: newest(l) }));
}
function thingAt(w, m, v, ask, x, until) {
  let best = null;
  for (const e of ends(w, m, ask, run(m.parts.slice(0, -1), v, x, until))) {
    const s = share(w, e.key);
    if (!best || s > best.s) best = { ...e, s };
  }
  return best?.line ?? null;
}
const asksOf = (w, m) => (w.lends?.[m.id] ? Object.keys(w.lends[m.id]) : []);
const lend = (w, m, ask) => (((w.lends ??= {})[m.id] ??= {})[ask] = 1);
function rowOf(w, m, v, ask, x) {
  const out = [];
  for (const l of v.lines) {
    if (!l.items.length) continue;
    const got = thingAt(w, m, v, ask, x, l.at);
    if (got && got.x !== out.at(-1)?.answer) out.push({ at: l.at, answer: got.x });
  }
  return out;
}
function pick(list, how, y) {
  if (!list.length) return null;
  if (how === 'oldest') return list[0].answer;
  if (how === 'latest') return list.at(-1).answer;
  if (how === 'different') return NUMBERS[new Set(list.map(r => r.answer)).size] ?? null;
  const k = list.findLastIndex(r => r.answer === y);
  return k < 0 ? null : (list[k + (how === 'before' ? -1 : 1)]?.answer ?? null);
}
const belongs = (w, m, ask, lines) => lines.map(l => ({ l, yes: can(w, m, ask, l) > 0.5 }));
const known = (w, m, ask, lines) => lines.some(l => w.read[['in', m.id, ask, lastForm(l)].join('|')]?.['#'] >= 2);
const numberOf = (w, m, ask, lines) => NUMBERS[new Set(belongs(w, m, ask, lines).filter(b => b.yes).map(b => b.l.x)).size] ?? null;
const bestAsk = (w, m, v, tail = '') => {
  let best = null;
  for (const ask of asksOf(w, m)) {
    const s = share(w, ['lent', m.id, v.ask.form, ask + tail].join('|'));
    if (s > 0.3 && (!best || s > best.s)) best = { ask, s };
  }
  return best;
};
/* The thought told line by line. line: what the line of thought follows, at: the sentences of the story it went along, to: where it got. */
const lineTell = (p, l) => ({ line: l.path[0].l.items[l.path[0].i], says: l.path.map(h => p.story[h.l.at]), at: l.path.map(h => h.l.at), to: l.x });
/* A way that was walked from both ends is told as the two lines that met. */
function endsTell(p, l) {
  const k = l.left;
  const [a, b] = [l.path.slice(0, k), l.path.slice(k).reverse()];
  const part = (line, path) => ({ line, says: path.map(h => p.story[h.l.at]), at: path.map(h => h.l.at), to: l.met });
  return [a.length && part(l.path[0].l.items[l.path[0].i], a), b.length && part(l.x, b)].filter(Boolean);
}
const and = list => list.join(', ').replace(/, ([^,]*)$/, ' and $1');
const MEET = {
  thing: a => `It got to: ${a}.`,
  list: a => `All that belong: ${and(a.split(','))}.`,
  count: a => `Counted: ${a}.`,
  words: a => `In words: ${a}.`,
  length: a => `Sentences on the way: ${a}.`,
  vote: a => `The way speaks for: ${a}.`
};
const ROWS = { before: (a, y) => `The one before ${y}: ${a}.`, after: (a, y) => `The one after ${y}: ${a}.`, oldest: a => `The first one: ${a}.`, latest: a => `The last one: ${a}.`, different: (a, y, l) => `Different ones: ${and([...new Set(l)])}. That makes ${a}.` };

export function thinkMade(m, w, p, v, made) {
  const say = m.parts.at(-1);
  const done = (answer, lines, sign, tell) => (answer ? { answer, used: [...new Set(lines.flatMap(l => l.path.map(h => h.l.at)))], sign, tell } : null);
  if (!v.ask.items.length) return null;
  if (isRow(m)) {
    const of = inner(m, made);
    const best = of && bestAsk({ ...w, lends: { [m.id]: w.lends?.[of.id] ?? {} } }, m, v);
    if (!best) return null;
    const list = rowOf(w, of, v, best.ask, v.ask.items[0]);
    const answer = pick(list, say, v.ask.items.at(-1));
    /* A row can borrow what it learned for this very question. Then naming it again would say nothing. */
    const smaller = best.ask === v.ask.form ? 'at that moment:' : best.ask.replace(/\[(\d+)\]/g, (_, k) => v.ask.items[k - 1] ?? '') + '?';
    const tell = () => [...list.map(r => ({ line: 'After line ' + (r.at + 1), says: [p.story[r.at], `${smaller} ${r.answer}.`], at: [r.at], to: r.answer })), { meet: ROWS[say](answer, v.ask.items.at(-1), list.map(r => r.answer)) }];
    return answer && { answer, used: list.map(r => r.at), sign: 'row', tell };
  }
  const lines = run(m.parts.slice(0, -1), v).filter(l => l.path.length);
  if (!lines.length) return null;
  const tell = (l, answer) => () => [...l.flatMap(x => (x.met ? endsTell(p, x) : lineTell(p, x))), { meet: (l[0]?.met && l[0].path.length > 1 ? `Both reach ${l[0].met}. ` : '') + MEET[say](answer) }];
  if (say === 'thing') {
    const l = thingAt(w, m, v, v.ask.form);
    return l && done(l.x, [l], 'thing', tell([l], l.x));
  }
  if (say === 'list') {
    if (!known(w, m, v.ask.form, lines)) return null;
    const l = belongs(w, m, v.ask.form, lines).filter(b => b.yes).map(b => b.l).sort((a, b) => a.path.at(-1).l.at - b.path.at(-1).l.at);
    const none = w.read[['none', m.id, v.ask.form].join('|')];
    const answer = l.length ? [...new Set(l.map(x => x.x))].join(',') : none && top(none);
    return done(answer, l.length ? l : lines, l.length ? 'some' : 'nothing', tell(l, answer));
  }
  if (say === 'count') {
    const best = bestAsk(w, m, v);
    if (!best || !known(w, m, best.ask, lines)) return null;
    const answer = numberOf(w, m, best.ask, lines);
    return done(answer, lines, 'count', tell(lines, answer));
  }
  const l = lines.toSorted((a, b) => a.path.length - b.path.length)[0];
  if (say === 'length') return done(NUMBERS[l.path.length], [l], 'length', tell([l], NUMBERS[l.path.length]));
  const reads = l.path.map(h => w.read[[say, m.id, v.ask.form, sayForm(h.l, h.i, h.j)].join('|')]).map(r => (r?.['#'] >= 2 ? r : null));
  if (say === 'words') return reads.includes(null) ? null : (a => done(a, [l], 'words', tell([l], a)))(reads.map(top).join(' '));
  let best = null;
  for (const r of reads.filter(Boolean)) {
    const a = top(r);
    const s = r[a] / (r['#'] + 1);
    if (!best || s > best.s) best = { a, s };
  }
  return best && done(best.a, [l], best.s > 0.8 ? 'clear' : 'unclear', tell([l], best.a));
}

export function learnMade(m, w, p, v, answer, made) {
  const say = m.parts.at(-1);
  if (!v.ask.items.length) return;
  if (isRow(m)) {
    const of = inner(m, made);
    if (of)
      for (const ask of asksOf(w, of)) {
        const list = rowOf(w, of, v, ask, v.ask.items[0]);
        if (list.length) record(w, ['lent', m.id, v.ask.form, ask].join('|'), pick(list, say, v.ask.items.at(-1)) === answer);
      }
    return;
  }
  const lines = run(m.parts.slice(0, -1), v).filter(l => l.path.length);
  if (!lines.length) return;
  const ask = v.ask.form;
  if (say === 'thing' || say === 'list' || say === 'count') {
    const list = answer.split(',').map(same);
    let any = false;
    const seen = new Set();
    for (const l of lines.toSorted((a, b) => b.path.at(-1).l.at - a.path.at(-1).l.at)) {
      const f = lastForm(l);
      const once = say === 'thing' ? group(l) + f : f + '>' + l.x + group(l);
      if (seen.has(once)) continue;
      seen.add(once);
      const yes = list.includes(l.x);
      any ||= yes;
      note(w.read, ['in', m.id, ask, f].join('|'), yes ? 'yes' : 'no');
    }
    if (any) lend(w, m, ask);
    else if (say === 'list') note(w.read, ['none', m.id, ask].join('|'), answer);
    if (say === 'thing') for (const e of ends(w, m, ask, lines)) record(w, e.key, e.line.x === answer);
    if (say === 'count' && NUMBERS.includes(answer)) for (const a of asksOf(w, m)) if (known(w, m, a, lines)) record(w, ['lent', m.id, ask, a].join('|'), numberOf(w, m, a, lines) === answer);
    return;
  }
  const l = lines.toSorted((a, b) => a.path.length - b.path.length)[0];
  const words = answer.split(' ');
  l.path.forEach((h, k) => {
    const key = [say, m.id, ask, sayForm(h.l, h.i, h.j)].join('|');
    if (say === 'vote') note(w.read, key, answer);
    if (say === 'words' && words.length === l.path.length) note(w.read, key, words[k]);
  });
}
