/** Plan miejsc. Reguła sąsiadów jak w src/lib/seating/neighbours.ts sklepu, z relacją BAY. */
import coach from '../../data/coach.json';
import { $, $$, choice } from './kit.js';

const TAKEN = new Set(['12', '14', '22', '23', '27', '31', '34', '37', '38', '45', '46', '52', '55', '56', '57', '61', '62', '65', '68', '74', '76', '77', '83']);
const HOLD = 20 * 60;

/** Miejsca obok siebie albo naprzeciw tworzą jeden kąt. Dalej niż przejście nikt nie sąsiaduje. */
function neighbours(places) {
  const cx = (p) => p.x + p.w / 2;
  const cy = (p) => p.y + p.h / 2;
  const links = new Map(places.map((p) => [p.id, new Set()]));
  for (const a of places)
    for (const b of places) {
      if (a.id >= b.id) continue;
      const row = a.o === b.o && Math.abs(cx(a) - cx(b)) < 5 && Math.abs(cy(a) - cy(b)) - a.h <= 0.2 * a.h;
      const [l, r] = cx(a) < cx(b) ? [a, b] : [b, a];
      const facing = l.o === 0 && r.o === 180 && Math.abs(cy(a) - cy(b)) < 5 && cx(r) - cx(l) - l.w <= 2 * l.w;
      if (row || facing) (links.get(a.id).add(b.id), links.get(b.id).add(a.id));
    }
  // wszystko połączone łańcuchem to jeden kąt i każdy sąsiaduje z każdym
  return new Map(
    places.map((p) => {
      const seen = new Set([p.id]);
      const queue = [p.id];
      while (queue.length) for (const n of links.get(queue.pop())) if (!seen.has(n)) (seen.add(n), queue.push(n));
      seen.delete(p.id);
      return [p.id, seen];
    }),
  );
}

const colour = { WALL_END_TO_END: '#3a424c', COACH_PASSAGE: '#3a424c', COMPARTMENT_WALL: '#3a424c', ENTRY_EXIT: '#b7dd79', LUGGAGE_AREA: '#171b21' };

