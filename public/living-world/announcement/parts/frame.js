// The moon gate: a round window in a heavy gold ring, with enamel, stones and scrollwork. The hero lives behind it.
import { THREE, Forge, TONES, tone, TAU, RAD, arc, circle, along, lerp, smooth, rng } from '../core/forge.js';
import { acanthus, blade, scroll, shell, rosette, bezel, stone, star, crescent, beads } from './ornament.js';

export const WINDOW = 2.0, RIM = 3.02;
const { gold, goldSoft, dark, pearl } = TONES, OUTER = [[3.1, -0.5], [3.1, -0.12], ...arc(3.03, -0.12, 0.07, 0, 90, 5), [3.0, -0.045], ...arc(2.81, -0.03, 0.18, 4, 176, 16), [2.615, -0.02], ...arc(2.58, -0.005, 0.034, 0, 180, 6), [2.54, -0.06]];
const INNER = [[2.19, -0.06], [2.185, -0.01], ...arc(2.15, 0.0, 0.034, 0, 180, 6), [2.1, -0.01], [2.1, 0.03], ...arc(2.045, 0.04, 0.052, 0, 180, 9), [1.99, -0.02], [2.0, -0.1]];
export const GEMS = { rose: tone('#ff4f9f', '#6d1053', 0, 0.05), violet: tone('#8347ff', '#2b0b70', 0, 0.05), cyan: tone('#38c9e6', '#0b4d74', 0, 0.05), coral: tone('#ff7a5c', '#7a2326', 0, 0.05), amber: tone('#ffb13d', '#8a4310', 0, 0.05) };

export function buildRing() {
  const f = new Forge(60000), e = new Forge(6000), g = new Forge(4000), path = circle(1, 168).map((p) => ({ ...p, x: 0, y: 0 }));
  f.moulding(path, OUTER, gold, { loop: true }); f.moulding(path, INNER, gold, { loop: true });
  // enamel channel, engraved with sunrays
  e.grid(168, 6, (u, v, q) => { const a = u * TAU, r = lerp(2.55, 2.18, v); q.set(Math.cos(a) * r, Math.sin(a) * r, -0.055 + 0.055 * (1 - (2 * v - 1) ** 2)); }, dark, { loopU: true, ao: (u, v) => 0.35 + 0.65 * smooth(0, 0.22, Math.min(v, 1 - v)), uv: (u, v) => [u * 180, v * 1.5] });
  // the deep wall of the window
  f.moulding(path, [[2.0, -0.1], [2.0, -0.95]], TONES.night, { loop: true, side: 'keep', paint: (u, v, p, o) => { const k = Math.abs(((u * 24) % 1) - 0.5) < 0.05; if (k) { o.c.copy(gold.hi); o.metal = 1; o.rough = 0.25; } } });
  // twelve hours: stones at the quarters, stars and studs between them, joined by a fine line like a constellation
  const r = rng(5), R = 2.365; for (let i = 0; i < 12; i++) { const a = (i * 30 + 90) * RAD, x = Math.cos(a) * R, y = Math.sin(a) * R; if (i % 3 === 0) { bezel(f, { x, y, z: 0, rx: 0.15, claws: 4 }); stone(g, { x, y, z: 0.03, rx: 0.135, n: 8, h: 0.62, tone: [GEMS.cyan, GEMS.rose, GEMS.amber, GEMS.violet][i / 3] }); } else star(f, x, y, 0.0, 0.17, goldSoft, { n: 4, turn: a - Math.PI / 2, h: 0.34 });
    const spots = [0, 6, 13, 19, 25, 30].map((d, k) => { const b = (i * 30 + 90 + d) * RAD, q = R + (k % 5 ? (r() - 0.5) * 0.2 : 0); return { x: Math.cos(b) * q, y: Math.sin(b) * q, z: 0.003 }; });
    f.bar(spots.slice(0, 6), () => 0.007, goldSoft, { n: 5 }); spots.slice(1, 5).forEach((p) => f.dome(p.x, p.y, 0, 0.022, 0.03, goldSoft, { n: 8, rings: 3 })); }
  beads(f, circle(3.16, 132).slice(0, 132), 0.052, pearl, { z: -0.16, h: 1.05, n: 9 }); // pearls around the edge
  // short rays, long rays: the ring is also a sun
  for (let i = 0; i < 48; i++) { const a = ((i + 0.5) / 48) * TAU, big = i % 2 === 0, l = big ? 0.4 : 0.24; blade(f, { x: Math.cos(a) * 3.12, y: Math.sin(a) * 3.12, z: -0.3, a, len: l, w: big ? 0.075 : 0.055, roll: 0.12, tone: gold, n: 6, nv: 4 }); }
  // ribbons of gold bind the big bar
  for (let i = 0; i < 8; i++) { const a = (i * 45 + 22.5) * RAD; for (const d of [-0.052, 0, 0.052]) { const c = a + d; f.at(Math.cos(c) * 2.81, Math.sin(c) * 2.81, -0.03, { rz: c }, () => f.bar(Array.from({ length: 15 }, (_, k) => { const b = (k / 14) * Math.PI; return { x: Math.cos(b) * 0.19, y: 0, z: Math.sin(b) * 0.19, up: UP }; }), () => (d ? 0.022 : 0.034), goldSoft, { n: 7 })); } }
  crown(f, g); foot(f, g); for (const s of [1, -1]) flank(f, g, s);
  return { gold: f.build(), enamel: e.build(), gems: g.build() };
}

