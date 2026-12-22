// Devil Race: bucle principal, carrera, cámara y menús
import * as THREE from 'three';
import { VILLAGES, buildTrack } from './tracks.js';
import { Bike, STEP, autopilot, collide } from './physics.js';
import { buildWorld } from './world.js';
import { Racer } from './rider.js';
import { Particles } from './particles.js';
import { THEMES } from './themes.js';
import { makeSky } from './sky.js';
import { TEX } from './textures.js';
import { GB, mat4, vertexMaterial } from './geo.js';
import { save, store, CATS, item, owned, RIVALS, xpFor, levelOf } from './catalog.js';
import * as audio from './audio.js';
import * as input from './input.js';
import { clamp, damp, lerp, wrapPi, rng } from './util.js';

const $ = s => document.querySelector(s), ui = $('#ui'), hud = $('#hud');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const Qs = new URLSearchParams(location.search), DEMO = Qs.get('demo') === '1', DEV = Qs.has('demo');
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const cam = new THREE.PerspectiveCamera(55, 1, .1, 2600);
let mode = 'menu', race = null, garage = null, ratio = 1.5, screen = 'home', tab = 'suit', view = 0;

// ---------- resolución adaptable para mantener la fluidez ----------
const maxRatio = () => [1, 1.6, 2][save.opt.quality];
let shift = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(ratio, devicePixelRatio || 1)); renderer.setSize(w, h, false); cam.aspect = w / h; const p = h > w; shift = mode === 'menu' ? (screen === 'garage' ? (p ? 0 : .24) : p ? 0 : -.2) : 0; if (shift || (p && mode === 'menu')) cam.setViewOffset(w, h, w * shift, p && screen === 'garage' ? h * .27 : 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); const H = renderer.domElement.height; race?.parts.resize(H); garage?.parts.resize(H); }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
let slow = 0, fast = 0;
function adapt(ms) { if (DEV) return; if (ms > 21) { slow++; fast = 0; } else if (ms < 17.6) { fast++; slow = Math.max(0, slow - 1); } if (slow > 45 && ratio > .8) { ratio = Math.max(.8, ratio * .87); slow = 0; resize(); } if (fast > 900 && ratio < maxRatio()) { ratio = Math.min(maxRatio(), ratio * 1.1); fast = 0; resize(); } }

