// The city kit: high-detail surfaces, buildings you can walk into and climb to the roof, drivable cars,
// palms, trees, street furniture and the sea. The resurgence maps in maps/ are built from it.
// installKit() adds its materials to MATDEFS and its methods to Builder.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { wetTime, wetGround } from './fx.js';

const V3 = THREE.Vector3;
export const FLOOR_H = 3.2;   // storey height of every kit building
const T = 0.3;                // outer wall thickness

/* ------------------------------ surfaces ------------------------------ */

let seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const canvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
// Tiling value noise as a height field, a few octaves deep.
function noiseField(s, cells, oct = 4) {
  const out = new Float32Array(s * s);
  let amp = 0.5, n = cells;
  for (let o = 0; o < oct; o++, n *= 2, amp *= 0.5) {
    const g = new Float32Array(n * n).map(() => R());
    for (let y = 0; y < s; y++) {
      const fy = y / s * n, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % n) * n, b = ((y0 + 1) % n) * n;
      for (let x = 0; x < s; x++) {
        const fx = x / s * n, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n;
        out[y * s + x] += amp * ((g[a + x0] * (1 - sx) + g[a + x1] * sx) * (1 - sy) + (g[b + x0] * (1 - sx) + g[b + x1] * sx) * sy);
      }
    }
  }
  return out;
}
const tex = (c, srgb, aniso) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
// A surface worked out per pixel: f(x, y, i) returns [r, g, b, height, roughness], all 0..1.
// Gives a colour map, a normal map from the real heights, and a roughness map.
function surface(s, strength, aniso, f) {
  const H = new Float32Array(s * s), cc = canvas(s), nc = canvas(s), rc = canvas(s);
  const cg = cc.getContext('2d'), ng = nc.getContext('2d'), rg = rc.getContext('2d');
  const ci = cg.createImageData(s, s), ni = ng.createImageData(s, s), ri = rg.createImageData(s, s);
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i++) {
    const p = f(x, y, i), k = i * 4;
    H[i] = p[3];
    ci.data[k] = p[0] * 255; ci.data[k + 1] = p[1] * 255; ci.data[k + 2] = p[2] * 255; ci.data[k + 3] = 255;
    ri.data[k] = 255; ri.data[k + 1] = p[4] * 255; ri.data[k + 2] = 0; ri.data[k + 3] = 255;
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const k = (y * s + x) * 4;
    const dx = (H[y * s + (x + 1) % s] - H[y * s + (x + s - 1) % s]) * strength, dy = (H[((y + 1) % s) * s + x] - H[((y + s - 1) % s) * s + x]) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1);
    ni.data[k] = (-dx * inv * 0.5 + 0.5) * 255; ni.data[k + 1] = (dy * inv * 0.5 + 0.5) * 255; ni.data[k + 2] = (inv * 0.5 + 0.5) * 255; ni.data[k + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0); rg.putImageData(ri, 0, 0);
  return { map: tex(cc, true, aniso), normalMap: tex(nc, false, aniso), roughnessMap: tex(rc, false, aniso) };
}
// Marks a one-off material (a sign, say) to be thrown away with its map.
const own = (m) => { m.userData.own = true; return m; };
const mix = (a, b, t) => a + (b - a) * t;
const sat = (v) => Math.max(0, Math.min(1, v));
const step01 = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Breaks up tiling with broad stains in world space, and darkens the foot of walls with street grime.
export function weather(m, { stain = 0.22, grime = 0 } = {}) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWk;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWk = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWk;
float kh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float kn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float kS = kn(vWk * 0.11) * 0.6 + kn(vWk * vec3(0.9, 0.22, 0.9)) * 0.4;
diffuseColor.rgb *= 1.0 + (kS - 0.5) * ${(stain * 2).toFixed(3)};
${grime ? `diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.57, 0.5), ${grime.toFixed(2)} * smoothstep(1.3, 0.0, vWk.y + kn(vWk * 1.3) * 0.8));` : ''}`);
  };
  m.customProgramCacheKey = () => `weather-${stain}-${grime}-${m.userData.wet ? 'wet' : 'dry'}`;
  return m;
}

function kitMaterials(aniso) {
  const std = (maps, o = {}) => new THREE.MeshStandardMaterial({ ...maps, roughness: 1, metalness: 0, ...o });
  const once = (f) => { let v; return () => (v ||= f()); };
  const S = 512;
  const stucco = once(() => { const n = noiseField(S, 8, 6), n2 = noiseField(S, 3, 3);
    return surface(S, 5, aniso, (x, y, i) => { const v = 0.9 + (n[i] - 0.5) * 0.16 + (n2[i] - 0.5) * 0.1; return [v, v, v * 0.985, n[i] * 0.9 + R() * 0.06, 0.86 + (n[i] - 0.5) * 0.2]; }); });
  const concrete = once(() => { const n = noiseField(S, 6, 6), n2 = noiseField(S, 2, 3);
    return surface(S, 4, aniso, (x, y, i) => {
      const u = x / S * 2 % 1, v = y / S * 2 % 1, seam = Math.min(u, 1 - u, v, 1 - v) < 0.006 ? 1 : 0;
      const hx = Math.abs(u - 0.5) - 0.3, hy = Math.abs(v - 0.5) - 0.3, hole = Math.hypot(hx, hy) < 0.014 ? 1 : 0;
      const pit = n[i] > 0.72 ? (n[i] - 0.72) * 2 : 0, c = 0.62 + (n[i] - 0.5) * 0.14 + (n2[i] - 0.5) * 0.2 - seam * 0.22 - hole * 0.35 - pit * 0.3;
      return [c, c * 0.985, c * 0.955, n[i] * 0.5 - seam * 0.8 - hole - pit, 0.82 + (n2[i] - 0.5) * 0.25];
    }); });
  const bricks = (base, vary) => once(() => { const n = noiseField(S, 16, 4), n2 = noiseField(S, 3, 3), W = 64, H = 21.333, tones = Array.from({ length: 512 }, () => R());
    return surface(S, 7, aniso, (x, y, i) => {
      const row = Math.floor(y / H), ox = (x + (row % 2) * 32) % S, col = Math.floor(ox / W), fx = ox - col * W, fy = y - row * H;
      const e = Math.min(fx, W - fx, fy, H - fy), m = step01(1.1, 2.8, e + (n[i] - 0.5) * 1.4), t = tones[(row * 37 + col * 11) % 512];
      const k = (0.78 + t * vary + (n[i] - 0.5) * 0.3) * (0.9 + (n2[i] - 0.5) * 0.35), g = 0.56 + (n[i] - 0.5) * 0.2;
      return [mix(g, base[0] * k, m), mix(g * 0.97, base[1] * k, m), mix(g * 0.9, base[2] * k, m), m * (0.8 + t * 0.2) + n[i] * 0.25, mix(0.98, 0.78 + t * 0.12, m)];
    }); });
  const road = once(() => { const n = noiseField(S, 64, 3), n2 = noiseField(S, 3, 4), n3 = noiseField(S, 5, 5);
    return surface(S, 1.5, aniso, (x, y, i) => {
      const crack = Math.abs(n3[i] - 0.5) < 0.0035 && n2[i] > 0.5 ? 1 : 0, patch = n2[i] > 0.62 ? 0.03 : 0, stone = R();
      const c = 0.33 + (n[i] - 0.5) * 0.14 + (n2[i] - 0.5) * 0.09 - patch - crack * 0.12 + (stone > 0.97 ? 0.13 : 0);
      return [c, c * 1.005, c * 1.03, n[i] * 0.8 + (stone > 0.97 ? 0.3 : 0) - crack * 1.2, 0.84 - patch * 3 + (n[i] - 0.5) * 0.15];
    }); });
  const pavers = once(() => { const n = noiseField(S, 12, 5), n2 = noiseField(S, 3, 3), tones = Array.from({ length: 64 }, () => R());
    return surface(S, 6, aniso, (x, y, i) => {
      const u = x % 128, v = y % 128, e = Math.min(u, 128 - u, v, 128 - v), m = step01(1, 3, e), t = tones[(Math.floor(x / 128) + Math.floor(y / 128) * 4) % 64];
      const gum = n[i] > 0.76 ? 0.1 : 0, c = (0.66 + t * 0.07 + (n[i] - 0.5) * 0.14 + (n2[i] - 0.5) * 0.14 - gum) * mix(0.55, 1, m);
      return [c, c * 0.975, c * 0.93, m + n[i] * 0.2, 0.88];
    }); });
  const lawn = once(() => { const n = noiseField(S, 6, 5), n2 = noiseField(S, 48, 3);
    return surface(S, 8, aniso, (x, y, i) => {
      const b = R(), d = n[i], dry = step01(0.55, 0.75, d);
      const v = 0.72 + (n2[i] - 0.5) * 0.6 + (b - 0.5) * 0.3;
      return [mix(0.43, 0.6, dry) * v, mix(0.55, 0.57, dry) * v, mix(0.23, 0.31, dry) * v, n2[i] + b * 0.4, 0.95];
    }); });
  const beach = once(() => { const n = noiseField(S, 5, 5), n2 = noiseField(S, 40, 3);
    return surface(S, 5, aniso, (x, y, i) => {
      const w = Math.sin((y / S * 14 + n[i] * 2.4) * Math.PI * 2) * 0.5 + 0.5, g = R(), c = 0.86 + (n[i] - 0.5) * 0.13 + (g - 0.5) * 0.09 + w * 0.03;
      return [c, c * 0.885, c * 0.7, w * 0.35 + n2[i] * 0.7 + g * 0.15, 0.95];
    }); });
  const tiles = (a, b, grid) => once(() => { const n = noiseField(S, 5, 5), cell = S / grid;
    return surface(S, 4, aniso, (x, y, i) => {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), u = x % cell, v = y % cell, e = Math.min(u, cell - u, v, cell - v), m = step01(0.8, 2, e), p = (cx + cy) % 2 ? a : b;
      const vein = Math.abs(n[i] - 0.5) < 0.012 ? 0.06 : 0, k = (1 + (n[i] - 0.5) * 0.12 - vein) * mix(0.6, 1, m);
      return [p[0] * k, p[1] * k, p[2] * k, m, mix(0.9, 0.22 + (n[i] - 0.5) * 0.2, m)];
    }); });
  const parquet = once(() => { const n = noiseField(S, 4, 5), g = noiseField(S, 32, 3), tones = Array.from({ length: 128 }, () => R());
    return surface(S, 3, aniso, (x, y, i) => {
      const row = Math.floor(y / 32), ox = (x + row * 87) % S, col = Math.floor(ox / 256), t = tones[(row * 7 + col * 3) % 128], e = Math.min(y % 32, 32 - y % 32, ox % 256, 256 - ox % 256);
      const gr = Math.sin((y + g[i] * 26 + t * 90) * 0.7) * 0.05, k = (0.8 + t * 0.32 + gr + (n[i] - 0.5) * 0.12) * (e < 1 ? 0.45 : 1);
      return [0.56 * k, 0.37 * k, 0.22 * k, (e < 1 ? 0 : 0.8) + gr, 0.42 + t * 0.12];
    }); });
  const carpet = once(() => { const n = noiseField(S, 64, 2); return surface(S, 3, aniso, (x, y, i) => { const v = 0.8 + (n[i] - 0.5) * 0.3 + (R() - 0.5) * 0.12; return [v, v, v, n[i], 1]; }); });
  const rooftop = once(() => { const n = noiseField(S, 32, 4), n2 = noiseField(S, 3, 4);
    return surface(S, 4, aniso, (x, y, i) => { const seam = y % 256 < 3 ? 1 : 0, c = 0.5 + (n[i] - 0.5) * 0.18 + (n2[i] - 0.5) * 0.28 - seam * 0.12; return [c, c * 0.98, c * 0.94, n[i] + seam * 0.8, 0.92 - (n2[i] > 0.66 ? 0.35 : 0)]; }); });
  const corrugated = once(() => { const n = noiseField(S, 6, 5);
    return surface(S, 9, aniso, (x, y, i) => {
      const w = Math.cos(x / S * Math.PI * 2 * 16) * 0.5 + 0.5, lap = y % 256 < 3 ? 1 : 0, rust = step01(0.66, 0.9, n[i] + lap * 0.08) * 0.8, v = 0.82 + w * 0.12 - lap * 0.25;
      return [mix(v, 0.4, rust), mix(v, 0.22, rust), mix(v, 0.12, rust), w * 0.9 - lap * 0.4, mix(0.5, 0.95, rust)];
    }); });
  const clay = once(() => { const n = noiseField(S, 8, 4), tones = Array.from({ length: 256 }, () => R());
    return surface(S, 8, aniso, (x, y, i) => {
      const cx = Math.floor(x / 32), cy = Math.floor(y / 64), u = (x % 32) / 32, v = (y % 64) / 64, w = Math.sin(u * Math.PI), t = tones[(cx * 5 + cy * 31) % 256];
      const k = (0.72 + t * 0.35 + (n[i] - 0.5) * 0.3) * (0.45 + 0.55 * w) * (v < 0.08 ? 0.55 : 1);
      return [0.78 * k, 0.37 * k, 0.22 * k, w + (1 - v) * 0.35, 0.85];
    }); });
  const planks = once(() => { const n = noiseField(S, 5, 5), g = noiseField(S, 32, 3), tones = Array.from({ length: 64 }, () => R());
    return surface(S, 6, aniso, (x, y, i) => {
      const p = Math.floor(y / 64), t = tones[p], e = Math.min(y % 64, 64 - y % 64), gr = Math.sin((y + g[i] * 34 + t * 77) * 0.55) * 0.06, nail = Math.hypot(x % 256 - 14, y % 64 - 32) < 3 ? 1 : 0;
      const k = (0.72 + t * 0.25 + gr + (n[i] - 0.5) * 0.25) * (e < 2 ? 0.3 : 1) * (nail ? 0.5 : 1);
      return [0.62 * k, 0.53 * k, 0.43 * k, (e < 2 ? 0 : 1) + gr * 2, 0.88];
    }); });
  // Leaves are drawn, not computed: a palm frond and a clump of foliage, both cut out with alpha.
  const cut = (draw, o) => { const c = canvas(512); draw(c.getContext('2d'), 512); const t = tex(c, true, aniso); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7, ...o }); };
  const sway = (m, amt) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSway = wetTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 swp = (modelMatrix * vec4(position, 1.0)).xyz;
transformed += vec3(sin(uSway * 1.3 + swp.x * 0.35 + swp.z * 0.2), sin(uSway * 2.1 + swp.x) * 0.35, cos(uSway * 1.1 + swp.z * 0.3)) * ${amt.toFixed(3)} * smoothstep(0.0, 1.0, uv.y);`);
    };
    m.customProgramCacheKey = () => 'sway' + amt;
    return m;
  };
  const frond = () => sway(cut((g, s) => {
    g.lineCap = 'round';
    for (let i = 0; i < 50; i++) {
      const t = i / 50, y = s - 10 - t * (s - 34), len = s * 0.46 * Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI) ** 0.55 * (1 - t * 0.35);
      for (const d of [-1, 1]) {
        g.strokeStyle = `hsl(${76 + R() * 26},${36 + R() * 16}%,${30 + R() * 20}%)`; g.lineWidth = 6 - t * 2.6;
        g.beginPath(); g.moveTo(s / 2, y); g.quadraticCurveTo(s / 2 + d * len * 0.5, y - 34, s / 2 + d * len, y - 40 + R() * 26); g.stroke();
      }
    }
    g.strokeStyle = '#8b8a4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(s / 2, s); g.lineTo(s / 2, 26); g.stroke();
  }), 0.16);
  const leaves = (h0, h1, l0, l1) => () => sway(cut((g, s) => {
    g.strokeStyle = '#4c3b28'; g.lineWidth = 4;
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + R(); g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 + Math.cos(a) * s * 0.4, s / 2 + Math.sin(a) * s * 0.4); g.stroke(); }
    for (let i = 0; i < 250; i++) {
      const a = R() * 6.283, d = Math.pow(R(), 0.6) * s * 0.45, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, r = 13 + R() * 13;
      g.save(); g.translate(x, y); g.rotate(R() * 6.283);
      g.fillStyle = `hsl(${h0 + R() * (h1 - h0)},${34 + R() * 22}%,${l0 + R() * (l1 - l0)}%)`;
      g.beginPath(); g.ellipse(0, 0, r, r * 0.42, 0, 0, 7); g.fill(); g.restore();
    }
  }), 0.05);
  const blades = () => sway(cut((g, s) => {
    for (let i = 0; i < 120; i++) {
      const x = 20 + R() * (s - 40), h = s * (0.35 + R() * 0.6), b = (R() - 0.5) * 130;
      g.strokeStyle = `hsl(${62 + R() * 34},${34 + R() * 20}%,${38 + R() * 26}%)`; g.lineWidth = 4 + R() * 6;
      g.beginPath(); g.moveTo(x, s); g.quadraticCurveTo(x, s - h * 0.6, x + b, s - h); g.stroke();
    }
  }), 0.1);

  // One tier of a pine: drooping boughs with needles, and snow lying along the top of them.
  const pine = (snow) => () => { const m = cut((g, s) => {
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x = (i + R() * 0.7) * s / 34, len = s * (0.72 + R() * 0.26), sag = (R() - 0.5) * 40, l = 13 + R() * 13;
      for (let k = 0; k < 40; k++) { const t = k / 40, y = t * len, n = 10 + 26 * Math.sin(Math.min(1, t + 0.12) * Math.PI) ** 0.6;
        for (const d of [-1, 1]) for (const o of [-s, 0, s]) { g.strokeStyle = `hsl(${128 + R() * 28},${22 + R() * 16}%,${l + R() * 9}%)`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x + o + sag * t, y); g.lineTo(x + o + sag * t + d * n, y + 16 + R() * 14); g.stroke(); } }
      if (snow) for (let k = 0; k < 15; k++) { const t = 0.08 + k / 17; if (R() < 0.3) continue; g.fillStyle = `rgba(${226 + R() * 20},${234 + R() * 14},244,0.95)`; g.beginPath(); g.ellipse(x + sag * t + (R() - 0.5) * 8, t * len, 7 + R() * 9, 9 + R() * 12, 0, 0, 7); g.fill(); }
    }
  }, { roughness: 0.9 }); m.map.wrapS = THREE.RepeatWrapping; return m; };

  const wall = (maps, color, w = { stain: 0.2, grime: 0.5 }) => () => weather(std(maps(), { color }), w);
  const floorM = (maps, color, w) => () => { const m = std(maps(), { color }); wetGround(m); return weather(m, w); };
  const plain = (color, rough, metal = 0, o = {}) => () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
  const neon = (color, ei = 2.6) => ({ make: plain(color, 0.4, 0, { emissive: color, emissiveIntensity: ei }), surf: 'metal' });
  const inside = (m, k = 0.16) => { m.emissive = m.color.clone().multiply(new THREE.Color(1, 0.86, 0.68)); m.emissiveMap = m.map; m.emissiveIntensity = m.userData.inside = k; return m; };
  const D = {};
  for (const [k, c] of Object.entries({ white: 0xf4f0e6, cream: 0xf0ddb4, peach: 0xf2b793, pink: 0xeea3ab, aqua: 0x93d3cd, mint: 0xb0dcb8, sky: 0x9fc8e2, lemon: 0xf4df8e, coral: 0xe5836a, sand: 0xd8bd92, grey: 0xa7a8a8, rust: 0xb4684a, navy: 0x3d4f6b, olive: 0x86855d })) D['st_' + k] = { make: wall(stucco, c), ts: 3.2, surf: 'dust' };
  Object.assign(D, {
    k_conc: { make: wall(concrete, 0xffffff), ts: 4, surf: 'dust' }, k_conc_dark: { make: wall(concrete, 0x8d9197), ts: 4, surf: 'dust' }, k_conc_warm: { make: wall(concrete, 0xf5dcbc), ts: 4, surf: 'dust' },
    k_brick: { make: wall(bricks([0.62, 0.27, 0.19], 0.4), 0xffffff), ts: 2, surf: 'dust' }, k_brick_tan: { make: wall(bricks([0.77, 0.6, 0.43], 0.28), 0xffffff), ts: 2, surf: 'dust' }, k_brick_dark: { make: wall(bricks([0.33, 0.22, 0.2], 0.4), 0xffffff), ts: 2, surf: 'dust' },
    k_road: { make: floorM(road, 0xffffff, { stain: 0.34 }), ts: 3.4, surf: 'dust' }, k_pave: { make: floorM(pavers, 0xffffff, { stain: 0.16 }), ts: 5, surf: 'dust' }, k_pave_pink: { make: floorM(pavers, 0xf0c2ae, { stain: 0.16 }), ts: 5, surf: 'dust' },
    k_lawn: { make: floorM(lawn, 0xffffff, { stain: 0.34 }), ts: 4, surf: 'dust' }, k_beach: { make: wall(beach, 0xffffff, { stain: 0.12 }), ts: 7, surf: 'sand' }, k_mud: { make: wall(beach, 0x6e5a42, { stain: 0.34 }), ts: 7, surf: 'sand' },
    k_marble: { make: () => inside(std(tiles([0.92, 0.9, 0.86], [0.86, 0.83, 0.78], 4)())), ts: 4, surf: 'dust' }, k_check: { make: () => inside(std(tiles([0.12, 0.13, 0.14], [0.9, 0.89, 0.85], 8)())), ts: 4, surf: 'dust' }, k_pool: { make: () => std(tiles([0.35, 0.78, 0.85], [0.3, 0.7, 0.8], 16)()), ts: 4, surf: 'dust' },
    k_parquet: { make: () => inside(std(parquet())), ts: 3, surf: 'wood' }, k_roof: { make: wall(rooftop, 0xffffff, { stain: 0.3 }), ts: 5, surf: 'dust' }, k_clay: { make: () => std(clay()), ts: 2.6, surf: 'dust' }, k_plank: { make: wall(planks, 0xffffff, { stain: 0.25 }), ts: 2.6, surf: 'wood' }, k_plank_white: { make: wall(planks, 0xffffff, { stain: 0.12 }), ts: 2.6, surf: 'wood' },
    k_carpet_red: { make: () => inside(std(carpet(), { color: 0x7c2f33 })), ts: 2, surf: 'wood' }, k_carpet_blue: { make: () => inside(std(carpet(), { color: 0x35506e })), ts: 2, surf: 'wood' }, k_carpet_grey: { make: () => inside(std(carpet(), { color: 0x6d7075 })), ts: 2, surf: 'wood' },
    k_tin: { make: () => weather(std(corrugated(), { metalness: 0.45 }), { stain: 0.25, grime: 0.4 }), ts: 3, surf: 'metal' }, k_tin_blue: { make: () => weather(std(corrugated(), { color: 0x5b86a8, metalness: 0.3 }), { stain: 0.25, grime: 0.4 }), ts: 3, surf: 'metal' }, k_tin_red: { make: () => weather(std(corrugated(), { color: 0xb04a3a, metalness: 0.3 }), { stain: 0.25, grime: 0.4 }), ts: 3, surf: 'metal' },
    k_wall: { make: () => inside(std(stucco(), { color: 0xece5d8 })), ts: 4, surf: 'dust' }, k_ceil: { make: () => inside(new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.95 })), surf: 'dust' },
    k_white: { make: plain(0xf3f1ec, 0.45), surf: 'dust' }, k_black: { make: plain(0x17181a, 0.45), surf: 'metal' }, k_dkmetal: { make: plain(0x33373b, 0.42, 0.7), surf: 'metal' }, k_alu: { make: plain(0xb9bfc4, 0.32, 0.9), surf: 'metal' }, k_brass: { make: plain(0xc79a4b, 0.28, 0.9), surf: 'metal' },
    k_fabric: { make: () => inside(std(carpet(), { color: 0xcfc7b8 })), ts: 1, surf: 'wood' }, k_fabric_teal: { make: () => inside(std(carpet(), { color: 0x2f7f80 })), ts: 1, surf: 'wood' }, k_fabric_red: { make: () => inside(std(carpet(), { color: 0xb5443a })), ts: 1, surf: 'wood' }, k_fabric_yellow: { make: () => inside(std(carpet(), { color: 0xe0a63a })), ts: 1, surf: 'wood' },
    k_walnut: { make: () => inside(std(parquet(), { color: 0x9a7762 })), ts: 1.5, surf: 'wood' }, k_line: { make: plain(0xe9e7df, 0.75), surf: 'dust' }, k_line_y: { make: plain(0xe2ae33, 0.75), surf: 'dust' }, k_red: { make: plain(0xc23a2e, 0.4), surf: 'metal' }, k_green: { make: plain(0x2f6b4a, 0.5), surf: 'metal' },
    k_glow: { make: () => { const c = canvas(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,0.75)'); gr.addColorStop(0.35, 'rgba(255,196,120,0.3)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      return new THREE.MeshBasicMaterial({ map: tex(c, true, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); } },
    k_glass: { make: plain(0x9cc4cc, 0.04, 0.55, { transparent: true, opacity: 0.3, envMapIntensity: 2.4, depthWrite: false }), surf: 'metal' },
    k_curtain: { make: plain(0x35566a, 0.05, 0.92, { envMapIntensity: 2.1 }), surf: 'metal' }, k_curtain_gold: { make: plain(0x8a6c42, 0.08, 0.95, { envMapIntensity: 2 }), surf: 'metal' },
    k_light: neon(0xffe9c4, 3), k_far: neon(0xffd3a0, 0.85), k_lit: neon(0xffc888, 1.3), k_screen: neon(0x6fb6ff, 1.6), n_pink: neon(0xff3f9e), n_cyan: neon(0x2fe6ff), n_orange: neon(0xff7a1f), n_green: neon(0x46ff8a, 2.2), n_purple: neon(0xa04cff, 3.4), n_white: neon(0xfff2dc, 2.4), n_red: neon(0xff2a2a),
    k_palmbark: { make: () => std(planks(), { color: 0xb29a7c }), ts: 1, surf: 'wood' }, k_bark: { make: () => std(planks(), { color: 0x7d6650 }), ts: 1, surf: 'wood' },
    k_frond: { make: frond, surf: 'wood' }, k_leaf: { make: leaves(74, 106, 28, 48), surf: 'wood' }, k_leaf_dark: { make: leaves(86, 124, 20, 38), surf: 'wood' }, k_bloom: { make: leaves(316, 340, 48, 74), surf: 'wood' }, k_grass: { make: blades, surf: 'wood' }, k_pine: { make: pine(true), surf: 'wood' },
  });
  // Layered desert rock: bands of colour that wander up and down, with cracks and rubble between them.
  const strata = once(() => { const n = noiseField(S, 5, 5), n2 = noiseField(S, 24, 4), n3 = noiseField(S, 9, 4), T = [[0.66, 0.42, 0.31], [0.74, 0.53, 0.39], [0.58, 0.35, 0.26], [0.8, 0.64, 0.49], [0.63, 0.4, 0.3], [0.7, 0.47, 0.35], [0.54, 0.33, 0.25], [0.76, 0.57, 0.43]];
    return surface(S, 9, aniso, (x, y, i) => {
      const h = (y / S * 8 + (n[i] - 0.5) * 1.1 + 8) % 8, b = Math.floor(h), f = h - b, A = T[b], B = T[(b + 1) % 8], t = step01(0.8, 1, f), ledge = f < 0.1 ? 1 : 0, crack = Math.abs(n3[i] - 0.5) < 0.01 ? 1 : 0;
      const k = (0.92 + (n2[i] - 0.5) * 0.5) * (1 - ledge * 0.3 - crack * 0.25);
      return [mix(A[0], B[0], t) * k, mix(A[1], B[1], t) * k, mix(A[2], B[2], t) * k, n2[i] * 0.9 + (b % 2) * 0.35 - ledge * 0.6 - crack * 0.8, 0.95];
    }); });
  // The older maps use these names; they get the same surfaces as the new ones.
  const cont = (c) => ({ make: () => weather(std(corrugated(), { color: c, metalness: 0.3 }), { stain: 0.25, grime: 0.3 }), ts: 3, surf: 'metal' });
  Object.assign(D, {
    rock: { make: () => weather(std(strata()), { stain: 0.3 }), ts: 22, surf: 'sand' }, rock_red: { make: () => weather(std(strata(), { color: 0xf0d2c4 }), { stain: 0.3 }), ts: 22, surf: 'sand' }, rock_tan: { make: () => weather(std(strata(), { color: 0xfff0d8 }), { stain: 0.3 }), ts: 22, surf: 'sand' },
    concrete: { make: floorM(concrete, 0xd2cfc9, { stain: 0.3 }), ts: 5, surf: 'dust' }, asphalt: { make: wall(road, 0xc8c8cc, { stain: 0.34 }), ts: 3.4, surf: 'dust' }, asphalt_wet: { make: floorM(road, 0x9a9a9f, { stain: 0.34 }), ts: 3.4, surf: 'dust' },
    plaster: { make: wall(stucco, 0xd6c3a6, { stain: 0.3, grime: 0.5 }), ts: 3.4, surf: 'sand' }, brick: { make: wall(bricks([0.52, 0.31, 0.25], 0.36), 0xffffff), ts: 2, surf: 'dust' }, sidewalk: { ...D.k_pave }, roof: { ...D.k_roof }, grass: { ...D.k_lawn },
    sand: { make: floorM(beach, 0xd9c6ae, { stain: 0.24 }), ts: 7, surf: 'sand' }, wood: { make: wall(planks, 0xf0dcc4, { stain: 0.25 }), ts: 2.6, surf: 'wood' }, woodfloor: { make: () => inside(std(parquet(), { color: 0xc9beb4 }), 0.05), ts: 3, surf: 'wood' },
    drywall: { make: () => inside(std(stucco(), { color: 0xe2dacb }), 0.08), ts: 4, surf: 'dust' }, shingle: { make: () => weather(std(clay(), { color: 0x8a8078 }), { stain: 0.3 }), ts: 3.4, surf: 'wood' },
    cont_red: cont(0xa8382b), cont_blue: cont(0x34609c), cont_green: cont(0x3f7a4e), cont_orange: cont(0xcf7128), cont_gray: cont(0x83888c), cont_white: cont(0xd6d2c7), bark: { ...D.k_bark },
  });
  return D;
}

