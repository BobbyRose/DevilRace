// Definición de los pueblos y construcción de cada circuito (trazado + relieve).
import { clamp, lerp, smooth, rng, fbm } from './util.js';

export const HALF = 220;        // medio lado del terreno (m)
export const W = 6;             // medio ancho de pista (m)
export const LIMIT = W + 4.6;   // vallas
const CELL = 0.5, GN = HALF * 2 / CELL + 1;

export const VILLAGES = [
  { id: 'andalucia', name: 'Pueblo Blanco', place: 'Andalucía, España', laps: 2, seed: 11, skill: 0.74, style: 'andaluz',
    pts: [[-120, 70], [-50, 115], [30, 85], [95, 125], [145, 65], [95, 5], [130, -70], [55, -125], [-15, -75], [-90, -120], [-145, -50], [-95, 5]],
    feats: ['roller', 'table1', 'roller', 'table1', 'table2'], hills: 5, mountain: 90,
    blurb: 'Casas encaladas, olivos y sol de mediodía. Ideal para aprender.' },
  { id: 'mexico', name: 'Real del Cactus', place: 'Guanajuato, México', laps: 2, seed: 23, skill: 0.79, style: 'mexico',
    pts: [[-140, -95], [-145, 20], [-110, 125], [-55, 115], [-45, 35], [5, 0], [50, 50], [55, 125], [120, 135], [145, 60], [100, -20], [140, -100], [60, -135], [10, -75], [-60, -130]],
    feats: ['table1', 'whoops', 'double1', 'roller', 'table2', 'table1'], hills: 6, mountain: 120,
    blurb: 'Fachadas de mil colores, papel picado y tierra seca.' },
  { id: 'marruecos', name: 'La Medina Azul', place: 'Chefchaouen, Marruecos', laps: 2, seed: 37, skill: 0.84, style: 'marruecos',
    pts: [[-150, 0], [-125, 100], [-60, 135], [-20, 75], [40, 60], [80, 130], [145, 105], [140, 15], [75, -10], [60, -70], [130, -110], [70, -150], [-10, -120], [-35, -40], [-90, -70]],
    feats: ['table2', 'double1', 'whoops', 'table1', 'double1', 'table2'], hills: 8, mountain: 190,
    blurb: 'Callejones azules al atardecer, al pie de las montañas del Rif.' },
  { id: 'alpes', name: 'Aldea del Glaciar', place: 'Alpes, Suiza', laps: 3, seed: 41, skill: 0.88, style: 'alpes',
    pts: [[-145, 110], [-50, 140], [-15, 80], [45, 120], [130, 130], [140, 50], [60, 30], [50, -30], [135, -55], [130, -135], [40, -120], [-15, -60], [-60, -135], [-145, -110], [-125, -20], [-55, 15], [-85, 60]],
    feats: ['double1', 'table2', 'whoops', 'double2', 'roller', 'table2', 'step'], hills: 10, mountain: 330,
    blurb: 'Nieve, chalets de madera y barro helado que resbala.' },
  { id: 'japon', name: 'Aldea del Cerezo', place: 'Shirakawa-gō, Japón', laps: 3, seed: 59, skill: 0.92, style: 'japon',
    pts: [[-130, -130], [-145, -30], [-80, 5], [-145, 60], [-120, 140], [-30, 130], [-15, 50], [45, 35], [55, 115], [130, 140], [145, 45], [100, -15], [145, -80], [95, -145], [25, -125], [15, -50], [-45, -65], [-55, -135]],
    feats: ['double2', 'whoops', 'table2', 'step', 'double1', 'table3', 'whoops'], hills: 8, mountain: 230,
    blurb: 'Tejados de paja y cerezos en flor entre la niebla del alba.' },
  { id: 'infierno', name: 'Villa Infierno', place: 'El Inframundo', laps: 3, seed: 66, skill: 0.97, style: 'infierno',
    pts: [[-140, 0], [-140, 95], [-80, 145], [-45, 85], [0, 45], [40, 100], [90, 145], [145, 90], [105, 30], [145, -35], [120, -125], [50, -145], [35, -65], [-15, -30], [-50, -85], [-95, -145], [-145, -85]],
    feats: ['table3', 'double2', 'whoops', 'step', 'double2', 'table3', 'double1'], hills: 9, mountain: 260,
    blurb: 'La gran final. Ríos de lava, torres de basalto y los demonios más rápidos.' },
];

