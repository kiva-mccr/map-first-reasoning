// Plays a room from its plain sentences alone, to find every answer that is right. It shares nothing with the code that
// made the room, so a slip there shows up as no answer, two answers or another one.
const READ = [
  ['opens', /^(.+) opens (.+)$/],
  ['must', /^to (.+), you need to (.+)$/],
  ['once', /^it is too late to (.+) after you (.+)$/],
  ['put', /^(\w+) put down (.+) in (.+)$/],
  ['took', /^(\w+) picked up (.+)$/],
  ['went', /^(\w+) went to (.+)$/],
  ['on', /^(.+) is on (.+)$/],
  ['in', /^(.+) is in (.+)$/]
];
const small = s => s.replace(/^(The|To|It) /, w => w.toLowerCase()).replace(/\.$/, '');
function readLine(s) {
  for (const [t, re] of READ) {
    const m = re.exec(small(s));
    if (m) return t === 'once' ? [t, m[2], m[1]] : [t, ...m.slice(1)]; // what can't be undone comes first
  }
  throw new Error('No rule reads: ' + s);
}
/* Follows every happening in order. Whatever is in something goes where that goes, and a holder takes things along. */
function rooms(lines) {
  const at = {};
  for (const [t, who, a, b] of lines) {
    if (t === 'put') at[a] = b;
    if (t === 'took') at[a] = who;
    if (t === 'went') at[who] = a;
  }
  return x => {
    while (at[x]) x = at[x];
    return x;
  };
}
/* Takes what lies free and opens what it can, until nothing new turns up. Does the door open? */
function getsOut(lines, free) {
  const have = new Set(free);
  for (let n = -1; n !== have.size;) {
    n = have.size;
    for (const [t, a, b] of lines) {
      if (t === 'opens' && have.has(a)) have.add('open ' + b);
      if (t === 'in' && have.has('open ' + b)) have.add(a);
    }
  }
  return have.has('open the door');
}
/* Every order of acts that ends with the door. An act needs all it must have, and some acts end the chance of others. */
function orders(lines) {
  const of = t => lines.filter(l => l[0] === t);
  const acts = [...new Set([...of('must'), ...of('once')].flatMap(l => l.slice(1)))];
  const out = [];
  const go = done => {
    if (done.at(-1) === 'open the door') return out.push(done);
    for (const a of acts) {
      if (done.includes(a)) continue;
      if (of('must').some(([, x, y]) => x === a && !done.includes(y))) continue;
      if (of('once').some(([, x, y]) => y === a && done.includes(x))) continue;
      go([...done, a]);
    }
  };
  go([]);
  return out;
}
const openers = lines => lines.filter(l => l[0] === 'opens').map(l => l[1]);
/* Of the things you can start with, those without which there is no way out. */
function needed(lines) {
  const hidden = new Set(lines.filter(l => l[0] === 'in').map(l => l[1]));
  const free = openers(lines).filter(x => !hidden.has(x));
  if (!getsOut(lines, free)) return [];
  return free.filter(
    x =>
      !getsOut(
        lines,
        free.filter(y => y !== x)
      )
  );
}
export function answers(story, ask) {
  const lines = story.map(([s]) => readLine(s));
  const where = /^Which room is (.+) in now\?$/.exec(ask);
  if (where) return [rooms(lines)(where[1])];
  if (ask.startsWith('Which thing')) return needed(lines);
  if (ask.startsWith('Which room must')) return needed(lines).map(rooms(lines));
  const before = /^What must you (do|get) before you (.+)\?$/.exec(ask);
  const stop = before[2];
  if (before[1] === 'get') {
    // needed to get out, out of reach afterwards, and there is no way round what can't be undone
    if (!lines.some(l => l[0] === 'must' && l[1] === 'open the door' && l[2] === stop)) return [];
    return needed(lines).filter(x => lines.some(l => l[0] === 'once' && l[1] === stop && l[2] === 'get ' + x));
  }
  const ways = orders(lines);
  if (!ways.length || !ways.every(w => w.includes(stop))) return [];
  return ways[0].filter(a => a !== stop && ways.every(w => w.includes(a) && w.indexOf(a) < w.indexOf(stop)));
}
