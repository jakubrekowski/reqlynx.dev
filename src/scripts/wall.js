/** Naklejki na stronie głównej: klienci, projekty i wlepa z imieniem gościa przy formularzu. */
import { clients, projects } from '../data/wall.js';
import { createBoard } from './stickers.js';
import { canvasOf, cutSticker, MARGIN } from './vinyl.js';
import { cutName, onName } from './desk.js';
import { $, onFrame, still } from './util.js';

const TITLE = '"Unbounded"';
const TEXT = '"Onest"';
const TILT = [-2, 1.6, 1.4, -1.6, -1.2, 1.8];

const loadImage = (src) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

/* ---------- rysunki ---------- */

const cutLogo = (client, image, scale) => {
  const w = client.width;
  const h = w / client.ratio;
  // SVG rysowany od razu w docelowej rozdzielczości, żeby krawędzie były ostre
  const logo = canvasOf(w * scale, h * scale);
  logo.getContext('2d').drawImage(image, 0, 0, logo.width, logo.height);
  return cutSticker(w, h, scale, (ctx) => {
    if (client.bridge) {
      const [x, y, bw, bh] = client.bridge;
      ctx.fillStyle = '#f6f8f9';
      ctx.beginPath();
      ctx.roundRect(w * x, h * y, w * bw, h * bh, 10);
      ctx.fill();
    }
    ctx.drawImage(logo, 0, 0, w, h);
  }, 20, 34);
};

const SHAPES = {
  round: (p, w, h) => p.roundRect(0, 0, w, h, 20),
  folder: (p, w, h) => {
    p.roundRect(0, 0, w * 0.42, 60, 18);
    p.roundRect(0, 26, w, h - 26, 18);
  },
  ticket: (p, w, h) => {
    const r = 20;
    p.moveTo(r, 0);
    p.lineTo(w - r, 0);
    p.arc(w, 0, r, Math.PI, Math.PI / 2, true);
    p.lineTo(w, h - r);
    p.arc(w, h, r, -Math.PI / 2, Math.PI, true);
    p.lineTo(r, h);
    p.arc(0, h, r, 0, -Math.PI / 2, true);
    p.lineTo(0, r);
    p.arc(0, 0, r, Math.PI / 2, 0, true);
  },
};

const PW = 480;
const PH = 300;

// zrzut ekranu wycięty w kształt
const shotTop = (project) => (project.shape === 'folder' ? 26 : 0); // nad zrzutem wystaje zakładka
const drawTab = (ctx, project) => {
  if (!project.tab) return;
  ctx.fillStyle = project.tab;
  ctx.beginPath();
  ctx.roundRect(0, 0, PW * 0.42, 60, 18);
  ctx.fill();
};
const drawShot = (ctx, project, image) => {
  const y = shotTop(project);
  const fit = Math.max(PW / image.width, (PH - y) / image.height);
  const shape = new Path2D();
  SHAPES[project.shape](shape, PW, PH);
  ctx.save();
  ctx.clip(shape);
  drawTab(ctx, project);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, (PW - image.width * fit) / 2, y, image.width * fit, image.height * fit);
  ctx.restore();
};

// tabliczka z nazwą
const PLATE = { x: 14, y: PH + 34, angle: -0.028, textX: 20, nameY: -46 };
const nameSize = (ctx, project) => {
  ctx.font = `700 33px ${TITLE}`;
  return 33 * Math.min(1, (PW - 70) / ctx.measureText(project.name).width);
};
const drawPlate = (ctx, project, withName = true) => {
  const size = nameSize(ctx, project);
  ctx.font = `700 ${size}px ${TITLE}`;
  const nameWidth = ctx.measureText(project.name).width;
  ctx.font = `600 17px ${TEXT}`;
  const width = Math.max(nameWidth, ctx.measureText(project.win).width) + 40;
  ctx.save();
  ctx.translate(PLATE.x, PLATE.y);
  ctx.rotate(PLATE.angle);
  ctx.fillStyle = '#0b0c0e';
  ctx.beginPath();
  ctx.roundRect(0, -86, Math.min(width, PW - 18), 86, 14);
  ctx.fill();
  ctx.fillStyle = '#f6f8f9';
  ctx.fillText(project.win, PLATE.textX, -18, PW - 58);
  if (withName) {
    ctx.font = `700 ${size}px ${TITLE}`;
    ctx.fillText(project.name, PLATE.textX, PLATE.nameY);
  }
  ctx.restore();
};

