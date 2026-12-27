/** Silnik bloków ze strony Warszawskiego Fursuitwalka: fazy wydarzenia, motywy i fale, które same dobierają kolor do sąsiadów. */
import { $, $$, choice, still } from './kit.js';

// [tło, tekst, akcent, wstęga fali]
const THEMES = {
  base: {
    Brand: ['#2D66B1', '#FFFFFF', '#FED002', '#59A0D7'],
    Accent: ['#FED002', '#0B1A33', '#A31C34', '#FED24A'],
    Stage: ['#7A28AE', '#FFFFFF', '#FED002', '#A855DD'],
    Mist: ['#DCEEFB', '#0B1A33', '#2D66B1', '#A5D0F0'],
    Paper: ['#FFFFFF', '#0B1A33', '#2D66B1', '#DCEEFB'],
    Deep: ['#12315F', '#FFFFFF', '#FED002', '#2D66B1'],
    Lounge: ['#1E6B40', '#FFFFFF', '#FED002', '#3F9A5B'],
  },
  archive: {
    Brand: ['#1D4A4A', '#F6EFDC', '#FFBE3D', '#3B7A74'],
    Accent: ['#FFBE3D', '#10201F', '#8A2B17', '#FFD98A'],
    Stage: ['#8A2B17', '#FFF4E0', '#FFD270', '#C9583A'],
    Mist: ['#CFE0D6', '#10201F', '#1D4A4A', '#8FB5A6'],
    Paper: ['#F6EFDC', '#10201F', '#8A2B17', '#DCCDA6'],
    Deep: ['#10201F', '#F6EFDC', '#FFBE3D', '#2C5552'],
    Lounge: ['#3A2A20', '#F6EFDC', '#FFBE3D', '#6F513C'],
  },
};
const WAVE = { base: { length: 6.4, amplitude: 1, speed: 1 }, archive: { length: 9, amplitude: 0.8, speed: 0.55 } };

const hero = {
  before: ['Warszawski Fursuitwalk', 'Krakowskie Przedmieście, Warsaw. Free to join, no fursuit needed.', 'I’m going to WFW!'],
  live: ['We are walking!', 'We set off at 10:45. Group photo in the Saxon Garden at 12:00.', 'Where is the walk?'],
  after: ['Thank you! You are amazing!', 'We walked through the centre of Warsaw together.', 'See the gallery'],
};
const BLOCKS = [
  { id: 'hero', name: 'Welcome', surface: 'Brand', html: (phase) => `<h4>${hero[phase][0]}</h4><p>${hero[phase][1]}</p><span class="cta">${hero[phase][2]}</span>` },
  { id: 'numbers', name: 'Numbers', surface: 'Accent', phases: ['after'], html: () => '<div class="big"><p><b>2,000</b>participants</p><p><b>850</b>badges</p><p><b>1,440</b>bottles of water</p></div>' },
  { id: 'timetable', name: 'Timetable', surface: 'Accent', phases: ['before', 'live'], html: () => '<h4>Timetable</h4><dl><dt>9:00</dt><dd>Badge pick-up opens</dd><dt>10:45</dt><dd>We set off</dd><dt>12:00</dt><dd>Break and group photo</dd></dl>' },
  { id: 'badge', name: 'Badge', surface: 'Stage', phases: ['before'], html: () => '<h4>Make your badge</h4><p>Type your nickname and see what it will look like.</p>' },
  { id: 'helper', name: 'Helpers', surface: 'Mist', html: () => '<h4>Become a helper</h4><p>We offer good company, furry Thursdays and plenty of water.</p>' },
];