const UP = new THREE.Vector3(0, 1, 0);
/** On top: two scrolls carry a crescent with a stone between its horns. */
function crown(f, g) {
  for (const s of [1, -1]) f.at(0, 0, 0, { flip: s < 0 }, () => { scroll(f, { x: 0.12, y: 3.12, z: 0.06, a: 0.3, len: 2.5, k0: -0.55, k1: 15, pow: 3.2, r: 0.08, leaves: 6, size: 0.66 }); scroll(f, { x: 0.2, y: 3.2, z: 0.14, a: 0.95, len: 1.25, k0: -1.2, k1: 20, pow: 2.6, r: 0.05, leaves: 4, size: 0.4, calyx: false }); });
  shell(f, { x: 0, y: 2.92, z: 0.16, r: 0.62, n: 7, open: 2.5, w: 0.13 }); bezel(f, { x: 0, y: 2.86, z: 0.2, rx: 0.2, ry: 0.26, claws: 4 }); stone(g, { x: 0, y: 2.86, z: 0.24, rx: 0.18, ry: 0.24, tone: GEMS.rose, n: 10 });
  crescent(f, { x: 0, y: 4.14, z: 0.16, R: 0.4, thick: 0.44, deep: 0.36, from: -215, to: 35, tone: goldSoft }); star(f, 0, 4.26, 0.16, 0.3, goldSoft, { long: 1.45, back: true, h: 0.3 });
}
/** Below: a shell, a large stone and two wide scrolls that stand on the clouds. */
function foot(f, g) {
  for (const s of [1, -1]) f.at(0, 0, 0, { flip: s < 0 }, () => { scroll(f, { x: 0.2, y: -3.14, z: 0.1, a: -0.42, len: 3.2, k0: 0.5, k1: 13, pow: 3.6, r: 0.1, leaves: 7, size: 0.76 }); scroll(f, { x: 0.15, y: -3.24, z: 0.18, a: -0.95, len: 1.5, k0: 0.1, k1: 17, pow: 2.8, r: 0.062, leaves: 4, size: 0.46, calyx: false }); });
  shell(f, { x: 0, y: -2.92, z: 0.18, a: -Math.PI / 2, r: 0.86, n: 9, open: 2.7, w: 0.15 }); bezel(f, { x: 0, y: -2.84, z: 0.24, rx: 0.3, ry: 0.36, claws: 6 }); stone(g, { x: 0, y: -2.84, z: 0.28, rx: 0.27, ry: 0.33, tone: GEMS.violet, n: 12 });
}
/** At both sides: a tall scroll that follows the ring. */
function flank(f, g, s) {
  f.at(0, 0, 0, { flip: s < 0 }, () => { scroll(f, { x: 2.72, y: -1.62, z: 0.06, a: 0.72, len: 3.0, k0: 0.85, k1: -13.5, pow: 3.6, r: 0.085, leaves: 6, size: 0.66 }); scroll(f, { x: 2.7, y: -1.6, z: 0.12, a: -0.75, len: 1.9, k0: -1.1, k1: 15, pow: 2.9, r: 0.07, leaves: 4, size: 0.52, calyx: false }); rosette(f, { x: 2.8, y: -1.52, z: 0.18, r: 0.27, n: 7 }); });
}
