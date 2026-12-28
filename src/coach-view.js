/* ---------- what the coach did ---------- */
// the coach weighs a fix after this puzzle, which takes a moment
const weighsNext = () => HOW.coach && (map.puzzlesSeen + 1) % SET.coachEvery === 0;
function coachBusy(on) {
  const e = $('coachnow');
  if (on)
    e.textContent =
      on === 'asks' ? 'Asking the model about a puzzle that keeps failing.' : 'Weighing it on two copies of the map.';
  else if (e.textContent) e.textContent = '';
}
function drawCoach() {
  const c = map.coach;
  const fixes = map.fixes ?? [];
  const box = $('coachbox');
  box.hidden = !HOW.coach && !c && !fixes.length;
  if (box.hidden) return;
  const n = (what, asked = false) => (c?.log ?? []).filter(x => x.what === what && 'calls' in x === asked).length;
  const word = {
    'lesson kept': 'Lesson kept',
    'lesson on trial': 'Lesson on trial',
    'no lesson': 'No lesson',
    kept: 'Kept',
    refused: 'Refused',
    undone: 'Taken out again',
    'trying about itself': 'Trying on itself',
    'kept about itself': 'Kept about itself',
    'undone about itself': 'Undone about itself'
  };
  const asked = (c?.log ?? []).filter(x => 'calls' in x).length;
  const lessons = asked
    ? `It asked for ${asked} ${asked === 1 ? 'lesson' : 'lessons'}: ${n('lesson kept', true)} kept, ${n('lesson on trial', true)} on trial, ${n('refused', true)} refused.`
    : '';
  const fixed = `${fixes.length} ${fixes.length === 1 ? 'fix' : 'fixes'} in use. Lately it kept ${n('kept')} and refused ${n('refused')}.`;
  $('coachsum').textContent = !c?.log.length
    ? SET.coachTools === 'lessons'
      ? `Every ${SET.coachEvery} puzzles it asks the model about one that keeps failing, if there is one.`
      : `It weighs one fix every ${SET.coachEvery} puzzles, once it has seen a few kinds of puzzle.`
    : `${(SET.coachTools === 'lessons' ? [lessons, fixed] : [fixed, lessons]).filter(Boolean).join(' ')}${HOW.coach ? '' : ' The coach is off, but its fixes stay in this map.'}`;
  const list = $('coachlist');
  const key = `${map.seed}|${c?.log.at(-1)?.at}|${c?.log.length}|${fixes.length}`;
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.textContent = '';
  fixes.forEach(f => list.append(make('li', 'using', `In use: ${COACH.say(f)}`)));
  (c?.log ?? [])
    .slice(-12)
    .reverse()
    .forEach(x =>
      list.append(
        make(
          'li',
          'soft',
          `After ${x.at.toLocaleString('en')} puzzles. ${x.what === 'refused' && 'calls' in x ? 'Lesson refused' : (word[x.what] ?? x.what)}: ${x.says}`
        )
      )
    );
}
