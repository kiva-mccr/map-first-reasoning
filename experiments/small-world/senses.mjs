// How something from outside becomes a sentence the map can think with.
// A sense is { name, notice(happening) }. notice gives { said, kind, sure } or null if it notices nothing. said: one plain sentence.
// kind: 'happening' for something that takes place, 'state' for how things are. sure: 0 to 1. Nothing after the sense knows what it was,
// so a sense for sound or pictures needs only its own notice().
const KIND = { happening: 'question', state: 'fact' };                     // what the engine calls the two kinds of story line

/* Lets a sentence through if it is news. A gate is (line, lines so far) => true or false; what it holds back is kept in "missed". */
export const news = (line, lines) => !lines.some(l => l.said === line.said && line.kind === 'state');

export function pathway(senses, gate = news) {
  const lines = [], missed = [];
  return {
    lines, missed,
    take(happening) { for (const s of senses) { const n = s.notice(happening); if (!n) continue; const line = { sure: 1, ...n, sense: s.name }; (gate(line, lines) ? lines : missed).push(line); } },
    /* What the engine calls a story. The third part of a line, which sense and how sure, is not read by the engine yet. */
    story: () => lines.map(l => [l.said, KIND[l.kind], { sense: l.sense, sure: l.sure }])
  };
}
