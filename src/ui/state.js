/* ---------- running ---------- */
let seed = 1;
let map;
let th;
let scores;
let latest;
let callsOf = {};
let stepsOf = {};
let seenHop;
let picked = null;
let lit = null;
let engine = null;
let modelId = null;
let loading = false;
let job = 0;
let running = null;
let ran = 0; // job goes up whenever a run is stopped
// the model chosen in the menu, or null for the puzzle table
/* Relay has a map, stories and runs of its own (relay.js). A queue's map on show puts it aside for a while. */
let relayIsOn = false;
const relayOn = () => relayIsOn && !guest;
const using = () => ($('model').value === 'none' ? null : $('model').value);
/* The model fills every blank, or the map fills them from memory and the model only helps when the map is stuck. */
const helping = () => !!using() && HOW.fills === 'stuck';
const filler = () => (helping() ? null : using());
const seeing = () => (helping() ? { help: true } : { model: using() });
const fromMemory = () => {
  if (canHelp) SET.fill = helping() ? 'memory' : 'given';
  coachRules();
};
/* Lessons need a map that thinks alone with a model to ask, a coach, and notes. Then the coach looks more often, and
   only does something while a puzzle keeps failing. */
function canAskLessons() {
  return helping() && HOW.coach && SET.notes === 'on';
}
function coachRules() {
  Object.assign(
    SET,
    HOW.lessons && canAskLessons()
      ? { coachTools: 'lessons', coachWhen: 'stuck', coachEvery: 10 }
      : { coachTools: 'order', coachWhen: 'always', coachEvery: 50 }
  );
}
const side = () => (helping() ? 'stuck' : using() ? 'model' : 'table');
/* Relay and the queue can use an LLM in a program outside Chrome, each with a switch of its own. Nothing else does. */
const outside = () => !!using() && (inQueue() ? queueOutside(waiting()) : relayOn() && relay.outside);
const ready = () => !using() || (!!engine && modelId === using() && (engine.form === 'outside') === outside());
const nameOf = id => (id ? (MODELS.find(m => m.id === id)?.name ?? id) : 'no model');
const howNow = () =>
  helping()
    ? { help: true, helper: using(), back: HOW.back, coach: HOW.coach }
    : using()
      ? { model: using(), back: HOW.back }
      : HOW;
function settingsNow() {
  if (relayOn()) return relay.settings();
  const s = { model: using() ?? 'none' };
  for (const id in SWITCH) if (!unused(id)) s[id] = SWITCH[id][0]();
  if (using() && ready()) s.reading = readsNow();
  if (s.story) s.story = storyNow();
  return { setup: setupOf(s.model, chosen()), ...s };
}
/* The map keeps a list of the settings it practised under, with the puzzle count where each began, and it is saved with
   the map. */
function noteSettings() {
  const { from, ...last } = map.settings.at(-1) ?? {};
  const now = settingsNow();
  if (JSON.stringify(last) !== JSON.stringify(now)) map.settings.push({ from: map.puzzlesSeen, ...now });
}
