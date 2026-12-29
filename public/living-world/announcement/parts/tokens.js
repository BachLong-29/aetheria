// Small objects for the message rows. They float over the page as real things and turn when you point at their row.
import { THREE, Forge, TONES, tone, TAU, RAD, arc, circle } from '../core/forge.js';
import { shell, star, crescent, bezel, stone, blade, beads } from './ornament.js';
import { GEMS } from './frame.js';

const { gold, goldSoft, violet, dark, pearl } = TONES;
const rrect = (w, r, n = 5) => { const out = [], a = w / 2 - r; [[a, a, 0], [-a, a, 90], [-a, -a, 180], [a, -a, 270]].forEach(([x, y, d]) => { for (let i = 0; i <= n; i++) { const t = (d + (i / n) * 90) * RAD; out.push({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r, nx: Math.cos(t), ny: Math.sin(t) }); } }); out.push({ ...out[0] }); return out; };
const stand = { rx: -Math.PI / 2 };
function chest() {
  const body = { gold: new Forge(3000), enamel: new Forge(600) }, lid = { gold: new Forge(4000), enamel: new Forge(600), gems: new Forge(200) }, box = rrect(1.16, 0.12), top = rrect(1.3, 0.14), wine = tone('#a24be0', '#3a0f7a', 0.3, 0.24);
  body.enamel.at(0, -0.62, 0, stand, (e) => { e.moulding(box, [[0, 0.02], [0, 0.72]], wine, { loop: true, side: 'out' }); }); body.gold.at(0, -0.62, 0, stand, (f) => { f.moulding(box, [[0.05, 0], ...arc(0, 0.05, 0.05, 0, 90, 4), [0, 0.12]], gold, { loop: true, side: 'out' }); f.moulding(box, [[0.035, 0.6], [0.035, 0.68], [0, 0.72]], gold, { loop: true, side: 'out' }); }); for (const a of [0, 90, 180, 270]) body.gold.at(0, 0, 0, { ry: a * RAD }, (f) => f.grid(1, 2, (u, v, q) => q.set((v - 0.5) * 0.26, -0.6 + u * 0.7, 0.592 + 0.012 * (1 - (v * 2 - 1) ** 2)), goldSoft));
  lid.enamel.at(0, 0, 0, stand, (e) => { e.moulding(top, [[0, 0.02], [0, 0.18], ...arc(-0.1, 0.18, 0.1, 0, 90, 4)], wine, { loop: true, side: 'out' }); e.grid(top.length - 1, 3, (u, v, q) => { const p = top[Math.round(u * (top.length - 1))]; q.set(p.x * v * 0.86, p.y * v * 0.86, 0.28 + 0.03 * (1 - v)); }, wine); }); lid.gold.at(0, 0, 0, stand, (f) => f.moulding(top, [[0.04, 0], [0.04, 0.03], ...arc(0, 0.03, 0.04, 0, 180, 5)], gold, { loop: true, side: 'out' }));
  for (const a of [0, 90]) lid.gold.at(0, 0, 0, { ry: a * RAD }, (f) => f.grid(12, 2, (u, v, q) => { const x = u * 2 - 1, k = Math.min(1, (1 - Math.abs(x)) * 5); q.set((v - 0.5) * 0.26, 0.02 + 0.30 * Math.sqrt(1 - (1 - k) ** 2) , x * 0.672); }, goldSoft, { side: 'out' }));
  for (const s of [1, -1]) lid.gold.at(0, 0.34, 0, { flip: s < 0 }, (f) => { const loop = Array.from({ length: 23 }, (_, i) => { const t = i / 22, a = t * TAU * 0.92 + 0.1; return { x: 0.34 * (1 - Math.cos(a)) * 0.95, y: 0.30 * Math.sin(a) * (0.5 + 0.5 * t) + 0.16 * (1 - Math.cos(a)) * 0.5, z: 0.06 * Math.sin(a) }; }); f.bar(loop, (t) => 0.095 * (0.55 + 0.45 * Math.sin(Math.PI * t)), goldSoft, { n: 9, deep: 0.45 }); blade(f, { x: 0.05, y: 0.0, z: 0.12, a: -0.35, len: 0.62, w: 0.1, k1: -1.6, roll: 0.3, tone: goldSoft }); }); lid.gold.ball(0, 0.4, 0.05, 0.13, gold, { n: 12 }); stone(lid.gems, { x: 0, y: 0.4, z: 0.15, rx: 0.08, tone: GEMS.cyan, n: 8 }); return { body, lid };
}
/** Drawn twice, back to back, because these turn all the way round. */
const both = (draw) => { const set = { gold: new Forge(6000), enamel: new Forge(800), gems: new Forge(400) }; for (const ry of [0, Math.PI]) draw(new Proxy({}, { get: (_, k) => (fn) => set[k].at(0, 0, 0, { ry }, fn) })); return set; };
const sun = () => both((on) => { const c = circle(0.56, 40);
  on.gold((f) => { f.moulding(c, [[0.08, -0.02], [0.08, 0.04], ...arc(0, 0.03, 0.075, 0, 180, 8), [-0.08, 0.0]], gold, { loop: true }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + Math.PI / 12; blade(f, { x: Math.cos(a) * 0.6, y: Math.sin(a) * 0.6, z: 0.0, a, len: i % 2 ? 0.26 : 0.4, w: 0.085, roll: 0.16, n: 6, nv: 5 }); } star(f, 0, 0, 0.06, 0.5, goldSoft, { long: 1.1, h: 0.4 }); bezel(f, { x: 0, y: 0, z: 0.2, rx: 0.12 }); });
  on.enamel((e) => e.grid(3, 32, (u, v, q) => q.set(Math.cos(v * TAU) * u * 0.52, Math.sin(v * TAU) * u * 0.52, 0.02 + 0.02 * (1 - u)), dark, { loopV: true, uv: (u, v) => [v * 20, u] })); on.gems((g) => stone(g, { x: 0, y: 0, z: 0.22, rx: 0.11, tone: GEMS.rose, n: 8 })); });
