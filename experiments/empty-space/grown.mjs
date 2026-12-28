// The engine with one step hidden and one grown step in its place. The memory fills the blanks, so no language model is needed once the step has worked examples.
import { engineText } from '../engine-2.16.mjs';
/* What a finished sentence says that is new: the part after the last "so" or "then", or after the comma of "If ..., ..." and "When ..., ...". What only says that it is so is left off. */
export function claimOf(text) {
  let s = text.trim().replace(/\.$/, ''); const m = [...s.matchAll(/(?:^|[,.;:] )(?:and )?(?:so now|so|then|therefore)\b,? /gi)].pop();
  if (m) s = s.slice(m.index + m[0].length); else if (/^(if|when|since|because)\b/i.test(s)) s = s.split(', ').pop();
  return s.replace(/(?<=\]) (?:must |will )?(?:also )?(?:be true|is true|happens?|have happened|has happened|happened|follows)$/i, '').trim();
}
const blanksOf = text => [...new Set([...text.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]))];
export function engine(hide, text = null) {
  let s = engineText(); const put = (a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once: ' + a); s = s.replace(a, () => b); };
  const step = { id: 'grown', name: 'Grown', text: text ?? 'Grown [a].', needs: ['question'], triggers: [], makes: 'fact', blanks: Object.fromEntries(blanksOf(text ?? '[a]').map(b => [b, ['copy', 'fact', 'event']])), shown: [] };
  put('].concat(PACK.templates)', `].concat(PACK.templates, ${JSON.stringify([step])})`);
  put("(FROM.flatMap(a => TO.map(b => a + '>' + b)));", "(FROM.flatMap(a => TO.map(b => a + '>' + b))).sort((a, b) => a.includes('grown') - b.includes('grown'));");
  put('stepIn = id => SET.steps', `HIDE = new Set(${JSON.stringify([...(hide ? [hide] : []), ...(text ? [] : ['grown'])])}), stepIn = id => !HIDE.has(id) && (SET.steps`); put('&& CROWD.has(id));', '&& CROWD.has(id)));');
  put('const CLAIM = {', `const CLAIM = { grown: ${JSON.stringify(claimOf(step.text))},`);
  put('from: labels.map(s => made[s]), ask, names, true: about?.true !== false }); return false;', 'from: labels.map(s => made[s]), ask, names, true: about?.true !== false }); if (HIDE.has(t)) out.pop(); return false;');   // no worked example of the hidden step is remembered; those of the other steps stay
  const E = new Function(s + '\nreturn { SET, T, PRACTICE, newMap, runPass, solve, isRight, average, memoryOf: MEM.memoryOf, teach: MEM.teach, examplesFrom: MEM.examplesFrom, low: MEM.low, put: MEM.put, inWords: MEM.inWords, askShape, sameAnswer, namesIn: p => new Set(p.story.flatMap(([s]) => s.replace(/^(The|If|Every|Then|A|An|To) /, "").match(/\b[A-Z][a-z]+/g) ?? []).map(lower)) };')();
  Object.assign(E.SET, { fill: 'memory', starter: 'all' }); return E;
}
