// PALMERA BEACH: a neon art-deco beach town at golden hour. Ocean Drive and its hotels on the east side, the
// sand and a pier beyond them, a palm park in the middle, a glass business district in the south, villas and a
// marina in the west. Every building is open: go in, take the stairs, fight from the roof.
export default ({ mulberry32 }) => ({
  name: 'PALMERA BEACH', desc: 'Resurgence • neon beach town at sunset • open buildings, cars', half: 145, mode: 'br', merge: true, ground: '#d9c79a',
  zones: { dom: [], hp: [] },
  pois: [
    { name: 'OCEAN DRIVE', x: 70, z: 0 }, { name: 'PIER', x: 116, z: 0 }, { name: 'NORTH BEACH', x: 92, z: -68 }, { name: 'SOUTH BEACH', x: 92, z: 66 },
    { name: 'PALM PARK', x: -2, z: 0 }, { name: 'MARKET ROW', x: -2, z: -52 }, { name: 'DOWNTOWN', x: -2, z: 52 }, { name: 'THE VILLAS', x: -57, z: -52 },
    { name: 'MOTEL', x: -57, z: 0 }, { name: 'MARINA', x: -106, z: 6 }, { name: 'POLICE HQ', x: -57, z: 52 }, { name: 'BOARDWALK', x: 0, z: 100 },
  ],
  env: { sky: [0x5a72c6, 0xffc6a4], fog: [0xf0c4ae, 140, 760], sun: [0xffd9a8, 4.4, [-62, 46, 52]], hemi: [0xc3d8f0, 0xa58d6c, 1.25], exposure: 1.02,
    cloud: 0.5, rays: 0.32, indoor: 1.4 },
  build(b) {
    const r = mulberry32(1986), coast = (a) => 127 + Math.sin(a * 2 + 0.6) * 6 + Math.sin(a * 5) * 2.5;
    b.land(coast, 'k_beach', -45, 0, 7); b.land(coast, 'k_lawn', 27, 1, 4); b.sea(coast);
    // ---- Streets: four avenues north-south, four streets east-west ----
    const X = [-84, -30, 26, 78], Z = [-78, -26, 26, 78];
    for (const x of X) b.street(x, x === -84 || x === 78 ? -82.6 : -92, x, x === -84 || x === 78 ? 82.6 : 92, { cross: Z });
    for (const z of Z) b.street(Math.abs(z) > 50 ? -88.6 : -93, z, 82.6, z, { cross: X, walk: 2.6 });
    // Paving inside every block, right up to the pavements.
    const cell = (i, j) => [X[i] + 7.1, Z[j] + 7.1, X[i + 1] - 7.1, Z[j + 1] - 7.1];
    for (const [i, j, m] of [[2, 0, 'k_pave'], [2, 1, 'k_pave'], [2, 2, 'k_pave'], [1, 0, 'k_pave_pink'], [1, 2, 'k_pave'], [0, 2, 'k_pave'], [0, 1, 'k_pave']]) b.slabG(...cell(i, j), m, 1);
    for (const x of X) b.lamps('z', x, -88, 88, 15, Z); for (const z of [-78, 78]) b.lamps('x', z, -72, 72, 18, X);
    for (const x of [-30, 26]) for (const z of [-26, 26]) { b.trafficlight(x + 5.4, z - 5.4, Math.PI); b.trafficlight(x - 5.4, z + 5.4, 0); }

    // ---- OCEAN DRIVE: pastel hotels looking at the sea, a second row behind them ----
    const hotel = (z, mat, sign, neon, floors, o = {}) => b.block({ x: 62, z, w: 16, d: 15, floors, mat, style: 'deco', door: 'es', use: 'hotel', balcony: 'e', neon, sign, signColor: o.c || '#ff8fd0', roof: o.roof || 'ac', seed: z + 200, trim: o.trim || 'k_white' });
    hotel(-61, 'st_aqua', 'THE CORAL', 'n_cyan', 4, { c: '#7ff4ff', roof: 'ac pool' }); hotel(-43, 'st_peach', 'HOTEL MIRA', 'n_orange', 5, { c: '#ffb27a' });
    hotel(-9.5, 'st_pink', 'FLAMINGO', 'n_pink', 6, { roof: 'ac pool' }); hotel(9.5, 'st_lemon', 'SOL Y MAR', 'n_cyan', 4, { c: '#7ff4ff', roof: 'garden ac' });
    hotel(43, 'st_mint', 'EL DORADO', 'n_green', 5, { c: '#9dffc0', roof: 'ac pool' }); hotel(61, 'st_white', 'SEABREEZE', 'n_purple', 4, { c: '#cda2ff' });
    const row = (z, mat, sign, o = {}) => b.block({ x: 40.6, z, w: 13, d: 14, floors: 2, mat, style: 'plain', door: 'w', shop: true, use: 'apart', sign, roof: 'ac', seed: z + 77, ...o });
    row(-61, 'st_cream', 'SURF SHOP'); row(-43, 'st_coral', 'DINER 24H', { signColor: '#ffd27a', neon: 'n_red', floors: 3 }); row(-9.5, 'st_sky', 'RECORDS'); row(9.5, 'st_white', 'CAFE LUNA', { style: 'deco', floors: 3, balcony: 'w' });
    row(43, 'st_peach', 'ARCADE', { neon: 'n_purple', signColor: '#cda2ff' }); row(61, 'st_aqua', 'GELATO', { floors: 3 });
    for (const [z, c] of [[-52, 'red'], [0, 'yellow'], [52, 'teal']]) { b.car('sports', 51, z, Math.PI, c); b.dumpster(49, z + 7, false); b.planter(51, z - 6, 1, 3, r); }
    // Kerbside cars and terrace tables along the Drive.
    b.curbCars('z', 78, -1, [['sports', -60, 'pink'], ['sedan', -44, 'white'], ['sports', -8, 'black'], ['van', 10, 'cream'], ['sports', 46, 'orange'], ['suv', 62, 'silver']]);
    b.curbCars('z', 78, 1, [['van', -52, 'teal'], ['sports', 14, 'purple'], ['pickup', 54, 'red']]);
    for (const z of [-66, -56, -14, -5, 14, 38, 48, 66]) { b.umbrella(72.4, z, z % 4 ? 'k_fabric_red' : 'k_fabric_teal'); b.trim(72.4, 0.72, z, 0.9, 0.05, 0.9, 'k_white'); b.trim(72.4, 0, z, 0.08, 0.72, 0.08, 'k_alu'); }

    // ---- The beach: palm promenade, umbrellas, lifeguard huts, a pier ----
    b.box(89, 0, 0, 5, 0.13, 176, 'k_pave_pink', { shadow: false }); b.keep(86, -88, 92, 88);
    for (let z = -84; z <= 84; z += 8) if (Math.abs(z) > 5) b.palm(87.6 + r() * 0.5, z, 7 + r() * 3.5, r() * 0.9, r);
    for (let z = -78; z <= 78; z += 13) if (Math.abs(z) > 6) b.bench(90.8, z, Math.PI / 2);
    b.lifeguard(107, -52, 'st_aqua'); b.lifeguard(108, 40, 'st_pink');
    for (let i = 0; i < 34; i++) { const z = -76 + (i % 17) * 9.4 + r() * 3, x = 97 + Math.floor(i / 17) * 8 + r() * 3; if (Math.abs(z) < 8 || !b.isFree(x, z, 1.5)) continue; b.umbrella(x, z, ['k_fabric_red', 'k_fabric_yellow', 'k_fabric_teal', 'k_white'][i % 4]); b.lounger(x + 1.3, 0, z); b.lounger(x - 1.3, 0, z); }
    b.pier(96, 0, 'x', 1, 46, 7);
    b.block({ x: 104, z: -13.2, w: 12, d: 11, floors: 2, mat: 'k_plank_white', style: 'plain', door: 'sw', shop: true, use: 'loft', sign: 'PIER BAR', signColor: '#ffd27a', neon: 'n_orange', roof: 'garden', seed: 21 });
    for (const [x, z] of [[98, 14], [103, 16], [98, 20]]) b.stall(x, z, 3, z % 4 ? 'k_fabric_red' : 'k_fabric_yellow', true, r);

    // ---- PALM PARK ----
    b.slabG(-22.9, -2.5, 18.9, 2.5, 'k_pave', 1); b.slabG(-4.5, -18.9, 0.5, 18.9, 'k_pave', 1); b.slabG(-10, -8, 6, 8, 'k_pave_pink', 1); b.fountain(-2, 0, 4.2);
    for (const [x, z] of [[-17, -13], [-10, -14], [8, -13], [15, -14], [-17, 13], [-10, 14], [8, 13], [15, 14]]) b.tree(x + r() * 2, z + r() * 2, 0.95 + r() * 0.5, r() < 0.35 ? 'k_bloom' : 'k_leaf', r);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { b.palm(-2 + s * 8.6, t * 6.8, 9 + r() * 2, 0.4, r); b.bench(-2 + s * 14, t * 3.4); b.planter(-2 + s * 6, t * 11, 1, 4, r); b.box(-2 + s * 17.5, 0, t * 8, 3.4, 1.05, 0.5, 'k_conc'); }
    b.keep(-23, -19, 19, 19);

    // ---- MARKET ROW: shops round a square with stalls ----
    b.block({ x: -13, z: -63, w: 18, d: 14, floors: 3, mat: 'k_brick', style: 'brick', door: 'se', shop: true, use: 'loft', sign: 'MERCADO', roof: 'tank ac', seed: 31 });
    b.block({ x: 9, z: -63, w: 16, d: 14, floors: 4, mat: 'st_coral', style: 'deco', door: 's', shop: true, use: 'apart', sign: 'PALACE CINEMA', signColor: '#ffd27a', neon: 'n_red', balcony: 'e', roof: 'ac', seed: 32 });
    b.block({ x: -13.5, z: -40.5, w: 16, d: 12, floors: 2, mat: 'st_cream', style: 'med', door: 'e', shop: true, use: 'apart', sign: 'TAQUERIA', signColor: '#ffb27a', roof: 'garden', seed: 33 });
    for (const [x, z] of [[1, -47], [6, -47], [11, -47], [1, -41], [6, -41], [11, -41]]) b.stall(x, z, 3.4, ['k_fabric_red', 'k_fabric_teal', 'k_fabric_yellow'][(x + z) & 1], true, r);
    b.car('van', 15.4, -36.6, 1.2, 'yellow'); b.palm(17, -52, 9, 0.5, r); b.palm(-2, -52, 8, 0.6, r);

    // ---- DOWNTOWN: glass offices, the tallest roof on the island ----
    b.block({ x: -12, z: 45, w: 18, d: 18, floors: 10, mat: 'k_curtain', style: 'glass', door: 'se', use: 'office', roof: 'helipad ac', trim: 'k_alu', sign: 'PALMERA TRUST', seed: 41 });
    b.block({ x: 9.5, z: 43, w: 16, d: 15, floors: 7, mat: 'k_conc', style: 'glass', door: 'es', use: 'office', roof: 'ac tank', sign: 'CH 9 NEWS', signColor: '#7ff4ff', neon: 'n_cyan', seed: 42 });
    b.block({ x: 8, z: 63, w: 18, d: 12, floors: 3, mat: 'k_conc_warm', style: 'plain', door: 'w', shop: true, use: 'office', sign: 'BANK', roof: 'ac', seed: 43 });
    b.fountain(-13, 63, 3, 'k_marble'); for (const x of [-20, -6]) b.palm(x, 68, 9, 0.3, r);
    b.curbCars('x', 26, 1, [['sedan', -16, 'black'], ['suv', -4, 'white'], ['sedan', 10, 'silver']]);

    // ---- THE VILLAS: two-storey homes with clay eaves, pools and hedges ----
    const villa = (x, z, mat, door, seed) => b.block({ x, z, w: 14, d: 12, floors: 2, mat, style: 'med', door, use: 'apart', balcony: 's', roof: 'garden', seed });
    villa(-68.5, -63, 'st_white', 's', 51); villa(-46, -63, 'st_peach', 's', 52); villa(-68.5, -40, 'st_cream', 'e', 53); villa(-46, -40, 'st_mint', 'w', 54);
    b.poolG(-57, -52, 8, 4.4); for (const [x, z] of [[-62.4, -49], [-51.6, -55], [-57, -66], [-57, -36]]) b.palm(x, z, 7 + r() * 2, 0.7, r);
    for (const z of [-55, -49]) for (const x of [-60, -57, -54]) b.lounger(x, 0, z, z < -52 ? 0 : 1);
    b.curbCars('x', -26, -1, [['suv', -68, 'green'], ['sports', -46, 'yellow'], ['sedan', 0, 'cream'], ['pickup', 42, 'blue']]); b.keep(-77, -71, -37, -33);

    // ---- MOTEL: an L of rooms round a pool and a car park ----
    b.block({ x: -46, z: 0, w: 16, d: 26, floors: 2, mat: 'st_sky', style: 'plain', door: 'w', use: 'hotel', balcony: 'w', sign: 'MOTEL', signColor: '#ff8fd0', neon: 'n_pink', roof: 'ac', seed: 61 });
    b.block({ x: -69, z: -12, w: 14, d: 11, floors: 1, mat: 'st_white', style: 'deco', door: 's', shop: true, use: 'shop', sign: 'OFFICE', roof: 'ac', seed: 62 });
    b.poolG(-69, 10, 8, 5); for (const x of [-72, -69, -66]) b.lounger(x, 0, 5.4, 0); b.palm(-75, 4, 8, 0.8, r); b.palm(-63, 15.5, 9, 0.8, r);
    for (const [k, z, c] of [['pickup', -6, 'red'], ['sedan', -1.4, 'cream'], ['van', 3.4, 'orange']]) b.car(k, -59.5, z, Math.PI / 2, c);
    b.billboard(-62, -17, 0, 'SUNSET FM\n101.7 all night long', '#e8467c', '#ffffff', 5, 8, 3.4);

    // ---- POLICE HQ and a parking deck ----
    b.block({ x: -46, z: 45, w: 17, d: 18, floors: 4, mat: 'k_conc', style: 'plain', door: 'ws', use: 'office', sign: 'POLICE', signColor: '#8fc2ff', neon: 'n_cyan', roof: 'helipad ac', seed: 71 });
    b.block({ x: -69, z: 42, w: 14, d: 14, floors: 5, mat: 'k_brick_tan', style: 'brick', door: 'e', use: 'apart', balcony: 'e', roof: 'tank ac', seed: 72 });
    b.block({ x: -66, z: 63, w: 18, d: 12, floors: 2, mat: 'k_tin_blue', style: 'plain', door: 'e', use: 'loft', sign: 'AUTO SHOP', signColor: '#ffd27a', roof: 'ac', seed: 73, trim: 'k_dkmetal' });
    for (const [k, x, c] of [['suv', -54, 'black'], ['sedan', -49.5, 'white'], ['sports', -45, 'blue'], ['pickup', -40.5, 'white']]) b.car(k, x, 63, 0, c);

    // ---- MARINA on the west shore ----
    for (const z of [-24, 6, 36]) { b.pier(-108, z, 'x', -1, 34, 4); b.yacht(-128, z + 5.4, Math.PI / 2, 1, 'k_curtain'); b.yacht(-128, z - 5.4, -Math.PI / 2, 0.85, z ? 'k_curtain_gold' : 'k_red'); }
    b.block({ x: -100.5, z: -9, w: 12, d: 12, floors: 3, mat: 'st_white', style: 'plain', door: 'es', shop: true, use: 'loft', sign: 'YACHT CLUB', signColor: '#7ff4ff', balcony: 's', roof: 'garden', seed: 81, trim: 'st_navy' });
    b.block({ x: -99, z: 21, w: 12, d: 13, floors: 2, mat: 'k_tin', style: 'plain', door: 'e', use: 'loft', roof: 'ac', seed: 82, trim: 'k_dkmetal' });
    for (const [x, z, k, l] of [[-97, 34, 'k_tin_blue', 0], [-97, 37, 'k_tin_red', 0], [-97, 34, 'k_tin', 1]]) b.container(x, z, 0, k, l); b.dumpster(-93, -20); b.crate(-94, 30.4, 1.2, 2);
    b.car('pickup', -92.5, 5, 0.1, 'white');

    // ---- BOARDWALK on the south shore and the north dunes ----
    b.box(-4, 0, 90, 134, 0.13, 5, 'k_plank', { shadow: false }); b.keep(-82, 87, 70, 93);
    b.block({ x: -40, z: 100, w: 14, d: 11, floors: 2, mat: 'k_plank_white', style: 'plain', door: 'e', shop: true, use: 'shop', sign: 'BAIT & SURF', roof: 'garden', seed: 91 });
    b.block({ x: 30, z: 100, w: 14, d: 11, floors: 3, mat: 'st_lemon', style: 'deco', door: 'w', shop: true, use: 'hotel', sign: 'BEACH CLUB', neon: 'n_orange', signColor: '#ffb27a', roof: 'garden', seed: 92 });
    b.lifeguard(0, 108, 'st_lemon'); for (const x of [-20, -14, -8, 8, 14]) { b.umbrella(x, 103, x % 4 ? 'k_fabric_teal' : 'k_fabric_red'); b.lounger(x + 1.2, 0, 103, 1); }
    b.block({ x: -2, z: -98, w: 16, d: 12, floors: 3, mat: 'k_conc_warm', style: 'plain', door: 'es', use: 'hotel', sign: 'DUNES', signColor: '#ffd27a', roof: 'garden ac', seed: 93, balcony: 's' });
    b.lifeguard(48, -101, 'st_coral'); b.car('van', 14, -95, 0.8, 'green'); b.car('suv', -36, 84.5, 1.5, 'orange');

    // ---- Planting: palms and grass where there's room ----
    b.scatter(26, 16, 2.5, r, (x, z) => { b.palm(x, z, 6 + r() * 4, r(), r); b.keep(x - 2, z - 2, x + 2, z + 2); });
    b.scatter(26, 24, 1.5, r, (x, z) => b.bush(x, z, 0.8 + r() * 0.5, r() < 0.3 ? 'k_bloom' : 'k_leaf_dark', r));
    const g = {}; b.scatter(420, 28, 1, r, (x, z) => { (g[`${Math.floor(x / 60)},${Math.floor(z / 60)}`] ||= []).push([x, z]); }); for (const l of Object.values(g)) b.tufts(l, 0.6, 'k_grass', r);
  },
});
