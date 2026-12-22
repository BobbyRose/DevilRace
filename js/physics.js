// Física de la moto: chasis rígido con cabeceo, dos suspensiones independientes, neumáticos con
// círculo de rozamiento, transferencia de pesos (caballitos/invertidos), peraltes y vuelo balístico.
// Convenio: avance = (sin yaw, 0, cos yaw); cabeceo + = morro arriba; inclinación + = derecha.
import { clamp, lerp, wrapPi, damp } from './util.js';
import { W, LIMIT } from './tracks.js';

export const G = 9.81, R_WHEEL = .34, SAG = .1;
const M = 185, I = 72, XF = .74, XR = -.68, DROP = .62, TRAVEL = .27;
const KS = 9000, CB = 820, CR = 1250, KB = 70000;
export const LEAN_MAX = .86, STEP = 1 / 240;

// Nivel de ayuda: 0 fácil, 1 normal, 2 realista
const ASSIST = [{ air: 1, tip: 1.35, wheelie: 1, land: 22 }, { air: .8, tip: 1.05, wheelie: .8, land: 16.5 }, { air: .5, tip: .85, wheelie: .62, land: 14.5 }];

export class Bike {
  constructor(track, spec = {}) {
    this.track = track;
    this.spec = { power: 1, grip: 1, top: 26.5, air: 1, ...spec };
    this.assist = 1;
    this.in = { steer: 0, gas: 0, brake: 0, lean: 0, boost: false, trick: false };
    this.loc = { s: 0, d: 0, i: 0 };
    this.reset(0, 0, 0);
    this.progress = 0; this.fury = .35;
  }
  reset(s, d, v = 0) {
    const p = this.track.point(s, d);
    Object.assign(this, { x: p.x, z: p.z, y: this.track.height(p.x, p.z) + .9, yaw: p.yaw, vx: Math.sin(p.yaw) * v, vz: Math.cos(p.yaw) * v, vy: 0, roll: 0, rollV: 0, q: 0, r: 0,
      cf: SAG, cr: SAG, nf: 0, nr: 0, air: 0, spin: 0, wheel: this.wheel || 0, wheelF: this.wheelF || 0, crashed: 0, invul: 1.5, slip: 0, flip: 0, trick: 0, trickAcc: 0, boosting: false, speed: v, offroad: false });
    const e = .7; this.pitch = Math.atan2(this.track.height(p.x + Math.sin(p.yaw) * e, p.z + Math.cos(p.yaw) * e) - this.track.height(p.x - Math.sin(p.yaw) * e, p.z - Math.cos(p.yaw) * e), 2 * e);
    this.track.locate(this.x, this.z, s, 8, this.loc); this.ev = [];
  }
  crash(why) {
    if (this.crashed || this.invul > 0) return;
    this.crashed = 2.1; this.fury = Math.max(0, this.fury - .15); this.trick = 0; this.ev.push({ t: 'crash', why });
  }
  update(dt) { // dt múltiplo de STEP
    const n = Math.max(1, Math.round(dt / STEP));
    for (let i = 0; i < n; i++) this.step(STEP);
    const old = this.loc.s; this.track.locate(this.x, this.z, old, 8, this.loc);
    let ds = this.loc.s - old; if (ds > this.track.N / 2) ds -= this.track.N; if (ds < -this.track.N / 2) ds += this.track.N;
    this.progress += ds;
  }
  step(dt) {
    const T = this.track, A = ASSIST[this.assist], c = this.in;
    if (this.invul > 0) this.invul -= dt;
    if (this.crashed) { this.tumble(dt); return; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const fx = sy * cp, fy = sp, fz = cy * cp, ux = -sy * sp, uy = cp, uz = -cy * sp; // avance y "arriba" del chasis
    const off = Math.abs(this.loc.d) > W + 1; this.offroad = off;
    const mu = (off ? .8 : T.icy ? .98 : 1.18) * this.spec.grip;
    let Fx = 0, Fy = -M * G, Fz = 0, tq = 0, bank = 0, slope = 0, cont = 0, spin = 0, slipAmt = 0, hit = 0;
    const vF = this.vx * sy + this.vz * cy; this.speed = vF;
    // --- motor: par limitado por potencia y corte arriba
    const boost = c.boost && this.fury > 0 && c.gas > .1; this.boosting = boost;
    if (boost) this.fury = Math.max(0, this.fury - dt * .3);
    const top = this.spec.top * (boost ? 1.2 : 1), eng = Math.min(1750, 27000 / Math.max(vF, 4)) * this.spec.power * (boost ? 1.4 : 1) * clamp(1 - Math.pow(Math.max(vF, 0) / top, 5));
    let gas = c.gas;
    for (let w = 0; w < 2; w++) {
      const X = w ? XR : XF, wx = this.x + fx * X - ux * DROP, wy = this.y + fy * X - uy * DROP, wz = this.z + fz * X - uz * DROP;
      const e = .3, h = T.height(wx, wz), gx = (T.height(wx + e, wz) - T.height(wx - e, wz)) / (2 * e), gz = (T.height(wx, wz + e) - T.height(wx, wz - e)) / (2 * e);
      const nl = 1 / Math.sqrt(1 + gx * gx + gz * gz), nx = -gx * nl, ny = nl, nz = -gz * nl;
      const dep = (h - wy) * ny + R_WHEEL;
      if (dep <= 0) { w ? (this.cr = damp(this.cr, 0, 14, dt), this.nr = 0) : (this.cf = damp(this.cf, 0, 14, dt), this.nf = 0); continue; }
      const comp = Math.min(dep / Math.max(.45, ux * nx + uy * ny + uz * nz), .5);
      const Yo = -(DROP + R_WHEEL - Math.min(comp, TRAVEL)); // brazo hasta el contacto
      const pvx = this.vx + this.q * (X * ux - Yo * fx), pvy = this.vy + this.q * (X * uy - Yo * fy), pvz = this.vz + this.q * (X * uz - Yo * fz);
      const vn = pvx * nx + pvy * ny + pvz * nz;
      let N = KS * comp - (vn < 0 ? CB : CR) * vn; if (comp > TRAVEL) N += KB * (comp - TRAVEL) - (vn < 0 ? 1500 * vn : 0);
      N = clamp(N, 0, 16000); hit = Math.max(hit, -vn);
      // ejes del contacto: t = rodadura, s = lateral (izquierda)
      let k = fx * nx + fy * ny + fz * nz, ax = fx - nx * k, ay = fy - ny * k, az = fz - nz * k; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const lx = ny * az - nz * ay, ly = nz * ax - nx * az, lz = nx * ay - ny * ax;
      const vt = pvx * ax + pvy * ay + pvz * az, vl = pvx * lx + pvy * ly + pvz * lz, cap = mu * N;
      let ft = 0;
      const rel = this.pitch - Math.asin(clamp(ay, -1, 1));
      if (w) { // trasera: tracción
        const g2 = gas * lerp(1, clamp(1 - (rel + this.q * .16 - .2) / .28), A.wheelie), want = eng * g2;
        ft = Math.min(want, cap); spin = clamp((want - cap * .85) / 900);
        ft -= clamp(c.brake * 900 * (vt > .3 ? 1 : vt / .3), 0, cap * .9);
        if (c.brake > .2 && vt < 2 && gas < .1) ft -= clamp((vt + 2.5) * 200, 0, 500) * c.brake; // marcha atrás lenta
      } else ft -= clamp(c.brake * 1500 * lerp(1, clamp(1 + (rel + this.q * .14 + .1) / .25), A.wheelie), 0, cap * .9) * clamp(vt / .5, 0, 1);
      ft -= Math.sign(vt) * Math.min(Math.abs(vt) * 40, (off ? .13 : .022) * N) * (off ? clamp(Math.abs(vt) / 9) : 1);
      const latCap = Math.sqrt(Math.max(cap * cap - ft * ft * .75, cap * cap * .12)), fl = -latCap * Math.tanh(vl * 1.1);
      slipAmt = Math.max(slipAmt, Math.abs(vl));
      const Rx = nx * N + ax * ft + lx * fl, Ry = ny * N + ay * ft + ly * fl, Rz = nz * N + az * ft + lz * fl;
      Fx += Rx; Fy += Ry; Fz += Rz;
      const Ru = Rx * ux + Ry * uy + Rz * uz, Rf = Rx * fx + Ry * fy + Rz * fz; tq += X * Ru - Yo * Rf;
      cont++; bank += Math.asin(clamp(ly, -1, 1)); slope += Math.asin(clamp(ay, -1, 1));
      if (w) { this.cr = Math.min(comp, .3); this.nr = N; } else { this.cf = Math.min(comp, .3); this.nf = N; }
    }
    this.spin = damp(this.spin, spin, 10, dt); this.slip = cont ? damp(this.slip, slipAmt, 12, dt) : 0;
    // --- aire: resistencia
    const v2 = Math.hypot(this.vx, this.vy, this.vz), dr = .32 * v2; Fx -= this.vx * dr; Fy -= this.vy * dr * .5; Fz -= this.vz * dr;
    if (cont) {
      bank /= cont; slope /= cont;
      if (this.air > .22) this.land(hit, slope, A);
      if (this.crashed) return;
      this.air = 0; this.flip = 0; this.airPitch = this.pitch;
      tq += -c.lean * -190; // el piloto echa el cuerpo atrás (+) o adelante (-)
      // el piloto equilibra el cabeceo moviendo su peso (par limitado, como en la realidad)
      const sl = this.slopeUnder(sy, cy), bal = wrapPi(this.pitch - sl);
      tq += clamp(-bal * 1500 - this.q * 190, -620, 620) * (.35 + .65 * A.wheelie) * (1 - Math.abs(c.lean) * .45);
      // inclinación: el piloto tumba la moto; el giro sale del equilibrio g·tan(ángulo)
      const vv = Math.abs(vF), tgt = c.steer * LEAN_MAX * clamp(vv / 7, .12, 1);
      this.rollV += ((tgt - this.roll) * 62 - this.rollV * 14.5) * dt; this.roll += this.rollV * dt;
      const eff = clamp(this.roll + clamp(bank, -.6, .6) * Math.min(1, Math.abs(this.roll) * 3), -1.15, 1.15), kmax = .34;
      const kap = clamp(G * Math.tan(eff) / Math.max(vv * vv, 1), -kmax, kmax), slide = 1 + this.spin * .45 * clamp(Math.abs(this.roll) * 2) + c.brake * .15;
      const rt = -kap * vF * slide; this.r = damp(this.r, rt, 11, dt);
    } else {
      this.air += dt; 
      // --- vuelo: el piloto rota la moto con el cuerpo; gas sube el morro y freno lo baja
      let want = c.lean * 4.7 * this.spec.air, rate = 3.4;
      if (Math.abs(c.lean) < .25) { // ayuda: buscar el ángulo de la recepción
        const t = clamp(this.vy > 0 ? .7 : .35, .1, .7), X = this.x + this.vx * t, Z = this.z + this.vz * t, a = T.height(X + sy * .7, Z + cy * .7), b = T.height(X - sy * .7, Z - cy * .7);
        const tp = clamp(Math.atan2(a - b, 1.4), -.5, .45) + .05; want = clamp(wrapPi(tp - this.pitch) * 5, -5, 5) * A.air; rate = 7 * A.air;
        want += (gas * .35 - c.brake * .9) * (1 - A.air * .8);
      }
      this.q += clamp((want - this.q) * rate, -14, 14) * dt; tq = 0;
      this.flip += this.q * dt;
      const tgt = c.steer * .55; this.rollV += ((tgt - this.roll) * 22 - this.rollV * 9) * dt; this.roll += this.rollV * dt;
      const va = Math.atan2(this.vx, this.vz), er = wrapPi(va - this.yaw); this.r = damp(this.r, clamp(er * 3, -1.5, 1.5) * A.air - c.steer * .5, 4, dt);
      if (c.trick && this.air > .12) { this.trick = Math.min(1, this.trick + dt * 3.2); if (this.trick > .85) this.trickAcc += dt; } else this.trick = Math.max(0, this.trick - dt * 4.2);
    }
    this.q = clamp(this.q + tq / I * dt, -9, 9);
    this.vx += Fx / M * dt; this.vy += Fy / M * dt; this.vz += Fz / M * dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    this.pitch += this.q * dt; this.yaw += this.r * dt;
    this.wheelF += vF / R_WHEEL * dt; this.wheel += (vF + this.spin * 14 + (cont ? 0 : gas * 9)) / R_WHEEL * dt;
    if (cont) { this.trick = Math.max(0, this.trick - dt * 6); }
    // el chasis toca el suelo
    const g = this.y - T.height(this.x, this.z);
    if (g < .32) { if (this.invul > 0) { this.y += .32 - g; this.vy = Math.max(0, this.vy); this.pitch = damp(this.pitch, slope, 10, dt); this.q *= .9; } else this.crash('suelo'); }
    if (cont && cp * Math.cos(this.roll) < .15) this.crash('vuelco');
    this.wall(dt);
  }
  slopeUnder(sy, cy) {
    const T = this.track, a = T.height(this.x + sy * XF, this.z + cy * XF), b = T.height(this.x + sy * XR, this.z + cy * XR);
    return Math.atan2(a - b, XF - XR);
  }
  land(hit, slope, A) {
    const rel = Math.abs(wrapPi(this.pitch - slope)), flips = Math.floor((Math.abs(this.flip) + 1.2) / (2 * Math.PI));
    this.pitch = slope + wrapPi(this.pitch - slope);
    if (rel > A.tip) return this.crash('morro');
    if (hit > A.land) return this.crash('impacto');
    if (this.trick > .6 && this.assist > 0) return this.crash('truco');
    const pts = (this.air > .6 ? this.air * 100 : 0) + this.trickAcc * 400 + flips * 600;
    if (pts > 60) this.fury = Math.min(1, this.fury + pts / 1500);
    this.ev.push({ t: 'land', hit, air: this.air, flips, trick: this.trickAcc, pts: Math.round(pts / 10) * 10 }); this.trickAcc = 0;
  }
  wall(dt) {
    const L = this.track.locate(this.x, this.z, this.loc.s, 8, this._l ||= {}), o = Math.abs(L.d) - LIMIT;
    if (o <= 0) return;
    const i = L.i, sg = Math.sign(L.d), nx = this.track.tz[i] * sg, nz = -this.track.tx[i] * sg, vn = this.vx * nx + this.vz * nz;
    this.x -= nx * o; this.z -= nz * o;
    if (vn > 0) { this.vx -= nx * vn * 1.25; this.vz -= nz * vn * 1.25; if (vn > 2) this.ev.push({ t: 'wall', hit: vn }); if (vn > (this.assist > 1 ? 9 : 11.5) && this.assist > 0) this.crash('valla');
      const to = Math.atan2(this.track.tx[i], this.track.tz[i]); this.yaw += wrapPi(to - this.yaw) * .08; }
    const k = Math.exp(-.8 * dt); this.vx *= k; this.vz *= k;
  }
  tumble(dt) {
    this.crashed -= dt; const T = this.track; this.vy -= G * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.boosting = false;
    const h = T.height(this.x, this.z) + .42;
    if (this.y < h) { this.y = h; if (this.vy < -1.5) this.vy *= -.3; else this.vy = 0; const k = Math.exp(-2.6 * dt); this.vx *= k; this.vz *= k; this.q *= Math.exp(-4 * dt); this.roll = damp(this.roll, (this.roll < 0 ? -1 : 1) * 1.45, 6, dt); this.pitch = damp(this.pitch, 0, 4, dt); }
    this.pitch += this.q * dt * .6; this.yaw += this.r * dt * .5; this.speed = Math.hypot(this.vx, this.vz); this.air = 0; this.spin = 0; this.wall(dt);
    if (this.crashed <= 0) { const p = this.progress; this.reset(this.loc.s, clamp(this.loc.d, -3.5, 3.5), 5); this.progress = p; this.invul = 2; this.ev.push({ t: 'respawn' }); }
  }
}

// Choques entre motos
export function collide(bikes) {
  for (let i = 0; i < bikes.length; i++) for (let j = i + 1; j < bikes.length; j++) {
    const a = bikes[i], b = bikes[j]; if (a.crashed || b.crashed) continue;
    const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(b.y - a.y) > 1.3) continue;
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), lo = dx * s + dz * c, la = dx * c - dz * s; // elipse alargada en el avance
    const e = Math.hypot(lo / 1.9, la / .85); if (e >= 1 || e < 1e-4) continue;
    const d = Math.hypot(dx, dz) || 1, nx = c * Math.sign(la || 1) * .85 + dx / d * .15, nz = -s * Math.sign(la || 1) * .85 + dz / d * .15, p = (1 - e) * .16;
    a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p;
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const k = rv * .6; a.vx += nx * k; a.vz += nz * k; b.vx -= nx * k; b.vz -= nz * k; if (rv < -1.5) a.ev.push({ t: 'bump', hit: -rv }), b.ev.push({ t: 'bump', hit: -rv }); }
  }
}

