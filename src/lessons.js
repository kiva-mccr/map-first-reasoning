/* ===== Easy to hard =====
   With this order the map practises the short stories first, then medium puzzles, then hard ones, and then everything
   mixed. It moves up once it is right first time on most of its latest tries, or after a fair number of tries if it
   never gets there. One pick in five comes from the levels it has passed, so it keeps what it knew. The level is saved
   with the map, and a map that never used this order has none. */
const LESSON = { good: 0.8, latest: 20, least: 2, most: 4, review: 0.2 };
const LEVELS = ['easy', 'medium', 'hard'];
const EASY = new Set(['swap', 'chaser', 'place', 'late']);
const levelOf = p => (EASY.has(p.family) ? 0 : p.level === 3 ? 2 : 1);
const byLevel = new WeakMap();
const levelsOf = puzzles => keep(byLevel, puzzles, () => LEVELS.map((_, i) => puzzles.filter(p => levelOf(p) === i)));
/* The lesson of a map, moved up if it is time to. level 3 means it is through, and everything is mixed. A level without
   puzzles is skipped. */
function lessonNow(map, puzzles) {
  const l = (map.lesson ??= { level: 0, tries: 0, lately: '' });
  const all = levelsOf(puzzles);
  while (l.level < LEVELS.length) {
    const n = all[l.level].length;
    const right = l.lately.split('1').length - 1;
    if (
      n &&
      l.tries < LESSON.most * n &&
      !(l.tries >= LESSON.least * n && l.lately.length >= LESSON.latest && right >= LESSON.good * LESSON.latest)
    )
      break;
    Object.assign(l, { level: l.level + 1, tries: 0, lately: '' });
  }
  return l;
}
/* What to practise, or null when the levels are done. Within a level the order is shuffled anew each round, and a
   review is any passed puzzle. */
function lessonPick(map, puzzles) {
  const l = lessonNow(map, puzzles);
  const all = levelsOf(puzzles);
  const n = map.puzzlesSeen;
  if (l.level === LEVELS.length) return null;
  const passed = all.slice(0, l.level).flat();
  if (passed.length && chance(map.seed, LUCK.review, n) < LESSON.review)
    return passed[Math.floor(chance(map.seed, LUCK.reviewPick, n) * passed.length)];
  const list = all[l.level];
  return shuffled(list, map.seed, 100 + 10 * l.level + Math.floor(l.tries / list.length))[l.tries % list.length];
}
/* Counts a first try for the level it belongs to. Reviews do not count. */
function noteLesson(map, puzzle, right) {
  const l = map.lesson;
  if (!l || puzzle.held || levelOf(puzzle) !== l.level) return;
  l.tries++;
  l.lately = (l.lately + (right ? 1 : 0)).slice(-LESSON.latest);
}
const openLesson = l =>
  l &&
  Number.isInteger(l.level) &&
  l.level >= 0 &&
  l.level <= LEVELS.length &&
  l.tries >= 0 &&
  /^[01]{0,20}$/.test(l.lately)
    ? { level: l.level, tries: l.tries | 0, lately: l.lately }
    : null;
const lessonSays = map =>
  !map.lesson
    ? ''
    : map.lesson.level === LEVELS.length
      ? 'All levels passed, now mixed.'
      : `Level ${map.lesson.level + 1} of 3, ${LEVELS[map.lesson.level]}.`;
