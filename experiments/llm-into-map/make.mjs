// Writes the page and its companion for Windows into a folder: node make.mjs <folder>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { source } from './load.mjs';
const here = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const to = process.argv[2] ?? 'dist';
mkdirSync(to, { recursive: true });
const puzzles = f => JSON.parse(here(`../../packs/${f}.json`)).puzzles;
const slim = (group, told) => p => ({ id: p.id, group, family: p.family, held: p.held, told: told(p), ask: p.ask, answer: p.answer, trap: p.trap });
// The older puzzles are in plain lines. Sums are left out: in this project code works them out, never an LLM.
const rooms = [
  ...puzzles('escape-rooms-1').map(slim('rooms', p => p.told)),
  ...[...puzzles('harder-puzzles-1'), ...puzzles('thinking-puzzles-1')].filter(p => p.family !== 'count').map(slim('older', p => p.story.map(l => l[0]).join(' ')))
];
if (new Set(rooms.map(r => r.id)).size !== rooms.length) throw new Error('two stories share a name');
const put = { rooms: JSON.stringify(rooms).replace(/</g, '\\u003c'), trial: source, page: here('shared.js') + here('page.js') };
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
