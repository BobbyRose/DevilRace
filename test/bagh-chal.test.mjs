// node --test test/bagh-chal.test.mjs — prueba la lógica real, extraída de bagh-chal/index.html
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../bagh-chal/index.html', import.meta.url), 'utf8');
const codigo = html.match(/<script id="logica">([\s\S]*?)<\/script>/)[1];
const B = new Function(codigo + ';return BaghChal')();     // sin document ni window: si la lógica tocara la página, fallaría

// Dibujo → estado. T tigre, C cabra, . vacío
const pos = (dibujo, turno, extra = {}) => {
  const s = dibujo.replace(/\s/g, ''); assert.equal(s.length, 25);
  let tigres = 0, cabras = 0; [...s].forEach((x, i) => { if (x === 'T') tigres |= B.bit(i); if (x === 'C') cabras |= B.bit(i); });
  const comidas = extra.comidas ?? 0;
  return { tigres, cabras, turno, comidas, colocadas: B.contar(cabras) + comidas, historial: [], ...extra };
};
const p = (f, c) => f * 5 + c;
const desde = (e, de) => B.legales(e).filter(j => j.de === de);
const destinos = (e, de) => desde(e, de).map(j => j.a).sort((a, b) => a - b);
const semilla = n => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };

test('posición inicial: tigres en las esquinas, cabras fuera y empiezan ellas', () => {
  const e = B.inicial();
  assert.equal(e.tigres, B.bit(0) | B.bit(4) | B.bit(20) | B.bit(24));
  assert.deepEqual([e.cabras, e.colocadas, e.comidas, e.turno], [0, 0, 0, 'C']);
  assert.equal(B.legales(e).length, 21); assert.ok(B.legales(e).every(j => j.de === -1));
});

test('los turnos se alternan y no se cambia el estado recibido', () => {
  const e = B.inicial(), copia = structuredClone(e), e2 = B.aplicar(e, { de: -1, a: 12 });
  assert.deepEqual(e, copia); assert.equal(e2.turno, 'T'); assert.equal(e2.colocadas, 1);
  assert.equal(B.aplicar(e2, { de: 0, a: 1 }).turno, 'C');
});

test('fase 1: las cabras no se mueven ni ocupan puntos ocupados', () => {
  const e = pos('T...T ..... ..C.. ..... T...T', 'C');
  assert.throws(() => B.aplicar(e, { de: 12, a: 13 }), /ilegal/);
  assert.throws(() => B.aplicar(e, { de: -1, a: 12 }), /ilegal/);
  assert.throws(() => B.aplicar(e, { de: -1, a: 0 }), /ilegal/);
  // con 19 colocadas todavía se coloca; con 20 ya no
  assert.ok(B.legales({ ...e, colocadas: 19 }).every(j => j.de === -1));
  assert.ok(B.legales({ ...e, colocadas: 20 }).every(j => j.de === 12));
});

test('diagonales: solo entre puntos con fila+columna par', () => {
  for (let a = 0; a < 25; a++) for (let b = 0; b < 25; b++) {
    const fa = Math.floor(a / 5), ca = a % 5, df = Math.abs(fa - Math.floor(b / 5)), dc = Math.abs(ca - b % 5);
    const esperado = df + dc === 1 || df === 1 && dc === 1 && (fa + ca) % 2 === 0;
    assert.equal(!!(B.VECINOS[a] & B.bit(b)), esperado, `${a}-${b}`);
  }
  assert.equal(B.VECINOS.reduce((s, v) => s + B.contar(v), 0), 112);       // 56 líneas, en los dos sentidos
});

test('diagonales: movimientos de tigre y de cabra', () => {
  assert.deepEqual(destinos(pos('..... ..... ..T.. ..... TTT..', 'T'), 12), [6, 7, 8, 11, 13, 16, 17, 18]);
  assert.deepEqual(destinos(pos('..... ..T.. ..... ..... TTT..', 'T'), 7), [2, 6, 8, 12]);
  assert.deepEqual(destinos(pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 20 }), 12), [6, 7, 8, 11, 13, 16, 17, 18]);
  assert.deepEqual(destinos(pos('T...T ..C.. ..... ..... T...T', 'C', { colocadas: 20 }), 7), [2, 6, 8, 12]);
});

