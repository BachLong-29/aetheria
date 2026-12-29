// The message page: ivory in a gold frame on an enamel board, hinged to the ring. Its back is the cover you see first.
// The page itself is an opening in the 3D picture: the real HTML lies behind it, at exactly this place in space.
import { THREE, Forge, TONES, TAU, RAD, arc, circle, plaque, along, lerp, smooth, rng } from '../core/forge.js';
import { acanthus, blade, scroll, shell, rosette, bezel, stone, star, crescent, beads } from './ornament.js';
import { GEMS } from './frame.js';

const { gold, goldSoft, dark, pearl, night, rosework } = TONES;
const EDGE = [[0.56, -0.16], [0.56, -0.02], ...arc(0.525, -0.02, 0.035, 0, 180, 6), [0.47, -0.04]];
const BODY = [[0.3, -0.04], [0.3, 0.0], ...arc(0.265, 0.005, 0.032, 0, 180, 6), [0.225, 0.02], ...arc(0.135, 0.02, 0.088, 0, 180, 12), [0.04, 0.03], ...arc(0.012, 0.03, 0.028, 0, 180, 5), [-0.02, 0.0]];
const BOARD = [[0.0, -0.44], ...arc(0.0, -0.38, 0.06, -90, 0, 4), [0.06, -0.2], ...arc(0.0, -0.2, 0.06, 0, 90, 4), ...arc(-0.075, -0.14, 0.045, 0, 180, 6), [-0.14, -0.15]];
const path = (w, h, c, n) => plaque(w, h, c, n), run = (f, runs, prof, t, o) => runs.forEach((r) => f.moulding(r, prof, t, o));
export const SIZE = { notch: 0.44, frame: 0.56, board: 0.42 };

/** w, h: size of the page in units. plate: width of the category plate. plain: only the frame itself (used to paint art/frame.webp). */
export function buildTablet(w, h, { plate = 2.6, plateH = 0.5, button = { w: 3.4, h: 0.7 }, tall = false, plain = false } = {}) {
  const f = new Forge(40000), e = new Forge(12000), g = new Forge(4000), k = new Forge(30000), c = SIZE.notch, runs = path(w, h, c, 14), X = w / 2, Y = h / 2;
  run(f, runs, EDGE, gold); run(f, runs, BODY, gold);
  runs.forEach((r) => { const L = r.length - 1; let s = 0; const d = r.map((p, i) => { if (i) s += Math.hypot(p.x - r[i - 1].x, p.y - r[i - 1].y); return s; }); e.grid(L, 4, (u, v, q) => { const p = r[Math.round(u * L)], o = lerp(0.48, 0.29, v) * p.k; q.set(p.x + p.nx * o, p.y + p.ny * o, -0.05 + 0.03 * (1 - (2 * v - 1) ** 2)); }, dark, { ao: (u, v) => 0.4 + 0.6 * smooth(0, 0.3, Math.min(v, 1 - v)), uv: (u, v) => [d[Math.round(u * L)] * 11, v * 1.2] }); });
  beads(f, along(runs, 0.232, 0.116).map((p) => ({ x: p.x + p.nx * 0.385, y: p.y + p.ny * 0.385 })), 0.032, goldSoft, { z: -0.022, n: 7 });
  // the board behind, a hand wider on every side
  const b = SIZE.board, W = w + 2 * (0.56 + b), H = h + 2 * (0.56 + b), wide = path(W, H, c + 0.34, 14); run(f, wide, BOARD, gold);
  for (const [z, side] of [[-0.17, 'front'], [-0.42, 'back']]) fill(e, wide, z, rosework, side);
  corners(f, g, w, h, plain); if (!plain) { head(f, e, g, 0, Y + 0.27, plate, plateH); base(f, g, 0, -Y - 0.27, button); cover(k, g, W, H, c + 0.34, tall); }
  return { gold: f.build(), enamel: e.build(), gems: g.build(), cover: k.build(), W, H };
}

/** Fills an outline made of runs, fanned from its middle in rings so the engraving has something to follow. */
function fill(f, runs, z, t, side) { const pts = runs.flatMap((r) => r.slice(0, -1)); pts.push(pts[0]); const L = pts.length - 1; f.grid(L, 10, (u, v, q) => { const p = pts[Math.round(u * L)]; q.set(p.x * v, p.y * v, z); }, t, { side, loopU: true, ao: (u, v) => 0.55 + 0.45 * smooth(1.0, 0.86, v), uv: (u, v, q) => [q.x, q.y] }); }

