// Sonido sintetizado: motor de 4 tiempos, viento, golpes, público y un riff de metal
import { save } from './catalog.js';
import { clamp } from './util.js';
let A, out, eng, eng2, eg, ef, wind, wg, crowd, cg, nb, mus, roost, rg, next = 0, step = 0, playing = false;
const shaper = k => { const c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; c[i] = Math.tanh(x * k); } return c; };
export function unlock() {
  if (A) { if (A.state !== 'running') A.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); out.connect(A.destination);
  nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (f, q, type) => { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return [b, g]; };
  // pulso por explosión: onda propia rica en armónicos + distorsión
  const re = new Float32Array(24), im = new Float32Array(24); for (let i = 1; i < 24; i++) { re[i] = Math.cos(i * 1.7) / i ** .75; im[i] = Math.sin(i * 2.3) / i ** .75; }
  const w = A.createPeriodicWave(re, im); eng = A.createOscillator(); eng.setPeriodicWave(w); eng2 = A.createOscillator(); eng2.type = 'sawtooth'; const e2 = A.createGain(); e2.gain.value = .35; const sh = A.createWaveShaper(); sh.curve = shaper(2.6); ef = A.createBiquadFilter(); ef.type = 'lowpass'; ef.Q.value = 1.2; eg = A.createGain(); eg.gain.value = 0; eng.connect(sh); eng2.connect(e2).connect(sh); sh.connect(ef).connect(eg).connect(out); eng.start(); eng2.start();
  [wind, wg] = loop(700, .6, 'bandpass'); [crowd, cg] = loop(950, .9, 'bandpass'); [roost, rg] = loop(380, .8, 'bandpass');
  mus = A.createGain(); mus.gain.value = 0; mus.connect(out); const ds = A.createWaveShaper(); ds.curve = shaper(9); const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300; ds.connect(lp).connect(mus); mus.dist = ds; setInterval(sched, 60);
}
export const now = () => A?.currentTime || 0;
export function engine(b, dt, nearCrowd = 0) {
  if (!A) return; const t = A.currentTime, on = save.opt.sound && b ? 1 : 0; if (!on) { for (const g of [eg, wg, cg, rg]) g.gain.setTargetAtTime(0, t, .1); return; }
  const v = Math.max(b.speed, 0), G = [0, 7, 12, 17, 22, 40]; let g = 1; while (g < 5 && v > G[g]) g++; const lo = G[g - 1], hi = G[g], r = b.crashed ? .12 : clamp(.22 + (v - lo * .72) / (hi - lo * .72) * .62 + b.spin * .3 + (b.air ? b.in.gas * .22 : 0) + (v < 1 ? b.in.gas * .4 : 0), .16, 1.1);
  const f = 26 + r * 118; eng.frequency.setTargetAtTime(f, t, .035); eng2.frequency.setTargetAtTime(f * .5, t, .035); ef.frequency.setTargetAtTime(420 + r * 1700 + b.in.gas * 1500, t, .05); eg.gain.setTargetAtTime(.045 + b.in.gas * .055 + (b.boosting ? .03 : 0), t, .05); wg.gain.setTargetAtTime(clamp(v / 30) ** 2 * .12, t, .1); cg.gain.setTargetAtTime(nearCrowd * .075, t, .3); rg.gain.setTargetAtTime(b.air ? 0 : clamp(v / 25) * .05 + b.spin * .06, t, .05);
}
const env = (n, t, a, d) => { n.gain.setValueAtTime(0.0001, t); n.gain.exponentialRampToValueAtTime(a, t + .005); n.gain.exponentialRampToValueAtTime(.0001, t + d); };
const noise = (t, f, a, d, to = out, type = 'bandpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; env(g, t, a, d); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d + .05); };
const tone = (t, f0, f1, a, d, type = 'sine', to = out) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, a, d); o.connect(g).connect(to); o.start(t); o.stop(t + d + .05); };
export function fx(k, v = 1) { if (!A || !save.opt.sound) return; const t = A.currentTime;
  if (k === 'land') { tone(t, 120, 42, .12 + v * .03, .2); noise(t, 500, .08 + v * .015, .22); } if (k === 'crash') { noise(t, 900, .5, .5); tone(t, 180, 40, .4, .4, 'square'); for (let i = 1; i < 5; i++) noise(t + i * .13, 1800 - i * 200, .25, .1); }
  if (k === 'beep') tone(t, 440, 440, .22, .22, 'square'); if (k === 'go') { tone(t, 880, 880, .25, .6, 'square'); noise(t, 1200, .3, 1); } if (k === 'click') tone(t, 500, 260, .12, .08, 'triangle'); if (k === 'bump') { noise(t, 1400, .2, .1); tone(t, 160, 80, .2, .1); }
  if (k === 'trick') [523, 659, 784].forEach((f, i) => tone(t + i * .07, f, f, .1, .16, 'triangle')); if (k === 'buy' || k === 'level') [392, 523, 659, 784, 1046].forEach((f, i) => tone(t + i * .09, f, f, .12, .3, 'triangle')); if (k === 'win') [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => tone(t + i * .14, f, f, .16, .4, 'sawtooth')); }
// riff en mi, a 132 ppm
const RIFF = [0, -1, 0, 0, 3, -1, 0, 5, -1, 0, 6, 5, 3, -1, 1, 0], RIFF2 = [0, 0, -1, 0, 0, -1, 8, 7, 5, 5, -1, 5, 3, 3, 1, 1];
function sched() { if (!A || A.state !== 'running') return; const want = playing && save.opt.music; mus.gain.setTargetAtTime(want ? .16 : 0, A.currentTime, .3); if (!want) { next = 0; return; } if (next < A.currentTime) next = A.currentTime + .05; const L = 60 / 132 / 4; while (next < A.currentTime + .22) { const i = step % 16, bar = (step >> 4) % 4, n = (bar === 3 ? RIFF2 : RIFF)[i]; if (n >= 0) for (const q of [0, 7]) { const o = A.createOscillator(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.value = 41.2 * 2 ** ((n + q) / 12) * 2; env(g, next, .3, L * 1.7); o.connect(g).connect(mus.dist); o.start(next); o.stop(next + L * 2); } if (i % 8 === 0 || i === 6 || i === 11) tone(next, 130, 38, .9, .16, 'sine', mus); if (i % 8 === 4) { noise(next, 1700, .8, .16, mus); tone(next, 220, 130, .3, .08, 'triangle', mus); } if (i % 2 === 0) noise(next, 8000, .16, .05, mus, 'highpass'); next += L; step++; } }
export const music = on => { playing = on; };
export const suspend = h => { if (A) h ? A.suspend() : A.resume(); };
