/**
 * Obliczenie jazdy jak w src/lib/rail/traction (Ouroboros): charakterystyka min(F, P/v),
 * opory Davisa, obwiednia hamowania i krok 10 m. Trasa jest zmyślona.
 */
import { clamp } from '../util.js';
import { $, choice, svgPoint } from './kit.js';

// masa kg, długość m, vmax, moc na kole kW, siła rozruchu daN, sprawność %, potrzeby własne kW, paliwo g/kWh
const LOCOS = {
  EU07: { kg: 80000, m: 15.9, v: 125, kw: 2000, f: 26000, eff: 85, aux: 50 },
  EP09: { kg: 84000, m: 16.7, v: 160, kw: 2920, f: 21000, eff: 86, aux: 50 },
  ET22: { kg: 120000, m: 19.2, v: 125, kw: 3000, f: 38000, eff: 85, aux: 60 },
  E186: { kg: 85000, m: 18.9, v: 140, kw: 5600, f: 30000, eff: 88, aux: 60 },
  ST44: { kg: 116000, m: 17.6, v: 100, kw: 1150, f: 35000, eff: 78, aux: 40, fuel: 225 },
  SM42: { kg: 72000, m: 14.2, v: 90, kw: 470, f: 18000, eff: 80, aux: 20, fuel: 230 },
};
const ELECTRIC = [1.9, 0.01, 0.0003, 1.15];
const DIESEL = [2.2, 0.01, 0.0003, 1.12];
const COACHES = [1.4, 0.006, 0.00022, 1.04];
const COACH_KG = 45000;
const COACH_M = 24.5;
const G = 9.80665;
const LENGTH = 24000;
const LINE = 120; // km/h
const STOP = 12000;
const DWELL = 60;
const BRAKE = 0.5; // m/s², pociąg pasażerski
const STEP = 10;

const davis = ([a, b, c], v) => a + b * v + c * v * v;
/** Siła jak w katalogu: punkty co 10 km/h, między nimi linia prosta. */
const curve = (l) => {
  const speeds = new Set([0, l.v, Math.round((l.kw * 360) / l.f)]);
  for (let v = 10; v < l.v; v += 10) speeds.add(v);
  return [...speeds].sort((a, b) => a - b).map((v) => [v, 10 * (v ? Math.min(l.f, (l.kw * 360) / v) : l.f)]);
};
const force = (points, v) => {
  const i = points.findIndex((p) => v <= p[0]);
  if (i < 0) return 0;
  if (!i) return points[0][1];
  const [a, b] = [points[i - 1], points[i]];
  return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
};

function simulate(loco, coaches, hills) {
  const l = LOCOS[loco];
  const own = l.fuel ? DIESEL : ELECTRIC;
  const load = coaches * COACH_KG;
  const mass = l.kg + load;
  const moving = l.kg * own[3] + load * COACHES[3];
  const points = curve(l);
  const n = LENGTH / STEP;
  const cap = Math.min(LINE, l.v) / 3.6;
  const seg = LENGTH / (hills.length - 1);
  const grade = (x) => {
    const i = Math.min(hills.length - 2, Math.floor(x / seg));
    return ((hills[i + 1] - hills[i]) / seg) * 1000;
  };
  // od końca: jak szybko wolno jechać, żeby zdążyć zahamować
  const envelope = new Float64Array(n + 1);
  for (let i = n - 1; i >= 0; i--) envelope[i] = i * STEP === STOP ? 0 : Math.min(cap, Math.sqrt(envelope[i + 1] ** 2 + 2 * BRAKE * STEP));
  const v = new Float64Array(n + 1);
  const clock = new Float64Array(n + 1);
  let work = 0;
  let crawl = 0;
  let from = -1;
  for (let i = 0; i < n; i++) {
    const kmh = v[i] * 3.6;
    const pull = force(points, kmh);
    const drag = (l.kg * G * davis(own, kmh) + load * G * davis(COACHES, kmh) + mass * G * grade(i * STEP + 5)) / 1000;
    let next = Math.sqrt(Math.max(0, Math.min(envelope[i + 1] ** 2, v[i] ** 2 + (2 * STEP * (pull - drag)) / moving)));
    if (!next && envelope[i + 1]) {
      next = Math.min(1 / 3.6, envelope[i + 1]);
      crawl += STEP;
      if (from < 0) from = i * STEP;
    }
    work += Math.min(pull, Math.max(0, (moving * (next ** 2 - v[i] ** 2)) / (2 * STEP) + drag)) * STEP;
    v[i + 1] = next;
    clock[i + 1] = clock[i] + (i * STEP === STOP ? DWELL : 0) + (v[i] + next ? (2 * STEP) / (v[i] + next) : 0);
  }
  const wheel = work / 3.6e6;
  const input = wheel / (l.eff / 100) + (l.aux * clock[n]) / 3600;
  return { v, clock, total: clock[n], top: Math.max(...v) * 3.6, crawl, from, input, litres: l.fuel ? (input * l.fuel) / 835 : null };
}