/* ------------------------------- cars ------------------------------- */

// Side profiles, nose at +a (metres along the car, metres up). body: lower shell; cabin: glasshouse.
// tune: top speed m/s, reverse, acceleration, braking, turn rate, grip.
const CARS = {
  sports: { name: 'COUPE', w: 1.94, r: 0.35, ax: [1.36, -1.3], half: 2.24, tune: [46, 11, 15, 27, 1.7, 5.2],
    body: [[-2.2, 0.36], [-2.24, 0.7], [-2.12, 0.92], [-1.5, 0.97], [0.55, 0.88], [1.5, 0.76], [2.1, 0.6], [2.24, 0.46], [2.18, 0.26], [-2.05, 0.24]],
    cabin: [[-1.72, 0.92], [-0.62, 1.24], [0.02, 1.25], [0.98, 0.84]], posts: [-0.52] },
  sedan: { name: 'SEDAN', w: 1.86, r: 0.34, ax: [1.42, -1.4], half: 2.4, tune: [37, 10, 11, 23, 1.65, 5],
    body: [[-2.36, 0.4], [-2.4, 0.76], [-2.32, 0.98], [-1.5, 1.02], [0.9, 0.98], [1.9, 0.88], [2.32, 0.74], [2.4, 0.52], [2.34, 0.28], [-2.24, 0.27]],
    cabin: [[-1.86, 0.98], [-1.14, 1.42], [0.18, 1.46], [1.12, 0.96]], posts: [-0.42] },
  suv: { name: 'SUV', w: 2.02, r: 0.41, ax: [1.5, -1.45], half: 2.42, tune: [35, 10, 10, 22, 1.55, 4.8],
    body: [[-2.36, 0.5], [-2.42, 0.86], [-2.38, 1.12], [-1.5, 1.14], [1.0, 1.12], [2.08, 1.04], [2.36, 0.9], [2.42, 0.6], [2.32, 0.4], [-2.26, 0.4]],
    cabin: [[-2.3, 1.1], [-2.06, 1.76], [0.42, 1.8], [1.18, 1.1]], posts: [-1.15, -0.2] },
  pickup: { name: 'PICKUP', w: 2.02, r: 0.43, ax: [1.72, -1.62], half: 2.75, tune: [34, 10, 10, 22, 1.45, 4.6],
    body: [[-2.72, 0.52], [-2.74, 1.14], [-0.62, 1.14], [1.18, 1.12], [2.4, 1.04], [2.7, 0.9], [2.74, 0.62], [2.64, 0.42], [-2.6, 0.44]],
    cabin: [[-0.72, 1.1], [-0.6, 1.76], [0.62, 1.8], [1.36, 1.1]], posts: [-0.02], bed: true },
  van: { name: 'CAMPER VAN', w: 1.98, r: 0.37, ax: [1.5, -1.42], half: 2.4, tune: [29, 9, 8, 20, 1.45, 4.6],
    body: [[-2.36, 0.42], [-2.4, 1.02], [2.24, 1.02], [2.36, 0.72], [2.3, 0.3], [-2.26, 0.3]],
    cabin: [[-2.36, 1.0], [-2.22, 1.9], [1.58, 1.94], [2.2, 1.0]], posts: [-1.05, 0.15, 1.0] },
};
export const CAR_COLORS = { red: 0xb3161b, white: 0xe9e9e4, black: 0x101215, silver: 0x9ea4a9, blue: 0x1d4f9a, teal: 0x1c8f8c, yellow: 0xe8b01c, orange: 0xd95a16, pink: 0xe07a9c, green: 0x245a3c, cream: 0xe6d8b4, purple: 0x53307e };
const paintCache = {}, carCache = {};
let carMats = null;
const paintMat = (c) => (paintCache[c] ||= new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.45, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 1.35 }));
function carGeos(kind) {
  if (carCache[kind]) return carCache[kind];
  const C = CARS[kind], hw = C.w / 2, paint = [], glass = [], trim = [];
  const col = (g, c) => {
    const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n;
  };
  const box = (w, h, l, x, y, a, c, rx = 0) => trim.push(col(new THREE.BoxGeometry(w, h, l).rotateX(rx).translate(x, y, -a), c));
  // Profiles are drawn as (a, y) and extruded across the width; then turned so the nose points down -z.
  const extrude = (shape, width, bevel, segs = 3) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segs, curveSegments: 14, steps: 1 });
    return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(Math.PI / 2);
  };
  // Pull the ends in (plan curve) and lean the glass inward (tumblehome).
  const belt = C.cabin[0][1], roofY = Math.max(...C.cabin.map((p) => p[1]));
  const bend = (g, cab) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.abs(p.getZ(i)) / C.half, y = p.getY(i);
      let k = 1 - 0.13 * Math.pow(a, 5);
      if (cab) k *= 1 - 0.17 * sat((y - belt) / (roofY - belt)); else k *= 1 - 0.05 * sat((0.55 - y) / 0.35);
      p.setX(i, p.getX(i) * k);
    }
    g.deleteAttribute('uv');
    return toCreasedNormals(g, 0.6);
  };
  // Lower shell: the profile with real wheel arches cut out of the sill.
  const sh = new THREE.Shape(), B = C.body, low = B[B.length - 1], lowN = B[B.length - 2], arch = C.r + 0.075;
  sh.moveTo(...low);
  for (const p of B.slice(0, -1)) sh.lineTo(...p);
  for (const a of C.ax) {   // front arch first, then rear, along the sill back to the tail
    const y = low[1] + (lowN[1] - low[1]) * (a - low[0]) / (lowN[0] - low[0]), h = Math.asin(sat((C.r - y) / arch));
    sh.lineTo(a + Math.cos(h) * arch, y);
    sh.absarc(a, C.r, arch, -h, Math.PI + h, false);
  }
  sh.closePath();
  paint.push(bend(extrude(sh, C.w, 0.13, 4), false));
  // Glasshouse: dark tinted glass inside a painted frame with the side windows cut through.
  const poly = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath(); return s; };
  glass.push(bend(extrude(poly(C.cabin.map(([a, y]) => [a * 0.985, y - 0.02])), C.w - 0.1, 0.05, 2), true));
  const [c0, c1, c2, c3] = C.cabin, frame = poly([[c0[0] - 0.03, c0[1] - 0.04], [c1[0] - 0.02, c1[1] + 0.02], [c2[0] + 0.02, c2[1] + 0.02], [c3[0] + 0.03, c3[1] - 0.04]]);
  const lineAt = (p, q, y) => p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), y0 = belt + 0.05, y1 = roofY - 0.1;
  const lo0 = lineAt(c0, c1, y0) + 0.16, hi0 = lineAt(c0, c1, y1) + 0.14, lo1 = lineAt(c3, c2, y0) - 0.1, hi1 = lineAt(c3, c2, y1) - 0.09;
  const cuts = [null, ...C.posts, null];
  for (let i = 0; i < cuts.length - 1; i++) {
    const L0 = i ? cuts[i] + 0.045 : lo0, L1 = i ? cuts[i] + 0.045 : hi0, H0 = cuts[i + 1] != null ? cuts[i + 1] - 0.045 : lo1, H1 = cuts[i + 1] != null ? cuts[i + 1] - 0.045 : hi1;
    if (H0 - L0 < 0.12) continue;
    const h = new THREE.Path(); h.moveTo(L0, y0); h.lineTo(H0, y0); h.lineTo(Math.max(H1, L1 + 0.02), y1); h.lineTo(L1, y1); h.closePath(); frame.holes.push(h);
  }
  // Only the outer 6 cm on each side is frame, so the windscreen and rear window stay glass.
  for (const s of [-1, 1]) { const f = extrude(frame, 0.06, 0.012, 1).translate(s * (hw - 0.055), 0, 0); paint.push(bend(f, true)); }
  // Roof skin.
  const roofLen = c2[0] - c1[0], roofW = C.w * 0.83 - 0.06;
  paint.push(toCreasedNormals(new THREE.BoxGeometry(roofW, 0.05, roofLen + 0.1, 4, 1, 4).deleteAttribute('uv').translate(0, (c1[1] + c2[1]) / 2 + 0.005, -(c1[0] + c2[0]) / 2), 0.6));
  // Underbody, dark arches, seats seen through the glass.
  box(C.w - 0.3, 0.18, C.half * 2 - 0.5, 0, low[1] + 0.07, 0, 0x101112);
  for (const a of C.ax) box(C.w - 0.5, arch * 1.5, arch * 1.9, 0, C.r + 0.04, a, 0x0b0b0c);
  const front = C.half, dk = 0x131416, chrome = 0xb8bec4, fY = B[B.length - 3][1], tailY = B[1][1];
  // Nose: grille, splitter, lights; tail: lamps, plate, diffuser, exhausts. Nose tapers in, so lamps sit inboard.
  const noseX = hw * 0.87;
  box(C.w * 0.5, 0.15, 0.06, 0, fY - 0.06, front + 0.005, dk); box(C.w * 0.52, 0.02, 0.07, 0, fY + 0.02, front + 0.006, chrome); box(C.w * 0.8, 0.07, 0.16, 0, low[1] + 0.06, front - 0.04, dk);
  box(0.5, 0.12, 0.03, 0, tailY - 0.13, -front - 0.005, 0xe8e6da); box(C.w * 0.78, 0.13, 0.12, 0, low[1] + 0.09, -front + 0.02, dk);
  for (const s of [-1, 1]) {
    box(0.4, 0.1, 0.16, s * (noseX - 0.19), fY + 0.12, front - 0.09, 0xfff6dc); box(0.44, 0.13, 0.12, s * (noseX - 0.19), fY + 0.12, front - 0.1, dk);
    box(0.42, 0.1, 0.05, s * (noseX - 0.2), tailY + 0.05, -front + 0.0, 0xd01414); box(0.1, 0.05, 0.1, s * hw * 0.55, low[1] + 0.05, -front - 0.01, chrome);
    // Mirrors, handles, door seams, sill trim.
    box(0.2, 0.13, 0.1, s * (hw + 0.04), belt + 0.1, c3[0] - 0.32, dk); box(0.02, 0.012, C.ax[0] - C.ax[1] - arch * 2, s * (hw - 0.001), low[1] + 0.12, (C.ax[0] + C.ax[1]) / 2, dk);
    for (const p of C.posts.slice(-2)) { box(0.012, belt - low[1] - 0.2, 0.012, s * hw, (belt + low[1]) / 2 + 0.06, p, dk); box(0.02, 0.025, 0.16, s * (hw + 0.004), belt - 0.1, p + 0.16, chrome); }
    box(0.012, belt - low[1] - 0.24, 0.012, s * hw, (belt + low[1]) / 2 + 0.06, Math.min(c3[0] - 0.22, C.ax[0] - arch - 0.06), dk);
  }
  const tall = low[1] > 0.29, bum = tall ? 0x1b1c1e : null;
  if (bum) { // plastic bumpers and arch cladding on the tall ones
    box(C.w * 0.9, 0.2, 0.16, 0, low[1] + 0.1, front - 0.02, bum); box(C.w * 0.9, 0.2, 0.16, 0, low[1] + 0.12, -front + 0.02, bum);
    for (const s of [-1, 1]) box(0.05, 0.12, C.ax[0] - C.ax[1] - arch * 2, s * (hw - 0.01), low[1] + 0.06, (C.ax[0] + C.ax[1]) / 2, bum);
  }
  for (const s of [-1, 1]) {
    for (const a of C.ax) trim.push(col(new THREE.TorusGeometry(arch + 0.005, 0.022, 5, 18, Math.PI).rotateY(Math.PI / 2).translate(s * (hw - 0.02), C.r, -a), bum ?? 0x0d0d0e)); // arch lips
    box(0.05, 0.16, 0.3, s * (hw * 0.93), tailY + 0.03, -front + 0.2, 0xb01212); box(0.05, 0.1, 0.26, s * (hw * 0.93), fY + 0.13, front - 0.28, 0xffd9a0);  // lamps wrap round the corners
    box(0.12, 0.09, 0.03, s * noseX * 0.72, low[1] + 0.2, front + 0.02, 0xfff1cf);
    if (kind === 'suv' || kind === 'van') { box(0.04, 0.04, (c2[0] - c1[0]) * 0.92, s * hw * 0.66, roofY + 0.07, (c1[0] + c2[0]) / 2, 0x8d9397); for (const k of [0.1, 0.9]) box(0.04, 0.07, 0.06, s * hw * 0.66, roofY + 0.03, c1[0] + (c2[0] - c1[0]) * k, 0x8d9397); }
    box(0.02, 0.02, 0.5, s * 0.3, belt + 0.075, c3[0] - 0.05, dk);
  }
  for (let i = -3; i <= 3; i++) box(0.02, 0.13, 0.03, i * C.w * 0.066, fY - 0.05, front + 0.035, 0x5b6064);
  box(0.46, 0.11, 0.02, 0, low[1] + 0.17, front + 0.06, 0xe8e6da);
  box(C.w * 0.72, 0.012, 0.02, 0, belt - 0.02, C.half * 0.98 - 0.6, dk);
  if (kind === 'sports') { box(C.w * 0.82, 0.035, 0.26, 0, B[2][1] + 0.16, -front + 0.24, dk); for (const s of [-1, 1]) box(0.04, 0.17, 0.14, s * 0.55, B[2][1] + 0.07, -front + 0.24, dk); for (const s of [-1, 1]) box(0.3, 0.02, 0.4, s * 0.42, 0.835, 1.05, dk); }
  if (kind === 'sedan') box(0.02, 0.1, 0.16, 0, roofY + 0.06, c1[0] + 0.12, dk);
  if (C.bed) { box(C.w - 0.24, 0.03, 1.9, 0, 1.15, -1.72, 0x17181a); }
  if (kind === 'van') { box(C.w + 0.012, 0.1, C.half * 1.8, 0, 0.92, -0.05, 0xf2efe6); }
  // Wheel: rounded tyre, five twin spokes, disc.
  const W = [], w = 0.24, tyre = new THREE.LatheGeometry([[C.r * 0.66, -w / 2], [C.r * 0.94, -w / 2], [C.r, -w * 0.32], [C.r, w * 0.32], [C.r * 0.94, w / 2], [C.r * 0.66, w / 2]].map((p) => new THREE.Vector2(...p)), 26).rotateZ(Math.PI / 2);
  W.push(col(tyre, 0x141414), col(new THREE.CylinderGeometry(C.r * 0.5, C.r * 0.5, 0.05, 18).rotateZ(Math.PI / 2), 0x55585b),
    col(new THREE.CylinderGeometry(C.r * 0.13, C.r * 0.13, w + 0.02, 10).rotateZ(Math.PI / 2), 0xb9bec3), col(new THREE.TorusGeometry(C.r * 0.68, 0.022, 6, 26).rotateY(Math.PI / 2).translate(w / 2 - 0.01, 0, 0), 0xb9bec3), col(new THREE.TorusGeometry(C.r * 0.68, 0.022, 6, 26).rotateY(Math.PI / 2).translate(-w / 2 + 0.01, 0, 0), 0xb9bec3));
  for (let i = 0; i < 5; i++) for (const o of [-0.09, 0.09]) W.push(col(new THREE.BoxGeometry(w - 0.03, C.r * 0.66, 0.035).translate(0, C.r * 0.35, 0).rotateX(i * Math.PI * 0.4 + o), 0xb9bec3));
  return (carCache[kind] = { paint: mergeGeometries(paint), glass: mergeGeometries(glass), trim: mergeGeometries(trim), wheel: mergeGeometries(W), h: roofY + 0.04 });
}
// Builds a car as the game drives it: a group with wheels that steer and spin. No collisions here.
export function makeAuto(kind, color) {
  const C = CARS[kind], G = carGeos(kind);
  carMats ||= { trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1216, roughness: 0.03, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.9 }) };
  const group = new THREE.Group(), add = (g, m, p = group) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData = { surf: 'metal', auto: true }; p.add(o); return o; };
  const body = add(G.paint, paintMat(CAR_COLORS[color] ?? color)); add(G.glass, carMats.glass); add(G.trim, carMats.trim);
  for (const o of group.children) if (o !== body) o.castShadow = false;
  const wheels = [];
  for (const a of C.ax) for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * (C.w / 2 - 0.13), C.r, -a);
    wheels.push({ pivot, w: add(G.wheel, carMats.trim, pivot), front: a > 0 }); wheels[wheels.length - 1].w.castShadow = false; group.add(pivot);
  }
  const [speed, back, accel, brake, turn, grip] = C.tune;
  return { kind: 'auto', auto: true, model: kind, name: C.name, group, body, wheels, r: C.r, dims: [C.w, G.h, C.half * 2], tune: { speed, back, accel, brake, turn, grip }, box: new THREE.Box3(),
    yaw: 0, tyaw: 0, pitch: 0, speed: 0, vy: 0, vel: new V3(), steer: 0, spin: 0, hitAt: new Map(), driver: null };
}

