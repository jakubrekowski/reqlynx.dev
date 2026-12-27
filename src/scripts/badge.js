/** Identyfikator na smyczy: można go złapać i rozbujać, a scroll obraca go na kolejne role. */
import { LYNX_PATH, LYNX_TRANSFORM } from '../data/lynx.js';
import { $, $$, clamp, onFrame, progress, still } from './util.js';

const svg = (viewBox, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`)}")`;
const icon = (d, width = 15) =>
  svg('0 0 200 200', `<path d="${d}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`);

const FACES = [
  ['Jakub Rekowski', 'ReqLynx Digitalworks', svg('0 0 98 127', `<path fill-rule="evenodd" transform="${LYNX_TRANSFORM}" d="${LYNX_PATH}"/>`)],
  ['Architect', 'Opens the plans', icon('M20 70h56v60H20zM124 20h56v56h-56zM124 124h56v56h-56zM76 100h24V48h24M100 100v52h24')],
  ['Developer', 'Opens the workshop', icon('M62 45L12 100l50 55M138 45l50 55-50 55M118 25L82 175', 20)],
  ['Operator', 'Opens the engine room', icon('M12 110h34l20-68 34 118 28-88 14 38h46', 18)],
  ['Designer', 'Opens the paint cupboard', icon('M30 170l20-62L142 16l42 42-92 92zM118 40l42 42M50 108l42 42')],
];
const COUNT = FACES.length;

const scene = $('#scene');
const stage = $('.stage', scene);
const texts = $$('.lines > div', scene);
const badge = $('.badge', scene);
const card = $('.card', badge);
const sides = $$('.side-face', card);
const strap = $('.strap-path', scene);
const strapText = $('.strap text', scene);
const clip = $('.strap-clip', scene);

const setFace = (el, index) => {
  const i = ((index % COUNT) + COUNT) % COUNT;
  if (el.dataset.face === String(i)) return;
  el.dataset.face = String(i);
  const [title, line, mark] = FACES[i];
  $('b', el).textContent = title;
  $('span', el).textContent = line;
  $('i', el).style.setProperty('--mark', mark);
};

let W, H, width, restX, restY;
const measure = () => {
  W = stage.clientWidth;
  H = still ? innerHeight : stage.clientHeight;
  const narrow = W <= 820;
  width = narrow ? Math.min(W * 0.5, H * 0.265) : Math.min(W * 0.27, H * 0.44, 430);
  stage.style.setProperty('--w', `${width}px`);
  restX = narrow ? W * 0.5 : W * 0.77;
  restY = narrow ? H * 0.13 : H * 0.2;
};

// położenie względem spoczynku, obrót w stopniach i dodatkowe obroty z kliknięć
let x = 0;
let y = 0;
let vx = 0;
let vy = 0;
let spin = 0;
let spinV = 0;
let extra = 0;
let pointerX = 0;
let pointerY = 0;
let leanX = 0; // wygładzona pozycja kursora
let leanY = 0;
let drag = null;
let lastScroll = scrollY;

const draw = (dt) => {
  if (scene.getBoundingClientRect().bottom < 0) return;
  const k = dt / 16.7;
  const step = still ? 0 : Math.min(COUNT - 1, Math.floor(progress(scene) * (COUNT - 0.35) + 0.35));
  if (!still) texts.forEach((t, i) => t.classList.toggle('on', i === step));

  const scrolled = scrollY - lastScroll;
  lastScroll = scrollY;
  if (!drag && !still) {
    vx += (-x * 0.028 - vx * 0.055 + pointerX * 0.28) * k;
    vy += (-y * 0.06 - vy * 0.16 + scrolled * 0.12) * k;
    x += vx * k;
    y += vy * k;
  }

  const follow = still ? 1 : 1 - Math.pow(0.86, k);
  leanX += (pointerX - leanX) * follow;
  leanY += (pointerY - leanY) * follow;

  const target = (step + extra) * 180;
  if (still) spin = target;
  else {
    spinV += ((target - spin) * 0.035 - spinV * 0.17) * k;
    spin += spinV * k + (drag ? vx * 0.35 : 0);
  }
  const half = Math.round(spin / 180);
  const front = ((half % 2) + 2) % 2;
  setFace(sides[front], half);
  setFace(sides[1 - front], half + (spinV >= 0 ? 1 : -1));

  const cx = restX + x;
  const cy = restY + y;
  const tilt = clamp(-x * 0.045 - vx * 0.25, -38, 38);
  badge.style.transform = `translate3d(${cx - width / 2}px, ${cy}px, 0) rotate(${tilt}deg)`;
  card.style.transform = `rotateX(${-leanY * 14}deg) rotateY(${spin + leanX * 34}deg)`;
  // hologram: barwa zależy tylko od wychylenia, jest ciągła i nie wychodzi poza 0–100%,
  // bo dalej widać granicę między powtórzeniami gradientu.
  const turned = Math.sin((spin * Math.PI) / 180);
  stage.style.setProperty('--shine', `${clamp(50 + turned * 18 + leanX * 34 + leanY * 10 + tilt * 0.25, 0, 100)}%`);

  const s = W <= 820 ? 0.66 : 1;
  const end = cy - 14 * s;
  strap.setAttribute('d', `M${restX} -60Q${restX + x * 0.15 + vx * 2} ${Math.max(0, end * 0.55)} ${cx} ${end}`);
  strap.setAttribute('stroke-width', 38 * s);
  strapText.style.fontSize = `${17 * s}px`;
  clip.setAttribute('transform', `translate(${cx - 29 * s} ${cy - 26 * s}) rotate(${tilt} ${29 * s} 0) scale(${s})`);
};

measure();
addEventListener('resize', () => {
  measure();
  if (still) draw(0);
});

stage.addEventListener('pointermove', (e) => {
  // przy przeciąganiu kursor może wyjść poza okno
  pointerX = clamp(e.clientX / W, 0, 1) - 0.5;
  pointerY = clamp(e.clientY / H, 0, 1) - 0.5;
});
badge.addEventListener('pointerdown', (e) => {
  badge.setPointerCapture(e.pointerId);
  drag = { px: e.clientX, py: e.clientY, x, y, moved: 0 };
});
badge.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.px;
  const dy = e.clientY - drag.py;
  drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  vx = drag.x + dx - x;
  vy = drag.y + dy - y;
  x = drag.x + dx;
  y = drag.y + dy;
});
const drop = () => {
  if (drag && drag.moved < 8) extra += 1;
  drag = null;
  if (still) {
    x = y = 0;
    draw(0);
  }
};
badge.addEventListener('pointerup', drop);
badge.addEventListener('pointercancel', () => {
  if (drag) drag.moved = Infinity; // przerwane przez przewijanie, więc bez obrotu
  drop();
});

if (still) draw(0);
else {
  // wejście: identyfikator spada na smyczy i się obraca
  y = -H * 0.9;
  spinV = 9;
  onFrame(draw);
}
