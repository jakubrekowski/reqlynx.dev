/**
 * Demo na stronie Notatype. Zasady przepisane z kodu aplikacji: ocena czasu i punkty
 * z engine/timed.ts, opis pomyłki z course/run.ts, klawisze komputera z lib/input.ts.
 */
import { $, $$, clamp, lerp, onFrame, still } from './util.js';
import { click, load, noteOff, noteOn, unlock } from './piano.js';
import { choice } from './demos/kit.js';

const small = innerWidth <= 820;
const music = JSON.parse($('#music').textContent);
const NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);
const nameOf = (midi) => NAMES[midi % 12];

/** Linia lub pole na pięciolinii, licząc od C. Czarne klawisze zapisujemy z krzyżykiem. */
const line = (midi) => Math.floor(midi / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][midi % 12];
/** O ile linii i pól pomyłka leży od nuty. */
const slipSteps = (target, midi) => {
  const white = target.midi - target.alter;
  return line(isBlack(midi) && Math.abs(midi - white) === 1 ? white : midi) - line(white);
};
const describe = (target, midi) => {
  const steps = slipSteps(target, midi);
  const far = Math.abs(steps);
  const high = steps ? steps > 0 : midi > target.midi;
  return `That was ${nameOf(midi)}, ${steps ? `${far} ${far === 1 ? 'note' : 'notes'}` : 'a half step'} too ${high ? 'high' : 'low'}`;
};

/* ---------- nuty ---------- */
class Score {
  constructor(el, beat = 1) {
    const data = music[el.dataset.score];
    this.el = el;
    this.end = data.end * beat;
    this.steps = data.steps.map((s) => ({ ...s, ms: s.ms * beat }));
  }
  note(id) {
    return this.el.querySelector(`#${id}`);
  }
  box(id) {
    return $('.notehead', this.note(id)).getBoundingClientRect();
  }
  mark(id, mark) {
    if (mark) this.note(id).dataset.mark = mark;
    else delete this.note(id).dataset.mark;
  }
  hide(id, hidden) {
    const el = this.note(id);
    el.toggleAttribute('data-hidden', hidden);
    // linie dodane rysują się poza nutą i zdradziłyby jej miejsce
    const r = this.box(id);
    const middle = r.left + r.width / 2;
    $$('.ledgerLines path', el.closest('.staff')).forEach((p) => {
      const q = p.getBoundingClientRect();
      if (q.left <= middle && q.right >= middle) p.toggleAttribute('data-hidden', hidden);
    });
  }
  /** Czerwona nuta tam, gdzie naprawdę trafił palec. */
  ghost(id, steps = 0) {
    $('.ghost', this.el)?.remove();
    if (!id) return;
    const lines = [...this.note(id).closest('.staff').children].filter((c) => c.nodeName === 'path').map((c) => c.getBoundingClientRect().top);
    const gap = (Math.max(...lines) - Math.min(...lines)) / 4;
    const o = this.el.getBoundingClientRect();
    const r = this.box(id);
    const g = document.createElement('div');
    g.className = 'ghost';
    g.style.cssText = `width:${gap * 1.25}px;height:${gap * 0.9}px;left:${r.right - o.left + gap * 0.25}px;top:${(r.top + r.bottom) / 2 - o.top - (steps * gap) / 2 - gap * 0.45}px`;
    this.el.append(g);
    if (!still) $('svg', this.el).animate({ translate: ['0', '-5px', '5px', '-3px', '0'] }, 220);
  }
  clear() {
    this.ghost();
    $$('[data-mark]', this.el).forEach((el) => delete el.dataset.mark);
    $$('[data-hidden]', this.el).forEach((el) => el.removeAttribute('data-hidden'));
  }
}
/* ---------- klawisze ---------- */
const CODES = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };
const LETTERS = Object.keys(CODES).map((c) => (c === 'Semicolon' ? ';' : c.slice(3)));
let octave = 4;
const demos = []; // { el, press(midi, time), release(midi) }
const pianos = [];

