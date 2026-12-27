/**
 * Winyl: robi z rysunku naklejkę wyciętą po obrysie i rysuje ją w WebGL,
 * odklejaną od brzegu albo trzymaną w ręce.
 */
import { outline } from './outline.js';

export const MARGIN = 24; // miejsce na obwódkę i cień, w jednostkach naklejki

export const canvasOf = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

/** Obrys po pikselach nieprzezroczystych: punkty konturu i test trafienia. */
const trace = (canvas, scale) => {
  const w = Math.ceil(canvas.width / scale);
  const h = Math.ceil(canvas.height / scale);
  const ctx = canvasOf(w, h).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && data[(j * w + i) * 4 + 3] > 110;

  let startX = -1;
  let startY = 0;
  for (let j = 0; j < h && startX < 0; j++) {
    for (let i = 0; i < w; i++) if (on(i, j)) { startX = i; startY = j; break; }
  }

  const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const LEFT = [[0, -1], [0, 0], [-1, 0], [-1, -1]];
  const RIGHT = [[0, 0], [-1, 0], [-1, -1], [0, -1]];
  const path = [];
  let x = startX;
  let y = startY;
  let dir = 0;
  for (let n = 0; n < 9000; n++) {
    path.push([x, y]);
    if (on(x + LEFT[dir][0], y + LEFT[dir][1])) dir = (dir + 3) % 4;
    else if (!on(x + RIGHT[dir][0], y + RIGHT[dir][1])) dir = (dir + 1) % 4;
    x += STEP[dir][0];
    y += STEP[dir][1];
    if (x === startX && y === startY && n > 3) break;
  }

  const points = [];
  for (let i = 0; i < path.length; i += 2) {
    let a = 0;
    let b = 0;
    for (let j = -4; j <= 4; j++) {
      const p = path[(i + j + path.length) % path.length];
      a += p[0];
      b += p[1];
    }
    points.push([a / 9, b / 9]);
  }
  return { points, on: (u, v) => on(Math.floor(u * w), Math.floor(v * h)) };
};

/**
 * @param w,h rozmiar rysunku w jednostkach
 * @param scale piksele na jednostkę
 * @param draw rysuje w podanym kontekście, w jednostkach
 * @param border grubość białej obwódki
 * @param closing jak szerokie zatoki w obrysie wypełnić, zob. outline.js
 * @param color kolor winylu
 */
export const cutSticker = (w, h, scale, draw, border, closing, color = [246, 248, 249]) => {
  const W = w + MARGIN * 2;
  const H = h + MARGIN * 2;
  const art = canvasOf(W * scale, H * scale);
  let ctx = art.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, MARGIN * scale, MARGIN * scale);
  draw(ctx);

  // zatoki i dziury między literami są zalane, tak jak wycina się prawdziwe naklejki
  const image = outline(art, W, H, border, closing, color);
  ctx = image.getContext('2d');
  ctx.drawImage(art, 0, 0);
  // połysk winylu
  ctx.globalCompositeOperation = 'source-atop';
  const gloss = ctx.createLinearGradient(0, 0, art.width, art.height);
  gloss.addColorStop(0, '#ffffff26');
  gloss.addColorStop(0.42, '#ffffff08');
  gloss.addColorStop(0.425, '#ffffff00');
  gloss.addColorStop(1, '#00000024');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, art.width, art.height);

  // wersja leżąca na ścianie ma własny cień
  const flat = canvasOf(art.width, art.height);
  ctx = flat.getContext('2d');
  ctx.shadowColor = '#000000aa';
  ctx.shadowBlur = 5 * scale;
  ctx.shadowOffsetX = 1.2 * scale;
  ctx.shadowOffsetY = 2.6 * scale;
  ctx.drawImage(image, 0, 0);

  const shape = trace(image, scale);
  return {
    w: W,
    h: H,
    image,
    flat,
    on: shape.on,
    points: shape.points.map((p) => [p[0] - W / 2, p[1] - H / 2]),
  };
};

