export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => 1 - (1 - t) ** 3;

/** Użytkownik prosi system o ograniczenie ruchu. */
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Postęp przypiętej sceny: 0 na początku, 1 na końcu. */
export const progress = (el) => {
  const r = el.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
};

/** Woła fn(dt, czas) co klatkę. dt jest w ms, nigdy ujemne i najwyżej 50. */
export const onFrame = (fn) => {
  let last = performance.now();
  const frame = (time) => {
    fn(clamp(time - last, 0, 50), time);
    last = time;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

let context;
const audio = () => (context ??= new AudioContext());

/** Krótki szum: odrywanie i przyklejanie winylu. */
export const noise = (duration, frequency, volume, type = 'bandpass') => {
  try {
    const a = audio();
    const length = (a.sampleRate * duration) | 0;
    const buffer = a.createBuffer(1, length, a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
    const source = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const gain = a.createGain();
    source.buffer = buffer;
    filter.type = type;
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(a.destination);
    source.start();
  } catch {}
};
