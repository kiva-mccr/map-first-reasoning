(async () => {
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SVG = 'http://www.w3.org/2000/svg';

/* Where each template sits on the map, as % across and row down. */
const SPOT = {start: [50, 0], goal: [12.5, 1], event: [37.5, 1], split: [62.5, 1], need: [87.5, 1], runs: [12.5, 2], catches: [37.5, 2], gets: [62.5, 2], hadit: [87.5, 2], carries: [12.5, 3], stays: [37.5, 3], adds: [62.5, 3], takes: [87.5, 3], follows: [12.5, 4], check: [37.5, 4], flip: [62.5, 4], belongs: [87.5, 4], rule: [12.5, 5], because: [37.5, 5], top: [62.5, 5], bottom: [87.5, 5], liar: [25, 6], trust: [50, 6], ruleout: [75, 6], answer: [50, 7], similar: [37.5, 8], use: [62.5, 8]};

/* ---------- the switches ----------
   The map's rules sit in SET, so the tests on this page use them too. The rest sit in HOW. */
const canHelp = 'fill' in SET;                       // whether the engine can fill blanks from the map's memory
const HOW = { fills: 'every', story: 'exact', coach: false, lessons: false, slips: 'mixed', repeat: 'check', back: true, grow: null };
const SETS = { all: ['Everything', PRACTICE], easy: ['The easy ones', OLD], harder: ['The harder ones', HARDER], short: ['The short stories', SHORT], worded: ['The harder ones, in new words', MEANING.WORDED], thinking: ['The thinking puzzles', THINKING.puzzles], both: ['Everything and the thinking puzzles', [...PRACTICE, ...THINKING.puzzles]] };
const SWITCH = {                                     // each menu: how to read it and how to set it
  coach: [() => HOW.coach ? SET.coach : 'off', v => { HOW.coach = v !== 'off'; if (HOW.coach) SET.coach = v; coachRules(); }], lessons: [() => HOW.lessons ? 'on' : 'off', v => { HOW.lessons = v === 'on'; coachRules(); }],
  fills: [() => HOW.fills, v => { HOW.fills = v; fromMemory(); }], story: [() => HOW.story, v => { HOW.story = v; }],
  starter: [() => SET.starter, v => { SET.starter = v; }], askwhen: [() => SET.askWhen, v => { SET.askWhen = v; }], notes: [() => SET.notes, v => { SET.notes = v; coachRules(); }], askmore: [() => SET.askMore, v => { SET.askMore = v; }],
  thinking: [() => SET.lessons, v => { SET.lessons = v; }], settled: [() => SET.unused, v => { SET.unused = v; }], kin: [() => SET.kin, v => { SET.kin = v; }], idle: [() => SET.idle, v => { SET.idle = v; }], dream: [() => SET.dream, v => { SET.dream = v; }], patterns: [() => SET.patterns, v => { SET.patterns = v; }],
  set: [() => setName, v => { setName = v; practising = SETS[v][1]; }], practice: [() => order, v => { order = v; }],
  steps: [() => SET.steps, v => { SET.steps = v; }], names: [() => SET.names, v => { SET.names = v; }], blame: [() => String(SET.earlyBlame), v => { SET.earlyBlame = Number(v); }],
  fade: [() => SET.fade, v => { SET.fade = v; }], luck: [() => String(SET.luck), v => { SET.luck = Number(v); }], back: [() => HOW.back ? 'yes' : 'no', v => { HOW.back = v === 'yes'; }],
  reading: [() => reading, v => { reading = v; }], runout: [() => SET.runOut, v => { SET.runOut = v; }], hormone: [() => SET.hormone, v => { SET.hormone = v; }], curious: [() => String(SET.curious), v => { SET.curious = Number(v); }], slips: [() => HOW.slips, v => { HOW.slips = v; }], repeat: [() => HOW.repeat, v => { HOW.repeat = v; }], growth: [() => HOW.grow?.join(',') ?? '', v => { HOW.grow = v ? v.split(',') : null; }]
};
const TABLE_ONLY = ['slips', 'repeat', 'growth'];     // a model makes its own mistakes, repeats itself word for word, and is too slow to try out new patterns
const STUCK_ONLY = ['starter', 'askwhen', 'notes', 'askmore', 'story', 'thinking', 'kin', 'idle', 'dream', 'lessons'];    // about the map's own memory, which only Lifeline uses
const MODEL_ONLY = ['fills', 'reading', ...STUCK_ONLY], unused = id => (using() ? TABLE_ONLY : MODEL_ONLY).includes(id) || STUCK_ONLY.includes(id) && !helping() || ['coach', 'settled'].includes(id) && !!filler() || id === 'lessons' && !canAskLessons();        // the puzzle table reads nothing, and the coach only knows maps that think alone
/* These three start differently with a model that fills every blank. Each side keeps its own choice. */
const SIDES = { table: { steps: 'all', practice: 'turn', set: 'all' }, model: { steps: 'first', practice: 'turn', set: 'short' }, stuck: { steps: 'all', practice: 'turn', set: 'all' } };
const PRESETS = {
  here: { fills: 'every', story: 'exact', starter: 'all', askwhen: 'stuck', notes: 'on', askmore: 'on', coach: 'off', lessons: 'off', thinking: 'off', settled: 'off', kin: 'off', idle: 'keep', dream: 'off', patterns: 'on', steps: null, practice: null, set: null, names: 'ignore', blame: '0.25', fade: 'none', luck: '0.25', back: 'yes', reading: 'once', runout: 'light', hormone: 'off', curious: '0', slips: 'mixed', repeat: 'check', growth: '' },
  1.7: { fills: 'every', story: 'exact', starter: 'easy', askwhen: 'wrong too', notes: 'off', askmore: 'off', coach: 'off', lessons: 'off', thinking: 'off', settled: 'off', kin: 'off', idle: 'keep', dream: 'off', patterns: 'off', steps: 'all', practice: 'turn', set: 'all', names: 'keep', blame: '0.25', fade: 'none', luck: '0.25', back: 'yes', reading: 'again', runout: 'none', hormone: 'off', curious: '0', slips: 'mixed', repeat: 'check', growth: 'merge,fade' },
  2.1: { fills: 'every', story: 'exact', starter: 'easy', askwhen: 'wrong too', notes: 'off', askmore: 'off', coach: 'off', lessons: 'off', thinking: 'off', settled: 'off', kin: 'off', idle: 'keep', dream: 'off', patterns: 'off', steps: 'first', practice: 'worst', set: 'short', names: 'ignore', blame: '1', fade: 'all', luck: '1', back: 'no', reading: 'again', runout: 'none', hormone: 'off', curious: '0', slips: 'none', repeat: 'once', growth: '' }
};
const START = { table: { ...SIDES.table }, model: { ...SIDES.model }, stuck: { ...SIDES.stuck } };
let reading = 'once', setName = 'all', order = 'turn', practising = PRACTICE;

/*{{src/setups.js}}*/
/*{{src/size.js}}*/
/*{{src/history.js}}*/
/*{{src/concepts.js}}*/

const TURN = 8;                                                // ms the map may think before the page gets a turn

/* ---------- running ---------- */
let seed = 1, map, th, scores, latest, callsOf = {}, stepsOf = {}, seenHop, picked = null, lit = null;
let engine = null, modelId = null, loading = false, job = 0, running = null, ran = 0;   // job goes up whenever a run is stopped
const using = () => $('model').value === 'none' ? null : $('model').value;                    // the model chosen in the menu, or null for the puzzle table
/* The model fills every blank, or the map fills them from memory and the model only helps when the map is stuck. */
const helping = () => !!using() && HOW.fills === 'stuck', filler = () => helping() ? null : using(), seeing = () => helping() ? { help: true } : { model: using() };
const fromMemory = () => { if (canHelp) SET.fill = helping() ? 'memory' : 'given'; coachRules(); };
/* Lessons need a map that thinks alone with a model to ask, a coach, and notes. Then the coach looks more often, and only does something while a puzzle keeps failing. */
function canAskLessons() { return helping() && HOW.coach && SET.notes === 'on'; }
function coachRules() { Object.assign(SET, HOW.lessons && canAskLessons() ? { coachTools: 'lessons', coachWhen: 'stuck', coachEvery: 10 } : { coachTools: 'order', coachWhen: 'always', coachEvery: 50 }); }
const side = () => helping() ? 'stuck' : using() ? 'model' : 'table', ready = () => !using() || !!engine && modelId === using();
const nameOf = id => id ? MODELS.find(m => m[0] === id)?.[1].split(',')[0] ?? id : 'no model';
const howNow = () => helping() ? { help: true, helper: using(), back: HOW.back, coach: HOW.coach } : using() ? { model: using(), back: HOW.back } : HOW;
function settingsNow() { const s = { model: using() ?? 'none' }; for (const id in SWITCH) if (!unused(id)) s[id] = SWITCH[id][0](); if (using() && ready()) s.reading = readsNow(); if (s.story) s.story = storyNow(); return { setup: setupOf(s.model, chosen()), ...s }; }
/* The map keeps a list of the settings it practised under, with the puzzle count where each began, and it is saved with the map. */
function noteSettings() { const { from, ...last } = map.settings.at(-1) ?? {}, now = settingsNow(); if (JSON.stringify(last) !== JSON.stringify(now)) map.settings.push({ from: map.puzzlesSeen, ...now }); }

/* ---------- live thinking: what is on screen while a step is still being worked on ----------
   Only reads and draws. Nothing here is waited for, so a run takes the same time with it. */
const live = (() => {
  const look = () => Math.min(350, views.pace * .16), KEEP = 1500, GAP = 60;      // ms: possible steps shown before the choice, a finished thought kept in view, least time between redraws
  let on = false, now = null, again = null, stuck = null, timer = null, heldTill = 0, drawnAt = 0;
  const redraw = () => {
    if (timer || !on) return;
    const due = Math.max(heldTill, drawnAt + GAP) - performance.now(), go = () => { timer = null; drawnAt = performance.now(); draw(); };
    if (due <= 0) go(); else timer = setTimeout(go, due);
  };
  /* The sentence so far. Only the blanks are written, each in square brackets; the rest of the sentence is known. */
  function pieces(plain) {
    const t = find(map, now.id); if (t.steps) return [{ say: now.text }];       // a joined step arrives as one long sentence
    const names = asked(t).filter(p => p.blank && p.fixed === undefined).map(p => p.blank), got = {};
    [...now.text.matchAll(/\[([^\]]*)(\]?)/g)].forEach((m, i) => { if (names[i] && !(names[i] in got)) got[names[i]] = { words: m[1], whole: !!m[2] }; });
    return (plain ? plainWords(t) : t.text).split(/(\[[^\]]+\])/).filter(Boolean).map(x => { const m = /^\[(.+)\]$/.exec(x); return m ? { blank: m[1], open: t.blanks[m[1]][0] === 'open', ...got[m[1]] } : { say: x }; });
  }
  function fill(p) {
    p.textContent = ''; let last = null;
    for (const x of pieces(p.classList.contains('say'))) {
      if (x.say) { p.append(x.say); continue; }
      const s = make('span', x.words ? x.open ? 'fill open' : 'fill' : 'gap', x.words || x.blank); p.append(s); if (x.words && !x.whole) last = s;
    }
    if (last) last.after(make('i', 'caret'));
    const copying = pieces().filter(x => x.words && x.whole && !x.open).pop(), from = copying && !now.text.trimEnd().endsWith('.') ? th.lines.filter(l => lower(l.sentence).includes(lower(copying.words))).pop() : null;
    document.querySelectorAll('#thread li').forEach(li => { if (!lit) li.classList.toggle('source', !!from && li.id === 'line' + from.n); });
  }
  const paint = () => { if (now?.picked && !timer) document.querySelectorAll('.livetext').forEach(fill); };
  const pick = () => { if (now && !now.picked) { now.picked = true; redraw(); } };
  /* The puzzle table answers at once, so its words are played back at a pace that can be followed. */
  const rest = ms => new Promise(r => setTimeout(r, ms));
  async function play(r, alive) {
    const t = find(map, now?.id), said = t?.steps ? r.sentence : asked(t).map(p => p.fixed ?? `[${r.fillers.find(f => f.blank === p.blank).words}]`).join('');
    const all = views.pace, bits = said.match(/\s*\S+/g); await rest(look() + all * .04); let so = ''; for (const bit of bits) { if (!alive()) throw new Stopped(); so += bit; this_.text(so); await rest(Math.min(150, all * .4 / bits.length)); } await rest(all * .4); if (!alive()) throw new Stopped();
  }
  const this_ = {
    play,
    start() { on = true; heldTill = 0; }, stop() { on = false; now = null; again = stuck = null; clearTimeout(timer); timer = null; },
    /* Told by hop(): which step it chose, and whether the sentence was kept or dropped. */
    step(e) {
      if (e.thread) { th = e.thread; now = null; again = e.is === 'again' ? e.why : e.is === 'start' ? null : again; stuck = null; }
      if (!on || e.is === 'back') return;
      if (e.is === 'asking') { stuck = e.why; if (now) { now.asking = true; now.text = ''; } redraw(); return; }
      if (e.is === 'noted') { if (now) { now.noted = true; now.text = e.wrote; } redraw(); return; }
      if (e.is === 'learned' || e.is === 'coach') return;
      if (e.is === 'coach asks') { coachBusy('asks'); return; }
      if (e.is === 'chosen') { const mine = now = { id: e.id, opts: e.opts, text: '', picked: false, dropped: now?.dropped ?? [] }; if (mine.dropped.length) mine.picked = true; else setTimeout(() => { if (now === mine) pick(); }, look()); }
      else if (e.is === 'dropped') now = { ...now, text: '', id: null, dropped: [...now.dropped, { id: e.id, sentence: e.sentence }] };
      else now = null;
      if (!th.done) redraw();               // the last line is drawn by finished(), once the map has learned from it
    },
    /* Told by the model: the words so far. */
    text(t) { if (on && now?.id) { now.text = t; paint(); } },
    /* How long, in ms, the thought in view is still kept there. */
    kept: () => on ? Math.max(0, heldTill - performance.now()) : 0,
    /* A finished thought stays in view for a moment while the next one is already being worked on. */
    finished() { now = null; if (!on || performance.now() < heldTill) return; clearTimeout(timer); timer = null; drawnAt = performance.now(); draw(); heldTill = drawnAt + KEEP; },
    /* The choice being made now, in the shape shown() gives, or null. */
    again: () => on ? again : null,
    choice: () => on && now?.id ? { opts: now.opts, chosen: now.picked ? now.id : null, from: th.last, upto: th.hops.length, link: now.picked ? th.last + '>' + now.id : null } : null,
    note: () => now.noted ? `It uses what the model wrote for “${find(map, now.id)?.name}” before.` : now.asking ? `It is stuck because ${stuck}. The model is filling in “${find(map, now.id)?.name}”.` : now.picked ? `${helping() ? 'The map’s memory' : using() ? 'The model' : 'The puzzle table'} is filling in “${find(map, now.id)?.name}”.` : `Choosing the next step. ${now.opts.length} ${now.opts.length === 1 ? 'fits' : 'fit'} here.`,
    /* The lines not yet in the thread: dropped tries, then the one being written. row(n, cls, name) makes an empty line and returns its paragraph. */
    lines(row) {
      if (!on || !now) return; const n = th.lines.length + 1;
      for (const d of now.dropped) row(n, 'undone', d.sentence ? 'Already said, so it tries another step' : 'Did not fit, so it tries another step').textContent = d.sentence ?? find(map, d.id).text;
      if (now.id && now.picked) { const p = row(n, 'now', find(map, now.id).name + (now.asking ? ', asking the model' : '')); for (const x of [p, p.spoken]) if (x) { x.classList.add('livetext'); fill(x); } }
    }
  };
  return this_;
})();
const loaded = hear => { const mine = job; return asModel(engine, modelId, () => mine === job, hear, remembers); };
/* Whether the examples are really remembered: the switch asks for it, and it works on this computer. */
const remembers = () => reading === 'once' && !!engine?.keeps && mayRemember(), readsNow = () => remembers() ? 'once' : 'again';
/* Takes steps with whatever fills the blanks now: the model, or the table played back at a pace that can be followed. */
/* A step written by the table or from memory is played back if paced. While the coach weighs a fix, the page gets a turn every few milliseconds. */
const take = (steps, ask, paced = true) => {
  const mine = job; let turned = performance.now();
  const rest = async () => { if (performance.now() - turned < TURN) return; coachBusy(true); await nextTurn(); turned = performance.now(); if (mine !== job) throw new Stopped(); };
  return later(steps, (what, ...more) => what === 'rest' ? rest() : what === 'show' ? paced ? live.play(more[0], () => mine === job) : null : ask(what, ...more)).finally(() => coachBusy(false));
};