/* ---------- fale, te same reguły co w packages/themes/src/seam.ts ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const light = (hex) => rgb(hex).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0) > 150;
const layersOf = (above, below) => {
  // sąsiedzi w tym samym kolorze: wstęga dostaje własny odcień, żeby fala nie znikła
  const tone = above[0] !== below[0] ? below[3] : light(below[0]) ? mix(below[0], '#1A0E2A', 0.14) : mix(below[0], '#FFFFFF', 0.2);
  return [mix(tone, '#FFFFFF', 0.45), tone, below[0]];
};
const H = 74;
const pathOf = (width, layer, index, time, { length, amplitude, speed }) => {
  const L = Math.max(width / length, 88);
  const n = Math.ceil(width / 24);
  const phase = index * 1.9 + time * 0.32 * speed;
  const y = (x) => H * (0.25 + layer * 0.17 + 0.17 * amplitude * Math.sin(x / L + phase - layer * 0.38) + 0.055 * amplitude * Math.sin((x / L) * 1.9 + phase * 1.3));
  let d = `M0 ${H + 1}`;
  for (let i = 0; i <= n; i++) d += `L${((i * width) / n).toFixed(1)} ${y((i * width) / n).toFixed(1)}`;
  return `${d}V${H + 1}Z`;
};

export default function (stage) {
  let phase = 'before';
  let theme = 'base';
  let picked = 'timetable';
  const surfaces = Object.fromEntries(BLOCKS.map((b) => [b.id, b.surface]));

  stage.innerHTML = `
    <div class="editor"><div class="panel">
      <div class="field"><span>Moment</span><div data-phase></div></div>
      <div class="field"><span>Look</span><div data-theme></div></div>
      <div class="field"><span>Colour of <output data-block></output></span><div class="swatches" role="group" aria-label="Section colour"></div></div>
      <p class="hint" aria-live="polite"></p></div>
    <div class="wfw"></div></div>`;
  const page = $('.wfw', stage);
  const swatches = $('.swatches', stage);
  const visible = () => BLOCKS.filter((b) => !b.phases || b.phases.includes(phase));

  let width = 0;
  const waves = (time) => $$('.seam', page).forEach((svg, i) => $$('path', svg).forEach((p, k) => p.setAttribute('d', pathOf(width, k, i, time, WAVE[theme]))));

  const paint = () => {
    const blocks = visible();
    const look = blocks.map((b) => THEMES[theme][surfaces[b.id]]);
    $$('.block', page).forEach((el, i) => {
      el.style.cssText = `background:${look[i][0]};color:${look[i][1]};--accent:${look[i][2]};--on-accent:${light(look[i][2]) ? '#0B1A33' : '#fff'}`;
      el.setAttribute('aria-pressed', blocks[i].id === picked);
    });
    $$('.seam', page).forEach((svg, i) => {
      svg.style.background = look[i][0];
      const colors = layersOf(look[i], look[i + 1]);
      $$('path', svg).forEach((p, k) => (p.style.fill = colors[k]));
    });
    swatches.innerHTML = Object.entries(THEMES[theme]).map(([n, [bg]]) => `<button type="button" data-s="${n}" aria-label="${n}" title="${n}" aria-pressed="${surfaces[picked] === n}" style="background:${bg}"></button>`).join('');
    $('[data-block]', stage).textContent = BLOCKS.find((b) => b.id === picked).name;
  };
  const build = () => {
    const blocks = visible();
    if (!blocks.some((b) => b.id === picked)) picked = blocks[1].id;
    page.innerHTML = blocks
      .map((b, i) => `${i ? `<svg class="seam" height="${H}" aria-hidden="true"><path/><path/><path/></svg>` : ''}<div class="block" role="button" tabindex="0" data-id="${b.id}" aria-label="${b.name} section">${b.html(phase)}</div>`)
      .join('');
    const hidden = BLOCKS.filter((b) => !blocks.includes(b)).map((b) => b.name);
    $('.hint', stage).textContent = `Hidden at this moment: ${hidden.join(', ').toLowerCase()}.`;
    paint();
    waves(performance.now() / 1000);
  };

  choice($('[data-phase]', stage), 'Moment', [['before', 'Before'], ['live', 'On the day'], ['after', 'After']], phase, (p) => ((phase = p), build()));
  choice($('[data-theme]', stage), 'Look', [['base', 'This year'], ['archive', 'Archive']], theme, (t) => ((theme = t), paint(), waves(performance.now() / 1000)));
  swatches.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]');
    if (!b) return;
    surfaces[picked] = b.dataset.s;
    paint();
    $(`[data-s="${b.dataset.s}"]`, swatches).focus(); // przyciski powstały od nowa
  });
  const pick = (e) => {
    const b = e.target.closest('.block');
    if (!b) return;
    e.preventDefault();
    picked = b.dataset.id;
    paint();
  };
  page.addEventListener('click', pick);
  page.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && pick(e));

  build();
  new ResizeObserver(() => {
    width = page.clientWidth;
    waves(performance.now() / 1000);
  }).observe(page);
  if (still) return;
  let frame = 0;
  const tick = (time) => {
    waves(time / 1000);
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    if (e.isIntersecting) frame = requestAnimationFrame(tick);
  }).observe(page);
}