const VERTEX = `#version 300 es
in vec2 a;
uniform vec2 V, Ct, Hf;
out vec2 q;
void main() {
  q = a * Hf;
  vec2 p = (Ct + q) / V * 2. - 1.;
  gl_Position = vec4(p.x, -p.y, 0, 1);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D X;
uniform vec2 D, Sz;             // kierunek zagięcia, rozmiar w px
uniform float Fd, R, An;        // miejsce zagięcia, promień zwoju, obrót
uniform float Px;               // piksele ekranu na px CSS
uniform float H, C, Kb, Lod, U; // wysokość, cos obrotu, krzywizna, mipmapa, px na jednostkę
uniform int Md;                 // 1: odklejana, 2: w ręce
const float PI = 3.14159265;

vec2 uvo(vec2 p) {
  float c = cos(An), s = sin(An);
  return vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / Sz + .5;
}
vec4 tx(vec2 p, float l) {
  vec2 u = uvo(p);
  if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec4(0);
  return textureLod(X, u, max(0., Lod + l));
}
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void over(inout vec4 b, vec4 t) { b = t + b * (1. - t.a); }

vec4 front(vec2 p, vec3 n, float l) {
  vec4 c = tx(p, l);
  float d = dot(n, normalize(vec3(-.35, -.55, .78))) / .78;
  float sp = pow(max(0., dot(n, normalize(vec3(-.3, -.42, 1.)))), 40.) - pow(.885, 40.);
  c.rgb *= mix(1., clamp(d, .2, 1.25), .85);
  c.rgb += c.a * max(0., sp) * .38 * smoothstep(.0, .25, length(n.xy));
  return c;
}
vec4 back(vec2 p, vec3 n, float l) {
  vec4 t = tx(p, l);
  float d = max(0., dot(n, normalize(vec3(-.35, -.55, .78))));
  float grain = h1(floor(uvo(p) * Sz / U * 2.)) * .012;
  float edge = t.a - tx(p + vec2(1.6, 2.2) * U, 1.).a;
  vec3 c = vec3(.955, .96, .965) * (.36 + .74 * d) + grain;
  c -= clamp(edge, 0., 1.) * .16;
  vec3 print = t.a > .01 ? tx(p, 1.5).rgb / max(t.a, .05) : vec3(1);
  c *= mix(1., dot(print, vec3(.3, .55, .15)), .04);
  c += pow(max(0., dot(n, normalize(vec3(-.22, -.34, 1.)))), 70.) * .10;
  return vec4(min(c, 1.) * t.a, t.a);
}

void peeled() {
  float u = dot(q, D) - Fd;
  // na brzegu zwoju winyl ustawia się bokiem: grafika jest ściśnięta, a krawędź zanika na szerokości piksela
  float rim = clamp((R - u) * Px + .5, 0., 1.);
  float e = clamp(u / R, 0., .998), sq = u > 0. ? -.5 * log2(1. - e * e) : 0.;
  if (u < 0.) o = front(q, vec3(0, 0, 1), 0.);
  // cień: rzut uniesionej części, tym bardziej rozmyty, im wyżej
  float sh = 0., ao = 0., ct = 0., j = h1(q) * 6.283;
  vec2 ld = vec2(.42, .62);
  for (int i = 0; i < 36; i++) {
    float r = sqrt((float(i) + .5) / 36.), a = float(i) * 2.39996 + j;
    vec2 ds = vec2(cos(a), sin(a)) * r;
    vec2 k = q - ld * R * 1.75 + ds * R * 1.15;
    float w = dot(k, D) - Fd;
    if (w < R) {
      float s = w > 0. ? R * (PI - asin(w / R)) : PI * R - w;
      sh += tx(k + D * (s - w), 3.).a;
    }
    k = q - ld * R * .45 + ds * R * .5;
    w = dot(k, D) - Fd;
    if (w < R && w > -R * .25) {
      float s = w > 0. ? R * asin(w / R) : w;
      ao += tx(k + D * (s - w), 2.).a * smoothstep(-R * .25, R * .3, w);
    }
  }
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785;
    vec2 k = q - vec2(1.2, 2.6) * U + vec2(cos(a), sin(a)) * 2.2 * U;
    if (dot(k, D) < Fd) ct += tx(k, 2.).a / 8.;
  }
  float S = max(clamp(sh / 36. * .62, 0., .62), clamp(ao / 36. * .7, 0., .7));
  vec4 b = vec4(0, 0, 0, max(S, ct * .55 * (1. - o.a)));
  if (o.a > 0.) {
    vec4 f = o;
    f.rgb *= 1. - S;
    over(b, f);
  }
  o = b;
  if (u >= 0. && rim > 0.) {
    float s = R * asin(e), f = s / R;
    vec4 c = front(q + D * (s - u), vec3(-D * sin(f), cos(f)), sq);
    c.rgb *= mix(1., .42, smoothstep(.0, 1.5, f)) * (1. - S * (1. - smoothstep(0., 1.2, f)));
    over(o, c * rim);
  }
  if (rim > 0.) {
    float s = u > 0. ? R * (PI - asin(e)) : PI * R - u, f = min(s / R, PI);
    // za zagięciem winyl prostuje się powoli
    float ex = max(0., s - PI * R) / R, tl = exp(-ex * .55) * .62;
    vec3 n = u > 0. ? vec3(D * sin(f), -cos(f)) : vec3(0, 0, 1);
    n = normalize(n + vec3(-D * tl * smoothstep(0., .6, ex) * .55, 0.));
    over(o, back(q + D * (s - u), n, sq) * rim);
  }
}

void held() {
  float c = abs(C) < .03 ? .03 * (C < 0. ? -1. : 1.) : C;
  float sh = 0., bl = 1.6 * U + H * .42;
  for (int i = 0; i < 36; i++) {
    float r = sqrt((float(i) + .5) / 36.), a = float(i) * 2.39996;
    vec2 k = q - vec2(1.2, 2.6) * U - vec2(.42, .62) * H + vec2(cos(a), sin(a)) * r * bl;
    float u = dot(k, D);
    sh += tx(k + D * (u / c - u), H > 8. * U ? 3. : 2.).a;
  }
  o = vec4(0, 0, 0, sh / 36. * mix(.6, .46, clamp(H / 60., 0., 1.)));
  // wygięcie po łuku: długość winylu się nie zmienia, więc grafika się nie rozciąga
  float u = dot(q, D), s = u / c;
  if (abs(Kb) > 1e-7) s = asin(clamp(Kb * s, -.98, .98)) / Kb;
  vec3 n = normalize(vec3(D * (-Kb * s * 1.6 + sqrt(max(0., 1. - c * c)) * sign(c) * .8), max(.12, abs(c))));
  vec2 p = q + D * (s - u);
  float l = -log2(max(.03, abs(c)));
  over(o, c > 0. ? front(p, n, l) : back(p, n, l));
}

void main() {
  o = vec4(0);
  if (Md == 1) peeled(); else held();
}`;