const opened = new Set();                             // lines of the thread whose logic is shown under the plain words
function open(p) { th = startThread(p); th.spent = th.asked = th.remembered = 0; seenHop = null; lit = null; opened.clear(); $('puzzle').value = p.id; }
const nextPuzzle = () => open(nextPick(map, practising, order));
/* Adds a finished puzzle to the graph. A second go after being told it was wrong does not count. */
const callsIn = t => (t.asks ?? []).reduce((n, a) => n + a.requests, t.coached ?? 0);      // now and then the model has to be asked twice. The coach's own calls count for the puzzle it came after
function count(t) {
  latest[t.puzzle.id] = isRight(t.first ?? t) ? 1 : 0;
  if (helping()) callsOf[t.puzzle.id] = callsIn(t); else delete callsOf[t.puzzle.id];
  stepsOf[t.puzzle.id] = stepsIn(t);
  const s = addPoint(), was = trendKept.state, now = trendNow(); if (ranHere() % practising.length === 0 && s.tried === practising.length) keepBest(s.all);
  if (now.state !== was && (now.state || was)) store.put('log', { type: 'trend', at: new Date().toISOString(), map: map.seed, seen: map.puzzlesSeen, state: now.state, since: now.since, score: now.score && +now.score.toFixed(3), pauses: $('pause').checked, quiets: $('quiet').checked }).catch(console.error);
  return s;
}
/* The best map so far is judged over its last 5 whole rounds, because the best of many single rounds is mostly luck. Only a copy is kept:
   the map in use changes when the button is pressed, and then the one it replaces is kept in turn. */
const BEST = { rounds: 5, by: .005 };
let best = null, newer = null, lately = [], copiesRead = false;           // best and newer: { score, seen, map as text }
const keepCopies = () => copiesRead && store.put('state', { best, newer, lately }, 'copies').catch(console.error);
function keepBest(right) {
  lately = [...lately, right].slice(-BEST.rounds); if (lately.length < BEST.rounds) return;
  const score = average(lately); if (best && score < best.score + BEST.by) return;
  best = { score, seen: map.puzzlesSeen, map: saveMap(map) }; keepCopies(); bestButton();
}
function bestButton() {
  const b = $('best'), at = x => `${x.seen.toLocaleString('en')} puzzles`; b.disabled = !!running || loading || !(newer ?? best);
  b.textContent = newer ? 'Return to newer map' : 'Go back to best map';
  b.title = newer ? `The map you left, after ${at(newer)}` : best ? `After ${at(best)}, about ${pct(best.score)} right over ${BEST.rounds} rounds` : `Needs ${BEST.rounds} whole rounds first`;
}
async function swapBest() {
  const to = newer ?? best, back = !newer, left = { seen: map.puzzlesSeen, map: saveMap(map) }; map = loadMap(to.map); newer = back ? left : null; lately = [];
  picked = null; nextPuzzle(); await Promise.all([keepState(), keepCopies(), store.put('log', { type: 'best', at: new Date().toISOString(), map: map.seed, move: back ? 'to the best map' : 'to the newer map', from: left.seen, to: to.seen, score: to.score && +to.score.toFixed(3) })]);
  say(back ? `This is the map after ${to.seen.toLocaleString('en')} puzzles, when it got about ${pct(to.score)} right. The newer one is kept too.` : `This is the newer map again, after ${to.seen.toLocaleString('en')} puzzles.`); buttons(); draw();
}
/* How the graph is going, worked out once for each whole round (trend.js). */
let trendKept = { key: '', state: null };
function trendNow() {
  const total = practising.length, key = Math.floor(ranHere() / total) + '|' + total; if (trendKept.key === key) return trendKept;
  const here = spansOf(scores).at(-1), full = here.findIndex(p => p.tried === total); return trendKept = { ...trendOf(full < 0 ? [] : here.slice(full), total), key };
}
/* Watches a long run for the moment improvement stops. Two boxes to tick, both off to start. "quiet" turns the made-up mistakes off and the run goes on;
   "pause" pauses the first time it stops during the run, and carrying on after that is up to the person. With both ticked, quiet comes first and
   the pause waits for the next time. Returns whether to pause. */
