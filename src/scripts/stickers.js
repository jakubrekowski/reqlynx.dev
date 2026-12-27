/**
 * Naklejki na ścianach: podnoszenie rogu, odklejanie, przenoszenie i przyklejanie.
 *
 * Host to { el, u }, gdzie u to piksele na jednostkę układu ściany.
 * Pozycja naklejki to [x, y, obrót w stopniach, skala] w jednostkach hosta.
 */
import { clamp, lerp, noise, still } from './util.js';
import { canvasOf, createRenderer } from './vinyl.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const turn = (a, b, k) => a + ((((b - a + Math.PI) % TAU) + TAU) % TAU - Math.PI) * k;

export const createBoard = ({ onPoint }) => {
  const stickers = [];
  const moving = []; // naklejki rysowane w tej chwili przez WebGL
  const mouse = { x: 0, y: 0 };
  let hosts = [];
  let top = 100;

  const layer = document.createElement('canvas');
  layer.className = 'sticker-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const renderer = createRenderer(layer);

  /* ---------- naklejki w dokumencie ---------- */

  const place = (s) => {
    const [x, y, angle, scale] = s.at;
    const { u } = s.host;
    const w = s.cut.w * u * scale;
    const h = s.cut.h * u * scale;
    Object.assign(s.el.style, {
      left: `${x * u}px`, top: `${y * u}px`, width: `${w}px`, height: `${h}px`,
      margin: `${-h / 2}px 0 0 ${-w / 2}px`, rotate: `${angle}deg`, zIndex: s.z,
    });
  };

  const add = (cut, host, at, { href, label, info }) => {
    const el = document.createElement(href ? 'a' : 'div');
    el.className = 'sticker';
    if (href) {
      el.href = href;
      el.draggable = false;
      el.setAttribute('aria-label', label);
    } else el.setAttribute('aria-hidden', 'true'); // te same treści są w liście dla czytników
    const canvas = canvasOf(cut.flat.width, cut.flat.height);
    canvas.getContext('2d').drawImage(cut.flat, 0, 0);
    el.append(canvas);
    const s = { cut, el, host, at: [...at], z: ++top, label, info, hidden: false };
    el.sticker = s;
    host.el.append(el);
    stickers.push(s);
    place(s);
    return s;
  };

  /** Podmienia grafikę naklejki, która już gdzieś wisi. */
  const recut = (s, cut) => {
    s.cut = cut;
    const canvas = canvasOf(cut.flat.width, cut.flat.height);
    canvas.getContext('2d').drawImage(cut.flat, 0, 0);
    s.el.replaceChildren(canvas);
    place(s);
  };

  const locate = (s) => {
    const r = s.el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, a: s.at[2] * DEG, u: s.el.offsetWidth / s.cut.w };
  };

  /* ---------- geometria odklejania ---------- */

  // zasięg obrysu w danym kierunku: [do przodu, do tyłu]
  const extent = (m, [dx0, dy0]) => {
    const c = Math.cos(m.a);
    const n = Math.sin(m.a);
    const dx = dx0 * c + dy0 * n;
    const dy = -dx0 * n + dy0 * c;
    let max = -Infinity;
    let min = Infinity;
    for (const p of m.s.cut.points) {
      const v = p[0] * dx + p[1] * dy;
      if (v > max) max = v;
      if (v < min) min = v;
    }
    return [max * m.u, -min * m.u];
  };
  // ile winylu trzeba odkleić, żeby brzeg przesunął się o d
  const peelFor = (d, R) => {
    if (d <= 0) return 0;
    const s = (d + Math.PI * R) / 2;
    if (s >= Math.PI * R) return s;
    let a = 0;
    let b = Math.PI * R;
    for (let i = 0; i < 14; i++) {
      const mid = (a + b) / 2;
      if (mid - R * Math.sin(mid / R) < d) a = mid;
      else b = mid;
    }
    return a;
  };
  const curl = (m, width) => m.u * clamp(lerp(9, 25, clamp((m.peel / width) * 1.4)), 6, (width * 0.16) / m.u);
  const edgeToward = (m, x, y) => {
    const dx = x - m.x;
    const dy = y - m.y;
    return Math.hypot(dx, dy) < m.s.cut.w * m.u * 0.14 ? 0.75 : Math.atan2(dy, dx);
  };

  /* ---------- stany: hover, peel, off, held, slap, back ---------- */

  const start = (s, mode) => {
    let m = moving.find((i) => i.s === s);
    if (!m) {
      m = { s, ...locate(s), peel: 0, peelV: 0, dir: 0.75, D: [1, 0], bend: 0, bendV: 0, flip: Math.PI, flipV: 0, lift: 0 };
      moving.push(m);
      s.el.classList.add('is-moving');
    }
    m.mode = mode;
    return m;
  };
  const finish = (m) => {
    moving.splice(moving.indexOf(m), 1);
    m.s.el.classList.remove('is-moving');
    m.fly?.remove();
  };
  const grab = (s, x, y) => {
    const m = start(s, 'peel');
    m.px = m.x0 = x;
    m.py = m.y0 = y;
    m.dir0 = edgeToward(m, x, y);
    if (m.peel < 2) m.dir = m.dir0;
    m.vx = m.vy = 0;
    return m;
  };
  /** Najbliższa ściana i miejsce, w którym naklejka mieści się na niej cała, bez ucinania na krawędzi. */
  const landing = (m, x, y) => {
    const rects = hosts.map((host) => ({ host, r: host.el.getBoundingClientRect() }));
    const away = ({ r }) => Math.max(r.top - y, y - r.bottom, 0);
    const { host, r } = rects.reduce((a, b) => (away(b) < away(a) ? b : a));
    const fit = (v, from, to, [front, rear]) => {
      const min = from + rear + 8;
      const max = to - front - 8;
      return min > max ? (min + max) / 2 : clamp(v, min, max);
    };
    return { host, r, x: fit(x, r.left, r.right, extent(m, [1, 0])), y: fit(y, r.top, r.bottom, extent(m, [0, 1])) };
  };
  const release = (m) => {
    if (m.mode === 'peel') m.mode = 'back';
    else if (m.mode === 'held' || m.mode === 'off') {
      m.mode = 'slap';
      m.t = 0;
      m.lift0 = m.lift;
      const spot = landing(
        m,
        clamp(m.x + clamp(m.vx, -30, 30) * 2.2, 30, innerWidth - 30),
        clamp(m.y + clamp(m.vy, -30, 30) * 2.2, 40, innerHeight - 30),
      );
      m.tx = spot.x;
      m.ty = spot.y;
    }
  };

  const stick = (m) => {
    const { s } = m;
    noise(0.09, 170, 0.9, 'lowpass');
    noise(0.03, 2400, 0.12);
    const { host, r, x, y } = landing(m, m.x, m.y);
    s.host = host;
    s.at = [
      (x - r.left) / host.u,
      (y - r.top) / host.u,
      m.a / DEG,
      m.u / host.u,
    ];
    s.z = ++top;
    host.el.append(s.el);
    place(s);
    finish(m);
    if (!still) s.el.animate([{ scale: 1.05 }, { scale: 0.975 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
  };

  const stepStuck = (m, k) => {
    Object.assign(m, locate(m.s));
    let D = [Math.cos(m.dir), Math.sin(m.dir)];
    let [front, rear] = extent(m, D);
    const width = front + rear;
    const R = curl(m, width);
    let goal = 0;

    if (m.mode === 'hover') {
      m.dir = turn(m.dir, edgeToward(m, mouse.x, mouse.y), 0.12 * k);
      goal = Math.min(m.u * 27, width * 0.24);
    }
    if (m.mode === 'peel') {
      const dx = m.px - m.x0;
      const dy = m.py - m.y0;
      const dist = Math.hypot(dx, dy);
      const reach = 34 * m.u;
      const pull = Math.atan2(Math.sin(m.dir0) * reach - dy, Math.cos(m.dir0) * reach - dx);
      m.dir = turn(m.dir, m.dir0 + clamp(turn(0, pull - m.dir0, 1), -1.15, 1.15), 0.35 * k);
      D = [Math.cos(m.dir), Math.sin(m.dir)];
      [front, rear] = extent(m, D);
      m.inset = clamp(front - ((m.x0 - m.x) * D[0] + (m.y0 - m.y) * D[1]), 0, width * 0.4);
      // klej puszcza skokami
      const raw = Math.max(Math.min(m.inset, dist * 1.2) + peelFor(dist, R), Math.min(m.u * 18, width * 0.2));
      const grip = (3 + 5 * Math.abs(Math.sin(m.peel * 0.19) + 0.6 * Math.sin(m.peel * 0.43))) * m.u;
      if (raw > m.peel + grip || raw < m.peel) m.goal = raw;
      goal = Math.min(m.goal ?? m.peel, width * 0.7);
      if (goal > m.peel + 6 && Math.random() < 0.24) noise(0.035, 1800 + Math.random() * 1500, 0.05);
      if (m.peel > width * 0.6 && raw > width * 0.62) {
        Object.assign(m, { mode: 'off', t: 0, sx: m.x, sy: m.y, peel0: m.peel });
        noise(0.12, 950, 0.3);
        noise(0.05, 3200, 0.16);
      }
    }

    const stiffness = { back: 0.2, peel: 0.42 }[m.mode] ?? 0.16;
    m.peelV = (m.peelV + (goal - m.peel) * stiffness * k) * Math.pow(m.mode === 'peel' ? 0.36 : 0.62, k);
    m.peel = Math.max(0, m.peel + m.peelV * k);
    m.D = D;
    m.front = front;
    m.width = width;
    m.R = Math.max(2, curl(m, width) * clamp(m.peel / (9 * m.u), 0.35, 1));
    if (m.mode === 'back' && m.peel < 0.8) finish(m);
  };

  // ostatni kawałek odchodzi naraz, a naklejka przechodzi do ręki
  const stepOff = (m, dt) => {
    m.t += dt / 150;
    const t = clamp(m.t);
    const { D } = m;
    m.peel = lerp(m.peel0, m.width + m.R * 3.2, t * t);
    const c = m.front + m.inset - 2 * m.peel + Math.PI * m.R;
    const qx = m.x0 - m.sx;
    const qy = m.y0 - m.sy;
    const along = qx * D[0] + qy * D[1];
    const s = t * t * (3 - 2 * t);
    m.x = lerp(m.sx, m.px - (qx - along * D[0]) - D[0] * c, s);
    m.y = lerp(m.sy, m.py - (qy - along * D[1]) - D[1] * c, s);
    if (m.t < 1) return;
    Object.assign(m, {
      mode: 'held', ox: qx, oy: qy, along, sway: 0, swayV: 0,
      flip: Math.PI, flipV: -0.05, bendV: 0.1 / m.width,
      a0: m.a, dir1: m.dir, lx: m.px, ly: m.py,
    });
  };

  const stepHeld = (m, k) => {
    m.flipV = (m.flipV - m.flip * 0.055 * k) * Math.pow(0.76, k);
    m.flip += m.flipV * k;
    m.lift = lerp(m.lift, 40 * m.u, 0.16 * k);
    m.vx = lerp(m.vx, m.px - m.lx, 0.4);
    m.vy = lerp(m.vy, m.py - m.ly, 0.4);
    m.lx = m.px;
    m.ly = m.py;

    // lekkie kołysanie i ugięcie. Ugięcie liczone od szerokości, więc duże naklejki się nie zwijają
    m.swayV = (m.swayV + (clamp(m.vx * 0.0014, -0.02, 0.02) - m.sway * 0.12) * k * 0.6) * Math.pow(0.86, k);
    m.sway = clamp(m.sway + m.swayV * k, -0.2, 0.2);
    const push = clamp(m.vx * m.D[0] + m.vy * m.D[1], -40, 40);
    m.bendV = (m.bendV + (-m.bend * 0.09 + (push * 0.0011) / m.width) * k) * Math.pow(0.88, k);
    m.bend = clamp(m.bend + m.bendV * k, -0.6 / m.width, 0.6 / m.width);

    // złapany punkt zostaje pod kursorem także podczas obracania na przód
    const squash = m.along * (Math.cos(m.flip) - 1);
    const gx = m.ox + squash * Math.cos(m.dir1);
    const gy = m.oy + squash * Math.sin(m.dir1);
    const c = Math.cos(m.sway);
    const n = Math.sin(m.sway);
    const follow = 1 - Math.pow(0.12, k);
    m.x = lerp(m.x, m.px - (gx * c - gy * n), follow);
    m.y = lerp(m.y, m.py - (gx * n + gy * c), follow);
    m.a = m.a0 + m.sway;
    m.D = [Math.cos(m.dir1 + m.sway), Math.sin(m.dir1 + m.sway)];
  };

  const stepSlap = (m, dt, k) => {
    m.t += dt / 170;
    const t = clamp(m.t);
    m.flip = lerp(m.flip ?? 0, 0, Math.min(1, 0.4 * k));
    m.bend *= 0.7;
    m.lift = m.lift0 * (1 - t ** 3);
    m.x = lerp(m.x, m.tx, Math.min(1, 0.3 * k));
    m.y = lerp(m.y, m.ty, Math.min(1, 0.3 * k));
    if (t >= 1) stick(m);
  };

  /* ---------- rysowanie ---------- */

  const inHand = (m) => m.mode === 'held' || m.mode === 'slap';

  const drawPlain = (m) => {
    // bez WebGL: płaska kopia pod kursorem
    if (!m.fly) {
      m.fly = canvasOf(m.s.cut.flat.width, m.s.cut.flat.height);
      m.fly.getContext('2d').drawImage(m.s.cut.flat, 0, 0);
      m.fly.className = 'sticker-fly';
      document.body.append(m.fly);
    }
    const w = m.s.cut.w * m.u;
    const h = m.s.cut.h * m.u;
    m.fly.style.width = `${w}px`;
    m.fly.style.transform = `translate(${m.x - w / 2}px, ${m.y - h / 2}px) rotate(${m.a}rad)`;
  };

  let visible = false;
  const draw = () => {
    if (!renderer || renderer.dead) return moving.forEach(drawPlain);
    if (visible !== moving.length > 0) {
      visible = moving.length > 0;
      layer.style.display = visible ? 'block' : 'none';
    }
    if (!visible) return;
    renderer.begin(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
    for (const m of moving) {
      const { cut } = m.s;
      const size = Math.hypot(cut.w, cut.h) * m.u;
      if (inHand(m)) {
        const near = 1 + (m.lift / m.u) * 0.0016;
        const half = size * 0.8 + m.lift * 1.4;
        renderer.draw(cut, { Md: 2, Ct: [m.x, m.y], Hf: [half, half], An: m.a, U: m.u * near, D: m.D, C: Math.cos(m.flip), H: m.lift, Kb: m.bend });
      } else {
        const half = size * (m.peel > m.width * 0.45 ? 1.7 : 0.95) + 20;
        renderer.draw(cut, { Md: 1, Ct: [m.x, m.y], Hf: [half, half], An: m.a, U: m.u, D: m.D, Fd: m.front - m.peel, R: m.R });
      }
    }
  };

  const tick = (dt) => {
    const k = Math.min(2.4, dt / 16.7);
    for (const m of [...moving]) {
      if (m.mode === 'off') stepOff(m, dt);
      else if (m.mode === 'held') stepHeld(m, k);
      else if (m.mode === 'slap') stepSlap(m, dt, k);
      else stepStuck(m, k);
    }
    draw();
  };

  /* ---------- wskaźnik ---------- */

  // trafienie po obrysie, nie po prostokącie
  const hits = (s, event) => {
    if (s.hidden) return false;
    const f = locate(s);
    const dx = event.clientX - f.x;
    const dy = event.clientY - f.y;
    const c = Math.cos(-f.a);
    const n = Math.sin(-f.a);
    return s.cut.on((dx * c - dy * n) / f.u / s.cut.w + 0.5, (dx * n + dy * c) / f.u / s.cut.h + 0.5);
  };
  const under = (event) => {
    if (!event.target.closest?.('.sticker')) return null;
    for (const el of document.elementsFromPoint(event.clientX, event.clientY)) {
      if (el.sticker && hits(el.sticker, event)) return el.sticker;
    }
    return null;
  };

  let held = null; // { id, m, axis }
  let hovered = null;
  let travelled = 0;
  const unhover = () => {
    const m = moving.find((i) => i.s === hovered);
    if (m?.mode === 'hover') m.mode = 'back';
    hovered = null;
  };

  addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    if (held) {
      if (event.pointerId !== held.id) return;
      held.m.px = event.clientX;
      held.m.py = event.clientY;
      travelled = Math.max(travelled, Math.hypot(event.clientX - held.m.x0, event.clientY - held.m.y0));
      if (travelled > 5) document.body.classList.add('is-dragging');
      return;
    }
    if (event.pointerType !== 'mouse' || event.buttons) return;
    const s = under(event);
    onPoint(s);
    if (s === hovered) return;
    unhover();
    const busy = moving.some((i) => i.s === s && i.mode !== 'back');
    if (s && !still && !busy) {
      hovered = s;
      start(s, 'hover');
    }
  });

  addEventListener('pointerdown', (event) => {
    if (event.button || held) return;
    travelled = 0;
    const s = under(event);
    if (!s || moving.some((i) => i.s === s && ['off', 'held', 'slap'].includes(i.mode))) return;
    onPoint(s);
    if (event.pointerType !== 'touch') event.preventDefault();
    hovered = null;
    held = { id: event.pointerId, m: grab(s, event.clientX, event.clientY) };
  });

  const letGo = (event) => {
    if (event.pointerId !== held?.id) return;
    release(held.m);
    held = null;
    document.body.classList.remove('is-dragging');
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);

  // palec w bok odkleja, palec w pionie przewija stronę
  document.addEventListener('touchmove', (event) => {
    if (!held) return;
    const t = event.touches[0];
    const dx = Math.abs(t.clientX - held.m.x0);
    const dy = Math.abs(t.clientY - held.m.y0);
    if (held.peeling === undefined && dx + dy > 5) held.peeling = dx > dy * 0.8;
    if (held.peeling && event.cancelable) event.preventDefault();
  }, { passive: false });

  document.addEventListener('click', (event) => {
    if (travelled > 6 && event.target.closest?.('.sticker')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  document.addEventListener('dragstart', (event) => {
    if (event.target.closest?.('.sticker')) event.preventDefault();
  });
  document.documentElement.addEventListener('pointerleave', unhover);

  return {
    stickers,
    add,
    recut,
    locate,
    tick,
    reset(next) {
      [...moving].forEach(finish);
      stickers.forEach((s) => s.el.remove());
      stickers.length = 0;
      held = hovered = null;
      hosts = next;
      top = 100;
    },
  };
};
