// The hero: a herald of the dawn. A star-crowned owl of violet, rose and ivory feathers, original to this project.
// It looks at you, blinks, breathes, and unfolds its wings feather by feather.
import { THREE, Forge, TONES, tone, TAU, RAD, arc, circle, curl, clamp, lerp, smooth, rng } from '../core/forge.js';
import { metalwork, gem, finish, U } from '../core/surfaces.js';
import { Plumage, plumage, quill, streamer, tailfeather, KIND } from './feathers.js';
import { blade, scroll, shell, bezel, stone, star, crescent, rosette } from './ornament.js';
import { GEMS } from './frame.js';

const { gold, goldSoft, pearl } = TONES, V = (x, y, z) => new THREE.Vector3(x, y, z);
const HEAD = { x: 0, y: 1.02, z: 0.12, rx: 0.9, ry: 0.77, rz: 0.72 }, EYE = { x: 0.335, y: 0.04, z: 0.585, r: 0.262 };

// ── Head ────────────────────────────────────────────────────────────────────
/** Outline of the face: a soft heart. */
const heart = (a) => { const s = Math.sin(a), c = Math.cos(a); return 0.70 + 0.05 * Math.abs(c) - 0.15 * Math.pow(Math.max(0, s), 10) + 0.03 * s * s * (s < 0 ? 1 : 0) - 0.05 * Math.abs(Math.sin(a * 2)) * (s < 0 ? 0.6 : 0); };
const onHead = (x, y) => HEAD.rz * Math.sqrt(Math.max(0.02, 1 - (x / HEAD.rx) ** 2 - (y / HEAD.ry) ** 2));
function face() {
  const f = new Forge(4000), t = tone('#fff0e0', '#b98ad0', 0, 0.62), pink = new THREE.Color('#ff9fb4'), lilac = new THREE.Color('#d9c3fb'), dusk = new THREE.Color('#8f6bd8');
  f.grid(18, 72, (u, v, q) => { const a = v * TAU, r = heart(a) * u, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.94 - 0.02; let z = onHead(x * 0.93, y * 0.93) + 0.03; for (const s of [1, -1]) { const d = Math.hypot(x - s * EYE.x, (y - EYE.y) * 1.02); z -= 0.17 * Math.exp(-(d * d) / 0.075); } z += 0.055 * smooth(0.72, 0.95, u) - 0.11 * smooth(0.95, 1, u) + 0.09 * Math.exp(-(x * x) / 0.012) * smooth(0.45, -0.1, y) * smooth(-0.55, -0.1, y); q.set(x, y, z); }, t,
    { loopV: true, paint: (u, v, q, o) => { const cheek = Math.exp(-(((Math.abs(q.x) - 0.44) ** 2) / 0.03 + ((q.y + 0.3) ** 2) / 0.018)); o.c.lerp(lilac, smooth(0.62, 1.0, u) * 0.75).lerp(dusk, smooth(0.93, 1.0, u) * 0.55).lerp(pink, cheek); let near = 1; for (const s of [1, -1]) near = Math.min(near, smooth(0.2, 0.42, Math.hypot(q.x - s * EYE.x, q.y - EYE.y))); o.c.lerp(dusk, (1 - near) * 0.75); o.ao = 0.55 + 0.45 * near; } }); return f.build();
}
/** Gold on the head: beak, circlet and the star it carries. */
function regalia() {
  const f = new Forge(9000), g = new Forge(800);
  f.bar(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { x: 0, y: -0.06 - 0.3 * t - 0.03 * t * t, z: 0.79 + 0.15 * Math.sin(t * 2.2) - 0.07 * t * t }; }), (t) => 0.092 * Math.pow(1 - t, 0.62) * (0.7 + 0.3 * smooth(0, 0.2, t)) + 0.004, gold, { n: 14, deep: 1.15, groove: 0 });
  const band = Array.from({ length: 41 }, (_, i) => { const t = i / 20 - 1, a = t * 1.9, y = 0.52 + 0.16 * Math.cos(t * 1.9) - 0.09 * Math.exp(-(t * t) / 0.015), k = Math.sqrt(Math.max(0.05, 1 - (y / (HEAD.ry * 1.12)) ** 2)); return { x: Math.sin(a) * HEAD.rx * 1.05 * k, y, z: Math.cos(a) * HEAD.rz * 1.1 * k + 0.05 }; });
  f.bar(band, (t) => 0.026 + 0.012 * Math.sin(Math.PI * t), gold, { n: 8, groove: 0.2 }); f.bar(band.map((p) => ({ x: p.x * 0.985, y: p.y + 0.062, z: p.z * 0.98 })), () => 0.013, goldSoft, { n: 6 });
  for (let i = 1; i < 10; i++) for (const s of [1, -1]) { const p = band[20 + s * i * 2]; f.dome(p.x, p.y + 0.034, p.z + 0.012, 0.017, 0.024, goldSoft, { n: 7, rings: 3 }); }
  const m = band[20]; f.at(m.x, m.y + 0.13, m.z + 0.07, { rx: -0.32 }, () => { for (const s of [1, -1]) f.at(0, 0, 0, { flip: s < 0 }, () => { blade(f, { x: 0.05, y: -0.02, a: 0.5, len: 0.4, w: 0.07, k1: 2.2, roll: 0.2 }); blade(f, { x: 0.05, y: 0.02, a: 0.95, len: 0.34, w: 0.06, k1: 1.6, roll: 0.2 }); blade(f, { x: 0.05, y: -0.06, a: 0.05, len: 0.34, w: 0.055, k1: 2.6, roll: 0.2 }); }); star(f, 0, 0.04, 0.03, 0.27, goldSoft, { long: 1.55, h: 0.34 }); bezel(f, { x: 0, y: 0.03, z: 0.07, rx: 0.085 }); }); g.at(m.x, m.y + 0.13, m.z + 0.07, { rx: -0.32 }, () => stone(g, { x: 0, y: 0.03, z: 0.085, rx: 0.08, tone: GEMS.cyan, n: 8 }));
  return { gold: f.build(), gems: g.build() };
}
/** A gold collar with a drop, and the feet that hold the moon. */
function dressing() {
  const f = new Forge(12000), g = new Forge(900), line = Array.from({ length: 33 }, (_, i) => { const a = (i / 32 - 0.5) * 3.5; return { x: Math.sin(a) * 0.74, y: 0.34 - 0.36 * Math.cos(a), z: Math.cos(a) * 0.72 + 0.16 }; });
  f.bar(line, (t) => 0.018 + 0.03 * Math.sin(Math.PI * t), gold, { n: 9, groove: 0.25 }); line.forEach((p, i) => { if (i % 2 && i > 3 && i < 29) f.ball(p.x * 1.0, p.y - 0.075, p.z + 0.02, 0.028, pearl, { n: 8 }); });
  f.at(0, -0.1, 0.93, { rx: 0.1 }, () => { shell(f, { x: 0, y: -0.02, z: 0, a: -Math.PI / 2, r: 0.42, n: 7, open: 2.6, w: 0.1 }); bezel(f, { x: 0, y: 0, z: 0.05, rx: 0.13, ry: 0.16, claws: 4 }); }); g.at(0, -0.1, 0.93, { rx: 0.1 }, () => stone(g, { x: 0, y: 0, z: 0.075, rx: 0.12, ry: 0.15, tone: GEMS.rose, n: 10 }));
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.42; f.bar(Array.from({ length: 10 }, (_, k) => { const t = k / 9; return { x: s * 0.3 + Math.sin(a) * 0.3 * Math.sin(t * 2.0), y: -1.44 + 0.1 * Math.sin(t * 3.0) - 0.26 * t * t, z: 0.34 + 0.22 * Math.sin(t * 2.5) * Math.cos(a) }; }), (t) => 0.066 * (1 - t * t * 0.86), gold, { n: 9 }); }
  return { gold: f.build(), gems: g.build() };
}
/** What it stands on: a crescent moon with engraved horns and hanging charms. */
export function buildPerch() {
  const f = new Forge(12000), g = new Forge(1500); f.at(0, 0, 0, {}, () => { crescent(f, { x: 0, y: 1.2, R: 1.72, thick: 0.34, deep: 0.36, from: -172, to: -8, groove: 0.26, n: 72 }); });
  for (let i = 0; i < 15; i++) { const a = (-90 + (i - 7) * 8.6) * RAD, r = 1.72; if (i % 2 === 0) { f.dome(Math.cos(a) * r, 1.2 + Math.sin(a) * r, 0.29 * Math.sin(Math.PI * (0.5 + (i - 7) / 19)), 0.05, 0.06, pearl, { n: 10 }); } else star(f, Math.cos(a) * r, 1.2 + Math.sin(a) * r, 0.27 * Math.sin(Math.PI * (0.5 + (i - 7) / 19)), 0.1, goldSoft, { turn: a + Math.PI / 2 }); }
  for (const s of [1, -1]) { const a = (s > 0 ? -8 : -172) * RAD; star(f, Math.cos(a) * 1.72, 1.2 + Math.sin(a) * 1.72 + 0.1, 0, 0.2, goldSoft, { back: true, long: 1.3 }); }
  return { gold: f.build(), gems: g.build() };
}
const EYES = /* glsl */`
  vec3 p = normalize(vIn); vec2 e = p.xy; float r = length(e), a = atan(e.y, e.x), front = step(0.0, p.z);
  float iris = 1.0 - smoothstep(0.86, 0.885, r); float rays = 0.5 + 0.5 * sin(a * 23.0 + sin(a * 7.0) * 2.0); rays = mix(rays, 0.5 + 0.5 * sin(a * 41.0 + r * 9.0), 0.4);
  vec3 c = mix(vec3(0.03, 0.62, 0.86), vec3(0.95, 0.30, 0.72), smoothstep(-0.75, -0.1, e.y + 0.25 * e.x)); c = mix(c, vec3(0.20, 0.05, 0.62), smoothstep(-0.35, 0.35, e.y)); c = mix(c, vec3(0.035, 0.008, 0.15), smoothstep(0.15, 0.85, e.y)); c *= 0.75 + 0.5 * rays * smoothstep(0.3, 0.85, r);
  float pupil = 1.0 - smoothstep(uPupil - 0.05, uPupil + 0.05, length(e * vec2(1.0, 0.96) + vec2(0.0, -0.02))); c = mix(c, vec3(0.012, 0.003, 0.06), pupil);
  float ringed = smoothstep(0.76, 0.80, r) * (1.0 - smoothstep(0.86, 0.885, r)); c = mix(c, vec3(1.0, 0.66, 0.24), ringed * 0.9);
  diffuseColor.rgb = mix(vec3(0.05, 0.015, 0.14), c, iris * front) * 0.55; vec3 eyeGlow = mix(vec3(0.0), c, iris * front);
  vec3 vn = normalize(vNormal); vec2 h = vn.xy - vec2(-0.30, 0.36); float ang = atan(h.y, h.x), starry = length(h) / (0.14 + 0.15 * pow(abs(cos(ang * 2.0)), 7.0)); float spark = 1.0 - smoothstep(0.82, 1.0, starry); spark = max(spark, (1.0 - smoothstep(0.075, 0.10, length(vn.xy - vec2(0.30, -0.28)))) * 0.75); spark = max(spark, (1.0 - smoothstep(0.03, 0.05, length(vn.xy - vec2(0.12, 0.5)))) * 0.6);`;

