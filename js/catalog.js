// Vestuario, motos y progreso del jugador
export const SKINS = [
  { id: 'rojo', name: 'Rojo azufre', c: '#a3170f', lv: 1, cost: 0 }, { id: 'carbon', name: 'Carbón', c: '#2b2523', lv: 1, cost: 0 }, { id: 'verde', name: 'Verde ciénaga', c: '#4c6b22', lv: 2, cost: 150 },
  { id: 'morado', name: 'Púrpura abismo', c: '#54256f', lv: 4, cost: 300 }, { id: 'azul', name: 'Azul espectro', c: '#1f4f7c', lv: 6, cost: 450 }, { id: 'hueso', name: 'Hueso', c: '#c9b99a', lv: 9, cost: 700 }, { id: 'oro', name: 'Oro maldito', c: '#b9821c', lv: 13, cost: 1500 }];
export const HORNS = [
  { id: 'cortos', name: 'Cortos', lv: 1, cost: 0 }, { id: 'toro', name: 'De toro', lv: 1, cost: 100 }, { id: 'carnero', name: 'De carnero', lv: 3, cost: 250 }, { id: 'antilope', name: 'De antílope', lv: 5, cost: 400 }, { id: 'corona', name: 'Corona de seis', lv: 8, cost: 800 }, { id: 'lava', name: 'De lava', lv: 11, cost: 1300 }];
export const HELMETS = [
  { id: 'ninguno', name: 'Sin casco', lv: 1, cost: 0 }, { id: 'negro', name: 'Negro mate', c: '#17181a', c2: '#c8102e', lv: 1, cost: 0 }, { id: 'blanco', name: 'Clásico', c: '#e9e6df', c2: '#1a4fa3', lv: 2, cost: 150 },
  { id: 'fuego', name: 'Llamarada', c: '#d5480a', c2: '#ffc21a', lv: 3, cost: 250 }, { id: 'toxico', name: 'Tóxico', c: '#141a12', c2: '#9be01c', lv: 5, cost: 400 }, { id: 'cromo', name: 'Cromado', c: '#d8dbe0', c2: '#22252b', mt: 1, lv: 8, cost: 900 }, { id: 'dorado', name: 'Rey infernal', c: '#d99e2b', c2: '#5a0808', mt: 1, lv: 12, cost: 1600 }];
export const SUITS = [
  { id: 'brasa', name: 'Brasa', a: '#c01616', b: '#161214', d: 'llamas', lv: 1, cost: 0 }, { id: 'marino', name: 'Marea', a: '#1450a8', b: '#eef1f4', d: 'bandas', lv: 1, cost: 0 }, { id: 'calavera', name: 'Calavera', a: '#17171a', b: '#ece6d8', d: 'calavera', lv: 2, cost: 200 },
  { id: 'veneno', name: 'Veneno', a: '#7ac21a', b: '#101510', d: 'garras', lv: 4, cost: 300 }, { id: 'atardecer', name: 'Ocaso', a: '#f07a13', b: '#4b1560', d: 'llamas', lv: 6, cost: 450 }, { id: 'pentagrama', name: 'Estrella', a: '#4a0d12', b: '#f0b429', d: 'estrella', lv: 8, cost: 700 },
  { id: 'huesos', name: 'Esqueleto', a: '#0f0f11', b: '#f2ecdc', d: 'huesos', lv: 10, cost: 1000 }, { id: 'magma', name: 'Magma', a: '#180a08', b: '#ff5a0a', d: 'grietas', lv: 13, cost: 1600 }];
export const EXTRAS = [
  { id: 'nada', name: 'Nada', lv: 1, cost: 0 }, { id: 'pinchos', name: 'Hombreras', lv: 2, cost: 200 }, { id: 'alas', name: 'Alas de murciélago', lv: 5, cost: 600 }, { id: 'capa', name: 'Capa raída', lv: 7, cost: 700 }, { id: 'alasfuego', name: 'Alas de fuego', lv: 12, cost: 2000 }];
export const BIKES = [
  { id: 'diablillo', name: 'Diablillo 125', c: '#c8161a', c2: '#f3efe8', lv: 1, cost: 0, power: .95, grip: 1, top: 25.6, air: 1 },
  { id: 'cabra', name: 'Cabra 250', c: '#1d62c4', c2: '#ffd21f', lv: 3, cost: 500, power: 1.02, grip: 1.05, top: 26.4, air: 1.05 },
  { id: 'aguijon', name: 'Aguijón 250F', c: '#6fbf1a', c2: '#16181a', lv: 5, cost: 900, power: 1.06, grip: 1.03, top: 27, air: 1.25 },
  { id: 'cerbero', name: 'Cerbero 450', c: '#ef6a0e', c2: '#151517', lv: 8, cost: 1600, power: 1.14, grip: 1.08, top: 27.8, air: 1.05 },
  { id: 'leviatan', name: 'Leviatán 666', c: '#121214', c2: '#ff3a08', lv: 12, cost: 3000, power: 1.22, grip: 1.12, top: 28.8, air: 1.2 }];
export const CATS = [['skin', 'Piel', SKINS], ['horns', 'Cuernos', HORNS], ['helmet', 'Casco', HELMETS], ['suit', 'Traje', SUITS], ['extra', 'Accesorio', EXTRAS], ['bike', 'Moto', BIKES]];
export const item = (cat, id) => { const l = CATS.find(c => c[0] === cat)[2]; return l.find(i => i.id === id) || l[0]; };
export const RIVALS = [
  { name: 'Cuernotorcido', skin: 'verde', horns: 'carnero', helmet: 'blanco', suit: 'marino', extra: 'nada', bike: 'cabra', num: 13 }, { name: 'Azufrina', skin: 'morado', horns: 'antilope', helmet: 'toxico', suit: 'veneno', extra: 'nada', bike: 'aguijon', num: 66 },
  { name: 'Tizón', skin: 'carbon', horns: 'toro', helmet: 'ninguno', suit: 'atardecer', extra: 'pinchos', bike: 'cerbero', num: 99 }, { name: 'Doña Ceniza', skin: 'hueso', horns: 'corona', helmet: 'ninguno', suit: 'calavera', extra: 'nada', bike: 'diablillo', num: 7 },
  { name: 'Lord Magma', skin: 'rojo', horns: 'lava', helmet: 'dorado', suit: 'magma', extra: 'alas', bike: 'leviatan', num: 1 }];

export const xpFor = l => Math.round(140 * Math.pow(l - 1, 1.55)); // XP total para alcanzar el nivel l
export const levelOf = xp => { let l = 1; while (l < 20 && xp >= xpFor(l + 1)) l++; return l; };
const KEY = 'devilrace.v1';
const DEF = { name: 'Demonio', num: 23, xp: 0, coins: 100, own: {}, look: { skin: 'rojo', horns: 'cortos', helmet: 'ninguno', suit: 'brasa', extra: 'nada', bike: 'diablillo' }, best: {}, times: {}, opt: { assist: 0, auto: false, music: true, sound: true, quality: 1, stick: true } };
export const save = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } return { ...DEF, ...d, look: { ...DEF.look, ...d.look }, opt: { ...DEF.opt, ...d.opt }, own: { ...d.own }, best: { ...d.best }, times: { ...d.times } }; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
export const owned = (cat, it) => it.cost === 0 || !!save.own[cat + ':' + it.id];
