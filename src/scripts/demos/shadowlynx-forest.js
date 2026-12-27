/**
 * Zamówienie identyfikatora i obsługa zamówień. Kolejność stanów z aplikacji Forest:
 * akceptacja albo odrzucenie z powodem, poprawka, płatność albo zwolnienie, odbiór.
 * Obraz z dysku nie opuszcza przeglądarki.
 */
import { LYNX_PATH, LYNX_TRANSFORM } from '../../data/lynx.js';
import { $, esc, still } from './kit.js';

const BEST = 1024;
const STEPS = ['Sent', 'Accepted', 'Paid', 'Collected'];

export default function (stage) {
  const me = { nick: 'Lynx', name: '', suiter: true, adult: true, picture: '', warn: '' };
  let state = 'draft'; // draft, sent, rejected, accepted, paid, waived, collected
  let reason = '';
  let url = '';

  stage.innerHTML = `
    <div class="forest"><form class="panel" novalidate><h3>Attendee</h3>
      <label class="file"><span class="btn quiet">Choose a picture</span><input type="file" accept="image/*"></label><p class="hint" data-pic>Best at ${BEST} × ${BEST} pixels, square.</p>
      <label>Nickname<input name="nick" type="text" maxlength="24" value="Lynx" autocomplete="off"></label>
      <label>Full name<input name="name" type="text" maxlength="40" autocomplete="off"></label>
      <label class="switch"><input name="suiter" type="checkbox" checked><span>I’m a fursuiter</span></label>
      <label class="switch"><input name="adult" type="checkbox" checked><span>I’m 18 or older</span></label>
      <p class="error" role="alert"></p><button class="btn" type="submit">Send the order</button></form>
    <div class="tag"><div class="card"><div class="hole"></div><div class="face"></div><strong></strong><span></span></div><ol class="track"></ol></div>
    <div class="panel desk"><h3>Organizer</h3><p aria-live="polite"></p><label data-why hidden>Reason<input type="text" name="why" maxlength="80" autocomplete="off"></label><div class="actions"></div></div></div>`;
  const form = $('form', stage);
  const card = $('.tag .card', stage);
  const desk = $('.desk', stage);
  const error = $('.error', stage);
  const why = $('[data-why]', stage);
  const done = () => ({ draft: 0, rejected: 0, sent: 1, accepted: 2, paid: 3, waived: 3, collected: 4 })[state];

  const badge = () => {
    $('.face', card).innerHTML = me.picture ? `<img src="${me.picture}" alt="Your picture">` : `<svg viewBox="0 0 98 127" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" transform="${LYNX_TRANSFORM}" d="${LYNX_PATH}"/></svg>`;
    $('strong', card).textContent = me.nick.trim() || 'Nickname';
    $('.card > span', stage).textContent = [me.suiter && 'Fursuiter', me.adult && '18+'].filter(Boolean).join(', ');
  };
  const go = (next, move) => {
    state = next;
    error.textContent = '';
    draw();
    if (!still && move) card.animate(move, { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  };
  const STAMP = { scale: [1, 1.05, 1] };
  const SHAKE = { translate: ['0', '-10px', '9px', '-5px', '0'] };

  const draw = () => {
    badge();
    const locked = !['draft', 'rejected'].includes(state);
    [...form.elements].forEach((el) => (el.disabled = locked));
    $('.file', form).classList.toggle('locked', locked);
    $('[type=submit]', form).textContent = state === 'rejected' ? 'Send it again' : locked ? 'Order sent' : 'Send the order';
    if (state === 'rejected') error.textContent = `Sent back: ${reason}`;
    $('.track', stage).innerHTML = STEPS.map((s, i) => `<li class="${i < done() ? 'done' : ''}">${i === 2 && (state === 'waived' || (state === 'collected' && free)) ? 'Fee waived' : s}</li>`).join('');
    const nick = me.nick.trim();
    $('p', desk).textContent = {
      draft: 'No orders yet. Send one from the attendee’s side.',
      sent: `New order from ${nick}. Check the picture and the nickname.`,
      rejected: `${nick} knows what to fix and can send the order again.`,
      accepted: `Accepted. Waiting for ${nick} to pay.`,
      paid: `Paid. Hand the badge over at the event.`,
      waived: `No fee for ${nick}. Hand the badge over at the event.`,
      collected: `${nick} has the badge.`,
    }[state];
    why.hidden = state !== 'sent';
    const box = $('.actions', desk);
    box.replaceChildren();
    const act = (label, fn, quiet) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: `btn${quiet ? ' quiet' : ''}`, textContent: label, onclick: fn });
      box.append(b);
    };
    if (state === 'sent') {
      act('Accept', () => go('accepted', STAMP));
      act('Reject', () => {
        reason = $('input', why).value.trim();
        if (!reason) {
          $('p', desk).textContent = 'Write a reason first, so they know what to change.';
          return $('input', why).focus();
        }
        go('rejected', SHAKE);
      }, true);
    }
    if (state === 'accepted') {
      act('Mark as paid', () => ((free = false), go('paid', STAMP)));
      act('Waive the fee', () => ((free = true), go('waived', STAMP)), true);
    }
    if (state === 'paid' || state === 'waived') act('Mark as collected', () => go('collected', STAMP));
    if (state === 'collected') act('Start again', () => (($('input', why).value = ''), go('draft')), true);
  };
  let free = false;

  form.addEventListener('input', (e) => {
    const { name, type, checked, value } = e.target;
    if (!(name in me)) return;
    me[name] = type === 'checkbox' ? checked : value;
    badge();
  });
  $('[type=file]', form).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const next = URL.createObjectURL(file);
    const img = new Image();
    img.src = next;
    const pic = $('[data-pic]', form);
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(next);
      pic.textContent = 'This file isn’t a picture the browser can open. Try a JPG or a PNG.';
      return;
    }
    if (url) URL.revokeObjectURL(url);
    url = me.picture = next;
    const { naturalWidth: w, naturalHeight: h } = img;
    const notes = [Math.min(w, h) < BEST && 'smaller than recommended, so it may print soft', w !== h && 'not square, so the edges get cropped'].filter(Boolean);
    pic.textContent = `${w} × ${h} pixels${notes.length ? `. It’s ${notes.join(' and ')}.` : '. Good to print.'}`;
    badge();
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const miss = ['nick', 'name'].find((k) => !me[k].trim());
    if (miss) {
      error.textContent = miss === 'nick' ? 'Add the nickname for the badge.' : 'Add your full name.';
      return form.elements[miss].focus();
    }
    go('sent', { translate: ['0 0', '0 -14px', '0 0'] });
  });
  draw();
}
