// NEON HEIGHTS: a rain-soaked downtown at midnight. Twelve-storey towers round Central Plaza, a neon night market
// and Little Harbour in the west, the casino strip in the south, docks and a rail yard in the north and east.
// Every tower is open from the lobby to the roof.
export default ({ THREE, mulberry32 }) => ({
  name: 'NEON HEIGHTS', desc: 'Resurgence • rain-soaked city at midnight • towers to climb, cars', half: 145, mode: 'br', merge: true, coastal: true, ground: '#6d7480',
  zones: { dom: [], hp: [] },
  pois: [
    { name: 'CENTRAL PLAZA', x: 0, z: 0 }, { name: 'APEX TOWER', x: 26, z: -34 }, { name: 'NIGHT MARKET', x: -56, z: -4 }, { name: 'CHINATOWN', x: -56, z: -58 },
    { name: 'CASINO STRIP', x: 0, z: 58 }, { name: 'HOSPITAL', x: 58, z: 0 }, { name: 'CONTAINER DOCK', x: 2, z: -106 }, { name: 'ARENA', x: 58, z: 58 },
    { name: 'POWER YARD', x: 106, z: -28 }, { name: 'FERRY', x: -112, z: 20 }, { name: 'LOFTS', x: -56, z: 58 }, { name: 'SKY BRIDGE', x: 58, z: -58 },
  ],
  env: { sky: [0x05070f, 0x2a2140], fog: [0x211c34, 40, 420], sun: [0x9db8ff, 1.15, [48, 70, -40]], hemi: [0x5a6a9c, 0x3a2f3c, 1.15], exposure: 1.32,
    cloud: 0.72, rays: 0, rain: 0.55, wet: 0.78, slick: 0.62, indoor: 5.5, lit: true },
  build(b) {
    b.night = true;
    const r = mulberry32(2049), coast = (a) => 129 + Math.sin(a * 4) * 4 + Math.sin(a * 3 + 1) * 3;
    b.land(coast, 'k_mud', -45, 0, 7); b.land(coast, 'k_pave', 9, 1, 5); b.sea(coast, { shallow: 0x17343f, deep: 0x050c18, foam: 0.6, gloss: 0.05 });
    // ---- Streets ----
    const X = [-86, -28, 28, 86], Z = [-86, -30, 30, 86];
    for (const x of X) { const e = Math.abs(x) > 60 ? 84 : 98; b.street(x, -e, x, e, { cross: Z, w: 10 }); }
    for (const z of Z) { const e = Math.abs(z) > 60 ? 84 : 98; b.street(-e, z, e, z, { cross: X, w: 10 }); }
    for (const x of X) b.lamps('z', x, -76, 76, 17, Z, 10); for (const z of Z) b.lamps('x', z, -70, 70, 20, X, 10);
    for (const x of [-28, 28]) for (const z of [-30, 30]) { b.trafficlight(x + 6, z - 6, Math.PI); b.trafficlight(x - 6, z + 6, 0); }
    // A coloured pool of light under a sign.
    const wash = (x, z, w, d, m) => { const o = b.trim(x, 0.15, z, w, 0.01, d, m, false); return o; };
    void wash;
    const tower = (x, z, w, d, floors, mat, o = {}) => b.block({ x, z, w, d, floors, mat, style: 'glass', door: 'se', use: 'office', trim: 'k_alu', roof: 'ac', seed: Math.abs(x * 3 + z * 7) + 5, ...o });

    // ---- CENTRAL PLAZA (cell -28..28 x -30..30): an open square under the big screens ----
    b.fountain(0, 0, 5, 'k_conc'); b.slabG(-20, -22, 20, 22, 'k_pave_pink', 1);
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { b.planter(x, z, 5, 1.4, r); b.tree(x, z + 3.4, 0.9, 'k_bloom', r); b.bench(x, z - 1.6); b.lightPool(x, z, 5); }
    for (const s of [-1, 1]) { b.box(s * 9, 0, 0, 0.6, 1.1, 6, 'k_conc_dark'); b.box(0, 0, s * 13, 7, 1.1, 0.6, 'k_conc_dark'); b.trim(s * 9, 1.1, 0, 0.62, 0.05, 6, s > 0 ? 'n_cyan' : 'n_pink', false); b.trim(0, 1.1, s * 13, 7, 0.05, 0.62, 'n_purple', false); }
    b.billboard(-17.5, -19, 0.5, 'NOVA COLA\ntaste the night', '#ff2f8e', '#ffffff', 4, 9, 5); b.billboard(17.5, -19, -0.5, 'AURA PHONES\nsee everything', '#1f8fff', '#ffffff', 4, 9, 5);
    for (const [x, z] of [[-17, 6], [-17, 11], [17, 6], [17, 11]]) b.stall(x, z, 3.2, x < 0 ? 'k_fabric_teal' : 'k_fabric_red', true, r);

    // ---- North centre: APEX TOWER and its neighbours ----
    tower(12, -48, 18, 20, 12, 'k_curtain', { sign: 'APEX', signColor: '#7ff4ff', neon: 'n_cyan', roof: 'helipad ac' });
    tower(-11.5, -45, 17, 15, 8, 'k_conc_dark', { sign: 'MERIDIAN', signColor: '#cda2ff', neon: 'n_purple', door: 'sw', roof: 'ac tank' });
    b.block({ x: -11, z: -68, w: 18, d: 14, floors: 5, mat: 'k_brick_dark', style: 'brick', door: 'e', shop: true, use: 'loft', sign: 'JAZZ CELLAR', signColor: '#ffb27a', neon: 'n_orange', roof: 'tank ac', seed: 12 });
    b.block({ x: 12, z: -70, w: 16, d: 12, floors: 3, mat: 'k_conc', style: 'plain', door: 'e', shop: true, use: 'shop', sign: 'NOODLES 24', signColor: '#ff7a5a', neon: 'n_red', roof: 'garden', seed: 13 });

    // ---- NIGHT MARKET (west middle) ----
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -66 + i * 6.6, z = -13 + j * 8; b.stall(x, z, 4, ['k_fabric_red', 'k_fabric_yellow', 'k_fabric_teal'][(i + j) % 3], true, r); b.trim(x, 2.3, z, 0.24, 0.3, 0.24, ['n_orange', 'n_pink', 'n_cyan'][(i * 2 + j) % 3], false); b.lightPool(x, z + 1.6, 3.4); }
    for (const z of [-17, -9, -1, 7]) { b.trim(-56, 4.6, z, 30, 0.03, 0.03, 'k_black', false); for (let x = -70; x <= -42; x += 2) b.trim(x, 4.38, z, 0.22, 0.24, 0.22, (x / 2) % 2 ? 'n_red' : 'n_orange', false); for (const x of [-71, -41]) b.box(x, 0, z, 0.14, 4.7, 0.14, 'k_dkmetal'); }
    b.block({ x: -66, z: 15, w: 16, d: 12, floors: 4, mat: 'k_brick', style: 'brick', door: 'e', shop: true, use: 'apart', sign: 'LUCKY CAT', signColor: '#ffd27a', neon: 'n_red', balcony: 'e', roof: 'garden', seed: 21 });
    b.block({ x: -45, z: 15, w: 14, d: 12, floors: 6, mat: 'k_conc_dark', style: 'plain', door: 'e', shop: true, use: 'hotel', sign: 'CAPSULE INN', signColor: '#7ff4ff', neon: 'n_cyan', roof: 'ac tank', seed: 22 });

    // ---- CHINATOWN (north-west): brick walk-ups and lantern alleys ----
    b.block({ x: -70, z: -46, w: 15, d: 14, floors: 5, mat: 'k_brick', style: 'brick', door: 'e', shop: true, use: 'apart', sign: 'GOLDEN KOI', signColor: '#ffd27a', neon: 'n_orange', balcony: 'e', roof: 'tank ac', seed: 31 });
    b.block({ x: -45, z: -46, w: 15, d: 14, floors: 4, mat: 'k_brick_tan', style: 'brick', door: 'w', shop: true, use: 'apart', sign: 'TEA HOUSE', signColor: '#9dffc0', neon: 'n_green', balcony: 'w', roof: 'garden', seed: 32 });
    b.block({ x: -70, z: -69, w: 15, d: 13, floors: 3, mat: 'k_brick_dark', style: 'brick', door: 'e', shop: true, use: 'loft', sign: 'PAWN', signColor: '#ff8fd0', neon: 'n_pink', roof: 'ac', seed: 33 });
    b.block({ x: -45, z: -69, w: 15, d: 13, floors: 6, mat: 'k_conc_dark', style: 'plain', door: 'w', shop: true, use: 'apart', sign: 'KARAOKE', signColor: '#cda2ff', neon: 'n_purple', balcony: 'w', roof: 'ac', seed: 34 });
    for (const z of [-72, -64, -50, -42]) { b.trim(-57.5, 5, z, 9, 0.03, 0.03, 'k_black', false); for (let x = -61; x <= -54; x += 1.8) b.deco(new THREE.SphereGeometry(0.26, 10, 8), 'n_red', x, 4.7, z); b.lightPool(-57.5, z, 5); }
    b.dumpster(-57.5, -57.4); b.car('van', -57.5, -60.6, Math.PI / 2, 'cream');

    // ---- SKY BRIDGE (north-east): twin offices joined high up ----
    tower(46, -56, 15, 20, 7, 'k_conc', { sign: 'ORBITAL', signColor: '#7ff4ff', neon: 'n_cyan', door: 's', roof: 'ac' });
    tower(71, -56, 15, 20, 7, 'k_curtain_gold', { sign: 'AUREUM', signColor: '#ffd27a', neon: 'n_orange', door: 's', roof: 'helipad ac' });
    // From one roof to the other: a deck over the street between them, with steps over each parapet.
    { const y = 7 * 3.2; b.box(58.5, y + 0.72, -54, 11.4, 0.2, 3, 'k_conc'); for (const s of [-1, 1]) { b.box(58.5, y + 0.92, -54 + s * 1.45, 11.4, 1, 0.1, 'k_glass'); b.trim(58.5, y + 1.92, -54 + s * 1.45, 11.4, 0.06, 0.1, 'n_cyan', false); for (let i = 0; i < 3; i++) b.box(58.5 + s * (5.95 + i * 0.4), y, -54, 0.4, 0.72 - i * 0.24, 2.6, 'k_conc'); } }
    b.block({ x: 47, z: -74, w: 16, d: 9.5, floors: 2, mat: 'k_conc_warm', style: 'plain', door: 'e', shop: true, use: 'shop', sign: 'ELECTRONICS', signColor: '#7ff4ff', roof: 'ac', seed: 43 });
    b.curbCars('z', 28, 1, [['sports', -62, 'purple'], ['sedan', -48, 'yellow'], ['suv', 12, 'black'], ['sports', 52, 'red']]); b.car('sports', 62, -73, 0.4, 'teal');

    // ---- HOSPITAL (east middle) ----
    b.block({ x: 50, z: 0, w: 20, d: 30, floors: 6, mat: 'st_white', style: 'glass', door: 'es', use: 'office', sign: 'ST. MERCY', signColor: '#9dffc0', neon: 'n_red', roof: 'helipad ac', trim: 'k_alu', floorMat: 'k_marble', seed: 51 });
    for (const [k, z, c] of [['van', -12, 'white'], ['van', -7.4, 'white'], ['sedan', 6, 'silver'], ['suv', 11, 'blue']]) b.car(k, 70, z, Math.PI / 2, c);
    b.box(75.4, 0, 0, 0.3, 1, 24, 'k_conc'); b.billboard(66, 20, Math.PI, 'BLOOD DRIVE\nevery night', '#d02a2a', '#ffffff', 3.4, 7, 3); b.tree(66, -18, 1, 'k_leaf_dark', r);

    // ---- CASINO STRIP (south middle) ----
    b.block({ x: -11, z: 49, w: 19, d: 20, floors: 7, mat: 'k_curtain_gold', style: 'glass', door: 'es', use: 'hotel', sign: 'ROYAL ACE', signColor: '#ffd27a', neon: 'n_orange', roof: 'pool ac', trim: 'k_brass', floorMat: null, seed: 61 });
    b.block({ x: 12, z: 47, w: 16, d: 16, floors: 5, mat: 'st_navy', style: 'deco', door: 'ws', use: 'hotel', sign: 'THE VELVET', signColor: '#ff8fd0', neon: 'n_pink', roof: 'pool ac', seed: 62 });
    b.block({ x: 10, z: 69, w: 20, d: 13, floors: 3, mat: 'k_conc_dark', style: 'plain', door: 'w', shop: true, use: 'loft', sign: 'CLUB PULSE', signColor: '#cda2ff', neon: 'n_purple', roof: 'garden ac', seed: 63 });
    b.fountain(-12, 69, 3.4, 'k_conc_warm'); for (const x of [-18, -6]) for (const z of [64, 74]) { b.palm(x, z, 8 + r() * 2, 0.3, r); b.lightPool(x, z, 4); }
    b.curbCars('x', 30, 1, [['sports', -16, 'white'], ['sports', -4, 'orange'], ['suv', 10, 'black']]);

    // ---- ARENA (south-east) ----
    b.block({ x: 57, z: 50, w: 30, d: 22, floors: 3, mat: 'k_tin', style: 'glass', door: 'sew', use: 'loft', sign: 'NEON DOME', signColor: '#ff8fd0', neon: 'n_pink', roof: 'ac', trim: 'k_dkmetal', seed: 71 });
    for (const [k, x, c] of [['sedan', 44, 'red'], ['pickup', 49, 'silver'], ['sports', 58, 'yellow'], ['suv', 66, 'white']]) b.car(k, x, 71, 0, c); for (const x of [46.5, 53.5, 62]) b.slabG(x - 0.06, 68, x + 0.06, 74, 'k_line', 3);
    b.jersey(74, 66, false); b.jersey(74, 72, false); b.dumpster(39, 66, false);

    // ---- LOFTS (south-west) ----
    b.block({ x: -69, z: 47, w: 16, d: 16, floors: 5, mat: 'k_brick_dark', style: 'brick', door: 'e', use: 'loft', balcony: 'e', neon: 'n_green', roof: 'tank garden', seed: 81 });
    b.block({ x: -46, z: 47, w: 16, d: 16, floors: 8, mat: 'k_conc_dark', style: 'plain', door: 'w', use: 'apart', balcony: 'ws', sign: 'BLOCK 9', signColor: '#7ff4ff', neon: 'n_cyan', roof: 'ac tank', seed: 82 });
    b.block({ x: -57, z: 71, w: 24, d: 12, floors: 2, mat: 'k_tin_red', style: 'plain', door: 'e', shop: true, use: 'loft', sign: 'BODY SHOP', signColor: '#ffb27a', neon: 'n_red', roof: 'ac', trim: 'k_dkmetal', seed: 83 });
    b.car('sports', -57.6, 40, 0, 'black'); b.car('pickup', -57.4, 55, Math.PI, 'orange'); b.car('sedan', -39, 70, 0, 'green');

    // ---- CONTAINER DOCK on the north shore ----
    const cols = ['k_tin_blue', 'k_tin_red', 'k_tin', 'orange', 'green'];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const x = -34 + i * 11, z = -101 - j * 8.6, n = 1 + Math.floor(r() * 3); if (i === 3) continue; for (let l = 0; l < n; l++) b.container(x + (r() - 0.5) * 0.3, z, 0, cols[Math.floor(r() * 5)], l); }
    for (const s of [-1, 1]) { for (const z of [-100, -114]) b.box(s * 5 - 1, 0, z, 0.8, 15, 0.8, 'k_line_y'); b.box(s * 5 - 1, 15, -110, 0.9, 1, 32, 'k_line_y'); } b.box(-1, 14, -112, 9, 1.6, 2.6, 'k_red'); b.trim(-1, 13.8, -112, 2, 0.1, 1.2, 'k_light', false); b.lightPool(-1, -112, 9);
    b.pier(-1, -121, 'z', -1, 22, 7); b.car('pickup', 46, -97, 1.5, 'white');

    // ---- POWER YARD on the east shore ----
    b.block({ x: 106, z: -44, w: 14, d: 16, floors: 3, mat: 'k_brick_tan', style: 'brick', door: 's', use: 'loft', roof: 'ac tank', seed: 91, neon: 'n_orange' });
    for (let i = 0; i < 3; i++) { b.box(102 + i * 5, 0, -22, 2.6, 2.6, 2.2, 'k_dkmetal'); for (const s of [-0.7, 0, 0.7]) { b.trim(102 + i * 5 + s, 2.6, -22, 0.16, 1.1, 0.16, 'k_white', false); b.trim(102 + i * 5 + s, 3.7, -22, 0.24, 0.12, 0.24, 'n_orange', false); } }
    b.fence(98, -16, 118, -16, 2.4, 'chain'); b.jersey(98, -26, false); b.lightPool(107, -20, 9);
    b.block({ x: 106, z: 12, w: 14, d: 20, floors: 4, mat: 'k_tin_blue', style: 'plain', door: 'w', use: 'loft', sign: 'COLD STORE', signColor: '#7ff4ff', neon: 'n_cyan', roof: 'ac', trim: 'k_dkmetal', seed: 92 });
    b.block({ x: 104, z: 48, w: 14, d: 14, floors: 5, mat: 'k_conc', style: 'plain', door: 'w', shop: true, use: 'apart', sign: 'HARBOR VIEW', signColor: '#ffd27a', balcony: 'w', roof: 'garden', seed: 93 });
    b.car('van', 97, -4, 0.1, 'black'); b.car('sedan', 97, 33, 3.2, 'cream');

    // ---- FERRY landing on the west shore ----
    b.block({ x: -106, z: 22, w: 13, d: 18, floors: 2, mat: 'k_conc', style: 'glass', door: 'es', use: 'office', sign: 'FERRY', signColor: '#7ff4ff', neon: 'n_cyan', roof: 'garden', trim: 'k_alu', seed: 94 });
    b.pier(-108, 0, 'x', -1, 34, 7); b.yacht(-130, 7.6, Math.PI / 2, 1.3); b.yacht(-128, -7.4, -Math.PI / 2, 1);
    b.block({ x: -106, z: -34, w: 14, d: 15, floors: 6, mat: 'k_brick_dark', style: 'brick', door: 'e', use: 'apart', balcony: 'e', sign: 'WHARF 6', signColor: '#ffb27a', neon: 'n_orange', roof: 'tank ac', seed: 95 });
    b.block({ x: 0, z: 106, w: 20, d: 13, floors: 4, mat: 'k_conc_dark', style: 'glass', door: 'ew', shop: true, use: 'hotel', sign: 'SKYLINE', signColor: '#cda2ff', neon: 'n_purple', roof: 'pool ac', trim: 'k_alu', seed: 96 });
    b.car('sports', 17, 104, 0.2, 'pink'); b.car('suv', -18, 108, 2.8, 'green');
    b.curbCars('z', -28, -1, [['sedan', -56, 'white'], ['van', 6, 'orange'], ['sedan', 60, 'blue']]); b.curbCars('z', 86, -1, [['sedan', 14, 'yellow'], ['pickup', 60, 'red']]); b.curbCars('z', -86, 1, [['suv', -50, 'silver'], ['sports', 50, 'cream']]);

    // ---- Street clutter and planting ----
    for (const x of X) for (const z of [-58, 2, 58]) { b.hydrant(x + 6.2, z + 6); b.bin(x - 6.6, z - 4); }
    b.scatter(26, 14, 2, r, (x, z) => { r() < 0.5 ? b.tree(x, z, 0.8 + r() * 0.5, 'k_leaf_dark', r) : b.palm(x, z, 7 + r() * 3, 0.5, r); b.keep(x - 2, z - 2, x + 2, z + 2); });
    b.scatter(18, 12, 2, r, (x, z) => { b.jersey(x, z, r() < 0.5); b.keep(x - 3, z - 3, x + 3, z + 3); });
    b.scatter(14, 12, 2, r, (x, z) => { b.crate(x, z, 1.2, 1 + (r() < 0.5 ? 1 : 0)); b.keep(x - 2, z - 2, x + 2, z + 2); });
  },
});