test('captura: horizontal, vertical y diagonal', () => {
  for (const [dibujo, a, come] of [['TC... ..... ..... ..... .TTT.', 2, 1], ['T.... C.... ..... ..... .TTT.', 10, 5], ['T.... .C... ..... ..... .TTT.', 12, 6]]) {
    const e = pos(dibujo, 'T'), j = desde(e, 0).find(x => x.a === a);
    assert.equal(j.come, come);
    const r = B.aplicar(e, j);
    assert.deepEqual([r.comidas, r.cabras, !!(r.tigres & B.bit(a)), !!(r.tigres & 1), r.turno], [1, 0, true, false, 'C']);
  }
});

test('captura: no se salta en diagonal desde un punto impar', () => {
  const e = pos('.T... ..C.. ..... ..... T.T.T', 'T');
  assert.ok(!desde(e, 1).some(j => j.a === p(2, 3)));
});

test('captura: destino ocupado, dos cabras seguidas, tigre en medio o borde', () => {
  assert.ok(!desde(pos('TCC.. ..... ..... ..... .TTT.', 'T'), 0).some(j => j.come >= 0));
  assert.ok(!desde(pos('TCT.. ..... ..... ..... ..TT.', 'T'), 0).some(j => j.come >= 0));
  assert.ok(!desde(pos('TT... ..... ..... ..... ..TT.', 'T'), 0).some(j => j.a === 2));
  assert.ok(!desde(pos('...TC ..... ..... ..... TTT..', 'T'), 3).some(j => j.come >= 0));   // no da la vuelta al borde
});

test('captura: es opcional, sin saltos múltiples, y las cabras no comen', () => {
  const e = pos('TC.C. ..... ..... ..... .TTT.', 'T');
  assert.ok(B.legales(e).some(j => j.come < 0));
  const r = B.aplicar(e, { de: 0, a: 2 });
  assert.deepEqual([r.comidas, r.turno, B.contar(r.cabras)], [1, 'C', 1]);
  assert.ok(B.legales(pos('CT... ..... ..... ..... .TTT.', 'C', { colocadas: 20 })).every(j => j.come === -1 && j.a !== 2));
});

test('ganan los tigres al comer la quinta cabra, no antes', () => {
  const con = comidas => B.aplicar(pos('TC... ....C ..... ..... .TTT.', 'T', { comidas }), { de: 0, a: 2 });
  assert.equal(B.resultado(con(3)), null);
  assert.deepEqual(B.resultado(con(4)), { gana: 'T', motivo: 'comidas' });
  assert.deepEqual(B.legales(con(4)), []);
});

test('bloqueo: ganan las cabras si ningún tigre puede moverse ni comer', () => {
  const antes = pos('TTCC. TT.C. CCCC. CCCC. .....', 'C');
  assert.equal(B.resultado(antes), null);
  const r = B.aplicar(antes, { de: -1, a: p(1, 2) });
  assert.deepEqual(B.resultado(r), { gana: 'C', motivo: 'bloqueo' });
});

test('bloqueo: no lo hay si queda un salto, aunque no haya pasos', () => {
  // (0,0) bloqueado por cabras contiguas, pero (0,1)→(0,3) queda libre saltando (0,2)
  const e = pos('TTC.C TTCCC CCCC. CCCC. .....', 'T', { colocadas: 20 });
  assert.equal(B.resultado(e), null);
  assert.ok(B.legales(e).length && B.legales(e).every(j => j.come >= 0));
});

test('bloqueo: con tres tigres encerrados y uno libre se sigue jugando', () => {
  const e = pos('TTCC. T.CC. CCC.. CC... ....T', 'T');
  assert.equal(B.resultado(e), null);
});

test('repetición: una cabra no puede volver a una posición anterior', () => {
  let e = pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 20 });
  e = B.aplicar(e, { de: 12, a: 13 });                 // posición X, con tigre en 0
  e = B.aplicar(e, { de: 0, a: 1 }); e = B.aplicar(e, { de: 13, a: 12 }); e = B.aplicar(e, { de: 1, a: 0 });
  assert.ok(!B.legales(e).some(j => j.a === 13));      // volver a 13 daría X otra vez
  assert.ok(B.vetadas(e).some(j => j.de === 12 && j.a === 13));
  assert.throws(() => B.aplicar(e, { de: 12, a: 13 }), /ilegal/);
  assert.ok(B.legales(e).some(j => j.a === 11));
});

test('repetición: misma cabra en el mismo punto pero tigres distintos sí vale', () => {
  let e = pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 20 });
  for (const [de, a] of [[12, 13], [0, 1], [13, 12], [1, 2]]) e = B.aplicar(e, { de, a });
  assert.ok(B.legales(e).some(j => j.de === 12 && j.a === 13));
});

