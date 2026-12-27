/**
 * Kształt wycięcia naklejki: gładka obwódka o stałej grubości, bez dziur w środku.
 * Liczona z odległości od rysunku w siatce 1 piksel na jednostkę, a potem płynnie powiększana.
 */
const FAR = 1e12;

/** Kwadrat odległości do najbliższego punktu siatki, w jednym wymiarze (Felzenszwalb, Huttenlocher). */
const distance1d = (grid, offset, stride, length, f, v, z) => {
  for (let i = 0; i < length; i++) f[i] = grid[offset + i * stride];
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < length; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  for (let q = 0, i = 0; q < length; q++) {
    while (z[i + 1] < q) i++;
    grid[offset + q * stride] = f[v[i]] + (q - v[i]) ** 2;
  }
};

/** Odległość każdego punktu od obszaru, w którym cover > 0.5. Częściowe pokrycie daje dokładność poniżej piksela. */
const distanceTo = (cover, w, h) => {
  const grid = new Float64Array(w * h);
  for (let i = 0; i < grid.length; i++) {
    const a = cover[i];
    grid[i] = a >= 1 ? 0 : a > 0.02 ? Math.max(0, 0.5 - a) ** 2 : FAR;
  }
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const v = new Uint16Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) distance1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) distance1d(grid, y * w, 1, w, f, v, z);
  for (let i = 0; i < grid.length; i++) grid[i] = Math.sqrt(grid[i]);
  return grid;
};

/** Zalewa wszystko, do czego nie da się dojść od brzegu. */
const fillHoles = (inside, w, h) => {
  const outside = new Uint8Array(w * h);
  const stack = [0]; // róg siatki jest zawsze pusty
  outside[0] = 1;
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j >= 0 && j < outside.length && !outside[j] && inside[j] <= 0) {
        outside[j] = 1;
        stack.push(j);
      }
    }
  }
  // tylko wnętrza dziur; punkty przy samym brzegu zostają z dokładną wartością
  for (let i = 0; i < outside.length; i++) if (!outside[i] && inside[i] <= 0) inside[i] = 1;
};

/** Rozmycie pola odległości. Proste krawędzie zostają na miejscu, znikają drobne kanty na łukach. */
const soften = (grid, w, h, radius) => {
  const line = new Float64Array(Math.max(w, h));
  const pass = (offset, stride, length) => {
    for (let i = 0; i < length; i++) line[i] = grid[offset + i * stride];
    const at = (i) => line[Math.min(length - 1, Math.max(0, i))];
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += at(i);
    for (let i = 0; i < length; i++) {
      grid[offset + i * stride] = sum / (radius * 2 + 1);
      sum += at(i + radius + 1) - at(i - radius);
    }
  };
  for (let n = 0; n < 2; n++) {
    for (let x = 0; x < w; x++) pass(x, w, h);
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
  }
};

/**
 * @param art rysunek
 * @param W,H rozmiar w jednostkach
 * @param border grubość obwódki
 * @param closing zatoki węższe niż dwa razy tyle zostają wypełnione
 * @returns canvas wielkości art, biały kształt wycięcia
 */
export const outline = (art, W, H, border, closing, color) => {
  const pad = Math.ceil(closing) + 4;
  const w = Math.ceil(W) + pad * 2;
  const h = Math.ceil(H) + pad * 2;
  const small = Object.assign(document.createElement('canvas'), { width: w, height: h });
  let ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art, pad, pad, W, H);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const cover = new Float32Array(w * h);
  for (let i = 0; i < cover.length; i++) cover[i] = pixels[i * 4 + 3] / 255;

  // poszerz o obwódkę i zapas, wypełnij dziury, a potem cofnij o zapas
  const grown = distanceTo(cover, w, h);
  const empty = new Float32Array(w * h);
  for (let i = 0; i < grown.length; i++) grown[i] = border + closing - grown[i];
  fillHoles(grown, w, h);
  for (let i = 0; i < grown.length; i++) empty[i] = Math.min(1, Math.max(0, 0.5 - grown[i]));
  const inner = distanceTo(empty, w, h);
  soften(inner, w, h, 4);

  const scale = art.width / W;
  const result = Object.assign(document.createElement('canvas'), { width: art.width, height: art.height });
  ctx = result.getContext('2d');
  const image = ctx.createImageData(result.width, result.height);
  const [r, g, b] = color;
  for (let y = 0, o = 0; y < result.height; y++) {
    const v = (y + 0.5) / scale + pad - 0.5;
    const y0 = v | 0;
    const ty = v - y0;
    for (let x = 0; x < result.width; x++, o += 4) {
      const u = (x + 0.5) / scale + pad - 0.5;
      const x0 = u | 0;
      const tx = u - x0;
      const i = y0 * w + x0;
      const d = (inner[i] * (1 - tx) + inner[i + 1] * tx) * (1 - ty) + (inner[i + w] * (1 - tx) + inner[i + w + 1] * tx) * ty;
      image.data[o] = r;
      image.data[o + 1] = g;
      image.data[o + 2] = b;
      image.data[o + 3] = Math.min(1, Math.max(0, (d - closing) * scale + 0.5)) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return result;
};
