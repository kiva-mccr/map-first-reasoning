// Reads a source file and puts in the parts it names. A part is named by its path, like /*{{src/engine.js}}*/.
import { readFileSync } from 'node:fs';
export const read = path =>
  readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*\{\{(.+?)\}\}\*\//g, (_, part) => read(part));
