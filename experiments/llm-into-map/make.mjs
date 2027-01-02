// Writes the page and its companion for Windows into a folder: node make.mjs <folder>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { source } from './load.mjs';
const here = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const to = process.argv[2] ?? 'dist';
mkdirSync(to, { recursive: true });
const pack = JSON.parse(here('../../packs/escape-rooms-1.json'));
const rooms = pack.puzzles.map(({ id, family, held, told, ask, answer, trap }) => ({ id, family, held, told, ask, answer, trap }));
const put = { rooms: JSON.stringify(rooms).replace(/</g, '\\u003c'), trial: source, page: here('page.js') };
writeFileSync(`${to}/llm-into-map.html`, here('page.html').replace(/\/\*\{\{(\w+)\}\}\*\//g, (_, k) => put[k]));
const script = here('start.ps1');
if (/[^\x00-\x7f]/.test(script)) throw new Error('start.ps1 may only hold plain letters, or Windows misreads them.');
const bat = `<# :
@echo off
title Two LLMs for the thought map trial
set "START_LLM=%~f0"
copy /y "%~f0" "%TEMP%\\start-two-llms.ps1" >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\\start-two-llms.ps1"
echo.
pause
exit /b
#>
${script}`;
writeFileSync(`${to}/start-two-llms.bat`, bat.replace(/\r?\n/g, '\r\n'));
console.log('written to', to);
