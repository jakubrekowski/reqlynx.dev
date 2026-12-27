/** Tablica archiwum. Układ i rozpoznawanie serwisów przeniesione z src/archive Fuzzlera. */
import { LYNX_PATH, LYNX_TRANSFORM } from '../../data/lynx.js';
import { $, esc, flip } from './kit.js';

const PLATFORMS = [
  ['Google Photos', /photos\.google\.com$|photos\.app\.goo\.gl$/],
  ['Flickr', /(^|\.)flickr\.com$|^flic\.kr$/],
  ['iCloud', /(^|\.)icloud\.com$/],
  ['Google Drive', /drive\.google\.com$/],
  ['YouTube', /(^|\.)youtube\.com$|^youtu\.be$|youtube-nocookie\.com$/],
  ['Vimeo', /(^|\.)vimeo\.com$/],
  ['Instagram', /(^|\.)instagram\.com$/],
  ['Telegram', /^t\.me$|(^|\.)telegram\.(me|org)$/],
];
const platform = (link) => {
  try {
    const u = new URL(/^https?:/i.test(link) ? link : `https://${link}`);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (!host.includes('.')) return null;
    return PLATFORMS.find(([, re]) => re.test(host))?.[0] ?? 'Link';
  } catch {
    return null;
  }
};

/** Z mosaic.ts: stos zdjęć stoi, film leży. Małe filmy idą parami, duży zajmuje dwie kolumny. */
const mosaic = (shapes) => {
  const albums = shapes.flatMap((s, i) => (s === 'album' ? [i] : []));
  const videos = shapes.flatMap((s, i) => (s === 'video' ? [i] : []));
  const units = (big) => albums.length + 2 * big + (videos.length - big) / 2;
  let big = videos.length % 2;
  while (units(big) < 3 && big + 2 <= videos.length) big += 2;
  const narrowBig = units(big) % 2 && big + 2 <= videos.length ? big + 2 : big;
  const total = units(big);
  const rowCount = Math.max(1, Math.round(total / 4));
  const bigs = videos.slice(0, big);
  const small = videos.slice(big);
  const tiles = [];
  const place = (index, columns, isBig) => {
    const video = shapes[index] === 'video';
    const nb = video && videos.indexOf(index) < narrowBig;
    tiles.push({ index, span: (60 / columns) * (isBig ? 2 : 1), rows: video && !isBig ? 1 : 2, no: !video ? 0 : nb ? 2 : 1, ns: nb ? 60 : 30, nr: video && !nb ? 1 : 2 });
  };
  for (let row = 0; row < rowCount; row++) {
    const left = rowCount - row;
    const width = Math.floor(total / rowCount) + (row < total % rowCount ? 1 : 0);
    const columns = Math.max(total < 3 ? 4 : 3, width);
    const rowBigs = left === 1 ? bigs : [];
    const free = width - 2 * rowBigs.length;
    const stacks = Math.min(free, Math.max(Math.ceil(small.length / 2 / left), free - albums.length));
    for (const i of albums.splice(0, free - stacks)) place(i, columns, false);
    for (const i of rowBigs) place(i, columns, true);
    for (const i of small.splice(0, 2 * stacks)) place(i, columns, false);
  }
  return tiles;
};

const TONES = [['#e4572e', '#ffd166'], ['#2a6f97', '#a9e5bb'], ['#5b3f8c', '#ff9d45'], ['#2d6a4f', '#ffe8a3'], ['#8c2f39', '#f4d9c6'], ['#1d3557', '#ff9d45']];
/** Zamiast cudzych zdjęć odbitki z rysiem w różnych kadrach. */
const scene = (n, wide) => {
  const [bg, ink] = TONES[n % TONES.length];
  const s = 0.55 + ((n * 37) % 50) / 100;
  const x = ((n * 53) % 50) - 20;
  const y = ((n * 29) % 40) - 15;
  return `<svg viewBox="0 0 ${wide ? '160 90' : '100 110'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="110" fill="${bg}"/><g fill="${ink}" transform="translate(${wide ? x + 45 : x + 15} ${y + 12}) scale(${s})"><path fill-rule="evenodd" transform="${LYNX_TRANSFORM}" d="${LYNX_PATH}"/></g></svg>`;
};
const SAMPLES = [['An album', 'https://photos.app.goo.gl/sample'], ['A film', 'https://youtu.be/sample'], ['A Telegram channel', 'https://t.me/sample'], ['Any other link', 'https://example.org/photos']];