const cutProject = (project, image, scale) =>
  cutSticker(PW, PH + 40, scale, (ctx) => {
    drawShot(ctx, project, image);
    drawPlate(ctx, project);
  }, 9, 6);

/**
 * Rozkłada naklejkę na warstwy dla przejścia na stronę projektu: winyl, zrzut, tabliczka i nazwa.
 * Zwraca funkcję, która to cofa.
 */
const takeApart = (s, project, image) => {
  const { x, y, u } = board.locate(s);
  const { w, h } = s.cut;
  const density = u * Math.min(2, devicePixelRatio || 1);
  const box = document.createElement('div');
  box.className = 'sticker-parts';
  Object.assign(box.style, {
    left: `${x - (w * u) / 2}px`, top: `${y - (h * u) / 2}px`, width: `${w * u}px`, height: `${h * u}px`, rotate: `${s.at[2]}deg`,
  });
  const layer = (name, left, top, lw, lh, draw) => {
    const canvas = canvasOf(lw * density, lh * density);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / lw, canvas.height / lh);
    draw(ctx);
    Object.assign(canvas.style, {
      left: `${left * u}px`, top: `${top * u}px`, width: `${lw * u}px`, height: `${lh * u}px`, viewTransitionName: name,
    });
    box.append(canvas);
  };
  layer('vinyl', 0, 0, w, h, (ctx) => {
    ctx.drawImage(s.cut.image, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#f6f8f9';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(MARGIN, MARGIN);
    drawTab(ctx, project);
  });
  const top = shotTop(project);
  layer('shot', MARGIN, MARGIN + top, PW, PH - top, (ctx) => {
    ctx.translate(0, -top);
    drawShot(ctx, project, image);
  });
  layer('plate', MARGIN, MARGIN, PW, PH + 40, (ctx) => drawPlate(ctx, project, false));

  // nazwa jako tekst, żeby przeszła w nagłówek strony
  const ctx = canvasOf(1, 1).getContext('2d');
  const size = nameSize(ctx, project);
  ctx.font = `700 ${size}px ${TITLE}`;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(project.name);
  const topOfName = PLATE.nameY - (size + up - down) / 2;
  const c = Math.cos(PLATE.angle);
  const n = Math.sin(PLATE.angle);
  const title = document.createElement('div');
  title.textContent = project.name;
  Object.assign(title.style, {
    left: `${(MARGIN + PLATE.x + PLATE.textX * c - topOfName * n) * u}px`,
    top: `${(MARGIN + PLATE.y + PLATE.textX * n + topOfName * c) * u}px`,
    fontSize: `${size * u}px`, rotate: `${PLATE.angle}rad`, transformOrigin: '0 0', viewTransitionName: 'title',
  });
  box.append(title);

  document.body.append(box);
  s.el.style.visibility = 'hidden';
  document.body.classList.add('is-leaving');
  return () => {
    box.remove();
    s.el.style.visibility = '';
    document.body.classList.remove('is-leaving');
  };
};

/* ---------- układ, w jednostkach ściany. Proporcje ścian są też w home.css, żeby strona miała od razu właściwą wysokość ---------- */

const grid = (count, columns, x, dx, y, dy, scale) =>
  Array.from({ length: count }, (_, i) => [x + (i % columns) * dx, y + Math.floor(i / columns) * dy, TILT[i % TILT.length], scale]);

const layouts = {
  wide: {
    clients: { w: 1440, h: 440, at: grid(clients.length, 3, 262, 458, 130, 180, 0.6) },
    projects: { w: 1440, h: 820, at: grid(projects.length, 3, 265, 455, 215, 390, 0.82) },
  },
  narrow: {
    clients: { w: 780, h: 1290, at: grid(clients.length, 1, 390, 0, 130, 206, 0.94) },
    projects: { w: 780, h: 2900, at: grid(projects.length, 1, 390, 0, 255, 478, 1.26) },
  },
};

/* ---------- start ---------- */

const walls = {
  clients: { el: $('#clients .wall'), note: $('#clients .note') },
  projects: { el: $('#projects .wall'), note: $('#projects .note') },
};
const desk = { el: $('.desk .bench'), w: 560, h: 420 };
for (const wall of Object.values(walls)) wall.rest = wall.note.innerHTML;