function pauser() {
  let known = trendNow().state === 'stopped';
  return () => {
    const stopped = trendNow().state === 'stopped';
    if (stopped && $('quiet').checked && !using() && HOW.slips !== 'none') { goQuiet(); known = true; return false; }
    const stop = stopped && !known && $('pause').checked; if (stop) say(`Paused. ${trendWords(trendNow())} Press “Keep running” to go on anyway.`);
    if ($('pause').checked || !stopped) known = stopped; return stop;
  };
}
/* The same as picking "None" by hand, so the menu shows it and the map's settings say from which puzzle on. */
function goQuiet() {
  const was = HOW.slips; turn({ slips: 'none' }); noteSettings(); say(`${trendWords(trendNow())} So the made-up mistakes were turned off after puzzle ${map.puzzlesSeen.toLocaleString('en')}, and the run goes on.`);
  store.put('log', { type: 'quiet', at: new Date().toISOString(), map: map.seed, seen: map.puzzlesSeen, from: was, to: 'none' }).catch(console.error);
}
const counts = () => th.puzzle && practising.includes(th.puzzle);
const seenBy = m => m.practised ?? m.puzzlesSeen;        // a map that the queue is testing has a count of its own for luck
const entry = (t, more) => ({ type: 'puzzle', at: new Date().toISOString(), map: map.seed, seen: seenBy(map), ...settingsNow(), ...(using() && { form: engine?.form }), allowed: SET.steps, id: t.puzzle.id, family: t.puzzle.family, right: isRight(t.first ?? t), rightInTheEnd: isRight(t), answer: t.answer, wanted: t.puzzle.answer, ...(t.puzzle.said && { readAs: Object.entries(t.puzzle.said).map(([i, said]) => [said, t.puzzle.story[i][0]]) }), ...more, steps: t.hops.map(h => { const l = t.lines[h.line - 1]; return { step: h.link.split('>')[1], sentence: l.sentence, copied: l.fillers.map(f => f.line), used: restedOn(t).has(h.line), choices: h.options.map(o => [o.id, +o.strength.toFixed(3), +o.score.toFixed(3)]) }; }) });
/* Times only the thinking, and counts requests for this puzzle alone. */
async function timed(ask, work) { const t0 = performance.now(), was = th, a = ask?.asked, k = ask?.known; try { return await work(); } finally { was.spent += (performance.now() - t0) / 1000; if (ask) { was.asked += ask.asked - a; was.remembered += ask.known - k; } } }
/* Learn from a finished thought, going back once if that is on, keep it for the graph, and write it to this browser's log. */
async function finish(ask, show = true) {
  if (!th.done || th.learned) return;
  if (th.puzzle.held && helping()) { const first = th, seen = map.puzzlesSeen; th = await timed(ask, () => take(settleSteps(map, first, { ...howNow(), show: true, learning: false, watch: live.step }), ask, show)); map.puzzlesSeen = seen; }      // it may still ask, but nothing is kept
  if (th.puzzle.held) { th.learned = { right: isRight(th), changes: {} }; return; }
  noteSettings(); const first = th, seen = map.puzzlesSeen;
  try { th = await timed(ask, () => take(settleSteps(map, first, { ...howNow(), show: true, watch: live.step }), ask, show)); } catch (e) { th = first; if (e instanceof Stopped && map.puzzlesSeen === seen) map.puzzlesSeen++; throw e; }
  if (counts()) count(th);
  await store.put('log', entry(th, ask ? { seconds: +first.spent.toFixed(1), asked: first.asked, remembered: first.remembered, ...(helping() && { calls: callsIn(th), asks: th.asks, ...(th.coached && { coachCalls: th.coached }) }) } : {}));
  if (performance.now() - savedAt > 3000) await keepState();
}
let savedAt = 0, guest = null;      // guest: a queue's map is on show, and this is what to put back (queue.js)
const keepState = () => { if (guest) return; savedAt = performance.now(); return store.put('state', { map: saveMap(map), scores, latest, calls: callsOf, stepsOf, ran, stride, spans, pause: $('pause').checked, quiet: $('quiet').checked, sides: SIDES, switches: Object.fromEntries(Object.keys(SWITCH).map(k => [k, SWITCH[k][0]()])), model: $('model').value }, 'mine'); };
const clearScores = () => { scores = []; latest = {}; callsOf = {}; stepsOf = {}; ran = 0; stride = 1; spans = []; aside = null; trendKept = { key: '', state: null }; best = null; lately = []; keepCopies(); bestButton(); };
function reset() { map = newMap(seed); newer = null; clearScores(); nextPuzzle(); }
/* Runs work(ask) with the buttons set for it. ask is the loaded model, or null for the puzzle table. Anything that goes wrong is said on the page, and what was learned so far is kept. */
let idle = Promise.resolve(), alive = () => true;
async function during(name, work) {
  if (!ready()) return; if (running) { const same = running === name; halt(); if (same) return; await idle; }
  const mine = ++job; alive = () => mine === job; running = name; buttons(); let free; idle = new Promise(ok => { free = ok; });
  try { if (name !== 'runtests') live.start(); await work(using() ? loaded(name === 'runtests' ? null : live.text) : null); }
  catch (e) { if (!(e instanceof Stopped)) { if (using()) { say(`The model stopped: ${e?.message ?? e}. Your map is kept. Press “Load model” to go on.`); engine = null; modelId = null; } else { say(`Something went wrong: ${e?.message ?? e}. Your map is kept.`); console.error(e); } } }
  live.stop(); if (mine === job) job++; await keepState(); running = null; free(); buttons(); draw();
}
const halt = () => { job++; };
function buttons() {
  const off = loading || !ready();
  for (const id of ['step', 'one', 'all', 'keep', 'runtests']) $(id).disabled = off || (!!running && running !== id) || helping() && id === 'runtests';     // the tests only know a model that fills every blank
  $('one').textContent = running === 'one' ? 'Stop' : 'Run one puzzle'; $('all').textContent = running === 'all' ? 'Stop' : 'Run all'; $('keep').textContent = running === 'keep' ? 'Stop' : 'Keep running'; $('runtests').textContent = running === 'runtests' ? 'Stop the tests' : 'Run the tests';
  [...$('set').options].find(o => o.value === 'worded').disabled = !using();         // the puzzle table fills the blanks whatever the story says, so new words would test nothing
  queueButton(off); bestButton(); showSetup();
  for (const id of ['puzzle', 'reset', 'load', 'model', 'preset', ...Object.keys(SWITCH)]) $(id).disabled = !!running || loading || unused(id);
  $('quiet').disabled = !!using();                            // a model makes its own mistakes
  $('loadmodel').hidden = !using() || ready() && !loading; $('loadmodel').disabled = !canLoad || !!running || loading;
}
/* Reading the story by meaning (meaning.js), before the first step. Each wording is judged once and remembered in this browser. The checker is
   loaded the first time a wording needs it. */
let checker = null, noChecker = false;                  // noChecker: it did not load, so this visit reads word for word, and saved data says so
async function loadChecker() {
  const lib = await (window.checkerLib?.() ?? import(URL.createObjectURL(new Blob([$('checkerlib').textContent], { type: 'text/javascript' })))); say('Loading the checker that reads by meaning.');
  const judge = await lib.makeChecker(part => say(`Loading the checker that reads by meaning: ${pct(part)}.`)); say('The checker is loaded.'); return judge;
}
const storyNow = () => helping() && !noChecker ? HOW.story : 'exact';
const wordings = { get: from => store.get('fills', 'meaning|' + from), put: (from, how) => store.put('fills', how, 'meaning|' + from) };
async function readStory() {
  if (storyNow() !== 'meaning' || th.hops.length || th.puzzle.said) return;
  const was = th, judge = async (line, options) => {
    checker ??= await loadChecker(); if (!alive()) throw new Stopped(); return checker(line, options);
  };
  try { const read = await MEANING.read(th.puzzle, judge, wordings); if (!alive()) throw new Stopped(); if (th === was) open(read); }
  catch (e) { if (e instanceof Stopped) throw e; noChecker = true; checker = null; trouble(`Reading by meaning does not work now, so stories are read word for word. ${e?.message ?? e}. Reload the page to try again.`); }
}
/* With the switch on, the map now and then thinks through a puzzle it made up before the next one (dream.js). It is no part of the graph or the
   count of puzzles. Stopped halfway, it is dropped and nothing was learned from it. It asks no model, so it is over in a blink, while the thought
   before it is still in view. So every 20 seconds one waits its turn to be seen, but not in a queue, where time is measured. */
let dreamSeen = -Infinity;
async function dreamFirst(ask, show = true) {
  if (!helping()) return null;
  const t = await take(DREAM.dreamSteps(map, { show: true, watch: live.step }), ask, show); if (!t) return null;
  if (!guest && performance.now() - dreamSeen > 20000) { await new Promise(r => setTimeout(r, live.kept())); dreamSeen = performance.now(); }
  th = t; seenHop = null; lit = null; live.finished(); return { type: 'dream', at: new Date().toISOString(), map: map.seed, seen: seenBy(map), from: t.puzzle.from, story: t.puzzle.story.map(l => l[0]), ask: t.puzzle.ask, right: isRight(t), answer: t.answer, wanted: t.puzzle.answer, steps: t.hops.map(h => h.link.split('>')[1]) };
}
async function runOne(ask, show = true) {
  if (th.done) { try { const row = await dreamFirst(ask, show); if (row) await store.put('log', row); } finally { nextPuzzle(); } }
  await readStory();
  while (!th.done) await timed(ask, () => take(hopSteps(map, th, { ...howNow(), show: true, watch: live.step }), ask, show));
  seenHop = null; lit = null; await finish(ask, show); live.finished();
}