// Obstáculos: longitud total y altura h(x). La cara de salto es cóncava, como en un circuito real.
const ramp = (x, L, h) => h * Math.pow(clamp(x / L), 1.6);
const fall = (x, L, h) => h * (1 - smooth(0, L, x));
const table = (h, r, top, d) => ({ len: r + top + d, f: x => x < r ? ramp(x, r, h) : x < r + top ? h : fall(x - r - top, d, h) });
const dbl = (h, r, gap, d) => ({ len: r + gap + d, f: x => x < r ? ramp(x, r, h) : x < r + gap ? lerp(h, h * .96, (x - r) / gap) - h * .7 * Math.sin(Math.PI * (x - r) / gap) ** .7 : fall(x - r - gap, d, h * .96) });
const FEATS = {
  roller: { len: 28, f: x => .55 * (1 - Math.cos(x / 14 * 2 * Math.PI)) },
  whoops: { len: 42, f: x => .24 * (1 - Math.cos(x / 6 * 2 * Math.PI)) },
  table1: table(1.5, 7.5, 7, 11), table2: table(2.2, 9, 10, 14), table3: table(2.9, 11, 13, 17),
  double1: dbl(1.7, 8, 10, 12), double2: dbl(2.5, 10, 14, 16),
  step: { len: 46, f: x => x < 9 ? ramp(x, 9, 1.7) : x < 18 ? 1.7 : x < 25 ? 1.7 + ramp(x - 18, 7, 1.5) : x < 30 ? 3.2 : fall(x - 30, 16, 3.2) },
};

export function baseHeight(v, x, z) {
  const o = v.seed * 13.7;
  let h = (fbm(x / 110 + o, z / 110 - o, 3) - .5) * v.hills * 2;
  const r = Math.max(Math.hypot(x, z) - 215, 0);
  if (r > 0) h += v.mountain * smooth(0, 700, r) * (0.25 + 1.3 * Math.pow(fbm(x / 260 + o, z / 260 + o, 5), 1.5)) + Math.min(r * .06, 8);
  return h;
}