// ---------- garaje: cueva infernal ----------
function makeGarage() {
  const scene = new THREE.Scene(), T = THEMES.infierno, sky = makeSky(T); scene.add(sky); scene.fog = new THREE.FogExp2('#3a0f0a', .035);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.background = new THREE.Color('#2a1512'); const pan = (c, k, p, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); es.add(m); }; pan('#ffe6cc', 9, [3, 5, 4], [4, 3]); pan('#ff5a1c', 7, [-6, 1, -3], [3, 5]); pan('#8fa8ff', 3, [5, 2, -5], [3, 4]); scene.environment = pm.fromScene(es, .03).texture; pm.dispose();
  const key = new THREE.SpotLight('#ffe4c8', 150, 30, .6, .6); key.position.set(3.4, 5.6, 4.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; const rim = new THREE.PointLight('#ff4a10', 60, 18); rim.position.set(-3, 1.8, -3); scene.add(key, key.target, rim, new THREE.HemisphereLight('#a89ad0', '#ff5a1c', .7));
  const r = rng(9), g = new GB(), rk = TEX.rock(); g.add(new THREE.CylinderGeometry(2.3, 2.7, .5, 40), { c: '#8a7470', uv: .5, m: mat4([0, -.25, 0]) }); for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = 4.5 + r() * 13, h = 1 + r() * r() * 9; if (Math.sin(a) > .35 && d < 14) continue; g.add(new THREE.ConeGeometry(.5 + h * .16, h, 7), { c: '#6a5652', uv: .3, m: mat4([Math.cos(a) * d, h / 2 - .9, Math.sin(a) * d], [r() * .3, r() * 6, r() * .3]) }); }
  const m = new THREE.Mesh(g.build(), vertexMaterial({ map: rk.map, normalMap: rk.normalMap })); m.receiveShadow = m.castShadow = true; scene.add(m);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: (() => { const t = rk.map.clone(); t.repeat.set(16, 16); return t; })(), color: '#54413e', roughness: .8 })); floor.position.y = -.5; floor.receiveShadow = true; scene.add(floor);
  const parts = new Particles(scene, null); parts.amb = 'ember'; parts.ca = new THREE.Color('#ff7a1a').multiplyScalar(1.8);
  return { scene, parts, sky, racer: null, spin: .7, st: { x: 0, y: .86, z: 0, pitch: 0, yaw: 0, roll: 0, speed: 0, cf: .1, cr: .1, wheel: 0, wheelF: 0, air: 0, vy: 0, wave: 0, look: .25 }, key: '' };
}
function dress() { const k = JSON.stringify([look(), save.num, save.name]); if (garage.key === k) return; garage.key = k; garage.racer?.dispose(); garage.racer = new Racer(look(), save.num, save.name); garage.scene.add(garage.racer.root); for (let i = 0; i < 40; i++) garage.racer.update(garage.st, .03, {}); }
let tryOn = null; const look = () => ({ ...save.look, ...tryOn });
let drag = null; $('#gl').addEventListener('pointerdown', e => { drag = [e.clientX, garage.spin]; }); addEventListener('pointermove', e => { if (drag) garage.spin = drag[1] + (e.clientX - drag[0]) * .01; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointerup', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------- carrera ----------
const load = (t, p) => { const l = $('#load'); l.classList.toggle('off', t === null); if (t !== null) { $('#ltxt').textContent = t; $('#load .bar i').style.width = p + '%'; } return new Promise(r => { let done = 0; const f = () => { if (!done) { done = 1; r(); } }; requestAnimationFrame(() => setTimeout(f, 20)); setTimeout(f, 300); }); };
async function startRace(vi) {
  audio.unlock(); const v = VILLAGES[vi]; ui.innerHTML = ''; await load(`${v.name}, ${v.place}`, 15); endRace();
  const track = race?.track?.v === v ? race.track : buildTrack(v); await load('Levantando el pueblo…', 40);
  const scene = new THREE.Scene(), world = buildWorld(scene, track, renderer); renderer.toneMappingExposure = world.T.expo; if (save.opt.quality === 0) world.sun.shadow.mapSize.set(1024, 1024); await load('Los demonios calientan motores…', 75);
  const parts = new Particles(scene, world.T), R = rng(vi * 7 + Date.now() % 1000), all = [];
  const riders = [{ name: save.name, me: true, num: save.num, look: save.look }, ...RIVALS.map(q => ({ name: q.name, num: q.num, look: q }))];
  // el jugador sale en la segunda fila; así siempre hay a quien adelantar
  const grid = [3, 0, 1, 2, 4, 5];
  riders.forEach((q, i) => { const g = grid[i], b = new Bike(track, item('bike', q.look.bike)), s = -4 - Math.floor(g / 3) * 4.2, d = (g % 3 - 1) * 3.2; b.assist = q.me ? save.opt.assist : 1; b.reset(s, d); b.progress = s; const rc = new Racer(q.look, q.num, q.name); scene.add(rc.root); const e = [-.04, .0, .025, .045, .06, .0][i]; if (!q.me) b.spec = { ...b.spec, power: 1, grip: 1.04, top: 26.5 }; all.push({ ...q, b, rc, lane: d * .8, skill: v.skill + e + [-.14, -.01, .02][save.opt.assist], best: 0, fin: 0, trickT: 0, kind: i % 3, stuck: 0 }); });
  race = { v, vi, track, scene, world, parts, all, me: all[0], t: -3.6, over: 0, acc: 0, cy: all[0].b.yaw, shake: 0, cp: new THREE.Vector3(), lapT: 0, best: 0, lap: 1, tricks: 0, flash: 0, lastC: 9, paused: false };
  mode = 'race'; screen = ''; hud.hidden = false; $('#count').textContent = ''; $('#msg').classList.remove('on'); document.body.classList.toggle('nopads', !(navigator.maxTouchPoints > 0) && !Qs.has('touch')); $('#pos span').textContent = 'de ' + all.length; mapBase(); resize(); camera(1, true); for (const a of all) a.rc.update(a.b, .016, a.b.in);
  await load('¡A la parrilla!', 92); renderer.compile(scene, cam); renderer.render(scene, cam); await load(null); last = performance.now(); audio.music(true);
}
function endRace() { if (!race) return; race.all.forEach(a => a.rc.dispose()); race.parts.dispose(); race.world.dispose(); audio.engine(null); hud.hidden = true; input.release(); race = null; renderer.renderLists.dispose(); }
const ranking = () => [...race.all].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.b.progress - a.b.progress);
let msgT = 0; const say = (t, d = 1.5) => { const m = $('#msg'); m.textContent = t; m.classList.add('on'); msgT = d; };
const auto = {};
function stepRace(dt) {
  const R = race, me = R.me, live = R.t >= 0; R.t += dt; const c = Math.ceil(-R.t); if (c !== R.lastC && c <= 3) { R.lastC = c; $('#count').textContent = c > 0 ? c : '¡Ya!'; audio.fx(c > 0 ? 'beep' : 'go'); if (c <= 0) setTimeout(() => { $('#count').textContent = ''; }, 800); }
  const I = input.read(dt), total = R.v.laps * R.track.N;
  for (const a of R.all) { const b = a.b, q = b.in;
    if (!live) { q.steer = q.lean = q.brake = 0; q.gas = 0; q.boost = q.trick = false; if (a.me) q.gas = I.gas * .0; continue; }
    if (a.me && !a.fin && !DEMO) { q.steer = I.steer; q.gas = I.gas; q.brake = I.brake; q.lean = I.lean; q.boost = I.boost; q.trick = I.trick;
      if (save.opt.assist === 0) { autopilot(b, { skill: .8, lane: clamp(b.loc.d, -4, 4) }, auto); const w = lerp(.85, .3, Math.min(1, Math.abs(I.steer) * 1.6)); q.steer = clamp(I.steer * (1 - w * .4) + auto.steer * w, -1, 1); if (b.speed > auto.vmax + 1.5) { q.gas *= .15; q.brake = Math.max(q.brake, .45); } }
      const st = I.gas > .5 && Math.abs(b.speed) < 1.2 && !b.crashed; a.stuck = st ? a.stuck + dt : 0; if (a.stuck > 2.5) { a.stuck = 0; const p = b.progress; b.reset(b.loc.s, clamp(b.loc.d, -3, 3), 5); b.progress = p; }
    } else { // rivales: siguen su trazada, adelantan y se adaptan un poco al jugador
      const gap = (b.progress - me.b.progress) / 60; let lane = a.lane + Math.sin(R.t * .35 + a.num) * .8; for (const o of R.all) { if (o === a) continue; const ds = o.b.progress - b.progress; if (ds > .5 && ds < 9 && Math.abs(o.b.loc.d - b.loc.d) < 1.6 && o.b.speed < b.speed + 1) lane += (b.loc.d >= o.b.loc.d ? 1 : -1) * 2.4; }
      a.ln = damp(a.ln ?? a.lane, clamp(lane, -4.2, 4.2), 1.6, dt); const sk = a.skill * (a.me ? .95 / a.skill : (save.opt.assist ? clamp(1 - gap * .045, .9, 1.05) : clamp(1 - gap * .1, .72, 1.02))); autopilot(b, { skill: sk, lane: a.ln }, q); q.boost = !a.fin && b.fury > .5 && q.gas > .9 && Math.abs(q.steer) < .2; a.trickT -= dt; if (b.air > .15 && b.vy > 3.4 && a.trickT < -4 && Math.random() < .5) a.trickT = .55; else if (b.air > .15 && a.trickT < -4) a.trickT = -3.5; q.trick = a.trickT > 0; if (a.fin) { q.gas *= .6; q.boost = false; } }
    if (q.trick && b.trick < .05) { a.kind = (a.kind + 1) % 3; } b.trickKind = a.kind;
  }
  if (live) { R.acc += dt; const n = Math.floor(R.acc / STEP / 2); R.acc -= n * STEP * 2; for (let i = 0; i < n; i += 2) { const k = Math.min(2, n - i) * 2 * STEP; for (const a of R.all) a.b.update(k); collide(R.all.map(a => a.b)); } }
  for (const a of R.all) { const b = a.b, cd = Math.hypot(b.x - cam.position.x, b.z - cam.position.z); for (const e of b.ev) { if (e.t === 'land' && cd < 60) R.parts.burst(b, e.hit); if (a.me) event(e); } b.ev.length = 0; a.rc.update(b, dt, b.in); a.rc.root.visible = !(b.invul > 0 && a.me && R.t > 1 && !b.crashed && Math.sin(R.t * 30) > .4); if (cd < 90) R.parts.bike(b, dt, a.me ? 1 : .6);
    if (!a.fin && b.progress >= total) { a.fin = R.t; if (a.me) finish(); } }
  R.parts.update(dt, cam.position);
  if (live && !me.fin) { const lap = Math.floor(Math.max(0, me.b.progress) / R.track.N) + 1; if (lap > R.lap) { const lt = R.t - R.lapT; R.lapT = R.t; R.best = R.best ? Math.min(R.best, lt) : lt; R.lap = lap; if (lap <= R.v.laps) say(lap === R.v.laps ? 'Última vuelta' : `Vuelta ${fmt(lt)}`, 2); } }
  if (R.over) { R.over -= dt; if (R.over <= 0) { R.over = 0; results(); } }
  const nb = R.track.at(me.b.loc.i), nc = nb < 60 || nb > R.track.N - 60 ? 1 : R.track.feat[nb] > .3 ? .5 : .15; audio.engine(R.paused ? null : me.b, dt, nc);
}
function event(e) { const R = race; if (e.t === 'crash') { audio.fx('crash'); R.shake = .5; say(['¡Al suelo!', '¡Vaya tortazo!', '¡Mordiendo el polvo!'][Math.random() * 3 | 0]); } if (e.t === 'land') { audio.fx('land', Math.min(e.hit, 12)); R.shake = Math.min(.3, e.hit * .02); if (!R.me.fin && e.pts > 60) { R.tricks += e.pts; const n = e.flips ? (e.flips > 1 ? `¡${e.flips} mortales!` : '¡Mortal!') : e.trick > .1 ? ['¡Superman!', '¡Sin manos!', '¡Can-can!'][R.me.kind] : e.air > 1.5 ? '¡Vuelo infernal!' : ''; if (n) { say(`${n} +${e.pts}`); audio.fx('trick'); } } } if (e.t === 'wall' || e.t === 'bump') audio.fx('bump'); }
function camera(dt, snap) { const R = race, b = R.me.b, v = Math.hypot(b.vx, b.vz), va = v > 3 ? Math.atan2(b.vx, b.vz) : b.yaw, tgt = b.yaw + wrapPi(va - b.yaw) * .55; R.cy = snap ? tgt : R.cy + wrapPi(tgt - R.cy) * (1 - Math.exp(-6 * dt)); let ca = R.cy, dist = view ? 3.6 : 4.9, hgt = view ? 1.25 : 1.95; if (R.t < -1.2) { const k = clamp((-R.t - 1.2) / 2.4); ca += k * 2.6; dist += k * 1.5; } if (R.me.fin) { ca += (R.t - R.me.fin) * .5; dist += .6; }
  const s = Math.sin(ca), c = Math.cos(ca), wx = b.x - s * dist, wz = b.z - c * dist; const gy = R.track.height(wx, wz); const wy = Math.max(b.y + hgt - .45 - clamp(b.vy * .05, -.5, .5), gy + .9); if (snap) R.cp.set(wx, wy, wz); else { R.cp.x = wx; R.cp.z = wz; R.cp.y = damp(R.cp.y, wy, 9, dt); R.cp.y = Math.max(R.cp.y, gy + .7); }
  R.shake = damp(R.shake, 0, 6, dt); const sh = R.shake; cam.position.set(R.cp.x + (Math.random() - .5) * sh * .4, R.cp.y + (Math.random() - .5) * sh * .5, R.cp.z); cam.up.set(0, 1, 0); cam.lookAt(b.x + s * 2.4, lerp(b.y + .55, R.cp.y - .75, .25), b.z + c * 2.4); cam.rotateZ(-b.roll * .1); const f = 58 + clamp(v / 27) * 15 + (b.boosting ? 9 : 0) + (cam.aspect < 1 ? 14 : 0); cam.fov = snap ? f : damp(cam.fov, f, 4, dt); cam.updateProjectionMatrix(); R.world.update(dt, b.x + s * 14, b.y, b.z + c * 14); }
let mapImg, mapF; const mx = $('#map').getContext('2d');
function mapBase() { const T = race.track, k = 220 / 330; mapF = (x, z) => [130 - x * k, 130 - z * k]; mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = 260; const x = mapImg.getContext('2d'); x.lineJoin = 'round'; for (const [w, c] of [[15, 'rgba(24,6,4,.75)'], [8, '#fff3e4']]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); for (let i = 0; i < T.N; i += 4) x.lineTo(...mapF(T.px[i], T.pz[i])); x.closePath(); x.stroke(); } const [a, b] = mapF(T.px[0], T.pz[0]); x.fillStyle = '#d3230f'; x.fillRect(a - 7, b - 7, 14, 14); }
const setT = (el, t) => { if (el._t !== t) { el.textContent = t; el._t = t; } }; const E = { pos: $('#pos b'), lap: $('#lap'), time: $('#time'), sp: $('#speed b'), fu: $('#fury i') };
function drawHud(dt) { const R = race; setT(E.pos, String(ranking().indexOf(R.me) + 1)); setT(E.lap, `Vuelta ${clamp(R.lap, 1, R.v.laps)}/${R.v.laps}`); setT(E.time, fmt(Math.max(0, R.me.fin || R.t))); setT(E.sp, String(Math.round(Math.abs(R.me.b.speed) * 3.6))); E.fu.style.width = R.me.b.fury * 100 + '%'; mx.clearRect(0, 0, 260, 260); mx.drawImage(mapImg, 0, 0); for (const a of [...R.all].reverse()) { const [x, y] = mapF(a.b.x, a.b.z); mx.beginPath(); mx.arc(x, y, a.me ? 13 : 9, 0, 7); mx.fillStyle = a.me ? '#ffb52e' : item('suit', a.look.suit).a; mx.fill(); mx.lineWidth = 3; mx.strokeStyle = '#1d0907'; mx.stroke(); } if (msgT > 0 && (msgT -= dt) <= 0) $('#msg').classList.remove('on'); }

