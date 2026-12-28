// Public puzzles that nobody on this project wrote, turned into the page's form. The files stay outside the repository, see README.md.
import { readFileSync } from 'node:fs';
const NAMES = { 1: 'where is a person', 2: 'where is a thing', 3: 'where was a thing before', 4: 'compass, one step', 5: 'who gave what to whom', 6: 'yes or no: where', 7: 'how many carried', 8: 'what is carried', 9: 'yes or no: "no longer"', 10: 'yes, no or maybe', 11: 'where, with he and she', 12: 'where, two people', 13: 'where, with they', 14: 'where, by time of day', 15: 'what someone fears', 16: 'what color, by example', 17: 'above, below, left, right', 18: 'what fits in what', 19: 'finding the way', 20: 'why someone goes' };
const YES = new Set([6, 9, 10, 17, 18]);
/* Every line is a fact or a happening, as in the page's own puzzles. mark 'facts' calls all of them facts, as the 16 bAbI stories in the page are. */
const kindOf = (s, mark) => mark === 'facts' || /\b(is|are|was|were|fits|says|tells|lies)\b|^If /.test(s) ? 'fact' : 'question';
const line = (s, mark) => [s, kindOf(s, mark)];
/* bAbI, 20 tasks (Weston and others, 2015), CC BY 3.0. used: the texts of stories the maps know already, which are left out. */
export function babi(file, { used = new Set(), mark = 'by verb' } = {}) {
  const seen = new Set(), out = [];
  for (const row of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    const { passage, question, answer, task } = JSON.parse(row), text = passage.trim(), key = text + '|' + question; if (seen.has(key) || used.has(key)) continue; seen.add(key);
    out.push({ id: 'babi' + task + '-' + out.length, set: 'bAbI', kind: `${task}. ${NAMES[task]}`, known: task === 2 || task === 15, answerIn: YES.has(task) ? 'yes or no' : new RegExp('\\b' + answer.slice(0, 3), 'i').test(text) ? 'in the story' : 'not in the story', text, story: text.split('\n').map(s => line(s, mark)), ask: question, answer });
  }
  return out;
}
/* BIG-Bench Hard (Suzgun and others, 2022), MIT licence. The model is shown the whole text with its choices. The map gets the sentences and the last question. */
const BBH = { logical_deduction_three_objects: 'order of three things', tracking_shuffled_objects_three_objects: 'swaps between three people', web_of_lies: 'who lies' };
export function bbh(folder, { mark = 'by verb' } = {}) {
  return Object.entries(BBH).flatMap(([file, kind]) => JSON.parse(readFileSync(`${folder}/${file}.json`, 'utf8')).examples.map(({ input, target }, i) => {
    const [body, list] = input.split('\nOptions:\n'), options = list?.split('\n').map(o => o.slice(4)), parts = body.replace(/^Question: /, '').replace(/^The following paragraphs .*?within each paragraph\. /, '').split(/(?<=[.?])\s+/);
    const ask = file.startsWith('logical') ? 'Which of these is true?' : parts.pop();
    return { id: file + '-' + i, set: 'BIG-Bench Hard', kind, answerIn: options ? 'in the choices' : 'yes or no', text: body, options, story: parts.map(s => line(s, mark)), ask, answer: options ? options['ABC'.indexOf(target[1])] : target };
  }));
}
/* The judge is the same for the map and the LLM: the page's own comparison, or a reply of at most eight words that holds the right answer and no other
   answer of that kind of puzzle. Three choices may also be named by their letter. */
export function judge(page, others) {
  const WORDS = 'none one two three four five six seven eight nine'.split(' '), plain = s => page(s).replace(/\b\d\b/g, d => WORDS[d]);      // "1" is "one"
  const has = (big, small) => (' ' + big + ' ').includes(' ' + small + ' ');
  return (p, said) => {
    if (said === null || said === undefined) return false;
    if (p.options) { const m = /^\(?([ABC])\)?(?:[\s).:]|$)/.exec(said.trim()); if (m) return p.options['ABC'.indexOf(m[1])] === p.answer; }
    const a = plain(said), b = plain(p.answer); if (a === b) return true; if (!a || a.split(' ').length > 8 && !p.options) return false;
    const rivals = (p.options ?? others.get(p.kind) ?? []).map(plain).filter(o => o !== b && !has(b, o)); return has(a, b) && !rivals.some(o => has(a, o));
  };
}
export const answersOf = list => { const m = new Map(); for (const p of list) m.set(p.kind, [...new Set([...(m.get(p.kind) ?? []), p.answer])]); return m; };
/* n puzzles of each kind, picked by a fixed seed. first: only the first so many of those, for the slow runs. */
export function sample(list, n, seed, first = n) {
  let a = seed; const luck = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, by = Map.groupBy(list, p => p.kind);
  return [...by.values()].flatMap(l => { l = [...l]; const out = []; while (l.length && out.length < n) out.push(l.splice(Math.floor(luck() * l.length), 1)[0]); return out.slice(0, first); });
}
