// Prueba sin gráficos: node test/sim.mjs — comprueba trazados y que se puede completar cada circuito.
import { VILLAGES, buildTrack, W } from '../js/tracks.js';
import { Bike, autopilot, collide } from '../js/physics.js';
let bad = 0;
for (const v of VILLAGES) {
  const t0 = performance.now(), T = buildTrack(v), ms = performance.now() - t0;
  let near = 1e9, kmax = 0; for (let i = 0; i < T.N; i += 2) { kmax = Math.max(kmax, Math.abs(T.K[i])); for (let j = i + 60; j < T.N - (i < 60 ? 60 - i : 0); j += 2) near = Math.min(near, Math.hypot(T.px[i] - T.px[j], T.pz[i] - T.pz[j])); }
  console.log(`\n${v.name}: ${T.len.toFixed(0)} m, radio mín ${(1 / kmax).toFixed(1)}, separación ${near.toFixed(1)}, ${ms.toFixed(0)} ms, saltos: ${T.list.map(f => f.type).join(' ')}`);
  if (near < 2 * W + 10 || 1 / kmax < 9) { bad++; console.log('  ✗ trazado'); }
  for (const [assist, skill] of [[1, .74], [1, .9], [1, .97], [2, .85]]) {
    const b = new Bike(T); b.assist = assist; b.reset(0, 0); b.progress = 0; b.invul = 0; const why = {}; let t = 0, maxAir = 0, jumps = 0, maxV = 0, hits = 0;
    for (; t < 300 && b.progress < 2 * T.N; t += 1 / 60) { autopilot(b, { skill, lane: 1 }, b.in); b.update(1 / 60); maxAir = Math.max(maxAir, b.air); maxV = Math.max(maxV, b.speed); for (const e of b.ev) { if (e.t === 'crash') why[e.why] = (why[e.why] || 0) + 1; if (e.t === 'land') { jumps++; hits = Math.max(hits, e.hit); } } b.ev.length = 0; if (!isFinite(b.x + b.y + b.pitch)) { console.log('  ✗ NaN'); bad++; break; } }
    const nc = Object.values(why).reduce((a, c) => a + c, 0); if (t >= 299 || nc > 3) bad++;
    console.log(`  ayuda ${assist} hab ${skill}: vuelta ${(t / 2).toFixed(1)} s, vmáx ${(maxV * 3.6).toFixed(0)} km/h, saltos ${jumps}, aire máx ${maxAir.toFixed(2)} s, impacto ${hits.toFixed(1)}, caídas ${JSON.stringify(why)}`);
  }
}
console.log(bad ? `\n${bad} problemas` : '\nTodo correcto'); process.exit(bad ? 1 : 0);
