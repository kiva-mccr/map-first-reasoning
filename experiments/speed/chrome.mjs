// The speed test in the browser. Timed as outside.ps1 does it: one request first that doesn't count, then the clock runs over all 24 parts,
// one after the other, nothing streamed. Each way runs twice, in the order A B B A, so that a card getting warm doesn't favour one.
import { CreateMLCEngine } from '@mlc-ai/web-llm';
import { keepExamples } from '../../src/keep-examples.js';
import { ready, recall } from '../thinking/page/folder.mjs';
const $ = id => document.getElementById(id), data = JSON.parse($('data').textContent), asked = new URLSearchParams(location.search);
// ?llm=Qwen3-0.6B&parts=1&most=3&short=1 is for trying the page on a slow computer.
const LLM = asked.get('llm') ?? 'Qwen3-4B', MOST = +(asked.get('most') ?? 400), head = asked.has('short') ? [{ role: 'system', content: 'Say yes.' }, { role: 'user', content: 'Yes?' }, { role: 'assistant', content: 'Yes' }] : data.head, list = data.list.slice(0, +(asked.get('parts') ?? 24));
const AGAIN = 'Chrome, examples read again each time', ONCE = 'Chrome, examples remembered';
const results = { version: 1, where: 'browser', browser: navigator.userAgent, llm: null, card: null, ways: [] };
let hidden = 0;
document.addEventListener('visibilitychange', () => document.hidden && hidden++);
const say = text => ($('state').textContent = text), round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;

async function ask(engine, last) {
  await engine.resetChat();
  const r = await engine.chat.completions.create({ messages: [...head, { role: 'user', content: last }], temperature: 0, max_tokens: MOST, extra_body: { enable_thinking: false } });
  return { text: r.choices[0].message.content ?? '', usage: r.usage };
}
function right(text, facts) {
  const all = text.split(/\n|; /).map(l => /^(.+?)'s (.+?) is (.+?)\.?$/.exec(l.trim())).filter(Boolean);
  return [all.filter(m => facts.includes(`${m[3]}|${m[2]}|${m[1]}`)).length, all.length];
}
async function way(engine, keeps, name, done) {
  keeps.on = name === ONCE;
  const out = { name, atOnce: 1 }, was = hidden;
  results.ways.push(out);
  try {
    say(`${name}: getting ready`);
    await ask(engine, data.warm);
    const got = [], began = performance.now();
    for (const [i, part] of list.entries()) {
      got.push(await ask(engine, part.last));
      say(`${name}: story part ${i + 1} of ${list.length}`);
      $('bar').style.width = `${(100 * (done + (i + 1) / list.length)) / 4}%`;
    }
    const seconds = (performance.now() - began) / 1000, sum = f => got.reduce((a, g) => a + (f(g.usage) || 0), 0);
    const wrote = sum(u => u.completion_tokens), read = sum(u => u.prompt_tokens);
    // The first token of a reply comes out of reading, so the rate counts the tokens after it.
    const writing = sum(u => (u.completion_tokens - 1) * u.extra.time_per_output_token_s), facts = got.map((g, i) => right(g.text, list[i].facts));
    Object.assign(out, {
      secondsEach: round(seconds / list.length, 2), writesPerSecond: round(wrote / seconds, 1), oneWritesPerSecond: round((wrote - got.length) / writing, 1),
      readsPerSecond: round(read / sum(u => u.extra.time_to_first_token_s), 1), tokensWritten: wrote, tokensRead: read,
      facts: facts.reduce((a, f) => a + f[1], 0), factsRight: facts.reduce((a, f) => a + f[0], 0), leftTab: hidden - was, usage: got.map(g => g.usage), replies: got.map(g => g.text),
    });
  } catch (e) {
    out.failed = String(e?.message ?? e).slice(0, 400);
    throw e;
  } finally {
    draw();
  }
}
function draw() {
  $('rows').replaceChildren(...results.ways.map(w => {
    const tr = document.createElement('tr');
    for (const text of w.failed ? [w.name, 'did not work', '', ''] : [w.name, w.secondsEach, w.oneWritesPerSecond, `${w.factsRight} of ${w.facts}`]) tr.append(Object.assign(document.createElement('td'), { textContent: text }));
    return tr;
  }));
  $('save').disabled = false;
}
function save() {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(results, null, 1)], { type: 'application/json' })), download: 'chrome-speed-test-results.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
$('save').onclick = save;
const recalled = recall();
$('go').onclick = async () => {
  $('go').disabled = true;
  let engine, lock;
  results.ways = [];
  try {
    await recalled;
    await ready();
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    const card = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    if (!card) throw new Error('This browser offers no graphics card. Restart Chrome and try again.');
    results.card = `${card.info?.vendor ?? ''} ${card.info?.architecture ?? ''}`.trim();
    results.llm = `${LLM}-q4f${card.features.has('shader-f16') ? 16 : 32}_1-MLC`;
    engine = await CreateMLCEngine(results.llm, { initProgressCallback: p => say(p.text) });
    const [pipeline] = engine.loadedModelIdToPipeline.values(), keeps = keepExamples(pipeline);
    // As our pages do: longer pieces can keep an older card busy for so long that Windows resets it.
    pipeline.prefillChunkSize = Math.min(128, pipeline.prefillChunkSize);
    for (const [i, name] of [AGAIN, ONCE, ONCE, AGAIN].entries()) await way(engine, keeps, name, i);
    say('Done. Please send back chrome-speed-test-results.json.');
    save();
  } catch (e) {
    results.stopped = String(e?.message ?? e).slice(0, 400);
    $('save').disabled = false;
    say(`It stopped: ${results.stopped}`);
  }
  await engine?.unload().catch(() => {});
  lock?.release().catch(() => {});
  $('go').disabled = false;
};
