/** Wspólne klocki dem. */
import { $, $$, still } from '../util.js';

export const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Przełącznik z kilku przycisków. Zwraca funkcję ustawiającą wybór z zewnątrz. */
export const choice = (el, label, options, value, onPick) => {
  el.classList.add('seg');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', label);
  el.innerHTML = options.map(([id, text]) => `<button type="button" data-id="${id}">${text}</button>`).join('');
  const set = (id) => $$('button', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === String(id)));
  set(value);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    set(b.dataset.id);
    onPick(b.dataset.id);
  });
  return set;
};

/** Przestawia elementy płynnie: change() zmienia DOM, a stare pozycje zamieniają się w ruch. */
export const flip = (root, selector, change) => {
  const before = new Map($$(selector, root).map((el) => [el.dataset.key, el.getBoundingClientRect()]));
  change();
  if (still) return;
  $$(selector, root).forEach((el) => {
    const a = before.get(el.dataset.key);
    const b = el.getBoundingClientRect();
    if (!a) return el.animate({ opacity: [0, 1], scale: [0.8, 1] }, { duration: 300, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) < 1) return;
    el.animate({ transformOrigin: ['0 0', '0 0'], transform: [`translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, 'none'] }, { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  });
};

/** Przeciąganie wskaźnikiem w układzie współrzędnych SVG. */
export const svgPoint = (svg, e) => {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return [p.x, p.y];
};
export { $, $$, still };
