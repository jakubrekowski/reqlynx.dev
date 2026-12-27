/** Strona składana z bloków. Lista bloków z src/collections/Pages (railops.org), treść skrócona. */
import { clamp } from '../util.js';
import { $, $$, choice, esc, flip } from './kit.js';

const line = (w) => `<i style="width:${w}%"></i>`;
const BLOCKS = {
  hero: ['Hero', null],
  mission: ['Mission overview', () => `<div class="cols">${[1, 2, 3].map(() => `<div class="card">${line(60)}${line(90)}${line(75)}</div>`).join('')}</div>`],
  projects: ['Featured projects', () => `<div class="cols">${[62, 80, 98].map((x) => `<div class="shot" style="background-position:${x}% 45%"></div>`).join('')}</div>`],
  posts: ['Blog posts', () => `<div class="cols two">${[1, 2].map(() => `<div class="post"><div class="shot"></div><div>${line(80)}${line(95)}${line(50)}</div></div>`).join('')}</div>`],
  partners: ['Partners showcase', () => `<div class="cols five">${[1, 2, 3, 4, 5].map(() => '<b></b>').join('')}</div>`],
  cta: ['Call to action', () => `<div class="band">${line(40)}<em></em></div>`],
  newsletter: ['Newsletter', () => `<div class="mail"><u></u><em></em></div>`],
  contact: ['Contact form', () => `<div class="mail tall"><u></u><u></u><em></em></div>`],
};

export default function (stage) {
  let order = ['hero', 'mission', 'projects', 'posts', 'partners', 'cta', 'newsletter', 'contact'];
  const off = new Set(['partners', 'contact', 'cta']);
  const head = { pl: 'Otwieramy europejskie tory', en: 'Opening up Europe’s railways' };
  let lang = 'pl';
  let last = 'hero';

  stage.innerHTML = `
    <div class="editor"><div class="panel"><div data-lang></div><label>Headline<input type="text" name="head" maxlength="60"></label>
      <ol class="blocks" aria-label="Blocks on the page"></ol><p class="hint" aria-live="polite">Drag a block by its handle, or focus the handle and press the up and down arrows.</p></div>
      <div class="site"><div class="page"></div></div></div>`;
  const list = $('.blocks', stage);
  const page = $('.page', stage);
  const say = $('.hint', stage);

  const rows = () => {
    list.innerHTML = order
      .map((id) => `<li data-key="${id}" class="${off.has(id) ? 'off' : ''}"><button type="button" class="grip" data-grip="${id}" aria-label="Move ${BLOCKS[id][0]}"><svg viewBox="0 0 12 18" aria-hidden="true"><path d="M2 3h8M2 9h8M2 15h8"/></svg></button><span>${BLOCKS[id][0]}</span><button type="button" class="eye" data-eye="${id}" aria-pressed="${!off.has(id)}" aria-label="Show ${BLOCKS[id][0]}"></button></li>`)
      .join('');
  };
  const paint = () => {
    page.innerHTML = order
      .filter((id) => !off.has(id))
      .map((id) => `<section class="b-${id}${id === last ? ' last' : ''}" data-key="${id}">${id === 'hero' ? `<div class="art"></div><h4 lang="${lang}">${esc(head[lang].trim() || head.pl)}</h4><em></em>` : BLOCKS[id][1]()}</section>`)
      .join('') || '<p class="none">Nothing is switched on, so the page is empty.</p>';
  };
  const refresh = () => {
    flip(page, 'section', paint);
    // podgląd dojeżdża do bloku, który właśnie zmieniono
    const el = $(`[data-key="${last}"]`, page);
    const view = page.parentElement;
    if (el) view.scrollTo({ top: el.offsetTop - (view.clientHeight - el.offsetHeight) / 2, behavior: 'smooth' });
  };
  const move = (id, to) => {
    const from = order.indexOf(id);
    if (to === from || to < 0 || to >= order.length) return false;
    order.splice(from, 1);
    order.splice(to, 0, id);
    last = id;
    flip(list, 'li', rows);
    refresh();
    say.textContent = `${BLOCKS[id][0]} is number ${to + 1} of ${order.length}.`;
    return true;
  };

  let held = null;
  list.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-grip]');
    if (!g) return;
    e.preventDefault();
    g.focus();
    held = g.dataset.grip;
    list.setPointerCapture(e.pointerId);
    $(`[data-key="${held}"]`, list).classList.add('held');
  });
  list.addEventListener('pointermove', (e) => {
    if (!held) return;
    const box = list.getBoundingClientRect();
    if (move(held, clamp(Math.floor(((e.clientY - box.top) / box.height) * order.length), 0, order.length - 1))) $(`[data-key="${held}"]`, list).classList.add('held');
  });
  const drop = () => {
    if (!held) return;
    $(`[data-key="${held}"]`, list).classList.remove('held');
    $(`[data-grip="${held}"]`, list).focus({ preventScroll: true });
    held = null;
  };
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);
  list.addEventListener('keydown', (e) => {
    const id = e.target.dataset.grip;
    const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!id || !by) return;
    e.preventDefault();
    move(id, order.indexOf(id) + by);
    $(`[data-grip="${id}"]`, list).focus({ preventScroll: true });
  });
  list.addEventListener('click', (e) => {
    const id = e.target.closest('[data-eye]')?.dataset.eye;
    if (!id) return;
    off.has(id) ? off.delete(id) : off.add(id);
    last = id;
    rows();
    refresh();
    say.textContent = `${BLOCKS[id][0]} is ${off.has(id) ? 'hidden' : 'on the page'}.`;
    $(`[data-eye="${id}"]`, list).focus({ preventScroll: true });
  });
  const input = $('[name=head]', stage);
  input.oninput = () => {
    head[lang] = input.value;
    last = 'hero';
    paint();
    page.parentElement.scrollTo({ top: 0 });
  };
  choice($('[data-lang]', stage), 'Language', [['pl', 'Polish'], ['en', 'English']], lang, (l) => {
    lang = l;
    input.value = head[l];
    paint();
  });
  input.value = head[lang];
  rows();
  paint();
}
