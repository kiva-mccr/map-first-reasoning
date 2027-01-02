// Joins the parts into one page: npm run build, then open dist/thought-map.html. Also writes dist/start-llm.bat and
// dist/start-llm-queue.bat, which run an LLM outside the browser.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { read } from './parts.mjs';

/* The libraries come from npm. The 3D one and the checker are bundled; WebLLM only loses its export and source map
   lines, so it can sit inside the page. */
await build({
  entryPoints: ['views/lib.js'],
  outfile: 'views/lib3d.min.js',
  bundle: true,
  minify: true,
  format: 'iife',
  logLevel: 'warning'
});
await build({
  entryPoints: ['views/iso.js'],
  outfile: 'views/iso.min.js',
  bundle: true,
  minify: true,
  format: 'iife',
  logLevel: 'warning'
});
await build({
  entryPoints: ['src/checker.js'],
  outfile: 'src/checker.min.js',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  charset: 'ascii',
  logLevel: 'warning'
});
if (/<\/script|<!--/.test(readFileSync('src/checker.min.js', 'utf8')))
  throw new Error('The checker holds text that would end the script it sits in.');
/* The library keeps every sentence rule it has ever prepared, and each request here has a rule of its own. After about
   12,000 requests that filled the 2 GB it can use, and nothing but a reload helped. So it keeps only the rule in use.
   If an update moves these lines, the build stops. */
const LETS_GO = [
  [
    'GrammarCompiler.createGrammarCompiler(this.xgTokenizerInfo)',
    'GrammarCompiler.createGrammarCompiler(this.xgTokenizerInfo, false)'
  ],
  [
    'return new CompiledGrammar(this.handle.CompileGrammar(grammarObj.handle));',
    'try { return new CompiledGrammar(this.handle.CompileGrammar(grammarObj.handle)); } finally { grammarObj.dispose(); }'
  ]
];
const swap = (text, [from, to]) => {
  if (text.split(from).length !== 2)
    throw new Error(`WebLLM has changed, so look again at how it keeps its rules: ${from}`);
  return text.replace(from, () => to);
};
const webllm = LETS_GO.reduce(
  swap,
  readFileSync('node_modules/@mlc-ai/web-llm/lib/index.js', 'utf8')
    .replace(/\r\n?/g, '\n')
    .replace(/^export \{[^}]*\};$/m, '')
    .replace(/^\/\/# sourceMappingURL=.*$/m, '')
    .replace('"\uFFFD"', 'String.fromCharCode(65533)')
); // a published page may not hold that character itself
if (/<\/script|<!--/.test(webllm)) throw new Error('WebLLM holds text that would end the script it sits in.');
writeFileSync('src/webllm.js', webllm);

const page = read('src/page.html');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/thought-map.html', page);
console.log(`dist/thought-map.html, ${(page.length / 1e6).toFixed(1)} MB`);

/* A Windows batch file that hands itself to PowerShell: for the one the first lines are commands, for the other a remark. */
const script = readFileSync('program/start-llm.ps1', 'utf8');
if (/[^\x00-\x7f]/.test(script))
  throw new Error('start-llm.ps1 may only hold plain letters, or Windows misreads them.');
const bat = (name, use) => `<# :
@echo off
title LLM for Map-First Reasoning
set "START_LLM=%~f0"
set "START_LLM_FOR=${use}"
copy /y "%~f0" "%TEMP%\\${name}.ps1" >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\\${name}.ps1"
echo.
pause
exit /b
#>
${script}`;
for (const [name, use] of [
  ['start-llm', 'relay'],
  ['start-llm-queue', 'queue']
])
  writeFileSync(`dist/${name}.bat`, bat(name, use).replace(/\r?\n/g, '\r\n'));
