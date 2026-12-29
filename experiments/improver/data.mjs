import { readFileSync } from 'node:fs'; import { chance, shuffled } from './mind.mjs'; import { read } from '../../parts.mjs';
const text = (s, q) => s.trim() + '|' + q;
/* Puzzles kept for the page's big public test, and the stories the page knows already, are left out everywhere. */
export function load(folder) {
  const pub = JSON.parse(readFileSync(new URL('../../packs/public-puzzles.json', import.meta.url), 'utf8')), used = new Set([...pub.test, ...pub.practice].map(p => text(p.text, p.ask)));
  const { SHORT, FRESH } = new Function(read('src/engine.js') + '\nreturn { SHORT, FRESH };')(); for (const p of [...SHORT, ...FRESH]) used.add(text(p.story.map(s => s[0]).join('\n'), p.ask));
  const get = split => { const seen = new Set(), out = []; for (const l of readFileSync(`${folder}/babi/${split}.jsonl`, 'utf8').split('\n').filter(Boolean)) { const { passage, question, answer, task } = JSON.parse(l), k = text(passage, question); if (used.has(k) || seen.has(k)) continue; seen.add(k); out.push({ id: split + task + '-' + out.length, task, story: passage.trim().split('\n'), ask: question, answer }); } return out; };
  return { get, sample: (list, tasks, n, seed) => tasks.flatMap(t => shuffled(list.filter(p => p.task === t), seed, t).slice(0, n)) };
}
export const ODD = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19], EVEN = ODD.map(n => n + 1);
export { chance };
