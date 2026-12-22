// Constructor de geometría fusionada y materiales PBR por vértice (pocas llamadas de dibujo = fluido en iPad)
import * as THREE from 'three';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();
export const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(_p.fromArray(p), _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')), Array.isArray(s) ? _s.fromArray(s) : _s.set(s, s, s));

export class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.x = []; this.i = []; this.count = 0; }
  // o: m matriz, c color, r rugosidad, mt metal, e emisión, uv escala de proyección en metros, ao oscurecido inferior, shade(v,color)
  add(geo, o = {}) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, m = o.m || _m.identity(), base = this.count, col = new THREE.Color(o.c ?? 0xffffff);
    _n.getNormalMatrix(m); const flip = m.determinant() < 0; geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const ly = _v.y, lx = _v.x, lz = _v.z; _c.copy(col);
      if (o.ao) _c.multiplyScalar(1 - o.ao * (1 - (ly - y0) / (y1 - y0 || 1)));
      if (o.shade) o.shade(_v, _c);
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (o.uv) { const sx = m.elements, kx = Math.hypot(sx[0], sx[1], sx[2]) * o.uv, ky = Math.hypot(sx[4], sx[5], sx[6]) * o.uv, kz = Math.hypot(sx[8], sx[9], sx[10]) * o.uv, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (o.roof) this.u.push(ax > az ? lz * kz : lx * kx, (ax > az ? Math.hypot(lx * kx, ly * ky) : Math.hypot(lz * kz, ly * ky)) * (o.roof));
        else if (ay > ax && ay > az) this.u.push(lx * kx, lz * kz); else if (ax > az) this.u.push(lz * kz, ly * ky); else this.u.push(lx * kx, ly * ky); }
      else this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      _v.applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.set(nx, ny, nz).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b); this.x.push(o.r ?? .7, o.mt ?? 0, o.e ?? 0);
    }
    const I = geo.index, cnt = I ? I.count : P.count;
    for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; flip ? this.i.push(base + a, base + c, base + b) : this.i.push(base + a, base + b, base + c); }
    this.count += P.count; return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aP', f(this.x, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
// Material único: rugosidad, metal y emisión van en cada vértice
export function vertexMaterial(opts = {}, extra) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vP.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vP.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * vP.z;');
    extra && extra(sh);
  };
  m.customProgramCacheKey = () => 'vp' + (extra ? extra.key || extra.toString().length : '');
  return m;
}
export const box = (w = 1, h = 1, d = 1) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 12, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
export const rod = (a, b, r0, r1 = r0, seg = 8) => { // cilindro entre dos puntos
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g;
};
// tubo por puntos con radio variable
export function tube(pts, rad, seg = 24, rs = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(seg), pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r = typeof rad === 'function' ? rad(t) : rad;
    for (let j = 0; j <= rs; j++) { const a = j / rs * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), nn = fr.normals[i], bb = fr.binormals[i], n = [nn.x * x + bb.x * y, nn.y * x + bb.y * y, nn.z * x + bb.z * y]; pos.push(p.x + n[0] * r, p.y + n[1] * r, p.z + n[2] * r); nor.push(...n); uv.push(t, j / rs); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// perfil lateral (z, y) extruido a lo ancho
export function prof(pts, w, bev = .02, spline = true) {
  const s = new THREE.Shape(); s.moveTo(...pts[0]); spline ? s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new THREE.Vector2(...p))) : pts.slice(1).forEach(p => s.lineTo(...p));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(w - 2 * bev, .001), bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 5 });
  g.translate(0, 0, -Math.max(w - 2 * bev, .001) / 2); g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); return g;
}
// esfera esculpida: bumps = [dirección, amplitud, agudeza]
export function sculpt(r, scale, bumps, a = 36, b = 28) {
  const g = sph(1, a, b), P = g.attributes.position, d = bumps.map(([v, amp, k]) => [new THREE.Vector3(...v).normalize(), amp, k]);
  for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).normalize(); let h = 1; for (const [v, amp, k] of d) h += amp * Math.exp((_v.dot(v) - 1) * k); P.setXYZ(i, _v.x * h * r * scale[0], _v.y * h * r * scale[1], _v.z * h * r * scale[2]); }
  g.computeVertexNormals(); return g;
}
