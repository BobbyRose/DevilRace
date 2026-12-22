// Controles: táctil (multitoque), teclado y mando
import { clamp, damp } from './util.js';
import { save } from './catalog.js';
export const raw = { steer: 0, lean: 0, gas: 0, brake: 0, boost: false, trick: false };
const keys = {}; const $ = s => document.querySelector(s); let sx = 0, sy = 0; const held = {}; export const hooks = { pause() { } };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.code] = 1; if (e.code === 'Escape' || e.code === 'KeyP') hooks.pause(); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; release(); });
export function release() { for (const k in held) held[k] = null; sx = sy = 0; document.querySelectorAll('.pad.on').forEach(e => e.classList.remove('on')); const n = $('#knob'); if (n) n.style.transform = ''; }
export function init() {
  const st = $('#stick'), kn = $('#knob'); let id = null, ox = 0, oy = 0;
  st.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { st.setPointerCapture(id); } catch { } ox = e.clientX; oy = e.clientY; const r = st.getBoundingClientRect(), b = $('#base'); b.style.left = clamp(ox - r.left, 70, r.width - 40) + 'px'; b.style.top = clamp(oy - r.top, 40, r.height - 70) + 'px'; b.classList.add('on'); e.preventDefault(); });
  st.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const R = 62, dx = e.clientX - ox, dy = e.clientY - oy, l = Math.hypot(dx, dy), k = l > R ? R / l : 1; sx = clamp(dx / R, -1, 1); sy = clamp(dy / R, -1, 1); kn.style.transform = `translate(${dx * k}px,${dy * k}px)`; });
  const up = e => { if (e.pointerId !== id) return; id = null; sx = sy = 0; kn.style.transform = ''; $('#base').classList.remove('on'); }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); st.addEventListener('lostpointercapture', up);
  document.querySelectorAll('.pad').forEach(b => { const k = b.dataset.k; b.addEventListener('pointerdown', e => { held[k] = e.pointerId; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); }); const off = e => { if (held[k] === e.pointerId) { held[k] = null; b.classList.remove('on'); } }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); });
  for (const t of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => e.preventDefault());
}
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); const h = k => held[k] != null; let pp = false;
export function read(dt) {
  const K = (a, b) => (keys[a] || keys[b]) ? 1 : 0; let s = K('ArrowRight', 'KeyD') - K('ArrowLeft', 'KeyA'), l = 0, g = K('ArrowUp', 'KeyW'), b = K('ArrowDown', 'KeyS'), bo = K('ShiftLeft', 'ShiftRight'), tr = K('Space', 'KeyE'); l = K('KeyK') - K('KeyI');
  const c = dz(sx, .1); s += Math.sign(c) * Math.pow(Math.abs(c), 1.35); l += dz(sy, .42); g = Math.max(g, h('gas') ? 1 : 0); b = Math.max(b, h('brake') ? 1 : 0); bo = bo || h('boost'); tr = tr || h('trick');
  const p = [...(navigator.getGamepads?.() || [])].find(q => q?.connected); if (p) { const B = i => p.buttons[i]?.value || 0; s += dz(p.axes[0] || 0, .12); l += dz(p.axes[1] || 0, .3); g = Math.max(g, B(7), B(0)); b = Math.max(b, B(6), B(1)); bo = bo || B(5) > .5 || B(2) > .5; tr = tr || B(3) > .5 || B(4) > .5; const q = B(9) > .5; if (q && !pp) hooks.pause(); pp = q; }
  if (save.opt.auto && !b) g = 1;
  raw.steer = damp(raw.steer, clamp(s, -1, 1), 13, dt); raw.lean = damp(raw.lean, clamp(l, -1, 1), 14, dt); raw.gas = damp(raw.gas, g, 16, dt); raw.brake = damp(raw.brake, b, 18, dt); raw.boost = !!bo; raw.trick = !!tr; return raw;
}
