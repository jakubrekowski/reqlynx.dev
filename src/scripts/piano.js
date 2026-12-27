/**
 * Dźwięk jak w Notatype (apps/web/src/lib/audio.ts): próbki Splendid Grand Piano firmy Akai
 * (domena publiczna), warstwa dla siły uderzenia 68–84, i ten sam metronom.
 * W public/piano leżą nagrania nut 47–76 pod numerami MIDI, bo tyle obejmuje demo.
 */
const SAMPLED = [47, 48, 50, 52, 53, 55, 56, 57, 58, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
const RELEASE = 0.5;
const VOLUME = (100 / 127) ** 2;

const buffers = new Map();
const wanted = new Set();
const ringing = new Map();
let context;

const type = new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'm4a';
/** Pobiera próbki. Dekodowanie nie wymaga zgody przeglądarki na dźwięk. */
export const load = (notes = SAMPLED) =>
  Promise.all(
    notes.filter((n) => SAMPLED.includes(n) && !wanted.has(n)).map(async (n) => {
      wanted.add(n);
      try {
        const response = await fetch(`/piano/${n}.${type}`);
        if (!response.ok) throw new Error(response.status);
        buffers.set(n, await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await response.arrayBuffer()));
      } catch {
        wanted.delete(n); // następne wywołanie spróbuje jeszcze raz
      }
    }),
  );

/** Przeglądarka pozwala na dźwięk dopiero po kliknięciu albo naciśnięciu klawisza. */
export const unlock = () => {
  context ??= new AudioContext({ latencyHint: 'interactive' });
  if (context.state === 'suspended') context.resume();
  load();
};

const out = (level) => {
  const gain = context.createGain();
  gain.gain.value = level;
  gain.connect(context.destination);
  return gain;
};

/** Struna gaśnie po puszczeniu klawisza. */
export const noteOff = (midi, at = context?.currentTime) => {
  const voice = ringing.get(midi);
  if (!voice) return;
  ringing.delete(midi);
  voice.gain.gain.setValueAtTime(voice.level, at);
  voice.gain.gain.linearRampToValueAtTime(0, at + RELEASE);
  voice.source.stop(at + RELEASE);
};

/** Bez podanego czasu dźwięk trwa do noteOff. */
export const noteOn = (midi, velocity = 80, seconds) => {
  if (!context) return;
  noteOff(midi);
  // dopóki trwa pobieranie, gra najbliższa gotowa próbka, a bez żadnej prosty ton
  const near = [...buffers.keys()].sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi) || a - b)[0];
  const level = (velocity / 127) ** 2 * VOLUME;
  const gain = out(level);
  let source;
  if (near === undefined) {
    source = context.createOscillator();
    source.type = 'triangle';
    source.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  } else {
    source = context.createBufferSource();
    source.buffer = buffers.get(near);
    source.playbackRate.value = 2 ** ((midi - near) / 12);
  }
  source.connect(gain);
  source.start();
  const voice = { source, gain, level };
  ringing.set(midi, voice);
  source.onended = () => {
    gain.disconnect();
    if (ringing.get(midi) === voice) ringing.delete(midi);
  };
  if (seconds) noteOff(midi, context.currentTime + seconds);
};

export const click = (accent) => {
  if (!context) return;
  const t = context.currentTime;
  const osc = context.createOscillator();
  const gain = out(0);
  osc.type = 'square';
  osc.frequency.value = accent ? 1760 : 1175;
  gain.gain.setValueAtTime(0.7 * (accent ? 0.32 : 0.2), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(gain);
  osc.start(t);
  osc.stop(t + 0.05);
};