function corners(f, g, w, h, all) {
  const X = w / 2, Y = h / 2; for (const [sx, sy, k] of [[-1, 1, 0], [-1, -1, 1], [1, -1, 2], [1, 1, 3]]) f.at(sx * X, sy * Y, 0, { flip: sx < 0, rz: 0 }, () => f.at(0, 0, 0, { sy: sy, s: 1 }, () => {
    for (const m of [0, 1]) f.at(0, 0, 0, m ? { rz: -Math.PI / 2, flip: true } : {}, () => { scroll(f, { x: 0.42, y: -0.18, z: 0.04, a: -1.72, len: 1.75, k0: -0.5, k1: 17, pow: 3.4, r: 0.06, leaves: 5, size: 0.5 }); });
    shell(f, { x: 0.14, y: 0.14, z: 0.04, a: Math.PI / 4, r: 0.72, n: 7, open: 2.1, w: 0.13 });
    if (k !== 3 || all) { bezel(f, { x: -0.02, y: -0.02, z: 0.1, rx: 0.2, claws: 6 }); stone(g, { x: sx * X - sx * 0.02, y: sy * Y - sy * 0.02, z: 0.14, rx: 0.185, tone: [GEMS.rose, GEMS.cyan, GEMS.amber, GEMS.violet][k], n: 10 }); }
  }));
}
/** The plate that names the kind of news. Its lettering is HTML. */
function head(f, e, g, x, y, w, h) {
  const pill = capsule(x, y, w, h), z = 0.17; f.moulding(pill, [[0.13, -0.2], [0.13, 0.0], ...arc(0.075, 0.0, 0.055, 0, 180, 8), [0.0, 0.0], ...arc(-0.02, 0.005, 0.018, 0, 180, 4), [-0.05, -0.02]].map(([a, b]) => [a, b + z]), gold, { loop: true });
  e.grid(pill.length - 1, 5, (u, v, q) => { const p = pill[Math.round(u * (pill.length - 1))], k = v; q.set(x + (p.x - x) * k, y + (p.y - y) * k, z + 0.03 * (1 - k * k) - 0.01); }, night, { ao: (u, v) => 1 - 0.5 * v ** 4, uv: () => [0, 0] });
  for (const s of [1, -1]) f.at(x + s * (w / 2 + 0.1), y, z - 0.04, { flip: s < 0 }, () => { scroll(f, { x: -0.04, y: 0.02, a: 0.5, len: 1.5, k0: -0.9, k1: 17, pow: 3, r: 0.052, leaves: 5, size: 0.42 }); scroll(f, { x: -0.04, y: -0.02, a: -0.45, len: 1.05, k0: 0.6, k1: -19, pow: 3, r: 0.042, leaves: 3, size: 0.32, calyx: false }); });
  shell(f, { x, y: y + h / 2 + 0.05, z: z - 0.02, r: 0.5, n: 7, open: 2.4, w: 0.13 }); bezel(f, { x, y: y + h / 2 + 0.07, z: z + 0.04, rx: 0.12, claws: 4 }); stone(g, { x, y: y + h / 2 + 0.07, z: z + 0.07, rx: 0.11, tone: GEMS.coral, n: 8 });
}
/** The seat of the main button: two winged scrolls that hold the jewel. */
function base(f, g, x, y, b) {
  const pill = capsule(x, y, b.w + 0.1, b.h + 0.1), z = 0.08; f.moulding(pill, [[0.14, -0.2], [0.14, 0.0], ...arc(0.08, 0.0, 0.06, 0, 180, 8), [0.0, -0.02], [-0.06, -0.1]].map(([a, c]) => [a, c + z]), gold, { loop: true });
  for (const s of [1, -1]) f.at(x + s * (b.w / 2 + 0.12), y, z - 0.02, { flip: s < 0 }, () => { scroll(f, { x: -0.02, y: 0.0, a: -0.3, len: 1.9, k0: 0.7, k1: 15, pow: 3.2, r: 0.062, leaves: 6, size: 0.52 }); scroll(f, { x: -0.06, y: -0.12, a: -0.8, len: 1.15, k0: 0.3, k1: 18, pow: 2.8, r: 0.046, leaves: 4, size: 0.36, calyx: false }); });
}
export const capsule = (x, y, w, h, n = 14) => { const r = h / 2, a = w / 2 - r, out = []; const put = (cx, a0) => { for (let i = 0; i <= n; i++) { const t = a0 + (i / n) * Math.PI, c = Math.cos(t), s = Math.sin(t); out.push({ x: cx + c * r, y: y + s * r, nx: c, ny: s }); } }; put(x + a, -Math.PI / 2); put(x - a, Math.PI / 2); out.push({ ...out[0] }); return out; };

