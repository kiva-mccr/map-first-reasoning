// Works out the sentences the map's steps can write about a practice room, right or wrong, so that they can be worked
// examples. It uses only steps the map has already. Never used on a held-back room.
const low = s => s.toLowerCase().replace(/[.?]$/, '').replace(/,/g, ' ,');
const DID = { put: 'put down', took: 'picked up', went: 'went to' };

/* What two facts make together. Each is text in small letters. */
const JOINS = [
  [/^(.+) opens (.+)$/, /^(.+) is in (.+)$/, (a, b, x, y) => b === y && `${a} gets you ${x}`],
  [/^(.+) gets you (.+)$/, /^(.+) opens (.+)$/, (a, b, x, y) => b === x && `${a} opens ${y}`],
  [/^(.+) is in (.+)$/, /^(.+) is in (.+)$/, (a, b, x, y) => b === x && `${a} is in ${y}`],
  [
    /^to (.+) , you need to (.+)$/,
    /^to (.+) , you need to (.+)$/,
    (a, b, x, y) => b === x && `to ${a} , you need to ${y}`
  ],
  [
    /^to (.+) , you need to (.+)$/,
    /^it is too late to (.+) after you (.+)$/,
    (a, b, x, y) => a === 'open the door' && b === x && `you need to ${b} before you ${y}`
  ]
];
/* The part of a fact that could be the answer to the question. */
const PART = {
  Which: [/^.+ is in (.+)$/, /^(.+) (?:opens|gets you) .+$/],
  What: [/^you need to (.+) before .+$/, /^to .+ , you need to (.+)$/, /^it is too late to (.+) after .+$/]
};
export function stepsFor({ facts, story, ask, answer }) {
  const rows = [];
  const names = [...new Set(facts.map(f => f.who).filter(Boolean))];
  const nice = s =>
    names.reduce((t, n) => t.replace(new RegExp(`\\b${n.toLowerCase()}\\b`, 'g'), n), s).replace(/ ,/g, ',');
  const known = [];
  const row = (id, from, blanks, text, truth, after = null) => {
    const label = `${id}:${from.map(l => l.label).join('+')}`;
    if (known.some(k => k.label === label || (id !== 'answer' && id !== 'event' && k.text === text))) return;
    rows.push([id, label, blanks, after, { true: truth, from: from.map(l => l.label) }]);
    if (id !== 'answer') known.push({ label, text, bad: !truth, happens: id === 'event' });
    return known.at(-1);
  };
  facts.forEach((f, i) => {
    if (!DID[f.t]) known.push({ label: 's' + (i + 1), text: low(story[i][0]) });
  });
  /* The happenings, named one at a time in their order, and what follows from two of them. */
  const at = {};
  const last = {};
  facts.forEach(f => {
    if (f.t === 'put') at[f.a] = f.b;
    if (f.t === 'went') last[f.who] = f.b;
  });
  const named = [];
  facts.forEach((f, i) => {
    if (!DID[f.t]) return;
    const s = { label: 's' + (i + 1) };
    const what = f.t === 'put' ? `${f.a} in ${f.b}` : (f.a ?? f.b);
    const blanks = { X: [f.who, s.label], did: [DID[f.t], s.label], Y: [what, s.label] };
    named.push({ f, line: row('event', [s], blanks, `${f.who} ${DID[f.t]} ${what}`, true, named.at(-1)?.line.label) });
  });
  for (const { f, line } of named) {
    const by = (X, thing, place) => ({ X, thing, place });
    if (f.t === 'put')
      row(
        'stays',
        [line],
        by([f.who, line.label], [f.a, line.label], [f.b, line.label]),
        `${f.a} is in ${f.b}`,
        at[f.a] === f.b
      );
    if (f.t === 'took')
      for (const { f: g, line: trip } of named)
        if (g.t === 'went' && g.who === f.who && facts.indexOf(g) > facts.indexOf(f))
          row(
            'carries',
            [line, trip],
            by([f.who, line.label], [f.a, line.label], [g.b, trip.label]),
            `${f.a} is in ${g.b}`,
            last[g.who] === g.b
          );
  }
  for (let was = -1; was !== known.length;) {
    was = known.length;
    const now = known.filter(k => !k.happens);
    for (const one of now)
      for (const two of now)
        for (const [p, q, make] of JOINS) {
          const a = one !== two && p.exec(one.text);
          const b = a && q.exec(two.text);
          const text = b && make(a[1], a[2], b[1], b[2]);
          if (!text) continue;
          const blanks = {
            'fact 1': [nice(one.text), one.label],
            'fact 2': [nice(two.text), two.label],
            'new fact': [nice(text), null]
          };
          row('follows', [one, two], blanks, text, !one.bad && !two.bad);
        }
  }
  for (const k of [...known]) {
    if (k.happens) continue;
    for (const re of PART[ask.split(' ')[0]]) {
      const m = re.exec(k.text);
      if (!m) continue;
      row('answer', [k], { thing: [nice(m[1]), k.label] }, m[1], m[1] === answer);
      break;
    }
  }
  return rows;
}
/* How many steps the shortest right way takes: the answer, what it rests on, and every happening up to the last needed. */
export function shortest(rows) {
  const by = new Map(rows.map(r => [r[1], r]));
  const need = (label, all = new Set()) => {
    const r = by.get(label);
    if (r && !all.has(label)) {
      all.add(label);
      r[4].from.forEach(l => need(l, all));
      if (r[3]) need(r[3], all);
    }
    return all;
  };
  const ways = rows.filter(r => r[0] === 'answer' && r[4].true).map(r => need(r[1]));
  // an answer copied too early can be right by luck, so a way counts only if everything in it is true
  return Math.min(...ways.filter(w => [...w].every(l => by.get(l)[4].true)).map(w => w.size));
}
