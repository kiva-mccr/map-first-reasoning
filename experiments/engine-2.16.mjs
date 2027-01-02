// The text of the engine as it stood in version 2.16, before its lines were laid out anew and split over several files,
// or in a later one.
// Trials that swap an exact piece of that text read it from here, so they still find it. A new trial can use read('src/engine.js') or a switch.
import { read } from '../parts.mjs';
export function engineText(version = '2.16') {
  const page = read(`releases/map-first-reasoning-v${version}.html`);
  return page.slice(page.indexOf('const PACK = '), page.indexOf('/* ===== Reading a story by meaning'));
}
