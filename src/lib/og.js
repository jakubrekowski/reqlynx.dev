/** Obrazy podglądu linków (OpenGraph, X), 1200 x 630. Powstają przy budowaniu strony. */
import fs from 'node:fs/promises';
import path from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import site from '../data/site.json';
import { demos } from '../data/demos.js';
import logo from '../data/logo.json';
import { LYNX_PATH, LYNX_TRANSFORM } from '../data/lynx.js';

const W = 1200;
const H = 630;
const LIME = '#b1d600';
const BLACK = '#07080a';
const INK = '#e6ebef';
const DIM = '#a4adb6';

const file = (name) => path.resolve(name);
const font = (name, family, weight) =>
  fs.readFile(file(`public/brand/fonts/static/${name}.ttf`)).then((data) => ({ name: family, data, weight, style: 'normal' }));
const fonts = Promise.all([
  font('Unbounded-Bold', 'Unbounded', 700),
  font('Onest-Regular', 'Onest', 400),
  font('Onest-SemiBold', 'Onest', 600),
]);

const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
const picture = (src, width, height, style = {}) => ({ type: 'img', props: { src, width, height, style } });
const svgUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const lynx = (height, style) =>
  picture(svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 127"><path fill="${LIME}" fill-rule="evenodd" transform="${LYNX_TRANSFORM}" d="${LYNX_PATH}"/></svg>`), (height * 98) / 127, height, style);

const signature = () => {
  const { width, height, mark, text } = logo.horizontal;
  const h = 40;
  return picture(svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="${LIME}" fill-rule="evenodd" d="${mark}"/><path fill="${INK}" d="${text}"/></svg>`), (h * width) / height, h);
};

/** Największy rozmiar, przy którym najdłuższe słowo mieści się w kolumnie. */
const titleSize = (title, width, max) => Math.min(max, width / (Math.max(...title.split(/\s+/).map((w) => w.length)) * 0.79));

const render = async (...children) => {
  const svg = await satori(box({ width: W, height: H, background: BLACK, color: INK, fontFamily: 'Onest', position: 'relative', overflow: 'hidden' }, children), {
    width: W, height: H, fonts: await fonts,
  });
  return sharp(Buffer.from(svg)).jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
};

const button = (label) =>
  box({ alignSelf: 'flex-start', padding: '13px 26px 15px', borderRadius: 12, background: LIME, color: BLACK, fontWeight: 600, fontSize: 27, lineHeight: 1.2, marginBottom: 30 }, label);

const column = (width, title, text, max, action) =>
  box({ position: 'absolute', left: 64, top: 60, width, height: H - 120, flexDirection: 'column', justifyContent: 'space-between' }, [
    box({ flexDirection: 'column' }, [
      box({ fontFamily: 'Unbounded', fontWeight: 700, fontSize: titleSize(title, width, max), lineHeight: 1.04, letterSpacing: '-0.035em' }, title),
      ...text,
    ]),
    box({ flexDirection: 'column' }, [button(action), signature()]),
  ]);

const line = (text, style) => box({ fontSize: 27, lineHeight: 1.38, color: DIM, marginTop: 24, ...style }, text);

export const homeImage = () =>
  render(
    lynx(800, { position: 'absolute', left: 700, top: -60 }),
    column(640, site.hero.heading, [line('Jakub Rekowski plans, builds, runs and designs software for busy places.', { fontSize: 30 })], 84, 'Book a 30-minute call'),
  );

/** Zrzut do podglądu: lokalny z public albo zmniejszona kopia obrazu z CDN w assets/og. */
const shotOf = async (project) => {
  const own = file(`src/assets/og/${project.id}.webp`);
  if (await fs.access(own).then(() => true, () => false)) return own;
  const local = project.id === 'notatype' ? '/work/notatype.webp' : project.screenshots?.find((s) => s.startsWith('/'));
  if (local) return file(`public${local}`);
  if (project.screenshots?.length) console.warn(`[og] ${project.id}: brak lokalnego zrzutu, dodaj src/assets/og/${project.id}.webp`);
  return null;
};

export const projectImage = async (project) => {
  // długi opis wszedłby na przycisk, wtedy zostaje pierwsze zdanie
  const text = project.summary.length > 140 ? project.summary.match(/^.*?\.(?=\s|$)/)[0] : project.summary;
  const by = line(`${project.org === 'Own product' ? 'Own product' : project.org}, ${project.year}`, { color: LIME, fontWeight: 600, marginTop: 20 });
  const action = demos[project.id] || project.id === 'notatype' ? 'Try the live demo' : 'See how it works';
  const shot = await shotOf(project);
  if (!shot) {
    return render(
      lynx(800, { position: 'absolute', left: 760, top: -60 }),
      column(680, project.name, [by, line(text, { maxWidth: 600, fontSize: 25 })], 64, action),
    );
  }
  // zrzut jako naklejka z białym brzegiem, wychodzi poza kadr
  const w = 860;
  const h = 538;
  const jpeg = await sharp(shot).resize(w * 2, h * 2, { fit: 'cover', position: 'left top' }).flatten({ background: BLACK }).jpeg({ quality: 88 }).toBuffer();
  return render(
    box({ position: 'absolute', left: 590, top: 82, padding: 12, background: '#f6f8f9', borderRadius: 30, transform: 'rotate(-4deg)' }, [
      picture(`data:image/jpeg;base64,${jpeg.toString('base64')}`, w, h, { borderRadius: 19 }),
    ]),
    column(490, project.name, [by, line(text, { fontSize: 24 })], 62, action),
  );
};