export default function (stage) {
  let loco = 'EU07';
  let coaches = 6;
  let hills = [60, 80, 150, 210, 130, 120, 190, 160, 70];
  const W = innerWidth <= 820 ? 540 : 1000; // na telefonie wykres jest wyższy
  const TOP = 20;
  const MID = 230; // oś prędkości
  const GROUND = 440;
  const X = (m) => (m / LENGTH) * W;
  const YV = (kmh) => MID - (kmh / 160) * (MID - TOP);
  const YH = (h) => GROUND - 20 - (h / 300) * 150;

  stage.innerHTML = `
    <div class="controls"><div class="field"><span>Locomotive</span><div data-loco></div></div><label class="field range"><span>Coaches <output>6</output></span><input type="range" min="0" max="14" value="6"></label></div>
    <svg class="run" viewBox="0 0 ${W} ${GROUND}" aria-label="Speed along the line, above a terrain profile you can drag">
      ${[0, 40, 80, 120, 160].map((k) => `<path d="M0 ${YV(k)}H${W}" class="grid"/><text x="6" y="${YV(k) - 5}">${k}${k ? '' : ' km/h'}</text>`).join('')}
      <path class="limit"/><path class="stall"/><path class="speed"/><path class="land"/>
      <g class="stops"><path d="M${X(STOP)} ${TOP}V${GROUND}"/></g>
      <g class="grades"></g><g class="handles">${hills.map((_, i) => `<g data-i="${i}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="300" aria-label="Height at ${(i * LENGTH) / 8 / 1000} kilometres"><circle r="24" fill="transparent"/><circle class="dot" r="9"/></g>`).join('')}</g>
      <circle class="train" r="9"/>
    </svg>
    <div class="outcome figures"><div><b data-time></b><span>running time, with a one-minute stop</span></div><div><b data-top></b><span>top speed</span></div><div><b data-energy></b><span data-unit></span></div><p aria-live="polite"></p></div>`;
  const svg = $('svg', stage);
  let run;
  let at = 0;
  const draw = () => {
    run = simulate(loco, coaches, hills);
    const pts = [];
    for (let i = 0; i <= LENGTH / STEP; i += 5) pts.push(`${X(i * STEP).toFixed(1)} ${YV(run.v[i] * 3.6).toFixed(1)}`);
    const land = hills.map((h, i) => `${X((i * LENGTH) / 8)} ${YH(h)}`).join('L');
    $('.speed', svg).setAttribute('d', `M${pts.join('L')}`);
    $('.land', svg).setAttribute('d', `M0 ${GROUND}L${land}L${W} ${GROUND}Z`);
    $('.limit', svg).setAttribute('d', `M0 ${YV(Math.min(LINE, LOCOS[loco].v))}H${W}`);
    $('.stall', svg).setAttribute('d', run.crawl ? `M${X(run.from)} ${MID}h${X(run.crawl)}` : 'M0 0');
    $('.grades', svg).innerHTML = hills.slice(1).map((h, i) => {
      const g = ((h - hills[i]) / (LENGTH / 8)) * 1000;
      return `<text x="${X(((i + 0.5) * LENGTH) / 8)}" y="${GROUND - 12}" class="${g > 20 ? 'steep' : ''}">${Math.abs(g) < 0.5 ? 'level' : `${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(0)} ‰`}</text>`;
    }).join('');
    $('.handles', svg).childNodes.forEach((g, i) => {
      g.setAttribute('transform', `translate(${clamp(X((i * LENGTH) / 8), 9, W - 9)} ${YH(hills[i])})`);
      g.setAttribute('aria-valuenow', Math.round(hills[i]));
    });
    const min = Math.floor(run.total / 60);
    $('[data-time]', stage).textContent = `${min}:${String(Math.floor(run.total % 60)).padStart(2, '0')}`;
    $('[data-top]', stage).textContent = `${Math.round(run.top)} km/h`;
    $('[data-energy]', stage).textContent = run.litres ? `${Math.round(run.litres)} l` : `${Math.round(run.input)} kWh`;
    $('[data-unit]', stage).textContent = run.litres ? 'of diesel' : 'from the overhead line';
    const tons = Math.round((LOCOS[loco].kg + coaches * COACH_KG) / 1000);
    $('.outcome p', stage).textContent = run.crawl ? `${loco} can’t hold ${tons} tonnes on that climb. It crawls for ${(run.crawl / 1000).toFixed(1)} km.` : `${loco} takes ${tons} tonnes over the line.`;
  };
  choice($('[data-loco]', stage), 'Locomotive', Object.keys(LOCOS).map((k) => [k, k]), loco, (k) => ((loco = k), draw()));
  $('input', stage).oninput = (e) => {
    coaches = +e.target.value;
    $('output', stage).textContent = coaches;
    draw();
  };
  let held = null;
  svg.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-i]');
    if (!g) return;
    e.preventDefault();
    held = +g.dataset.i;
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    if (held === null) return;
    hills[held] = clamp(((GROUND - 20 - svgPoint(svg, e)[1]) / 150) * 300, 0, 300);
    draw();
  });
  const drop = () => (held = null);
  svg.addEventListener('pointerup', drop);
  svg.addEventListener('pointercancel', drop);
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-i]');
    const by = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10 }[e.key];
    if (!g || !by) return;
    e.preventDefault();
    hills[g.dataset.i] = clamp(hills[g.dataset.i] + by, 0, 300);
    draw();
  });
  draw();

  // pociąg jedzie po wykresie, minuta w sekundę i trochę
  import('../util.js').then(({ onFrame, still }) => {
    const dot = $('.train', svg);
    if (still) return dot.remove();
    onFrame((dt) => {
      const r = svg.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      at = (at + dt * 0.1) % (run.total + 60);
      let i = run.clock.findIndex((c) => c > at);
      if (i < 0) i = run.clock.length - 1;
      dot.setAttribute('cx', X(i * STEP));
      dot.setAttribute('cy', YV(run.v[Math.max(0, i - 1)] * 3.6));
    });
  });
}
