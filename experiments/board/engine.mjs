// The engine of release 2.16 with this trial's four ideas put in, each with its own switch in SET. With all off it is
// the engine as it is (node check.mjs).
// SET.cards 'on': every line gets a card with named parts (who, did, what, where, how many). A blank may only be filled
//   with a whole part of a card in the thread, letter for letter. And a step goes by what a card says, not by how the
//   line was worded: "Max has the ball", worked out from a gift, is as good a start as "Max picked up the ball".
// SET.same 'on': "that ring", "a ring", "the rings" and "it" are read as the one ring the story spoke of.
// SET.board 'on': one board says who has what and where everyone is, line by line. A thought may not rest on something
//   that was over by then, nor say "now" about something that has changed since.
// SET.signs 'mean', 'gate', 'hold' or 'record': the map sees a few plain signs read off the board when it picks a step, and learns by
//   itself what each is worth, just as it does with the words of the question.
import { engineText } from '../engine-2.16.mjs';
const swap = (s, a, b) => {
  if (s.split(a).length !== 2) throw new Error('Expected once in the engine: ' + a.slice(0, 80));
  return s.replace(a, () => b);
};

/* Put inside MEM, next to recall. Texts are in small letters, as the memory sees them. */
const BOARD = String.raw`
const SHAPES = [
  [/^(.+?) gave (.+?) to (.+)$/, ['who', 'what', 'to']], [/^(.+?) (?:picked up|grabbed|took) (.+)$/, ['who', 'what']], [/^(.+?) (?:put down|dropped) (.+)$/, ['who', 'what']],
  [/^(.+?) (?:went to|was moved to) (.+)$/, ['who', 'where']], [/^(.+?) (?:found|lost) (\S+) (?:more|of them)$/, ['who', 'how many']], [/^(.+?) has (?!the |a |an )(\S+) (\S+)$/, ['who', 'how many', 'what']], [/^every (\S+) (.+)$/, ['kind', 'trait']], [/^(.*?)(?:is |are )?(?:not )?afraid of (.+)$/, ['who', 'what']],
  [/^(.+?) (?:has|had|ate|chased|chases|needs) (.+)$/, ['who', 'what']], [/^if (.+?) , (.+)$/, ['if', 'then']], [/^(.+?) says (.+)$/, ['who', 'claim']], 
  [/^(.+?) is (?:not )?(\S+) than (.+)$/, ['who', 'how', 'than']], [/^(.+?) is (?:not )?in (.+)$/, ['who', 'where']], [/^(.+?) (?:is not|is|are) (?:an? )?(.+)$/, ['who', 'what']]
];
const cardKept = new Map();
const cardOf = text => { let c = cardKept.get(text); if (c) return c; c = {}; for (const [re, names] of SHAPES) { const m = re.exec(text); if (m) { names.forEach((n, i) => { c[n] = m[i + 1]; }); break; } } if (cardKept.size > 50000) cardKept.clear(); cardKept.set(text, c); return c; };
const partsOf = text => { const out = new Set([text]), go = t => { for (const w of Object.values(cardOf(t))) if (!out.has(w)) { out.add(w); go(w); for (const x of w.split(/ , or | , | or /)) out.add(x); } }; go(text); return out; };
function onCards(t, by, th) {
  if (MADE_UP.has(t) || t === 'event' || t === 'follows' || t === 'ruleout') return true;                  // these make a new sentence, so there is no part to copy
  const all = new Set(seenLines(th.lines).filter(l => l.kind !== 'ask' && l.kind !== 'goal').flatMap(l => [...partsOf(l.text)]));
  for (const [b, w] of Object.entries(by)) { if (!T[t].blanks[b] || T[t].blanks[b][0] !== 'copy' || b === 'did' || b === 'total') continue; const v = low(w); if (!all.has(v) && !all.has(v.replace(/^(is|are) (not )?/, ''))) return false; }
  return true;
}
/* What a happening changes: whose the thing is, or where somebody is. */
const changes = text => { let m; if ((m = /^(.+?) gave (.+?) to (.+)$/.exec(text))) return ['who has ' + m[2], m[3]]; if ((m = /^(.+?) picked up (.+)$/.exec(text))) return ['who has ' + m[2], m[1]]; if ((m = /^(.+?) put down (.+)$/.exec(text))) return ['who has ' + m[2], 'nobody']; if ((m = /^(.+?) (?:went to|was moved to) (.+)$/.exec(text))) return ['where is ' + m[1], m[2]]; return null; };
const ages = l => l.kind === 'event' || l.kind === 'told';
/* The board after each story line: what is so now, and since which line. */
const boards = new WeakMap();
const boardOf = p => keep(boards, p, () => { const at = [], now = {}; seenLines(startThread(p).lines).forEach(l => { const c = l.kind === 'ask' ? null : changes(l.text); if (c) now[c[0]] = { is: c[1], since: l.n }; at[l.n] = { ...now }; }); return { at, end: { ...now } }; });
/* The story line a line of the thread tells of: a story line itself, or the happening it named. */
const toldAt = (th, l) => l.n <= th.puzzle.story.length ? l.n : Math.max(0, ...(th.lines[l.n - 1].from ?? th.lines[l.n - 1].fillers.map(f => f.line)).filter(n => n && n < l.n).map(n => toldAt(th, th.lines[n - 1])));
/* What a card says in the other words a step may know it by. */
const saidBefore = (th, lines) => { const out = [...lines]; lines.forEach((l, i) => { l.when = toldAt(th, th.lines[i]); const m = th.lines[i].template && l.kind === 'fact' && /^(\S+) has (the .+)$/.exec(l.text); if (m) out.push({ n: l.n, kind: 'event', text: m[1] + ' picked up ' + m[2], when: l.when }); }); return out; };
function stillSo(id, took, th) {
  if (id === 'event' || id === 'answer' || id === 'hadit' || id === 'follows') return true;
  const b = boardOf(th.puzzle), src = took.map(l => [toldAt(th, l), changes(l.text)]).filter(x => x[0] && x[1]), last = Math.max(...src.map(x => x[0]));
  for (const [n, [slot]] of src) { if (b.at[last]?.[slot]?.since !== n) return false; if (id !== 'stays' && b.end[slot]?.since !== n) return false; }
  return true;
}
/* The signs. Each is a plain sentence, so a learned link reads "when ..., then ...". */
const sortFor = (w, p) => { const v = low(w), told = seenLines(startThread(p).lines).map(l => l.text); return namesIn(p).has(v) ? 'a name' : NUMBERS.includes(v) ? 'a number' : told.some(t => partsOf(t).size && Object.entries(cardOf(t)).some(([k, x]) => k === 'where' && x.split(/ , or | , | or /).includes(v))) ? 'a place' : / (is|are) |^the \S+ \S+/.test(v) ? 'something that happens' : 'a thing'; };
const sortKept = new WeakMap(), sortSeen = (w, p) => { const m = keep(sortKept, p, () => new Map()); if (!m.has(w)) m.set(w, sortFor(w, p)); return m.get(w); };
const ASKERS = ['who', 'where', 'which', 'what', 'why', 'how'];
/* SET.blind leaves out one sign, to see what it was worth: 'sort', 'further', 'left' or 'about'. 'rest' leaves out all but 'left'. */
const SIGN = { sort: 'it could answer with', further: 'where that itself is', left: /goes on from|has not been looked at/, about: 'about what was asked' };
const signsOf = (th, answer) => { const all = allSigns(th, answer), no = SIGN[SET.blind]; if (SET.blind === 'rest') return all.filter(x => SIGN.left.test(x) || x === 'there is nothing to answer with yet'); return no ? all.filter(x => typeof no === 'string' ? !x.includes(no) : !no.test(x)) : all; };
function allSigns(th, answer) {
  const out = [], p = th.puzzle, asks = ASKERS.find(w => askShape(p).includes(w)) ?? 'other';
  if (!answer) return ['there is nothing to answer with yet'];
  const src = answer.from?.[0] ? th.lines[answer.from[0] - 1] : null, sort = sortSeen(answer.fillers[0].words, p);
  out.push('asked ' + asks + ', it could answer with ' + sort);
  /* Does the board say where that itself is? "In the van", and the van is in the office. */
  const v = low(answer.fillers[0].words), further = !!boardOf(p).end['where is ' + v] || seenLines(th.lines).some(l => l.kind !== 'ask' && / is in /.test(l.text) && !/^if | says | or /.test(l.text) && cardOf(l.text).who === v);
  out.push('asked ' + asks + ', and the board ' + (further ? 'says' : 'does not say') + ' where that itself is');
  if (src) { aboutLines(th); const left = leftToUse(th, src); out.push(!left ? 'nothing in the story goes on from what it could answer' : left.template === null && left.kind === 'question' ? 'something that happened has not been looked at' : 'the story goes on from what it could answer'); out.push(topicOf(p).every(w => src.topic.has(w)) ? 'what it could answer is about what was asked' : 'what it could answer is not about what was asked'); }
  return out;
}
`;
const SAME = String.raw`
/* One identity for each thing: a, this, that and the same before a thing the story knows, its plural, and "it" for the last thing spoken of. */
const oneThing = p => {
  const known = new Set(); let last = null; const single = w => known.has(w) ? w : known.has(w.replace(/s$/, '')) ? w.replace(/s$/, '') : null;
  const line = s => s.replace(/\b(the same|the|a|an|this|that|one of the) ([a-z]+)\b/gi, (all, art, w) => { const k = single(w.toLowerCase()); if (/^the$/i.test(art) && !k) { known.add(w.toLowerCase()); last = w.toLowerCase(); return all; } if (!k) return all; last = k; return (/^[A-Z]/.test(art) ? 'The ' : 'the ') + k; });
  const things = s => { for (const m of s.matchAll(/(?:picked up|gave|put down) the ([a-z]+)/g)) last = m[1]; };
  const read = s => { const r = line(s.replace(/\b(picked up|gave|put down) it\b/g, (_, v) => v + ' the ' + (last ?? 'thing')).replace(/\bis it\b/, () => 'is the ' + (last ?? 'thing'))); things(r); return r; };
  return { ...p, story: p.story.map(([s, k]) => [read(s), k]), ask: read(p.ask) };
};
`;

