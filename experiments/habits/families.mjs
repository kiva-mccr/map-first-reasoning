// Right answers per new kind and per mix. node families.mjs results/<file> [arms, separated by /]
import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync(process.argv[2])), arms = process.argv[3]?.split('/') ?? Object.keys(r), keys = Object.keys(r[arms[0]][0]).filter(k => !k.includes('|') && !/^(old|new) /.test(k)), m = (a, k) => Math.round(100 * r[a].reduce((s, x) => s + x[k], 0) / r[a].length);
console.log(''.padEnd(24) + arms.map(a => a.slice(0, 15).padEnd(16)).join('')); for (const k of keys) console.log(k.padEnd(24) + arms.map(a => `${m(a, k)} (${m(a, k + '|none')})`.padEnd(16)).join('')); console.log('in brackets: no answer at all');