/** Klawisze komputera trafiają do dema, które jest najbliżej środka ekranu. */
const active = () => {
  let best;
  let distance = innerHeight * 0.75;
  for (const d of demos) {
    const r = d.el.getBoundingClientRect();
    const off = r.top > innerHeight / 2 ? r.top - innerHeight / 2 : r.bottom < innerHeight / 2 ? innerHeight / 2 - r.bottom : 0;
    if (off < Math.min(distance, innerHeight * 0.4)) [best, distance] = [d, off];
  }
  return best;
};

class Piano {
  constructor(el, from, to, demo) {
    this.el = el;
    const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const whites = keys.filter((m) => !isBlack(m));
    const w = 100 / whites.length;
    el.innerHTML = keys
      .map((m) => {
        const x = whites.findIndex((k) => k > m) * w - w * 0.31;
        return `<button type="button" tabindex="-1" class="${isBlack(m) ? 'b' : 'w'}" data-midi="${m}" aria-label="${nameOf(m)}${Math.floor(m / 12) - 1}"${isBlack(m) ? ` style="left:${x}%;width:${w * 0.62}%"` : ''}><span></span></button>`;
      })
      .join('');
    this.keys = new Map($$('button', el).map((b) => [+b.dataset.midi, b]));
    pianos.push(this);
    this.label();
    pointerKeys(el, demo);
  }
  label() {
    this.keys.forEach((b, m) => ($('span', b).textContent = LETTERS[m - (octave + 1) * 12] ?? ''));
  }
  due(notes = []) {
    this.keys.forEach((b) => b.classList.remove('due', 'left'));
    notes.forEach((n) => this.keys.get(n.midi)?.classList.add('due', ...(n.hand === 2 ? ['left'] : [])));
  }
  down(midi, bad) {
    const b = this.keys.get(midi);
    b?.classList.add('down');
    b?.classList.toggle('bad', !!bad);
  }
  up(midi) {
    this.keys.get(midi)?.classList.remove('down', 'bad');
  }
  tap(midi, ms) {
    this.down(midi);
    setTimeout(() => this.up(midi), ms);
  }
}

/** Mysz i palce: przeciągnięcie po klawiszach gra kolejne. */
function pointerKeys(el, demo) {
  const held = new Map();
  const at = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-midi]');
  const off = (id) => {
    if (held.has(id)) demo().release(held.get(id));
    held.delete(id);
  };
  el.addEventListener('pointerdown', (e) => {
    const b = at(e);
    if (!b || !el.contains(b) || e.button) return;
    e.preventDefault();
    held.set(e.pointerId, +b.dataset.midi);
    demo().press(+b.dataset.midi, performance.now());
  });
  addEventListener('pointermove', (e) => {
    if (!held.has(e.pointerId)) return;
    const b = at(e);
    const midi = b && el.contains(b) ? +b.dataset.midi : null;
    if (midi === held.get(e.pointerId)) return;
    if (midi === null) return;
    off(e.pointerId);
    held.set(e.pointerId, midi);
    demo().press(midi, performance.now());
  });
  addEventListener('pointerup', (e) => off(e.pointerId));
  addEventListener('pointercancel', (e) => off(e.pointerId));
}

const typed = new Map();
addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const demo = active();
  if (!demo) return;
  if (e.code === 'KeyZ' || e.code === 'KeyX') {
    octave = clamp(octave + (e.code === 'KeyZ' ? -1 : 1), 3, 4); // tyle, ile mieści klawiatura na ekranie
    pianos.forEach((p) => p.label());
    return;
  }
  if (!(e.code in CODES) || typed.has(e.code)) return;
  const midi = (octave + 1) * 12 + CODES[e.code];
  typed.set(e.code, [demo, midi]);
  demo.press(midi, e.timeStamp);
});
const lift = (code) => {
  const [demo, midi] = typed.get(code) ?? [];
  typed.delete(code);
  demo?.release(midi);
};
addEventListener('keyup', (e) => lift(e.code));
addEventListener('blur', () => [...typed.keys()].forEach(lift));

