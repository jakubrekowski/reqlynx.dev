/** Recepcja: z imienia gościa powstaje na żywo prawdziwa wlepa, a formularz otwiera gotowego maila. */
import { cutSticker } from './vinyl.js';
import { $ } from './util.js';

const form = $('.desk form');
const { name, topic } = form.elements;
const FONT = '"Unbounded"';
const WIDTH = 440;

const measure = document.createElement('canvas').getContext('2d');
const widthOf = (text, size) => {
  measure.font = `800 ${size}px ${FONT}`;
  return measure.measureText(text).width;
};

/** Dzieli imię na jedną lub dwie linie, tak żeby litery były jak największe. */
const fitName = (text) => {
  const words = text.split(/\s+/);
  const options = [[text], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])];
  return options
    .map((lines) => ({
      lines,
      size: Math.min(lines.length > 1 ? 104 : 150, ...lines.map((line) => (WIDTH / Math.max(1, widthOf(line, 100))) * 100)),
    }))
    .reduce((a, b) => (b.size > a.size * 1.15 ? b : a));
};

/** Limonkowy winyl wycięty po literach, pod spodem tabliczka z tematem. */
export const cutName = (scale) => {
  const who = name.value.trim() || 'Your name';
  const what = topic.value.trim() || (name.value.trim() ? 'Here to see Jakub' : 'Type it in and I’ll cut a sticker');
  const { lines, size } = fitName(who);
  const nameWidth = Math.max(...lines.map((line) => widthOf(line, size)));
  const whatSize = Math.min(22, (WIDTH - 40) / (widthOf(what, 100) / 100));
  const plateWidth = widthOf(what, whatSize) + 40;
  const w = Math.max(nameWidth, plateWidth);
  const nameHeight = size * (0.8 + (lines.length - 1) * 0.98);
  const h = nameHeight + size * 0.24 + 52;

  return cutSticker(w, h, scale, (ctx) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07080a';
    ctx.font = `800 ${size}px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, w / 2, size * (0.77 + i * 0.98)));
    ctx.beginPath();
    ctx.roundRect((w - plateWidth) / 2, h - 50, plateWidth, 48, 12);
    ctx.fill();
    ctx.fillStyle = '#b1d600';
    ctx.font = `800 ${whatSize}px ${FONT}`;
    ctx.fillText(what, w / 2, h - 26 + whatSize * 0.36);
  }, 18, 34, [177, 214, 0]);
};

let changed = () => {};
let waiting = false;
/** fn jest wołane najwyżej raz na klatkę, gdy zmieni się treść formularza. */
export const onName = (fn) => (changed = fn);
form.addEventListener('input', () => {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => {
    waiting = false;
    changed();
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const subject = encodeURIComponent(topic.value || 'A new project');
  const body = encodeURIComponent(name.value ? `Hi Jakub, this is ${name.value}.` : 'Hi Jakub,');
  location.href = `mailto:${form.dataset.mail}?subject=${subject}&body=${body}`;
});