/** Rysownik WebGL2. Zwraca null, gdy przeglądarka go nie ma. */
export const createRenderer = (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const locations = {};
  const at = (name) => (locations[name] ??= gl.getUniformLocation(program, name));
  const textures = new WeakMap();
  const texture = (image) => {
    let t = textures.get(image);
    if (!t) {
      t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textures.set(image, t);
    }
    return t;
  };

  let ratio = 1;
  const renderer = {
    dead: false,
    begin(w, h, dpr) {
      ratio = dpr;
      const W = Math.round(w * dpr);
      const H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at('V'), w, h);
    },
    draw(sticker, values) {
      gl.bindTexture(gl.TEXTURE_2D, texture(sticker.image));
      const width = sticker.w * values.U;
      const all = {
        Px: ratio, D: [1, 0], Fd: 0, R: 1, H: 0, C: 1, Kb: 0,
        Lod: Math.log2(sticker.image.width / (width * ratio)),
        Sz: [width, sticker.h * values.U],
        ...values,
      };
      for (const [name, value] of Object.entries(all)) {
        if (name === 'Md') gl.uniform1i(at(name), value);
        else if (Array.isArray(value)) gl.uniform2f(at(name), value[0], value[1]);
        else gl.uniform1f(at(name), value);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    renderer.dead = true;
  });
  return renderer;
};
