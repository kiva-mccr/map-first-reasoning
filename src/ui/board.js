/* ---------- the board: one line under the question, and all facts on a press ----------
   What it says comes from src/memory/board-shown.js. It keeps its size while it changes, and the thread below it gives
   the room when it opens, so nothing else on the page moves. */
let boardOpen = false;
$('boardtop').onclick = () => {
  boardOpen = !boardOpen;
  draw();
};
const boardOn = () => SET.board === 'on' && helping();
/* In a queue it stays for all sides of a job, so the thread doesn't jump when they take turns. */
const boardInJob = () => !!guest && !!shownJob?.sides?.some(s => s.settings.useboard === 'on');
function drawBoard() {
  const on = boardOn();
  $('board').hidden = !on && !boardInJob();
  if ($('board').hidden) return;
  const facts = on ? MEM.factsOf(th) : [];
  const { says, goesOn } = on ? MEM.outlook(map, th) : { says: 'This side thinks without the board.', goesOn: null };
  $('boardnew').textContent = facts.length
    ? facts[0].says + (facts.length > 1 ? `, and ${facts.length - 1} more` : '')
    : 'The board is empty so far';
  $('boardsays').textContent = says;
  $('boardsays').className = goesOn === null ? '' : goesOn ? 'more' : 'end';
  $('boardtop').setAttribute('aria-expanded', boardOpen);
  const list = $('boardfacts');
  list.hidden = !boardOpen;
  const held = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  list.textContent = '';
  if (!boardOpen) return;
  if (!facts.length) list.append(make('li', 'soft', 'Facts such as “Max has the ball” will stand here.'));
  for (const f of facts) {
    const b = make('button', f.at === th.lines.length ? 'fresh' : '');
    const key = `board:${f.line}:${f.says}`;
    b.dataset.key = key;
    b.append(make('span', '', f.says), make('small', '', `line ${f.line}`));
    b.setAttribute('aria-pressed', lit?.key === key);
    b.onclick = () => {
      lit = lit?.key === key ? null : { key, line: f.line, text: `“${f.says}” comes from line ${f.line}.` };
      draw();
      if (lit) requestAnimationFrame(() => showLine(f.line)); // after steady.js has put the newest line in view
    };
    const li = make('li');
    li.append(b);
    list.append(li);
    if (held === key) b.focus({ preventScroll: true });
  }
}
/* Scrolls the thread, and only the thread, to a line. */
function showLine(n) {
  const li = $('line' + n);
  const reel = li?.closest('.reel');
  if (!reel) return;
  const gap = li.getBoundingClientRect().top - reel.getBoundingClientRect().top;
  reel.scrollTop += gap - (reel.clientHeight - li.offsetHeight) / 2;
}
/* A step the board holds back shows it from here on. */
const HELD_FROM = 0.8;
const heldByBoard = h =>
  h?.by < HELD_FROM ? ` Held back by the board: “${find(map, h.id)?.name}”, because ${h.sign}.` : '';
/* Under which signs a step did worse than it does as a rule, for the panel of a picked step. */
const worseUnder = id =>
  boardOn()
    ? Object.keys(map.signs ?? {})
        .map(key => key.split('>'))
        .filter(([sign, to]) => to === id && sign !== ANY)
        .map(([sign]) => ({ sign, by: underSign(map, sign, id) }))
        .filter(x => x.by < HELD_FROM)
        .sort((a, b) => a.by - b.by)
        .slice(0, 3)
    : [];