export default function (stage) {
  let n = 0;
  const item = (link) => {
    const from = platform(link);
    return { key: `k${n}`, n: n++, from, shape: from === 'YouTube' || from === 'Vimeo' ? 'video' : 'album' };
  };
  let items = ['https://photos.google.com/a', 'https://youtube.com/a', 'https://flickr.com/a', 'https://vimeo.com/a', 'https://icloud.com/a'].map(item);

  stage.innerHTML = `
    <form class="paste" novalidate><label class="sr" for="fz-link">Link to an album or a film</label><input id="fz-link" type="text" inputmode="url" placeholder="Paste a link to an album or a film" autocomplete="off"><button class="btn" type="submit">Add</button></form>
    <div class="samples"><span>Or add</span>${SAMPLES.map(([t], i) => `<button type="button" data-s="${i}">${t}</button>`).join('')}</div>
    <div class="board"></div><div class="outcome"><p aria-live="polite"></p></div>`;
  const board = $('.board', stage);
  const say = $('.outcome p', stage);
  const input = $('input', stage);
  const draw = () =>
    flip(board, '.tile', () => {
      const tiles = mosaic(items.map((i) => i.shape));
      board.innerHTML = tiles
        .map(({ index, span, rows, no, ns, nr }) => {
          const it = items[index];
          const film = it.shape === 'video';
          return `<div class="tile ${it.shape}" data-key="${it.key}" style="--s:${span};--r:${rows};--no:${no};--ns:${ns};--nr:${nr}">${film ? `<div class="film">${scene(it.n, true)}<svg class="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg></div>` : [2, 1, 0].map((k) => `<div class="print p${k}">${scene(it.n * 3 + k)}</div>`).join('')}<span class="stamp">${it.from}</span><button type="button" data-x="${it.key}" aria-label="Remove this ${film ? 'film' : 'album'} from ${it.from}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>`;
        })
        .join('');
    });
  const tally = () => {
    const films = items.filter((i) => i.shape === 'video').length;
    const albums = items.length - films;
    return `${albums} ${albums === 1 ? 'album' : 'albums'} and ${films} ${films === 1 ? 'film' : 'films'} on the board.`;
  };
  const add = (link) => {
    const it = item(link);
    if (!it.from) return (say.textContent = 'That doesn’t look like a link. It should have an address like flickr.com in it.');
    if (items.length >= 14) return (say.textContent = 'The board in this demo is full. Remove something first.');
    items = [...items, it];
    draw();
    say.textContent = `${it.from === 'Link' ? 'No known service, so it gets a plain stamp' : `That’s ${it.from}`}${it.shape === 'video' ? ', so it’s a film' : ''}. ${tally()}`;
    input.value = '';
  };
  $('form', stage).onsubmit = (e) => {
    e.preventDefault();
    add(input.value.trim());
  };
  stage.addEventListener('click', (e) => {
    const s = e.target.closest('[data-s]');
    const x = e.target.closest('[data-x]');
    if (s) add(SAMPLES[s.dataset.s][1]);
    if (!x) return;
    items = items.filter((i) => i.key !== x.dataset.x);
    draw();
    say.textContent = items.length ? tally() : 'The board is empty. Add an album or a film.';
    ($('[data-x]', board) ?? input).focus({ preventScroll: true });
  });
  draw();
  say.textContent = esc(tally());
}
