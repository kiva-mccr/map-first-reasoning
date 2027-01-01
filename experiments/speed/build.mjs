// node build.mjs <folder>: writes speed-test.bat (the LLM outside the browser, Windows) and chrome-speed-test.html (the same test in the browser).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { PARTS } from './parts.mjs';
const here = new URL('.', import.meta.url).pathname, out = process.argv[2] ?? '.', put = (s, a, b) => s.replace(a, () => b);
const ps = put(readFileSync(here + 'outside.ps1', 'utf8'), '/*DATA*/', JSON.stringify(PARTS).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/\},\{/g, '},\n{'));
const bat = `<# :
@echo off
title LLM speed test
set "SPEED_TEST=%~f0"
copy /y "%~f0" "%TEMP%\\llm-speed-test.ps1" >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\\llm-speed-test.ps1"
echo.
pause
exit /b
#>
${ps}`;
writeFileSync(`${out}/speed-test.bat`, bat.replace(/\n/g, '\r\n'));
const keep = readFileSync(here + '../../src/keep-examples.js', 'utf8') + '\nexport { keepExamples };';
const plugins = [{ name: 'keep', setup: b => b.onLoad({ filter: /keep-examples\.js$/ }, () => ({ contents: keep })) }];
const js = (await build({ entryPoints: [here + 'chrome.mjs'], bundle: true, minify: true, format: 'esm', platform: 'browser', write: false, charset: 'ascii', logLevel: 'warning', inject: [here + '../thinking/page/folder.mjs'], plugins })).outputFiles[0].text;
let page = readFileSync(here + 'chrome.html', 'utf8');
page = put(page, '/*FONTS*/', readFileSync(here + '../../src/fonts.css', 'utf8'));
page = put(page, '/*DATA*/', JSON.stringify(PARTS).replace(/</g, '\\u003c'));
writeFileSync(`${out}/chrome-speed-test.html`, put(page, '/*APP*/', js.replace(/<\/script/g, '<\\/script')));
