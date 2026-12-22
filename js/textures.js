// Texturas procedurales con mapa de normales (no hay que descargar ninguna imagen)
import * as THREE from 'three';
import { clamp, lerp, noise as vnoise, rng, smooth } from './util.js';
// ruido de gradiente: sin el aspecto de cuadrícula del ruido de valor
const GR = Array.from({ length: 64 }, (_, i) => [Math.cos(i * 2.399), Math.sin(i * 2.399)]);
function noise(x, y, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, m = period ? v => ((v % period) + period) % period : v => v;
  const g = (a, b, dx, dy) => { const v = GR[Math.floor(vnoise(m(a) + 1000, m(b) + 1000) * 63.99)]; return v[0] * dx + v[1] * dy; };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return clamp(.5 + .75 * lerp(lerp(g(xi, yi, fx, fy), g(xi + 1, yi, fx - 1, fy), u), lerp(g(xi, yi + 1, fx, fy - 1), g(xi + 1, yi + 1, fx - 1, fy - 1), u), v));
}
function fbm(x, y, oct = 4, period = 0) { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, period); n += a; a *= .5; x *= 2; y *= 2; period *= 2; } return s / n; }
const cache = {};
const finish = (t, aniso = 8) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
// fn(u,v) -> [r,g,b,altura] en 0..1
function make(key, size, fn, bump = 2) {
  if (cache[key]) return cache[key];
  const H = new Float32Array(size * size), c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = c.height = n.width = n.height = size;
  const cx = c.getContext('2d'), nx = n.getContext('2d'), ci = cx.createImageData(size, size), ni = nx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, r = fn(x / size, y / size); ci.data[i * 4] = clamp(r[0]) * 255; ci.data[i * 4 + 1] = clamp(r[1]) * 255; ci.data[i * 4 + 2] = clamp(r[2]) * 255; ci.data[i * 4 + 3] = 255; H[i] = r[3]; }
  const k = bump * size / 128;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * k, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * k, l = 1 / Math.hypot(dx, dy, 1); ni.data[i * 4] = (-dx * l * .5 + .5) * 255; ni.data[i * 4 + 1] = (dy * l * .5 + .5) * 255; ni.data[i * 4 + 2] = (l * .5 + .5) * 255; ni.data[i * 4 + 3] = 255; }
  cx.putImageData(ci, 0, 0); nx.putImageData(ni, 0, 0);
  const map = finish(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; return cache[key] = { map, normalMap: finish(new THREE.CanvasTexture(n)) };
}
const g3 = (v, h) => [v, v, v, h];
// puntos tipo guijarros
const cells = (u, v, n) => { const noise = vnoise; const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let b = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = ((xi + i) % n + n) % n, cy = ((yi + j) % n + n) % n, px = xi + i + noise(cx * 7.1 + .5, cy * 3.3 + .5), py = yi + j + noise(cx * 5.7 + 9.5, cy * 8.9 + 4.5), d = Math.hypot(px - x, py - y); if (d < b) { b = d; id = noise(cx * 3.7 + .3, cy * 9.1 + .7); } } return [b, id]; };
export const TEX = {
  // blanco-gris: el color lo ponen los vértices
  dirt: () => make('dirt', 512, (u, v) => { const a = fbm(u * 8, v * 8, 5, 8), f = fbm(u * 40, v * 40, 2, 40), [d, id] = cells(u, v, 26), st = id > .66 ? smooth(.12 + (id - .6) * .7, .06, d) : 0; const t = .5 + (a - .5) * .9 + (f - .5) * .3 + .1; return g3(lerp(t, .55 + id * .5, st * .75), a * 1.1 + f * .4 + st * .3); }, 1.7),
  track: () => make('track', 512, (u, v) => { // u = ancho de pista, v = avance
    const w = (fbm(v * 4, 3.5, 3, 4) - .5) * .05; let rut = 0; for (const [c, s, k] of [[.24, .03, .7], [.36, .035, 1], [.47, .03, .8], [.6, .04, 1], [.73, .03, .7]]) { const x = (u + w - c) / s; rut = Math.max(rut, Math.exp(-x * x) * k * (.6 + .6 * noise(v * 6 + c * 40, c * 9, 0) * (1 - Math.abs(v - .5) * 2) + .2)); }
    const tr = Math.sin((v * 72 + fbm(u * 8, v * 8, 2, 8) * 5) * Math.PI * 2) * rut * .05, a = fbm(u * 10, v * 10, 5, 10), f = fbm(u * 56, v * 56, 2, 56), [d, id] = cells(u, v, 30), st = id > .7 ? smooth(.1 + (id - .6) * .6, .05, d) * clamp(1 - rut) : 0;
    return g3(lerp(.7 + (a - .5) * .9 + (f - .5) * .3 - rut * .16, .9, st * .5), a * 1.2 + f * .45 - rut * .7 + tr + st * .25); }, 1.5),
  grass: () => make('grass', 512, (u, v) => { const a = fbm(u * 6, v * 6, 4, 6), b = fbm(u * 64 , v * 32, 3, 32) * .6 + fbm(u * 32, v * 64, 3, 32) * .4; return g3(.62 + (a - .5) * .7 + (b - .5) * .95, a * .5 + b * 1.1); }, 1.5),
  snow: () => make('snow', 256, (u, v) => { const a = fbm(u * 5, v * 5, 5, 5), f = fbm(u * 40, v * 40, 2, 40); return g3(.84 + a * .16 + f * .04, a + f * .15); }, 1.6),
  rock: () => make('rock', 512, (u, v) => { const a = fbm(u * 5, v * 5, 6, 5), r = 1 - Math.abs(fbm(u * 7 + 3, v * 7, 5, 7) * 2 - 1); return g3(.35 + a * .5 + r * .18 - .06, a + r * .5); }, 4),
  plaster: () => make('plaster', 256, (u, v) => { const a = fbm(u * 5, v * 5, 5, 5), f = fbm(u * 30, v * 30, 2, 30), st = smooth(.55, .8, fbm(u * 7, v * 2, 3, 0) * smooth(0, .1, Math.min(u, 1 - u, v, 1 - v))); return g3(.9 + (a - .5) * .22 + (f - .5) * .1 - st * .07, a * .5 + f * .25); }, .8),
  tiles: () => make('tiles', 256, (u, v) => { const n = 8, x = u * n, row = Math.floor(v * 6), fy = v * 6 - row, id = noise(Math.floor(x) * 3.3 + .4, row * 5.1 + .4), c = Math.abs(Math.sin(x * Math.PI)); return g3((.55 + id * .4) * (.45 + c * .55) * (.6 + .4 * smooth(0, .25, fy)) + .06 * fbm(u * 20, v * 20, 2, 20), c * .8 + fy * .35); }, 3),
  wood: () => make('wood', 256, (u, v) => { const n = 6, x = u * n, i = Math.floor(x), f = x - i, id = noise(i * 7.7 + .5, 1.5), gr = fbm(u * 60, v * 3 + id * 20, 3, 0), gap = smooth(0, .06, Math.min(f, 1 - f)); return g3((.5 + id * .28 + gr * .32) * (.35 + .65 * gap), gap * .8 + gr * .25); }, 2.5),
  stone: () => make('stone', 256, (u, v) => { const r = 7, y = v * r, j = Math.floor(y), fy = y - j, x = u * 4 + (j % 2) * .5, i = Math.floor(x), fx = x - i, id = noise((i % 4) * 5.3 + .5, j * 3.1 + .5), e = Math.min(smooth(0, .07, Math.min(fx, 1 - fx)), smooth(0, .13, Math.min(fy, 1 - fy))), a = fbm(u * 12, v * 12, 4, 12); return g3((.5 + id * .35 + a * .25 - .05) * (.45 + .55 * e), e * .8 + a * .4); }, 3),
  thatch: () => make('thatch', 256, (u, v) => { const s = noise(u * 120, v * 9, 0) * .6 + noise(u * 50, v * 5, 0) * .4, b = smooth(0, .12, (v * 4) % 1); return g3((.6 + (s - .5) * 1.1) * (.7 + .3 * b), s * .9 + b * .3); }, 2.6),
};
// racimo de hojas con transparencia
export function leaves(kind) {
  const k = 'leaf' + kind; if (cache[k]) return cache[k];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(kind.length * 77 + kind.charCodeAt(0));
  const leaf = (px, py, a, l, w, col) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, l * .45, 0, l); x.quadraticCurveTo(-w, l * .45, 0, 0); x.fill(); x.restore(); };
  if (kind === 'pine' || kind === 'dead') {
    x.strokeStyle = kind === 'dead' ? '#554' : '#54402c'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 254); x.lineTo(128, 10); x.stroke();
    for (let y = 8; y < 250; y += 9) for (const s of [-1, 1]) { const L = 30 + (y / 250) * 78 * (kind === 'dead' ? .8 : 1), dx = s * L, dy = L * .32; x.lineWidth = kind === 'dead' ? 3 : 2; x.strokeStyle = kind === 'dead' ? '#554' : '#4b3a28'; x.beginPath(); x.moveTo(128, y); x.lineTo(128 + dx, y + dy); x.stroke(); if (kind !== 'dead') for (let t = 0; t < 1; t += .045) for (const q of [-1, 1]) { const v = 105 + r() * 110 | 0; x.strokeStyle = `rgb(${v * .62 | 0},${v},${v * .62 | 0})`; x.lineWidth = 2.6; const ax = 128 + dx * t, ay = y + dy * t; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + s * 9 + r() * 4, ay + q * 11 + 3); x.stroke(); } }
  } else if (kind === 'palm') {
    x.strokeStyle = '#8a8a50'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 6); x.stroke();
    for (let y = 6; y < 240; y += 5) for (const s of [-1, 1]) { const v = 130 + r() * 90 | 0; leaf(128, y, -s * (1.05 + .25 * r()), 55 + 60 * Math.sin(y / 256 * 3), 5, `rgb(${v * .75 | 0},${v},${v * .5 | 0})`); }
  } else if (kind === 'grass') { for (let i = 0; i < 90; i++) { const v = 110 + r() * 130 | 0, bx = 30 + r() * 196; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 3 + r() * 3; x.beginPath(); x.moveTo(bx, 256); x.quadraticCurveTo(bx + (r() - .5) * 30, 150, bx + (r() - .5) * 110, 20 + r() * 120); x.stroke(); } }
  else { // hojas anchas, olivo o flor: en grises, teñidas por instancia
    x.strokeStyle = '#6b5a48'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(i * .7) * 95, 128 + Math.sin(i * .7) * 95); x.stroke(); }
    const n = kind === 'olive' ? 420 : kind === 'flower' ? 300 : 330; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 108, v = 120 + r() * 135 | 0; if (kind === 'flower') { x.fillStyle = `rgb(${v / 3 + 170 | 0},${v / 3 + 165 | 0},${v / 3 + 170 | 0})`; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(128 + Math.cos(a) * d + Math.cos(q * 1.257) * 5, 128 + Math.sin(a) * d + Math.sin(q * 1.257) * 5, 5, 0, 7); x.fill(); } } else leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r() * 6.28, kind === 'olive' ? 22 : 26, kind === 'olive' ? 5 : 11, `rgb(${v},${v},${v})`); }
  }
  // rellenar el RGB transparente evita bordes blancos
  const im = x.getImageData(0, 0, S, S); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) { im.data[i] = im.data[i + 1] = im.data[i + 2] = 110; im.data[i + 3] = 1; } x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return cache[k] = t;
}
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
