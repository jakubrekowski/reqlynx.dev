/**
 * Kalendarz rezerwacji. Zachowanie jak w calendar-view.tsx i event-form.tsx: tydzień od
 * poniedziałku, trzy wpisy na dzień, koniec później niż początek. Wydarzenia są zmyślone.
 */
import { $, choice, esc } from './kit.js';

const STATUS = [['confirmed', 'Confirmed'], ['tentative', 'Tentative'], ['cancelled', 'Cancelled']];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const long = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function (stage) {
  const today = new Date();
  let month = new Date(today.getFullYear(), today.getMonth(), 1);
  const on = (day) => iso(new Date(today.getFullYear(), today.getMonth(), day));
  let count = 0;
  const event = (name, client, start, end, status) => ({ id: ++count, name, client, start, end, status });
  let events = [
    event('Garden wedding', 'Nowak family', `${on(6)}T15:00`, `${on(7)}T02:00`, 'confirmed'),
    event('Sales workshop', 'Birch & Co', `${on(12)}T09:00`, `${on(13)}T16:00`, 'confirmed'),
    event('Photo session', 'Lena W.', `${on(12)}T10:00`, `${on(12)}T13:00`, 'tentative'),
    event('Wine tasting', 'Old Cellar', `${on(12)}T18:00`, `${on(12)}T21:00`, 'confirmed'),
    event('Birthday dinner', 'Piotr S.', `${on(12)}T19:00`, `${on(12)}T23:00`, 'cancelled'),
    event('Yoga retreat', 'Slow Studio', `${on(20)}T12:00`, `${on(22)}T14:00`, 'tentative'),
    event('Christening lunch', 'Zieliński family', `${on(25)}T13:00`, `${on(25)}T18:00`, 'confirmed'),
  ];
  let edited = null; // wydarzenie w formularzu
  let status = 'confirmed';

  stage.innerHTML = `
    <div class="controls month"><h3 aria-live="polite"></h3><div class="seg"><button type="button" data-go="-1">Previous</button><button type="button" data-go="0">Today</button><button type="button" data-go="1">Next</button></div></div>
    <div class="booking"><div class="cal"><div class="week">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<span>${d}</span>`).join('')}</div><div class="days"></div></div>
    <form class="panel" novalidate><h3></h3>
      <label>Event<input name="name" type="text" maxlength="40" autocomplete="off"></label>
      <label>Client<input name="client" type="text" maxlength="40" autocomplete="off"></label>
      <label>Starts<input name="start" type="datetime-local"></label>
      <label>Ends<input name="end" type="datetime-local"></label>
      <div data-status></div><p class="error" role="alert"></p>
      <div class="actions"><button class="btn" type="submit">Save</button><button class="btn quiet" type="button" data-delete>Delete</button></div></form></div>`;
  const days = $('.days', stage);
  const form = $('form', stage);
  const error = $('.error', stage);
  const setStatus = choice($('[data-status]', stage), 'Status', STATUS, status, (s) => (status = s));
  const inDay = (day) => events.filter((e) => e.start.slice(0, 10) <= day && e.end.slice(0, 10) >= day).sort((a, b) => a.start.localeCompare(b.start));

  const draw = () => {
    $('.month h3', stage).textContent = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const first = new Date(month);
    first.setDate(1 - ((month.getDay() + 6) % 7));
    const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells = Math.ceil((((month.getDay() + 6) % 7) + length) / 7) * 7;
    let html = '';
    for (let i = 0; i < cells; i++) {
      const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
      const day = iso(d);
      const list = inDay(day);
      html += `<div class="day${d.getMonth() === month.getMonth() ? '' : ' out'}${day === iso(today) ? ' today' : ''}" data-day="${day}"><button type="button" class="num" aria-label="Add a booking on ${long(day)}">${d.getDate()}</button>${list
        .slice(0, 3)
        .map((e) => `<button type="button" class="ev ${e.status}${edited?.id === e.id ? ' on' : ''}" data-ev="${e.id}" aria-label="${esc(e.name)}, ${e.status}"><span>${esc(e.name)}</span></button>`)
        .join('')}${list.length > 3 ? `<i>+${list.length - 3} more</i>` : ''}</div>`;
    }
    days.innerHTML = html;
  };
  const open = (e) => {
    edited = e;
    status = e.status;
    setStatus(status);
    error.textContent = '';
    $('h3', form).textContent = e.id ? 'Edit booking' : long(e.start.slice(0, 10));
    $('[data-delete]', form).hidden = !e.id;
    for (const k of ['name', 'client', 'start', 'end']) form.elements[k].value = e[k];
    draw();
  };
  const blank = (day) => open({ name: '', client: '', start: `${day}T10:00`, end: `${day}T18:00`, status: 'confirmed' });

  days.addEventListener('click', (e) => {
    const ev = e.target.closest('[data-ev]');
    const day = e.target.closest('[data-day]')?.dataset.day;
    if (ev) return open(events.find((o) => o.id === +ev.dataset.ev));
    if (!day) return;
    blank(day);
    form.elements.name.focus({ preventScroll: innerWidth > 820 });
  });
  $('.month', stage).addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (!go) return;
    month = +go ? new Date(month.getFullYear(), month.getMonth() + +go, 1) : new Date(today.getFullYear(), today.getMonth(), 1);
    draw();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    const wrong = !v.name.trim() ? ['name', 'Give the event a name.'] : !v.start ? ['start', 'Set when it starts.'] : !v.end || v.end <= v.start ? ['end', 'End must be later than start.'] : null;
    if (wrong) {
      error.textContent = wrong[1];
      return form.elements[wrong[0]].focus();
    }
    const saved = { ...edited, ...v, name: v.name.trim(), status, id: edited.id ?? ++count };
    events = [...events.filter((o) => o.id !== saved.id), saved];
    const [y, m] = v.start.split('-');
    month = new Date(+y, m - 1, 1);
    open(saved);
    days.querySelector(`[data-ev="${saved.id}"]`)?.animate?.({ scale: [0.7, 1] }, { duration: 250, easing: 'ease-out' });
  });
  $('[data-delete]', form).onclick = () => {
    const day = edited.start.slice(0, 10);
    events = events.filter((o) => o.id !== edited.id);
    blank(day);
  };
  open(events[0]);
}
