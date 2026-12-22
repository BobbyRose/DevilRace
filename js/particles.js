// Polvo, terrones, fuego y ambiente (nieve, pétalos, brasas)
import * as THREE from 'three';
class Pool {
  constructor(scene, n, add) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.sz = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.grow = new Float32Array(n); this.a0 = new Float32Array(n); this.grav = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.sz, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { H: { value: 800 } }, vertexShader: 'attribute vec4 c; attribute float s; varying vec4 v; uniform float H; void main(){ v=c; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(s*H/max(-p.z,.3),H*.35)*step(.001,c.a); v.a*=smoothstep(.4,1.6,-p.z); }', fragmentShader: 'varying vec4 v; void main(){ vec2 q=gl_PointCoord-.5; float d=dot(q,q)*4.; if(d>1.) discard; gl_FragColor=vec4(v.rgb,v.a*(1.-d)*(1.-d*.4));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, c, a, size, life, grow = 1, grav = 0) { const i = this.i = (this.i + 1) % this.n, k = i * 3; this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz; this.col[i * 4] = c.r; this.col[i * 4 + 1] = c.g; this.col[i * 4 + 2] = c.b; this.a0[i] = a; this.sz[i] = size; this.life[i] = this.max[i] = life; this.grow[i] = grow; this.grav[i] = grav; }
  update(dt) { const d = Math.exp(-1.6 * dt); for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; } this.life[i] -= dt; const k = i * 3, g = this.grav[i]; if (!g) { this.vel[k] *= d; this.vel[k + 1] *= d; this.vel[k + 2] *= d; } this.vel[k + 1] -= g * dt; this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt; this.sz[i] += this.grow[i] * dt; this.col[i * 4 + 3] = this.a0[i] * Math.min(1, this.life[i] / this.max[i] * 1.6); } for (const a of ['position', 'c', 's']) this.g.attributes[a].needsUpdate = true; }
  dispose() { this.o.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
const R = () => Math.random() - .5;
export class Particles {
  constructor(scene, theme) { this.dust = new Pool(scene, 900, false); this.fire = new Pool(scene, 420, true); this.T = theme; const c = h => new THREE.Color(h); this.cd = theme ? c(theme.dirt).lerp(c('#d8c4a8'), theme.lava ? .1 : .35) : c('#888'); this.ck = theme ? c(theme.dirt).multiplyScalar(.55) : c('#333'); this.cf = [c('#ff5208'), c('#ff8a14'), c('#e02003')]; this.amb = theme?.part; this.ca = { snow: c('#ffffff'), petal: c('#ffc0d0'), ember: c('#ff7a1a').multiplyScalar(1.8), dust: c('#fff0d8') }[this.amb]; this.acc = 0; }
  resize(h) { this.dust.m.uniforms.H.value = this.fire.m.uniforms.H.value = h; }
  bike(b, dt, near = 1) {
    if (b.crashed) { if (b.speed > 2 && Math.random() < dt * 50) this.dust.emit(b.x + R(), b.y, b.z + R(), R() * 3, 1 + Math.random() * 2, R() * 3, this.cd, .5, .7, 1, 1.6); return; }
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.x - s * .75, z = b.z - c * .75, y = b.y - .8;
    if (!b.air) { const p = b.spin * 1.2 + b.slip * .1 + (b.in.gas > .3 ? .12 : 0) + b.in.brake * .12, sp = Math.min(1, b.speed / 12);
      if (Math.random() < dt * 75 * near * (p + sp * .16)) this.dust.emit(x + R() * .3, y + .1, z + R() * .3, -s * 2 + R() * 2, .7 + Math.random() * 1.2, -c * 2 + R() * 2, this.cd, .3 + p * .12, .5, 1 + Math.random() * .8, 1.7);
      for (let k = 0; k < 3; k++) if (Math.random() < dt * 60 * near * Math.min(1.4, p)) { const v = 3 + Math.random() * 6; this.dust.emit(x, y + .05, z, b.vx * .35 - s * v + R() * 2.4, 2 + Math.random() * 4, b.vz * .35 - c * v + R() * 2.4, this.ck, 1, .05 + Math.random() * .1, .9, 0, 9.8); } }
    if (b.boosting) for (let k = 0; k < 2; k++) this.fire.emit(x + s * .1 - c * -.15, b.y + .15, z + c * .1 + s * -.15, b.vx * .75 - s * 3 + R(), b.vy * .7 + R() + .4, b.vz * .75 - c * 3 + R(), this.cf[Math.random() * 3 | 0], .5, .34, .32, -.7);
  }
  burst(b, hit) { for (let i = 0; i < Math.min(26, 6 + hit * 1.6); i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * hit * .35; this.dust.emit(b.x + Math.cos(a) * .4, b.y - .75, b.z + Math.sin(a) * .4, b.vx * .3 + Math.cos(a) * v, .5 + Math.random() * 1.6, b.vz * .3 + Math.sin(a) * v, this.cd, .42, .6, 1.1, 2); } }
  update(dt, cam) { if (this.amb && cam) { const f = this.amb === 'ember' ? this.fire : this.dust, rate = { snow: 85, petal: 30, ember: 42, dust: 6 }[this.amb]; this.acc += dt * rate; while (this.acc > 1) { this.acc--; const e = this.amb === 'ember', x = cam.x + R() * 44, z = cam.z + R() * 44; f.emit(x, cam.y + (e ? -2 + Math.random() * 3 : 1 + Math.random() * 9), z, R() * 2 + 1, e ? 1.5 + Math.random() * 2 : -1.1, R() * 2, this.ca, this.amb === 'dust' ? .3 : .9, this.amb === 'dust' ? .04 : .055 + Math.random() * .05, 3.6, 0, this.amb === 'snow' ? .001 : this.amb === 'petal' ? .001 : e ? -.2 : .001); } } this.dust.update(dt); this.fire.update(dt); }
  dispose() { this.dust.dispose(); this.fire.dispose(); }
}
