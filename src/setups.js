/* ---------- the setups: named mixes of model and switches ----------
   A setup covers the rules of the map. What you practise on, the order and the added mistakes are how it is tried out,
   so they stay as they were. */
const SETUPS = [
  { id: 'Solo', what: 'The map thinks alone. No language model.', model: false, hormone: 'off' },
  {
    id: 'Solo +Hormones',
    what: 'Solo, and blame for a wrong answer reaches the whole map.',
    model: false,
    hormone: 'all'
  },
  { id: 'Duo', what: 'A language model fills every blank, and the map picks the steps.', model: true, hormone: 'off' },
  {
    id: 'Duo +Hormones',
    what: 'Duo, and blame for a wrong answer reaches the whole map.',
    model: true,
    hormone: 'all'
  },
  {
    id: 'Lifeline',
    what: 'The map thinks alone, and calls the language model only when stuck. It learns best from a map that practised in Solo first.',
    ...(canHelp && { model: true, stuck: true, prefer: 'Qwen3-1.7B', hormone: 'off' })
  },
  {
    id: 'Relay',
    what: 'The language model reads a story into facts, and a map of its own works out the answer from them.',
    model: null,
    relay: true
  }
];
const ADD_ON = {
  id: '+Coach',
  what: 'A second map that tries to improve the first, and itself. Goes with Solo and Lifeline. Not shown to help yet.'
};
const OWN_MIX = 'own mix';
const NOT_SETUP = ['set', 'practice', 'slips', 'coach'];
const rulesOf = s =>
  Object.fromEntries(
    Object.keys(SWITCH)
      .filter(
        id =>
          !NOT_SETUP.includes(id) &&
          !(s.model ? TABLE_ONLY : MODEL_ONLY).includes(id) &&
          (s.stuck || (!STUCK_ONLY.includes(id) && !(s.model && id === 'settled')))
      )
      .map(id => [
        id,
        id === 'hormone'
          ? s.hormone
          : id === 'fills'
            ? s.stuck
              ? 'stuck'
              : 'every'
            : (PRESETS.here[id] ?? START[s.stuck ? 'stuck' : s.model ? 'model' : 'table'][id])
      ])
  );
/* The setup nearest to these settings, and the switches that differ from it. */
function nearest(model, settings) {
  const s = SETUPS.find(
    s =>
      !s.relay &&
      s.model === (model !== 'none') &&
      (settings.fills === 'stuck' && model !== 'none'
        ? s.stuck
        : !s.stuck && (s.hormone === 'off') === ((settings.hormone ?? 'off') === 'off'))
  );
  const rules = rulesOf(s);
  const changed = Object.keys(rules).filter(id => settings[id] !== undefined && settings[id] !== rules[id]);
  const coach = model !== 'none' && !s.stuck ? 'off' : (settings.coach ?? 'off');
  return {
    id: s.id,
    full: s.id + (coach === 'off' ? '' : ' ' + ADD_ON.id),
    changed: coach === 'random' ? [...changed, 'coach'] : changed
  };
}
const setupOf = (model, settings) => {
  const n = nearest(model, settings);
  return n.changed.length ? OWN_MIX : n.full;
};
const chosen = () => Object.fromEntries(Object.keys(SWITCH).map(id => [id, SWITCH[id][0]()]));

for (const s of SETUPS) {
  const row = make('tr');
  const pick = make('input');
  const name = make('label', '', s.id);
  const first = make('th');
  const ready = s.model !== undefined;
  pick.type = 'radio';
  pick.name = 'setup';
  pick.value = s.id;
  pick.id = 'setup-' + s.id.replace(/\W+/g, '-');
  name.htmlFor = pick.id;
  first.scope = 'row';
  first.append(pick, name);
  row.append(first, make('td', '', s.what), make('td', 'soft', ready ? 'Ready' : 'Not yet'));
  $('setups').tBodies[0].append(row);
  if (!ready) {
    pick.disabled = true;
    row.className = 'later';
    continue;
  }
  pick.onchange = () => pickSetup(s);
  row.onclick = e => {
    if (!pick.disabled && !e.target.closest('th')) pick.click();
  };
}
/* The coach goes on top of a setup, so its row is a box to tick. */
const coachPick = make('input');
{
  const row = make('tr');
  const name = make('label', '', ADD_ON.id);
  const first = make('th');
  coachPick.type = 'checkbox';
  coachPick.id = name.htmlFor = 'setup-Coach';
  first.scope = 'row';
  first.append(coachPick, name);
  row.append(first, make('td', '', ADD_ON.what), make('td', 'soft', 'Ready'));
  $('setups').tBodies[0].append(row);
  row.onclick = e => {
    if (!coachPick.disabled && !e.target.closest('th')) coachPick.click();
  };
}
coachPick.onchange = () => {
  turn({ coach: coachPick.checked ? 'learned' : 'off' });
  keepState();
  draw();
};
function pickSetup(s) {
  if (s.relay) {
    relay.enter();
    buttons();
    keepState();
    relay.keep();
    draw();
    return;
  }
  if (relayIsOn) {
    relay.leave();
    relay.keep();
  }
  if (s.model !== !!using()) {
    $('model').value = s.model ? (modelId ?? s.prefer ?? MODELS[0].id) : 'none';
    $('model').onchange();
  }
  const was = side();
  turn({ fills: rulesOf(s).fills ?? HOW.fills });
  if (side() !== was) turn(SIDES[side()]);
  turn(rulesOf(s));
  buttons();
  keepState();
  draw();
}
/* Relay has three switches of its own, and the others don't touch it. */
function showRelay() {
  const names = relay.changed.map(id => `“${$(id).labels[0].textContent.replace(/ \(.*\)$/, '')}”`);
  for (const pick of document.getElementsByName('setup')) {
    pick.checked = pick.value === 'Relay' && !names.length;
    pick.disabled = !!running || loading || SETUPS.find(s => s.id === pick.value).model === undefined;
  }
  coachPick.checked = false;
  coachPick.disabled = true;
  $('setupnote').textContent = names.length
    ? `Your own mix. It is Relay, but with ${names.join(' and ')} changed.`
    : 'It has a map of its own, which starts from nothing. Your other map waits as it is.';
}
function showSetup() {
  if (relayOn()) {
    showRelay();
    return;
  }
  const n = nearest(using() ?? 'none', chosen());
  const own = n.changed.length > 0;
  const names = n.changed.map(id => `“${$(id).labels[0].textContent.replace(/ \(.*\)$/, '')}”`);
  for (const pick of document.getElementsByName('setup')) {
    pick.checked = !own && pick.value === n.id;
    pick.disabled = !!running || loading || SETUPS.find(s => s.id === pick.value).model === undefined;
  }
  coachPick.checked = HOW.coach && !filler();
  coachPick.disabled = !!running || loading || !!filler();
  const last = map?.settings.at(-1);
  const before = last && (last.setup ?? setupOf(last.model, last));
  const now = own ? OWN_MIX : n.full;
  const moved = before && before !== now;
  $('setupnote').textContent =
    (own
      ? `Your own mix. It is ${n.full}, but with ${names.length > 2 ? `${names.length} switches` : names.join(' and ')} changed.`
      : 'You can still change any switch by hand.') +
    (moved
      ? ` Your map carries on. It last practised as ${before === OWN_MIX ? 'your own mix' : before}, so for a fair comparison, save it and press Reset.`
      : '');
}