/* ---------- thread view ---------- */
const joinedText = (s, k, last) => { const x = s.replace(/\.$/, ''); return (k ? x[0].toLowerCase() + x.slice(1) : x) + (last ? '.' : '; '); };
/* A line in plain words, part by part if its step is a joined one, or null if its step is gone. */
const plainOf = l => {
  const t = find(map, l.template), story = th.puzzle.story.map(s => s[0]); if (!t) return null;
  return (t.steps ?? [t]).map((step, k) => plainLine(step, Object.fromEntries(l.fillers.filter(f => (f.part ?? 0) === k).map(f => [f.blank, f.words])), story)).join(' ');
};
function drawThread() {
  const box = $('thread'); box.textContent = '';
  const rested = th.done ? restedOn(th) : null;
  const cut = th.dropped?.[0];
  const firstTry = () => {
      box.append(make('li', 'turn', `First try, from line ${cut.at}. It ${cut.answer === null ? 'ran out of steps' : `answered “${cut.answer}”, which was wrong`}:`));
      cut.lines.forEach(d => { const li = make('li', 'dropped'); const body = make('div'), said = d.template && plainOf(d); if (said) body.append(make('p', 'say', said)); body.append(make('p', 'logic', d.sentence)); li.append(make('span', 'num', d.n), body); box.append(li); });
      box.append(make('li', 'turn', `Then it went back to line ${cut.at}, the shakiest step, and took the runner-up:`));
  };
  const why = th.again ?? (th.done ? null : live.again());
  th.lines.forEach(l => {
    if (cut && l.n === cut.at) firstTry();
    if (why && l.template && l.n === th.puzzle.story.length + 2) box.append(make('li', 'turn', `It thought alone first, but ${why}. So it thinks again, and may ask the model.`));
    if (th.wide && l.template && l.n === th.puzzle.story.length + 2) box.append(make('li', 'turn', 'It found no answer without the lessons set aside. So it thinks again with all of them.'));
    const li = make('li', l.template ? 'thought' : 'given'); li.id = 'line' + l.n;
    if (lit && lit.line === l.n) li.classList.add('source');
    if (rested && l.template && !rested.has(l.n)) li.classList.add('idle');
    li.append(make('span', 'num', l.n));
    const body = make('div'), p = make('p', l.template ? 'logic' : ''), said = l.template && plainOf(l);
    if (said) {
      const s = make('button', 'say', said); s.title = 'Show the logic behind this'; if (rested && !rested.has(l.n)) s.append(make('small', '', 'Not used in the answer.'));
      li.classList.toggle('open', opened.has(l.n)); s.setAttribute('aria-expanded', opened.has(l.n));
      s.onclick = () => { if (!opened.delete(l.n)) opened.add(l.n); draw(); }; body.append(s);
    }
    if (l.template) {
      const b = make('button', 'tag', find(map, l.template)?.name ?? 'A pattern since dropped'); b.title = 'Show this choice on the map';
      const h = th.hops.findIndex(x => x.line === l.n);
      b.setAttribute('aria-pressed', seenHop === h);
      b.onclick = () => { seenHop = seenHop === h ? null : h; picked = null; draw(); };
      body.append(b);
      const t = find(map, l.template), parts = t?.steps ?? (t ? [t] : []);
      if (!t) p.append(l.sentence);
      parts.forEach((step, k) => joinedText(step.text, k, k === parts.length - 1).split(/(\[[^\]]+\])/).forEach(part => {
        const m = /^\[(.+)\]$/.exec(part);
        if (!m) { p.append(part); return; }
        const f = l.fillers.find(x => x.blank === m[1] && (x.part ?? 0) === k), key = l.n + ':' + l.fillers.indexOf(f) + ':' + p.childNodes.length;
        const w = make('button', f.line === null ? 'fill open' : 'fill', f.words);
        w.title = f.line === null ? 'Supplied, not copied' : 'Copied from line ' + f.line;
        w.setAttribute('aria-pressed', !!lit && lit.key === key);
        w.onclick = () => { lit = lit && lit.key === key ? null : { key, line: f.line, text: f.line === null ? `“${f.words}” was supplied by the model or the puzzle table. It was not copied from the thread.` : f.line === l.n ? `“${f.words}” comes from earlier in the same line.` : `“${f.words}” was copied from line ${f.line}.` }; draw(); };
        p.append(w);
      }));
      const run = th.hops[h];
      if (run?.runs > 1 && run.blur > 0) body.append(make('div', 'tries', `Ran ${run.runs} times. ${run.tries[0].votes === 1 ? 'No two agreed, so it kept the first' : `${run.tries[0].votes} agreed`}. Also said: ${run.tries.slice(1).map(x => `“${x.sentence}”`).join(' ')}`));
    } else {
      const s = l.sentence, src = lit && lit.line === l.n; p.textContent = l.said ?? s; if (src) p.className = 'lit'; if (l.said) body.append(p, make('div', 'readas', `Read as: ${s}`));
    }
    if (p.parentNode !== body) body.append(p); li.append(body); box.append(li);
    for (const a of (th.asks ?? []).filter(a => a.at === l.n && a.step === l.template)) body.append(make('div', 'tries', `${a.requests ? 'The model wrote this' : 'The model wrote this before and the map remembered it'}, because ${a.why}.${a.learned ? ` Learned: ${a.learned}` : th.learned ? ' Nothing was kept from it.' : ''}`));
  });
  if (cut && th.lines.length < cut.at) firstTry();
  live.lines((n, cls, name) => { const li = make('li', 'thought ' + cls), body = make('div'), p = make('p'); body.append(make('small', '', name)); if (cls === 'now') { p.spoken = make('p', 'say'); p.className = 'logic'; body.append(p.spoken); } body.append(p); li.append(make('span', 'num', n), body); box.append(li); return p; });
  const v = $('verdict'); v.className = '';
  if (lit) v.textContent = lit.text;
  else if (!th.done) v.textContent = th.hops.length || running ? '' : 'Nothing has been thought yet. Step to take the first hop.';
  else if (th.answer === null && th.learned) { v.className = 'wrong'; const hit = Object.keys(th.learned.changes).length; v.textContent = hit ? `No answer. The map ran out of steps, so the ${hit} ${hit === 1 ? 'link' : 'links'} it used got a little weaker.` : 'No answer. The map ran out of steps, so nothing could be traced and no link was credited or blamed.'; }
  else if (!th.learned) v.textContent = '';
  else {
    const n = Object.keys(th.learned.changes).length, idle = th.hops.filter(h => !rested.has(h.line)).length;
    v.className = th.learned.right ? 'right' : 'wrong';
    v.textContent = th.exam ? (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) + 'This is a test, so the map learned nothing from it.' : (th.puzzle.held ? (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) + 'This puzzle is held back, so the map learned nothing from it.' : (th.learned.right ? 'Right. ' : `Wrong. The answer is ${th.puzzle.answer}. `) + (th.learned.blame ? `The ${n} ${n === 1 ? 'link' : 'links'} where the hope of a right answer fell got weaker.` : `The ${n} ${n === 1 ? 'link' : 'links'} the answer rested on got ${th.learned.right ? 'stronger' : 'weaker'}.`) + (idle && !th.learned.blame ? ` ${idle} faded ${idle === 1 ? 'hop was' : 'hops were'} not used by the answer, so ${idle === 1 ? 'it earns' : 'they earn'} nothing.` : ''));
  }
}

