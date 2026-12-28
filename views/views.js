/* The map in 3D with the thread beside it in one window, and the ways each step could have gone as twigs on the thread.
   A page calls ThoughtViews.attach once and views.draw() whenever it redraws. Everything here only reads.
   See README.md for what the page has to hand over. */
window.ThoughtViews = (() => {
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const limit = x => Math.max(0, Math.min(1, x));

  /*{{views/3d/style.js}}*/
  function switcher(names, label, now, choose) {
    const box = make('span', 'vswitch');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', label);
    const buttons = names.map(name => {
      const b = make('button', '', name);
      b.type = 'button';
      b.onclick = () => {
        set(name);
        choose(name);
      };
      box.append(b);
      return b;
    });
    const set = name => buttons.forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
    set(now);
    return box;
  }

  /* ---------- the map in 3D ---------- */
  /* Page colours are CSS variables, which a canvas cannot read. This turns one into "r,g,b". */
  const TINTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  function colours(el) {
    const probe = make('i');
    probe.style.display = 'none';
    el.append(probe);
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
      willReadFrequently: true
    });
    const out = {};
    for (const k of ['ink', 'soft', 'line', 'hot', 'haze', 'card', 'blame', 'comfort', 'alarm', ...TINTS]) {
      probe.style.color = `var(--${k}${{ blame: ',#7446b8', comfort: ',#2b8a3e', alarm: ',#c92a2a' }[k] ?? ''})`;
      ctx.fillStyle = getComputedStyle(probe).color;
      ctx.fillRect(0, 0, 1, 1);
      out[k] = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).join(',');
    }
    probe.remove();
    return out;
  }
  function web3d(box, L, onPick, { say = () => {}, look: looked = () => {}, wide = () => box.clientWidth } = {}) {
    const {
      ForceGraph3D,
      SpriteText,
      Sprite,
      SpriteMaterial,
      CanvasTexture,
      SRGBColorSpace,
      Group,
      Color,
      Mesh,
      BufferGeometry,
      BufferAttribute,
      ShaderMaterial,
      DoubleSide,
      Vector3
    } = L;
    let linksAs = null;
    let c = colours(box);
    let nodes = new Map();
    let links = new Map();
    let mapKey = null;
    let wasLit = null;
    let wasLook = '';
    let refit = false;
    let moved = false;
    const placed = new Map();
    const g = new ForceGraph3D(box, { controlType: 'orbit' });
    /*{{views/3d/steps.js}}*/
    /*{{views/3d/pathways.js}}*/
    /*{{views/3d/pointing.js}}*/
    /*{{views/3d/drawing.js}}*/
    /*{{views/3d/ring.js}}*/
    /*{{views/3d/layout.js}}*/
    /*{{views/3d/seen-from.js}}*/
    /*{{views/3d/changes.js}}*/
    return {
      draw,
      zoomTo,
      follow,
      get zoom() {
        return view.zoom;
      },
      tint(id) {
        const k = owner(id);
        return k === null ? null : `var(--${TINTS[k]})`;
      },
      peek(w) {
        peek = w;
        marks();
        nodes.forEach(paint);
        dirty = true;
        changed = false;
        wake();
      },
      show(x) {
        share = x;
      },
      only(k) {
        only = k;
      },
      get patterns() {
        return patterns;
      },
      recolour() {
        c = colours(box);
        tones = {};
        rings.recolour();
        coat++;
      },
      pause() {
        shut = true;
        sleep();
      },
      resume() {
        shut = false;
        size();
        wake();
      },
      graph: g
    };
  }

  /*{{views/3d/hormones.js}}*/
  /*{{views/3d/attach.js}}*/
  /*{{views/3d/join.js}}*/
  return { attach, join, web3d };
})();
