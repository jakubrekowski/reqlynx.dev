/** Blok „obraz i tekst” z edytora Warszawskiego Fursuitwalka. Palety z colorPalette aplikacji. */
import { $, choice, esc } from './kit.js';

const INK = '#1d263b';
const go = (a, b) => `linear-gradient(to bottom right, ${a}, ${b})`;
const PALETTES = {
  'Red to orange': [go('#ff613b', '#ff8c3f')],
  'Yellow to orange': [go('#eab308', '#f97316')],
  'Red to pink': [go('#ef4444', '#ec4899')],
  'Purple to pink': [go('#a44eff', '#ff70dc')],
  'Purple to indigo': [go('#6e41e6', '#5535b2')],
  'Blue to cyan': [go('#478aff', '#41c0ff')],
  'Cyan to blue': [go('#41d3ff', '#3d99ff')],
  Blue: ['#3d78ff'],
  Cyan: ['#47dfff', INK],
  Orange: ['#ffb72b', INK],
  Yellow: ['#ffd72b', INK],
  Green: ['#54c75d'],
  Dark: [INK],
};
const PAW = '<ellipse cx="50" cy="66" rx="23" ry="19"/><ellipse cx="17" cy="44" rx="9.5" ry="13" transform="rotate(-22 17 44)"/><ellipse cx="38" cy="25" rx="10" ry="15" transform="rotate(-7 38 25)"/><ellipse cx="62" cy="25" rx="10" ry="15" transform="rotate(7 62 25)"/><ellipse cx="83" cy="44" rx="9.5" ry="13" transform="rotate(22 83 44)"/>';

export default function (stage) {
  const text = {
    pl: { title: 'Zostań helperem', body: 'Pomóż nam przy trasie, przebieralni i identyfikatorach.', button: 'Zgłoś się' },
    en: { title: 'Become a helper', body: '', button: 'Sign up' },
  };
  let lang = 'pl';
  let side = 'left';
  const pick = { section: 'Red to orange', image: 'Yellow' };

  const swatches = (which, label) =>
    `<div class="field"><span>${label} <output data-name="${which}"></output></span><div class="swatches" role="group" aria-label="${label}" data-which="${which}">${Object.entries(PALETTES).map(([n, [bg]]) => `<button type="button" data-p="${n}" aria-label="${n}" title="${n}" style="background:${bg}"></button>`).join('')}</div></div>`;
  stage.innerHTML = `
    <div class="editor"><div class="panel">
      <div data-lang></div>
      <label>Title<input type="text" name="title" maxlength="40"></label>
      <label>Text<textarea name="body" rows="3" maxlength="160"></textarea></label>
      <label>Button<input type="text" name="button" maxlength="24"></label>
      ${swatches('section', 'Section')}${swatches('image', 'Behind the picture')}
      <div data-side></div><p class="hint" aria-live="polite"></p></div>
    <div class="wfw"><div class="pic"><svg viewBox="0 0 100 100" aria-hidden="true">${PAW}</svg></div><div class="copy"></div></div></div>`;
  const out = $('.wfw', stage);
  const draw = () => {
    // puste pole po angielsku bierze treść polską, tak jak w CMS
    const get = (k) => text[lang][k].trim() || text.pl[k];
    const [bg, ink = '#fff'] = PALETTES[pick.section];
    out.style.background = bg;
    out.style.color = ink;
    out.classList.toggle('right', side === 'right');
    out.lang = lang;
    const [picBg, picInk = '#fff'] = PALETTES[pick.image];
    $('.pic', out).style.background = picBg;
    $('.pic', out).style.color = picInk;
    $('.copy', out).innerHTML = `<h4>${esc(get('title'))}</h4><p>${esc(get('body'))}</p>${get('button') ? `<span class="cta">${esc(get('button'))}</span>` : ''}`;
    const empty = ['title', 'body', 'button'].filter((k) => !text.en[k].trim());
    $('.hint', stage).textContent = lang === 'en' && empty.length ? `Not translated yet: ${empty.map((k) => ({ title: 'title', body: 'text', button: 'button' })[k]).join(', ')}. Visitors get the Polish one until it is.` : '';
    stage.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', pick[b.parentElement.dataset.which] === b.dataset.p));
    for (const w in pick) $(`[data-name="${w}"]`, stage).textContent = pick[w];
  };
  const fill = () => ['title', 'body', 'button'].forEach((k) => ($(`[name=${k}]`, stage).value = text[lang][k]));
  choice($('[data-lang]', stage), 'Language', [['pl', 'Polish'], ['en', 'English']], lang, (l) => ((lang = l), fill(), draw()));
  choice($('[data-side]', stage), 'Picture', [['left', 'Picture left'], ['right', 'Picture right']], side, (s) => ((side = s), draw()));
  stage.addEventListener('input', (e) => {
    if (!e.target.name) return;
    text[lang][e.target.name] = e.target.value;
    draw();
  });
  stage.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    pick[b.parentElement.dataset.which] = b.dataset.p;
    draw();
  });
  fill();
  draw();
}