/* ---------- web view ---------- */
const nodes = {}, FIXED = Object.keys(SPOT);
function addNode(id) {
  const t = find(map ?? { grown: [] }, id), b = make('button', 'node'); b.style.left = SPOT[id][0] + '%'; b.dataset.id = id;
  if (id === 'start') b.append('The question');
  else { b.append(t.name); b.title = t.text; }
  if (t?.kind === 'knowledge') b.classList.add('known'); if (t?.kind === 'grown') b.classList.add('grown');
  if (ASLEEP.includes(id)) { b.classList.add('asleep'); b.title = 'Asleep until version 4, when there are past cases to compare'; }
  b.append(make('span', 'score'));
  b.onclick = () => { picked = picked === id ? null : id; draw(); };
  $('nodes').append(b); nodes[id] = b;
}
FIXED.forEach(addNode);
/* The extra step shows only while its switch is on. In a queue it stays for both sides of a job, so the map keeps its size. */
const lastShown = () => !filler() && (SET.unused === 'on' || !!guest && !!shownJob?.sides?.some(s => s.settings.settled === 'on'));
/* The map's own patterns go in rows of two below the taught ones, after the extra step. */
function drawGrown() {
  const mine = filler() ? [] : [...(lastShown() ? [LAST_CHECK] : []), ...map.grown.filter(t => !map.resting.includes(t.id))];       // they sit out while a model fills the blanks
  for (const id in nodes) if (!FIXED.includes(id)) { nodes[id].remove(); delete nodes[id]; delete SPOT[id]; }
  mine.forEach((t, i) => { SPOT[t.id] = [i % 2 ? 75 : 25, 9 + (i >> 1)]; addNode(t.id); nodes[t.id].style.width = '44%'; });
  for (const id of FIXED) nodes[id].classList.toggle('gone', TO.includes(id) && !stepIn(id));
  if (picked && (!nodes[picked] || nodes[picked].classList.contains('gone'))) picked = null;
  /* Only shown when this map has grown something or still can. While the queue runs it does not go away again, so the page keeps still. */
  const can = map.log.length > 0 || !!HOW.grow && !using() || !!guest && (!$('grownbox').hidden || jobs.some(j => !j.over && j.sides?.some(s => s.settings.growth)));
  $('grownbox').hidden = !can; $('grownlist').textContent = '';
  const word = { merge: 'Joined', split: 'Split', specialise: 'Special version', fade: 'Dropped' };
  map.log.slice(-6).reverse().forEach(x => $('grownlist').append(make('li', '', `After ${x.at.toLocaleString('en')} puzzles. ${word[x.move] ?? x.move}: ${x.name}.` + (x.was && x.now ? ` On saved puzzles, right answers went from ${pct(x.was.right)} to ${pct(x.now.right)}, steps from ${x.was.steps.toFixed(1)} to ${x.now.steps.toFixed(1)}.` : ''))));
}
function shown() {                                   // the choice being looked at: a past hop, or the one about to be made
  const being = seenHop === null && live.choice(); if (being) return being;
  const h = seenHop ?? (th.done ? th.hops.length - 1 : null);
  if (h !== null && th.hops[h]) return { opts: th.hops[h].options, chosen: th.hops[h].options[0].id, from: th.hops[h].link.split('>')[0], upto: h };
  return { opts: options(map, th, seeing()), chosen: null, from: th.last, upto: th.hops.length };
}
const swayText = s => s.length ? ` Question ${s.length > 1 ? 'words' : 'word'} that favoured it: ${s.slice(0, 2).map(x => `“${x.word}”`).join(' and ')}.` : '';
const heldText = o => { const h = o.map(x => ({ ...x, missed: Math.floor(x.missed) })).filter(x => x.missed > 0).sort((a, b) => b.missed - a.missed)[0]; return h ? ` Held back on this question: “${find(map, h.id)?.name}”, wrong ${h.missed === 1 ? 'last time' : h.missed + ' times in a row'}.` : ''; };
const drawnLinks = new Map();
function drawLinks(now, path) {
  const box = $('web'), svg = $('links'), W = box.classList.contains('vflat') ? 0 : box.clientWidth; if (!W) return;      // hidden while the 3D map shows; coming back changes its size, which draws it
  const rows = [...new Set(Object.values(SPOT).map(s => s[1]))].map(r => Math.max(...Object.keys(SPOT).filter(i => SPOT[i][1] === r).map(i => nodes[i].offsetHeight)));
  let y = 12; const mid = rows.map(h => { const m = y + h / 2; if (h) y += h + 34; return m; });
  box.style.height = y - 34 + 'px';
  const at = {};
  for (const id in SPOT) nodes[id].style.top = mid[SPOT[id][1]] + 'px';
  for (const id in SPOT) { at[id] = { x: SPOT[id][0] / 100 * W, y: mid[SPOT[id][1]], w: nodes[id].offsetWidth / 2 + 3, h: nodes[id].offsetHeight / 2 + 3, shown: nodes[id].offsetHeight > 0 }; }
  svg.setAttribute('viewBox', `0 0 ${W} ${y - 34}`);
  const edge = (n, cx, cy) => { const dx = cx - n.x, dy = cy - n.y, k = Math.min(n.w / (Math.abs(dx) || 1e-6), n.h / (Math.abs(dy) || 1e-6), 1); return [n.x + dx * k, n.y + dy * k]; };
  const unused = new Set(drawnLinks.keys());
  const list = Object.values(map.links).filter(l => at[l.from]?.shown && at[l.to]?.shown && !l.cut && (l.uses || path.has(l.from + '>' + l.to) || picked === l.from)).sort((a, b) => path.has(a.from + '>' + a.to) - path.has(b.from + '>' + b.to));
  for (const l of list) {
    const id = l.from + '>' + l.to, a = at[l.from], b = at[l.to], on = path.has(id), mine = picked === l.from; let d;
    if (l.from === l.to) { if (!(on || mine)) continue; d = `M${a.x + a.w - 14} ${a.y - a.h} c 0 -22 34 -22 22 ${a.h * .8}`; }
    else {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), bend = Math.min(46, len * .16), cx = (a.x + b.x) / 2 - dy / len * bend, cy = (a.y + b.y) / 2 + dx / len * bend;
      const [x1, y1] = edge(a, cx, cy), [x2, y2] = edge(b, cx, cy); d = `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`;
    }
    let kept = drawnLinks.get(id); if (!kept) { drawnLinks.set(id, kept = { p: document.createElementNS(SVG, 'path') }); svg.append(kept.p); } unused.delete(id);
    const p = kept.p, pull = linkPull(l), set = (k, v, put) => { if (kept[k] !== v) { kept[k] = v; put(v); } };      // only what looks different is touched
    set('d', d, v => p.setAttribute('d', v)); set('class', 'link' + (on ? ' on' : mine ? ' mine' : ''), v => p.setAttribute('class', v));
    set('width', (.5 + pull * 6).toFixed(1), v => { p.style.strokeWidth = v; }); set('opacity', (on || mine ? 1 : picked ? .05 : Math.max(.05, pull * .85 - .1)).toFixed(2), v => { p.style.opacity = v; });
    set('tip', on ? 'tipOn' : mine ? 'tipMine' : pull > .45 ? 'tip' : '', v => v ? p.setAttribute('marker-end', `url(#${v})`) : p.removeAttribute('marker-end'));
    if (on) svg.append(p);                    // the path taken lies on top
  }
  for (const id of unused) { drawnLinks.get(id).p.remove(); drawnLinks.delete(id); }
}
function drawMap() {
  drawGrown();
  const now = shown(), used = new Set(['start']), path = new Set();
  th.hops.slice(0, now.upto + (now.chosen ? 1 : 0)).forEach(h => { path.add(h.link); used.add(h.link.split('>')[1]); });
  if (now.link) path.add(now.link);
  for (const id in nodes) {
    const n = nodes[id], o = now.opts.find(x => x.id === id);
    n.classList.toggle('used', used.has(id)); n.classList.toggle('working', !!now.link && now.chosen === id); n.classList.toggle('chosen', (now.chosen ?? th.last) === id && id !== 'start');
    n.classList.toggle('eligible', !!o && now.chosen !== id); n.setAttribute('aria-pressed', picked === id);
    n.lastChild.textContent = o ? o.score.toFixed(2) : '';
  }
  drawLinks(now, path);
  if ('link' in now) { $('mapnote').textContent = live.note(); return; }
  $('mapnote').textContent = now.chosen
    ? `Hop ${now.upto + 1}: “${find(map, now.chosen)?.name}” ${now.opts.length > 1 ? `scored highest of ${now.opts.length}` : 'was the only step possible'}.` + swayText(th.hops[now.upto].sway)
    : now.opts.length ? `Next: ${now.opts.length} ${now.opts.length === 1 ? 'step is' : 'steps are'} possible from here. The highest score goes next.` : 'No step is possible from here.';
  const again = now.chosen ? th.hops[now.upto].repeats ?? [] : []; $('mapnote').textContent += heldText(now.opts) + (again.length ? ` Dropped because it did not fit or said nothing new: ${again.map(i => `“${T[i].name}”`).join(', ')}.` : '');
}
function drawPicked() {
  const box = $('picked'); box.textContent = ''; box.hidden = !picked; if (!picked) return;
  const t = find(map, picked);
  box.append(make('h3', '', t ? t.name : 'The question'));
  if (t) { const p = make('p'); t.text.split(/(\[[^\]]+\])/).forEach(x => { const m = /^\[(.+)\]$/.exec(x); p.append(m ? make('i', 'blank', m[1]) : x); }); box.append(p); }
  if (t) {
    const a = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w, need = t.needs.map(n => a(Array.isArray(n) ? n.join(' or ') : n));
    const list = need[0] === need[1] ? 'two facts' : need.join(' and ');
    box.append(make('p', '', `${t.kind === 'grown' ? `This map's own pattern, right ${t.wins} of ${t.uses} times` : cap(t.kind) + ' template'}. Needs ${list}${t.triggers.length ? `, with the word ${t.triggers.map(x => `“${x}”`).join(' or ')}` : ''}. Makes ${a(t.makes)}.`));
  }
  const calls = picked === 'start' || ASLEEP.includes(picked) ? [] : Object.entries(map.words).filter(([k]) => k.endsWith('>' + picked)).map(([k]) => [k.split('>')[0], wordPull(map, k)]).sort((x, y) => y[1] - x[1]).slice(0, 5);
  if (calls.length) {
    const ul = make('ul', 'calls');
    calls.forEach(([w, v]) => { const li = make('li'), bar = make('span', 'bar'), i = make('i'); i.style.width = v * 100 + '%'; bar.append(i); li.append(make('span', 'to', w), bar, make('span', 'val', v.toFixed(2))); ul.append(li); });
    box.append(make('p', '', 'Question words that call for it most:'), ul);
  }
  if (ASLEEP.includes(picked)) { box.append(make('p', '', 'Asleep until version 4, when there are past cases to compare.')); return; }
  const out = Object.values(map.links).filter(l => l.from === picked && nodes[l.to] && (l.uses || l.cut)).sort((a, b) => linkPull(b) - linkPull(a));
  if (!out.length) { box.append(make('p', '', picked === 'answer' ? 'The thought ends here, so nothing follows it.' : 'Nothing has followed it yet. Links appear once they have been used.')); return; }
  const ul = make('ul');
  out.forEach(l => {
    const li = make('li', l.cut ? 'cut' : ''), bar = make('span', 'bar'), i = make('i'); i.style.width = linkPull(l) * 100 + '%'; bar.append(i);
    const b = make('button', 'small', l.cut ? 'Restore' : 'Cut'); b.setAttribute('aria-label', `${l.cut ? 'Restore' : 'Cut'} the link to ${find(map, l.to).name}`);
    b.disabled = !!guest; b.onclick = () => { if (l.cut) delete l.cut; else l.cut = true; draw(); };
    li.append(make('span', 'to', find(map, l.to).name), bar, make('span', 'val', linkPull(l).toFixed(2)), make('span', 'wins', `${l.wins} right of ${l.uses}`), b); ul.append(li);
  });
  box.append(make('p', '', 'What tends to follow it, strongest first:'), ul);
}
/* ---------- the graph: a point after every puzzle ----------
   Each point is the share right over every puzzle's latest first try, so a hard puzzle that comes up often still counts once.
   A point is { n: puzzles run, tried: different puzzles tried, all: share right, and one share for each kind }. */
const FAMS = [...new Set([...PRACTICE, ...SHORT, ...THINKING.puzzles].map(p => p.family))], KEYS = ['all', ...FAMS], MOST = 600;
let stride = 1, points = [], hover = null;           // points stand this many puzzles apart; it doubles when there are too many to draw
function addPoint() {
  const tried = practising.filter(p => p.id in latest), s = { n: ++ran, tried: tried.length, all: average(tried.map(p => latest[p.id])) }, sums = {};
  for (const p of tried) { const f = sums[p.family] ??= [0, 0]; f[0] += latest[p.id]; f[1]++; }
  for (const f in sums) s[f] = sums[f][0] / sums[f][1];
  const asked = tried.filter(p => p.id in callsOf); if (asked.length) s.calls = average(asked.map(p => callsOf[p.id]));     // calls to the model in the latest go at each puzzle
  const walked = tried.filter(p => p.id in stepsOf); if (walked.length) { s.steps = average(walked.map(p => stepsOf[p.id])); s.links = linksInUse(map); }
  if (scores.length > 1 && scores.at(-1).n % stride && scores.at(-1).n > spanFrom()) scores.pop();                 // the newest point is always there, on the grid or not, and so is the last one before a change of puzzles
  scores.push(s);
  if (scores.length > MOST) { stride *= 2; scores = scores.filter((x, i) => x.n % stride === 0 || i === scores.length - 1 || spans.some(s => s.at === x.n)); }
  return s;
}
const svgEl = (tag, attrs, parent, text) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.append(e); return e; };
const small = {};
for (const f of FAMS) {
  const row = make('div', 'mini'), svg = document.createElementNS(SVG, 'svg'), v = make('span', 'val'); svg.setAttribute('aria-hidden', 'true');
  row.append(make('span', '', FAMILIES[f]), svg, v); $('minis').append(row); small[f] = { svg, v, row };
}
const trace = (key, list, X, Y) => list.filter(p => key in p).map((p, i) => `${i ? 'L' : 'M'}${X(p.n).toFixed(1)} ${Y(p[key]).toFixed(1)}`).join('');
function drawScores() {
  const svg = $('chart'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const L = 44, R = 12, top = 10, base = H - 26, total = practising.length, end = Math.max(2, ran);
  if (guest) { points = []; drawQueueScores(); return; }
  $('minis').style.minHeight = ''; $('minis').style.removeProperty('--values'); points = scores; if (hover !== null && hover >= points.length) hover = null;
  const parts = spansOf(points), here = parts.at(-1), p = hover === null ? here.at(-1) : points[hover], many = p ? SETS[setAt(p)][1].length : total;
  const X = n => L + (n - 1) / (end - 1) * (W - L - R), Y = v => base - v * (base - top);
  svg.textContent = ''; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  [0, .5, 1].forEach(v => { svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }, svg); svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, svg, pct(v)); });
  svgEl('text', { x: L, y: H - 6 }, svg, 'Start');
  for (const s of spans.slice(1)) svgEl('line', { x1: X(s.at + .5), x2: X(s.at + .5), y1: top, y2: base, class: 'turned' }, svg);        // the puzzles changed here
  if (points.length) svgEl('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, svg, `${ran.toLocaleString('en')} ${ran === 1 ? 'puzzle' : 'puzzles'}`);
  for (const part of parts) {
    const all = SETS[part.length ? setAt(part[0]) : setName][1].length, full = part.findIndex(x => x.tried === all);
    svgEl('path', { d: trace('all', full < 0 ? part : part.slice(0, full + 1), X, Y), class: 'trace early' }, svg);       // paler until every puzzle has had a try
    const settled = full < 0 ? [] : part.slice(full), trend = smooth(settled, all);
    if (full >= 0) svgEl('path', { d: trace('all', settled, X, Y), class: 'trace' + (trend.length ? ' faint' : '') }, svg);
    if (trend.length) svgEl('path', { d: trace('all', trend, X, Y), class: 'trace trend' }, svg);
  }
  if (p) {
    if (hover !== null) svgEl('line', { x1: X(p.n), x2: X(p.n), y1: top, y2: base, class: 'cross' }, svg);
    svgEl('circle', { cx: X(p.n), cy: Y(p.all), r: 4.5, class: 'dot' }, svg);
  }
  $('scorenote').textContent = !p ? emptySays(total)
    : p.tried < many ? `${p.tried} of ${many} puzzles tried so far, ${pct(p.all)} of them right on the latest first try${setAt(p) === setName ? '' : `, on “${SETS[setAt(p)][0]}”`}`
    : `After ${p.n.toLocaleString('en')} puzzles: ${pct(p.all)} of the ${many} right on the latest first try${setAt(p) === setName ? '' : `, on “${SETS[setAt(p)][0]}”`}. ${hover === null ? trendWords(trendNow()) : ''}`;
  $('cost').textContent = [order === 'lessons' && lessonSays(map), costSays(p)].filter(Boolean).join(' ');
  const strip = $('calls'), shows = helping() || points.some(x => 'calls' in x); $('callsbox').hidden = !shows;
  if (shows) {
    const h = strip.clientHeight, most = Math.max(1, Math.ceil(Math.max(0, ...points.map(x => x.calls ?? 0)))), y = v => h - 6 - v / most * (h - 16); strip.textContent = ''; strip.setAttribute('viewBox', `0 0 ${W} ${h}`);
    [0, most].forEach(v => { svgEl('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }, strip); svgEl('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, strip, v); });
    svgEl('path', { d: parts.map(l => trace('calls', l, X, y)).join(''), class: 'trace' }, strip);
    if (p && 'calls' in p) { if (hover !== null) svgEl('line', { x1: X(p.n), x2: X(p.n), y1: 0, y2: h, class: 'cross' }, strip); svgEl('circle', { cx: X(p.n), cy: y(p.calls), r: 4, class: 'dot' }, strip); }
    $('callsnow').textContent = p && 'calls' in p ? p.calls.toFixed(1) : '–';
  }
  const kinds = new Set(practising.map(x => x.family));
  for (const f in small) {
    small[f].row.hidden = !kinds.has(f); if (small[f].row.hidden) continue;
    const m = small[f].svg, w = m.clientWidth, h = m.clientHeight, x = n => 3 + (n - 1) / (end - 1) * (w - 6), y = v => h - 4 - v * (h - 8), has = p && f in p;
    m.textContent = ''; m.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgEl('line', { x1: 0, x2: w, y1: h - 1, y2: h - 1, class: 'grid' }, m);
    if (points.length) svgEl('path', { d: parts.map(l => trace(f, l, x, y)).join(''), class: 'trace' }, m);
    if (has) svgEl('circle', { cx: x(p.n), cy: y(p[f]), r: 3, class: 'dot' }, m);
    small[f].v.textContent = has ? pct(p[f]) : '–';
  }
}
/* The lines about joined concepts and lessons set aside. In a queue each stays on the first side that has its switch on, whichever side is thinking. */
function drawConcepts() {
  const line = (box, id, to, say) => {
    const i = guest ? shownJob?.sides?.findIndex(s => s.settings[id] === to) ?? -1 : -1, on = guest ? i >= 0 : helping() && SET[id] === to, mem = guest ? on && seenRuns(shownJob)[i].map?.memory : map.memory;
    $(box).hidden = !on; if (on) $(box).textContent = say(mem);
  };
  line('concepts', 'kin', 'on', mem => conceptsSay(mem?.links ? MEM.unified(mem).pairs : []));
  line('asideline', 'idle', 'aside', mem => asideSay([...mem?.patterns?.values() ?? []]));
}
$('chart').addEventListener('pointermove', e => {
  if (!points.length) return; const r = $('chart').getBoundingClientRect(), n = 1 + (e.clientX - r.left - 44) / (r.width - 56) * (Math.max(2, ran) - 1);
  hover = points.reduce((best, p, i) => Math.abs(p.n - n) < Math.abs(points[best].n - n) ? i : best, 0); drawScores();
});
$('chart').addEventListener('pointerleave', () => { hover = null; drawScores(); });

