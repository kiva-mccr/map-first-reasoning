/* ---------- the board: one line under the question, and all facts on a press ----------
   What it says comes from src/memory/board-shown.js. It keeps its size while it changes, and the thread below it gives
   the room when it opens, so nothing else on the page moves. */
let boardOpen = false;
$('boardtop').onclick = () => {
  boardOpen = !boardOpen;
  draw();
};
function drawBoard() {
  const on = SET.board === 'on' && helping();
  $('board').hidden = !on;
  if (!on) return;
  const facts = MEM.factsOf(th);
  const { says, goesOn } = MEM.outlook(map, th);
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
/* The step that the board held back most at this choice, and the sign that did it. */
const heldByBoard = (opts, signs) => {
  if (!signs || opts.length < 2) return '';
  const worst = opts
    .flatMap(o => signs.map(sign => ({ id: o.id, sign, by: underSign(map, sign, o.id) })))
    .sort((a, b) => a.by - b.by)[0];
  return worst.by < 0.8 ? ` Held back by the board: “${find(map, worst.id)?.name}”, because ${worst.sign}.` : '';
};
/* Under which signs a step did worse than it does as a rule, for the panel of a picked step. */
const worseUnder = id =>
  Object.entries(map.signs ?? {})
    .map(([key, [wins, uses]]) => ({ sign: key.split('>')[0], to: key.split('>')[1], wins, uses }))
    .filter(x => x.to === id && x.sign !== ANY && underSign(map, x.sign, id) < 0.8)
    .sort((a, b) => underSign(map, a.sign, id) - underSign(map, b.sign, id))
    .slice(0, 3);