let pointed = null;
const describe = (sticker) => {
  if (sticker === pointed) return;
  pointed = sticker;
  for (const wall of Object.values(walls)) wall.note.innerHTML = sticker?.host.el === wall.el ? sticker.info : wall.rest;
};
const board = createBoard({ onPoint: describe });

const cuts = new Map();
let images;

const build = () => {
  const narrow = innerWidth <= 820;
  const layout = layouts[narrow ? 'narrow' : 'wide'];
  const scale = Math.min(2, Math.max(1, (Math.min(2, devicePixelRatio || 1) * innerWidth) / (narrow ? 780 : 1440)));
  const cut = (key, make) => {
    const id = `${key}@${scale.toFixed(2)}`;
    if (!cuts.has(id)) cuts.set(id, make());
    return cuts.get(id);
  };

  const hosts = {};
  for (const [name, wall] of Object.entries(walls)) {
    hosts[name] = { el: wall.el, u: wall.el.clientWidth / layout[name].w };
  }
  hosts.desk = { el: desk.el, u: desk.el.clientWidth / desk.w };
  board.reset(Object.values(hosts));

  clients.forEach((client, i) => {
    if (!images[client.logo]) return;
    board.add(cut(client.name, () => cutLogo(client, images[client.logo], scale)), hosts.clients, layout.clients.at[i], {
      label: client.name,
      info: `<b>${client.name}.</b> ${client.text}`,
    });
  });
  projects.forEach((project, i) => {
    if (!images[project.shot]) return;
    const s = board.add(cut(project.id, () => cutProject(project, images[project.shot], scale)), hosts.projects, layout.projects.at[i], {
      href: `/projects/${project.id}`,
      label: `${project.name}. ${project.win}`,
      info: `<b>${project.by}</b> ${project.text}`,
    });
    s.el.takeApart = () => takeApart(s, project, images[project.shot]);
  });

  // imię gościa: można je odkleić i zostawić na którejś ze ścian
  const guest = board.add(cutName(scale), hosts.desk, [desk.w / 2, desk.h / 2, -5, 1], { info: '<b>That’s you.</b> You look good up here.' });
  onName(() => board.recut(guest, cutName(scale)));
};

// naklejki przyklejają się po kolei, gdy ściana wjeżdża na ekran
const queue = [];
let nextAt = 0;
const slapIn = (time) => {
  for (const s of board.stickers) {
    if (!s.hidden || s.queued) continue;
    const r = s.host.el.getBoundingClientRect();
    if (r.top + s.at[1] * s.host.u < innerHeight * 0.9) {
      s.queued = true;
      queue.push(s);
    }
  }
  if (!queue.length || time < nextAt) return;
  nextAt = time + 34;
  const s = queue.shift();
  s.hidden = false;
  s.el.style.opacity = '';
  s.el.animate(
    [{ scale: 1.55, opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' }, { scale: 0.965, opacity: 1, offset: 0.6 }, { scale: 1 }],
    { duration: 230 },
  );
};

const init = async () => {
  const sources = [...clients.map((c) => c.logo), ...projects.map((p) => p.shot)];
  const [loaded] = await Promise.all([
    Promise.all(sources.map(loadImage)),
    document.fonts.load(`700 30px ${TITLE}`, 'Weź ó'),
    document.fonts.load(`800 30px ${TITLE}`, 'Yź’'),
    document.fonts.load(`600 17px ${TEXT}`, 'ź’'),
  ].map((p) => p.catch(() => null)));
  images = Object.fromEntries(sources.map((src, i) => [src, loaded[i]]));
  build();
  if (!still) {
    for (const s of board.stickers) {
      s.hidden = true;
      s.el.style.opacity = '0';
    }
  }

  let width = innerWidth;
  let timer;
  addEventListener('resize', () => {
    if (innerWidth === width) return; // pasek adresu na telefonie zmienia tylko wysokość
    clearTimeout(timer);
    timer = setTimeout(() => {
      width = innerWidth;
      queue.length = 0;
      build();
    }, 200);
  });
  document.addEventListener('focusin', (event) => {
    if (event.target.sticker) describe(event.target.sticker);
  });
  onFrame((dt, time) => {
    slapIn(time);
    board.tick(dt);
  });
};
init();
