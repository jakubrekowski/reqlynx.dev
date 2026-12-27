/** Kalkulator wody i progi upału ze strony dla organizatorów Safe Fursuiting. */
import { $ } from './kit.js';

const BOTTLES_PER_PERSON_HOUR = 0.4; // 0,2 l na osobę na godzinę, w butelkach po 0,5 l
const BANDS = [
  { from: 0, bg: '#5cc8ff', says: 'Below the warning scale', title: 'Go ahead', text: 'Break at least every 45 minutes.' },
  { from: 27, bg: '#ffd23e', says: 'Fatigue possible', title: 'Shorten the route', text: 'Break every 20–30 minutes and stop in the shade.' },
  { from: 32, bg: '#ff9e1b', says: 'Heat exhaustion and heat stroke possible', title: 'Keep the route short', text: 'Break every 15–20 minutes, or move into a cool hall.' },
  { from: 39, bg: '#e10600', ink: '#fff', says: 'Heat stroke possible to highly likely', title: 'Cancel', text: 'No walk today.' },
];
const STEPS = [1, 2, 5, 10, 20, 50, 100];
const MOST = 100; // tyle butelek mieści się na rysunku
const num = new Intl.NumberFormat('en');

export default function (stage) {
  const range = (name, label, min, max, step, value) =>
    `<label class="field"><span>${label} <output data-for="${name}"></output></span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  stage.innerHTML = `
    <div class="editor"><div class="panel">
      ${range('people', 'Everyone taking part', 50, 3000, 50, 500)}
      ${range('hours', 'Duration', 0.5, 8, 0.5, 2)}
      ${range('heat', 'Heat index', 20, 45, 1, 24)}
      <p class="hint">The heat index is what the air feels like in the shade. Full sun adds up to 8 °C, and fur adds more.</p>
    </div>
    <div class="water">
      <div class="sum"><p><b data-litres></b> litres</p><p data-bottles></p></div>
      <div class="crate" aria-hidden="true"></div>
      <div class="verdict" aria-live="polite"><h3></h3><p></p><small></small></div>
    </div></div>`;
  const water = $('.water', stage);
  const crate = $('.crate', stage);
  const value = (name) => Number($(`[name=${name}]`, stage).value);
  let band;

  const draw = () => {
    const [people, hours, heat] = ['people', 'hours', 'heat'].map(value);
    const bottles = Math.ceil(Number((people * hours * BOTTLES_PER_PERSON_HOUR).toFixed(6)));
    const each = STEPS.find((n) => bottles / n <= MOST) ?? STEPS.at(-1);
    const out = { people: num.format(people), hours: `${hours} h`, heat: `${heat} °C` };
    for (const name in out) {
      $(`[data-for=${name}]`, stage).textContent = out[name];
      $(`[name=${name}]`, stage).setAttribute('aria-valuetext', out[name]);
    }
    $('[data-litres]', stage).textContent = num.format(Math.ceil(bottles / 2));
    $('[data-bottles]', stage).textContent = `or ${num.format(bottles)} half-litre bottles${each > 1 ? `. Each one below stands for ${each}.` : ''}`;
    const count = Math.ceil(bottles / each);
    while (crate.childElementCount > count) crate.lastElementChild.remove();
    while (crate.childElementCount < count) crate.append(document.createElement('i'));

    const next = BANDS.findLast((b) => heat >= b.from);
    if (next === band) return;
    band = next;
    water.style.background = band.bg;
    water.style.color = band.ink ?? '#000';
    $('h3', water).textContent = band.title;
    $('.verdict p', water).textContent = band.text;
    $('.verdict small', water).textContent = `US National Weather Service: ${band.says.toLowerCase()}. The advice above is the guide’s own.`;
  };
  stage.addEventListener('input', draw);
  draw();
}
