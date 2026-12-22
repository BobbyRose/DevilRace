// Moto de cross y piloto demonio, modelados por código. Origen = centro de masas de la moto.
import * as THREE from 'three';
import { GB, mat4, vertexMaterial, box, cyl, sph, rod, tube, prof, sculpt } from './geo.js';
import { canvasTex } from './textures.js';
import { clamp, damp, fbm, rng, lerp } from './util.js';
import { item } from './catalog.js';
const CC = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z), MAT = vertexMaterial({ envMapIntensity: 1 }), DBL = vertexMaterial({ side: THREE.DoubleSide });
const STEEL = { c: '#9aa0a6', r: .32, mt: 1 }, DARK = { c: '#1b1c1e', r: .55, mt: .5 }, RUB = { c: '#121212', r: .93 }, GOLD = { c: '#a8752a', r: .3, mt: 1 };
const mesh = (gb, m = MAT) => { const o = new THREE.Mesh(gb.build(), m); o.castShadow = true; o.receiveShadow = true; return o; };
const RAKE = -.37, HEAD = V(0, .26, .43), PIV = V(0, -.33, -.1), PEG = V(.2, -.42, -.04);

let wheelGeo = {};
function wheel(rear) {
  if (wheelGeo[rear]) return wheelGeo[rear];
  const g = new GB(), R = .34, tw = rear ? .062 : .045, rr = R - tw * .95, ry = [0, Math.PI / 2, 0];
  g.add(new THREE.TorusGeometry(rr, tw * .86, 10, 40), { ...RUB, m: mat4([0, 0, 0], ry, [1, 1, rear ? 1.1 : 1]) });
  for (let i = 0; i < 34; i++) for (const k of i % 2 ? [-.62, .62] : [-.95, 0, .95]) { const a = i / 34 * 6.283, r = R - .006 - Math.abs(k) * tw * .32; g.add(box(tw * .5, .024, .03), { ...RUB, c: '#1a1917', m: mat4([k * tw * .92, Math.cos(a) * r, Math.sin(a) * r], [a, 0, -k * .7]) }); }
  g.add(new THREE.TorusGeometry(rr - tw * .8, .011, 6, 40), { c: '#22252a', r: .3, mt: .9, m: mat4([0, 0, 0], ry, [1, 1, 3]) });
  for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? .5 : -.5), q = rr - tw * .8; g.add(rod([s * .045, Math.cos(b) * .05, Math.sin(b) * .05], [0, Math.cos(a) * q, Math.sin(a) * q], .0028, .0028, 4), STEEL); }
  g.add(cyl(.05, .05, .12, 16), { ...GOLD, m: mat4([0, 0, 0], [0, 0, Math.PI / 2]) });
  const disc = new THREE.RingGeometry(.07, rear ? .1 : .125, 32); for (const s of [-1, 1]) g.add(disc, { ...STEEL, m: mat4([-.062, 0, 0], [0, s * Math.PI / 2, 0]) });
  if (rear) g.add(cyl(.105, .105, .008, 30), { ...STEEL, r: .4, m: mat4([.066, 0, 0], [0, 0, Math.PI / 2]) });
  return wheelGeo[rear] = g.build();
}
function plate(num, fg = '#111', bg = '#f4f1e8') { return canvasTex(128, 128, (x, w) => { x.fillStyle = bg; x.fillRect(0, 0, w, w); x.fillStyle = fg; x.font = '900 86px "Saira Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 64, 70); }); }

function chassis(B) {
  const g = new GB(), P1 = { c: B.c, r: .28 }, P2 = { c: B.c2, r: .32 }, FR = { c: '#8b9097', r: .38, mt: .9 };
  for (const s of [-1, 1]) { // bastidor perimetral, radiadores, plásticos laterales
    g.add(tube([[0, .27, .4], [s * .1, .2, .26], [s * .135, .02, .02], [s * .11, -.2, -.12], [s * .09, -.36, -.12]], .024, 18, 8), FR);
    g.add(tube([[s * .02, .1, .4], [s * .06, -.12, .37], [s * .09, -.36, .22], [s * .09, -.42, -.1]], .015, 14, 7), FR);
    g.add(tube([[s * .1, .13, .02], [s * .09, .16, -.3], [s * .07, .2, -.56]], .012, 10, 6), DARK);
    g.add(prof([[.06, .1], [.2, .27], [.42, .24], [.52, .07], [.4, -.1], [.27, -.05], [.14, .0]], .03, .012), { ...P1, m: mat4([s * .18, 0, 0], [0, s * -.1, s * .06]) });
    g.add(prof([[.16, .12], [.32, .17], [.46, .08], [.38, -.03], [.28, .03]], .016, .006), { ...P2, m: mat4([s * .2, 0, 0], [0, s * -.1, s * .06]) });
    g.add(box(.045, .24, .11), { c: '#6d7278', r: .5, mt: .8, m: mat4([s * .12, .02, .31]) });
    for (let i = 0; i < 7; i++) g.add(box(.05, .006, .115), { ...DARK, m: mat4([s * .12, -.08 + i * .033, .312]) });
    g.add(prof([[-.6, .24], [-.3, .18], [-.12, .16], [-.14, -.02], [-.32, .0], [-.52, .13]], .018, .007), { ...P2, m: mat4([s * .115, 0, 0], [0, s * .05, s * -.06]) });
    g.add(rod([s * .09, -.42, -.04], [s * .25, -.42, -.04], .014), STEEL); for (let i = 0; i < 5; i++) g.add(box(.012, .02, .05), { ...STEEL, m: mat4([s * (.17 + i * .02), -.405, -.04]) });
  }
  // depósito, asiento, guardabarros trasero
  g.add(prof([[.0, .1], [.02, .22], [.16, .31], [.34, .3], [.42, .22], [.3, .08]], .19, .06), P1); g.add(cyl(.035, .035, .03, 14), { ...DARK, m: mat4([0, .315, .26]) });
  g.add(prof([[-.6, .24], [-.42, .27], [-.1, .22], [.12, .28], [.17, .3], [.1, .2], [-.12, .13], [-.55, .17]], .15, .035), { c: '#17181a', r: .85 });
  g.add(prof([[-.36, .15], [-.6, .22], [-.92, .34], [-.96, .33], [-.7, .18], [-.4, .1]], .17, .03), P1);
  // motor
  g.add(box(.2, .22, .3), { c: '#4b4e53', r: .45, mt: .85, m: mat4([0, -.3, .02]) }); for (const s of [-1, 1]) { g.add(cyl(.105, .115, .05, 22), { c: '#73777d', r: .35, mt: .9, m: mat4([s * .12, -.31, .06], [0, 0, Math.PI / 2]) }); g.add(cyl(.075, .08, .06, 18), { ...GOLD, m: mat4([s * .115, -.28, -.1], [0, 0, Math.PI / 2]) }); }
  g.add(cyl(.075, .08, .26, 18), { c: '#5a5d62', r: .45, mt: .85, m: mat4([0, -.08, .12], [.28, 0, 0]) }); for (let i = 0; i < 7; i++) g.add(cyl(.105, .105, .01, 18), { c: '#7b7f85', r: .4, mt: .9, m: mat4([0, -.17 + i * .03, .095 + i * .0085], [.28, 0, 0]) }); g.add(box(.13, .07, .17), { c: B.c2, r: .4, mt: .4, m: mat4([0, .06, .16], [.28, 0, 0]) });
  g.add(prof([[-.1, -.46], [.25, -.46], [.38, -.3], [.36, -.28], [.22, -.42], [-.1, -.42]], .2, .01, false), DARK);
  // escape con silenciador
  g.add(tube([[0, .0, .22], [-.08, -.12, .4], [-.13, -.34, .3], [-.15, -.34, .1], [-.14, -.12, -.06], [-.13, .02, -.25]], .024, 30, 10), { c: '#8c6a4c', r: .3, mt: 1 });
  g.add(cyl(.05, .042, .36, 18), { c: '#b9bdc3', r: .28, mt: 1, m: mat4([-.15, .1, -.46], [-1.28, 0, 0]) }); g.add(cyl(.028, .05, .05, 16), { ...DARK, m: mat4([-.15, .163, -.655], [-1.28, 0, 0]) });
  // amortiguador trasero
  g.add(rod([0, .08, -.06], [0, -.26, -.17], .013), STEEL); g.add(tube(Array.from({ length: 57 }, (_, i) => { const a = i / 8 * 6.283, t = i / 56; return [Math.cos(a) * .034, .05 - t * .24, -.07 - t * .085 + Math.sin(a) * .034]; }), .007, 150, 5), { c: B.c2 === '#f3efe8' ? '#ffcf1a' : B.c2, r: .4 });
  return g;
}
function fork(B) {
  const g = new GB(); // coordenadas del tren delantero (eje -Y = hacia la rueda)
  for (const s of [-1, 1]) { g.add(rod([s * .1, .1, 0], [s * .1, -.42, 0], .027, .027, 14), GOLD); g.add(box(.05, .05, .09), { ...STEEL, c: '#30343a', m: mat4([s * .1, .02, -.01]) }); }
  for (const y of [.07, -.12]) g.add(box(.25, .035, .08), { c: '#30343a', r: .35, mt: .9, m: mat4([0, y, 0]) });
  g.add(tube([[-.4, .235, -.12], [-.26, .24, -.07], [-.12, .16, -.01], [0, .15, 0], [.12, .16, -.01], [.26, .24, -.07], [.4, .235, -.12]], .012, 40, 8), { ...STEEL, c: '#25272b' });
  g.add(rod([-.13, .215, -.03], [.13, .215, -.03], .024, .024, 12), { c: B.c, r: .8 });
  for (const s of [-1, 1]) { g.add(rod([s * .28, .24, -.077], [s * .4, .235, -.12], .019, .019, 10), RUB); g.add(rod([s * .27, .235, -.05], [s * .39, .22, -.06], .006), STEEL); g.add(sculpt(.1, [.9, .55, .32], [], 14, 10), { c: B.c2, r: .35, m: mat4([s * .33, .235, -.02], [0, s * -.2, 0]) }); }
  g.add(prof([[-.2, .03], [.08, .06], [.36, -.02], [.62, -.17], [.6, -.19], [.3, -.05], [-.18, .0]], .16, .022), { c: B.c, r: .28, m: mat4([0, -.13, .05], [.32, 0, 0]) });
  return g;
}
function forkLow() { const g = new GB(); for (const s of [-1, 1]) { g.add(rod([s * .1, .05, 0], [s * .1, .5, 0], .019, .019, 12), { ...STEEL, r: .12 }); g.add(rod([s * .1, -.03, 0], [s * .1, .2, 0], .027, .024, 12), { c: '#2a2d32', r: .4, mt: .7 }); g.add(prof([[-.01, -.03], [.05, .0], [.05, .3], [.02, .42], [-.0, .3]], .02, .006), { c: '#e8e6e0', r: .4, m: mat4([s * .12, 0, .0]) }); } g.add(rod([-.13, 0, 0], [.13, 0, 0], .012), STEEL); g.add(box(.03, .09, .05), { ...DARK, m: mat4([-.07, .06, -.1]) }); return g; }
function swing() { const g = new GB(); for (const s of [-1, 1]) g.add(prof([[0, .03], [.05, .0], [0, -.035], [-.3, -.03], [-.6, -.025], [-.63, .0], [-.6, .025], [-.3, .045]], .03, .008), { c: '#a4a9af', r: .35, mt: .9, m: mat4([s * .095, 0, 0]) }); g.add(box(.17, .07, .09), { c: '#a4a9af', r: .35, mt: .9, m: mat4([0, 0, -.1]) }); g.add(rod([-.12, 0, -.6], [.12, 0, -.6], .012), STEEL); for (const y of [.085, -.075]) g.add(rod([.066, y * .75 + .02, .1], [.066, y * 1.2, -.6], .007, .007, 5), { c: '#c9a13a', r: .4, mt: 1 }); return g; }

// ---------- Demonio ----------
export function suitTexture(S, num, name) {
  return canvasTex(512, 512, (x, w) => { // mitad izq = pecho, mitad dcha = espalda
    const r = rng(num * 31 + 7); x.fillStyle = S.a; x.fillRect(0, 0, w, w);
    for (const ox of [0, 256]) { x.save(); x.beginPath(); x.rect(ox, 0, 256, w); x.clip(); x.translate(ox, 0); x.fillStyle = x.strokeStyle = S.b; x.lineCap = x.lineJoin = 'round';
      if (S.d === 'llamas') { for (const [c, dy, sc] of [[S.b, 0, 1], ['#ff9d14', 40, .8], ['#ffe05a', 80, .55]]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, 512); for (let i = 0; i <= 8; i++) { const px = i * 32, h = (150 + 120 * Math.abs(Math.sin(i * 2.1))) * sc; x.quadraticCurveTo(px - 22, 512 - h * .4 + dy * .3, px - 10, 512 - h); x.quadraticCurveTo(px + 6, 512 - h * .5, px + 16, 512 - 60 * sc); } x.lineTo(256, 512); x.fill(); } }
      if (S.d === 'bandas') { x.lineWidth = 34; for (const k of [0, 90]) { x.beginPath(); x.moveTo(-20, 330 + k); x.lineTo(128, 420 + k); x.lineTo(276, 330 + k); x.stroke(); } x.fillRect(0, 0, 40, 200); x.fillRect(216, 0, 40, 200); }
      if (S.d === 'garras' || S.d === 'grietas') { x.lineWidth = 9; if (S.d === 'grietas') { x.shadowColor = S.b; x.shadowBlur = 16; for (let i = 0; i < 12; i++) { let a = r() * 256, b = r() * 512; x.lineWidth = 2 + r() * 5; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 6; k++) x.lineTo(a += (r() - .5) * 90, b += (r() - .3) * 70); x.stroke(); } } else for (let i = 0; i < 4; i++) { x.beginPath(); const p = 50 + i * 44; x.moveTo(p + 30, 270); x.quadraticCurveTo(p + 16, 380, p - 30, 500); x.lineTo(p - 8, 470); x.quadraticCurveTo(p + 34, 370, p + 30, 270); x.fill(); } }
      if (S.d === 'estrella') { x.lineWidth = 9; x.beginPath(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; x.lineTo(128 + Math.cos(a) * 80, 380 + Math.sin(a) * 80); } x.stroke(); x.beginPath(); x.arc(128, 380, 84, 0, 7); x.stroke(); }
      if (S.d === 'huesos') { x.lineWidth = 15; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 14, 240 + i * 38); x.quadraticCurveTo(128 + s * 92, 226 + i * 38, 128 + s * (92 - i * 5), 268 + i * 38); x.stroke(); } x.fillRect(119, 220, 18, 270); }
      if (S.d === 'calavera') { x.beginPath(); x.ellipse(128, 350, 66, 62, 0, 0, 7); x.fill(); x.fillRect(92, 390, 72, 46); x.beginPath(); x.moveTo(74, 320); x.quadraticCurveTo(40, 290, 52, 240); x.quadraticCurveTo(72, 280, 106, 292); x.moveTo(182, 320); x.quadraticCurveTo(216, 290, 204, 240); x.quadraticCurveTo(184, 280, 150, 292); x.fill(); x.fillStyle = S.a; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 27, 354, 18, 20, s * .4, 0, 7); x.fill(); } x.beginPath(); x.moveTo(128, 374); x.lineTo(118, 394); x.lineTo(138, 394); x.fill(); for (let i = 0; i < 5; i++) x.fillRect(97 + i * 14, 406, 4, 30); }
      x.shadowBlur = 0; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#111'; x.lineWidth = 9; x.font = '900 118px "Saira Condensed", Impact, sans-serif'; if (ox) { x.strokeText(num, 128, 214); x.fillText(num, 128, 214); x.font = '800 34px "Saira Condensed", Impact, sans-serif'; x.lineWidth = 6; const nm = (name || '').toUpperCase().slice(0, 13); x.strokeText(nm, 128, 104, 210); x.fillText(nm, 128, 104, 210); } else { x.font = '800 40px "Grenze Gotisch", Impact, serif'; x.lineWidth = 6; x.strokeText('Devil Race', 128, 190); x.fillText('Devil Race', 128, 190); }
      x.restore(); } });
}
function horns(id, g, k = 1) {
  const H = { c: '#2c241e', r: .45 }, tip = (v, c) => 0, add = (pts, r0, o = H, ring = true) => { const r = t => r0 * Math.pow(1 - t, .75) * (ring ? 1 + .09 * Math.sin(t * 60) : 1) + .002; for (const s of [-1, 1]) g.add(tube(pts.map(p => [p[0] * s * k, p[1] * k, p[2] * k]), r, 40, 10), o); };
  if (id === 'cortos') add([[.06, .11, .05], [.085, .17, .06], [.085, .215, .035]], .026);
  if (id === 'toro') add([[.08, .1, .02], [.17, .14, .02], [.23, .2, .05], [.22, .29, .09]], .034);
  if (id === 'carnero') add([[.07, .12, .04], [.13, .19, -.03], [.19, .12, -.12], [.19, -.0, -.09], [.19, -.03, .02], [.21, .04, .06]], .04);
  if (id === 'antilope') add([[.05, .12, .04], [.075, .24, -.02], [.1, .36, -.1], [.09, .47, -.13]], .026);
  if (id === 'corona') { add([[.04, .13, .05], [.05, .23, .07], [.04, .31, .05]], .022); add([[.085, .11, .01], [.13, .2, 0], [.14, .29, -.03]], .024); add([[.11, .06, -.03], [.19, .12, -.06], [.23, .21, -.09]], .022); }
  if (id === 'lava') { const o = { c: '#ff5210', r: .5, e: 2.4, shade: (v, c) => { const n = fbm(v.x * 40 + 9, v.y * 40, 3); if (n < .53) c.setRGB(.03, .012, .01); } }; add([[.075, .1, .03], [.15, .17, 0], [.19, .28, -.02], [.14, .38, .01]], .036, o); }
}
function headGeo(L, K) {
  const g = new GB(), sk = { c: K.c, r: .5, shade: (v, c) => c.multiplyScalar(.72 + .5 * fbm(v.x * 26 + 5, v.y * 26 + 7, 3) - .55 * Math.exp(-((Math.abs(v.x) - .045) ** 2 + (v.y - .022) ** 2) * 900) * (v.z > .05 ? 1 : 0)) }, H = item('helmet', L.helmet), eye = { c: '#ffb01e', r: .3, e: 3.2 };
  if (H.id === 'ninguno') {
    g.add(sculpt(.125, [.86, 1.08, 1], [[[0, -.75, .62], .2, 14], [[.55, -.05, .75], .1, 30], [[-.55, -.05, .75], .1, 30], [[.35, .42, .85], .13, 38], [[-.35, .42, .85], .13, 38], [[.33, .18, .95], -.11, 60], [[-.33, .18, .95], -.11, 60], [[0, .0, 1], .17, 90], [[0, -.12, 1], .1, 110], [[.5, -.6, .4], .08, 20], [[-.5, -.6, .4], .08, 20], [[0, -.42, 1], -.07, 90]], 48, 40), sk);
    for (const s of [-1, 1]) { g.add(sph(.019, 14, 10), { ...eye, m: mat4([s * .041, .023, .103]) }); g.add(sph(.0085, 8, 6), { c: '#120303', r: .2, m: mat4([s * .041, .023, .1185], [0, 0, 0], [.55, 1.5, .5]) });
      g.add(rod([s * .018, .036, .131], [s * .072, .064, .108], .011, .008, 8), { ...sk, c: '#160a08' });
      g.add(prof([[-.0, -.03], [.02, .02], [-.07, .1], [-.05, .02]], .012, .004), { ...sk, m: mat4([s * .1, .02, -.01], [0, s * .7, s * -.5]) });
      g.add(new THREE.ConeGeometry(.0065, .03, 7), { c: '#efe3c4', r: .35, m: mat4([s * .026, -.052, .121], [Math.PI + .1, 0, 0]) }); g.add(new THREE.ConeGeometry(.0065, .032, 7), { c: '#efe3c4', r: .35, m: mat4([s * .037, -.06, .115], [0, 0, 0]) }); }
    g.add(tube([[-.048, -.048, .106], [-.02, -.062, .127], [0, -.064, .13], [.02, -.062, .127], [.048, -.048, .106]], .0055, 14, 6), { c: '#1a0504', r: .5 });
    g.add(new THREE.ConeGeometry(.022, .085, 9), { c: '#17100e', r: .8, m: mat4([0, -.17, .1], [Math.PI - .25, 0, 0]) });
    for (let i = 0; i < 6; i++) g.add(new THREE.ConeGeometry(.013, .05, 6), { c: '#191110', r: .7, m: mat4([0, .137 - i * i * .0055, .035 - i * .032], [-.35 - i * .3, 0, 0]) });
  } else {
    const o = { c: H.c, r: H.mt ? .16 : .3, mt: H.mt ? 1 : 0, shade: (v, c) => { const a = Math.abs(v.x), t = Math.sin(v.z * 17 + v.y * 22 + a * 8); if (v.y > -.09) c.lerp(CC.set(H.c2), clamp((t - .62) * 5)); if (v.z > .05 && a < .11) c.lerp(CC.set('#0a0a0b'), clamp((.062 - Math.abs(v.y - .012)) * 90)); } };
    g.add(sculpt(.155, [.9, 1, 1.04], [[[0, -.45, .9], .42, 16], [[.35, -.5, .8], .16, 14], [[-.35, -.5, .8], .16, 14], [[0, .1, 1], -.13, 9], [[0, .3, -1], .08, 5], [[0, -1, 0], -.18, 6]], 56, 44), o);
    g.add(new THREE.SphereGeometry(.15, 28, 14, Math.PI / 2 - .8, 1.6, 1.26, .5), { c: '#18080a', r: .07, mt: .6, m: mat4([0, .012, .012]) }); // gafas
    for (const s of [-1, 1]) { g.add(sph(.02, 12, 8), { ...eye, m: mat4([s * .05, .016, .151], [0, s * .3, s * .4], [1.2, .5, .5]) }); for (let i = 0; i < 3; i++) g.add(box(.004, .008, .03), { ...DARK, m: mat4([s * (.03 + i * .016), -.075, .185 - i * .012], [0, s * .5, 0]) }); }
    g.add(tube([[-.135, .02, .05], [-.11, .075, .1], [0, .09, .138], [.11, .075, .1], [.135, .02, .05]], .012, 22, 8), { c: H.c2, r: .5 });
    g.add(prof([[-.02, .145], [.12, .165], [.27, .125], [.265, .115], [.12, .135], [.0, .125]], .19, .012), { c: H.c2, r: .3, mt: H.mt ? 1 : 0 });
  }
  horns(L.horns, g, H.id === 'ninguno' ? 1 : 1.18); return g;
}
// miembro cónico con músculo desde el origen hacia -Y
function limb(L, r0, r1, bulge, o, extra) {
  const g = new GB(), pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(lerp(r0, r1, t) + bulge * Math.sin(Math.PI * Math.min(1, t * 1.35)) , -t * L)); }
  const l = new THREE.LatheGeometry(pts.reverse(), 16); g.add(l, o); g.add(sph(r0, 14, 10), o); g.add(sph(r1, 12, 8), { ...o, m: mat4([0, -L, 0]) }); extra && extra(g); return g;
}
const wingTex = fire => canvasTex(256, 256, (x, w) => { const g = x.createLinearGradient(0, 0, 256, 200); if (fire) { g.addColorStop(0, '#fff0a0'); g.addColorStop(.35, '#ff8a10'); g.addColorStop(1, '#c01000'); } else { g.addColorStop(0, '#4a1012'); g.addColorStop(1, '#1c080b'); } x.fillStyle = g; x.beginPath(); x.moveTo(4, 120); x.quadraticCurveTo(60, 20, 120, 6); x.quadraticCurveTo(200, 30, 252, 120); x.quadraticCurveTo(205, 110, 190, 178); x.quadraticCurveTo(150, 130, 120, 226); x.quadraticCurveTo(95, 150, 50, 190); x.quadraticCurveTo(45, 140, 4, 150); x.fill(); x.strokeStyle = fire ? '#fff6c0' : '#0c0405'; x.lineWidth = 6; for (const [a, b] of [[252, 120], [190, 178], [120, 226], [50, 190]]) { x.beginPath(); x.moveTo(120, 8); x.quadraticCurveTo((a + 120) / 2 + 14, b * .4, a, b); x.stroke(); } });