test('repetición: cuenta la posición que deja la última cabra colocada, no las de la fase 1', () => {
  let e = pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 18 });
  e = B.aplicar(e, { de: -1, a: 14 }); assert.equal(e.historial.length, 0);
  e = B.aplicar(e, { de: 0, a: 1 });
  e = B.aplicar(e, { de: -1, a: 10 }); assert.equal(e.historial.length, 1);
  for (const [de, a] of [[1, 0], [10, 11], [0, 1]]) e = B.aplicar(e, { de, a });
  assert.ok(B.vetadas(e).some(j => j.de === 11 && j.a === 10));
});

test('repetición: los tigres sí pueden repetir', () => {
  let e = pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 20 });
  for (const [de, a] of [[12, 13], [0, 1], [13, 18], [1, 0], [18, 17]]) e = B.aplicar(e, { de, a });
  assert.ok(B.legales(e).some(j => j.de === 0 && j.a === 1)); assert.deepEqual(B.vetadas(e), []);
});

test('sin movimientos legales pierden las cabras: por encierro o por repetición', () => {
  const encierro = pos('CT... TT... ..... ..... ....T', 'C', { colocadas: 20 });
  assert.deepEqual(B.resultado(encierro), { gana: 'T', motivo: 'sin-jugadas' });
  const casi = pos('C.... TT... ..... ..... ...TT', 'C', { colocadas: 20 });   // única jugada: 0→1
  assert.equal(B.legales(casi).length, 1);
  const veto = { ...casi, historial: B.aplicar(casi, { de: 0, a: 1 }).historial };
  assert.deepEqual(B.resultado(veto), { gana: 'T', motivo: 'repeticion' });
});

test('IA: come la quinta cabra y remata el bloqueo en nivel medio y difícil', () => {
  for (const nivel of ['media', 'dificil']) {
    assert.equal(B.mejorJugada(pos('TC... ....C ..... ..... .TTT.', 'T', { comidas: 4 }), nivel, { tiempo: 200 }).come, 1);
    assert.equal(B.mejorJugada(pos('TTCC. TT.C. CCCC. CCCC. .....', 'C'), nivel, { tiempo: 200 }).a, p(1, 2));
  }
});

test('IA: respeta la repetición', () => {
  let e = pos('T...T ..... ..C.. ..... T...T', 'C', { colocadas: 20 });
  for (const [de, a] of [[12, 13], [0, 1], [13, 12], [1, 0]]) e = B.aplicar(e, { de, a });
  for (let i = 0; i < 20; i++) B.aplicar(e, B.mejorJugada(e, 'media', { azar: semilla(i) }));
});

test('IA: si un minimax completo encuentra victoria forzada, la IA también la juega', () => {
  // Minimax de referencia, escrito solo con las reglas públicas: busca victoria forzada en pocas jugadas
  const gana = (e, bando, d) => {
    const r = B.resultado(e); if (r) return r.gana === bando; if (!d) return false;
    const js = B.legales(e); return e.turno === bando ? js.some(j => gana(B.aplicar(e, j), bando, d - 1)) : js.every(j => gana(B.aplicar(e, j), bando, d - 1));
  };
  let hallados = 0;
  for (let s = 0; s < 400; s++) {
    const azar = semilla(s); let e = B.inicial();
    for (let k = 0; k < 150 && !B.resultado(e); k++) {
      if (e.comidas >= 3 && k % 7 === 0 && gana(e, e.turno, 3)) {
        hallados++; const j = B.mejorJugada(e, 'dificil', { azar, prof: 3 });
        assert.ok(gana(B.aplicar(e, j), e.turno, 2), `semilla ${s}: no remata`); break;
      }
      const js = B.legales(e); e = B.aplicar(e, js[Math.floor(azar() * js.length)]);
    }
  }
  assert.ok(hallados >= 20, `solo ${hallados} posiciones de prueba`);
});

test('partidas completas al azar: siempre se cumplen los invariantes y terminan', () => {
  for (let s = 0; s < 60; s++) {
    const azar = semilla(1000 + s); let e = B.inicial(), n = 0;
    while (!B.resultado(e)) {
      const js = B.legales(e); e = B.aplicar(e, js[Math.floor(azar() * js.length)]);
      assert.equal(e.tigres & e.cabras, 0); assert.equal(B.contar(e.tigres), 4);
      assert.equal(B.contar(e.cabras), e.colocadas - e.comidas);
      assert.equal(new Set(e.historial).size, e.historial.length);
      assert.ok(++n < 20000);
    }
  }
});
