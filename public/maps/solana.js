// PORTO SOLANA: a whitewashed Mediterranean harbour town at midday. An old town of clay-roofed houses round a
// church and its bell tower, a fishing harbour in the south, a container port in the east, a hotel strip and a
// lido in the north, olive terraces and a winery in the west. Every building is open up to its roof terrace.
export default ({ THREE, mulberry32 }) => ({
  name: 'PORTO SOLANA', desc: 'Resurgence • sunny harbour town • old streets, roof terraces, cars', half: 145, mode: 'br', merge: true, coastal: true, ground: '#c9bd8e',
  zones: { dom: [], hp: [] },
  pois: [
    { name: 'OLD TOWN', x: 0, z: 0 }, { name: 'BELL TOWER', x: 14, z: -16 }, { name: 'HARBOUR', x: 0, z: 104 }, { name: 'CONTAINER PORT', x: 104, z: 20 },
    { name: 'LIDO', x: 0, z: -106 }, { name: 'WINERY', x: -106, z: -12 }, { name: 'OLIVE GROVE', x: -62, z: -62 }, { name: 'GRAND HOTEL', x: 62, z: -62 },
    { name: 'FISH MARKET', x: 0, z: 62 }, { name: 'SCHOOL', x: -62, z: 0 }, { name: 'CANNERY', x: 62, z: 62 }, { name: 'CUSTOMS', x: 62, z: 0 },
  ],
  env: { sky: [0x1f63b8, 0xc4e0f0], fog: [0xc6dcea, 170, 900], sun: [0xfff1d8, 4.8, [52, 88, 40]], hemi: [0xc8e0fa, 0xb5a07c, 1.3], exposure: 0.92,
    cloud: 0.46, rays: 0.12, indoor: 1.5 },
  build(b) {
    const r = mulberry32(1492), coast = (a) => 128 + Math.sin(a * 3 + 2) * 5 + Math.sin(a * 7) * 2;
    b.land(coast, 'k_beach', -45, 0, 7); b.land(coast, 'k_lawn', 15, 1, 4); b.sea(coast, { shallow: 0x3cc9c4, deep: 0x0b4f86, foam: 0.9 });
    // ---- Streets: a ring road and two crossing streets, narrow lanes in the old town ----
    const R = 34, Q = 88, far = 82.6;
    for (const x of [-Q, Q]) b.street(x, -far, x, far, { cross: [-R, R], w: 9 }); for (const z of [-Q, Q]) b.street(-far, z, far, z, { cross: [-R, R], w: 9 });
    for (const s of [-R, R]) { b.street(s, -83.4, s, 83.4, { cross: [-R, R], w: 8 }); b.street(-83.4, s, 83.4, s, { cross: [-R, R], w: 8 }); }
    b.lamps('z', -R, -76, 76, 19, [-R, R], 8); b.lamps('z', R, -76, 76, 19, [-R, R], 8); b.lamps('z', Q, -70, 70, 20, [-R, R]); b.lamps('x', Q, -70, 70, 20, [-R, R]); b.lamps('x', -Q, -70, 70, 20, [-R, R]);
    const house = (x, z, w, d, floors, mat, door, o = {}) => b.block({ x, z, w, d, floors, mat, style: 'med', door, use: 'apart', roof: 'garden', trim: 'k_conc_warm', seed: Math.abs(x * 5 + z * 3) + 7, ...o });

    // ---- OLD TOWN (inside -27..27): houses round a cobbled square, the church on its north-east corner ----
    b.slabG(-27.3, -27.3, 27.3, 27.3, 'k_pave_pink', 1);
    b.fountain(-3, 3, 4, 'k_conc_warm');
    house(-19, -19.5, 14, 13, 3, 'st_cream', 'e', { shop: true, sign: 'TRATTORIA', signColor: '#ffe2a8' }); house(-19.5, -4.2, 13, 11, 2, 'st_coral', 'e', { balcony: 'e' });
    house(-19, 19, 14, 14, 3, 'st_white', 'e', { balcony: 'e', shop: true, sign: 'GELATERIA', signColor: '#c9fff0' }); house(-1.5, -21, 13, 11, 2, 'st_peach', 's', { balcony: 's' });
    house(-1.5, 21, 14, 11, 3, 'st_lemon', 'e', { balcony: 's' }); house(20, 19.5, 12, 14, 2, 'st_sand', 'w', { shop: true, sign: 'FARMACIA', signColor: '#9dffc0', use: 'shop' });
    // Church: a tall nave you can walk through, and a seven-storey campanile to climb.
    b.wallOpen('x', -21.9, 12.8, 26.8, 0, 8.4, 0.5, 'st_white', []); b.wallOpen('x', -9.1, 12.8, 26.8, 0, 8.4, 0.5, 'st_white', [{ c: 17, w: 1.2, y0: 2.4, y1: 6 }, { c: 22.6, w: 1.2, y0: 2.4, y1: 6 }]);
    b.wallOpen('z', 26.6, -21.7, -9.3, 0, 8.4, 0.5, 'st_white', []); b.wallOpen('z', 13, -21.7, -9.3, 0, 8.4, 0.5, 'st_white', [{ c: -15.5, w: 2.4, y0: 0, y1: 3.6 }]);
    b.box(19.8, 8.4, -15.5, 14.4, 0.3, 13.6, 'k_ceil'); { const g = new THREE.CylinderGeometry(0.02, 9.2, 3, 4, 1).rotateY(Math.PI / 4).scale(1.08, 1, 1.02); b.deco(g, 'k_clay', 19.8, 10.2, -15.5); }
    b.box(19.8, 0.01, -15.5, 13, 0.04, 12.4, 'k_marble', { collide: false, shadow: false }); b.deco(new THREE.CircleGeometry(1.1, 32), 'k_curtain_gold', 12.7, 6, -15.5, -Math.PI / 2);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.box(15.6 + i * 2, 0, -15.5 + s * 3, 0.5, 0.5, 3.4, 'k_walnut'); b.trim(15.9 + i * 2, 0.5, -15.5 + s * 3, 0.1, 0.5, 3.4, 'k_walnut'); } b.box(24.8, 0, -15.5, 1, 1, 2.4, 'k_marble'); b.trim(25.8, 1.4, -15.5, 0.12, 2, 0.12, 'k_brass'); b.trim(25.8, 2.7, -15.5, 0.12, 0.12, 1.1, 'k_brass'); for (const z of [-19, -12]) b.trim(20, 6.6, z, 1.4, 0.06, 0.4, 'k_light', false);
    b.keep(12, -23, 28, -8);
    b.block({ x: 20.5, z: -1.8, w: 11, d: 10.5, floors: 7, mat: 'st_white', style: 'plain', door: 'w', use: 'empty', roof: 'none', trim: 'k_conc_warm', sign: null, seed: 5 });
    { const y = 7 * 3.2; for (const [i, j] of [[-1, 1], [1, 1], [1, -1]]) b.box(20.5 + i * 4.6, y, -1.8 + j * 4.3, 0.9, 4, 0.9, 'st_white'); b.box(20.5 + 1.2, y + 4, -1.8 + 0.4, 9, 0.4, 9.4, 'k_conc_warm'); b.deco(new THREE.ConeGeometry(6.4, 4, 4).rotateY(Math.PI / 4), 'k_clay', 21.7, y + 6.3, -1.4); b.deco(new THREE.LatheGeometry([[0.05, 1.3], [0.4, 1.25], [0.55, 0.9], [0.62, 0.4], [0.9, 0], [0.8, 0]].map((p) => new THREE.Vector2(...p)), 24), 'k_brass', 22, y + 2.4, 0.6); }
    for (const [x, z] of [[-9.5, -12], [6.5, -11], [-9, 11.5], [8, 12]]) { b.tree(x, z, 0.85, 'k_leaf', r); b.bench(x, z + 1.6); }
    for (const [x, z] of [[4, 9], [8, 6.4], [-9.4, 2], [-9.4, 5.4]]) { b.umbrella(x, z, 'k_fabric'); b.trim(x, 0.72, z, 0.9, 0.05, 0.9, 'k_walnut'); b.trim(x, 0, z, 0.08, 0.72, 0.08, 'k_dkmetal'); }
    b.keep(-28, -28, 28, 28);

    // ---- GRAND HOTEL (north-east) ----
    b.block({ x: 61, z: -65, w: 30, d: 16, floors: 5, mat: 'st_white', style: 'med', door: 's', use: 'hotel', balcony: 's', sign: 'GRAND HOTEL SOLANA', signColor: '#ffe2a8', roof: 'pool garden', trim: 'k_conc_warm', seed: 11 });
    b.poolG(61, -46, 13, 6); for (let i = 0; i < 6; i++) { b.lounger(54 + i * 2.8, 0, -51.4, 0); if (i % 2) b.umbrella(52.6 + i * 2.8, -52, 'k_fabric_yellow'); } for (const x of [46, 50, 72, 76]) b.palm(x, -50, 9 + r() * 2, 0.4, r);
    b.car('sports', 47, -42, 1.2, 'red'); b.car('sedan', 74, -42, -1.2, 'black');

    // ---- CUSTOMS HOUSE and offices (east middle) ----
    b.block({ x: 50, z: 14, w: 17, d: 18, floors: 4, mat: 'k_conc_warm', style: 'plain', door: 'es', use: 'office', sign: 'ADUANA', signColor: '#ffe2a8', roof: 'ac', seed: 21 });
    b.block({ x: 52, z: -14, w: 18, d: 16, floors: 3, mat: 'k_brick_tan', style: 'brick', door: 'e', shop: true, use: 'office', sign: 'BANCO', roof: 'ac', seed: 22 });
    b.block({ x: 74.5, z: 17, w: 11.5, d: 13, floors: 2, mat: 'st_sky', style: 'med', door: 'w', shop: true, use: 'apart', sign: 'CAFE MARINA', roof: 'garden', seed: 23 });
    for (const [k, z, c] of [['suv', -18, 'silver'], ['sedan', -13, 'blue'], ['pickup', -8, 'white'], ['van', -3, 'orange']]) b.car(k, 74, z, Math.PI / 2, c); b.slabG(66, -22, 80, 2, 'k_road', 1);

    // ---- CANNERY (south-east): sheds and yards ----
    b.block({ x: 52, z: 50, w: 22, d: 17, floors: 2, mat: 'k_tin', style: 'plain', door: 'es', use: 'loft', sign: 'CONSERVAS', signColor: '#ffd27a', roof: 'ac', trim: 'k_dkmetal', seed: 31 });
    b.block({ x: 52, z: 72, w: 22, d: 12, floors: 3, mat: 'k_brick', style: 'brick', door: 'e', use: 'loft', roof: 'tank ac', seed: 32 });
    for (const [x, z, k, l] of [[74, 46, 'k_tin_red', 0], [74, 49, 'k_tin_blue', 0], [74, 46, 'k_tin', 1], [74, 70, 'k_tin_blue', 0]]) b.container(x, z, 0, k, l); b.crate(68, 58, 1.2, 2); b.crate(69.3, 58.4, 1.2); b.dumpster(68, 74); b.car('pickup', 73, 60, 0.6, 'red'); b.slabG(63, 41, 80, 80, 'k_conc', 1);

    // ---- FISH MARKET (south middle) ----
    b.slabG(-27.5, 41.1, 27.5, 80.9, 'k_pave', 1);
    b.block({ x: -15, z: 52, w: 20, d: 15, floors: 2, mat: 'st_aqua', style: 'med', door: 'es', shop: true, use: 'shop', sign: 'PESCADERIA', signColor: '#c9fff0', roof: 'garden ac', seed: 41 });
    b.block({ x: 17, z: 51, w: 16, d: 14, floors: 4, mat: 'st_coral', style: 'med', door: 'w', shop: true, use: 'hotel', sign: 'HOSTAL PEPE', signColor: '#ffe2a8', balcony: 'w', roof: 'ac', seed: 42 });
    for (let i = 0; i < 5; i++) for (const z of [66, 73]) b.stall(-20 + i * 9.5, z, 4, ['k_fabric', 'k_fabric_teal', 'k_fabric_red'][(i + (z & 1)) % 3], true, r); b.keep(-28, 40, 28, 81);

    // ---- SCHOOL (west middle) with a football pitch ----
    b.block({ x: -52, z: -15, w: 18, d: 16, floors: 3, mat: 'st_lemon', style: 'plain', door: 'ws', use: 'office', sign: 'COLEGIO', signColor: '#ffffff', roof: 'ac', floorMat: 'k_check', seed: 51 });
    b.slabG(-80, 2, -44, 25, 'k_lawn', 2); { const L = (x0, z0, x1, z1) => b.slabG(x0, z0, x1, z1, 'k_line', 3); L(-79, 3, -45, 3.12); L(-79, 24, -45, 24.12); L(-79, 3, -78.88, 24.12); L(-45.12, 3, -45, 24.12); L(-62.06, 3, -61.94, 24); b.deco(new THREE.RingGeometry(3, 3.12, 40).rotateX(-Math.PI / 2), 'k_line', -62, 0.06, 13.5); for (const x of [-79, -45]) { for (const z of [10.5, 16.5]) b.box(x, 0, z, 0.12, 2.3, 0.12, 'k_white'); b.box(x, 2.3, 13.5, 0.12, 0.12, 6.1, 'k_white'); } }
    b.block({ x: -73, z: -14, w: 13, d: 13, floors: 2, mat: 'st_white', style: 'med', door: 's', use: 'apart', balcony: 's', roof: 'garden', seed: 52 }); b.keep(-81, 1, -43, 27);

    // ---- OLIVE GROVE (north-west): terraces, a farmhouse and a mill ----
    b.block({ x: -52, z: -50, w: 14, d: 13, floors: 2, mat: 'st_sand', style: 'med', door: 'e', use: 'apart', balcony: 's', roof: 'garden', seed: 61 });
    b.block({ x: -72, z: -70, w: 13, d: 13, floors: 4, mat: 'st_white', style: 'plain', door: 's', use: 'loft', roof: 'none', trim: 'k_conc_warm', seed: 62 });
    { const hub = [-72, 11.6, -62.6]; for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(0.5, 7.4, 0.08).translate(0, 4, 0).rotateZ(i * Math.PI / 2 + 0.4); b.deco(g, 'k_plank_white', ...hub); for (const s of [-1, 1]) b.deco(new THREE.BoxGeometry(0.08, 7.2, 0.12).translate(s * 0.55, 4, 0).rotateZ(i * Math.PI / 2 + 0.4), 'k_bark', ...hub); } b.deco(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 12).rotateX(Math.PI / 2), 'k_bark', -72, 11.6, -63.2); }
    for (const z of [-60.5, -79]) b.box(-54, 0, z, 26, 0.75, 0.5, 'k_conc_warm');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) b.tree(-63 + i * 4.8 + r(), -66 - j * 8 + r(), 0.62 + r() * 0.15, 'k_leaf', r);
    for (const [x, z] of [[-76, -46], [-68, -48], [-76, -54], [-66, -56]]) b.tree(x, z, 0.75, 'k_leaf', r); b.car('pickup', -61, -47, 0.3, 'cream');

    // ---- Homes in the south-west ----
    house(-52, 50, 16, 14, 3, 'st_peach', 'w', { balcony: 'w' }); house(-74, 50, 13, 14, 2, 'st_white', 'e', { balcony: 'e' }); house(-52, 71, 16, 13, 2, 'st_mint', 'w', { balcony: 's' }); house(-74, 71, 13, 13, 3, 'st_cream', 'e', { balcony: 'e' });
    b.slabG(-66.5, 42, -61, 80, 'k_pave_pink', 1); b.tree(-63.5, 60.6, 0.9, 'k_bloom', r); b.car('sports', -63.7, 45.5, 0, 'yellow'); b.car('sedan', -63.7, 76, Math.PI, 'teal');

    // ---- HARBOUR on the south shore: quay, boats, lighthouse ----
    b.box(0, 0, 103, 74, 0.13, 13, 'k_pave', { shadow: false }); b.keep(-38, 96, 38, 110);
    for (const x of [-26, 0, 26]) { b.pier(x, 112, 'z', 1, 32, 4.4); b.yacht(x + 5.6, 130, Math.PI, 1, x ? 'k_curtain' : 'k_red'); b.yacht(x - 5.6, 127, 0, 0.8, x ? 'k_green' : 'k_curtain_gold'); }
    b.block({ x: -22, z: 102.5, w: 14, d: 11, floors: 2, mat: 'st_navy', style: 'plain', door: 'e', shop: true, use: 'loft', sign: 'BAR DEL MAR', signColor: '#c9fff0', roof: 'garden', seed: 71 });
    b.block({ x: 47, z: 103, w: 11.5, d: 11, floors: 6, mat: 'st_white', style: 'plain', door: 'w', use: 'empty', roof: 'none', trim: 'k_red', seed: 72 }); // the lighthouse: stairs all the way up
    { const y = 6 * 3.2; b.deco(new THREE.CylinderGeometry(1.5, 1.7, 2.4, 20), 'k_curtain', 49, y + 1.2, 104.6); b.deco(new THREE.SphereGeometry(0.8, 16, 12), 'k_light', 49, y + 1.5, 104.6); b.deco(new THREE.ConeGeometry(2, 1.4, 20), 'k_red', 49, y + 3.1, 104.6); b.solidAt(47.6, y, 103.2, 50.4, y + 3.6, 106); }
    b.car('van', 12, 101, 1.4, 'teal'); b.car('suv', -8, 101.5, -1.4, 'green'); for (const x of [6, 17, 33]) { b.crate(x, 107, 1, 2); b.barrel(x + 1.4, 107.2); }

    // ---- CONTAINER PORT on the east shore ----
    b.slabG(95.2, -34, 116, 62, 'k_conc', 1); const cols = ['k_tin_blue', 'k_tin_red', 'k_tin', 'orange', 'green'];
    for (let i = 0; i < 6; i++) for (const x of [101, 110]) { if ((i === 2 && x === 101) || (i === 4 && x === 110)) continue; const n = 1 + Math.floor(r() * 3), z = -22 + i * 14; for (let l = 0; l < n; l++) b.container(x, z, 1, cols[Math.floor(r() * 5)], l); if (r() < 0.6) b.container(x + 2.8, z + 0.4, 1, cols[Math.floor(r() * 5)], 0); }
    for (const z of [2, 16]) { for (const x of [97.5, 116]) b.box(x, 0, z, 0.8, 14, 0.8, 'k_red'); b.box(112, 14, z, 40, 1, 0.9, 'k_red'); } b.box(118, 13, 9, 3, 1.8, 15, 'k_line_y'); for (const x of [97.5, 116]) b.box(x, 12.6, 9, 0.6, 0.6, 14, 'k_red');
    b.block({ x: 103, z: -46, w: 14, d: 15, floors: 3, mat: 'k_tin_blue', style: 'plain', door: 'sw', use: 'office', sign: 'PORT 7', signColor: '#ffd27a', roof: 'ac', trim: 'k_dkmetal', seed: 81 });
    b.car('pickup', 97.6, 9, 0, 'orange'); b.keep(94, -36, 124, 64);

    // ---- LIDO on the north shore ----
    b.box(0, 0, -98, 90, 0.13, 6, 'k_pave_pink', { shadow: false }); b.keep(-46, -102, 46, -94);
    b.block({ x: -22, z: -107, w: 14, d: 10.5, floors: 2, mat: 'st_aqua', style: 'deco', door: 'e', shop: true, use: 'loft', sign: 'LIDO', signColor: '#ffffff', roof: 'garden', seed: 91 });
    b.block({ x: 24, z: -107, w: 14, d: 10.5, floors: 3, mat: 'st_white', style: 'deco', door: 'w', shop: true, use: 'hotel', sign: 'BRISA', signColor: '#c9fff0', roof: 'garden', balcony: 'w', seed: 92 });
    for (let i = 0; i < 14; i++) { const x = -11 + (i % 7) * 3.9, z = -106 - Math.floor(i / 7) * 6; b.umbrella(x, z, i % 2 ? 'k_fabric_teal' : 'k_white'); b.lounger(x + 1.1, 0, z); } b.lifeguard(40, -109, 'st_coral');
    for (let x = -42; x <= 42; x += 9) b.palm(x, -94.4, 8 + r() * 2, 0.6, r); b.car('van', 36, -98, 1.5, 'cream');

    // ---- WINERY on the west shore ----
    b.block({ x: -105, z: -6, w: 15, d: 17, floors: 3, mat: 'k_conc_warm', style: 'med', door: 'es', shop: true, use: 'loft', sign: 'BODEGA', signColor: '#ffb0a0', roof: 'garden', seed: 101 });
    for (let i = 0; i < 6; i++) { const x = -98 - i * 3.2; b.box(x, 0, 25, 0.6, 1.1, 20, 'hedge'); } b.keep(-118, 13, -95, 37); for (let i = 0; i < 6; i++) b.deco(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 14).rotateZ(Math.PI / 2), 'k_bark', -96.5, 0.5 + (i > 3 ? 0.85 : 0), -20 - (i % 4) * 1.05 - (i > 3 ? 0.5 : 0)); b.solidAt(-97.1, 0, -23.8, -95.9, 1.4, -19.4);
    b.block({ x: -104, z: 52, w: 13, d: 13, floors: 2, mat: 'st_coral', style: 'med', door: 'e', use: 'apart', balcony: 's', roof: 'garden', seed: 102 }); b.block({ x: -102, z: -48, w: 13, d: 13, floors: 2, mat: 'st_sky', style: 'med', door: 'e', use: 'apart', roof: 'garden', seed: 103 });
    b.car('suv', -95.4, 9, 0.2, 'red');

    // ---- Kerbside cars, planting ----
    b.curbCars('z', -34, -1, [['sedan', -14, 'white'], ['van', 14, 'cream'], ['sports', 58, 'blue']], 2.9); b.curbCars('z', 34, 1, [['sports', -56, 'orange'], ['sedan', 6, 'silver'], ['pickup', 62, 'green']], 2.9); b.curbCars('x', -34, 1, [['sedan', -8, 'teal'], ['suv', 62, 'white']], 2.9); b.curbCars('x', 88, -1, [['sports', -20, 'white'], ['pickup', 16, 'blue'], ['sedan', 60, 'black']]);
    b.scatter(20, 14, 2.5, r, (x, z) => { r() < 0.5 ? b.palm(x, z, 7 + r() * 3, r(), r) : b.tree(x, z, 0.8 + r() * 0.5, 'k_leaf', r); b.keep(x - 2, z - 2, x + 2, z + 2); });
    b.scatter(40, 16, 1.5, r, (x, z) => b.bush(x, z, 0.7 + r() * 0.6, r() < 0.4 ? 'k_bloom' : 'k_leaf_dark', r));
    const g = {}; b.scatter(420, 17, 1, r, (x, z) => { (g[`${Math.floor(x / 60)},${Math.floor(z / 60)}`] ||= []).push([x, z]); }); for (const l of Object.values(g)) b.tufts(l, 0.6, 'k_grass', r);
  },
});