export default function (stage) {
  const places = coach.places.map(([id, x, y, w, h, o]) => ({ id, x, y, w, h, o }));
  const near = neighbours(places);
  let party = 4;
  let together = true;
  let chosen = [];
  let left = 0;
  let timer = 0;

  stage.innerHTML = `
    <div class="controls"><div class="field"><span>Passengers</span><div data-party></div></div><label class="switch"><input type="checkbox" checked><span>Keep the party together</span></label></div>
    <div class="deck" tabindex="0" role="group" aria-label="Seat plan"><svg viewBox="-1 -1 316 56">
      <rect x="0" y="0" width="314" height="54" fill="#0c0f13"/>
      ${coach.elements.map(([code, x, y, w, h]) => (code.startsWith('WINDOW') ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#7fa6b5"/>` : code === 'SECOND_CLASS_AREA' ? `<text x="${x + w / 2}" y="${y + 6.6}" class="class">2</text>` : code === 'TOILET_AREA' ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" class="wc"/><text x="${x + w / 2}" y="${y + 12}" class="class">WC</text>` : code === 'COMPARTMENT_PASSAGE' ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0c0f13"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colour[code] ?? 'none'}"/>`)).join('')}
      ${places.map((p) => `<g class="seat" data-seat="${p.id}" role="button" tabindex="-1"><rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="1.4"/><rect class="back" x="${p.o ? p.x + p.w - 1.6 : p.x}" y="${p.y}" width="1.6" height="${p.h}" rx=".8"/><text x="${p.x + p.w / 2 + (p.o ? -0.8 : 0.8)}" y="${p.y + 6.5}">${p.id}</text></g>`).join('')}
    </svg></div>
    <div class="outcome"><p aria-live="polite"></p><button class="btn" type="button" disabled>Go to payment</button></div>`;

  const say = $('.outcome p', stage);
  const pay = $('.outcome button', stage);
  const seat = (id) => $(`[data-seat="${id}"]`, stage);
  const free = (id) => !TAKEN.has(id);
  /** Zbiór miejsc obok wybranych albo null, gdy można wziąć dowolne. */
  const allowed = () => {
    if (!together || !chosen.length) return null;
    const next = new Set(chosen.flatMap((c) => [...near.get(c)]).filter((n) => free(n) && !chosen.includes(n)));
    return next.size ? next : null;
  };
  const clock = () => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  const show = (message) => {
    const next = allowed();
    const full = chosen.length >= party;
    places.forEach((p) => {
      const el = seat(p.id);
      const mine = chosen.includes(p.id);
      const open = free(p.id) && !left && (mine || (!full && (!next || next.has(p.id))));
      el.setAttribute('class', `seat ${mine ? (left ? 'held' : 'mine') : free(p.id) ? (open ? 'free' : 'off') : 'taken'}`);
      el.setAttribute('tabindex', open ? 0 : -1);
      el.setAttribute('aria-disabled', !open);
      el.setAttribute('aria-pressed', mine);
      el.setAttribute('aria-label', `Seat ${p.id}${mine ? ', yours' : free(p.id) ? '' : ', taken'}`);
    });
    pay.disabled = !full;
    pay.textContent = left ? 'Change seats' : 'Go to payment';
    const rest = party - chosen.length;
    say.textContent =
      message ??
      (left
        ? `Seats ${chosen.join(', ')} are held for ${clock()} while you pay.`
        : full
          ? `Seats ${chosen.join(', ')}. ${party === 1 ? 'Ready.' : 'Everyone has one.'}`
          : !chosen.length
            ? 'Pick the first seat.'
            : next
              ? `Seat ${chosen.join(', ')}. ${rest} more to go, beside the ones you have.`
              : together
                ? `Seat ${chosen.join(', ')}. Nothing beside you is free any more, so the next seat can be anywhere.`
                : `Seat ${chosen.join(', ')}. ${rest} more to go.`);
  };
  const pick = (el) => {
    if (!el || left) return;
    const id = el.dataset.seat;
    if (chosen.includes(id)) chosen = chosen.filter((c) => c !== id);
    else if (!free(id)) return show(`Seat ${id} is taken.`);
    else if (chosen.length >= party) return show(`You have all ${party}. Click one of yours to give it back.`);
    else {
      const next = allowed();
      if (next && !next.has(id)) return show(`Seat ${id} is free, but there’s still room beside you.`);
      chosen.push(id);
    }
    show();
  };

  // przewijanie wagonu palcem albo myszą nie może wybrać miejsca
  const deck = $('.deck', stage);
  let from = null;
  deck.addEventListener('pointerdown', (e) => (from = [e.clientX, deck.scrollLeft, e.pointerType === 'mouse']));
  addEventListener('pointermove', (e) => from?.[2] && (deck.scrollLeft = from[1] - (e.clientX - from[0])));
  addEventListener('pointerup', () => setTimeout(() => (from = null)));
  deck.addEventListener('click', (e) => (!from || Math.abs(e.clientX - from[0]) < 10) && pick(e.target.closest('[data-seat]')));
  deck.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (!e.target.dataset?.seat) return;
    e.preventDefault();
    pick(e.target);
  });
  choice($('[data-party]', stage), 'Passengers', [1, 2, 3, 4, 5, 6].map((n) => [n, n]), party, (n) => {
    party = +n;
    chosen = chosen.slice(0, party);
    release();
  });
  $('.switch input', stage).onchange = (e) => {
    together = e.target.checked;
    chosen = [];
    release();
  };
  const release = () => {
    clearInterval(timer);
    left = 0;
    show();
  };
  pay.onclick = () => {
    if (left) return release();
    left = HOLD;
    timer = setInterval(() => (--left ? show() : release()), 1000);
    show();
  };
  show();
  // na telefonie zaczynamy od miejsc, nie od pustego wejścia
  if (deck.scrollWidth > deck.clientWidth) deck.scrollLeft = deck.scrollWidth * 0.1;
}