const PXP = [130, 95, 75, 60, 50, 45], PC = [220, 150, 110, 70, 50, 40]; let gain = null;
function finish() { const R = race, p = ranking().indexOf(R.me) + 1; say(p === 1 ? '¡Victoria!' : p < 4 ? `¡Podio! ${p}.º` : `${p}.º puesto`, 3); audio.fx('win'); R.over = 3.2; const k = 1 + R.vi * .3, xp = Math.round(PXP[p - 1] * k + R.tricks / 40), co = Math.round(PC[p - 1] * k + R.tricks / 25), l0 = levelOf(save.xp), first = p <= 3 && !(save.best[R.v.id] <= 3); save.xp += xp; save.coins += co; save.best[R.v.id] = Math.min(save.best[R.v.id] || 9, p); const lt = R.t - R.lapT; if (lt > 10) R.best = R.best ? Math.min(R.best, lt) : lt; const rec = !save.times[R.v.id] || R.best < save.times[R.v.id]; if (rec) save.times[R.v.id] = R.best; store(); gain = { p, xp, co, l0, l1: levelOf(save.xp), first, rec, best: R.best }; }
function results() { const R = race, g = gain, tot = R.v.laps * R.track.N, L = ranking(), nx = VILLAGES[R.vi + 1]; const news = CATS.flatMap(([, , l]) => l).filter(i => i.lv > g.l0 && i.lv <= g.l1).map(i => i.name); let lastT = 0; const rows = L.map(a => { let t = a.fin || R.t + (tot - a.b.progress) / 14; t = Math.max(t, lastT + .1); lastT = t; return `<tr class="${a.me ? 'me' : ''}"><td>${L.indexOf(a) + 1}</td><td>${esc(a.name)}</td><td>${fmt(t)}</td></tr>`; }).join('');
  if (g.l1 > g.l0) audio.fx('level'); hud.hidden = true; ui.innerHTML = `<div class="scr dim"><div class="box scroll"><h2>${g.p === 1 ? 'Has ganado' : g.p < 4 ? 'Has subido al podio' : 'Carrera terminada'}</h2><table class="res">${rows}</table><div class="gain"><span>+${g.xp} XP</span><span><i class="coin"></i>+${g.co}</span><span>Mejor vuelta ${fmt(g.best)}${g.rec ? ', récord' : ''}</span></div>${g.l1 > g.l0 ? `<p class="up">¡Subes al nivel ${g.l1}!${news.length ? ' Ya puedes conseguir: ' + news.join(', ') + '.' : ''}</p>` : ''}${g.first && nx ? `<p class="up">Nuevo pueblo abierto: ${nx.name}.</p>` : g.p > 3 && nx && !(save.best[R.v.id] <= 3) ? `<p>Acaba entre los tres primeros para abrir ${nx.name}.</p>` : ''}<div class="row"><button class="big" data-a="again">Repetir</button><button class="big" data-a="garage">Garaje</button><button class="big go" data-a="${g.p < 4 && nx ? 'next' : 'sel'}">${g.p < 4 && nx ? 'Siguiente pueblo' : 'Pueblos'}</button></div></div></div>`; }
