/* ---------- a page that holds still while it runs, newest thought first (with steady.css) ----------
   Reads only the page's ids, and runs before the page's own script. */
(() => {
  const $ = id => document.getElementById(id);
  const box = (cls, inside) => {
    const e = document.createElement('div');
    e.className = cls;
    inside.replaceWith(e);
    e.append(inside);
    return e;
  };
  const thread = $('thread');
  const reel = box('reel', thread);
  const asked = document.createElement('p');
  reel.tabIndex = 0;
  reel.setAttribute('role', 'region');
  reel.setAttribute('aria-labelledby', 'hthread');
  asked.id = 'asked';
  ($('board') ?? reel).before(asked);
  reel.prepend($('verdict'));
  if ($('graph')) document.querySelector('.views').after($('graph'));
  /* The newest line is at the top. Someone who has scrolled down keeps reading the same lines while new ones arrive
     above, until the next puzzle. */
  let below = null;
  let story = '';
  reel.addEventListener('scroll', () => {
    below = reel.scrollTop > 40 ? reel.scrollHeight - reel.scrollTop : null;
  });
  new MutationObserver(() => {
    const given = [...thread.querySelectorAll('.given p')].map(p => p.textContent);
    const now = given.join('\n');
    if (now !== story) {
      story = now;
      below = null;
      asked.textContent = given.at(-1) ?? '';
    }
    reel.scrollTop = below === null ? 0 : reel.scrollHeight - below;
  }).observe(reel, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class']
  });
  /* The map keeps its first height at each page width. If it grows, it scrolls. */
  const web = $('web');
  const frame = box('frame', web);
  let width = 0;
  let tall = Infinity;
  const measure = () => {
    const h = parseFloat(web.style.height);
    if (!h || !web.clientWidth) return;
    tall = Math.min(tall, h);
    frame.style.setProperty('--tall', tall + 'px');
    frame.classList.toggle('over', h > tall + 1);
  };
  const again = () => {
    tall = Infinity;
    frame.classList.remove('over');
    requestAnimationFrame(() => requestAnimationFrame(measure));
  };
  new MutationObserver(measure).observe(web, { attributes: true, attributeFilter: ['style'] });
  new ResizeObserver(() => {
    const w = document.documentElement.clientWidth;
    if (w !== width) {
      width = w;
      again();
    }
  }).observe(document.documentElement);
  document.fonts?.ready.then(again);
})();
