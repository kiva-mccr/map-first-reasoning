// A small world for trying out the parts without an LLM. Code that thinks correctly plays the large LLM. The tiny one thinks
// the same, but slips now and then: it forgets what is no longer true, names a wrong thing, or writes nothing of use.
import { ALL as T } from './load.mjs';

const PEOPLE = ['Ana', 'Ben', 'Cal', 'Dora', 'Eli', 'Fay'], BOXES = ['basket', 'jar', 'trunk', 'satchel'], PLACES = ['attic', 'cellar', 'garden', 'study', 'hall', 'yard'];
const KEYS = ['brass key', 'silver key', 'bone key', 'magnet', 'crowbar', 'red card'], LOCKS = ['safe', 'chest', 'cabinet', 'locker', 'drawer'];
const IDLE = ['It rained all day.', 'A clock ticked somewhere.', 'Nobody spoke for a while.'];
export const KINDS = ['note where it is', 'note who has it', 'note a place', 'replace the old place', 'pass it on', 'note what opens what', 'note what is inside', 'let it go', 'see who carries it', 'go one step back'];
const hash = t => {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export function world(seed, n = {}) {
  let k = 0;
  const luck = () => hash(`${seed} ${k++}`);
  const pick = l => l[Math.floor(luck() * l.length)];
  const mixed = l => l.map(x => [luck(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const go = (who, to) => pick([`${who} went to the ${to}.`, `${who} walked over to the ${to}.`, `${who} was off to the ${to}.`]);
  const make = {
    now(long) {
      const [a, b] = mixed(PEOPLE), [x, y] = mixed(BOXES), at = {};
      const told = [`Someone put the key in the ${x}.`, ...mixed([`${a} has the ${x}.`, `${b} has the ${y}.`])];
      for (let i = 0; i < (long ? 6 : 3); i++) {
        const who = i < 2 ? [a, b][i] : pick([a, b]), to = pick(PLACES.filter(p => p !== at[who]));
        at[who] = to;
        told.push(go(who, to));
      }
      return { told, ask: 'Where is the key now?', answer: `the ${at[a]}`, trap: `the ${at[b]}` };
    },
    opens(long) {
      const d = long ? 4 : 2, keys = mixed(KEYS), locks = ['door', ...mixed(LOCKS)], told = [];
      for (let i = 0; i < d; i++) told.push(pick([`The ${keys[i]} opens the ${locks[i]}.`, `Only the ${keys[i]} will do for the ${locks[i]}.`]), i < d - 1 ? pick([`The ${keys[i]} is in the ${locks[i + 1]}.`, `Inside the ${locks[i + 1]} lies the ${keys[i]}.`]) : `The ${keys[i]} lies in the open.`);
      return { told: mixed(told), ask: 'What do you need first to open the door?', answer: `the ${keys[d - 1]}`, trap: `the ${keys[0]}` };
    },
    gifts(long) {
      const told = [], who = mixed(PEOPLE);
      told.push(`${who[0]} has the basket.`);
      let at = who[0];
      for (let i = 0; i < (long ? 4 : 2); i++) {
        const to = pick(who.filter(p => p !== at));
        told.push(pick([`${at} gave the basket to ${to}.`, `${to} got the basket from ${at}.`]));
        at = to;
      }
      return { told, ask: 'Who has the basket now?', answer: at, trap: who[0] };
    },
    // Only in the test: a box that is given away and carried about.
    mix() {
      const [a, b] = mixed(PEOPLE), [x] = mixed(BOXES), [p, q, r] = mixed(PLACES);
      const told = [`Someone put the key in the ${x}.`, `${a} has the ${x}.`, go(a, p), go(b, q), `${a} gave the ${x} to ${b}.`, luck() < 0.5 ? go(b, r) : go(a, r)];
      return { told, ask: 'Where is the key now?', answer: `the ${told[5].startsWith(b) ? r : q}`, trap: `the ${told[5].startsWith(b) ? p : r}` };
    }
  };
  const room = (family, i, held) => {
    const r = make[family](held && i % 2);
    const told = [...r.told];
    if (luck() < 0.5) told.splice(1 + Math.floor(luck() * (told.length - 1)), 0, pick(IDLE));
    return { ...r, id: `toy-${family}-${held ? 'held' : 'own'}-${i}`, group: 'rooms', family, held, told: told.join(' ') };
  };
  const out = [];
  for (const f of ['now', 'opens', 'gifts']) for (let i = 0; i < (n.own ?? 30); i++) out.push(room(f, i, false));
  for (const f of ['now', 'opens', 'gifts', 'mix']) for (let i = 0; i < (n.held ?? 20); i++) out.push(room(f, i, true));
  return out;
}

/* The right thought, worked out from what an LLM would see and from nothing else: [kind, fact, old, answer]. */
function right(text) {
  const board = [...text.matchAll(/^(\d+)\. (.+)$/gm)].map(m => [+m[1], m[2]]);
  const s = text.match(/^Sentence: (.*)$/m)[1];
  const ask = text.match(/^Question: (.*)$/m)[1];
  const find = re => board.map(([n, f]) => [n, f.match(re)]).find(x => x[1]);
  let m;
  const used = (r, ...from) => Object.assign(r, { from: from.filter(Boolean).map(x => x[0]) });
  if (!s.startsWith('(The')) {
    if (text.includes('Same sentence, already noted')) return ['let it go', ''];
    if ((m = s.match(/put the key in the (\w+)/))) return ['note where it is', `the key is in the ${m[1]}`];
    if ((m = s.match(/^(\w+) has the (\w+)/))) return ['note who has it', `${m[1]} has the ${m[2]}`];
    if ((m = s.match(/^(\w+) gave the (\w+) to (\w+)/) ?? (s.match(/^(\w+) got the (\w+) from (\w+)/) && (([, c, x, a]) => [0, a, x, c])(s.match(/^(\w+) got the (\w+) from (\w+)/))))) {
      const old = find(new RegExp(`^${m[1]} has the ${m[2]}$`));
      return ['pass it on', `${m[3]} has the ${m[2]}`, old ? [old[0]] : []];
    }
    if ((m = s.match(/^(\w+) (?:went|walked over|was off) to the (\w+)/))) {
      const old = find(new RegExp(`^${m[1]} is in the (\\w+)$`));
      return old ? ['replace the old place', `${m[1]} is in the ${m[2]}`, [old[0]]] : ['note a place', `${m[1]} is in the ${m[2]}`];
    }
    if ((m = s.match(/^(?:The|Only the) (.+?) (?:opens|will do for) the (.+)\./))) return ['note what opens what', `the ${m[1]} opens the ${m[2]}`];
    if ((m = s.match(/^The (.+?) is in the (.+)\./))) return ['note what is inside', `the ${m[1]} is in the ${m[2]}`];
    if ((m = s.match(/^Inside the (.+?) lies the (.+)\./))) return ['note what is inside', `the ${m[2]} is in the ${m[1]}`];
    return ['let it go', ''];
  }
  if (/door/.test(ask)) {
    let need = 'door', from = [], deep = 0;
    for (;;) {
      const key = find(new RegExp(`^the (.+) opens the ${need}$`));
      if (!key) return ['answer', '', [], 'unknown'];
      const fact = `you need the ${key[1][1]}`;
      const box = find(new RegExp(`^the ${key[1][1]} is in the (.+)$`));
      if (!find(new RegExp(`^${fact}$`))) return used(['go one step back', fact], key, from[0]);
      if (!box || deep++ > 9) return used(['answer', '', [], `the ${key[1][1]}`], find(new RegExp(`^${fact}$`)));
      from = [box];
      need = box[1][1];
    }
  }
  if (/^Who/.test(ask)) {
    const has = find(/^(\w+) has the basket$/);
    return used(['answer', '', [], has?.[1][1] ?? 'unknown'], has);
  }
  const box = find(/^the key is in the (\w+)$/), owner = box && find(new RegExp(`^(\\w+) has the ${box[1][1]}$`));
  const spot = owner && find(new RegExp(`^${owner[1][1]} is in the (\\w+)$`)), said = find(/^the key goes with (\w+)$/);
  if (!said && owner) return used(['see who carries it', `the key goes with ${owner[1][1]}`], box, owner);
  return used(['answer', '', [], spot ? `the ${spot[1][1]}` : 'unknown'], said, spot);
}
const form = (r, more) => {
  const [move, add, old = [], answer] = r;
  return `stage: place\nmove: ${move}\nfrom: ${(r.from ?? []).join(', ') || 'none'}\nthought: ${add || 'Nothing more here.'}\nnew: ${add || 'none'}\nold: ${old.join(', ') || 'none'}\nthen: ${answer ? `answer\nanswer: ${answer}` : more ? 'more' : 'read on'}`;
};
const ended = text => text.includes('Sentence: (The');
const nameOf = r => (r[0] === 'answer' ? T.ANSWER : r[0]);

/* Goes over a learner's steps again and finds the first one that is not the right one. */
function correct(text, kinds) {
  const ask = text.match(/^Question: (.*)$/m)[1];
  const board = [];
  let before = '';
  const number = name => kinds.indexOf(name) + 1;
  for (const row of text.split("The learner's steps:\n")[1].split('\n')) {
    const [, n, sentence, name, rest] = row.match(/^(\d+)\. At "(.*?)" \[(.*?)\] ?(.*)$/);
    const turn = sentence === before;
    const want = right(`Question: ${ask}\n${board.map((f, i) => (f ? `${i + 1}. ${f}` : '')).filter(Boolean).join('\n')}\nSentence: ${sentence}`);
    const add = rest.match(/New fact: (.*?)\.(?: Crossed| Answer|$)/)?.[1] ?? '', gone = rest.match(/Crossed out: (.*?)\./)?.[1]?.split('; ') ?? [];
    const expect = turn && !sentence.startsWith('(The') ? T.READ : nameOf(want);
    const ok = name === expect && (name === T.READ || (add === want[1] && gone.length === (want[2] ?? []).length));
    if (!ok) return `step: ${n}\nkind: ${number(expect)}\nthought: ${want[1] || 'Go on.'}\nnew: ${want[1] || 'none'}\nold: ${(want[2] ?? []).map(i => board[i - 1]).join('; ') || 'none'}${want[3] ? `\nanswer: ${want[3]}` : ''}`;
    for (const g of gone) board[board.indexOf(g)] = null;
    if (add && !board.includes(add)) board.push(add);
    before = name === T.READ ? '' : sentence;
  }
  return 'step: none';
}

export function standIns({ slips = 0.15, seed = 1 } = {}) {
  const calls = { big: 0, tiny: 0 };
  const big = async ms => {
    calls.big++;
    const sys = ms[0].content, text = ms.at(-1).content;
    if (sys.startsWith('You sort thoughts. Someone')) return KINDS.map(k => `${k} | place | does it`).join('\n');
    if (sys.startsWith('You sort thoughts into')) return text.split('\n').map((l, i) => `${i + 1}: ${KINDS.indexOf(l.match(/\(([^()]*)\) it thought/)[1]) + 1}`).join('\n');
    if (sys.startsWith('A learner')) return correct(text, [...KINDS, T.READ, T.ANSWER]);
    return 'answer: unknown';
  };
  const think = async ms => form(right(ms.at(-1).content), ended(ms.at(-1).content));
  const tiny = async (ms, { heat = 0 } = {}) => {
    calls.tiny++;
    const again = /once more, in the same form/.test(ms.at(-1).content);
    const text = again ? ms.at(-3).content : ms.at(-1).content;
    if (ms[0].content.startsWith('Answer')) return 'answer: unknown';
    const want = text.match(/^Kind of thought: ([^,]+),/m)?.[1], r = right(text);
    // Told a kind of thought that does not belong here, it writes something useless.
    if (want && want !== nameOf(r)) return 'from: none\nthought: Hm.\nnew: none\nold: none\nanswer: unknown';
    const roll = hash(`${seed} ${heat} ${again} ${text}`), which = hash(`which ${seed} ${heat} ${again} ${text}`);
    if (roll < slips * (again ? 0.5 : 1)) {
      const s = [...r];
      s.from = r.from;
      if (which < 0.4) s[2] = [];
      else if (which < 0.8 && s[1]) s[1] = s[1].replace(/\S+$/, which < 0.6 ? 'moon' : (text.match(/(\w+)\.$/m)?.[1] ?? 'moon'));
      else s[1] = '';
      return form(s, ended(text));
    }
    return form(r, ended(text));
  };
  return { big: async (ms, o) => (/^You read a story/.test(ms[0].content) ? (calls.big++, think(ms)) : big(ms)), tiny, calls };
}