/* ----------------------------- the builder ----------------------------- */

export const KIT = {
  // Fence off a plan rectangle that scatter() must leave alone.
  keep(x0, z0, x1, z1) { (this.kept ||= []).push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); },
  isFree(x, z, m = 0) { return !(this.kept || []).some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m); },
  solidAt(x0, y0, z0, x1, y1, z1) { this.colliders.push(new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1))); },
  // Pretty but not solid.
  trim(x, y, z, w, h, d, m, shadow = true) { if (shadow && [w, h, d].sort((p, q) => p - q)[1] < 0.3) shadow = false; return this.box(x, y, z, w, h, d, m, { collide: false, ray: false, shadow }); },

  /* A building you can walk into and climb.
     x, z: centre. w (x) >= 10, d (z) >= 9. floors: storeys. The stairwell is always in the north-west corner
     and runs from the ground to a hut on the roof; the roof has a parapet and is yours to fight from.
     mat: wall material. style: 'deco' | 'med' | 'brick' | 'glass' | 'plain'. trim: trim material.
     door: 's' 'e' 'w' (any of them, e.g. 'se'). use: 'apart' | 'hotel' | 'office' | 'shop' | 'loft' | 'empty'.
     shop: true makes the ground floor a glazed shopfront. balcony: side letters. neon: neon material name.
     sign: text over the door. roof: 'ac' | 'pool' | 'garden' | 'helipad' | 'tank' (one or more, e.g. 'ac tank'). */
  block({ x, z, w, d, floors = 3, mat = 'st_white', style = 'plain', trim = 'k_white', door = 's', use = 'apart', shop = false, balcony = '', neon = null, sign = null, signColor = '#ffffff', roof = 'ac', floorMat = null, seed: sd = 1 }) {
    let q = sd * 7919 + 13; const r = () => ((q = (q * 16807) % 2147483647) - 1) / 2147483646;
    const F = FLOOR_H, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, H = floors * F, glassy = style === 'glass';
    const sx = x0 + T, sz = z0 + T, LW = 1.25, LAND = 1.35, RUN = 7 * 0.34, MID = 1.25, ex = sx + LAND + RUN + MID, ez = sz + LW * 2 + 0.1; // stairwell
    const zA = sz + LW / 2, zB = sz + LW * 1.5 + 0.05;
    this.keep(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
    // ---- Walls with openings: glass panes, sills, mullions; plaster lining inside ----
    const wall = (side, y0, y1, ops, lvl) => {
      const alongX = side === 'n' || side === 's', out = side === 'n' || side === 'w' ? -1 : 1;
      const fixed = side === 'n' ? z0 + T / 2 : side === 's' ? z1 - T / 2 : side === 'w' ? x0 + T / 2 : x1 - T / 2;
      const a0 = alongX ? x0 : z0 + T, a1 = alongX ? x1 : z1 - T;
      const put = (a, b, ya, yb, off, th, m, o, lod = 0) => { if (b - a < 0.02 || yb - ya < 0.02) return; this.lod = lod; const c = (a + b) / 2, f = fixed + off; alongX ? this.box(c, ya, f, b - a, yb - ya, th, m, o) : this.box(f, ya, c, th, yb - ya, b - a, m, o); this.lod = 0; };
      const soft = { collide: false, ray: false }, flat = { collide: false, ray: false, shadow: false };
      const seg = (a, b, ya, yb) => { put(a, b, ya, yb, 0, T, mat); if (b - a > 0.25 && yb - ya > 0.25) put(Math.max(a, a0 + (alongX ? T : 0)), Math.min(b, a1 - (alongX ? T : 0)), ya, yb, -out * (T / 2 + 0.012), 0.024, 'k_wall', flat, 1); };
      let cur = a0;
      for (const o of ops.sort((p, k) => p.c - k.c)) {
        const a = o.c - o.w / 2, b = o.c + o.w / 2;
        seg(cur, a, y0, y1); seg(a, b, y0, o.y0); seg(a, b, o.y1, y1); cur = b;
        const fr = glassy || o.shop ? 'k_dkmetal' : trim, ft = 0.07;
        put(a, a + ft, o.y0, o.y1, out * 0.02, T * 0.75, fr, soft); put(b - ft, b, o.y0, o.y1, out * 0.02, T * 0.75, fr, soft); put(a, b, o.y1 - ft, o.y1, out * 0.02, T * 0.75, fr, soft);
        if (o.door) { // an open doorway with the leaf swung back, a step light and a canopy
          put(a - 0.25, b + 0.25, o.y1 + 0.05, o.y1 + 0.17, out * 0.75, 1.5, glassy ? 'k_dkmetal' : trim, soft); put(a + 0.3, b - 0.3, o.y1 + 0.03, o.y1 + 0.055, out * 0.7, 0.18, 'k_light', flat);
          const c = b - 0.04, f = fixed - out * (T / 2 + (o.w / 2 - 0.1)); alongX ? this.trim(c, y0, f, 0.05, o.y1 - y0 - 0.1, o.w - 0.25, 'k_walnut') : this.trim(f, y0, c, o.w - 0.25, o.y1 - y0 - 0.1, 0.05, 'k_walnut');
          continue;
        }
        put(a, b, o.y0, o.y0 + ft, out * 0.02, T * 0.75, fr, soft);
        put(a + ft, b - ft, o.y0 + ft, o.y1 - ft, 0, 0.03, 'k_glass', flat);
        if (this.night && r() < 0.75) put(a + ft, b - ft, o.y0 + ft, o.y1 - ft, 0, 0.05, 'k_far', flat, 3);
        const n = Math.max(1, Math.round((o.w) / 1.1)); for (let i = 1; i < n; i++) put(a + o.w * i / n - 0.025, a + o.w * i / n + 0.025, o.y0, o.y1, 0, 0.07, fr, soft, 2);
        if (o.shop || glassy) continue;
        if (o.y1 - o.y0 > 1.2) put(a, b, (o.y0 + o.y1) / 2 - 0.02, (o.y0 + o.y1) / 2 + 0.02, 0, 0.06, fr, soft, 2);
        put(a - 0.1, b + 0.1, o.y0 - 0.1, o.y0, out * (T / 2 + 0.05), 0.2, trim, soft);
        if (style === 'deco') put(a - 0.35, b + 0.35, o.y1 + 0.08, o.y1 + 0.2, out * (T / 2 + 0.24), 0.52, trim, soft);
        if (style === 'brick') put(a - 0.12, b + 0.12, o.y1, o.y1 + 0.24, out * (T / 2 + 0.02), 0.08, 'k_conc_warm', soft);
        if (style === 'med') for (const s of [a - 0.27, b + 0.01]) put(s, s + 0.26, o.y0, o.y1, out * (T / 2 + 0.03), 0.05, 'k_green', soft);
        // Curtains or blinds behind some of the windows.
        if (lvl > 0 && r() < 0.6) { const cw = o.w * (0.16 + r() * 0.12), m = r() < 0.5 ? 'k_fabric' : 'k_white'; for (const s of [a, b - cw]) put(s, s + cw, o.y0 - 0.1, o.y1 + 0.1, -out * (T / 2 + 0.07), 0.05, m, flat, 1); }
      }
      seg(cur, a1, y0, y1);
    };
    const openings = (side, k) => {
      const alongX = side === 'n' || side === 's', a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, len = a1 - a0, y = k * F, ops = [];
      const from = side === 'n' ? ex + 0.4 : side === 'w' ? ez + 0.4 : a0 + 0.8, to = a1 - 0.8, room = to - from, doorC = k === 0 && door.includes(side) ? this.doorAt(side, x0, x1, z0, z1, ez) : null;
      if (doorC != null) ops.push({ c: doorC, w: 1.7, y0: y, y1: y + 2.4, door: true });
      const big = glassy || (shop && k === 0), span = big ? 3.0 : style === 'deco' ? 3.1 : 2.9, n = Math.max(0, Math.floor(room / span)), ww = big ? room / Math.max(1, n) - 0.35 : style === 'deco' ? 1.9 : 1.45;
      for (let i = 0; i < n; i++) {
        const c = from + room * (i + 0.5) / n;
        if (doorC != null && Math.abs(c - doorC) < ww / 2 + 1.05) continue;
        const bal = balcony.includes(side) && k > 0;
        ops.push({ c, w: ww, y0: y + (big ? 0.35 : bal ? 0.02 : 0.95), y1: y + (big ? 2.75 : 2.35), shop: shop && k === 0 });
      }
      void len; return ops;
    };
    for (let k = 0; k < floors; k++) {
      const y = k * F;
      for (const s of ['n', 's', 'e', 'w']) wall(s, y + (k ? 0 : 0), y + F, openings(s, k), k);
      // Floor and ceiling. Every storey above the ground has a hole for the stairs.
      const fm = floorMat || (use === 'office' ? 'k_carpet_grey' : use === 'hotel' ? (k ? 'k_carpet_red' : 'k_marble') : use === 'shop' ? 'k_check' : use === 'loft' ? 'k_conc' : k || !shop ? 'k_parquet' : 'k_marble');
      this.kfloor(x0 + T, x1 - T, z0 + T, z1 - T, y, fm, k ? [sx + LAND, ex, sz, ez] : null);
      // Outside: a band at each storey.
      if (k) for (const [bx, bz, bw, bd] of [[x, z0 - 0.04, w + 0.16, 0.12], [x, z1 + 0.04, w + 0.16, 0.12], [x0 - 0.04, z, 0.12, d + 0.16], [x1 + 0.04, z, 0.12, d + 0.16]]) this.trim(bx, y - 0.28, bz, bw, style === 'deco' ? 0.14 : 0.3, bd, glassy ? 'k_dkmetal' : trim);
      this.lod = 1; this.stairsUp(sx, sz, y, LW, LAND, RUN, MID, zA, zB, ex, ez); this.lod = 0;
      for (const s of balcony) if (k) this.balconies(s, y, x0, x1, z0, z1, openings(s, k), trim, style);
      this.lod = 1; this.furnish({ use: shop && k === 0 ? 'shop' : use, k, y, x0: x0 + T, x1: x1 - T, z0: z0 + T, z1: z1 - T, ex, ez, door, r, doorAt: k === 0 ? [...door].map((s) => [s, this.doorAt(s, x0, x1, z0, z1, ez)]) : [] }); this.lod = 0;
    }
    this.roofTop({ x, z, w, d, x0, x1, z0, z1, H, sx, sz, ex, ez, LAND, RUN, mat, trim, style, roof, r });
    // A plinth round the foot, and per-style dressing.
    for (const [bx, bz, bw, bd, s] of [[x, z0 - 0.03, w + 0.1, 0.06, 'n'], [x, z1 + 0.03, w + 0.1, 0.06, 's'], [x0 - 0.03, z, 0.06, d + 0.1, 'w'], [x1 + 0.03, z, 0.06, d + 0.1, 'e']]) if (!door.includes(s)) this.trim(bx, 0, bz, bw, 0.4, bd, 'k_conc_dark');
    if (style === 'deco') {
      const top = H + 2.2, fx = x + w * 0.02; for (const o of [-0.55, 0, 0.55]) this.trim(fx + o, F * 0.95, z1 + 0.28, 0.24, top - F * 0.95 + (o ? 0 : 0.8), 0.56, o ? trim : mat);
      if (neon) { for (const o of [-0.28, 0.28]) this.trim(fx + o, F, z1 + 0.5, 0.06, top - F - 0.4, 0.06, neon, false); for (let k = 1; k <= floors; k++) this.trim(x, k * F + 0.02, z1 + 0.12, w, 0.05, 0.05, neon, false); }
    } else if (neon) for (const [bz, s] of [[z1 + 0.12, 1], [z0 - 0.12, -1]]) { void s; this.trim(x, H + 0.75, bz, w + 0.2, 0.08, 0.06, neon, false); }
    if (shop) for (const s of door) this.awning(s, x0, x1, z0, z1, ['k_fabric_red', 'k_fabric_teal', 'k_fabric_yellow', 'k_green'][Math.floor(r() * 4)]);
    if (sign) this.signText(sign, door[0], x0, x1, z0, z1, shop ? 3.45 : 2.95, signColor);
    // The climb, for bots: outside the door, across the floor, up each flight, out on the roof.
    const s0 = door[0], dc = this.doorAt(s0, x0, x1, z0, z1, ez), land = sx + LAND / 2, far = sx + LAND + RUN + MID / 2, foot = ez + 0.75, pts = [];
    if (s0 === 's') pts.push([dc, 0, z1 + 1.6], [dc, 0, z1 - 1.2], [dc, 0, foot]); else pts.push([s0 === 'e' ? x1 + 1.6 : x0 - 1.6, 0, dc], [s0 === 'e' ? x1 - 1.2 : x0 + 1.2, 0, dc], [s0 === 'e' ? x1 - 1.2 : land, 0, foot]);
    pts.push([land, 0, foot]);
    for (let k = 0; k < floors; k++) pts.push([land, k * F, zA], [far, k * F + F / 2, zA], [far, k * F + F / 2, zB], [land, (k + 1) * F, zB]);
    pts.push([land, H, foot], [x, H, z + d * 0.2]);
    (this.climbs ||= []).push({ pts: pts.map((p) => new V3(...p)), box: [x0, z0, x1, z1], h: H });
    return { x0, x1, z0, z1, H };
  },
  doorAt(s, x0, x1, z0, z1, ez) { return s === 's' ? (x0 + x1) / 2 + (x1 - x0) * 0.16 : s === 'n' ? x1 - 1.9 : s === 'w' ? Math.max(ez + 1.7, z1 - 2) : (z0 + z1) / 2 + (z1 - z0) * 0.1; },
  kfloor(x0, x1, z0, z1, y, m, hole) {
    const thick = y ? 0.26 : 0.05, slab = (a, b, c, e) => {
      if (b - a < 0.02 || e - c < 0.02) return;
      this.box((a + b) / 2, y - thick + (y ? 0 : 0.055), (c + e) / 2, b - a, thick, e - c, m, y ? {} : { collide: false });
      if (y) { this.lod = 1; this.trim((a + b) / 2, y - thick - 0.03, (c + e) / 2, b - a, 0.03, e - c, 'k_ceil', false); this.lod = 0; }
    };
    if (!hole) return slab(x0, x1, z0, z1);
    const [a, b, c, e] = hole; void c;
    slab(x0, x1, e, z1); slab(x0, a, z0, e); slab(b, x1, z0, e);
  },
  // One storey of switchback stairs with the partition that hides them from the room.
  stairsUp(sx, sz, y, LW, LAND, RUN, MID, zA, zB, ex, ez) {
    const F = FLOOR_H, n = 7, rise = F / 2 / n, sd = RUN / n;
    for (let i = 0; i < n; i++) {
      const ta = y + rise * (i + 1), tb = ta + F / 2, xa = sx + LAND + sd * (i + 0.5), xb = sx + LAND + RUN - sd * (i + 0.5);
      this.box(xa, ta - 0.34, zA, sd, 0.34, LW, 'k_conc'); this.box(xb, tb - 0.34, zB, sd, 0.34, LW, 'k_conc');
      this.trim(xa - sd / 2 + 0.02, ta - 0.03, zA, 0.05, 0.034, LW, 'k_dkmetal', false); this.trim(xb + sd / 2 - 0.02, tb - 0.03, zB, 0.05, 0.034, LW, 'k_dkmetal', false);
    }
    const mx = sx + LAND + RUN + MID / 2; this.box(mx, y + F / 2 - 0.26, (zA + zB) / 2, MID, 0.26, LW * 2 + 0.1, 'k_conc');
    this.box((sx + LAND + ex) / 2, y, ez + 0.05, ex - sx - LAND, F - 0.28, 0.1, 'k_wall'); this.box(ex + 0.05, y, (sz + ez) / 2 + 0.05, 0.1, F - 0.28, ez - sz + 0.1, 'k_wall');
    this.trim(mx, y + F / 2 + 1.9, sz + 0.04, 0.6, 0.12, 0.06, 'k_light', false);
  },
  balconies(side, y, x0, x1, z0, z1, ops, trim, style) {
    const alongX = side === 'n' || side === 's', out = side === 'n' || side === 'w' ? -1 : 1, f = side === 'n' ? z0 : side === 's' ? z1 : side === 'w' ? x0 : x1, D = 1.3;
    for (const o of ops) {
      if (o.door) continue;
      const w = o.w + 0.7, p = (a, yy, off, l, h, th, m, solid) => { const X = alongX ? a : f + out * off, Z = alongX ? f + out * off : a, W = alongX ? l : th, B = alongX ? th : l; solid ? this.box(X, yy, Z, W, h, B, m) : this.trim(X, yy, Z, W, h, B, m); };
      p(o.c, y - 0.18, D / 2, w, 0.18, D, trim, true); this.lod = 2;
      const m = style === 'med' || style === 'brick' ? 'k_dkmetal' : 'k_glass';
      if (m === 'k_glass') { p(o.c, y, D - 0.04, w, 0.95, 0.03, m); for (const s of [-1, 1]) p(o.c + s * (w / 2 - 0.02), y, D / 2, 0.03, 0.95, D, m); }
      else { for (let i = 0; i <= Math.round(w / 0.16); i++) p(o.c - w / 2 + i * w / Math.round(w / 0.16), y, D - 0.04, 0.025, 0.95, 0.025, m); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p(o.c + s * (w / 2 - 0.02), y, 0.15 + i * 0.2, 0.025, 0.95, 0.025, m); }
      p(o.c, y + 0.95, D - 0.04, w, 0.05, 0.06, m === 'k_glass' ? 'k_alu' : m);
      for (const s of [-1, 1]) p(o.c + s * (w / 2 - 0.02), y + 0.95, D / 2, 0.06, 0.05, D, m === 'k_glass' ? 'k_alu' : m);
      this.lod = 0;
    }
  },
  awning(side, x0, x1, z0, z1, m) {
    const alongX = side === 's', len = alongX ? x1 - x0 : z1 - z0, g = new THREE.PlaneGeometry(len - 0.4, 1.5, 1, 1).rotateX(-Math.PI / 2 + 0.38);
    const mesh = this.deco(g, m, alongX ? (x0 + x1) / 2 : side === 'e' ? x1 + 0.7 : x0 - 0.7, 2.98, alongX ? z1 + 0.7 : (z0 + z1) / 2, alongX ? 0 : side === 'e' ? Math.PI / 2 : -Math.PI / 2);
    mesh.material.side = THREE.DoubleSide;
    alongX ? this.trim((x0 + x1) / 2, 2.52, z1 + 1.4, len - 0.4, 0.2, 0.03, m) : this.trim(side === 'e' ? x1 + 1.4 : x0 - 1.4, 2.52, (z0 + z1) / 2, 0.03, 0.2, len - 0.4, m);
  },
  // Glowing or painted lettering on its own transparent panel.
  text(txt, x, y, z, h, ry = 0, color = '#ffffff', glow = 1.6, font = '700 150px Rajdhani, "Arial Narrow", Arial') {
    const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font;
    c.width = Math.min(2048, Math.ceil(g.measureText(txt).width) + 70); c.height = 200;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    if (glow > 1) { g.shadowColor = color; g.shadowBlur = 18; }
    g.fillText(txt, c.width / 2, 106);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }); own(m); m.color.setScalar(glow);
    const mesh = this.deco(new THREE.PlaneGeometry(h * c.width / c.height, h), m, x, y, z, ry); mesh.castShadow = mesh.receiveShadow = false; return mesh;
  },
  signText(txt, side, x0, x1, z0, z1, y, color) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (side === 's') this.text(txt, cx, y, z1 + 0.62, 1.1, 0, color); else if (side === 'e') this.text(txt, x1 + 0.62, y, cz, 1.1, Math.PI / 2, color); else this.text(txt, x0 - 0.62, y, cz, 1.1, -Math.PI / 2, color);
  },
  // Rooms. Furniture keeps clear of the doors and of the strip in front of the stairs.
  furnish({ use, k, y, x0, x1, z0, z1, ex, ez, r, doorAt }) {
    if (use === 'empty') return;
    const w = x1 - x0, d = z1 - z0, taken = [[x0, z0, ex + 0.4, ez + 1.7]];
    for (const [s, c] of doorAt) taken.push(s === 's' ? [c - 1.3, ez, c + 1.3, z1] : [s === 'e' ? x1 - 2.4 : x0, c - 1.3, s === 'e' ? x1 : x0 + 2.4, c + 1.3], s === 'e' ? [x1 - 2.2, ez, x1, c] : [x0, ez, x0 + 2.2, c]);
    if (k === 0) taken.push([x0, ez, x1, ez + 1.7]);
    const fits = (a, b, c, e) => a >= x0 && c <= x1 && b >= z0 && e <= z1 && !taken.some((t) => a < t[2] && c > t[0] && b < t[3] && e > t[1]);
    // Try places against the walls; f(cx, cz, turn) draws the piece facing into the room.
    const place = (pw, pd, f, tries = 14, mid = false) => {
      for (let i = 0; i < tries; i++) {
        const side = mid ? 4 : Math.floor(r() * 4), g = 0.06; let a, b, W = pw, D = pd;
        if (side === 1 || side === 3) { W = pd; D = pw; }
        a = side === 1 ? x1 - W / 2 - g : side === 3 ? x0 + W / 2 + g : x0 + W / 2 + 0.3 + r() * Math.max(0, w - W - 0.6);
        b = side === 0 ? z0 + D / 2 + g : side === 2 ? z1 - D / 2 - g : z0 + D / 2 + 0.3 + r() * Math.max(0, d - D - 0.6);
        if (!fits(a - W / 2, b - D / 2, a + W / 2, b + D / 2)) continue;
        taken.push([a - W / 2 - 0.55, b - D / 2 - 0.55, a + W / 2 + 0.55, b + D / 2 + 0.55]);
        const S = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [1, 0, 0, 1]][side];
        // local (u along the wall, v into the room) boxes
        f((u, v, yy, bw, bd, h, m, solid) => { const X = a + u * S[0] + v * S[1], Z = b + u * S[2] + v * S[3], A = side === 1 || side === 3 ? bd : bw, B = side === 1 || side === 3 ? bw : bd; solid ? this.box(X, y + yy, Z, A, h, B, m) : this.trim(X, y + yy, Z, A, h, B, m); }, a, b);
        return true;
      }
      return false;
    };
    const fab = ['k_fabric', 'k_fabric_teal', 'k_fabric_red', 'k_fabric_yellow'][Math.floor(r() * 4)];
    const sofa = (p) => { p(0, 0, 0.1, 2.1, 0.9, 0.34, fab, true); p(0, -0.36, 0.44, 2.1, 0.2, 0.46, fab, true); for (const s of [-1, 1]) { p(s * 0.98, 0.02, 0.1, 0.18, 0.9, 0.52, fab); p(s * 0.44, 0.08, 0.44, 0.84, 0.68, 0.12, 'k_fabric'); } };
    const table = (p) => { p(0, 0, 0.4, 1.1, 0.6, 0.05, 'k_walnut', true); for (const [a, b] of [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]]) p(a, b, 0, 0.05, 0.05, 0.4, 'k_dkmetal'); p(0.2, 0, 0.45, 0.3, 0.22, 0.03, 'k_white'); };
    const bed = (p) => { p(0, 0, 0.12, 1.7, 2.1, 0.24, 'k_walnut', true); p(0, 0.03, 0.36, 1.62, 2.0, 0.22, 'k_white'); p(0, 0.4, 0.4, 1.68, 1.3, 0.21, fab); p(0, -1.05, 0, 1.8, 0.1, 1.1, 'k_walnut'); for (const s of [-1, 1]) { p(s * 0.4, -0.72, 0.58, 0.62, 0.38, 0.14, 'k_white'); } };
    const stand = (p) => { p(0, 0, 0, 0.5, 0.42, 0.5, 'k_walnut', true); p(0, 0, 0.5, 0.07, 0.07, 0.24, 'k_brass'); p(0, 0, 0.72, 0.28, 0.28, 0.24, 'k_lit'); };
    const tv = (p) => { p(0, 0, 0, 1.9, 0.42, 0.45, 'k_walnut', true); p(0, -0.08, 0.6, 1.5, 0.06, 0.85, 'k_black'); p(0, -0.04, 0.64, 1.42, 0.02, 0.77, r() < 0.5 ? 'k_screen' : 'k_black'); };
    const kitchen = (p) => { p(0, 0, 0, 2.8, 0.62, 0.88, 'k_white', true); p(0, 0.02, 0.88, 2.86, 0.68, 0.05, 'k_marble'); p(0, -0.12, 1.5, 2.8, 0.36, 0.7, 'k_white'); p(-0.6, 0.02, 0.935, 0.6, 0.45, 0.012, 'k_black'); p(0.7, 0, 0.94, 0.5, 0.36, 0.02, 'k_alu'); p(1.75, 0.02, 0, 0.7, 0.66, 1.85, 'k_alu', true); };
    const shelf = (p) => { p(0, 0, 0, 1.6, 0.36, 2.0, 'k_walnut', true); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) p(-0.62 + j * 0.25, 0.12, 0.1 + i * 0.48, 0.16 + r() * 0.06, 0.2, 0.24 + r() * 0.12, ['k_red', 'k_white', 'k_green', 'k_brass', 'k_black'][Math.floor(r() * 5)]); };
    const desk = (p) => { p(0, 0, 0.7, 1.5, 0.75, 0.05, 'k_white', true); for (const s of [-1, 1]) p(s * 0.68, 0, 0, 0.06, 0.65, 0.7, 'k_dkmetal'); p(0, -0.16, 0.86, 0.72, 0.04, 0.42, 'k_black'); p(0, -0.135, 0.89, 0.67, 0.01, 0.36, 'k_screen'); p(0, -0.16, 0.75, 0.2, 0.16, 0.12, 'k_dkmetal'); p(0, 0.12, 0.75, 0.45, 0.15, 0.02, 'k_black'); p(0, 0.72, 0.42, 0.5, 0.5, 0.08, 'k_black'); p(0, 0.94, 0.5, 0.46, 0.07, 0.55, 'k_black'); p(0, 0.72, 0, 0.07, 0.07, 0.42, 'k_alu'); };
    const plant = (p, a, b) => { p(0, 0, 0, 0.42, 0.42, 0.42, 'k_white', true); this.deco(this.leafBall(0.62, 7, r), 'k_leaf', a, y + 1.0, b, r() * 6); };
    const counter = (p) => { p(0, 0, 0, 2.6, 0.7, 1.05, 'k_walnut', true); p(0, 0, 1.05, 2.7, 0.8, 0.06, 'k_marble'); p(0.7, 0, 1.11, 0.34, 0.3, 0.3, 'k_black'); };
    const rack = (p) => { p(0, 0, 0, 1.9, 0.6, 0.1, 'k_dkmetal'); p(0, 0, 0, 0.05, 0.6, 1.5, 'k_dkmetal', true); for (let i = 0; i < 3; i++) { p(0, 0, 0.35 + i * 0.45, 1.9, 0.6, 0.03, 'k_alu', i === 1); for (let j = 0; j < 7; j++) p(-0.8 + j * 0.27, (r() - 0.5) * 0.2, 0.38 + i * 0.45, 0.2, 0.28, 0.14 + r() * 0.2, ['k_red', 'k_fabric_yellow', 'k_fabric_teal', 'k_white', 'k_green'][Math.floor(r() * 5)]); } };
    const crates = (p) => { p(0, 0, 0, 1.1, 1.1, 1.1, 'crate', true); p(0.1, 0, 1.1, 0.8, 0.8, 0.8, 'crate', true); };
    const lightsAt = (m = 'k_light') => { const nx = Math.max(1, Math.round(w / 4.5)), nz = Math.max(1, Math.round(d / 4.5)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + w * (i + 0.5) / nx, b = z0 + d * (j + 0.5) / nz; if (a < ex + 0.6 && b < ez + 0.6) continue; use === 'office' || use === 'shop' ? this.trim(a, y + FLOOR_H - 0.33, b, 1.2, 0.04, 0.3, m, false) : this.trim(a, y + FLOOR_H - 0.36, b, 0.34, 0.07, 0.34, m, false); } };
    lightsAt();
    const n = Math.max(1, Math.round(w * d / 60));
    const sets = {
      apart: k % 2 ? [[1.9, 2.3, bed], [0.5, 0.45, stand], [1.7, 0.4, shelf], [0.5, 0.5, plant], [1.5, 1.6, desk]] : [[2.2, 0.95, sofa], [2.0, 0.45, tv], [3.7, 0.7, kitchen], [0.5, 0.5, plant], [1.7, 0.4, shelf]],
      hotel: k ? [[1.9, 2.3, bed], [0.5, 0.45, stand], [2.0, 0.45, tv], [0.5, 0.5, plant]] : [[2.7, 0.8, counter], [2.2, 0.95, sofa], [2.2, 0.95, sofa], [0.5, 0.5, plant], [0.5, 0.5, plant]],
      office: [[1.6, 1.9, desk], [1.6, 1.9, desk], [1.6, 1.9, desk], [1.7, 0.4, shelf], [0.5, 0.5, plant]],
      shop: [[2.7, 0.8, counter], [1.7, 0.4, shelf], [1.7, 0.4, shelf], [0.5, 0.5, plant]],
      loft: [[1.2, 1.2, crates], [1.2, 1.2, crates], [1.7, 0.4, shelf], [2.7, 0.8, counter]],
    }[use] || [];
    for (let i = 0; i < n; i++) for (const [pw, pd, f] of sets) place(pw, pd, f);
    if (use === 'apart' && !(k % 2) || (use === 'hotel' && !k)) place(1.2, 0.7, table, 14, true);
    if (use === 'shop') for (let i = 0; i < n * 2; i++) place(2, 0.7, rack, 10, true);
    // Pictures on the long wall opposite the stairs.
    for (let i = 0; i < 2; i++) { const a = z0 + d * (0.45 + i * 0.3), m = ['k_fabric_teal', 'k_fabric_red', 'k_brass', 'k_fabric_yellow'][Math.floor(r() * 4)]; this.trim(ex + 0.12, y + 1.5, Math.min(a, ez - 0.7), 0.03, 0.6, 0.8, m, false); break; }
  },
  roofTop({ x, z, w, d, x0, x1, z0, z1, H, sx, sz, ex, ez, LAND, mat, trim, style, roof, r }) {
    this.kfloor(x0 + T, x1 - T, z0 + T, z1 - T, H, 'k_roof', [sx + LAND, ex, sz, ez]);
    for (const [bx, bz, bw, bd] of [[x, z0 + T / 2, w, T], [x, z1 - T / 2, w, T], [x0 + T / 2, z, T, d - T * 2], [x1 - T / 2, z, T, d - T * 2]]) {
      this.box(bx, H - 0.28, bz, bw, 1.2, bd, mat); this.trim(bx, H + 0.92, bz, bw + (bw > bd ? 0.14 : 0.14), 0.1, bd + 0.14, style === 'glass' ? 'k_alu' : trim);
    }
    if (style === 'brick' || style === 'med') for (const [bx, bz, bw, bd] of [[x, z1 + 0.16, w + 0.6, 0.34], [x, z0 - 0.16, w + 0.6, 0.34], [x0 - 0.16, z, 0.34, d], [x1 + 0.16, z, 0.34, d]]) { this.trim(bx, H - 0.1, bz, bw, 0.34, bd, style === 'med' ? 'k_clay' : 'k_conc_warm'); if (style === 'brick') this.trim(bx, H - 0.3, bz, bw - 0.2, 0.2, bd - 0.14, 'k_conc_warm'); }
    // Stair hut: open on the landing side.
    const hh = 2.5, hx1 = ex + 0.1, hz1 = ez + 0.1;
    this.box((sx + LAND + hx1) / 2, H, hz1 - 0.05, hx1 - sx - LAND, hh, 0.16, mat); this.box(hx1, H, (sz + hz1) / 2, 0.16, hh, hz1 - sz, mat); this.box((sx + hx1) / 2, H, sz - 0.02, hx1 - sx, hh, 0.16, mat); this.box(sx - 0.02, H, (sz + hz1) / 2, 0.16, hh, hz1 - sz, mat);
    this.box((sx + hx1) / 2, H + hh, (sz + hz1) / 2, hx1 - sx + 0.5, 0.18, hz1 - sz + 0.5, 'k_roof'); this.trim(sx + LAND / 2, H + hh - 0.12, hz1 + 0.06, 0.6, 0.08, 0.1, 'k_light', false);
    // Kit on the roof, kept off the way out of the hut.
    const ax0 = ex + 1.4, bz0 = ez + 2.2;
    const ac = (a, b) => { this.box(a, H + 0.12, b, 1.5, 1.05, 1.1, 'k_alu'); this.trim(a, H, b, 1.7, 0.12, 1.3, 'k_dkmetal'); this.trim(a, H + 1.17, b, 0.86, 0.05, 0.86, 'k_black'); for (let i = 0; i < 5; i++) this.trim(a, H + 0.3 + i * 0.16, b + 0.56, 1.3, 0.05, 0.02, 'k_dkmetal', false); };
    if (roof.includes('ac')) { ac(ax0 + 0.4, z0 + 1.6); if (w > 14) ac(ax0 + 2.7, z0 + 1.6); this.trim((ax0 + x1) / 2, H + 0.1, z0 + 3, Math.max(1, x1 - ax0 - 1.5), 0.3, 0.4, 'k_alu'); }
    if (roof.includes('tank')) { const a = x1 - 2.4, b = z0 + 2.4; for (const [i, j] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) this.box(a + i, H, b + j, 0.14, 2.2, 0.14, 'k_dkmetal'); this.deco(new THREE.CylinderGeometry(1.4, 1.4, 2.3, 20), 'k_plank', a, H + 3.35, b); this.deco(new THREE.ConeGeometry(1.6, 0.9, 20), 'k_dkmetal', a, H + 4.95, b); this.solidAt(a - 1.2, H + 2.2, b - 1.2, a + 1.2, H + 5, b + 1.2); }
    if (roof.includes('pool') && z1 - bz0 > 3.4) {
      const pw = Math.min(w - 5, 9), pd = Math.min(z1 - bz0 - 1.4, 4.4), a = x + 0.6, b = z1 - 1 - pd / 2;
      for (const [i, j, k, l] of [[0, -pd / 2, pw + 0.6, 0.3], [0, pd / 2, pw + 0.6, 0.3], [-pw / 2, 0, 0.3, pd], [pw / 2, 0, 0.3, pd]]) this.box(a + i, H, b + j, k, 0.42, l, 'k_white');
      this.trim(a, H, b, pw, 0.04, pd, 'k_pool', false); this.deco(new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), 'k_glass', a, H + 0.34, b);
      for (let i = 0; i < 3; i++) this.lounger(a - pw / 2 + 1 + i * 1.7, H, b - pd / 2 - 1.3, 0);
    }
    if (roof.includes('garden')) { for (let i = 0; i < Math.floor(w / 4); i++) { const a = x0 + 2 + i * 4, b = z1 - 1.1; this.box(a, H, b, 2.4, 0.55, 0.9, 'k_plank'); for (let j = 0; j < 3; j++) this.deco(this.leafBall(0.55, 7, r), r() < 0.3 ? 'k_bloom' : 'k_leaf', a - 0.8 + j * 0.8, H + 0.85, b, r() * 6); } }
    if (roof.includes('helipad')) { const s = Math.min(w - 2, z1 - bz0) * 0.9, a = x, b = z1 - s / 2 - 0.8; this.trim(a, H + 0.004, b, s, 0.012, s, 'k_conc_dark', false); this.deco(new THREE.RingGeometry(s * 0.4, s * 0.44, 40).rotateX(-Math.PI / 2), 'k_line_y', a, H + 0.03, b); for (const o of [-1, 1]) this.trim(a + o * s * 0.13, H + 0.02, b, 0.28, 0.01, s * 0.42, 'k_line', false); this.trim(a, H + 0.02, b, s * 0.26, 0.01, 0.28, 'k_line', false); }
    this.trim(x1 - 0.8, H, z1 - 0.8, 0.06, 4.2, 0.06, 'k_alu'); this.trim(x1 - 0.8, H + 4.2, z1 - 0.8, 0.12, 0.12, 0.12, 'n_red', false);
  },

  /* ---- Cars. yaw 0 points the nose at -z; parked = a car you can drive (the default). ---- */
  car(kind, x, z, yaw = 0, color = 'white') {
    const c = makeAuto(kind, color);
    c.yaw = c.tyaw = yaw; c.home = [x, z, yaw];
    c.group.position.set(x, 0, z); c.group.rotation.y = yaw;
    this.group.add(c.group); this.meshes.push(...c.group.children.filter((m) => m.isMesh));
    (this.autos ||= []).push(c); this.keep(x - 3, z - 3, x + 3, z + 3);
    return c;
  },

  // The older maps' cars: drivable in battle royale, solid scenery elsewhere.
  parked(kind, x, z, alongX, paint) {
    const color = { paint_teal: 'teal', paint_sky: 'blue', paint_red: 'red', paint_cream: 'cream' }[paint] || 'silver', yaw = alongX ? -Math.PI / 2 : Math.PI;
    if (this.drivable) return this.car(kind, x, z, yaw, color);
    const { group } = makeAuto(kind, color), C = CARS[kind];
    group.position.set(x, 0, z); group.rotation.y = yaw; this.group.add(group); this.meshes.push(...group.children.filter((m) => m.isMesh));
    const solid = (a0, a1, y0, y1, w) => (alongX ? this.solidAt(x + a0, y0, z - w, x + a1, y1, z + w) : this.solidAt(x - w, y0, z + a0, x + w, y1, z + a1));
    const deck = Math.max(...C.body.map((p) => p[1])), top = Math.max(...C.cabin.map((p) => p[1]));
    solid(-C.half, C.half, 0, deck, C.w / 2); solid(C.cabin[1][0] - 0.2, C.cabin[2][0] + 0.2, deck, top, C.w / 2 - 0.15);
    return null;
  },
  pickup(x, z, alongX, paint) { this.parked('pickup', x, z, alongX, paint); },
  van(x, z, alongX, paint) { this.parked('van', x, z, alongX, paint); },
  sedan(x, z, alongX, paint) { this.parked('sedan', x, z, alongX, paint); },
  // A rock face: a solid block to run into, drawn as weathered, broken stone.
  cliff(x, y, z, w, h, d, m, o = {}) {
    const mesh = this.box(x, y, z, w, h, d, m, o), n = (v) => Math.max(1, Math.min(14, Math.round(v / 5))), ts = o.ts || mesh.material.userData.ts;
    const g = new THREE.BoxGeometry(w, h, d, n(w), n(h) + 1, n(d)), p = g.attributes.position, uv = g.attributes.uv, nm = g.attributes.normal, amp = Math.min(3.2, Math.min(w, d) * 0.09);
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i), X = a + x, Y = b + y, Z = c + z;
      if (Math.abs(nm.getY(i)) > 0.5) uv.setXY(i, X / ts, Z / ts); else uv.setXY(i, (Math.abs(nm.getX(i)) > 0.5 ? Z : X) / ts, (Y + h / 2) / ts);
      const k = Math.sin(X * 0.37 + Z * 0.29) * 0.5 + Math.sin(X * 0.83 - Z * 0.71 + Y * 0.3) * 0.3 + Math.sin(Y * 0.9 + X * 0.2) * 0.2, inn = amp * (0.55 + k * 0.45);
      p.setXYZ(i, Math.sign(a) * Math.max(0, Math.abs(a) - inn * Math.min(1, 2 * Math.abs(a) / w)), b, Math.sign(c) * Math.max(0, Math.abs(c) - inn * Math.min(1, 2 * Math.abs(c) / d)));
    }
    g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g; return mesh;
  },
  // Snow-laden pines: tiers of drooping boughs, merged because there are hundreds. trees: [x, z, scale].
  pines(trees, r) {
    if (!trees.length) return;
    const trunk = [], boughs = [], m4 = new THREE.Matrix4();
    for (const [x, z, s] of trees) {
      m4.makeRotationY(r() * 6.28).setPosition(x, 0, z);
      trunk.push(new THREE.CylinderGeometry(0.05 * s, 0.24 * s, 6 * s, 7, 1, true).translate(0, 3 * s, 0).applyMatrix4(m4));
      for (let i = 0; i < 7; i++) {
        const t = i / 6, rad = (2.05 - 1.6 * t) * (0.92 + Math.random() * 0.16) * s, h = (1.9 - 0.6 * t) * s, y = (1.05 + 4.7 * t) * s;
        boughs.push(new THREE.ConeGeometry(rad, h, 9, 1, true).rotateY(Math.random() * 6).translate(0, y + h / 2, 0).applyMatrix4(m4));
      }
      this.solidAt(x - 0.35 * s, 0, z - 0.35 * s, x + 0.35 * s, 3 * s, z + 0.35 * s);
    }
    this.deco(mergeGeometries(trunk), 'k_bark', 0, 0, 0); this.deco(mergeGeometries(boughs), 'k_pine', 0, 0, 0);
  },

  /* ---- Ground, roads and the sea ---- */
  // Flat paint on the ground. lvl stacks layers without flicker (0 grass, 1 paving, 2 road, 3 markings).
  slabG(x0, z0, x1, z1, m, lvl = 1) { return this.box((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.abs(x1 - x0), 0.008 + lvl * 0.012, Math.abs(z1 - z0), m, { collide: false, shadow: false, ray: false }); },
  // A street with kerbs, pavements, centre line and lanes, straight along x or z. cross: positions to leave open for side streets.
  street(x0, z0, x1, z1, { w = 9, walk = 2.6, m = 'k_road', wm = 'k_pave', cross = [], line = true } = {}) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1), f = alongX ? z0 : x0;
    const S = (a, b, o0, o1, mt, l) => (alongX ? this.slabG(a, f + o0, b, f + o1, mt, l) : this.slabG(f + o0, a, f + o1, b, mt, l));
    S(a0, a1, -w / 2, w / 2, m, 2);
    alongX ? this.keep(a0, f - w / 2 - walk, a1, f + w / 2 + walk) : this.keep(f - w / 2 - walk, a0, f + w / 2 + walk, a1);
    const gaps = cross.map((c) => (Array.isArray(c) ? c : [c, 9])).map(([c, cw]) => [c - cw / 2 - 0.1, c + cw / 2 + 0.1]).sort((p, q) => p[0] - q[0]), runs = [];
    let cur = a0; for (const [g0, g1] of gaps) { if (g0 > cur) runs.push([cur, g0]); cur = Math.max(cur, g1); } if (cur < a1) runs.push([cur, a1]);
    for (const [a, b] of runs) {
      if (walk) for (const s of [-1, 1]) {
        const o = s * (w / 2 + walk / 2), k = s * (w / 2 + 0.09), c = (a + b) / 2, L = b - a;
        alongX ? this.box(c, 0, f + o, L, 0.13, walk, wm, { shadow: false }) : this.box(f + o, 0, c, walk, 0.13, L, wm, { shadow: false });
        alongX ? this.trim(c, 0, f + k, L, 0.145, 0.18, 'k_conc', false) : this.trim(f + k, 0, c, 0.18, 0.145, L, 'k_conc', false);
      }
      if (line) { for (let p = a + (a === a0 ? 1 : 4); p + 3 < b - (b === a1 ? 0 : 3.5); p += 6) S(p, p + 3, -0.07, 0.07, 'k_line_y', 3); for (const s of [-1, 1]) S(a, b, s * (w / 2 - 0.35) - 0.05, s * (w / 2 - 0.35) + 0.05, 'k_line', 3); }
      // Zebra crossings at the ends that meet a junction.
      for (const [e, dir] of [[a, 1], [b, -1]]) if (line && b - a > 14 && e !== a0 && e !== a1) for (let q = -w / 2 + 0.8; q < w / 2 - 0.4; q += 1.1) S(e + dir * 0.6, e + dir * 3.0, q, q + 0.55, 'k_line', 3);
    }
  },
  // The sea round an island whose coast is radius(angle) metres from the middle: clear shallows, foam on the
  // beach, deep water beyond. The ground carries on under it at y = 0, so you can wade.
  sea(radius, { shallow = 0x2fb8b4, deep = 0x0d4a6b, foam = 1, y = 0.3, gloss = 0.08 } = {}) {
    const N = 192, D = [0, 1.5, 4, 9, 18, 34, 60, 110, 220, 700], pos = [], dist = [], idx = [];
    for (const dd of D) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, rr = radius(a) + dd; pos.push(Math.cos(a) * rr, 0.02 + (y - 0.02) * Math.min(1, dd / 6), Math.sin(a) * rr); dist.push(dd); }
    for (let k = 0; k < D.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dist, 1)); g.setIndex(idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: gloss, metalness: 0.02, transparent: true, envMapIntensity: 1.6, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uT: wetTime, uSh: { value: new THREE.Color(shallow) }, uDp: { value: new THREE.Color(deep) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vWs;').replace('#include <project_vertex>', '#include <project_vertex>\nvD = aD; vWs = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uT; uniform vec3 uSh, uDp; varying float vD; varying vec3 vWs;
float sh2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh2(i), sh2(i + vec2(1,0)), f.x), mix(sh2(i + vec2(0,1)), sh2(i + vec2(1,1)), f.x), f.y); }
float waves(vec2 p){ return sn(p * 0.22 + uT * vec2(0.16, 0.09)) * 1.5 + sn(p * 0.7 - uT * vec2(0.22, 0.3)) * 0.6 + sn(p * 2.1 + uT * vec2(0.5, -0.4)) * 0.22 + sn(p * 5.3 - uT * vec2(0.9, 0.6)) * 0.07; }`)
        .replace('#include <map_fragment>', `
