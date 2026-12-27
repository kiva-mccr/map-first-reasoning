// Works out every sentence the steps can write about a new practice puzzle, right or wrong, so that they can be worked examples. Never used on a held-back puzzle.
// words 'old': the same reasoning written with "From A and B, it follows that C", a step the map has already. It shows whether the habit helps or only the lesson.
const low = s => s.toLowerCase().replace(/[.?]$/, '').replace(/,/g, ' ,').trim();
const sem = s => { const m = /^it is not true that (.+?) is (.+)$/.exec(s); return m ? `${m[1]} is not ${m[2]}` : s; };
const IF = s => /^if (.+?) , (.+)$/.exec(s)?.slice(1), NOT = s => /^(.+?) is not (.+)$/.exec(s), IS = s => NOT(s) || /^if /.test(s) || / says /.test(s) || / or /.test(s) ? null : /^(.+?) is (.+)$/.exec(s), OR = s => /^if /.test(s) ? null : /^(.+?) is ((?:in )?)(.+) or (.+)$/.exec(s);
const against = (a, b) => { const x = IS(a), n = NOT(b), y = IS(b); return !!x && (!!n && n[1] === x[1] && n[2] === x[2] || !!y && y[1] === x[1] && y[2] !== x[2] && /^in /.test(x[2]) && /^in /.test(y[2])); };
const NEED = s => /^to get (.+?) , (\w+) needs (.+)$/.exec(s)?.slice(1), SAYS = s => /^(\w+) says every (\w+) is (.+)$/.exec(s)?.slice(1);
export function lessons(p, words = 'habit') {
  const facts = [], rows = [], ask = low(p.ask), topic = /(?:get|wants|holds|must|does|will) (the \w+)|(?:is|must|be) (the \w+)/.exec(ask), about = topic?.[1] ?? topic?.[2], seen = new Set();
  p.story.forEach(([s], i) => facts.push({ label: 's' + (i + 1), kind: 'fact', text: low(s), deps: new Set(), up: [] })); facts.push({ label: 'q', kind: 'ask', text: ask, deps: new Set(), up: [] });
  const add = (id, from, by, kind, text, truth = true) => {
    const label = id + ':' + from.map(x => x.label).join('+') + (id === 'suppose' ? by.claim : ''); if (seen.has(label)) return;
    const up = new Set(from.flatMap(x => [x.text, ...x.up])); if (id !== 'answer' && [...up].some(t => sem(t) === sem(text))) return;
    seen.add(label); const deps = new Set(id === 'clash' ? [] : from.flatMap(x => [...x.deps])); if (id === 'suppose') deps.add(label);
    rows.push([id, label, Object.fromEntries(Object.entries(by).map(([b, v]) => [b, [v, from[0].label]])), null, { true: truth, from: from.map(x => x.label) }]);
    if (id !== 'answer') facts.push({ label, kind, text, deps, up: [...up] });
  };
  const old = words === 'old', join = (a, b, text) => add('follows', [a, b], { 'fact 1': a.text, 'fact 2': b.text, 'new fact': text }, 'fact', text);
  for (let was = -1; was !== facts.length && facts.length < 150;) {
    was = facts.length; const now = [...facts], F = now.filter(x => x.kind === 'fact'), N = now.filter(x => x.kind === 'note'), G = now.filter(x => x.kind === 'goal'), told = F.filter(x => /^s\d/.test(x.label));
    for (const a of F) {
      const o = OR(a.text), s = SAYS(a.text);
      if (o && !old && p.family !== 'explain') for (const x of [...o[3].split(' , '), o[4]]) add('suppose', [a], { claim: `${o[1]} is ${o[2]}${x}` }, 'note', `${o[1]} is ${o[2]}${x}`);
      for (const b of F) if (a !== b) {
        const i = IF(b.text), j = IF(a.text), n = NOT(sem(b.text)), nd = NEED(a.text), ne = NEED(b.text), t = IS(a.text);
        if (o && n && !b.deps.size) {                                                          // rule one out
          const all = [...o[3].split(' , '), o[4]], out = p.family === 'explain' || / or the .* is /.test(a.text) ? null : n[1] === o[1] && all.find(x => o[2] + x === n[2]);
          if (out) { const left = all.filter(x => x !== out), text = `${o[1]} is ${o[2]}${left.length > 1 ? left.slice(0, -1).join(' , ') + ' or ' + left.at(-1) : left[0]}`; add('ruleout', [b, a], { one: out, 'what is left': text }, 'fact', text); }
        }
        if (n && / or /.test(a.text) && !/^if/.test(a.text) && p.family === 'explain') { const two = a.text.split(' or '), k = two.indexOf(`${n[1]} is ${n[2]}`); if (k >= 0) add('ruleout', [b, a], { one: two[k], 'what is left': two[1 - k] }, 'fact', two[1 - k]); }
        if (i && a.text === i[1] && p.family === 'explain') add('because', [a, b], { result: i[1], cause: i[0] }, 'fact', i[0], false);
        if (j && n && against(j[1], b.text) && !b.deps.size) { if (!old) add('test', [a, b], { claim: j[0], X: n[1], trait: n[2] }, 'fact', 'it is not true that ' + j[0]); }
        if (old && j && against(j[1], b.text)) join(a, b, j[0].replace(' is ', ' is not '));
        if (old && j && i && j[1] === i[0]) join(a, b, `if ${j[0]} , ${i[1]}`);
        if (old && p.family === 'explain' && j && i && j[1] === i[1] && +a.label.slice(1) < +b.label.slice(1)) join(a, b, `${j[0]} or ${i[0]}`);
        if (p.family === 'apart' && t && n && t[2] === n[2] && /^the /.test(t[1]) && !/^the /.test(n[1])) old ? join(a, b, `${t[1]} is not ${n[1]}`) : add('apart', [a, b], { X: t[1], trait: t[2], Y: n[1] }, 'fact', `${t[1]} is not ${n[1]}`);
        if (old && s && IS(b.text)?.[2] === 'a ' + s[1]) join(a, b, `${s[0]} says ${IS(b.text)[1]} is ${s[2]}`);
        const c = /^(\w+) says (\w+) is (afraid .+)$/.exec(a.text); if (old && c && n && n[1] === c[2] && n[2] === c[3]) join(a, b, `${c[1]} is wrong`);
        if (old && nd && ne && nd[2] === ne[0]) join(a, b, `to get ${nd[0]} , ${nd[1]} needs ${ne[2]}`);
        const at = IS(b.text); if (old && nd && at && at[1] === nd[2] && nd[0] === about && !told.some(x => NEED(x.text)?.[0] === nd[2])) join(a, b, `${nd[1]} starts at ${at[2].slice(3)}`);
        if (!old) for (const x of told) {
          if (x === a || x === b) continue;
          if (s && IS(b.text)?.[2] === 'a ' + s[1] && NOT(x.text)?.[1] === IS(b.text)[1] && NOT(x.text)[2] === s[2]) add('counter', [a, b, x], { X: IS(b.text)[1], kind: s[1], trait: s[2], who: s[0] }, 'fact', `${s[0]} is wrong`);
          if (p.family === 'explain' && i && j && i[1] === j[1] && x.text === i[1]) for (const y of told) if (NOT(y.text) && against(j[0], y.text)) add('both', [a, b, x, y], { X: NOT(y.text)[1], trait: NOT(y.text)[2], result: i[1], cause: i[0] }, 'fact', i[0]);
        }
        for (const x of N) if (a.deps.has(x.label) && !NOT(b.text) && against(a.text, b.text) && !b.deps.size) add('clash', [x, a, b], { X: IS(a.text)[1], place: IS(a.text)[2].slice(3), 'other place': IS(b.text)[2].slice(3), claim: x.text }, 'fact', 'it is not true that ' + x.text);
      }
    }
    for (const a of [...F, ...N]) for (const b of told) { const i = IF(b.text); if (i && a.text === i[0]) add('rule', [a, b], { cause: i[0], result: i[1] }, 'fact', i[1]); }
    if (p.family === 'plan') {
      add('goal', [now.find(x => x.kind === 'ask')], { thing: about }, 'goal', about);
      for (const g of G) for (const a of told) { const n = NEED(a.text), i = IS(a.text); if (n && n[0] === g.text) add('need', [g, a], { goal: g.text, need: n[2] }, 'goal', n[2]); if (i && i[1] === g.text) add('first', [g, a], { thing: g.text, place: i[2].slice(3) }, 'fact', 'start at ' + i[2].slice(3), !told.some(x => NEED(x.text)?.[0] === g.text)); }
    }
  }
  for (const a of facts.filter(x => x.kind === 'fact')) {                                       // the answer takes the part the question asks for
    const i = IS(a.text), o = OR(a.text), f = p.family; let v = null;
    if (f === 'test' || f === 'suppose') v = i && i[1] === about ? i[2].replace(/^in /, '') : o && o[4];
    else if (f === 'apart') v = i && i[1] === about ? i[2] : o && o[4];
    else if (f === 'counter') v = /^(\w+) (?:is wrong|says every)/.exec(a.text)?.[1];
    else if (f === 'plan') v = /^(?:start|\w+ starts) at (.+)$/.exec(a.text)?.[1] ?? (i && i[2].slice(3));
    else v = IF(a.text)?.[0] ?? (/ or /.test(a.text) ? a.text.split(' or ')[0] : /^s/.test(a.label) ? null : a.text);
    if (v) add('answer', [a], { thing: v }, 'answer', v, v === low(p.answer));
  }
  return rows;
}
/* The rows an arm can use: its steps, and only what can be reached with them. */
export function rowsFor(p, steps, words) {
  const have = new Set([...p.story.map((_, i) => 's' + (i + 1)), 'q']), all = lessons(p, words), out = []; for (let was = -1; was !== out.length;) { was = out.length; for (const r of all) if (!have.has(r[1]) && steps(r[0]) && r[4].from.every(l => have.has(l))) { have.add(r[1]); out.push(r); } } return out;
}