/** The outside of the closed artifact: a sun of gold on engraved enamel, moon and star in the middle. */
function cover(f, g, W, H, c, tall) {
  f.at(0, 0, -0.42, { ry: Math.PI, rz: tall ? Math.PI : 0 }, () => { // a tall locket opens downward, so its cover is drawn the other way up
    run(f, path(W - 0.02, H - 0.02, c, 12), [[0.05, -0.05], [0.05, 0.02], ...arc(-0.02, 0.02, 0.07, 0, 180, 8), [-0.1, 0]], gold); run(f, path(W - 0.74, H - 0.74, c, 12), [[0.06, 0], ...arc(0.03, 0.0, 0.03, 0, 180, 5), [-0.02, 0], ...arc(-0.1, 0.0, 0.06, 0, 180, 8), [-0.18, 0]], gold);
    beads(f, along(path(W - 1.3, H - 1.3, c, 12), 0.2, 0.1), 0.03, goldSoft, { n: 6 });
    const R = Math.min(W, H) * 0.24, ring = circle(R, 96).map((p) => ({ ...p })); f.moulding(ring, [[0.2, 0], ...arc(0.16, 0.02, 0.04, 0, 180, 6), [0.1, 0.02], ...arc(0.0, 0.02, 0.09, 0, 180, 10), [-0.12, 0]], gold, { loop: true }); beads(f, circle(R + 0.29, 60).slice(0, 60), 0.045, pearl, { n: 8 });
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, l = i % 4 === 0 ? 0.95 : i % 2 === 0 ? 0.62 : 0.38; blade(f, { x: Math.cos(a) * (R + 0.4), y: Math.sin(a) * (R + 0.4), a, len: l * R * 0.62, w: 0.085, roll: 0.1, n: 7, nv: 4 }); }
    crescent(f, { x: 0, y: -0.06, z: 0.08, R: R * 0.62, thick: 0.4, deep: 0.3, from: -205, to: 25 }); star(f, 0, R * 0.16, 0.1, R * 0.52, goldSoft, { long: 1.2, h: 0.3 });
    for (const sx of [1, -1]) for (const sy of [1, -1]) f.at(sx * (W / 2 - 0.7), sy * (H / 2 - 0.7), 0.02, { flip: sx < 0, sy, s: 1 }, () => { for (const m of [0, 1]) f.at(0, 0, 0, m ? { rz: -Math.PI / 2, flip: true } : {}, () => scroll(f, { x: -0.1, y: -0.3, a: -1.75, len: 2.2, k0: 0.5, k1: -14, pow: 3.4, r: 0.07, leaves: 6, size: 0.6 })); shell(f, { x: -0.08, y: -0.08, z: 0.0, a: -2.356, r: 1.0, n: 7, open: 1.5, w: 0.15 }); rosette(f, { x: -0.08, y: -0.08, z: 0.05, r: 0.26, n: 8 }); });
  });
}
const HOT = new THREE.Color('#ff4fa0');
/** The jewel you press, and the medallion that closes. Each is its own object so it can move by itself. */
export function buildButton(w, h) { const g = new Forge(3000), f = new Forge(2000), pill = capsule(0, 0, w, h), L = pill.length - 1; g.grid(L, 8, (u, v, q) => { const p = pill[Math.round(u * L)], k = Math.pow(v, 0.75), lip = Math.min(1, (1 - v) * 3.2); q.set(p.x * lerp(1, 1, k) * (v < 1 ? lerp((w / 2 - h * 0.42 * (1 - v)) / (w / 2), 1, v) : 1) * v, p.y * v, 0.13 * Math.sqrt(1 - (1 - lip) ** 2)); }, TONES.violet, { uv: () => [0, 0], paint: (u, v, q, o) => { const y = q.y / h + 0.5; o.c.setRGB(lerp(0.13, 0.50, y), lerp(0.02, 0.13, y), lerp(0.52, 0.95, y)).lerp(HOT, 0.75 * Math.exp(-((q.x / w) ** 2) * 9) * (1 - y * 0.75)); o.metal = 0.12; o.rough = 0.16; o.ao = 1 - 0.5 * v ** 6; } }); f.moulding(pill, [[0.045, -0.12], [0.045, 0.0], ...arc(0.012, 0.0, 0.032, 0, 180, 6), [-0.03, -0.01]], goldSoft, { loop: true }); return { enamel: g.build(), gold: f.build() }; }
export function buildMedal(r) { const f = new Forge(6000), e = new Forge(800), ring = circle(r, 56); f.moulding(ring, [[0.02, -0.2], [0.02, 0], ...arc(-r * 0.12, 0.0, r * 0.13, 0, 180, 9), [-r * 0.27, -0.01], ...arc(-r * 0.3, 0.0, r * 0.03, 0, 180, 4), [-r * 0.35, -0.03]], gold, { loop: true }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; blade(f, { x: Math.cos(a) * r * 0.96, y: Math.sin(a) * r * 0.96, z: -0.1, a, len: r * (i % 2 ? 0.34 : 0.5), w: r * 0.13, roll: 0.2, n: 6, nv: 4 }); }
  e.grid(5, 40, (u, v, q) => { const a = v * TAU; q.set(Math.cos(a) * u * r * 0.68, Math.sin(a) * u * r * 0.68, 0.02 + 0.05 * r * (1 - u * u)); }, dark, { loopV: true, ao: (u) => 1 - 0.55 * u ** 4, uv: (u, v) => [v * 24, u] }); return { gold: f.build(), enamel: e.build() }; }
export function buildCross(r) { const f = new Forge(800); for (const s of [1, -1]) f.bar(Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * 2 - 1; return { x: t * r * 0.33, y: t * r * 0.33 * s, z: 0.1 * r + 0.06 }; }), (t) => r * 0.075 * Math.pow(Math.sin(Math.PI * clampIn(t)), 0.35), goldSoft, { n: 8 }); return f.build(); }
const clampIn = (t) => 0.02 + t * 0.96;