function pause(on = !race?.paused) { if (!race || mode !== 'race' || race.me.fin) return; race.paused = on; input.release(); audio.engine(null); audio.music(!on); if (on) options(true); else { ui.innerHTML = ''; last = performance.now(); } }
input.hooks.pause = pause; $('#pause').addEventListener('click', () => pause(true)); document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); if (document.hidden && race && !race.paused && !DEV) pause(true); });

// ---------- menús ----------
const wallet = () => { const l = levelOf(save.xp), a = xpFor(l), b = xpFor(l + 1); return `<div class="wallet"><div class="lv"><span>Nivel ${l}</span><div class="xp"><i style="width:${l > 19 ? 100 : (save.xp - a) / (b - a) * 100}%"></i></div></div><span><i class="coin"></i>${save.coins}</span></div>`; };
const head = t => `<header><div class="back"><button data-a="home">Volver</button><h2>${t}</h2></div>${wallet()}</header>`;
function toMenu(s) { if (mode === 'race') { endRace(); mode = 'menu'; } audio.music(true); renderer.toneMappingExposure = 1.1; tryOn = null; screen = s; ({ home, sel, garage: garageUi, options })[s](); dress(); resize(); }
function home() { ui.innerHTML = `<div class="scr home"><div><h1>Devil Race</h1><p>Motocross infernal por los pueblos del mundo. Sube de nivel, viste a tu demonio y llega hasta Villa Infierno.</p></div><div class="menu"><button class="big go" data-a="sel">Correr</button><button class="big" data-a="garage">Garaje</button><button class="big" data-a="options">Opciones</button></div>${wallet()}</div>`; }
const open = i => i === 0 || save.best[VILLAGES[i - 1].id] <= 3;
const outline = p => { const n = p.length, q = (a, b) => [150 - (a[0] + b[0]) / 2, 150 - (a[1] + b[1]) / 2]; let d = 'M' + q(p[n - 1], p[0]); p.forEach((c, i) => { d += `Q${150 - c[0]},${150 - c[1]} ${q(c, p[(i + 1) % n])}`; }); return `<svg viewBox="-12 -12 324 324" aria-hidden="true"><path d="${d}Z" fill="none" stroke="rgba(30,8,4,.55)" stroke-width="24"/><path d="${d}Z" fill="none" stroke="#fff3e4" stroke-width="11"/></svg>`; };
function sel() { ui.innerHTML = `<div class="scr sel">${head('Elige pueblo')}<div class="cards scroll">${VILLAGES.map((v, i) => { const T = THEMES[v.style], ok = open(i), b = save.best[v.id], w = T.walls; return `<button class="card ${ok ? '' : 'lock'}" data-a="${ok ? 'run' : 'lock'}" data-i="${i}" style="background:linear-gradient(${T.top},${T.hor} 45%,${w[0]} 45.5% 60%,${T.dirt} 60.5%)">${outline(v.pts)}<em>${ok ? (b ? `Mejor: ${b}.º` : 'Nuevo') : 'Cerrado'}</em><b>${v.name}</b><span>${v.place}. ${v.laps} vueltas${save.times[v.id] ? `. Récord ${fmt(save.times[v.id])}` : ''}</span><span>${ok ? v.blurb : `Queda entre los tres primeros en ${VILLAGES[i - 1].name}`}</span></button>`; }).join('')}</div></div>`; }
const sw = (c, i) => c === 'suit' ? `linear-gradient(135deg,${i.a} 50%,${i.b} 50%)` : c === 'skin' ? i.c : i.c ? `linear-gradient(135deg,${i.c} 60%,${i.c2 || i.c} 60%)` : 'linear-gradient(135deg,#6b2a1c,#2c120c)';
function garageUi(keep) { const sc = keep ? $('.items')?.scrollTop : 0, lv = levelOf(save.xp), C = CATS.find(c => c[0] === tab), tr = tryOn?.[tab]; ui.innerHTML = `<div class="scr gar">${head('Garaje')}<div class="side"><div class="name"><input id="nm" maxlength="13" value="${esc(save.name)}" aria-label="Nombre del piloto" autocomplete="off"><input id="nu" inputmode="numeric" maxlength="3" value="${esc(save.num)}" aria-label="Dorsal" autocomplete="off"></div><div class="tabs">${CATS.map(([id, n]) => `<button data-a="tab" data-i="${id}" class="${id === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="items scroll">${C[2].map(i => { const o = owned(tab, i), on = save.look[tab] === i.id, lk = !o && lv < i.lv, t = tr === i.id; return `<button class="it ${on ? 'on' : ''} ${lk ? 'no' : ''}" data-a="item" data-i="${i.id}" ${t ? 'style="border-color:#fff3e4"' : ''}><i style="background:${sw(tab, i)}"></i><div style="flex:1"><b>${i.name}</b><span>${on ? 'Puesto' : o ? 'Tuyo' : lk ? `Nivel ${i.lv}` : t ? (save.coins >= i.cost ? `Toca otra vez: comprar por ${i.cost}` : `Te faltan ${i.cost - save.coins} monedas`) : `<i class="coin" style="width:.85em;height:.85em;border-radius:50%"></i>${i.cost}`}</span>${tab === 'bike' ? `<div class="stat">${[['Potencia', (i.power - .8) / .45], ['Agarre', (i.grip - .85) / .3], ['Aire', (i.air - .7) / .6]].map(([n, w]) => `<span>${n}</span><u style="--w:${w * 100}%"></u>`).join('')}</div>` : ''}</div></button>`; }).join('')}</div></div></div>`; if (sc) $('.items').scrollTop = sc;
  $('#nm').onchange = e => { save.name = e.target.value.trim() || 'Demonio'; store(); dress(); }; $('#nu').onchange = e => { save.num = clamp(parseInt(e.target.value) || 0, 0, 999); e.target.value = save.num; store(); dress(); }; }
