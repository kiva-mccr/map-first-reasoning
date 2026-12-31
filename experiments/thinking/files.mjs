import { readFileSync, writeFileSync } from 'node:fs';
export const load = f => JSON.parse(readFileSync(f, 'utf8'));
export const save = (f, x) => writeFileSync(f, JSON.stringify(x));