const UP = V(0, 1, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0), t3 = V(0, 0, 0), t4 = V(0, 0, 0), M4 = new THREE.Matrix4(), v0 = V(0, 0, 0);
function aim(o, from, to, pole) { o.position.copy(from); t1.copy(from).sub(to).normalize(); t3.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); t4.crossVectors(t1, t3); M4.makeBasis(t4, t1, t3); o.quaternion.setFromRotationMatrix(M4); }
const kn = V(0, 0, 0), dir = V(0, 0, 0);
function ik(a, b, from, to, L1, L2, pole) { dir.copy(to).sub(from); let d = dir.length(); const m = (L1 + L2) * .998; if (d > m) { dir.multiplyScalar(m / d); d = m; } const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); dir.divideScalar(d); t2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(); kn.copy(from).addScaledVector(dir, x).addScaledVector(t2, h); t2.copy(from).addScaledVector(dir, d); const end = t2.clone(), P = pole; aim(a, from, kn, P); aim(b, kn, end, P); return end; }

export class Racer {
  constructor(look, num = 23, name = '') {
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.look = look; this.t = Math.random() * 9; this.disposables = [];
    const B = item('bike', look.bike), K = item('skin', look.skin), S = item('suit', look.suit), keep = o => { this.disposables.push(o.geometry); return o; };
    // moto
    this.body = keep(mesh(chassis(B))); this.root.add(this.body);
    this.steer = new THREE.Group(); this.steer.position.copy(HEAD); this.steer.rotation.order = 'XYZ'; this.steer.rotation.x = RAKE; this.steer.add(keep(mesh(fork(B)))); this.root.add(this.steer);
    this.low = new THREE.Group(); this.low.add(keep(mesh(forkLow()))); this.steer.add(this.low);
    this.wf = new THREE.Mesh(wheel(false), MAT); this.wr = new THREE.Mesh(wheel(true), MAT); this.wf.castShadow = this.wr.castShadow = true; this.low.add(this.wf);
    this.swing = new THREE.Group(); this.swing.position.copy(PIV); this.swing.add(keep(mesh(swing()))); this.wr.position.set(0, 0, -.6); this.swing.add(this.wr); this.root.add(this.swing);
    const pt = plate(num), pm = new THREE.MeshStandardMaterial({ map: pt, roughness: .4 }); this.disposables.push(pt, pm); const pg = new THREE.PlaneGeometry(.2, .2); const fp = new THREE.Mesh(pg, pm); fp.position.set(0, .06, .075); fp.rotation.x = .1; this.steer.add(fp);
    for (const s of [-1, 1]) { const q = new THREE.Mesh(pg, pm); q.position.set(s * .13, .1, -.32); q.rotation.y = s * Math.PI / 2; q.scale.setScalar(.8); this.root.add(q); }
    // demonio
    this.man = new THREE.Group(); this.root.add(this.man);
    const skin = { c: K.c, r: .52, shade: (v, c) => c.multiplyScalar(.75 + .45 * fbm(v.x * 24 + 3, v.y * 24 + 90, 3)) }, sleeve = { c: S.a, r: .82, shade: (v, c) => { if (Math.sin(v.y * 32) > .55) c.set(S.b); } }, pants = { c: S.a, r: .8, shade: (v, c) => { if (v.x > .02 && Math.sin(v.y * 15 + 1) > -.2) c.set(S.b); else c.multiplyScalar(.8); } }, boot = { c: '#1b1b1d', r: .5 };
    const TT = suitTexture(S, num, name), tm = new THREE.MeshStandardMaterial({ map: TT, roughness: .82 }); if (S.d === 'grietas') { tm.emissiveMap = TT; tm.emissive = new THREE.Color(.9, .9, .9); } this.disposables.push(TT, tm);
    const tg = sculpt(.23, [.86, 1.32, .56], [[[.75, .75, 0], .24, 7], [[-.75, .75, 0], .24, 7], [[.4, .4, .9], .1, 14], [[-.4, .4, .9], .1, 14], [[0, -.7, .2], -.06, 5], [[0, .45, -1], .1, 8]], 40, 30), P = tg.attributes.position, U = tg.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = clamp(.5 + P.getX(i) / .46, .01, .99), back = P.getZ(i) < 0; U.setXY(i, back ? .5 + (1 - x) * .5 : x * .5, clamp(.5 + P.getY(i) / .66)); }
    this.torso = keep(new THREE.Mesh(tg, tm)); this.torso.castShadow = this.torso.receiveShadow = true; this.man.add(this.torso);
    this.neck = new THREE.Group(); this.neck.position.set(0, .3, .02); this.torso.add(this.neck); const nk = new GB(); nk.add(cyl(.062, .078, .14, 14), { ...skin, m: mat4([0, .0, 0]) }); nk.add(new THREE.TorusGeometry(.085, .024, 8, 20), { c: '#19191b', r: .7, m: mat4([0, -.035, 0], [Math.PI / 2 + .1, 0, 0]) }); this.neck.add(keep(mesh(nk)));
    this.head = keep(mesh(headGeo(look, K))); this.head.position.set(0, .16, .035); this.neck.add(this.head);
    const pv = new GB(); pv.add(sculpt(.165, [1, .82, .85], [[[.6, -.4, 0], .1, 6], [[-.6, -.4, 0], .1, 6]], 24, 18), pants); pv.add(new THREE.TorusGeometry(.148, .02, 8, 26), { c: '#101011', r: .5, m: mat4([0, .075, 0], [Math.PI / 2, 0, 0], [1, .84, 1]) }); this.pelvis = keep(mesh(pv)); this.man.add(this.pelvis);
    this.limbs = [-1, 1].map(s => {
      const ua = keep(mesh(limb(.31, .066, .047, .012, sleeve))), fa = keep(mesh(limb(.29, .048, .034, .01, sleeve, g => { g.add(sculpt(.05, [.9, 1.1, 1.1], [], 14, 10), { c: '#161617', r: .75, m: mat4([0, -.315, .01]) }); for (let i = 0; i < 4; i++) { g.add(tube([[(i - 1.5) * .021, -.335, .03], [(i - 1.5) * .022, -.37, .045], [(i - 1.5) * .021, -.375, .012]], .011, 6, 6), { c: '#1d1d1f', r: .7 }); g.add(new THREE.ConeGeometry(.007, .028, 6), { c: '#d8c8a0', r: .4, m: mat4([(i - 1.5) * .021, -.372, -.008], [-1.7, 0, 0]) }); } })));
      const th = keep(mesh(limb(.47, .098, .064, .014, pants))), sh = keep(mesh(limb(.46, .064, .046, .016, pants, g => { // bota de cross y rodillera
        g.add(sculpt(.072, [.95, 1.25, .8], [], 16, 12), { c: S.b, r: .45, m: mat4([0, -.015, .03]) }); g.add(cyl(.074, .06, .3, 16), { ...boot, m: mat4([0, -.31, -.004]) }); g.add(prof([[-.07, -.44], [-.075, -.52], [.19, -.52], [.2, -.485], [.1, -.44], [.05, -.38], [-.05, -.38]], .1, .02), boot); g.add(box(.105, .018, .27), { c: '#cfcac0', r: .7, m: mat4([0, -.525, .06]) });
        for (let i = 0; i < 3; i++) g.add(box(.13, .018, .03), { c: S.b, r: .4, m: mat4([0, -.23 - i * .08, .055 - i * .004]) }); g.add(prof([[.05, -.17], [.075, -.2], [.075, -.42], [.05, -.42]], .07, .01, false), { c: S.b, r: .45 }); })));
      this.man.add(ua, fa, th, sh); return { s, ua, fa, th, sh };
    });
    // cola articulada
    this.tail = []; let pr = this.pelvis; for (let i = 0; i < 9; i++) { const g = new GB(), r = .036 * (1 - i / 11), L = .115; g.add(cyl(r * .9, r, L, 10), { ...skin, m: mat4([0, 0, -L / 2], [-Math.PI / 2, 0, 0]) }); g.add(sph(r, 10, 8), skin); if (i === 8) g.add(prof([[0, 0], [-.05, .055], [-.17, 0], [-.05, -.055]], .02, .008, false), { ...skin, c: '#1b0d0b', m: mat4([0, 0, -L], [0, 0, Math.PI / 2]) }); const o = keep(mesh(g)); o.position.set(0, i ? 0 : -.03, i ? -L : -.13); pr.add(o); this.tail.push(o); pr = o; }
    // accesorios
    const ex = look.extra; this.wings = [];
    if (ex === 'pinchos') { const g = new GB(); for (const s of [-1, 1]) { g.add(sculpt(.1, [1.05, .6, .95], [], 18, 12), { c: '#202226', r: .35, mt: .8, m: mat4([s * .205, .225, 0], [0, 0, s * -.5]) }); for (const [x, y, z, a] of [[.2, .3, 0, -.25], [.265, .265, .02, -.8], [.225, .28, -.065, -.45], [.225, .28, .065, -.45]]) g.add(new THREE.ConeGeometry(.02, .1, 9), { c: '#c9ccd0', r: .22, mt: 1, m: mat4([s * x, y, z], [z * 5, 0, s * a]) }); } this.torso.add(keep(mesh(g))); }
    if (ex === 'alas' || ex === 'alasfuego') { const f = ex === 'alasfuego', T = wingTex(f), m = new THREE.MeshStandardMaterial({ map: T, side: THREE.DoubleSide, alphaTest: .5, roughness: .6, emissive: f ? 0xffffff : 0, emissiveMap: f ? T : null, emissiveIntensity: f ? 1.6 : 0 }); this.disposables.push(T, m); for (const s of [-1, 1]) { const p = new THREE.Group(), g = new THREE.PlaneGeometry(.95, .85, 8, 1); g.translate(.475, .06, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -Math.sin(P.getX(i) * 3) * .13); g.computeVertexNormals(); const w = keep(new THREE.Mesh(g, m)); w.castShadow = true; p.add(w); p.scale.x = s; p.position.set(s * .05, .13, -.13); this.torso.add(p); this.wings.push([p, s]); } }
    if (ex === 'capa') { const g = new THREE.PlaneGeometry(.52, .8, 10, 12); g.translate(0, -.4, 0); const T = canvasTex(128, 192, (x, w, h) => { x.fillStyle = '#4c0a0c'; x.beginPath(); x.moveTo(8, 0); x.lineTo(120, 0); x.lineTo(128, h - 34); for (let i = 8; i >= 0; i--) x.lineTo(i * 16, h - (i % 2 ? 4 : 44)); x.fill(); x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 6; i++) x.fillRect(12 + i * 20, 0, 7, h); }); const m = new THREE.MeshStandardMaterial({ map: T, side: THREE.DoubleSide, alphaTest: .5, roughness: .9 }); this.disposables.push(T, m); this.cape = keep(new THREE.Mesh(g, m)); this.cape.castShadow = true; this.cape.position.set(0, .24, -.13); this.torso.add(this.cape); this.cape0 = g.attributes.position.array.slice(); }
    this.lean = 0; this.st = 0; this.crouch = 0; this.vyS = 0; this.fly = null;
  }
  // b: estado de Bike (o un objeto parecido para el garaje)
  update(b, dt, inp = {}) {
    this.t += dt; const r = this.root, sin = Math.sin, t = this.t;
    r.position.set(b.x, b.y, b.z); r.rotation.set(-b.pitch, b.yaw, b.roll);
    this.st = damp(this.st, b.crashed ? .6 : clamp(-(inp.steer || 0) * .5 / (1 + Math.max(b.speed, 0) * .12) + (b.air ? sin(t * 3) * .03 : 0), -.45, .45), 10, dt);
    this.steer.rotation.set(RAKE, 0, 0); this.steer.rotateY(this.st);
    this.low.position.y = -.84 + clamp(b.cf - .1, -.1, .2) * 1.05; this.wf.rotation.x = b.wheelF; this.wr.rotation.x = b.wheel;
    this.swing.rotation.x = -Math.asin(clamp((-.52 + clamp(b.cr - .1, -.1, .2) - PIV.y) / .6, -.9, .9)) * -1; this.swing.rotation.x = Math.asin(clamp((-.52 + clamp(b.cr - .1, -.1, .2) - PIV.y) / .6, -.9, .9));
    if (b.crashed) return this.thrown(b, dt);
    if (this.fly) { this.fly = null; this.man.position.set(0, 0, 0); this.man.rotation.set(0, 0, 0); r.attach && r.add(this.man); }
    // postura: de pie sobre las estriberas, absorbe golpes con piernas y brazos
    const brake = inp.brake || 0, comp = (b.cf + b.cr) / 2; this.lean = damp(this.lean, clamp((inp.lean || 0) + (b.air ? 0 : (inp.gas || 0) * -.25 + brake * .5), -1, 1), 7, dt);
    this.crouch = damp(this.crouch, b.air ? .25 : clamp((comp - .1) * 5 + .05, 0, 1), b.air ? 5 : 16, dt); const idle = b.speed < 2 && !b.air ? 1 : 0; this.sit = damp(this.sit ?? 1, idle, 5, dt);
    const tr = b.trick || 0, k = b.trickKind || 0, sup = k === 0 ? tr : 0, noh = k === 1 ? tr : 0, can = k === 2 ? tr : 0, L = this.lean, ro = b.roll;
    const pel = V(-ro * .13 * (b.air ? 0 : 1), lerp(.5, .36, this.sit) - this.crouch * .14 + sup * .3, lerp(-.2, -.2, this.sit) - L * .16 - sup * .75), pt = lerp(.82, .4, this.sit) - L * .22 + this.crouch * .12 + sup * .5 - noh * .55;
    this.pelvis.position.copy(pel); this.pelvis.rotation.set(pt * .5, 0, -ro * .2); this.torso.position.set(pel.x, pel.y + Math.cos(pt) * .3, pel.z + sin(pt) * .3); this.torso.rotation.set(pt, 0, -ro * .25);
    this.neck.rotation.set(-pt * .82 + clamp(b.pitch, -.5, .5) * .5 + sin(t * 1.7) * .02, -this.st * .8 + (b.look || 0), ro * .35);
    this.steer.updateMatrix(); this.torso.updateMatrix(); this.pelvis.updateMatrix(); if (this.head) this.head.visible = true;
    for (const { s, ua, fa, th, sh } of this.limbs) {
      const sho = V(s * .2, .2, .01).applyMatrix4(this.torso.matrix), hand = V(s * .345, .275, -.1).applyMatrix4(this.steer.matrix); hand.y += .015;
      if (noh) hand.lerp(V(s * .72, sho.y + .42, sho.z - .02), noh); if (b.wave && s < 0) hand.lerp(V(-.5, sho.y + .42 + sin(t * 9) * .05, sho.z + .15), b.wave);
      ik(ua, fa, sho, hand, .31, .33, V(s * 1, .25, -.45));
      const hip = V(s * .1, -.05, 0).applyMatrix4(this.pelvis.matrix), foot = V(s * .205, PEG.y + .115, PEG.z - .045);
      if (sup) foot.lerp(V(s * .2, pel.y + .12, pel.z - .95), sup); if (can && s > 0) foot.lerp(V(-.62, .55, .1), can);
      if (!b.air && Math.abs(ro) > .5 && b.speed > 5 && s * ro < 0 && this.sit < .3) { const o = clamp((Math.abs(ro) - .5) * 4); foot.lerp(V(s * .48, PEG.y + .06, .42), o); }
      if (b.stand && s < 0) foot.set(-.42, -.76, .0);
      ik(th, sh, hip, foot, .47, .46, V(s * .45, .3, 1)); // la bota queda horizontal
    }
    const sp = clamp(b.speed / 20); this.tail.forEach((o, i) => o.rotation.set((i ? .13 : .25) + sin(t * (3 + sp * 5) - i * .6) * .1 - (i > 5 ? .28 : 0) - (b.vy || 0) * .012, sin(t * (2 + sp * 3) - i * .55) * (.14 + sp * .05), 0));
    for (const [w, s] of this.wings) { const f = b.air ? sin(t * 17) * .5 : sin(t * 2.2) * .08; w.rotation.y = s * (.95 - (b.air ? .6 : 0) + f * .5); w.rotation.z = s * (.25 + f * .5); }
    if (this.cape) { const P = this.cape.geometry.attributes.position, a = this.cape0; for (let i = 0; i < P.count; i++) { const y = -a[i * 3 + 1], x = a[i * 3]; P.setZ(i, -y * (.12 + sp * .75) + sin(t * (4 + sp * 9) - y * 7 + x * 4) * .07 * y * (1 + sp)); P.setY(i, -y * (1 - sp * .35)); } P.needsUpdate = true; this.cape.geometry.computeVertexNormals(); this.cape.rotation.x = -pt * .5; }
  }
  thrown(b, dt) { // el piloto sale despedido y rueda
    if (!this.fly) { this.root.updateMatrixWorld(); this.fly = { v: V(b.vx * 1.05, Math.max(b.vy, 0) + 3.4, b.vz * 1.05), w: V(6 + Math.random() * 4, Math.random() * 3 - 1.5, Math.random() * 4 - 2) }; (this.root.parent || this.root).attach(this.man); this.off = 0; }
    const f = this.fly, m = this.man; f.v.y -= 9.8 * dt; m.position.addScaledVector(f.v, dt); m.rotation.x += f.w.x * dt; m.rotation.y += f.w.y * dt; m.rotation.z += f.w.z * dt;
    const c = V(0, .55, 0).applyMatrix4(m.matrix), g = b.track ? b.track.height(c.x, c.z) + .3 : 0; if (c.y < g) { m.position.y += g - c.y; f.v.y = Math.abs(f.v.y) * .35; f.v.x *= .86; f.v.z *= .86; f.w.multiplyScalar(.86); }
    for (const { s, ua, fa, th, sh } of this.limbs) { const q = Math.sin(this.t * 9 + s); const sho = V(s * .2, .2, 0).applyMatrix4(this.torso.matrix), hip = V(s * .1, -.05, 0).applyMatrix4(this.pelvis.matrix); ik(ua, fa, sho, V(s * .65, sho.y + .1 + q * .25, sho.z + .1), .31, .33, V(s, .3, -.5)); ik(th, sh, hip, V(s * .35, hip.y - .7, hip.z + .25 - q * .3), .47, .46, V(s * .3, .2, 1)); }
  }
  dispose() { this.root.removeFromParent(); this.man.removeFromParent(); this.disposables.forEach(d => d.dispose()); }
}
