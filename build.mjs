// Joins the parts into one page: npm run build, then open dist/thought-map.html.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { read } from './parts.mjs';

/* The libraries come from npm. The 3D one and the checker are bundled; WebLLM only loses its export and source map lines, so it can sit inside the page. */
await build({ entryPoints: ['views/lib.js'], outfile: 'views/lib3d.min.js', bundle: true, minify: true, format: 'iife', logLevel: 'warning' });
await build({ entryPoints: ['views/iso.js'], outfile: 'views/iso.min.js', bundle: true, minify: true, format: 'iife', logLevel: 'warning' });
await build({ entryPoints: ['src/checker.js'], outfile: 'src/checker.min.js', bundle: true, minify: true, format: 'esm', platform: 'browser', charset: 'ascii', logLevel: 'warning' });
if (/<\/script|<!--/.test(readFileSync('src/checker.min.js', 'utf8'))) throw new Error('The checker holds text that would end the script it sits in.');
const webllm = readFileSync('node_modules/@mlc-ai/web-llm/lib/index.js', 'utf8').replace(/\r\n?/g, '\n')
  .replace(/^export \{[^}]*\};$/m, '').replace(/^\/\/# sourceMappingURL=.*$/m, '')
  .replace('"\uFFFD"', 'String.fromCharCode(65533)');                    // a published page may not hold that character itself
if (/<\/script|<!--/.test(webllm)) throw new Error('WebLLM holds text that would end the script it sits in.');
writeFileSync('src/webllm.js', webllm);

const page = read('src/page.html');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/thought-map.html', page);
console.log(`dist/thought-map.html, ${(page.length / 1e6).toFixed(1)} MB`);