export function buildTrack(v) {
  // --- trazado: Catmull-Rom cerrada, remuestreada a ~1 m
  const P = v.pts, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      raw.push([f(0), f(1)]);
    }
  }
  // suavizado extra: abre las curvas demasiado cerradas
  for (let it = 0; it < 110; it++) for (let i = 0; i < raw.length; i++) { const a = raw.at(i - 1), c = raw[(i + 1) % raw.length]; raw[i] = [(a[0] + c[0]) / 2 * .5 + raw[i][0] * .5, (a[1] + c[1]) / 2 * .5 + raw[i][1] * .5]; }
  for (let it = 0; it < 500; it++) { // y localmente las horquillas con radio menor de 12 m
    let any = false; const m = raw.length, o = raw.slice();
    for (let i = 0; i < m; i++) {
      const a = o[(i + m - 4) % m], b = o[i], c = o[(i + 4) % m], h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]); let d = h2 - h1; d -= Math.round(d / 6.28319) * 6.28319;
      if (Math.abs(d) / (Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 + .01) < 1 / 12) continue; any = true;
      for (let k = -9; k <= 9; k++) { const j = (i + k + m) % m, p = o[(j + m - 1) % m], q = o[(j + 1) % m]; raw[j] = [o[j][0] * .5 + (p[0] + q[0]) * .25, o[j][1] * .5 + (p[1] + q[1]) * .25]; }
    }
    if (!any) break;
  }
  const cum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const N = Math.round(cum.at(-1)), len = cum.at(-1), step = len / N;
  let px = new Float32Array(N), pz = new Float32Array(N);
  for (let i = 0, j = 0; i < N; i++) { const s = i * step; while (cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length]; px[i] = lerp(a[0], b[0], t); pz[i] = lerp(a[1], b[1], t); }
  const at = i => ((i % N) + N) % N;
  const blur = (arr, r, it = 1) => { for (let q = 0; q < it; q++) { const o = arr.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += o[at(i + k)]; arr[i] = s / (2 * r + 1); } } return arr; };
  const curv = () => { const k = new Float32Array(N); for (let i = 0; i < N; i++) { const a = at(i - 3), b = at(i + 3), h1 = Math.atan2(px[i] - px[a], pz[i] - pz[a]), h2 = Math.atan2(px[b] - px[i], pz[b] - pz[i]); let d = h2 - h1; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; k[i] = d / (3 * step); } return blur(k, 3); };
  let K = curv();
  // --- empezar la vuelta en la recta más larga
  const straight = new Int32Array(N);
  for (let i = 0; i < N; i++) { let c = 0; while (c < 140 && Math.abs(K[at(i + c)]) < .018) c++; straight[i] = c; }
  let best = 0; for (let i = 0; i < N; i++) if (straight[i] > straight[best]) best = i;
  const start = at(best + Math.min(26, straight[best] >> 1));
  const rot = a => { const o = a.slice(); for (let i = 0; i < N; i++) o[i] = a[at(i + start)]; return o; };
  px = rot(px); pz = rot(pz); K = rot(K);
  const run = rot(straight);
  const tx = new Float32Array(N), tz = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1), dx = px[b] - px[a], dz = pz[b] - pz[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
  // --- perfil longitudinal
  const Y = new Float32Array(N); for (let i = 0; i < N; i++) Y[i] = baseHeight(v, px[i], pz[i]) + .15; blur(Y, 8, 3);
  const feat = new Float32Array(N), list = [];
  let q = 0;
  for (let i = 26; i < N - 34;) {
    const F = FEATS[v.feats[q % v.feats.length]];
    if (run[i] >= Math.min(F.len + 8, 138) && i + F.len < N - 30) { list.push({ i: i + 4, type: v.feats[q % v.feats.length], len: F.len }); for (let k = 0; k <= F.len; k++) feat[i + 4 + k] = F.f(k); q++; i += Math.ceil(F.len + 20); }
    else i += 2;
  }
  const bank = blur(K.slice(), 6, 2);
  const featAt = s => { const i = Math.floor(s), t = s - i; return lerp(feat[at(i)], feat[at(i + 1)], t); };
  const surf = (s, d) => { // altura de la pista en (s, d); d>0 = lado +X local (izquierda)
    const i = Math.floor(s), t = s - i, b = lerp(bank[at(i)], bank[at(i + 1)], t);
    const out = -Math.sign(b) * d, amt = clamp(Math.abs(b) * 26 - .25) * 1.9;
    return lerp(Y[at(i)], Y[at(i + 1)], t) + featAt(s) + amt * Math.pow(clamp((out + 1) / (W + 1)), 2) - .06 * amt;
  };
  // --- mapa de alturas
  const H = new Float32Array(GN * GN), D = new Float32Array(GN * GN).fill(99), S = new Float32Array(GN * GN);
  const R = W + 9;
  for (let i = 0; i < N; i++) {
    const j = at(i + 1), ax = px[i], az = pz[i], bx = px[j] - ax, bz = pz[j] - az, L2 = bx * bx + bz * bz;
    const x0 = Math.max(0, Math.floor((ax - R + HALF) / CELL)), x1 = Math.min(GN - 1, Math.ceil((ax + R + HALF) / CELL)), z0 = Math.max(0, Math.floor((az - R + HALF) / CELL)), z1 = Math.min(GN - 1, Math.ceil((az + R + HALF) / CELL));
    for (let zi = z0; zi <= z1; zi++) for (let xi = x0; xi <= x1; xi++) {
      const x = xi * CELL - HALF - ax, z = zi * CELL - HALF - az, t = clamp((x * bx + z * bz) / L2), ex = x - bx * t, ez = z - bz * t, d = Math.hypot(ex, ez), id = zi * GN + xi;
      if (d < Math.abs(D[id])) { D[id] = d * (Math.sign(ex * bz - ez * bx) || 1); S[id] = i + t; }
    }
  }
  for (let zi = 0; zi < GN; zi++) for (let xi = 0; xi < GN; xi++) {
    const id = zi * GN + xi, x = xi * CELL - HALF, z = zi * CELL - HALF, ad = Math.abs(D[id]);
    let h = baseHeight(v, x, z);
    if (ad < W + 7) { const inn = surf(S[id], clamp(D[id], -W, W)); h = lerp(inn, h, smooth(W, W + 6.5, ad)); if (ad < W) h += (fbm(x * .9, z * .9, 2) - .5) * .1; }
    H[id] = h;
  }
  const height = (x, z) => {
    const u = (x + HALF) / CELL, w = (z + HALF) / CELL;
    if (u < 0 || w < 0 || u >= GN - 1 || w >= GN - 1) return baseHeight(v, x, z);
    const i = u | 0, j = w | 0, fx = u - i, fz = w - j, a = j * GN + i;
    return (H[a] * (1 - fx) + H[a + 1] * fx) * (1 - fz) + (H[a + GN] * (1 - fx) + H[a + GN + 1] * fx) * fz;
  };
  const dist = (x, z) => { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? 99 : D[j * GN + i]; };
  // posición sobre la pista, buscando cerca del último índice conocido
  const locate = (x, z, hint, span = 8, out = {}) => {
    let bi = 0, bd = 1e9; const full = hint == null, from = full ? 0 : -span, to = full ? N : span + 1, h0 = full ? 0 : Math.floor(hint);
    for (let k = from; k < to; k++) { const i = at(h0 + k), d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const dx = x - px[bi], dz = z - pz[bi];
    out.i = bi; out.s = at(bi) + clamp(dx * tx[bi] + dz * tz[bi], -.5, .5) / step; out.d = dx * tz[bi] - dz * tx[bi]; return out;
  };
  const point = (s, d = 0) => { const i = Math.floor(s), t = s - i, a = at(i), b = at(i + 1), X = lerp(tx[a], tx[b], t), Z = lerp(tz[a], tz[b], t); return { x: lerp(px[a], px[b], t) + Z * d, z: lerp(pz[a], pz[b], t) - X * d, yaw: Math.atan2(X, Z) }; };
  return { v, N, len, step, px, pz, tx, tz, K, feat, list, height, dist, locate, point, at, icy: v.style === 'alpes' };
}
