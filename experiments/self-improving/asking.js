/* ===== Asking better =====
   With SET.ask 'better' the same small model gets a fairer question: more finished examples, a choice that holds the right words (a
   claim may be a whole clause), a new fact made only from the words of the two facts it joins, and no thing standing in two blanks. */
const MORE = {
  follows: [[['Otto is stronger than Greta.', 'Hugo is stronger than Otto.', 'Who is the weakest?'], 'From [hugo is stronger than otto] and [otto is stronger than greta], it follows that [hugo is stronger than greta]'], [['The violin is in the trunk.', 'The rope is in the cart.', 'The trunk is in the chapel.', 'Where is the violin?'], 'From [the violin is in the trunk] and [the trunk is in the chapel], it follows that [the violin is in the chapel]']],
  carries: [[['The event is: Greta picked up the rope.', 'The event is: Hugo went to the harbour.', 'The event is: Greta went to the mill.'], '[Greta] has [the rope] and went to [the mill]']],
  stays: [[['The event is: Greta picked up the rope.', 'The event is: Greta went to the mill.', 'The event is: Greta put down the rope.'], '[Greta] put down [the rope] in [the mill]']],
  gets: [[['The event is: Hugo gave the rope to Otto.', 'The event is: Otto gave the rope to Greta.'], '[Otto] gave [the rope] to [Greta]']],
  hadit: [[['The event is: Hugo gave the rope to Otto.'], '[Hugo] gave [the rope] to [Otto]']],
  flip: [[['Hugo is richer than Otto.', 'Greta is richer than Hugo.'], '[Greta] is [richer] than [Hugo], so [Hugo] is [poorer]']],
  rule: [[['If the rope snaps, the cart rolls away.', 'If the whistle blows, the rope snaps.', 'The whistle blows.'], 'Since [the whistle blows], [the rope snaps]']],
  because: [[['If the rope snaps, the cart rolls away.', 'If the whistle blows, the train leaves.', 'The cart rolls away.'], '[the cart rolls away] because [the rope snaps]']],
  ruleout: [[['The rope is in the trunk, the closet or the cart.', 'The rope is not in the closet.'], 'That rules out [the closet], so [the rope is in the trunk or the cart]'], [['Hugo lies, so it is not true that the rope is in the cart.', 'The rope is in the cart or the trunk.'], 'That rules out [the cart], so [the rope is in the trunk]']],
  liar: [[['The rope is in the cart or the trunk.', 'Otto says the rope is in the cart.', 'Otto always lies.'], '[Otto] lies, so it is not true that [the rope is in the cart]']],
  trust: [[['Otto says the rope is not in the cart.', 'Otto always tells the truth.'], '[Otto] says so, so [the rope is not in the cart]']],
  belongs: [[['Every otter is a climber.', 'Every newt is afraid of thunder.', 'Momo is a newt.'], 'Every [newt] [is afraid of thunder], and [momo]']],
  adds: [[['Greta has two buttons.', 'The event is: Greta found three more.'], '[two] and [three] more makes [five]']],
  takes: [[['Greta has seven buttons.', 'The event is: Greta lost two of them.'], '[seven] take away [two] leaves [five]'], [['Otto has five buttons.', 'The event is: Otto lost three of them.'], '[five] take away [three] leaves [two]']],
  answer: [[['Hugo is stronger than Otto.', 'Who is the strongest?', 'From hugo is stronger than otto and otto is stronger than greta, it follows that hugo is stronger than greta.'], 'So the answer is [hugo]'], [['If the rope snaps, the cart rolls away.', 'What happens in the end?', 'Since the rope snaps, the cart rolls away.'], 'So the answer is [the cart rolls away]']]
};
const betterPrompt = (t, lines) => [promptFor(t, lines)[0], ...[...MORE[t.id] ?? [], ...SHOWN[t.id]].flatMap(([l, wrote]) => [askFor(t, l), { role: 'assistant', content: wrote }]), askFor(t, lines.map(l => l.sentence))];
const CLAUSE = { liar: 'claim', trust: 'claim', rule: 'result', because: 'cause', belongs: 'trait' };
/* A clause: what comes after "says", between "if" and the comma, after the comma, or after "Every <one word>". */
const clauses = lines => { const out = new Set(); for (const l of lines) { const s = bare(l.sentence).toLowerCase(); for (const re of [/ says (?:that )?(.+)$/, /^if (.+?), (.+)$/, /^every \S+ (.+)$/]) { const m = re.exec(s); if (m) m.slice(1).forEach(x => out.add(x)); } } return [...out]; };
function betterGrammar(t, lines, not = {}) {
  const words = ls => [...new Set(ls.flatMap(l => (wholeLine(l).match(/[a-z'-]+/g) ?? [])).concat(['is', 'in', 'the', 'has', 'of', 'or', 'than']))].map(quote).join(' | ');
  if (t.id === 'follows') { const ps = pairs(t, lines); return ['root ::= ' + ps.map((_, i) => 'pair' + i).join(' | '), ...ps.map(([a, b], i) => `pair${i} ::= ${quote(`From [${wholeLine(a)}] and [${wholeLine(b)}], it follows that [`)} word${i} (" " word${i}){1,8} "]"\nword${i} ::= ${words([a, b])}`)].join('\n'); }
  if (t.id === 'event' || t.id === 'runs' || t.id === 'catches') return grammar(t, lines);
  const rules = [], ps = asked(t), name = {}; let i = 0;
  ps.filter(p => p.blank && !p.again).forEach(p => {
    const b = p.blank, id = 'fill' + 'abcd'[i++]; name[b] = id;
    if (b === 'what is left') { rules.push(`${id} ::= wordx (" " wordx){1,12}`, `wordx ::= ${words(lines.filter(l => !l.asks))}`); return; }
    if (t.blanks[b][0] === 'open') { rules.push(`${id} ::= openword (" " openword){0,2}`, "openword ::= [a-zA-Z] [a-zA-Z'-]*"); return; }
    const from = linesFor(t, b, lines), found = CLAUSE[t.id] === b ? clauses(from) : [], all = (found.length ? found : choices(t, b, lines)).filter(w => !(not[b] ?? []).includes(w)); rules.push(`${id} ::= ${(all.length ? all : choices(t, b, lines)).map(quote).join(' | ')}`);
  });
  return ['root ::= ' + ps.map(p => p.fixed !== undefined ? quote(p.fixed) : `"[" ${name[p.blank]} "]"`).join(' '), ...rules].join('\n');
}
/* Asks, reads the blanks back, and asks once more if one thing was put in two blanks. */
function* fillBetter(t, th) {
  const names = [], re = new RegExp('^' + asked(t).map(p => { if (p.fixed !== undefined) return escapeRe(p.fixed); names.push(p.blank); return '\\[([^\\]]+)\\]'; }).join('') + '$'), not = {};
  for (let go = 0; go < 2; go++) {
    if (go) th.extra = (th.extra ?? 0) + 1;
    const m = re.exec((yield [betterPrompt(t, th.lines), betterGrammar(t, th.lines, not)]).trim()); if (!m) return null;
    const by = {}; names.forEach((b, i) => { by[b] ??= m[i + 1].replace(/ ,/g, ','); }); const ns = Object.keys(by), twice = ns.find((b, i) => t.id !== 'adds' && t.id !== 'takes' && ns.slice(0, i).some(c => low(by[c]) === low(by[b])));
    if (twice) { const first = ns.find(b => low(by[b]) === low(by[twice])); (not[first] ??= []).push(by[first].toLowerCase()); continue; }
    const lines = seenLines(th.lines), fillers = ns.map(b => ({ blank: b, words: by[b], line: (lines.filter(l => l.kind !== 'ask' && within(low(by[b]), l.text)).pop() ?? {}).n ?? null }));
    return { fillers, sentence: put(t.text, by).replace(/^./, c => c.toUpperCase()) };
  }
  return null;
}