const OPT = [['assist', 'Ayuda al pilotar', 'Fácil gira y frena contigo. Realista castiga los malos aterrizajes.', ['Fácil', 'Normal', 'Realista']], ['auto', 'Gas automático', 'La moto acelera sola; tú giras y frenas.', ['No', 'Sí']], ['quality', 'Gráficos', 'Baja si el iPad se calienta o va a tirones.', ['Básico', 'Bueno', 'Máximo']], ['music', 'Música', '', ['No', 'Sí']], ['sound', 'Sonido', '', ['No', 'Sí']]];
function options(p) { const inR = mode === 'race'; ui.innerHTML = `<div class="scr dim"><div class="box scroll"><h2>${inR ? 'Pausa' : 'Opciones'}</h2>${OPT.map(([k, n, d, v]) => `<div class="opt"><div>${n}${d ? `<small>${d}</small>` : ''}</div><div class="seg">${v.map((t, i) => `<button data-a="opt" data-k="${k}" data-i="${i}" class="${+save.opt[k] === i ? 'on' : ''}">${t}</button>`).join('')}</div></div>`).join('')}${inR ? '' : '<p>Joystick: izquierda y derecha para girar; abajo echa el cuerpo atrás y arriba, adelante. En el aire, mantenlo para dar un mortal. También funciona con mando y con teclado (flechas, Mayús para la furia, espacio para el truco).</p>'}<div class="row">${inR ? '<button class="big" data-a="quit">Salir</button><button class="big" data-a="again">Reiniciar</button><button class="big go" data-a="resume">Seguir</button>' : '<button class="big go" data-a="home">Listo</button>'}</div></div></div>`; }
let busy = false;
ui.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || busy) return; const a = b.dataset.a, i = b.dataset.i; audio.fx('click'); const go = async v => { busy = true; try { await startRace(v); } catch (x) { console.error(x); await load('No se ha podido cargar el pueblo: ' + x.message, 0); setTimeout(() => { load(null); mode = 'menu'; race = null; toMenu('home'); }, 3000); } busy = false; };
  if (a === 'home' || a === 'sel' || a === 'garage' || a === 'options') toMenu(a); if (a === 'quit') toMenu('home'); if (a === 'run') go(+i); if (a === 'again') go(race.vi); if (a === 'next') go(race.vi + 1); if (a === 'resume') pause(false);
  if (a === 'tab') { tab = i; tryOn = null; garageUi(); dress(); }
  if (a === 'item') { const it = item(tab, i); if (owned(tab, it)) { save.look[tab] = i; tryOn = null; store(); } else if (tryOn?.[tab] === i && levelOf(save.xp) >= it.lv && save.coins >= it.cost) { save.coins -= it.cost; save.own[tab + ':' + i] = 1; save.look[tab] = i; tryOn = null; store(); audio.fx('buy'); } else tryOn = { [tab]: i }; garageUi(true); dress(); }
  if (a === 'opt') { const k = b.dataset.k; save.opt[k] = ['assist', 'quality'].includes(k) ? +i : !!+i; store(); if (k === 'quality') { ratio = maxRatio(); resize(); } if (race) race.me.b.assist = save.opt.assist; options(); } });

