// How often each way of matching puts a line into the right known wording, and how often it is fooled. The bar is set on dev and then used on test.
import { set } from './lines.mjs'; import { vectors, words, follows, dictionary } from './scorers.mjs';
const show = process.argv.includes('show'), only = process.argv.find(a => a.startsWith('only='))?.slice(5), lists = process.argv.includes('test') ? ['dev', 'test'] : ['dev'];
const ways = { dictionary, 'word vectors 2M': () => words('minishlab/potion-base-2M'), 'word vectors 8M': words, 'sentence vectors': vectors, 'follows xsmall': follows, 'follows small': () => follows('Xenova/nli-deberta-v3-small'), 'follows MiniLM2': () => follows('cross-encoder/nli-MiniLM2-L6-H768'), 'follows xsmall-33': () => follows('MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33'), 'same question': () => follows('cross-encoder/quora-distilroberta-base') };
const count = (xs, bar) => { const r = { right: 0, wrong: 0, left: 0, fooled: 0, lines: 0, traps: 0 }; for (const x of xs) { const said = x.best && x.best.s >= bar ? x.best.o.text : x.reads ? 'same' : null; if (x.want) { r.lines++; r[said === null ? 'left' : said === x.want ? 'right' : 'wrong']++; } else { r.traps++; if (said) r.fooled++; } } return r; };
for (const [n, make] of Object.entries(ways)) { if (only && !n.includes(only)) continue;
  const score = await make(); let bar;
  for (const list of lists) { const xs = set(list), t0 = performance.now(); let pairs = 0;
    for (const x of xs) { const s = await score(x.options.map(o => [x.line, o.text])); pairs += s.length; x.best = null; s.forEach((v, i) => { if (!x.best || v > x.best.s) x.best = { s: v, o: x.options[i] }; }); }
    const ms = (performance.now() - t0) / xs.length;
    if (list === 'dev') { let top = -1e9; for (const x of [...xs.map(x => x.best?.s ?? 0), 1.01]) { const r = count(xs, x), v = r.right - 2 * r.wrong - 6 * r.fooled; if (v > top) { top = v; bar = x; } } }
    const r = count(xs, bar), pc = (a, b) => (100 * a / b).toFixed(0) + '%'; console.log(n.padEnd(20), list.padEnd(5), 'right', pc(r.right, r.lines), 'wrong', pc(r.wrong, r.lines), 'left', pc(r.left, r.lines), '| fooled', r.fooled + '/' + r.traps, '| bar', bar.toFixed(3), ms.toFixed(1), 'ms a line');
    if (show) { const seen = new Set(); for (const x of xs) { const said = x.best && x.best.s >= bar ? x.best.o.text : null; if (said === x.want || seen.has(x.wording)) continue; seen.add(x.wording); console.log('   ', x.frame, '|', x.line, '->', said, '| best', x.best?.s.toFixed(3), x.best?.o.text); } } } }