export function engine(more = '') {
  let s = engineText();
  s = swap(s, "kin: 'off',", "kin: 'off', cards: 'off', same: 'off', board: 'off', signs: 'off', blind: '',");
  s = swap(s, 'const ONWARD = new Set(', BOARD + 'const ONWARD = new Set(');
  s = swap(s, 'if (have.has(lower(sentence))) continue;', "if (have.has(lower(sentence)) || SET.cards === 'on' && !onCards(id, by, th) || SET.board === 'on' && !stillSo(id, took, th)) continue;");
  s = swap(s, "th.puzzle.id + '|' + id + '|' + lines", "SET.cards + SET.board + th.puzzle.id + '|' + id + '|' + lines");
  s = swap(s, 'return { stems, near,', 'return { signsOf, onCards, stillSo, boardOf, cardOf, stems, near,');
  s = swap(s, 'inUse(p, th)) for (const { by, took } of fitsLines(p, lines, ask)) {', "inUse(p, th)) for (const { by, took } of fitsLines(p, SET.cards === 'on' && id !== 'event' ? saidBefore(th, lines) : lines, ask)) {");
  s = swap(s, 'p.rises === took[0].n < took[1].n', "p.rises === (SET.cards === 'on' && took[0].when ? took[0].when < took[1].when : took[0].n < took[1].n)");
  /* What an LLM wrote is looked at the same way. */
  s = swap(s, 'yield* fillBetter(t, th, ask, note.avoid); if (!r) return useless();', `yield* fillBetter(t, th, ask, note.avoid);
    const told = r && Object.fromEntries(r.fillers.map(f => [f.blank, f.words]));
    if (!r || SET.cards === 'on' && !onCards(t.id, told, th) || SET.board === 'on' && !stillSo(t.id, sourcesOf(t.id, told, seenLines(th.lines)) ?? [], th)) return useless();`);
  /* Signs: read once at each choice, weighed like the words of the question, and learned from in the same way. */
  s = swap(s, '  th.at = map.puzzlesSeen; th.sure = !learning;', `  const signed = SET.signs !== 'off' && !model;
  th.at = map.puzzlesSeen; th.sure = !learning; th.signs = signed ? MEM.signsOf(th, call(map, T.answer, th, 0, 'none')) : null;`);
  s = swap(s, '(pull === null ? habit : (habit + pull) / 2)', '(!signed ? (pull === null ? habit : (habit + pull) / 2) : weigh(habit, pull ?? habit, th.signs.map(w => signPull(map, w + ">" + id)), map, th.signs, id))');
  s = swap(s, 'function options(map, th,', `const signPull = (map, key) => { const l = map.signs?.[key]; return l ? (l[0] + winShare(l[1], l[2])) / 2 : .5; };
/* How a step does under a sign, against how it does as a rule. 1 is as usual, .5 is right half as often. */
const besides = (map, sign, id) => { const [, w, n] = map.signs?.[sign + '>' + id] ?? [0, 0, 0], [, W, N] = map.signs?.['any>' + id] ?? [0, 0, 0], usual = winShare(W, N); return (w + SIGN_DOUBT * usual) / (n + SIGN_DOUBT) / usual; };
const SIGN_DOUBT = 4;
const weigh = (habit, pull, signs, map, names, id) => /^record/.test(SET.signs) ? (habit + pull) / 2 * Math.min(1, ...names.map(w => besides(map, w, id))) ** +(SET.signs.slice(6) || 1) : SET.signs === 'mean' ? (habit + pull + average(signs)) / 3 : SET.signs === 'hold' ? (habit + pull) / 2 * Math.min(1, 2 * Math.min(...signs)) : (habit + pull) / 2 * 2 * Math.min(...signs);
function options(map, th,`);
  s = swap(s, "th.hops.push({ link:", "th.hops.push({ ...(th.signs ? { signs: th.signs } : {}), link:");
  s = swap(s, '  map.routes[route] = rate + .3', `  if (SET.signs !== 'off') { const seen = new Set(); th.hops.forEach(h => { if (h.signs && rested.has(h.line)) ['any', ...h.signs].forEach(w => seen.add(w + '>' + h.link.split('>')[1])); });
    for (const key of seen) { const l = (map.signs ??= {})[key] ??= [.5, 0, 0], k = part(key, true); l[0] = Math.min(SET.high, Math.max(SET.low, l[0] + Math.max(-SET.maxChange, Math.min(SET.maxChange, SET.rate * surprise * (right ? 1 : -1) * k)))); l[2] += k; if (right) l[1]++; } }
  map.routes[route] = rate + .3`);
  s = swap(s, 'function startThread(p) {', SAME + "function startThread(p) {\n  if (SET.same === 'on') p = p.one ??= oneThing(p);");
  return new Function(s + `\nreturn { SET, MEM, T, PUZZLES, PRACTICE, HARDER, THINKING, HELD, newMap, saveMap, loadMap, solve, solveSteps, startThread, later, isRight, shuffled, restedOn, chance, hash, lower ${more} };`)();
}