// ── Placing small feathers on the sculpted body ─────────────────────────────
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const egg = (x, y, z, cy, cz, rx, ry, rz) => { const k = Math.hypot(x / rx, (y - cy) / ry, (z - cz) / rz); return (k - 1) * Math.min(rx, ry, rz); };
const EGGS = [[-0.12, 0.04, 0.84, 0.84, 0.74], [-0.82, 0.0, 0.64, 0.66, 0.56]];
const skin = (x, y, z) => smin(smin(egg(x, y, z, ...EGGS[0]), egg(x, y, z, ...EGGS[1]), 0.4), egg(x, y, z, HEAD.y - 0.1, HEAD.z, HEAD.rx * 0.8, HEAD.ry * 0.8, HEAD.rz * 0.8), 0.34);
function march(o, d) { let t = 0; for (let i = 0; i < 40; i++) { const s = skin(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); t += s; if (s < 0.001 || t > 5) break; } return t > 5 ? null : V(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); }
const slope = (p, e = 0.01) => V(skin(p.x + e, p.y, p.z) - skin(p.x - e, p.y, p.z), skin(p.x, p.y + e, p.z) - skin(p.x, p.y - e, p.z), skin(p.x, p.y, p.z + e) - skin(p.x, p.y, p.z - e)).normalize();