const moon = () => both((on) => { on.gold((f) => { if (f.M.elements[0] > 0) { crescent(f, { x: 0.02, y: 0.02, R: 0.66, thick: 0.6, deep: 0.42, from: 62, to: 318, groove: 0.18, n: 44 }); star(f, 0.62, -0.44, 0, 0.15, goldSoft, { back: true }); star(f, 0.58, 0.60, 0, 0.12, goldSoft, { back: true }); } const x = f.M.elements[0] > 0 ? 0.3 : -0.3; star(f, x, 0.10, 0.02, 0.34, goldSoft, { long: 1.2, h: 0.34 }); bezel(f, { x, y: 0.10, z: 0.1, rx: 0.075 }); }); on.gems((g) => stone(g, { x: g.M.elements[0] > 0 ? 0.3 : -0.3, y: 0.10, z: 0.12, rx: 0.07, tone: GEMS.violet, n: 8 })); });
const spark = () => both((on) => { on.gold((f) => { star(f, 0, 0, 0, 0.8, goldSoft, { long: 1.2, h: 0.34 }); star(f, 0, 0, -0.02, 0.44, gold, { turn: Math.PI / 4, h: 0.3 }); bezel(f, { x: 0, y: 0, z: 0.2, rx: 0.17 }); }); on.gems((g) => stone(g, { x: 0, y: 0, z: 0.22, rx: 0.155, tone: GEMS.coral, n: 10 })); });

/** name: gift, relic, moon or anything else for a star. mats: { gold, enamel, gems } */
export function token(name, mats) {
  const root = new THREE.Group(), put = (set, to) => { for (const k of ['gold', 'enamel', 'gems']) if (set[k]?.n) { const m = new THREE.Mesh(set[k].build(), mats[k]); m.castShadow = m.receiveShadow = true; to.add(m); } }; root.userData = {};
  if (name === 'gift') { const { body, lid } = chest(), top = new THREE.Group(), tilt = new THREE.Group(); put(body, tilt); put(lid, top); top.position.y = 0.1; tilt.add(top); tilt.rotation.set(0.42, -0.5, 0); tilt.scale.setScalar(0.78); root.add(tilt); root.userData.lid = top; }
  else put(name === 'relic' ? sun() : name === 'moon' ? moon() : spark(), root); return root;
}