/** Woła fn raz, gdy element wjedzie na ekran. */
const arrive = (el, fn) =>
  new IntersectionObserver((entries, o) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    o.disconnect();
    fn();
  }, { threshold: 0.35 }).observe(el);

/* ---------- Oda do radości z wykresem czasu ---------- */
const MODES = [
  ['time', 'In time', 'Play with the beat, from the yellow line.'],
  ['ahead', 'Read ahead', 'Each note disappears one beat before it’s due.'],
  ['wait', 'Step by step', 'No beat. The score waits for the right key.'],
];
const LABEL = { perfect: 'Perfect', good: 'Good', early: 'Early', late: 'Late', miss: 'Miss', extra: 'Wrong key' };
const COLOR = { perfect: '--good', good: '--ok', early: '--early', late: '--late', miss: '--miss', extra: '--miss' };
const POINTS = { perfect: 100, good: 80, early: 45, late: 45, miss: 0 };
const [PERFECT, GOOD, EDGE] = [60, 120, 350]; // ms, poziom „normal”
const BEAT = 600;
// odchyłki zmyślonego grającego w ms; null to zły klawisz
const PLAYER = [18, -35, 88, -170, -22, null, 40, -95, 190, 12, -48, 25, 105, -10, 30];
const STUCK = 5;

const root = $('#play');
const view = $('.view', root);
const score = new Score($('.track', root), BEAT / 500);
const { steps, end } = score;
const say = $('.say', root);
const verdict = $('.verdict', root);
const youKey = $('[data-you]', root);
const speed = $('input', root);
const plot = $('.plot', root);
const track = score.el;
const demo = { el: root };
const piano = new Piano($('.piano', root), 48, 72, () => demo);

let mode = still ? 'wait' : 'time';
let you = false;
let running = false;
let ms = 0;
let next = 0;
let beat = 0;
let stuck = 0;
let extras = 0;
let loud = false;
let targets = [];
let shift = null;
let xs = [];
let pace = 0.1;

const measure = () => {
  const o = track.getBoundingClientRect().left;
  xs = steps.map((s) => {
    const r = score.box(s.notes[0].id);
    return r.left + r.width / 2 - o;
  });
  pace = (xs.at(-1) - xs[0]) / (steps.at(-1).ms - steps[0].ms);
  if (running || shift === null) place(ms, true);
};
const xAt = (t) => {
  const i = steps.findIndex((s) => s.ms > t);
  if (i === 0) return xs[0] + t * pace;
  if (i < 0) return xs.at(-1) + (t - steps.at(-1).ms) * pace;
  return lerp(xs[i - 1], xs[i], (t - steps[i - 1].ms) / (steps[i].ms - steps[i - 1].ms));
};
const place = (t, jump) => {
  const want = view.clientWidth * (small ? 0.2 : 0.27) - xAt(t);
  // krok po kroku nuty dojeżdżają do linii, w pozostałych trybach jadą równo
  shift = jump || shift === null || mode !== 'wait' ? want : lerp(shift, want, 0.18);
  track.style.transform = `translateX(${shift}px)`;
};
const grade = (g) => {
  verdict.textContent = LABEL[g];
  verdict.style.color = `var(${COLOR[g]})`;
  verdict.classList.remove('pop');
  verdict.offsetWidth;
  verdict.classList.add('pop');
};
const mine = (step) => (you ? step.notes.filter((n) => n.hand === 1) : step.notes);
const mark = (step, m) => mine(step).forEach((n) => (score.hide(n.id, false), score.mark(n.id, m)));
const light = () => piano.due(mode === 'wait' && steps[next] ? mine(steps[next]) : []);
/** Kropka na wykresie: kolumna to nuta, wysokość to odchyłka w ms. */
const dot = (t, off) => {
  const i = document.createElement('i');
  i.style.cssText = `left:${((targets.indexOf(t) + 0.5) / targets.length) * 100}%;top:${50 + (clamp(off, -EDGE, EDGE) / EDGE) * 50}%;--c:var(${COLOR[t.grade]})`;
  i.classList.toggle('miss', t.grade === 'miss');
  plot.append(i);
};
const settle = (t, g, off) => {
  t.grade = g;
  t.off = off;
  mark(t.step, g);
  grade(g);
  dot(t, off ?? EDGE);
};