float wv = sn(vWs.xz * 0.35 + uT * 0.12), deepK = smoothstep(2.0, 46.0, vD + (wv - 0.5) * 9.0);
diffuseColor.rgb = mix(uSh, uDp, deepK);
float lapT = vD - 1.6 - sin(uT * 0.55 + sn(vWs.xz * 0.09) * 6.0) * 1.3, lace = sn(vWs.xz * 1.7 + uT * 0.25) * 0.6 + sn(vWs.xz * 4.3 - uT * 0.3) * 0.4;
float fm = ${foam.toFixed(2)} * (smoothstep(1.1, 0.0, abs(lapT)) * smoothstep(0.34, 0.62, lace + 0.12) + 0.75 * smoothstep(0.9, 0.0, abs(lapT - 4.6)) * smoothstep(0.5, 0.72, lace));
float caps = smoothstep(0.76, 0.9, sn(vWs.xz * 0.5 + uT * vec2(0.3, 0.1)) * 0.6 + lace * 0.4) * smoothstep(12.0, 50.0, vD) * 0.5;
fm = clamp(fm + caps, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96), fm);
diffuseColor.a = max(mix(0.0, mix(0.55, 0.97, smoothstep(3.0, 30.0, vD)), smoothstep(-0.2, 3.2, lapT + 1.2)), fm);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.7, fm);')
        .replace('#include <normal_fragment_maps>', `
float fade = 1.0 / (1.0 + length(vViewPosition) * 0.02);
float e0 = waves(vWs.xz), ex2 = waves(vWs.xz + vec2(0.25, 0.0)), ez2 = waves(vWs.xz + vec2(0.0, 0.25));
normal = normalize((viewMatrix * vec4(normalize(vec3((e0 - ex2) * 1.1 * fade, 1.0, (e0 - ez2) * 1.1 * fade)), 0.0)).xyz);`);
    };
    m.customProgramCacheKey = () => 'sea' + foam;
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.water = true; mesh.renderOrder = 1; this.group.add(mesh); this.coast = radius; return mesh;
  },
  // The land itself: a disc of ground following the coast, inset metres in from the water. m: material, lvl: layer.
  land(radius, m, inset = 0, lvl = 0, ts = 6) {
    const s = new THREE.Shape(); for (let i = 0; i < 128; i++) { const a = i / 128 * Math.PI * 2, rr = radius(a) - inset; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const g = new THREE.ShapeGeometry(s, 1).rotateX(Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / ts, p.getZ(i) / ts);
    const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
    const mesh = this.deco(g, m, 0, 0.004 + lvl * 0.01, 0); mesh.castShadow = false; mesh.userData.surf = mesh.material.userData.surf; this.meshes.push(mesh); return mesh;
  },

  /* ---- Plants ---- */
  // A clump of leaf cards on a ball, shaded as if it were round.
  leafBall(rad, n, r = Math.random) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - u * u), dir = new V3(Math.cos(a) * k, u * 0.8, Math.sin(a) * k), s = rad * (0.95 + r() * 0.4);
      const g = new THREE.PlaneGeometry(s, s).rotateZ(r() * 6).rotateX(r() * 3).rotateY(r() * 6).translate(dir.x * rad * 0.62, dir.y * rad * 0.62, dir.z * rad * 0.62), p = g.attributes.position, nn = g.attributes.normal;
      for (let j = 0; j < p.count; j++) { const v = new V3(p.getX(j), p.getY(j) + rad * 0.25, p.getZ(j)).normalize(); nn.setXYZ(j, v.x, v.y, v.z); }
      out.push(g);
    }
    return mergeGeometries(out);
  },
  palm(x, z, h = 8, lean = 0.6, rnd = Math.random) {
    const a = rnd() * 6.283, tx = Math.cos(a) * lean * 1.6, tz = Math.sin(a) * lean * 1.6;
    const curve = new THREE.QuadraticBezierCurve3(new V3(0, -0.1, 0), new V3(tx * 0.15, h * 0.55, tz * 0.15), new V3(tx, h, tz)), trunk = new THREE.TubeGeometry(curve, 9, 0.17, 8, false), p = trunk.attributes.position, uv = trunk.attributes.uv;
    for (let i = 0; i < p.count; i++) { const t = uv.getX(i), c = curve.getPoint(t), k = 1.35 - 0.6 * t + Math.max(0, 0.1 - t) * 4; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i), c.z + (p.getZ(i) - c.z) * k); uv.setXY(i, uv.getY(i), t * h * 1.5); }
    this.deco(trunk, 'k_palmbark', x, 0, z);
    const fr = [];
    for (let i = 0; i < 26; i++) {
      const L = 2.8 + rnd() * 1.0, up = i < 8 ? 1.0 : i < 17 ? 0.4 : -0.35, g = new THREE.PlaneGeometry(1.35, L, 2, 7).translate(0, L / 2, 0), q = g.attributes.position, n = g.attributes.normal;
      for (let j = 0; j < q.count; j++) { const t = q.getY(j) / L, xx = q.getX(j), droop = 1.5 * t * t * (1.15 - up * 0.45); q.setXYZ(j, xx, (up * t * L * 0.55) - droop - Math.abs(xx) * 0.5, t * L * 0.95); n.setXYZ(j, xx * 0.6, 0.85, 0.3); }
      fr.push(g.rotateY(i * 2.399 + rnd() * 0.3));
    }
    this.deco(mergeGeometries(fr), 'k_frond', x + tx, h, z + tz);
    this.deco(new THREE.SphereGeometry(0.3, 8, 6), 'k_palmbark', x + tx, h - 0.1, z + tz);
    this.solidAt(x - 0.24, 0, z - 0.24, x + 0.24, Math.min(h, 3), z + 0.24);
  },
  tree(x, z, s = 1, m = 'k_leaf', rnd = Math.random) {
    const h = 2.5 * s, T1 = [new THREE.CylinderGeometry(0.13 * s, 0.24 * s, h, 9).translate(0, h / 2, 0)], L = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + rnd(), l = (1.3 + rnd() * 0.7) * s, bx = Math.cos(a) * l * 0.72, bz = Math.sin(a) * l * 0.72, by = h + l * 0.55;
      T1.push(new THREE.CylinderGeometry(0.04 * s, 0.1 * s, l * 1.15, 6).translate(0, l * 0.55, 0).rotateZ(-0.9).rotateY(-a).translate(0, h * 0.92, 0));
      L.push(this.leafBall(1.3 * s, 22, rnd).translate(bx, by, bz));
    }
    L.push(this.leafBall(1.7 * s, 30, rnd).translate(0, h + 1.7 * s, 0));
    this.deco(mergeGeometries(T1), 'k_bark', x, 0, z, 0); this.deco(mergeGeometries(L), m, x, 0, z);
    this.solidAt(x - 0.25 * s, 0, z - 0.25 * s, x + 0.25 * s, 2.6, z + 0.25 * s);
  },
  bush(x, z, s = 1, m = 'k_leaf_dark', rnd = Math.random, y = 0) { this.deco(this.leafBall(0.8 * s, 20, rnd).translate(0, 0.5 * s, 0), m, x, y, z, rnd() * 6); },
  // Grass tufts: many crossed cards in one mesh per call; keep a call within about 60 m.
  tufts(list, s = 0.6, m = 'k_grass', rnd = Math.random) {
    if (!list.length) return; const out = [], c = list[0];
    for (const [x, z] of list) for (let i = 0; i < 2; i++) { const k = s * (0.7 + rnd() * 0.7), g = new THREE.PlaneGeometry(k * 1.5, k).translate(0, k / 2, 0).rotateY(rnd() * 3 + i * 1.57).translate(x - c[0], 0, z - c[1]); g.attributes.normal.array.forEach((_, j, a) => { a[j] = j % 3 === 1 ? 1 : 0; }); out.push(g); }
    const o = this.deco(mergeGeometries(out), m, c[0], 0, c[1]); o.castShadow = false;
  },
  // Random spots clear of keep() areas and colliders, inside the coast by `inset`.
  scatter(n, inset, gap, rnd, f, half = 140) {
    let done = 0;
    for (let i = 0; i < n * 12 && done < n; i++) {
      const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
      if (this.coast && Math.hypot(x, z) > this.coast((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) - inset) continue;
      if (!this.isFree(x, z, gap)) continue; f(x, z); done++;
    }
  },

  /* ---- Street furniture ---- */
  streetlight(x, z, dir = 0, h = 7) { // dir: which way the arm reaches (radians, 0 = +x)
    const c = Math.cos(dir), s = Math.sin(dir); this.box(x, 0, z, 0.16, h, 0.16, 'k_dkmetal'); this.trim(x, 0, z, 0.34, 0.5, 0.34, 'k_dkmetal');
    this.trim(x + c * 0.9, h - 0.05, z + s * 0.9, Math.abs(c) * 1.8 + 0.1, 0.08, Math.abs(s) * 1.8 + 0.1, 'k_dkmetal'); this.trim(x + c * 1.7, h - 0.1, z + s * 1.7, 0.5, 0.1, 0.5, 'k_dkmetal'); this.trim(x + c * 1.7, h - 0.13, z + s * 1.7, 0.38, 0.03, 0.38, 'k_light', false);
    if (this.night) this.lightPool(x + c * 1.7, z + s * 1.7, 8);
  },
  // A pool of lamplight on the ground, for the night maps.
  lightPool(x, z, r) { const m = this.deco(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), 'k_glow', x, 0.16, z); m.castShadow = m.receiveShadow = false; m.renderOrder = 2; },
  trafficlight(x, z, dir = 0) {
    const c = Math.cos(dir), s = Math.sin(dir), h = 5.6; this.box(x, 0, z, 0.2, h, 0.2, 'k_dkmetal'); this.trim(x + c * 2.2, h - 0.2, z + s * 2.2, Math.abs(c) * 4.4 + 0.12, 0.14, Math.abs(s) * 4.4 + 0.12, 'k_dkmetal');
    for (const l of [2, 4]) { const a = x + c * l, b = z + s * l; this.trim(a, h - 1.15, b, 0.34, 1.0, 0.34, 'k_line_y'); ['n_red', 'k_black', 'k_black'].forEach((m, i) => this.trim(a, h - 0.42 - i * 0.3, b, 0.37, 0.18, 0.37, m, false)); }
  },
  bench(x, z, ry = 0) { const a = Math.abs(Math.sin(ry)) > 0.5, W = a ? 0.5 : 1.8, D = a ? 1.8 : 0.5; this.box(x, 0.4, z, W, 0.07, D, 'k_plank'); a ? this.trim(x - 0.24, 0.5, z, 0.06, 0.45, 1.8, 'k_plank') : this.trim(x, 0.5, z - 0.24, 1.8, 0.45, 0.06, 'k_plank'); for (const s of [-0.75, 0.75]) this.trim(x + (a ? 0 : s), 0, z + (a ? s : 0), a ? 0.45 : 0.07, 0.4, a ? 0.07 : 0.45, 'k_dkmetal'); },
  lounger(x, y, z, turn = 0) { const s = turn ? -1 : 1; this.trim(x, y + 0.3, z, 0.7, 0.08, 1.3, 'k_white'); this.deco(new THREE.BoxGeometry(0.7, 0.08, 0.8), 'k_white', x, y + 0.52, z - s * 0.92, 0, s * 0.7); for (const [a, b] of [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.55], [0.3, 0.55]]) this.trim(x + a, y, z + b, 0.05, 0.3, 0.05, 'k_alu'); },
  umbrella(x, z, m = 'k_fabric_red', y = 0) { this.trim(x, y, z, 0.06, 2.4, 0.06, 'k_white'); this.deco(new THREE.ConeGeometry(1.6, 0.6, 8), m, x, y + 2.5, z); },
  // A line of cars at the kerb: list of [kind, along, colour]; side picks the lane, and the car faces with the traffic.
  curbCars(axis, fixed, side, list, off = 3.35) {
    for (const [kind, at, color] of list) axis === 'x' ? this.car(kind, at, fixed + side * off, side > 0 ? -Math.PI / 2 : Math.PI / 2, color) : this.car(kind, fixed + side * off, at, side > 0 ? 0 : Math.PI, color);
  },
  // Lamps down both pavements of a street, skipping the junctions.
  lamps(axis, fixed, from, to, every, cross = [], w = 9) {
    for (let p = from, i = 0; p <= to; p += every, i++) {
      if (cross.some((c) => Math.abs(c - p) < 8)) continue; const s = i % 2 ? 1 : -1, o = fixed + s * (w / 2 + 0.7);
      axis === 'x' ? this.streetlight(p, o, s > 0 ? -Math.PI / 2 : Math.PI / 2) : this.streetlight(o, p, s > 0 ? Math.PI : 0);
    }
  },
  poolG(x, z, w, d) { // a swimming pool standing a step above the paving
    for (const [i, j, k, l] of [[0, -d / 2, w + 0.8, 0.4], [0, d / 2, w + 0.8, 0.4], [-w / 2, 0, 0.4, d], [w / 2, 0, 0.4, d]]) this.box(x + i, 0, z + j, k, 0.4, l, 'k_white');
    this.trim(x, 0, z, w, 0.06, d, 'k_pool', false); this.deco(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), 'k_glass', x, 0.33, z); this.keep(x - w / 2 - 2, z - d / 2 - 2, x + w / 2 + 2, z + d / 2 + 2);
  },
  fountain(x, z, r = 4, m = 'k_conc_warm') {
    const ring = (R1, h, y) => this.deco(new THREE.LatheGeometry([[R1 - 0.35, 0], [R1, 0], [R1 + 0.08, h * 0.85], [R1 + 0.14, h], [R1 - 0.35, h], [R1 - 0.35, 0.1]].map((p) => new THREE.Vector2(...p)), 40), m, x, y, z);
    ring(r, 0.6, 0); ring(r * 0.42, 0.35, 1.5); this.deco(new THREE.CylinderGeometry(0.3, 0.55, 2.9, 16), m, x, 1.45, z); this.deco(new THREE.SphereGeometry(0.4, 16, 12), 'k_brass', x, 3.1, z);
    this.deco(new THREE.CircleGeometry(r - 0.3, 40).rotateX(-Math.PI / 2), 'k_pool', x, 0.1, z); this.deco(new THREE.CircleGeometry(r - 0.3, 40).rotateX(-Math.PI / 2), 'k_glass', x, 0.45, z);
    for (let i = 0; i < 10; i++) { const a = i * 0.628, c = new THREE.QuadraticBezierCurve3(new V3(0, 0, 0), new V3(Math.cos(a) * r * 0.25, 1.1, Math.sin(a) * r * 0.25), new V3(Math.cos(a) * r * 0.62, -2.4, Math.sin(a) * r * 0.62)); this.deco(new THREE.TubeGeometry(c, 8, 0.045, 5), 'k_glass', x, 2.9, z); }
    this.solidAt(x - r * 0.95, 0, z - r * 0.55, x + r * 0.95, 0.6, z + r * 0.55); this.solidAt(x - r * 0.55, 0, z - r * 0.95, x + r * 0.55, 0.6, z + r * 0.95); this.solidAt(x - 0.6, 0, z - 0.6, x + 0.6, 3, z + 0.6); this.keep(x - r - 3, z - r - 3, x + r + 3, z + r + 3);
  },
  // A wooden pier: deck on piles at 0.55 m with steps up at its landward end. axis 'x' | 'z', dir out to sea.
  pier(x, z, axis, dir, len, w = 5) {
    const ax = axis === 'x', c = dir * len / 2, W = ax ? len : w, D = ax ? w : len, X = x + (ax ? c : 0), Z = z + (ax ? 0 : c);
    this.box(X, 0.3, Z, W, 0.25, D, 'k_plank'); ax ? this.box(x - dir * 0.3, 0, z, 0.6, 0.28, w, 'k_plank') : this.box(x, 0, z - dir * 0.3, w, 0.28, 0.6, 'k_plank');
    for (let i = 2; i < len; i += 4) for (const s of [-1, 1]) { const px = ax ? x + dir * i : x + s * (w / 2 - 0.1), pz = ax ? z + s * (w / 2 - 0.1) : z + dir * i; this.deco(new THREE.CylinderGeometry(0.14, 0.14, 1.9, 8), 'k_bark', px, 0.75, pz); }
    for (const s of [-1, 1]) for (const h of [1.1, 1.55]) this.trim(ax ? X : x + s * (w / 2 - 0.1), h, ax ? z + s * (w / 2 - 0.1) : Z, ax ? len : 0.05, 0.05, ax ? 0.05 : len, 'k_plank');
    this.keep(X - W / 2 - 1, Z - D / 2 - 1, X + W / 2 + 1, Z + D / 2 + 1);
  },
  // A moored motor yacht. ry: heading.
  yacht(x, z, ry = 0, s = 1, stripe = 'k_curtain') {
    const L = 5.6 * s, B = 1.7 * s, sh = new THREE.Shape(); sh.moveTo(-B, -L); sh.lineTo(B, -L); sh.bezierCurveTo(B * 1.12, L * 0.1, B * 0.8, L * 0.6, 0, L); sh.bezierCurveTo(-B * 0.8, L * 0.6, -B * 1.12, L * 0.1, -B, -L);
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 1.25 * s, bevelEnabled: true, bevelSize: 0.12 * s, bevelThickness: 0.12 * s, bevelSegments: 2 }).rotateX(-Math.PI / 2), p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.28 * sat(p.getY(i) / (1.2 * s)); p.setX(i, p.getX(i) * k); } hull.computeVertexNormals();
    this.deco(hull, 'k_white', x, -0.05, z, ry); const at = (f, y, w, h, l, m) => this.deco(new THREE.BoxGeometry(w, h, l), m, x - Math.sin(ry) * f, y, z - Math.cos(ry) * f, ry);
    at(-0.6 * s, 1.75 * s, 2.3 * s, 0.8 * s, 4.4 * s, 'k_white'); at(-0.55 * s, 1.82 * s, 2.34 * s, 0.36 * s, 4.2 * s, stripe); at(-1.1 * s, 2.45 * s, 1.9 * s, 0.6 * s, 2.4 * s, 'k_white'); at(-1.0 * s, 2.5 * s, 1.94 * s, 0.3 * s, 2.2 * s, stripe); at(-1.5 * s, 3.1 * s, 1.7 * s, 0.07 * s, 1.6 * s, 'k_white'); at(-4.4 * s, 1.24 * s, 2.6 * s, 0.06, 1.8 * s, 'k_plank');
    const c = Math.abs(Math.cos(ry)), q = Math.abs(Math.sin(ry)), hx = c * B + q * L * 0.85, hz = c * L * 0.85 + q * B; this.solidAt(x - hx, 0, z - hz, x + hx, 2.4 * s, z + hz);
  },
  lifeguard(x, z, m = 'st_aqua') {
    for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) this.box(x + a, 0, z + b, 0.16, 1.5, 0.16, 'k_plank');
    this.box(x, 1.5, z, 3.4, 0.14, 3.4, 'k_plank'); for (let i = 0; i < 5; i++) this.box(x - 2 - i * 0.36, 0, z, 0.38, 1.35 - i * 0.29, 1.2, 'k_plank');
    this.box(x + 0.5, 1.64, z - 1, 1.9, 1.9, 0.1, m); this.box(x + 0.5, 1.64, z + 1, 1.9, 1.9, 0.1, m); this.box(x + 1.45, 1.64, z, 0.1, 0.9, 2, m); this.trim(x + 1.45, 3.1, z, 0.1, 0.44, 2, m); this.box(x + 0.4, 3.54, z, 2.9, 0.12, 2.9, 'k_white'); this.keep(x - 4, z - 2, x + 2, z + 2);
  },
  container(x, z, rot, color, level = 0) {
    const L = 6.06, H = 2.59, W = 2.44, [w, d] = rot ? [W, L] : [L, W], m = { blue: 'k_tin_blue', red: 'k_tin_red' }[color] || (color.startsWith('k_') ? color : 'cont_' + color);
    this.box(x, level * H, z, w, H, d, m); for (const a of [-1, 1]) for (const b of [-1, 1]) this.trim(x + a * (w / 2 - 0.05), level * H, z + b * (d / 2 - 0.05), 0.16, H + 0.02, 0.16, 'k_dkmetal', false);
    const e = rot ? [0, d / 2 + 0.03] : [w / 2 + 0.03, 0]; for (const o of [-0.7, -0.25, 0.25, 0.7]) this.trim(x + e[0] + (rot ? o : 0), level * H + 0.1, z + e[1] + (rot ? 0 : o), 0.05, H - 0.2, 0.05, 'k_alu', false);
  },
  // An open-sided market stall or bus shelter.
  stall(x, z, w = 3, m = 'k_fabric_red', goods = true, rnd = Math.random) {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.trim(x + a * (w / 2 - 0.06), 0, z + b * 0.94, 0.08, 2.4, 0.08, 'k_plank'); const g = new THREE.PlaneGeometry(w + 0.5, 1.4); for (const s of [-1, 1]) { const q = this.deco(g.clone().rotateX(-Math.PI / 2 + s * 0.42), m, x, 2.62, z + s * 0.62); q.material.side = THREE.DoubleSide; }
    if (goods) { this.box(x, 0, z, w - 0.3, 0.85, 1.1, 'k_plank'); for (let i = 0; i < 6; i++) this.trim(x - w / 2 + 0.45 + i * (w - 0.8) / 5.5, 0.85, z + (rnd() - 0.5) * 0.5, 0.38, 0.12 + rnd() * 0.14, 0.42, ['k_red', 'k_fabric_yellow', 'k_green', 'k_fabric_red', 'k_fabric_teal'][i % 5]); }
    this.keep(x - w / 2 - 1, z - 2, x + w / 2 + 1, z + 2);
  },
  hydrant(x, z) { this.deco(new THREE.CylinderGeometry(0.13, 0.15, 0.6, 10), 'k_red', x, 0.3, z); this.deco(new THREE.SphereGeometry(0.14, 10, 6), 'k_red', x, 0.62, z); this.trim(x, 0.36, z, 0.42, 0.12, 0.12, 'k_red'); this.solidAt(x - 0.15, 0, z - 0.15, x + 0.15, 0.7, z + 0.15); },
  bin(x, z) { this.box(x, 0, z, 0.55, 0.95, 0.55, 'k_green'); this.trim(x, 0.95, z, 0.6, 0.08, 0.6, 'k_black'); },
  dumpster(x, z, alongX = true, m = 'k_green') { this.box(x, 0.12, z, alongX ? 2.2 : 1.2, 1.15, alongX ? 1.2 : 2.2, m); this.trim(x, 1.27, z, alongX ? 2.26 : 1.26, 0.07, alongX ? 1.26 : 2.26, 'k_black'); },
  planter(x, z, w = 2.4, d = 1, rnd = Math.random) { this.box(x, 0, z, w, 0.6, d, 'k_conc'); const n = Math.max(1, Math.round(Math.max(w, d) / 0.8)); for (let i = 0; i < n; i++) this.bush(x + (w > d ? (i - (n - 1) / 2) * 0.8 : 0), z + (w > d ? 0 : (i - (n - 1) / 2) * 0.8), 0.6, rnd() < 0.35 ? 'k_bloom' : 'k_leaf', rnd, 0.5); },
  jersey(x, z, alongX = true) { this.box(x, 0, z, alongX ? 2.4 : 0.5, 0.35, alongX ? 0.5 : 2.4, 'k_conc'); this.box(x, 0.35, z, alongX ? 2.4 : 0.24, 0.5, alongX ? 0.24 : 2.4, 'k_conc'); },
  billboard(x, z, ry, txt, bg = '#e8467c', fg = '#ffffff', y = 4.5, w = 9, h = 4) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 1024, c.height); gr.addColorStop(0, bg); gr.addColorStop(1, '#1b1030'); g.fillStyle = gr; g.fillRect(0, 0, 1024, c.height);
    g.globalAlpha = 0.25; g.fillStyle = '#ffd26a'; g.beginPath(); g.arc(800, c.height * 0.55, 170, 0, 7); g.fill(); g.globalAlpha = 1;
    const lines = txt.split('\n'); g.fillStyle = fg; g.textAlign = 'left'; lines.forEach((l, i) => { g.font = `700 ${i ? 58 : 128}px Rajdhani, "Arial Narrow", Arial`; g.fillText(l, 60, c.height * 0.45 + i * 90, 900); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.deco(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.3), 'k_dkmetal', x, y + h / 2, z, ry); this.deco(new THREE.PlaneGeometry(w, h), own(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 })), x + Math.sin(ry) * 0.17, y + h / 2, z + Math.cos(ry) * 0.17, ry);
    for (const s of [-1, 1]) this.box(x + Math.cos(ry) * s * w * 0.3, 0, z - Math.sin(ry) * s * w * 0.3, 0.3, y, 0.3, 'k_dkmetal');
  },
};

export function installKit(Builder, MATDEFS, aniso) {
  Object.assign(MATDEFS, kitMaterials(aniso));
  Object.assign(Builder.prototype, KIT);
}
