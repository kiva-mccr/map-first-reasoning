// What a false match costs: practice-worded stories with one look-alike line added that changes nothing ("Ivo promised the key to June").
import { E } from './lines.mjs'; import { follows } from './scorers.mjs'; import { BEST, match, puzzles, say } from './whole.mjs'; import { mean } from '../self-improving/pool.mjs';
const NAMES = ['Zed', 'Uma'], ADD = { gifts: ['$1 offered the $t to Uma.', '$1 promised the $t to Uma.', '$1 described the $t to Uma.', '$1 hid the $t from Uma.'], carry: ['Uma reached for the $t.', 'Uma nearly picked up the $t.', 'Uma painted the $t.', '$1 avoided the tower.', '$1 refused to go to the tower.', '$1 came from the tower.'] };
const score = await follows(BEST), sets = { without: [], left: [], matched: [] }, said = {};
for (const p of puzzles().filter(p => ADD[p.family])) for (const add of ADD[p.family]) {
  const story = p.story.map(([s]) => s), last = /^(\w+) .*?the (\w+)(?: to (\w+))?/.exec(story.findLast(s => p.family === 'gifts' || / picked up /.test(s))), who = last[3] ?? last[1], line = add.replace('$1', who).replace('$t', last[2]), id = p.id + add.replace(/\W/g, '');
  const all = [...story, line], then = await match(all, score); (said[add] ??= []).push(then.at(-1) === line ? null : then.at(-1).replace(/^\w+/, 'X'));
  const q = l => ({ ...p, id, story: l.map(s => [s, 'question']) }); sets.without.push({ ...q(story), id: id + 'w' }); sets.left.push({ ...q(all), id: id + 'l' }); sets.matched.push({ ...q(then), id: id + 'm' });
}
for (const [a, l] of Object.entries(said)) console.log(a, '->', l.filter(Boolean).length + '/' + l.length, 'taken for', [...new Set(l.filter(Boolean))].slice(0, 2).join(' / '));
E.SET.fill = 'memory'; const maps = [1, 2, 3, 4].map(s => { const m = E.newMap(s); E.MEM.teach(E.MEM.memoryOf(m), E.PRACTICE.flatMap(E.MEM.examplesFrom)); for (let i = 0; i < 15; i++) E.runPass(m, E.PRACTICE); return m; });
for (const [n, l] of Object.entries(sets)) console.log(n, l.length, 'right', mean(maps.map(m => mean(l.map(p => +E.isRight(E.solve(m, p, { learning: false })))))).toFixed(2));
