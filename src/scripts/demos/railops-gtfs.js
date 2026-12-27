/**
 * Pozycja pociągu z telefonu w kabinie. Zasady z aplikacji (location-task.ts): co 10 s,
 * bez zasięgu kolejka do 100 pozycji, po powrocie wysyłka po kolei. Trasa jest poglądowa.
 */
import { clamp } from '../util.js';
import { $, still } from './kit.js';

const TICK = 520; // tyle na ekranie trwa dziesięć sekund jazdy
const MAX = 100;
const TUNNEL = [0.36, 0.64];

export default function (stage) {
  const line = 'M40 150C170 150 190 60 320 62S500 168 640 160S810 60 960 74';
  stage.innerHTML = `
    <div class="controls"><label class="switch"><input type="checkbox" data-auto checked><span>Signal is lost in the tunnel</span></label><button type="button" class="btn quiet" data-cut>Cut the signal now</button></div>
    <div class="twin">
      <div><h3>In the cab</h3><svg viewBox="0 0 1000 210"><path class="rail" d="${line}"/><path class="tunnel" d="${line}"/><g class="sent"></g><circle class="loco" r="13"/></svg></div>
      <div><h3>On the public map</h3><svg viewBox="0 0 1000 210"><path class="rail" d="${line}"/><g class="seen"></g><circle class="ring" r="22"/><circle class="loco" r="13"/></svg></div>
    </div>
    <div class="outcome figures"><div><b data-wait>0</b><span>positions waiting on the phone</span></div><div><b data-age></b><span>age of the position on the map</span></div><p aria-live="polite"></p></div>`;
  const [cab, map] = stage.querySelectorAll('svg');
  const path = $('.rail', cab);
  const total = path.getTotalLength();
  const at = (u) => path.getPointAtLength(clamp(u) * total);
  const tunnel = $('.tunnel', cab);
  tunnel.style.strokeDasharray = `0 ${TUNNEL[0] * total} ${(TUNNEL[1] - TUNNEL[0]) * total} ${total}`;
  const auto = $('[data-auto]', stage);
  const cutKey = $('[data-cut]', stage);
  const say = $('.outcome p', stage);
  let u = 0.03;
  let queue = [];
  let seen = [];
  let forced = false;
  let clock = 0;
  let wasOff = false;
  let stop = 0;
  const offline = () => forced || (auto.checked && u > TUNNEL[0] && u < TUNNEL[1]);
  const put = (el, v) => {
    const p = at(v);
    el.setAttribute('transform', `translate(${p.x} ${p.y})`);
  };
  const dots = () => {
    $('.sent', cab).innerHTML = queue.map((q) => `<circle r="5" cx="${at(q.u).x}" cy="${at(q.u).y}"/>`).join('');
    $('.seen', map).innerHTML = seen.map((q) => `<circle r="5" cx="${at(q.u).x}" cy="${at(q.u).y}"/>`).join('');
    const last = seen.at(-1);
    if (last) ['.loco', '.ring'].forEach((s) => put($(s, map), last.u));
    const age = last ? (clock - last.t) * 10 : 0;
    $('[data-wait]', stage).textContent = queue.length;
    $('[data-age]', stage).textContent = age < 60 ? `${age} s` : `${Math.floor(age / 60)} min ${age % 60 ? `${age % 60} s` : ''}`;
    map.classList.toggle('stale', age > 30);
    cab.classList.toggle('off', offline());
  };
  const tick = () => {
    const r = stage.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0 || document.hidden) return;
    if (stop) {
      if (!--stop) (u = 0.03), (seen = []), (queue = []), (say.textContent = 'A new trip.');
      return;
    }
    clock++;
    u = Math.min(0.97, u + 0.0125);
    const off = offline();
    queue.push({ u, t: clock });
    if (queue.length > MAX) queue.shift();
    if (off) say.textContent = 'No signal. The train keeps going and the phone keeps the positions.';
    else if (queue.length > 1) say.textContent = 'Back online. The phone sends everything it kept, oldest first.';
    else if (wasOff || !say.textContent) say.textContent = 'Online. Every position goes out straight away.';
    // zaległości wychodzą po kolei, kilka na raz, żeby było je widać
    if (!off) seen.push(...queue.splice(0, 5));
    wasOff = !off && queue.length > 0;
    if (u >= 0.97 && !queue.length) stop = 6;
    dots();
  };
  let shown = u;
  const glide = () => {
    shown += (u - shown) * 0.08;
    if (u < shown - 0.3) shown = u;
    put($('.loco', cab), shown);
    requestAnimationFrame(glide);
  };
  cutKey.onclick = () => {
    forced = !forced;
    cutKey.textContent = forced ? 'Bring the signal back' : 'Cut the signal now';
    cutKey.setAttribute('aria-pressed', forced);
    dots();
  };
  if (still) for (let i = 0; i < 38; i++) tick();
  put($('.loco', cab), u);
  dots();
  setInterval(tick, still ? TICK * 4 : TICK);
  glide();
}
