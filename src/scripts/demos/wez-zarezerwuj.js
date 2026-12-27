/**
 * Rezerwacja biurek i edytor strefy. Zasady z aplikacji: jedna rezerwacja na dzień, kolejka
 * do biurka po kolei zgłoszeń, pierwszeństwo w wybrane dni, siatka i kolizje jak w unit-map.tsx.
 * Biuro i osoby są zmyślone.
 */
import { clamp } from '../util.js';
import { $, $$, choice, svgPoint } from './kit.js';

const COLS = 16;
const ROWS = 8;
const S = 40;
const DAYS = [
  ['Mon', 'open'],
  ['Tue', 'open'],
  ['Wed', 'mine'],
  ['Thu', 'theirs'],
  ['Fri', 'open'],
];
const ABOUT = {
  open: 'Anyone can book.',
  mine: 'You have priority today, so you can claim a desk from someone who doesn’t.',
  theirs: 'Someone else has priority today. You can book, but they may claim your desk.',
};

export default function (stage) {
  // x, y, obrót (0 poziomo, 90 pionowo)
  let desks = [
    [2, 1, 90], [3, 1, 90], [2, 5, 90], [3, 5, 90], [6, 1, 90], [7, 1, 90], [6, 5, 90], [7, 5, 90], [11, 1, 0], [13, 1, 0], [11, 5, 0], [13, 5, 0], [11, 6, 0], [13, 6, 0],
  ].map(([x, y, r], i) => ({ id: `${'ABCD'[i >> 2]}${(i % 4) + 1}`, x, y, r }));
  const book = DAYS.map(() => ({}));
  // [biurko, osoba, kolejka, ma pierwszeństwo]
  const seed = [
    [['A1', 'Marta'], ['A3', 'Olek', ['Zuza']], ['B2', 'Ewa'], ['C1', 'Kuba'], ['C4', 'Nina']],
    [['A2', 'Marta'], ['B1', 'Tomek'], ['B4', 'Ewa'], ['C2', 'Kuba']],
    [['A1', 'Marta'], ['A2', 'Olek'], ['B1', 'Tomek', [], true], ['C1', 'Kuba'], ['C3', 'Nina']],
    [['A4', 'Ewa'], ['B3', 'Tomek', [], true], ['C2', 'Kuba']],
    [['C1', 'Kuba'], ['D1', 'Nina']],
  ];
  seed.forEach((list, d) => list.forEach(([id, who, queue = [], first]) => (book[d][id] = { who, queue: [...queue], first })));
  let day = 0;
  let mode = 'book';
  let chosen = null;
  let note = '';

  stage.innerHTML = `
    <div class="controls"><div data-mode></div><div data-day></div></div>
    <div class="office"><div class="floor"><svg viewBox="-6 -6 ${COLS * S + 12} ${ROWS * S + 12}" role="group" aria-label="Office floor"><defs><pattern id="wz-grid" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><path d="M${S} 0H0V${S}" fill="none" stroke="#1a1e24"/></pattern><pattern id="wz-queue" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="11" height="11" fill="#a78bfa"/><rect width="5.5" height="11" fill="#6d28d9"/></pattern></defs>
      <rect class="gridfill" width="${COLS * S}" height="${ROWS * S}" fill="url(#wz-grid)"/>
      <path class="walls" d="M0 0H${COLS * S}V${ROWS * S}H${10 * S}M${8 * S} ${ROWS * S}H0V0M${9.5 * S} 0V${3 * S}M${9.5 * S} ${5 * S}V${ROWS * S}"/><g class="desks"></g></svg></div>
      <aside><h3></h3><p aria-live="polite"></p><div class="actions"></div></aside></div>`;
  const svg = $('svg', stage);
  const layer = $('.desks', svg);
  const side = $('aside', stage);
  const now = () => book[day];
  const mine = () => Object.keys(now()).find((id) => now()[id]?.who === 'You');
  const cells = (d) => (d.r ? [[d.x, d.y], [d.x, d.y + 1]] : [[d.x, d.y], [d.x + 1, d.y]]);
  const fits = (d) => cells(d).every(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS) && desks.every((o) => o.id === d.id || cells(o).every(([x, y]) => cells(d).every(([a, b]) => a !== x || b !== y)));
  const state = (id) => {
    const r = now()[id];
    return !r ? 'free' : r.who === 'You' ? 'mine' : r.queue.includes('You') ? 'queued' : 'busy';
  };

  const draw = () => {
    svg.classList.toggle('edit', mode === 'edit');
    layer.innerHTML = desks
      .map((d) => {
        const s = mode === 'edit' ? 'free' : state(d.id);
        const r = now()[d.id];
        const w = d.r ? S : 2 * S;
        const h = d.r ? 2 * S : S;
        // krzesło odwraca się od sąsiedniego biurka
        const back = desks.some((o) => o.id !== d.id && cells(o).some(([x, y]) => cells(d).some(([a, b]) => (d.r ? x === a - 1 && y === b : y === b - 1 && x === a))));
        return `<g class="desk ${s}${chosen === d.id ? ' on' : ''}" data-id="${d.id}" transform="translate(${d.x * S} ${d.y * S})" tabindex="0" role="button" aria-label="Desk ${d.id}, ${{ free: 'free', mine: 'yours', queued: 'you’re in the queue', busy: `taken by ${r?.who}` }[s]}">
          <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="7"/><rect class="chair" ${d.r ? `x="${back ? w - 6 : -3}" y="${S - 14}" width="9" height="28"` : `x="${S - 14}" y="${back ? h - 6 : -3}" width="28" height="9"`} rx="4"/>
          <text x="${w / 2}" y="${h / 2 + 5}">${mode === 'book' && r ? (r.who === 'You' ? 'You' : r.who) : d.id}</text></g>`;
      })
      .join('');
    panel();
  };
  const act = (label, fn, quiet) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn${quiet ? ' quiet' : ''}`;
    b.textContent = label;
    b.onclick = () => {
      note = fn() ?? '';
      draw();
      side.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    $('.actions', side).append(b);
  };
  /** Zwolnione biurko dostaje od razu pierwsza osoba z kolejki, która nie ma jeszcze miejsca. */
  const vacate = (id) => {
    const r = now()[id];
    delete now()[id];
    const next = r.queue.find((w) => !Object.values(now()).some((o) => o.who === w));
    if (!next) return null;
    now()[id] = { who: next, queue: r.queue.slice(r.queue.indexOf(next) + 1) };
    if (next === 'You') leaveQueues();
    return next;
  };
  const leaveQueues = () => Object.values(now()).forEach((r) => (r.queue = r.queue.filter((w) => w !== 'You')));

  const panel = () => {
    const h = $('h3', side);
    const p = $('p', side);
    $('.actions', side).replaceChildren();
    const d = desks.find((o) => o.id === chosen);
    if (mode === 'edit') {
      h.textContent = d ? `Desk ${d.id}` : 'Floor editor';
      p.textContent = note || 'Drag a desk. It snaps to the grid and won’t land on another one.';
      if (d)
        act('Turn it', () => {
          const t = { ...d, r: d.r ? 0 : 90 };
          if (!fits(t)) return 'There’s no room to turn it here.';
          Object.assign(d, t);
        }, true);
      act('Add a desk', () => {
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const n = { id: `E${desks.filter((o) => o.id[0] === 'E').length + 1}`, x, y, r: 0 };
            if (!fits(n)) continue;
            desks.push(n);
            chosen = n.id;
            return `Desk ${n.id} is in the first free spot. Drag it where you want it.`;
          }
        return 'The floor is full.';
      }, true);
      return;
    }
    const kind = DAYS[day][1];
    if (!d) {
      h.textContent = 'Pick a desk';
      p.textContent = note || ABOUT[kind];
      return;
    }
    const r = now()[d.id];
    const s = state(d.id);
    const have = mine();
    h.textContent = `Desk ${d.id}`;
    const people = r?.queue.length ? ` In the queue: ${r.queue.join(', ')}.` : '';
    p.textContent = note || { free: 'It’s free.', mine: 'It’s yours for the day.', queued: `${r?.who} has it. You’re number ${(r?.queue.indexOf('You') ?? 0) + 1} in the queue.`, busy: `${r?.who} has it.${people}` }[s];
    if (s === 'free')
      act('Book it', () => {
        if (have) return `You already have desk ${have} that day. Cancel it first.`;
        leaveQueues();
        now()[d.id] = { who: 'You', queue: [] };
        return 'Booked. A confirmation is on its way.';
      });
    if (s === 'mine')
      act('Cancel', () => {
        const next = vacate(d.id);
        return next ? `Cancelled. ${next} was next in the queue and has it now.` : 'Cancelled. The desk is free again.';
      }, true);
    if (s === 'mine' && kind === 'theirs')
      act('Let Tomek claim it', () => {
        const old = Object.keys(now()).find((id) => now()[id].who === 'Tomek');
        if (old) delete now()[old];
        now()[d.id] = { who: 'Tomek', queue: r.queue, first: true };
        return 'Tomek has priority and took the desk. You’d get a message about it.';
      }, true);
    if (s === 'busy') {
      if (kind === 'mine')
        act('Claim it with priority', () => {
          if (r.first) return `${r.who} has priority too, so the desk stays with them.`;
          if (have) return `You already have desk ${have} that day. Cancel it first.`;
          leaveQueues();
          const who = r.who;
          now()[d.id] = { who: 'You', queue: r.queue };
          return `It’s yours. ${who} gets a message.`;
        });
      act('Join the queue', () => {
        if (have) return `You already have desk ${have} that day.`;
        r.queue.push('You');
      }, kind === 'mine');
    }
    if (s === 'queued') {
      act(`Let ${r.who} cancel`, () => {
        const next = vacate(d.id);
        return next === 'You' ? 'You were next, so the desk is yours.' : `${next} was ahead of you and has it now.`;
      });
      act('Leave the queue', () => void (r.queue = r.queue.filter((w) => w !== 'You')), true);
    }
  };

  choice($('[data-mode]', stage), 'View', [['book', 'Book'], ['edit', 'Edit the floor']], mode, (m) => {
    mode = m;
    chosen = null;
    note = '';
    $('[data-day]', stage).hidden = m === 'edit';
    draw();
  });
  choice($('[data-day]', stage), 'Day', DAYS.map(([n, k], i) => [i, `${n}${k === 'open' ? '' : '<i></i>'}`]), day, (d) => {
    day = +d;
    chosen = null;
    note = '';
    draw();
  });

  let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-id]');
    if (!g) return;
    chosen = g.dataset.id;
    note = '';
    draw();
    if (mode !== 'edit') return;
    e.preventDefault();
    const d = desks.find((o) => o.id === chosen);
    const [x, y] = svgPoint(svg, e);
    drag = { d, dx: x - d.x * S, dy: y - d.y * S, el: $(`[data-id="${d.id}"]`, layer), to: d };
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = svgPoint(svg, e);
    const { d } = drag;
    drag.to = { ...d, x: clamp(Math.round((x - drag.dx) / S), 0, COLS - (d.r ? 1 : 2)), y: clamp(Math.round((y - drag.dy) / S), 0, ROWS - (d.r ? 2 : 1)) };
    drag.el.setAttribute('transform', `translate(${drag.to.x * S} ${drag.to.y * S})`);
    drag.el.classList.toggle('clash', !fits(drag.to));
  });
  const drop = () => {
    if (!drag) return;
    const ok = fits(drag.to);
    if (ok) Object.assign(drag.d, { x: drag.to.x, y: drag.to.y });
    note = ok ? '' : 'Another desk is there, so it went back.';
    drag = null;
    draw();
  };
  svg.addEventListener('pointerup', drop);
  svg.addEventListener('pointercancel', drop);
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-id]');
    if (!g) return;
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!move && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    chosen = g.dataset.id;
    note = '';
    if (move && mode === 'edit') {
      const d = desks.find((o) => o.id === chosen);
      const t = { ...d, x: d.x + move[0], y: d.y + move[1] };
      if (fits(t)) Object.assign(d, t);
      else note = 'It can’t go there.';
    }
    draw();
    $(`[data-id="${chosen}"]`, layer).focus();
  });
  draw();
}