export class Hero {
  constructor({ detail = 1 } = {}) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.head = new THREE.Group(); this.root.add(this.body); this.body.add(this.head); this.head.position.set(HEAD.x, HEAD.y, HEAD.z);
    const g = metalwork({ door: true }), s = gem({ door: true }), q = quill(11, 4), small = quill(6, 4), r = rng(21); this.mats = [g, s];
    const mesh = (geo, mat, to) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    // body and skull under the feathers
    const f = new Forge(3000); for (const [y, z, rx, ry, rz] of EGGS) f.ball(0, y, z, 1, tone('#6a48b8', '#2a1268', 0, 0.6), { rx: rx * 0.95, ry: ry * 0.95, rz: rz * 0.95, n: 24 }); mesh(f.build(), finish(new THREE.MeshStandardMaterial(), { door: true }), this.body); const k = new Forge(2000); k.ball(0, 0, 0, 1, tone('#9c80e6', '#4a2a98', 0, 0.6), { rx: HEAD.rx * 0.93, ry: HEAD.ry * 0.94, rz: HEAD.rz * 0.94, n: 24 }); const plain = finish(new THREE.MeshStandardMaterial({ envMapIntensity: 0.8 }), { door: true }); mesh(k.build(), plain, this.head); mesh(face(), plain, this.head);
    const crown = regalia(); mesh(crown.gold, g, this.head); mesh(crown.gems, s, this.head); this.eyes(plain); const wear = dressing(); mesh(wear.gold, g, this.body); mesh(wear.gems, s, this.body);
    this.perch = new THREE.Group(); this.perch.position.set(0, -1.62, 0.12); this.root.add(this.perch); const moon = buildPerch(); mesh(moon.gold, g, this.perch); mesh(moon.gems, s, this.perch);
    this.coat(small, r); this.mane(small, q, r); this.wings(q, r); this.tail(r);
  }
  eyes(plain) {
    this.pupil = { value: 0.44 }; const wet = finish(new THREE.MeshStandardMaterial({ envMapIntensity: 0.55 }), { key: 'eye', door: true, uniforms: { uPupil: this.pupil }, head: 'uniform float uPupil;', color: `${EYES}\nsurf = vec4(0.0, 0.06, 0.0, 1.0);`, light: 'totalEmissiveRadiance += eyeGlow * 0.85 + vec3(1.0, 0.97, 0.94) * spark * 2.4;' });
    const ball = new Forge(600); ball.ball(0, 0, 0, EYE.r, tone('#ffffff', '#ffffff', 0, 0.05), { n: 32 }); const geo = ball.build(); this.balls = []; this.lids = [];
    for (const x of [1, -1]) { const at = new THREE.Group(); at.position.set(x * EYE.x, EYE.y, EYE.z); this.head.add(at); const b = new THREE.Mesh(geo, wet); at.add(b); this.balls.push(b);
      const lid = (up) => { const f = new Forge(900), R = EYE.r * 1.035, t = tone(up ? '#cdb6fb' : '#f4dcf0', '#8a63cf', 0, 0.55); f.grid(10, 24, (u, v, q) => { const a = u * Math.PI * 0.5, c = (v - 0.5) * Math.PI * 1.04; q.set(Math.sin(c) * Math.cos(a) * R, Math.sin(a) * R * (up ? 1 : -1), Math.cos(c) * Math.cos(a) * R); }, t, { side: 'out', ao: 1 }); f.bar(Array.from({ length: 25 }, (_, i) => { const c = (i / 24 - 0.5) * Math.PI * 1.04; return { x: Math.sin(c) * R * 1.01, y: 0, z: Math.cos(c) * R * 1.01 }; }), (t) => (up ? 0.021 : 0.011) * (0.35 + 0.65 * Math.sin(Math.PI * t)), tone(up ? '#2a1166' : '#7a4fc4', '#1a0846', 0, 0.35), { n: 7 }); if (up) for (let i = 0; i < 4; i++) { const c = x * (0.95 + i * 0.16); blade(f, { x: Math.sin(c) * R, y: 0.0, z: Math.cos(c) * R, a: x > 0 ? 0.35 + i * 0.12 : Math.PI - 0.35 - i * 0.12, len: 0.15 - i * 0.012, w: 0.018, k1: x * 4, roll: -0.1, tone: tone('#2a1166', '#1a0846', 0, 0.4), n: 6, nv: 4, back: true }); } const m = new THREE.Mesh(f.build(), plain); m.material = plain; at.add(m); return m; };
      this.lids.push([lid(true), lid(false)]); }
  }
  /** Breast and belly: rows of small feathers laid like roof tiles, then a soft collar over the seam with the head. */
  coat(geo, r) {
    const spots = [], rows = 17; for (let row = 0; row < rows; row++) { const e = lerp(0.92, -1.42, row / (rows - 1)), n = Math.round(15 + 13 * Math.cos(e * 0.9)); for (let i = 0; i < n; i++) { const a = ((i + (row % 2) * 0.5) / n - 0.5) * 4.0, d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), c = V(0, -0.38, 0); const p = march(c.clone().addScaledVector(d, 3), d.clone().negate()); if (p) spots.push([p, a, row / (rows - 1)]); } }
    const collar = []; for (let row = 0; row < 3; row++) for (let i = 0; i < 25; i++) collar.push([((i + (row % 2) * 0.5) / 25 - 0.5) * 4.6, row]);
    const m = new Plumage(geo, plumage({ shaft: 0, speck: 0 }), spots.length + collar.length); let i = 0;
    for (const [p, a, t] of spots) { const n = slope(p), side = Math.abs(a) / 2, d = V(-n.x * n.y, -1 + n.y * n.y, -n.z * n.y).normalize().addScaledVector(n, 0.16 + 0.05 * r()); d.x += Math.sin(a) * 0.1; const len = lerp(0.36, 0.44, t) * (0.92 + r() * 0.16), mid = side + t * 0.18; m.place(i, p.x, p.y, p.z, d, n, len, len * 0.62); m.dress(i++, mid < 0.24 - t * 0.1 ? KIND.chest : mid < 0.42 ? KIND.soft : mid < 0.62 ? KIND.covert : KIND.head, mid < 0.3 ? 1 - t * 0.55 : 0.86 - t * 0.35, r(), len, [0, 0.12, 0]); }
    for (const [a, row] of collar) { const s = Math.sin(a), c = Math.cos(a), R = 0.56 + row * -0.04, len = 0.62 - row * 0.1; m.place(i, s * R * 1.08, 0.52 + row * 0.055, c * R * 0.92 + 0.06, V(s * 0.75, -0.78 + row * 0.1, c * 0.75), V(s, 0.75, c), len, 0.2); m.dress(i++, row === 0 ? KIND.covert : row === 1 ? KIND.soft : KIND.chest, 1, r(), len, [0, -0.35, 0]); }
    m.castShadow = false; this.body.add(m);
  }
  /** Around the face: feathers that grow away from it, then the two crests. */
  mane(geo, long, r) {
    const list = [], rows = 9; for (let row = 0; row < rows; row++) { const n = 46 + row * 2; for (let i = 0; i < n; i++) { const a = ((i + (row % 2) * 0.5) / n) * TAU, q = heart(a) * (0.95 + row * 0.055), x = Math.cos(a) * q, y = Math.sin(a) * q * 0.94 - 0.02, e = Math.sqrt((x / HEAD.rx) ** 2 + (y / HEAD.ry) ** 2), over = Math.max(0, e - 0.95); const z = (over ? 0.22 : onHead(x * 0.97, y * 0.97)) + 0.05 - over * 2.0, k = over ? 0.95 / e : 1; list.push([a, x * k, y * k, z, row / (rows - 1), row]); } }
    const crest = 6, m = new Plumage(geo, plumage({ shaft: 0, speck: 0 }), list.length); list.forEach(([a, x, y, z, t, row], i) => { const out = V(Math.cos(a), Math.sin(a), 0), n = V(x / HEAD.rx ** 2, y / HEAD.ry ** 2, Math.max(-0.2, z) / HEAD.rz ** 2).normalize(), d = out.clone().addScaledVector(n, -out.dot(n)).normalize().addScaledVector(n, 0.34 - t * 0.2); d.x += (r() - 0.5) * 0.16; d.y += (r() - 0.5) * 0.16; const len = lerp(0.24, 0.42, t) * (0.88 + r() * 0.24); m.place(i, x, y, z, d, n, len, len * lerp(0.5, 0.42, t)); m.dress(i, row === 0 ? KIND.rim : row < 4 ? KIND.soft : KIND.head, row === 0 ? 1 : row < 4 ? 0.8 : 0.96 - t * 0.2, r(), len, [(r() - 0.5) * 0.3, -0.32, 0]); }); m.castShadow = false; this.head.add(m);
    const c = new Plumage(long, plumage({ shaft: 1, speck: 1 }), crest * 2 + 6); let i = 0; for (const s of [1, -1]) for (let j = 0; j < crest; j++) { const t = j / (crest - 1), a = lerp(1.05, 0.28, t), len = lerp(1.25, 0.7, t); c.place(i, s * lerp(0.42, 0.74, t), lerp(0.55, 0.36, t), 0.12 - t * 0.05, V(s * Math.cos(a), Math.sin(a), -0.42), V(0, 0.2, 1), len, 0.2 - t * 0.03); c.dress(i++, KIND.crest, 1, r(), len, [s * 1.25, -0.6, 0.4]); }
    for (const s of [1, -1]) for (let j = 0; j < 3; j++) { c.place(i, s * (0.085 + j * 0.02), 0.235 + j * 0.045, 0.75 - j * 0.03, V(s * 0.8, 0.62 + j * 0.06, 0.05), V(0, 0.1, 1), 0.46 - j * 0.09, 0.11); c.dress(i++, KIND.soft, 1, r(), 0.3, [s * 2.0, -1.3, 0]); } this.head.add(c);
  }
  /** Two wings, each a fan of five layers. Where every feather sits is worked out again each frame from the pose. */
  wings(geo, r) {
    const layers = [{ n: 21, k: KIND.primary, len: 1, w: 0.36, z: 0, from: 0, to: 1, tip: 1 }, { n: 17, k: KIND.secondary, len: 0.62, w: 0.33, z: 0.1, from: 0, to: 0.96, tip: 1 }, { n: 16, k: KIND.covert, len: 0.42, w: 0.3, z: 0.17, from: 0, to: 0.94, tip: 1 }, { n: 16, k: KIND.soft, len: 0.27, w: 0.25, z: 0.23, from: 0.0, to: 0.96, tip: 1 }, { n: 15, k: KIND.chest, len: 0.17, w: 0.2, z: 0.27, from: 0.02, to: 0.99, tip: 0.9 }, { n: 24, k: KIND.soft, len: 0.1, w: 0.2, z: 0.27, from: 0.0, to: 1, tip: 1, edge: true }];
    this.fan = []; for (const s of [1, -1]) layers.forEach((L, l) => { for (let i = 0; i < L.n; i++) this.fan.push({ s, L, l, t: lerp(L.from, L.to, i / (L.n - 1)), j: i, ph: r(), size: 0.96 + r() * 0.08 }); });
    this.wing = new Plumage(geo, plumage({ shaft: 1, speck: 1 }), this.fan.length); this.fan.forEach((o, i) => { const outer = smooth(0.35, 1, o.t); this.wing.dress(i, o.l === 0 && o.t < 0.5 ? KIND.secondary : o.l === 0 && o.j % 5 === 3 ? KIND.dawn : o.L.k, o.L.tip, o.ph, 1.6 * o.L.len, [o.s * (0.55 + outer * 0.7) * (o.l < 2 ? 1 : 0.6), -0.35, o.s * 0.9]); }); this.root.add(this.wing); this.pose(0, { open: 1, lift: 0 });
  }
  /** Five long plumes that curl outward under the ring, each ending in a glowing stone. */
  tail(r) {
    this.grow = { value: 1 }; const m = this.plumes = new Plumage(streamer(), tailfeather(this.grow), 5, true); this.trails = [[-2.15, 4.0, 1.55, 0.55, 0.115], [-2.55, 4.5, 1.5, 0.45, 0.115], [-2.95, 4.4, 1.25, 0.35, 0.115], [3.05, 4.0, -0.8, 0.35, 0.115], [2.66, 4.2, -1.4, 0.6, 0.115]];
    this.trails.forEach(([a, len, k, fwd, w], i) => { m.dress(i, KIND.tail, 1, r(), len, [w, 0, 0]); m.path.set([k * 0.35, k * 0.95, 0.12, fwd], i * 4); }); this.root.add(m); this.stream(1);
  }
  /** Length of the tail, 0 to 1. wide: 0 leaves out the plumes that would grow into a page below. */
  stream(g, wide = 1) { const y = V(0, 0, 0), z = V(0, 0, 1); this.grow.value = g; this.trails.forEach(([a, len], i) => { y.set(Math.sin(a), Math.cos(a), 0); const l = Math.max(0.001, len * g * (a > 0 ? wide : 0.88 + 0.12 * wide)); this.plumes.place(i, Math.sin(a) * 0.2, -0.45, -1.0 - i * 0.04, y, z, l, l); }); this.plumes.instanceMatrix.needsUpdate = true; }
  /** open: 0 folded, 1 spread. lift: raises both wings. narrow: brings them upright for tall screens. */
  pose(t, { open = 1, lift = 0, narrow = 0, ripple = 1 } = {}) {
    const y = V(0, 0, 0), z = V(0, 0, 0), bez = (a, b, c, d, u) => { const w = 1 - u; return w * w * w * a + 3 * w * w * u * b + 3 * w * u * u * c + u * u * u * d; };
    this.fan.forEach((o, i) => {
      const u = o.t, go = smooth(0, 1, clamp(open * 1.35 - (1 - u) * 0.35)), q = 1 - go, beat = lift + ripple * (0.035 * Math.sin(t * 1.15 - u * 1.4) + 0.012 * Math.sin(t * 2.7 + o.ph * 6));
      const bx = lerp(bez(0, 0.1, 0.12, 0.1, u), bez(0, 0.62, 0.98, 1.22, u), go), by = lerp(bez(0, -0.1, -0.3, -0.6, u), bez(0, 0.08, 0.72, 1.55, u), go);
      const a = lerp(lerp(3.0, 2.86, u), lerp(2.62, lerp(0.34, 0.16, narrow), Math.pow(u, 0.82)), go) - beat * (0.5 + u), len = (lerp(1.05, 2.55, smooth(0.0, 0.86, u)) - 0.18 * smooth(0.88, 1, u)) * o.L.len * lerp(0.78, 1, go) * o.size, spread = Math.sin(a), up = Math.cos(a);
      const bone = o.L.edge ? Math.atan2(lerp(0.06, bez(0.62, 0.62, 0.2, 0.05, u), go), lerp(-0.6, bez(0.05, 0.75, 0.95, 0.7, u), go)) : 0; if (o.L.edge) { y.set(o.s * Math.sin(bone - 0.12), Math.cos(bone - 0.12), 0.1); }
      const roll = -beat * 0.6, cr = Math.cos(roll), sr = Math.sin(roll), X = bx * cr - by * sr, Yb = bx * sr + by * cr, fwd = 0.34 * go; // the hand reaches towards you
      if (!o.L.edge) y.set(o.s * spread, up, 0.16 * go * smooth(0.3, 1, u) + 0.05 * Math.sin(t * 1.9 + u * 5 + o.l) * ripple * go); z.set(o.s * (0.24 + 0.16 * q), 0.05, 1); this.wing.place(i, o.s * (0.62 + X * (1 - narrow * 0.22)), 0.3 + Yb, -0.32 + o.L.z + X * fwd + u * 0.05 - (o.j % 2) * 0.012, y, z, o.L.edge ? 0.34 - 0.08 * u : len, o.L.w * lerp(0.75, 1, go) * (o.l === 0 ? lerp(1.05, 0.92, u) : 1));
    }); this.wing.instanceMatrix.needsUpdate = true;
  }
  /** Where it looks: x, y from -1 to 1. shut: 0 awake, 1 eyes closed. smile lifts the lower lids until only a happy arc is left. */
  look(x, y, shut = 0, smile = 0) { for (const b of this.balls) b.rotation.set(-y * 0.3, x * 0.36, 0); for (const [u, l] of this.lids) { u.rotation.x = lerp(-0.98, 0.42, shut); l.rotation.x = lerp(lerp(1.12, -0.2, smile), 0.42, shut); } }
}