const finish = () => {
  running = false;
  piano.due();
  // po wszystkim nuty cofają się do końca zapisu, żeby było widać oceny
  const from = track.style.transform;
  shift = Math.min(0, view.clientWidth - track.offsetWidth);
  track.style.transform = `translateX(${shift}px)`;
  if (!still) track.animate({ transform: [from, track.style.transform] }, { duration: 700, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  if (mode === 'wait') {
    if (you) say.textContent = extras ? `Done, with ${extras} wrong ${extras === 1 ? 'key' : 'keys'} on the way.` : 'Done, without a wrong key.';
    return;
  }
  const total = targets.reduce((sum, t) => sum + POINTS[t.grade], 0) - extras * 25;
  const count = (g) => targets.filter((t) => t.grade === g).length;
  verdict.textContent = `${Math.max(0, Math.round(total / targets.length))}%`;
  verdict.style.color = 'var(--rh)';
  const offs = targets.filter((t) => t.off !== undefined).map((t) => t.off);
  const mean = Math.round(offs.reduce((a, b) => a + b, 0) / offs.length);
  const drift = !offs.length ? '' : Math.abs(mean) < 10 ? ' On average, right on the beat.' : ` On average, ${Math.abs(mean)} ms ${mean < 0 ? 'early' : 'late'}.`;
  say.textContent = `${count('perfect') + count('good')} on time, ${count('early')} early, ${count('late')} late, ${count('miss')} missed.${drift}`;
};
const start = () => {
  score.clear();
  piano.keys.forEach((_, m) => piano.up(m));
  plot.querySelectorAll('i').forEach((i) => i.remove());
  root.classList.toggle('untimed', mode === 'wait');
  verdict.textContent = '';
  say.textContent = MODES.find(([id]) => id === mode)[2];
  // cały takt na wejście, jak przy metronomie
  ms = mode === 'wait' ? 0 : you ? -4 * BEAT : -2 * BEAT;
  beat = Math.ceil(ms / BEAT);
  next = 0;
  stuck = 0;
  extras = 0;
  targets = steps.map((s) => ({ step: s, ms: s.ms, grade: null }));
  $$('.staff', track).forEach((s, i) => s.classList.toggle('dim', you && i % 2 === 1));
  running = true;
  place(ms, mode !== 'wait' || shift === null);
  light();
  youKey.textContent = you ? 'Watch the player' : 'Play the right hand';
};

/** Gra nutę grającego tak długo, jak trwa w zapisie: do następnej w tej samej ręce. */
const LISTEN = 75; // siła uderzenia z trybu słuchania w aplikacji
const playNote = (i, note, midi = note.midi) => {
  if (!loud) return;
  const after = steps.slice(i + 1).find((s) => s.notes.some((n) => n.hand === note.hand))?.ms ?? end;
  noteOn(midi, LISTEN, Math.max(0.2, (after - steps[i].ms) / 1000 / (speed.value / 100)));
};

/** Jedno naciśnięcie w rytmie. Tak samo oceniany jest gość i zmyślony grający. */
const strike = (midi) => {
  const rate = speed.value / 100;
  let best;
  let off = Infinity;
  targets.forEach((t) => {
    const d = (ms - t.ms) / rate;
    if (t.grade || Math.abs(d) > EDGE || mine(t.step)[0].midi !== midi) return;
    if (Math.abs(d) < Math.abs(off)) [best, off] = [t, d];
  });
  piano.down(midi, !best);
  if (!best) {
    if (ms > -EDGE) (extras++, grade('extra'));
    return;
  }
  const size = Math.abs(off);
  settle(best, size <= PERFECT ? 'perfect' : size <= GOOD ? 'good' : off < 0 ? 'early' : 'late', off);
};

const tick = (dt) => {
  if (!running) return;
  const rate = speed.value / 100;
  if (mode === 'wait') {
    place(steps[Math.min(next, steps.length - 1)].ms);
    if (you) return;
    // pokaz: na szóstej nucie grający się myli, a nuty czekają
    ms += dt * rate;
    if (next === STUCK && !stuck && ms > steps[STUCK].ms - 200) {
      stuck = 1300;
      const [n] = steps[STUCK].notes;
      score.ghost(n.id, 1);
      piano.down(n.midi + 2, true);
      if (loud) noteOn(n.midi + 2, LISTEN, 0.5);
      setTimeout(() => piano.up(n.midi + 2), 500);
    }
    if (ms >= steps[next].ms + stuck + 250) {
      score.ghost();
      mark(steps[next], 'hit');
      steps[next].notes.forEach((n) => (piano.tap(n.midi, 260), playNote(next, n)));
      next++;
      light();
      if (next === steps.length) finish();
    }
    return;
  }
  ms += dt * rate;
  place(ms);
  if (ms >= beat * BEAT) {
    if (loud) click(beat % 4 === 0);
    beat++;
  }
  if (mode === 'ahead')
    targets.forEach((t) => {
      if (t.grade || t.gone || ms < t.ms - BEAT) return;
      t.gone = true;
      mine(t.step).forEach((n) => score.hide(n.id, true));
    });
  if (!you)
    while (next < steps.length && ms >= steps[next].ms + (PLAYER[next] ?? 0) * rate) {
      const [first, ...rest] = steps[next].notes;
      const midi = PLAYER[next] === null ? first.midi - 3 : first.midi;
      strike(midi);
      playNote(next, first, midi);
      setTimeout(() => piano.up(midi), 240);
      rest.forEach((n) => (piano.tap(n.midi, 240), playNote(next, n)));
      next++;
    }
  targets.forEach((t) => !t.grade && (ms - t.ms) / rate > EDGE && settle(t, 'miss'));
  if (ms > end + EDGE) finish();
};

const enable = () => {
  loud = true;
  unlock();
};
demo.press = (midi) => {
  enable();
  noteOn(midi);
  if (!you || !running) return piano.down(midi);
  if (mode !== 'wait') return strike(midi);
  const [note] = mine(steps[next]);
  const right = midi === note.midi;
  piano.down(midi, !right);
  if (!right) {
    extras++;
    score.ghost(note.id, slipSteps(note, midi));
    say.textContent = `${describe(note, midi)}.`;
    return;
  }
  score.ghost();
  mark(steps[next], 'hit');
  next++;
  say.textContent = MODES.at(-1)[2];
  light();
  if (next === steps.length) finish();
};
demo.release = (midi) => (piano.up(midi), noteOff(midi));
demos.push(demo);

choice($('[data-mode]', root), 'Practice mode', MODES, mode, (id) => {
  mode = id;
  enable();
  start();
});
youKey.onclick = () => {
  you = !you;
  enable();
  start();
};
$('[data-again]', root).onclick = () => {
  enable();
  start();
};
speed.oninput = () => ($('output', root).textContent = `${speed.value}%`);

say.textContent = MODES.find(([id]) => id === mode)[2];
root.classList.toggle('untimed', mode === 'wait');
// nuty z zapisu czekają gotowe na pierwsze kliknięcie, resztę klawiatury dociąga unlock
arrive(root, () => load([...new Set(steps.flatMap((s) => s.notes.map((n) => n.midi)))]));
measure();
new ResizeObserver(measure).observe(view);
onFrame(tick);
if (still) {
  you = true;
  start();
} else arrive(root, () => !running && start());

// nagranie gra tylko wtedy, gdy je widać
const video = $('.gallery video');
if (!still)
  new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return video.pause();
      if (!video.src) video.src = video.dataset.src;
      video.play().catch(() => {});
    },
    { rootMargin: '10%' },
  ).observe(video);
