// The scores of real.mjs, map by map against the same map number without the ideas. node read-real.mjs
import { readFileSync } from 'node:fs';
import { margin, mean } from '../self-improving/pool.mjs';
const by = {};
for (const l of readFileSync(new URL('results/real.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean)) {
  const d = JSON.parse(l);
  (by[d.arm] ??= {})[d.seed] = d;
}
const share = w => d => (100 * (d.why[w] ?? 0)) / d.n;
const V = {
  'right %': share('right'),
  'right, older kinds %': d => (100 * d.older) / d.nOlder,
  'right, thinking kinds %': d => (100 * (d.right - d.older)) / (d.n - d.nOlder),
  'stopped too early %': share('stopped too early'),
  'wrong fact used %': share('wrong fact used'),
  'false thought %': share('false thought'),
  'no answer %': share('no answer'),
  'LLM calls a puzzle': d => d.calls / d.n,
  'LLM calls in practice, all': d => d.practiceCalls
};
for (const f of Object.keys(Object.values(by.off)[0].of)) V['- ' + f] = d => (100 * d.of[f][0]) / d.of[f][1];
for (const arm of Object.keys(by).filter(a => a !== 'off')) {
  const maps = Object.keys(by[arm]).filter(k => by.off[k]);
  console.log(`${arm}, ${maps.length} maps`);
  for (const v in V) {
    const d = maps.map(k => V[v](by[arm][k]) - V[v](by.off[k]));
    const at = a => mean(maps.map(k => V[v](by[a][k]))).toFixed(/puzzle/.test(v) ? 2 : 1);
    console.log('  ', v.padEnd(28), at('off'), 'to', at(arm), `(${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(2)} ±${margin(d).toFixed(2)})`);
  }
}