// ---------- bucle ----------
let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last, dt = clamp(ms / 1000, .001, .05); last = t;
  if (mode === 'race' && race) { if (race.paused || busy) return; adapt(ms); tick(dt); renderer.render(race.scene, cam); }
  else if (garage && mode === 'menu') { const g = garage; if (!drag) g.spin += dt * .16; g.st.yaw = g.spin; g.st.wave = damp(g.st.wave, screen === 'home' && Math.sin(t / 2600) > .3 ? 1 : 0, 5, dt); g.racer?.update(g.st, dt, {}); cam.fov = 33; cam.position.set(0, 1.7, 5.9); cam.lookAt(0, .98, 0); cam.updateProjectionMatrix(); g.parts.update(dt, cam.position); renderer.render(g.scene, cam); }
}
function tick(dt) { stepRace(dt); if (!race) return; camera(dt); drawHud(dt); }
if (DEV) window.game = { startRace, tick, toMenu, get race() { return race; }, save, render: () => renderer.render(race.scene, cam), info: renderer.info, results, tabTo: t => { tab = t; garageUi(); } };
(async () => { await load('Encendiendo el infierno…', 20); await Promise.race([Promise.all(['800 40px "Grenze Gotisch"', '800 40px "Saira Condensed"', '600 18px "Saira Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => { }); ratio = maxRatio(); input.init(); garage = makeGarage(); await load('Vistiendo a tu demonio…', 70); toMenu('home'); resize(); await load(null); last = performance.now(); requestAnimationFrame(frame); window.done = 1;
  if (!DEV && 'serviceWorker' in navigator && window.top === window && /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => { }); })();
