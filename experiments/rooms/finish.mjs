// Two changes to the engine, tried in the escape rooms. What is measured is written in FINISH.md.
//   sign: the map remembers from what kind of line its answers came and how often those were right, and sees that as a sign
//   back: when its newest chain leads nowhere further, it may start another one
const swap = (s, a, b) => {
  if (s.split(a).length !== 2) throw new Error('Expected once in the engine: ' + a.slice(0, 80));
  return s.replace(a, () => b);
};
/* The kind of a line: the answer becomes "it", and what the question names becomes "that". "The bone key opens the door"
   is "it opens the door". If that was hardly met, every other part of its card becomes "something". Whether the answer is itself in something is noted too.
   The record for this sort of question counts first, then that of all questions. */
const ENDS = String.raw`
const ENOUGH = 3; // answers from one kind of line before the map goes by it
function kindsOf(th, n, said) {
  const l = th.lines[n - 1];
  const from = l.template ? 'worked out, ' : 'told, ';
  const text = ' ' + seenLines(th.lines)[n - 1].text + ' ';
  const ask = ' ' + low(th.puzzle.ask) + ' ';
  const put = (s, w, as) => s.replaceAll(' ' + w + ' ', ' ' + as + ' ');
  const parts = Object.values(cardOf(text.trim())).sort((a, b) => b.length - a.length);
  let close = put(text, low(said), 'it');
  for (const w of parts) if (ask.includes(' ' + w + ' ')) close = put(close, w, 'that');
  let wide = close;
  for (const w of parts) wide = put(wide, w, 'something');
  // a supposition isn't a fact of the story, so its record counts only for the same sort of question
  const only = l.template === LAST_CHECK.id || / if /.test(text);
  const own = goesFurther(low(said), th) ? ', and it is in something itself' : '';
  wide = put(wide, 'that', 'something');
  const all = [close, wide].map(t => from + t.trim() + own);
  const mine = all.map(t => t + ', asked ' + shapeOf(th.puzzle));
  return only ? mine : [...mine, ...all];
}
function endShare(th, n, said) {
  for (const k of kindsOf(th, n, said)) {
    const [wins, uses] = th.ends?.[k] ?? [0, 0];
    if (uses >= ENOUGH) return wins / uses;
  }
  return null;
}
const endSign = (th, n, said) => {
  const r = endShare(th, n, said);
  return 'answers from such a line were ' + (r === null ? 'hardly ever tried' : r > 0.8 ? 'nearly always right' : r > 0.4 ? 'sometimes right' : 'mostly wrong');
};
function noteEnd(map, th, right) {
  const l = th.lines.findLast(x => x.template === 'answer');
  if (!l || !l.from?.length) return;
  for (const k of new Set(kindsOf(th, l.from[0], l.fillers[0].words))) {
    const r = ((map.ends ??= {})[k] ??= [0, 0]);
    r[1]++;
    if (right) r[0]++;
  }
  map.endsNoted = (map.endsNoted ?? 0) + 1;
}
`;
export function finishing(s, how) {
  if (how !== 'back') {
    s = swap(s, 'function signsOf(th, answer) {', ENDS + 'function signsOf(th, answer) {');
    s = swap(s, '  if (!source) return signs;\n', '  if (!source) return signs;\n  signs.push(endSign(th, answer.from[0], answer.fillers[0].words));\n');
    s = swap(s, '  th.signs =\n', '  th.ends = map.ends ?? {};\n  th.endsNoted = map.endsNoted ?? 0;\n  th.signs =\n');
    s = swap(s, '    noteSigns(map, hops, right,', '    MEM.noteEnd(map, th, right);\n    noteSigns(map, hops, right,');
    s = s.replace(/signsOf,/, 'signsOf, noteEnd,');
    s = swap(s, "    id +\n    '|' +\n    lines.map(", "    id +\n    (id === 'answer' ? th.endsNoted : '') +\n    '|' +\n    lines.map(");
    // a line of the kind that was nearly always right also pulls towards the answer, as far as its record goes
    s = swap(s, 'const signPull = (map, signs, id) => (signs ? Math.min(1, ...signs.map(s => underSign(map, s, id))) ** 2 : 1);', `const signPull = (map, signs, id) => {
  if (!signs) return 1;
  const low = Math.min(1, ...signs.map(s => underSign(map, s, id)));
  const good = id === 'answer' && signs.find(s => s.endsWith(' nearly always right'));
  return (good ? Math.max(1, underSign(map, good, id)) : low) ** 2;
};`);
    // of several things it worked out, it answers from the kind of line that was right most often
    s = swap(s, '  const worked = id ===', `  const sortOf = (by, took) => {
    const r = id === 'answer' && took[0] ? endShare(th, took[0].n, Object.values(by)[0]) : null;
    return r !== null && r > 0.8 ? 1e7 : 0;
  };
  const worked = id ===`);
    s = swap(s, 'if (worked && took[0].n !== worked.n) continue;', 'if (worked && took[0].n !== worked.n && !(th.lines[took[0].n - 1].template && sortOf(by, took))) continue;');
    s = swap(s, "const score = id === 'event' ? -news :", "const score = sortOf(by, took) + (id === 'event' ? -news :");
    s = swap(s, '(trusted(p) ? 0.5 : 0);\n        if (best', '(trusted(p) ? 0.5 : 0));\n        if (best');
  }
  if (how !== 'sign') {
    s = swap(s, '  let best = null;\n  for (const p of mem.patterns.values())\n    if (p.t === id &&', '  let best = null;\n  for (const onward of id === "follows" ? [true, false] : [true])\n  if (!best) for (const p of mem.patterns.values())\n    if (p.t === id &&');
    s = swap(s, 'if (ONWARD.has(id) && used.length &&', 'if (onward && ONWARD.has(id) && used.length &&');
  }
  return s;
}
