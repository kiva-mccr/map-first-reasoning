// The difference between two arms, map by map. node compare.mjs results/<file> "<arm>" "<arm it is compared with>"
import { readFileSync } from 'node:fs';
import { mean, margin } from '../self-improving/pool.mjs';
const [, , file, b, a] = process.argv, r = JSON.parse(readFileSync(file));
console.log(`${b}, minus ${a}:`, Object.keys(r[a][0]).filter(k => /^(old|new) \w+$/.test(k)).map(k => { const d = r[a].map((x, i) => 100 * (r[b][i][k] - x[k])); return `${k} ${mean(d).toFixed(0)}±${margin(d).toFixed(0)}`; }).join(', '));