function drawName() { const by = Object.entries(map.raisedWith).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${n.toLocaleString('en')} with ${nameOf(m)}`); $('mapname').textContent = `${guest ? 'The queue’s map' : 'Map'} ${map.seed}, ${seenBy(map).toLocaleString('en')} ${seenBy(map) === 1 ? 'puzzle' : 'puzzles'} seen` + (map.doing ? `. Now ${map.doing}` : by.length ? ` (${by.join(', ')})` : ''); }
/* The line that says the map made a puzzle up. Its place is kept for as long as the switch is on, so nothing jumps. */
const madeLine = make('p', 'soft'); madeLine.id = 'madeup'; $('asked').after(madeLine);
function drawMade() {
  madeLine.hidden = !(guest ? shownJob?.sides?.some(s => s.settings.dream === 'on') : helping() && SET.dream === 'on'); madeLine.textContent = th.puzzle.from ? 'Made up by the map, from two puzzles it solved.' : '\u00a0';
}
function draw() {
  drawThread(); drawMade(); drawMap(); drawPicked(); drawScores(); drawConcepts(); drawCoach();
  drawName(); views.draw();
  $('step').textContent = th.done ? 'Next puzzle' : 'Step';
}

/*{{src/coach-view.js}}*/

/* ---------- controls ---------- */
const listed = [...OLD, ...PUZZLES.filter(p => !OLD.includes(p))];
for (const [tag, list] of [['', listed.filter(p => !p.short)], ['Short stories: ', SHORT], ['In new words: ', MEANING.WORDED]]) for (const f in FAMILIES) {
  const mine = list.filter(p => p.family === f); if (!mine.length) continue;
  const g = make('optgroup'); g.label = tag + FAMILIES[f];
  mine.forEach(p => { const o = make('option', '', (p.held ? 'Held back: ' : '') + p.story.map(s => s[0]).join(' ') + ' ' + p.ask); o.value = p.id; g.append(o); });
  $('puzzle').append(g);
}
for (const k in SETS) $('set').append(new Option(`${SETS[k][0]}, ${SETS[k][1].length} puzzles`, k));
const say = t => { $('filenote').textContent = t; };
/* Sets switches, shows them in their menus, and starts the graph again if the puzzles changed. */
function turn(to, start = true) {
  const was = setName;
  fromMemory(); for (const id in to) if (to[id] !== null && SWITCH[id] && [...$(id).options].some(o => o.value === to[id])) { SWITCH[id][1](to[id]); if (id in SIDES.table) SIDES[side()][id] = to[id]; }
  for (const id in SWITCH) $(id).value = SWITCH[id][0]();
  $('lessons').disabled = !!running || loading || unused('lessons');        // the only menu that other menus turn on and off
  const like = Object.keys(PRESETS).find(k => Object.entries(PRESETS[k]).every(([id, v]) => unused(id) || (v ?? START[side()][id]) === SWITCH[id][0]()));
  $('preset').value = like ?? 'own'; forgetRaised(); modelNote(); showSetup();
  if (was !== setName) { newSpan(was); if (start) nextPuzzle(); }
}
for (const id in SWITCH) $(id).onchange = e => { const was = side(); turn({ [id]: e.target.value }); if (side() !== was) { turn(SIDES[side()]); buttons(); } keepState(); draw(); };
$('preset').onchange = e => { const p = PRESETS[e.target.value]; if (!p) return; turn(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? START[side()][k]]))); keepState(); draw(); };
function modelNote() {
  /* Most harder puzzles cannot be solved with the first 9 steps. That pairing stays possible, but it is said. */
  $('modelnote').textContent = helping() ? `${ready() ? `${nameOf(using())} is loaded. It is` : 'The first time, the model is downloaded from Hugging Face and kept by the browser. It is'} asked only when the map is stuck, and the map remembers what it learns from each answer.`
    : using() && SET.steps !== 'all' && ['all', 'harder', 'thinking', 'both'].includes(setName) ? 'Most of the harder puzzles need the newer steps, which are switched off. Choose “The short stories” below, or “All 24” under Switches.'
    : !using() ? 'Nothing to download. Every step is filled from a table worked out in advance, so runs take moments and mistakes have to be added on purpose.'
    : ready() ? `${nameOf(using())} is loaded. The map is the same whichever model you load.${reading === 'once' && !remembers() ? ' Remembering the examples does not work here, so they are read every time.' : ''}` : 'The first time, the model is downloaded from Hugging Face and kept by the browser. Nothing you do here is sent anywhere.';
}
$('model').onchange = () => { trouble(''); turn(SIDES[side()]); modelNote(); buttons(); if (canLoad === false) canLoad = null; look().catch(e => trouble(String(e?.message ?? e))); nextPuzzle(); keepState(); draw(); };
$('puzzle').onchange = e => { open(PUZZLE[e.target.value]); draw(); };
$('step').onclick = () => during('step', async ask => { if (th.done) { nextPuzzle(); return; } await readStory(); await timed(ask, () => take(hopSteps(map, th, { ...howNow(), show: true, watch: live.step }), ask)); seenHop = null; lit = null; await finish(ask); });
$('one').onclick = () => during('one', ask => runOne(ask));
/* The map alone solves hundreds of puzzles a second. It thinks in short turns, so the page can move and be used in between,
   and the page is drawn at a pace that can be followed, however fast the puzzles go. The list of puzzles is slow to change, so it follows at the end.
   Only a line for each full round goes into the log. */
const PACE = 400, bell = new MessageChannel(), nextTurn = () => new Promise(r => { bell.port1.onmessage = () => r(); bell.port2.postMessage(0); });
async function runFast(enough) {
  live.stop(); const mine = job, enoughNow = pauser(); let left = enough, over = false, drawn = 0; const how = howNow();
  try { while (left > 0 && !over) {
    if (mine !== job) throw new Stopped(); const until = performance.now() + TURN;
    do {
      const p = nextPick(map, practising, order), t = weighsNext() ? await take(solveSteps(map, p, { ...how, show: true }), null, false) : solve(map, p, how); if (left === enough) noteSettings();
      th = t; seenHop = null; lit = null; left--; const s = count(t);
      if (ranHere() % practising.length === 0) await store.put('log', { type: 'round', at: new Date().toISOString(), map: map.seed, seen: map.puzzlesSeen, ...settingsNow(), right: s });
      over = enoughNow();
    } while (left > 0 && !over && performance.now() < until);
    if (performance.now() - drawn > PACE) { draw(); drawn = performance.now(); }
    else if (performance.now() - savedAt > 5000) await keepState();
    await nextTurn();
  } } finally { $('puzzle').value = th.puzzle.id; }
}
async function runLong(ask, enough) {
  if (!ask) return runFast(enough);
  let drawn = 0; const start = map.puzzlesSeen, enoughNow = pauser();
  await stayAwake(async () => { while (map.puzzlesSeen - start < enough) { await runOne(ask, false); if (enoughNow()) break; if (performance.now() - drawn > 250) { drawn = performance.now(); say(`${(map.puzzlesSeen - start).toLocaleString('en')} puzzles this run. The model wrote ${ask.asked.toLocaleString('en')} steps${ask.asked ? `, ${(ask.seconds / ask.asked).toFixed(1)} seconds each` : ''}, and ${ask.known.toLocaleString('en')} were remembered. Everything is being saved.`); await pause(); } } });
}
/* Keeps the screen on while work() runs, so the computer does not go to sleep. */
async function stayAwake(work) {
  let awake = null; const hold = async () => { try { awake = await navigator.wakeLock?.request('screen'); } catch { /* the browser may refuse, and the run goes on */ } }, back = () => { if (!document.hidden) hold(); };
  await hold(); document.addEventListener('visibilitychange', back);
  try { return await work(); }
  finally { document.removeEventListener('visibilitychange', back); awake?.release().catch(() => {}); }
}
$('pause').onchange = $('quiet').onchange = () => keepState();
$('best').onclick = swapBest;
$('all').onclick = () => during('all', ask => runLong(ask, practising.length));
$('keep').onclick = () => during('keep', ask => runLong(ask, Infinity));
$('reset').onclick = async () => { seed = map.seed + 1; picked = null; reset(); await keepState(); say(''); draw(); };
let downloads = null;
if (window.claude?.use) window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
async function saveFile(filename, data, type) {
  try {
    if (downloads) await downloads.save({ filename, data });
    else if (window.claude?.use) { say('This view cannot save files. Open the downloaded page in Chrome to save them.'); return; }
    else { const a = make('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
    say(`Saved as ${filename}.`);
  } catch { say('The file was not saved.'); }
}
$('save').onclick = () => saveFile(`thought-map-${map.seed}-after-${seenBy(map)}.json`, saveMap({ ...map, puzzlesSeen: seenBy(map), practised: undefined, doing: undefined }), 'application/json');
/* One line of JSON per puzzle, round or test, with the map as the last line. */
async function ownRows(own = map) {
  const log = await store.all('log') ?? [], about = { type: 'about', page: VERSION, saved: new Date().toISOString(), browser: navigator.userAgent, now: settingsNow(), ...(using() && { form: engine?.form }), entries: log.length };
  return [about, ...log, { type: 'map', map: JSON.parse(saveMap(own)) }];
}
const saveRows = (name, rows) => saveFile(`${name}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jsonl`, rows.map(x => JSON.stringify(x)).join('\n') + '\n', 'application/x-ndjson');
$('data').onclick = async () => saveRows('thought-map-data', await ownRows());
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const got = loadMap(await f.text()); map = got; newer = null; clearScores(); picked = null; open(practising[0]); await keepState(); say(`Loaded ${f.name}.`); draw(); } catch (err) { say(err.message); }
};

/* ---------- tests ---------- */
const rows = {};
TESTS.forEach(t => {
  const li = make('li'), head = make('div', 'thead'), res = make('p', 'says'), bars = make('div', 'bars'), mark = make('strong', 'mark', 'Not run');
  head.append(make('h3', '', t.name), mark); li.append(head, make('p', 'how', t.how + ' ' + t.mark), res, bars); $('testlist').append(li); rows[t.id] = { li, mark, res, bars };
});
const results = {};
const spell = s => s < 50 ? 'under a minute' : s < 5400 ? `${Math.max(1, Math.round(s / 60))} ${Math.round(s / 60) <= 1 ? 'minute' : 'minutes'}` : `${+(s / 3600).toFixed(1)} hours`;
/* Time left with a model. The number of puzzles is known up front, and the pace comes from the puzzles this computer has just done.
   Remembered puzzles come back at once, so they do not count towards the pace. How far these tests got before is kept, because that part goes quickly too. */
async function modelClock(ask, list, who) {
  const key = 'tests|' + JSON.stringify(settingsNow()), total = Math.max(1, workIn(list, who)), before = Math.min(raised.size ? 0 : await store.get('state', key) ?? 0, total), took = [];
  let done = 0, asked = ask.asked, seconds = ask.seconds;
  return {
    begin() {}, end() {},
    tick() { done++; if (ask.asked > asked) { took.push(ask.seconds - seconds); asked = ask.asked; seconds = ask.seconds; } if (!raised.size && done > before || done % 10 === 0 && done > before) store.put('state', done, key); },
    now() { const recent = took.slice(-60), left = Math.max(0, total - Math.max(done, before)); return { share: Math.min(1, done / total), left: took.length < 3 ? null : left * average(recent), rough: took.length < 20 }; }
  };
}
/* Time left without a model. SECONDS is how long each test took once in Chrome, corrected by how fast this computer has been so far. */
const SECONDS = { learning: 1.9, fresh: .2, swap: 0, filler: 0, reworded: 0, edit: 0, mapswap: .1, asked: 3.4, long: 28.3, repeat: 9.8, change: 8, noise: 28.1, trace: .8, fair: 24.5, harder: 17.3, unseen: 0, repeats: 12.5, back: 12.5, grown: 50.9, leftout: 63.5, runout: 40, hormone: 15, feelings: 10 };
function tableClock(list) {
  const cost = t => SECONDS[t.id] ?? 5, all = list.reduce((n, t) => n + cost(t), 0); let planned = 0, spent = 0, now = null, from = 0;
  return {
    tick() {}, begin(t) { now = t; from = performance.now(); }, end(t) { planned += cost(t); spent += (performance.now() - from) / 1000; now = null; },
    now() { const speed = planned > 3 ? spent / planned : 1, inside = now ? Math.min(cost(now) * .95, (performance.now() - from) / 1000 / speed) : 0, did = planned + inside; return { share: did / all, left: (all - did) * speed, rough: planned < 15 }; }
  };
}
async function runTests(ask) {
  const who = { id: using(), ask }, list = TESTS.filter(t => t.needs !== (ask ? 'table' : 'model'));
  const start = performance.now(), took = () => spell((performance.now() - start) / 1000), clock = ask ? await modelClock(ask, list, who) : tableClock(list);
  const show = () => { const c = clock.now(); $('testfill').style.width = c.share * 100 + '%'; return c.left === null ? 'Working out how long is left.' : c.left < 50 ? 'Less than a minute left.' : `${c.rough ? 'Very roughly' : 'About'} ${spell(c.left)} left.`; };
  $('testbar').style.visibility = 'visible'; show();
  for (const t of TESTS) if (!list.includes(t)) rows[t.id].mark.textContent = t.needs === 'model' ? 'Needs a model' : 'Needs “No model”';
  for (const t of list) { const r = rows[t.id]; r.li.className = ''; r.mark.textContent = 'Waiting'; r.res.textContent = ''; r.bars.textContent = ''; delete results[t.id]; }
  try {
    for (const t of list) {
      await pause();
      const r = rows[t.id]; r.mark.textContent = 'Running'; let last = 0; const from = performance.now(); clock.begin(t); $('testsum').textContent = `${show()} Running ${t.name}.`;
      const note = text => { clock.tick(); if (performance.now() - last > 400) { last = performance.now(); $('testsum').textContent = `${show()} ${t.name}: ${text}.${ask ? ' You can stop and start again, because finished steps are remembered.' : ''}`; } if (!ask && !alive()) throw new Stopped(); };
      let out; try { out = await t.run(who, note); } catch (e) { if (e instanceof Stopped || !(e instanceof TypeError || e instanceof ReferenceError)) throw e; out = { pass: false, says: 'The test itself broke: ' + e.message }; }
      results[t.id] = { ...out, model: who.id }; await store.put('log', { type: 'test', at: new Date().toISOString(), model: who.id ?? 'none', settings: settingsNow(), test: t.id, seconds: +((performance.now() - from) / 1000).toFixed(1), ...out }); clock.end(t);
      r.li.className = out.pass === null ? '' : out.pass ? 'pass' : 'fail'; r.mark.textContent = out.pass === null ? 'Recorded' : out.pass ? 'Pass' : 'Fail'; r.res.textContent = out.says;
      (out.bars || []).forEach(([name, v]) => { const d = make('div', 'hbar'), b = make('span', 'bar'), i = make('i'); i.style.width = v * 100 + '%'; b.append(i); d.append(make('span', '', name), b, make('span', 'val', pct(v))); r.bars.append(d); });
    }
    $('testbar').style.visibility = 'hidden'; const marked = list.filter(t => results[t.id].pass !== null), failed = marked.filter(t => !results[t.id].pass);
    $('testsum').textContent = (failed.length ? `${marked.length - failed.length} of ${marked.length} pass. Failed: ${failed.map(t => t.name).join(', ')}.` : `All ${marked.length} pass.`) + ` Run with ${nameOf(who.id)} in ${took()}.`;
  } catch (e) { for (const t of list) if (!results[t.id]) rows[t.id].mark.textContent = 'Not run'; $('testbar').style.visibility = 'hidden'; $('testsum').textContent = ask ? 'Stopped. Start again and it picks up from what is remembered.' : 'Stopped.'; throw e; }
}
$('runtests').onclick = () => during('runtests', runTests);

/* ---------- results as text, to paste to Claude ---------- */
function report() {
  const out = [`Map-First Reasoning version ${VERSION} results, ${new Date().toLocaleString('en')}`, `Browser: ${navigator.userAgent}`, `Model: ${nameOf(using())}${using() && engine ? `, ${engine.form}` : ''}`, 'Switches: ' + JSON.stringify(settingsNow()), '', 'Tests'];
  TESTS.forEach(t => { const r = results[t.id]; out.push(r ? `${r.pass === null ? 'RECORDED' : r.pass ? 'PASS' : 'FAIL'} ${t.name}: ${r.says}${(r.bars || []).map(([n, v]) => ` ${n} ${pct(v)}.`).join('')}` : `NOT RUN ${t.name}`); });
  out.push('', `My map: map ${map.seed}, ${map.puzzlesSeen} puzzles seen, raised with ${JSON.stringify(map.raisedWith)}`);
  if (scores.length) {
    const every = Math.max(1, Math.ceil(scores.length / 24)), rows = scores.filter((x, k) => k % every === 0 || k === scores.length - 1), keys = KEYS.filter(k => scores.some(x => k in x));
    out.push('Right on the latest first try, after so many puzzles (different puzzles tried): ' + keys.map(k => k === 'all' ? 'all puzzles' : FAMILIES[k]).join(' / '));
    if (spans.length) out.push('Puzzles practised: ' + spans.map(s => `${SETS[s.set][0]} after ${s.at}`).join(', ') + '. Scores on different puzzles can’t be compared.');
    for (const p of rows) out.push(`${p.n} (${p.tried}): ${keys.map(k => k in p ? pct(p[k]) : '-').join(' / ')}`);
  }
  if (map.log.length) out.push('Grown: ' + map.log.map(x => `${x.at} ${x.move} ${x.name}`).join(' | '));
  const cuts = Object.keys(map.links).filter(i => map.links[i].cut); if (cuts.length) out.push('Links cut: ' + cuts.join(', '));
  return out.join('\n');
}
$('copy').onclick = async () => {
  const text = report(), box = $('copytext');
  try { await navigator.clipboard.writeText(text); box.hidden = true; $('copynote').textContent = 'Copied. Paste it into your chat with Claude.'; }
  catch { box.hidden = false; box.value = text; box.focus(); box.select(); $('copynote').textContent = 'The browser blocked copying. Select the text below and copy it yourself.'; }
};

/* ---------- the model ---------- */
$('model').append(new Option('No model: the puzzle table fills the blanks', 'none'));
MODELS.forEach(([id, name]) => $('model').append(new Option(name, id)));
const HOME = location.protocol === 'file:' || ['127.0.0.1', 'localhost'].includes(location.hostname), FRAMED = window.top !== window.self;
const trouble = t => { $('trouble').hidden = !t; $('trouble').textContent = t; };
let small16 = false, canLoad = null;                // null until a model is first asked for
/* Chrome can lose the graphics chip after hours of work, and gives it back once all of Chrome restarts. */
const chipAdvice = () => FRAMED || !HOME ? 'Open the saved file in Chrome.' : !/Chrome\//.test(navigator.userAgent) ? 'Open this file in Chrome.' : 'Restart Chrome: type chrome://restart in the address bar, which opens your tabs again. Then try once more.';
const never = () => FRAMED || !HOME ? '' : ` If it never worked on this computer, update Chrome and the graphics driver${/Linux/.test(navigator.userAgent) ? ', and turn on “Unsafe WebGPU Support” at chrome://flags' : ''}.`;
const form = () => small16 ? 'f16' : 'f32', needs = id => `about ${NEEDS[id][form()]} GB of the graphics card’s memory`;
/* What to do when a model did not load. A card that is too small says so in many ways, but nearly always with one of these words. */
const loadAdvice = (id, why) => !/memory|buffer|alloc|device|lost|GPU/i.test(why) ? 'Check the connection, and that nothing blocks huggingface.co or raw.githubusercontent.com.'
  : `The graphics card may be out of memory: this model needs ${needs(id)}. Close other tabs and programs that use the card, then try again.${id === MODELS[0][0] ? '' : ` If that fails, choose Qwen3 0.6B, which needs ${needs(MODELS[0][0])}.`}`;
async function look() {
  if ($('model').value === 'none' || canLoad !== null) return; canLoad = false;
  if (FRAMED || !HOME) trouble('This page is open inside a preview, which blocks the model download. Save the file, then open the saved file in Chrome.');
  const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!gpu) { trouble(`This browser offers no graphics chip the model can use. ${chipAdvice()}${never()}`); return; }
  small16 = gpu.features.has('shader-f16'); canLoad = true; buttons();
}
$('loadmodel').onclick = () => loadModel($('model').value);
/* Loads a model and says whether that worked. */
async function loadModel(base) {
  loading = true; buttons(); trouble(''); $('loadbar').hidden = false;
  try {
    if (engine) { const old = engine; engine = null; modelId = null; buttons(); await old.unload(); }
    engine = await window.makeEngine(`${base}-q4${form()}_1-MLC`, p => { $('loadfill').style.width = Math.round(p.progress * 100) + '%'; $('modelnote').textContent = p.text; });
    engine.form = form(); modelId = base; try { engine.keeps = keepExamples([...engine.loadedModelIdToPipeline.values()][0]); } catch (e) { console.warn(e); } modelNote();
  } catch (e) { engine = null; modelId = null; const why = String(e?.message ?? e).replace(/\.$/, ''); trouble(`The model did not load. ${why}. ${loadAdvice(base, why)}`); $('modelnote').textContent = ''; }
  $('loadbar').hidden = true; loading = false; buttons(); draw(); return ready();
}

/* ---------- more views: the map in 3D with the thread beside it, and the ways each step could have gone (views.js) ---------- */
const views = ThoughtViews.join({ plain: true, paced: () => !using(), redraw: () => draw(),
  find: id => find(map, id), awake: () => [...awake(map, filler()), ...(lastShown() ? [LAST_CHECK] : [])], linkIds: () => Object.keys(map.links), linkPull, noiseFor, restedOn, shown, nodes,
  options: (m, t) => options(m, t, seeing()), blame: () => SET.hormone === 'off' ? null : { now: th.learned?.blame ?? {}, most: SET.reachMost, left: { blame: id => lingering(map, id), ...(SET.hormone === 'apart' && { comfort: id => gladness(map, id) }) } }, map: () => map, th: () => th, picked: () => picked, onPick: id => { picked = picked === id ? null : id; draw(); },
  fast: () => running === 'queue' || !!running && running !== 'step' && running !== 'one' && !using(), sparing: () => running === 'queue' && using(), running: () => !!running, mapId: () => guest ? shownKey : map,
  /* The count behind the patterns. A map from before it was kept starts from the count for curiosity, if it has one. */
  taken: m => SET.patterns === 'on' ? m.taken ?? m.tried : null,
  /* Which kinds of puzzle ask in these words, so that a pattern can be named after them. */
  kinds: (names => ask => { const of = names[SET.names] ??= PUZZLES.reduce((all, p) => { const k = askShape(p).join(' '), o = all[k] ??= {}; o[FAMILIES[p.family]] = (o[FAMILIES[p.family]] ?? 0) + 1; return all; }, {}), o = of[ask] ?? {}, sum = Object.values(o).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(o).map(([k, n]) => [k, n / sum])); })({}),
  would: (id, lines) => { const t = find(map, id); return !using() && t && call(map, t, { ...th, lines }, 0, 'none')?.sentence || undefined; }
});

/*{{src/queue.js}}*/
/*{{src/queue-graph.js}}*/
/*{{src/backup.js}}*/
/*{{src/reset.js}}*/
window.__state = () => ({ queue: forClaude(), guest: !!guest, map, th, scores, running, model: using(), ready: ready(), settings: settingsNow() });
try { await store.open(); navigator.storage?.persist?.().catch(() => {}); } catch { say('This browser will not keep data between visits. Save the map and the data before you close the page.'); }
turn({ ...START.table, patterns: PRESETS.here.patterns, ...Object.fromEntries(STUCK_ONLY.map(id => [id, PRESETS.here[id]])) }, false); reset();
try {
  const kept = await store.get('state', 'mine');
  if (kept) {
    $('model').value = [...$('model').options].some(o => o.value === kept.model) ? kept.model : 'none';
    for (const s in SIDES) Object.assign(SIDES[s], kept.sides?.[s]); if (kept.switches && !kept.switches.runout) SIDES.model.practice = 'turn';       // up to 2.2 worst first was only the default, and it got stuck
    turn(kept.switches ?? {}, false);
    const newer = ['reading', 'patterns'].filter(id => kept.switches && !kept.switches[id]); if (newer.length) { const old = ['1.7', '2.1'].find(k => Object.entries(PRESETS[k]).every(([id, v]) => newer.includes(id) || unused(id) || v === SWITCH[id][0]())); if (old) turn(Object.fromEntries(newer.map(id => [id, PRESETS[old][id]])), false); }       // saved before these switches
    map = loadMap(kept.map); scores = kept.scores ?? []; latest = kept.latest ?? {}; callsOf = kept.calls ?? {}; stepsOf = kept.stepsOf ?? {}; ran = kept.ran ?? 0; stride = kept.stride ?? 1; spans = openSpans(kept.spans); $('pause').checked = !!kept.pause; $('quiet').checked = !!kept.quiet; ({ best = null, newer = null, lately = [] } = await store.get('state', 'copies') ?? {}); trendNow(); nextPuzzle(); say('Your map from last time is back.');
  }
} catch { /* an unreadable map is left alone and a fresh one is used */ }
copiesRead = true;
modelNote(); await openQueue(); await openBacks(); buttons(); draw(); look().catch(e => trouble(String(e?.message ?? e)));
const watchSize = new ResizeObserver(() => { drawMap(); drawScores(); drawQueue(); }); watchSize.observe($('web'));
document.fonts?.ready.then(drawMap);
})();