// Piloto automático: lo usan los rivales y, en parte, la ayuda de dirección del modo fácil
export function autopilot(b, o, out) {
  const T = b.track, v = Math.max(b.speed, 2), look = 5.5 + v * .5, i0 = b.loc.i;
  let vmax = 99; const al = 8.6 * o.skill * o.skill * b.spec.grip * (T.icy ? .85 : 1);
  for (let k = 0; k < 46; k += 2) { const kk = Math.abs(T.K[T.at(i0 + k)]); if (kk < .008) continue; vmax = Math.min(vmax, Math.sqrt(al / kk + 2 * 5.2 * Math.max(0, k * T.step - 3))); }
  vmax = Math.min(vmax, b.spec.top * (o.pace ?? o.skill));
  const p = T.point(b.loc.s + look, o.lane), want = Math.atan2(p.x - b.x, p.z - b.z), er = wrapPi(want - b.yaw);
  const kap = 2 * Math.sin(clamp(er, -1.4, 1.4)) / look;
  out.steer = clamp(-Math.atan(v * v * kap / G) / LEAN_MAX * 1.12, -1, 1); if (v < 5) out.steer = clamp(-er * 2, -1, 1);
  const dv = vmax - b.speed; out.gas = clamp(dv * .8 + .25); out.brake = clamp((-dv - .6) * .45); out.lean = 0; out.vmax = vmax;
  return out;
}
