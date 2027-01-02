// Runs the whole trial without an LLM: a stand-in that thinks correctly plays the large one, a sloppy one the tiny one.
// It shows that the parts fit and that the map can learn when to do what. It says nothing about real LLMs.
import assert from 'node:assert/strict';
import { TRIAL as T } from './load.mjs';

const PEOPLE = ['Ana', 'Ben', 'Cal', 'Dora'], BOXES = ['basket', 'jar', 'trunk'], PLACES = ['attic', 'cellar', 'garden', 'study', 'hall'];
let seed = 7;
const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = l => l[Math.floor(luck() * l.length)];
const mixed = l => l.map(x => [luck(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
function room(i, held) {
  const [a, b] = mixed(PEOPLE), [x, y] = mixed(BOXES), at = {};
  const told = [`Someone put the key in the ${x}.`, ...mixed([`${a} has the ${x}.`, `${b} has the ${y}.`])];
  for (let k = 0; k < (held ? 6 : 4); k++) {
    const who = k < 2 ? [a, b][k] : pick([a, b]), to = pick(PLACES.filter(p => p !== at[who]));
    at[who] = to;
    told.push(`${who} went to the ${to}.`);
  }
  return { id: `toy-${held ? 'held' : 'own'}-${i}`, group: 'rooms', family: ['opens', 'now', 'first'][i % 3], held, told: told.join(' '), ask: 'Where is the key now?', answer: `the ${at[a]}`, trap: `the ${at[b]}` };
}
/* The right thought for a state, worked out from the board and the sentence alone. */
function right(text) {
  const board = [...text.matchAll(/^(\d+)\. (.+)$/gm)].map(m => [+m[1], m[2]]);
  const s = text.match(/^Sentence: (.*)$/m)[1];
  const find = re => board.map(([n, f]) => [n, f.match(re)]).find(x => x[1]);
  let m;
  if ((m = s.match(/put the key in the (\w+)/))) return ['note where it is', `the key is in the ${m[1]}`];
  if ((m = s.match(/^(\w+) has the (\w+)/))) return ['note who has it', `${m[1]} has the ${m[2]}`];
  const inBox = find(/^the key is in the (\w+)$/), owner = inBox && find(new RegExp(`^(\\w+) has the ${inBox[1][1]}$`));
  if ((m = s.match(/^(\w+) went to the (\w+)/))) {
    const old = find(new RegExp(`^${m[1]} is in the (\\w+)$`));
    return old ? ['replace the old place', `${m[1]} is in the ${m[2]}`, [old[0]]] : ['note a place', `${m[1]} is in the ${m[2]}`];
  }
  const spot = owner && find(new RegExp(`^${owner[1][1]} is in the (\\w+)$`));
  const said = find(/^so the key goes with (\w+)$/);
  if (!said && owner) return ['it goes along', `so the key goes with ${owner[1][1]}`];
  return ['answer', '', [], spot ? `the ${spot[1][1]}` : 'unknown'];
}
const KINDS = ['note where it is', 'note who has it', 'note a place', 'replace the old place', 'it goes along'];
const say = ([move, add, old = [], answer], more) => `stage: place\nmove: ${move}\nfrom: none\nthought: ${add || 'That settles it.'}\nnew: ${add || 'none'}\nold: ${old.join(', ') || 'none'}\nthen: ${answer ? `answer\nanswer: ${answer}` : more ? 'more' : 'read on'}`;
const calls = { big: 0, tiny: 0 };
async function big(ms) {
  calls.big++;
  const sys = ms[0].content, text = ms.at(-1).content;
  if (sys.startsWith('You sort thoughts. Someone')) return KINDS.map(k => `${k} | place | does it`).join('\n');
  if (sys.startsWith('You sort thoughts into')) return text.split('\n').map((l, i) => `${i + 1}: ${/goes with/.test(l) ? 5 : /No longer/.test(l) ? 4 : /is in the (attic|cellar|garden|study|hall)/.test(l) ? 3 : / has the /.test(l.split('thought:')[1]) ? 2 : 1}`).join('\n');
  if (sys.startsWith('A learner')) return 'step: 1\nkind: 1\nthought: no\nnew: none\nold: none';
  if (sys.startsWith('Answer')) return 'answer: the attic';
  return say(right(text), text.includes(`Sentence: (The`));
}
async function tiny(ms) {
  calls.tiny++;
  const text = ms.at(-1).content;
  if (ms[0].content.startsWith('Answer')) return 'answer: the attic';
  const r = right(text), want = text.match(/^Kind of thought: ([^,]+),/m)?.[1];
  // Told the wrong kind of thought, it writes something useless.
  if (want && want !== r[0] && !(want === T.ANSWER && r[0] === 'answer')) return 'from: none\nthought: Hm.\nnew: none\nold: none\nanswer: unknown';
  return say(r, text.includes('Sentence: (The'));
}
const rooms = [...Array.from({ length: 60 }, (_, i) => room(i, false)), ...Array.from({ length: 24 }, (_, i) => room(i, true))];
const kept = new Map();
const keep = async (k, make) => structuredClone(kept.has(k) ? kept.get(k) : (kept.set(k, await make()), kept.get(k)));
const go = () => T.runTrial({ rooms, share: { rooms: 10, older: 0 }, big, tiny, keep, tell() {} });
const one = await go();
if (process.argv[2]) for (const l of kept.entries()) if (l[0].startsWith('test/corrected')) { console.log(l[0], l[1].answer); for (const t of l[1].trail) console.log('  ', t.state.sentence, '>', t.name, '+', t.add); break; }
const count = side => Object.values(one.results[side]).filter(x => x === 'right').length;
console.log('same move in unseen runs', one.check, '| tries', one.score, '| test of 24:', Object.fromEntries(T.SIDES.map(([s]) => [s, count(s)])), '|', calls);
assert.ok(one.check.same / one.check.of > 0.9, 'the map picks as its teacher does in runs it has not seen');
assert.ok(count('corrected') >= 20, 'the map solves longer rooms than it practised on');
const before = { ...calls };
const two = await go();
assert.deepEqual(calls, before, 'a stopped trial asks nothing twice');
assert.deepEqual(two.mind, one.mind, 'and ends with the same map');
// A correction names the first wrong step, and only what was on the board by then can be crossed out.
const trail = [{ state: { sentence: 'Ana went to the hall.', turn: 0, board: [{ text: 'Ana is in the attic' }] }, name: KINDS[2] }];
const fix = T.readCorrection('step: 1\nkind: 4\nthought: Ana moved.\nnew: Ana is in the hall\nold: Ana is in the attic', one.mind, trail);
assert.deepEqual([fix.at, fix.first.name, fix.first.add, fix.first.old], [0, KINDS[3], 'Ana is in the hall', [1]]);
assert.equal(T.readCorrection('step: 9\nkind: 4', one.mind, trail), null);
// A reply that leaves things out, and a board that hears the same fact twice.
const t = T.readThought('**move:** Note it\nnew: The key is red.\nold: 2 and 3');
assert.deepEqual([t.move, t.add, t.old, t.then, t.answer], ['note it', 'The key is red', [2, 3], 'read on', '']);
assert.ok(T.isAnswer('It is the silver key.', 'the silver key') && !T.isAnswer('the key', 'the silver key') && !T.isAnswer('', 'the key'));
assert.ok(T.isAnswer('emptying the ashes', 'empty the ashes') && T.isAnswer('Moving the rug', 'move the rug') && !T.isAnswer('open the vent', 'empty the ashes') && !T.isAnswer('the red cup', 'the black cup'));
assert.equal(T.readThought('new: 3').add, '', 'a bare number is no fact');
console.log('ok');
