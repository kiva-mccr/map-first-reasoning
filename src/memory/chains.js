/* ===== More than one chain =====
   With SET.chains 'on', next to the board, a map can look for something in several rounds: "the iron key gets you the
   rope", and if that leads nowhere, another start. Without it a new chain has to begin at something newer than the last
   one, so a map that began at the wrong end was stuck there.
   - When nothing goes on from its newest thought, it may start from any two facts (recall.js).
   - It keeps what kind of line its answers came from and how often those were right (map.ends). That is one more sign
     when it picks a step, and of several things it worked out, it answers from the kind that was nearly always right.
   - It builds nothing on a place that something has left since.
   - The board also reads the wordings of the escape rooms.
   - A thought may take SET.chainHops steps.
   The trial behind it is experiments/rooms/FINISH.md. */
const ROOM_CARDS = [
  [/^to (.+) , you need to (.+)$/, ['aim', 'need']],
  [/^it is too late to (.+) after you (.+)$/, ['lost', 'after']],
  [/^you need to (.+) before you (.+)$/, ['need', 'after']],
  [/^(.+?) put down (.+) in (.+)$/, ['who', 'what', 'where']],
  [/^(.+?) opens (.+)$/, ['who', 'what']],
  [/^(.+?) gets you (.+)$/, ['who', 'what']]
];
const PUT_IN = /^(.+?) put down (.+) in (.+)$/;
const ROOM_CHANGES = [[PUT_IN, m => ['where is ' + m[2], m[3]]]];
/* Whether a line says where something is that was moved after it. */
const placeIsOver = (l, th) => {
  const m = l.n <= th.puzzle.story.length && /^(the \S+(?: \S+)?) is in the /.exec(l.text);
  const { end } = boardOf(th.puzzle);
  return !!m && ['', 'then '].some(t => end['where is ' + t + m[1]]?.since > l.n);
};
/* The kind of a line, in two wordings. The answer becomes "it", and what the question names becomes "that". In the
   second every other part of its card becomes "something". Each says too whether the answer is itself in something.
   The record for this sort of question counts first, then that of all questions. */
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
  wide = put(wide, 'that', 'something');
  const own = goesFurther(low(said), th) ? ', and it is in something itself' : '';
  const all = [close, wide].map(t => from + t.trim() + own);
  const mine = all.map(t => t + ', asked ' + shapeOf(th.puzzle));
  // a supposition isn't a fact of the story, so its record counts only for the same sort of question
  return l.template === LAST_CHECK.id || / if /.test(text) ? mine : [...mine, ...all];
}
const ENOUGH = 3; // answers from one kind of line before the map goes by it
const NEARLY_ALWAYS = 0.8;
function endShare(th, n, said) {
  for (const k of kindsOf(th, n, said)) {
    const [wins, uses] = th.ends?.[k] ?? [0, 0];
    if (uses >= ENOUGH) return wins / uses;
  }
  return null;
}
function endSign(th, n, said) {
  const r = endShare(th, n, said);
  const how =
    r === null
      ? 'hardly ever tried'
      : r > NEARLY_ALWAYS
        ? 'nearly always right'
        : r > 0.4
          ? 'sometimes right'
          : 'mostly wrong';
  return 'answers from such a line were ' + how;
}
const goodEnd = (th, n, said) => endShare(th, n, said) > NEARLY_ALWAYS;
/* A thought sees what its map knew about ends when it looked for its next step. */
function seeEnds(map, th) {
  if (!chainsOn()) return;
  th.ends = map.ends ?? {};
  th.endsNoted = map.endsNoted ?? 0;
}
function noteEnd(map, th, right) {
  const l = th.lines.findLast(x => x.template === 'answer');
  if (!l?.from?.length) return;
  for (const k of new Set(kindsOf(th, l.from[0], l.fillers[0].words))) {
    const r = ((map.ends ??= {})[k] ??= [0, 0]);
    r[1]++;
    if (right) r[0]++;
  }
  map.endsNoted = (map.endsNoted ?? 0) + 1;
}
