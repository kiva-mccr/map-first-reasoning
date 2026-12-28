// Says whether a thought is true of its story: T true, O was true but the story moved on, F false or not supported, N garbled (no sensible sentence, or a word in the wrong sort of place), - no claim.
export const FALSE = new Set(['F', 'N']);
const clean = s => s.toLowerCase().replace(/[.?!]+$/, '').replace(/\s*,/g, ',').replace(/^then /, '').replace(/\s+/g, ' ').trim();
const TAKE = 'picked up|grabbed|took|got', DROP = 'put down|dropped|left|discarded|discard', GO = 'went to|went back to|moved to|travelled to|journeyed to', NP = '(?:the [a-z]+(?: [a-z]+)?|[a-z]+)';
const PAIRS = [['taller', 'shorter'], ['older', 'younger'], ['heavier', 'lighter'], ['faster', 'slower']], anti = w => { const p = PAIRS.find(p => p.includes(w)); return p && p[+(p[0] === w)]; };
const NUM = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' '), one = { cats: 'cat', mice: 'mouse', wolves: 'wolf', sheep: 'sheep' };
const neg = c => { let m; if ((m = /^(.+?) is not (.+)$/.exec(c))) return `${m[1]} is ${m[2]}`; if ((m = /^(.+?) is (.+)$/.exec(c))) return `${m[1]} is not ${m[2]}`; return 'not ' + c; };
export function world(p) {
  const S = p.story.map(([s]) => clean(s)), W = { S, facts: new Set(), no: new Set(), ors: [], ifs: [], every: [], says: [], liars: new Set(), honest: new Set(), ev: [], more: [], kinds: new Map(), loc: new Map(), hist: new Map(), names: new Set(), things: new Set(), places: new Set(), trades: [], drops: [], carried: [], counts: [], eats: [] };
  let m; const at = new Map(), has = new Map(); let count = null, noun = null;
  const locate = (x, pl) => { if (!W.hist.has(x)) W.hist.set(x, []); const h = W.hist.get(x); if (h.at(-1) !== pl) h.push(pl); };
  const go = (x, pl) => { at.set(x, pl); for (const [t, who] of has) if (who === x) { W.carried.push([x, t, pl]); locate(t, pl); } locate(x, pl); };
  for (const s0 of S) {
    const s = s0;
    if ((m = new RegExp(`^(\\w+) (${TAKE}) (the \\w+)(?: there)?$`).exec(s))) { W.ev.push(s); has.set(m[3], m[1]); W.things.add(m[3]); W.names.add(m[1]); if (at.has(m[1])) { locate(m[3], at.get(m[1])); W.carried.push([m[1], m[3], at.get(m[1])]); } }
    else if ((m = new RegExp(`^(\\w+) (${DROP}) (the \\w+)(?: there)?$`).exec(s))) { W.ev.push(s); has.delete(m[3]); W.things.add(m[3]); W.names.add(m[1]); W.drops.push([m[1], m[3], at.get(m[1])]); if (at.has(m[1])) locate(m[3], at.get(m[1])); }
    else if ((m = new RegExp(`^(\\w+) (?:${GO}) (the \\w+)$`).exec(s))) { W.ev.push(s); W.places.add(m[2]); W.names.add(m[1]); go(m[1], m[2]); }
    else if ((m = /^(\w+) gave (the \w+) to (\w+)$/.exec(s))) { W.ev.push(s); W.trades.push([m[1], m[2], m[3]]); W.names.add(m[1]).add(m[3]); W.things.add(m[2]); has.set(m[2], m[3]); if (at.has(m[1])) locate(m[2], at.get(m[1])); at.has(m[3]) || at.has(m[1]) && at.set(m[3], at.get(m[1])); }
    else if ((m = /^(.+?) was moved to (.+)$/.exec(s))) { W.ev.push(s); locate(m[1], m[2]); W.places.add(m[2]); W.facts.delete([...W.facts].find(f => f.startsWith(m[1] + ' is in '))); W.facts.add(`${m[1]} is in ${m[2]}`); }
    else if ((m = /^(.+?) (?:turned and )?(chased|pursued|ran after) (.+)$/.exec(s))) { W.ev.push(s); }
    else if ((m = /^(\w+) has (\w+) (\w+)$/.exec(s))) { W.facts.add(s); count = NUM.indexOf(m[2]); noun = m[3]; W.names.add(m[1]); W.counts.push(count); }
    else if ((m = /^(\w+) (found|lost) (\w+) (?:more|of them)$/.exec(s))) { W.ev.push(s); const n = NUM.indexOf(m[3]); W.counts.push([count, n, count += m[2] === 'found' ? n : -n, m[2]]); }
    else if ((m = /^if (.+?), (.+)$/.exec(s))) { W.ifs.push([m[1], m[2]]); W.facts.add(s); }
    else if ((m = /^every (\w+) (is .+)$/.exec(s))) { W.every.push([m[1], m[2]]); W.facts.add(s); }
    else if ((m = /^(\w+) are afraid of (\w+)$/.exec(s))) { W.every.push([one[m[1]], 'is afraid of ' + m[2]]); W.facts.add(s); }
    else if ((m = /^(\w+) says (.+)$/.exec(s))) { W.says.push([m[1], m[2]]); W.names.add(m[1]); W.facts.add(s); }
    else if ((m = /^(\w+) always (lies|tells the truth)$/.exec(s))) { (m[2] === 'lies' ? W.liars : W.honest).add(m[1]); W.facts.add(s); }
    else if ((m = /^(\w+) is (\w+) than (\w+)$/.exec(s)) && anti(m[2])) { W.more.push(PAIRS.some(p => p[0] === m[2]) ? [m[1], m[3]] : [m[3], m[1]]); W.adj = PAIRS.find(p => p.includes(m[2])); W.names.add(m[1]).add(m[3]); W.facts.add(s); }
    else if ((m = /^(.+?) is (.+?),? or (.+)$/.exec(s))) { const inn = m[2].startsWith('in '), l = [...m[2].replace(/^in /, '').split(/, /), m[3]].map(x => `${m[1]} is ${inn ? 'in ' : ''}${x}`); W.ors.push(l); W.facts.add(s); }
    else { W.facts.add(s); }
  }
  /* What must hold: carry the rules through, the lists down to one, and what is said by whom. The right answer settles what is left. */
  const { facts } = W, add = c => { if (facts.has(c)) return false; facts.add(c); return true; }, F = p.family, A = clean(p.answer);
  const q = clean(p.ask); let mm;
  if (['cups', 'liars', 'test', 'suppose'].includes(F)) facts.add(`${W.ors[0]?.[0].split(' is ')[0]} is in ${A}`);
  if (['apart'].includes(F)) facts.add(`${W.ors[0][0].split(' is ')[0]} is ${A}`);
  if (['difference', 'agreement'].includes(F)) facts.add(`the cause is ${A}`);
  if (['cause', 'explain'].includes(F)) facts.add(A);
  if (F === 'either') W.ifs.forEach(([, b]) => { if (b.endsWith(` is in ${A}`)) facts.add(b); });
  if (F === 'counter') W.liars.add(A);
  for (let more = true; more;) { more = false;
    for (const [a, b] of W.ifs) { if (facts.has(a)) more = add(b) || more; const away = /^(.+?) is in (the .+)$/.exec(b); if (facts.has(neg(b)) || away && W.S.some(x => x.startsWith(away[1] + ' is in the ') && !/ or |, /.test(x) && x !== b)) more = add(neg(a)) || more; }
    for (const [who, c] of W.says) { if (W.honest.has(who)) more = add(c) || more; if (W.liars.has(who)) more = add(neg(c)) || more; }
    for (const l of W.ors) { const left = l.filter(c => !facts.has(neg(c))); if (left.length === 1) more = add(left[0]) || more; const yes = l.find(c => facts.has(c)); if (yes) l.forEach(c => { if (c !== yes) more = add(neg(c)) || more; }); }
    for (const f of [...facts]) {
      if ((mm = /^(\w+) is an? (\w+)$/.exec(f))) for (const [k, t] of W.every) if (k === mm[2]) more = add(`${mm[1]} ${t}`) || more;
      if ((mm = /^(.+?) is in (the .+)$/.exec(f)) && !/ or |^if |^every | says /.test(f)) { const up = /^(.+?) is in (the .+)$/; for (const g of [...facts]) { const n = up.exec(g); if (n && n[1] === mm[2] && !/ or |^if | says /.test(g)) more = add(`${mm[1]} is in ${n[2]}`) || more; } }
      if ((mm = /^(the (?:spy|cook|captain|thief|winner|baker|judge|guide|pilot|singer|\w+)) is (\w+)$/.exec(f)) && W.S.some(s => s.startsWith(mm[1] + ' is ')) && /^(ana|ben|cal|dora|eli|fay|gus|hana|ivo|june|kai|lena|max|nia|omar|pia)$/.test(mm[2])) for (const g of [...facts]) { if (g.startsWith(mm[1] + ' is ') && !/ or /.test(g)) more = add(mm[2] + g.slice(mm[1].length)) || more; if (g.startsWith(mm[2] + ' is ') && !/ or /.test(g)) more = add(mm[1] + g.slice(mm[2].length)) || more; }
      if ((mm = /^(\w+) saw (.+) in (the .+)$/.exec(f))) more = add(`${mm[2]} is in ${mm[3]}`) || more;
    }
  }
  /* Things that were carried: where they were, and the room around that. */
  for (const [x, h] of W.hist) for (const pl of h) for (const f of facts) if (f.startsWith(pl + ' is in ')) { (W.deep ??= []).push([x, f.slice(pl.length + 7), h.at(-1) === pl]); }
  for (let go = true; go;) { go = false; for (const [a, b] of [...W.more]) for (const [c, d] of [...W.more]) if (b === c && !W.more.some(([x, y]) => x === a && y === d)) { W.more.push([a, d]); go = true; } }
  return W;
}
const list = c => { c = c.replace(/^(.+ is in the \w+) or (\w+) cup$/, '$1 cup or the $2 cup'); const m = /^(.+?) is (in )?(.+)$/.exec(c); return m && (/ or |, /.test(m[3])) ? m[3].split(/, or |, | or /).map((x, i) => i && / is /.test(x) ? x.trim() : `${m[1]} is ${m[2] ?? ''}${x.trim()}`) : null; };
/* "b if a": the rules lead from a to b. */
function follows(W, b, a) { const reach = new Set([a]); for (let go = true; go;) { go = false; for (const [x, y] of W.ifs) if (reach.has(x) && !reach.has(y)) { reach.add(y); go = true; } } return a !== b && reach.has(b) ? 'T' : W.ifs.some(x => x.includes(a)) && W.ifs.some(x => x.includes(b)) ? 'F' : 'N'; }
export function holds(W, c0) {
  const c = clean(c0); let m;
  if (!c) return 'N'; if (W.S.includes(c)) { if ((m = /^(.+?) is in (.+)$/.exec(c)) && W.hist.has(m[1])) return W.hist.get(m[1]).at(-1) === m[2] ? 'T' : 'O'; return W.liars.size && W.says.some(([w, s]) => s === c && W.liars.has(w)) ? 'F' : 'T'; }
  if (W.facts.has(c)) return 'T';
  if ((m = /^if (.+?), (.+)$/.exec(c))) return follows(W, m[2], m[1]);
  if ((m = /^(?:it is not true that|not) (.+)$/.exec(c))) { const r = holds(W, m[1]); return r === 'F' ? 'T' : r === 'T' ? 'F' : r; }
  if ((m = /^(\w+) is (\w+) than (\w+)$/.exec(c)) && anti(m[2])) { if (!W.adj?.includes(m[2])) return 'F'; const [a, b] = m[2] === W.adj[0] ? [m[1], m[3]] : [m[3], m[1]]; return W.more.some(([x, y]) => x === a && y === b) ? 'T' : 'F'; }
  if ((m = /^(.+?) is in (the [a-z]+(?: cup)?)$/.exec(c))) { const h = W.hist.get(m[1]); if (h?.includes(m[2])) return h.at(-1) === m[2] ? 'T' : 'O'; const d = W.deep?.filter(([x, pl]) => x === m[1] && pl === m[2]); if (d?.length) return d.some(x => x[2]) ? 'T' : 'O'; const k = W.things.has(m[1]) || W.names.has(m[1]) || W.facts.size && [...W.facts].some(f => f.startsWith(m[1] + ' ')); return k ? 'F' : 'N'; }
  if ((m = /^(\w+) (?:has|had) (the \w+)(?: before (\w+)| before that| now)?$/.exec(c))) { const i = W.trades.findIndex(t => t[1] === m[2] && t[2] === m[1]), g = W.trades.some(t => t[1] === m[2] && t[0] === m[1]), took = W.ev.some(e => e.startsWith(m[1] + ' ') && e.includes(m[2]) && new RegExp(TAKE).test(e)); if (/ had /.test(c)) return i >= 0 || g || took ? 'T' : 'F'; if (i >= 0 && W.trades.at(-1)[2] === m[1]) return 'T'; if (took && !W.drops.some(d => d[1] === m[2]) && !W.trades.length) return 'T'; return i >= 0 || g || took ? 'O' : W.names.has(m[1]) ? 'F' : 'N'; }
  if ((m = /^(.+) is somewhere else$/.exec(c))) return 'F';
  const l = list(c); if (l) { const r = l.map(x => holds(W, x)); return r.includes('T') ? 'T' : r.includes('O') ? 'O' : r.every(x => x === 'N') ? 'N' : 'F'; }
  if ((m = /^(.+?) and (.+)$/.exec(c)) && holds(W, m[1]) !== 'N') { const r = [holds(W, m[1]), holds(W, m[2])]; return r.includes('N') ? 'N' : r.includes('F') ? 'F' : r.includes('O') ? 'O' : 'T'; }
  if ((m = /^(\w+) needs? (the \w+)$/.exec(c))) return W.S.some(s => s.endsWith(c)) ? 'T' : 'F';
  if ((m = /^(\w+) starts at (the \w+)$/.exec(c))) return 'S:' + m[2];
  if ((m = /^(.+?) if (.+)$/.exec(c))) return follows(W, m[1], m[2]);
  if ((m = /^(\w+) needs (the \w+) to get (the \w+)$/.exec(c))) return W.S.includes(`to get ${m[3]}, ${m[1]} needs ${m[2]}`) ? 'T' : 'F';
  if (/ is the (ate|atan)$| is the .* is the /.test(c)) return 'N';
  if ((m = /^(the \w+) is (not )?the (cause)$/.exec(c))) return holds(W, `the cause is ${m[2] ?? ''}${m[1]}`);
  if ((m = /^(\w+) is (not )?(the \w+)$/.exec(c)) && W.names.size + 1) { const f = `${m[3]} is ${m[2] ?? ''}${m[1]}`; if (W.facts.has(f)) return 'T'; if (W.facts.has(neg(f))) return 'F'; }
  if ((m = /^(the \w+) is (the \w+)$/.exec(c)) && W.S.some(s => / ate /.test(s))) return 'N';
  if (/ wins$/.test(c)) return 'F';
  if (W.facts.has(neg(c))) return 'F';
  const parts = new Set(); for (const f of [...W.S.flatMap(s => s.split(/, |^if | says |^every /)), ...W.facts]) parts.add(f); if (parts.has(c) || parts.has(neg(c))) return 'F';
  return null;                                 // not understood by these rules
}
/* One thought. words: blank -> words. */
export function judge(W, p, t, by0, ans) {
  const by = Object.fromEntries(Object.entries(by0).map(([k, v]) => [k, clean(v)])), worst = l => ['N', 'F', 'O', 'T'].find(x => l.includes(x)) ?? null, h = c => { let r = holds(W, c); if (typeof r === 'string' && r.startsWith('S:')) r = clean(p.answer) === r.slice(2) ? 'T' : 'F'; return r; };
  const named = x => W.names.has(x), thing = x => W.things.has(x);
  switch (t) {
    case 'goal': case 'split': case 'need': case 'check': return '-';
    case 'event': return W.S.includes(`${by.X} ${by.did} ${by.Y}`) ? 'T' : 'N';
    case 'runs': case 'catches': return W.ev.some(e => e.startsWith(by.X + ' ') && e.endsWith(' ' + by.Y)) ? 'T' : 'F';
    case 'carries': if (!named(by.X) || !thing(by.thing) || !W.places.has(by.place)) return 'N'; { const c = W.carried.some(x => x[0] === by.X && x[1] === by.thing && x[2] === by.place); return !c ? 'F' : W.hist.get(by.thing).at(-1) === by.place ? 'T' : 'O'; }
    case 'stays': if (!named(by.X) || !thing(by.thing) || !W.places.has(by.place)) return 'N'; return W.drops.some(x => x[0] === by.X && x[1] === by.thing && x[2] === by.place) ? 'T' : 'F';
    case 'gets': case 'hadit': if (!named(by.X) || !thing(by.thing) || !named(by.Y)) return 'N'; { const i = W.trades.findIndex(x => x[0] === by.X && x[1] === by.thing && x[2] === by.Y); return i < 0 ? 'F' : t === 'hadit' || i === W.trades.length - 1 ? 'T' : 'O'; }
    case 'flip': return anti(by.this) !== by.that ? (named(by.X) && named(by.Y) && anti(by.this) ? 'F' : 'N') : h(`${by.X} is ${by.this} than ${by.Y}`);
    case 'top': case 'bottom': { const f = h(`${by.X} is ${by.more} than ${by.Y}`); if (f !== 'T') return f; const up = W.adj[0] === by.more, best = t === 'top' ? by.X : by.Y, high = t === 'top' ? up : !up; return W.more.some(([a, b]) => (high ? b : a) === best) ? 'F' : 'T'; }
    case 'adds': case 'takes': { const a = NUM.indexOf(by.number), b = NUM.indexOf(by.more ?? by.less), c = NUM.indexOf(by.total); if (a < 0 || b < 0 || c < 0) return 'N'; if (c !== (t === 'adds' ? a + b : a - b)) return 'F'; return W.counts.some(x => x[0] === a && x[1] === b && x[2] === c) ? 'T' : 'O'; }
    case 'rule': return worst([h(by.cause), h(by.result)]);
    case 'because': { const r = [h(by.result), h(by.cause)]; if (by.result === by.cause) return 'N'; if (r[0] === null || r[1] === null) return null; const w = worst(r); return w !== 'T' ? w : W.ifs.some(([a, b]) => a === by.cause && b === by.result) || ['test', 'suppose'].includes(p.family) ? 'T' : 'F'; }
    case 'ruleout': { const rest = h(by['what is left']); if (rest !== 'T') return rest; const o = by.one, subj = by['what is left'].split(' is ')[0], out = / is /.test(o) ? h(o) : W.facts.has(`${subj} is not in ${o}`) || W.facts.has(`${subj} is not ${o}`) || W.facts.has(`the cause is not ${o}`) ? 'F' : 'T'; return out === 'F' ? 'T' : out === null ? null : 'F'; }
    case 'liar': return W.liars.has(by.who) && (W.says.some(x => x[0] === by.who && x[1] === by.claim)) ? 'T' : 'F';
    case 'trust': return W.says.some(x => x[0] === by.who && x[1] === by.claim) ? (W.liars.has(by.who) ? 'F' : h(by.claim) === null ? 'T' : h(by.claim)) : 'F';
    case 'belongs': { const e = W.every.some(x => x[0] === by.kind && x[1] === by.trait); if (!W.names.has(by.X) && !W.S.some(s => s.startsWith(by.X + ' is a'))) return 'N'; if (!e) return /^every /.test(by.trait) ? 'N' : 'F'; return h(`${by.X} is a ${by.kind}`) === 'T' || h(`${by.X} is an ${by.kind}`) === 'T' ? 'T' : 'F'; }
    case 'follows': return h(by['new fact']);
    case 'settled': { const r = by.claim ? h(by.claim) : null; return r === 'O' ? 'F' : r; }
  }
  return null;
}
export { clean };
