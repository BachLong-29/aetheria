// What grew around the artifact on its way here: jewelled blossoms, crystals, porcelain clouds, butterflies and loose stars.
// Every piece has its own rhythm, taken from its own seed, so nothing moves in step.
import { THREE, Forge, TONES, tone, TAU, RAD, clamp, lerp, smooth, rng, starLine } from '../core/forge.js';
import { finish, gem, metalwork, U, GATE, AT } from '../core/surfaces.js';
import { blade, star } from './ornament.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V(), Y = V(0, 1, 0), D = V();
const shadows = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m; };

/** Blossoms: petals in three rings that open and close, on a gold setting. */
const LAYERS = [{ n: 8, tilt: 1.36, len: 1, w: 0.62 }, { n: 7, tilt: 0.98, len: 0.8, w: 0.56 }, { n: 5, tilt: 0.55, len: 0.6, w: 0.5 }];
const HUES = [['#c4145f', '#ff6fa6', '#ffd3dc'], ['#3a10b0', '#8a5aee', '#dcc6ff'], ['#d8431f', '#ff8f60', '#ffdca8'], ['#8c1a86', '#e65ab8', '#ffc4e4']];
export class Blossoms {
  /** list: [{ x, y, z, r, hue, face: [rx, ry], turn, at }] at: when it opens, 0 to 1 */
  constructor() {
    this.root = new THREE.Group(); const f = new Forge(200); f.grid(9, 6, (u, v, q) => { const x = v * 2 - 1, w = 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.pow(u, 0.85))), 0.62); q.set(x * w, u, 0.20 * (x * x) * w - 0.26 * Math.sin(u * 2.2) * 0.4 + 0.24 * Math.pow(u, 3)); }, tone('#ffffff', '#ffffff', 0, 0.38), { ao: (u) => 0.3 + 0.7 * smooth(0, 0.55, u) }); this.petal = f.build();
    this.mat = finish(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.9 }), { key: 'petal', vhead: 'attribute vec3 aRoot; attribute vec3 aMid; attribute vec3 aTip; varying vec3 vRoot; varying vec3 vMid; varying vec3 vTip;', vertex: 'vRoot = aRoot; vMid = aMid; vTip = aTip;', head: 'varying vec3 vRoot; varying vec3 vMid; varying vec3 vTip;', color: 'float up = vGrid.x, mid = abs(vGrid.y * 2.0 - 1.0); diffuseColor.rgb = mix(mix(vRoot, vMid, smoothstep(0.0, 0.55, up)), vTip, smoothstep(0.45, 1.0, up)); diffuseColor.rgb *= 0.93 + 0.07 * sin(vGrid.y * 44.0) * smoothstep(0.1, 0.5, up); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.36), smoothstep(0.90, 0.985, mid) * 0.75); surf.x = smoothstep(0.90, 0.985, mid) * 0.8;', light: 'totalEmissiveRadiance += diffuseColor.rgb * 0.12;' });
    const h = new Forge(3000); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i), z = 0.2 + 0.05 * (i % 3); h.bar([{ x: 0, y: 0, z: 0 }, { x: Math.cos(a) * r * 0.6, y: Math.sin(a) * r * 0.6, z: z * 0.6, up: Y }, { x: Math.cos(a) * r, y: Math.sin(a) * r, z, up: Y }], () => 0.008, TONES.gold, { n: 5 }); h.ball(Math.cos(a) * r, Math.sin(a) * r, z, 0.026, TONES.lamp, { n: 7 }); } for (let i = 0; i < 9; i++) blade(h, { x: 0, y: 0, z: -0.06, a: (i / 9) * TAU + 0.2, len: 0.98, w: 0.15, roll: -0.05, n: 8, nv: 6, back: true }); this.heart = h.build(); this.gold = metalwork();
  }
  set(list) {
    for (const m of [...this.root.children]) { this.root.remove(m); m.dispose?.(); } this.list = list; const per = LAYERS.reduce((a, l) => a + l.n, 0), n = list.length * per, g = this.petal.clone(); this.mesh = shadows(new THREE.InstancedMesh(g, this.mat, n)); this.hearts = shadows(new THREE.InstancedMesh(this.heart, this.gold, list.length)); const at = ['aRoot', 'aMid', 'aTip'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute(k, a); return a; }); let i = 0;
    for (const o of list) for (let k = 0; k < per; k++, i++) at.forEach((a, j) => { const c = new THREE.Color(HUES[o.hue][j]); a.setXYZ(i, c.r, c.g, c.b); }); this.root.add(this.mesh, this.hearts);
  }
  update(t, grow) {
    let i = 0; this.list?.forEach((o, k) => { const g = smooth(o.at * 0.6, o.at * 0.6 + 0.4, grow), open = g * (0.93 + 0.05 * Math.sin(t * (0.5 + o.at * 0.3) + k * 2.1)) - (o.near || 0) * -0.06, s = o.r * Math.max(0.0001, Math.min(1, g * 1.6)); Q.setFromEuler(E.set((o.face?.[0] || 0) + 0.05 * Math.sin(t * 0.6 + k), (o.face?.[1] || 0) + 0.05 * Math.sin(t * 0.47 + k * 1.7), o.turn || 0, 'YXZ')); P.set(o.x, o.y + 0.03 * Math.sin(t * 0.8 + k * 1.3), o.z);
      for (let r = 0; r < LAYERS.length; r++) { const L = LAYERS[r]; for (let j = 0; j < L.n; j++, i++) { const a = ((j + r * 0.5) / L.n) * TAU, tilt = lerp(0.12, L.tilt, clamp(open)) + 0.03 * Math.sin(t * 1.1 + j * 1.9 + k), len = L.len * s; Q2.setFromEuler(E.set(Math.PI / 2 - tilt, 0, 0)); M.makeRotationZ(a); const q = new THREE.Quaternion().copy(Q).multiply(new THREE.Quaternion().setFromRotationMatrix(M)).multiply(Q2); D.set(0, 0.04 * s, 0.02 * s * r).applyQuaternion(q); this.mesh.setMatrixAt(i, M.compose(S.copy(P).add(D), q, new THREE.Vector3(L.w * s * lerp(0.75, 1, clamp(open)), len, len))); } }
      this.hearts.setMatrixAt(k, M.compose(P, Q, S.setScalar(s))); });
    if (this.mesh) { this.mesh.instanceMatrix.needsUpdate = true; this.hearts.instanceMatrix.needsUpdate = true; }
  }
}

/** Six-sided crystals: standing clusters and loose shards. */
const prism = (f, r, h, t, base = 0) => { const n = 6, low = [], high = [], tip = [r * 0.18, h, r * 0.1], tri = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 0.86 + 0.2 * ((i * 37) % 7) / 7; low.push([Math.cos(a) * r * 0.82, base, Math.sin(a) * r * 0.82]); high.push([Math.cos(a) * r, h * (0.66 + 0.1 * ((i * 53) % 5) / 5) * k + base * 0.2, Math.sin(a) * r]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri.push([low[i], high[i], high[j]], [low[i], high[j], low[j]], [high[i], tip, high[j]]); } return f.flat(tri, t); };
const ICE = [tone('#6fe0f2', '#1d3fa6', 0, 0.06), tone('#c69bff', '#4a1aa8', 0, 0.06), tone('#ff9fd2', '#7a2aa8', 0, 0.06)];
export function cluster(seed, n, size) { const f = new Forge(1200), r = rng(seed); for (let i = 0; i < n; i++) { const k = i / Math.max(1, n - 1), a = lerp(-0.85, 0.85, r()), h = size * lerp(1, 0.36, Math.pow(k, 0.7)) * (0.85 + r() * 0.3); f.at((r() - 0.5) * size * 0.62 * (0.3 + k), 0, (r() - 0.5) * size * 0.4, { rz: -a * (0.25 + k * 0.6), rx: (r() - 0.4) * 0.5, ry: r() * 6 }, () => prism(f, h * 0.17, h, ICE[(i + seed) % 3])); } return f.build(); }
export class Shards {
  constructor(list) { this.list = list; const f = new Forge(120); prism(f, 0.24, 0.9, tone('#ffffff', '#8a6bd8', 0, 0.05)); f.at(0, 0, 0, { rx: Math.PI }, () => prism(f, 0.24, 0.45, tone('#ffffff', '#8a6bd8', 0, 0.05))); this.mesh = shadows(new THREE.InstancedMesh(f.build(), gem(), list.length)); list.forEach((o, i) => this.mesh.setColorAt(i, ICE[i % 3].hi)); }
  update(t, grow, push) { this.list.forEach((o, i) => { const g = smooth(o.at * 0.5, o.at * 0.5 + 0.5, grow), k = 1 - g; P.set(o.x, o.y + 0.12 * Math.sin(t * o.v + i), o.z + 0.1 * Math.cos(t * o.v * 0.7 + i * 2)); if (k > 0) { P.x += Math.sin(i * 2.4) * k * 5; P.y += Math.cos(i * 2.4) * k * 4; P.z += k * 5; } push?.(P, i, 1); Q.setFromEuler(E.set(0.4 * Math.sin(t * 0.3 * o.v + i), t * 0.4 * o.v + i, 0.35 * Math.sin(t * 0.23 + i * 1.7) + o.lean)); this.mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(o.r * Math.max(0.0001, g)))); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
/** Four-pointed gold stars, turning at their own pace. */
export class Stars {
  constructor(list) { this.list = list; const f = new Forge(60); star(f, 0, 0, 0, 1, TONES.goldSoft, { long: 1.3, back: true, h: 0.2 }); this.mesh = shadows(new THREE.InstancedMesh(f.build(), metalwork(), list.length)); }
  update(t, grow, push, flare = 0) { this.list.forEach((o, i) => { const g = smooth(o.at * 0.5, o.at * 0.5 + 0.5, grow), k = 1 - g; P.set(o.x + 0.06 * Math.sin(t * o.v * 0.8 + i * 3), o.y + 0.10 * Math.sin(t * o.v + i * 1.7), o.z); if (k > 0) { const a = i * 1.9 + k * 3; P.x += Math.cos(a) * k * 6; P.y += Math.sin(a) * k * 4.5; P.z += k * 6; } push?.(P, i + 40, 1); const beat = Math.sin(t * o.v * 0.9 + i * 2.3); Q.setFromEuler(E.set(0.25 * Math.sin(t * 0.4 + i), t * o.v * 0.7 + i + k * 9, 0.12 * Math.sin(t * 0.33 + i))); this.mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(o.r * Math.max(0.0001, g) * (1 + 0.07 * beat + flare * 0.35)))); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
/** A cloud of porcelain: round billows melted into one body, lit warm from above. */
export function cloud(seed, w, h, n = 13) {
  const f = new Forge(6000), r = rng(seed), b = []; for (let i = 0; i < n; i++) { const k = (i / (n - 1)) * 2 - 1, up = Math.sqrt(Math.max(0, 1 - k * k)); const big = 0.35 + 0.65 * r(); b.push([k * w * 0.42 + (r() - 0.5) * 0.35, h * (0.02 + 0.44 * up * up * big + (r() - 0.5) * 0.1), (r() - 0.5) * h * 0.6, h * lerp(0.17, 0.5, up * big)]); }
  const melt = (a, c, k) => { const q = Math.max(k - Math.abs(a - c), 0) / k; return Math.min(a, c) - q * q * k * 0.25; }, body = (x, y, z) => { let d = 9; for (const s of b) d = melt(d, Math.hypot(x - s[0], y - s[1], z - s[2]) - s[3], h * 0.13); return d; };
  const low = new THREE.Color('#bfa2f6'), mid = new THREE.Color('#f3d8f6'), warm = new THREE.Color('#fff0e2'), step = h * 0.082;
  return f.solid(body, [-w * 0.5 - h * 0.35, -h * 0.65, -h * 0.85], [w * 0.5 + h * 0.35, h * 1.05, h * 0.85], step, tone('#fff4f2', '#a583e8', 0.04, 0.44), (p, nrm, o) => { const up = smooth(-0.1 * h, 0.75 * h, p.y); o.c.copy(low).lerp(mid, smooth(0, 0.5, up)).lerp(warm, smooth(0.45, 1, up)); let open = 1; for (let k = 1; k < 4; k++) { const e = h * 0.07 * k; open -= Math.max(0, e - body(p.x + nrm.x * e, p.y + nrm.y * e, p.z + nrm.z * e)) / e * 0.42; } o.ao = clamp(open); }).build();
}

/** Butterflies of stained glass. */
export class Butterflies {
  /** list: [{ x, y, z, r, rx, ry, v, hue, sit }] */
  constructor(list) {
    this.list = list; const pos = [], uv = [], side = [], idx = []; const fan = (pts, s) => { const b = pos.length / 3; pos.push(0, 0, 0); uv.push(0, 0); side.push(s); pts.forEach(([x, y]) => { pos.push(x * s, y, 0); uv.push(x, y); side.push(s); }); for (let i = 1; i < pts.length; i++) idx.push(b, b + i, b + i + 1); };
    const smoothLine = (p) => new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0)), true).getPoints(34).map((q) => [q.x, q.y]); const fore = smoothLine([[0.02, 0.06], [0.34, 0.52], [0.82, 0.82], [1.04, 0.70], [0.92, 0.36], [0.58, 0.06], [0.2, -0.02]]), hind = smoothLine([[0.02, 0.0], [0.44, 0.04], [0.76, -0.16], [0.74, -0.5], [0.56, -0.66], [0.50, -0.95], [0.38, -0.62], [0.16, -0.36]]);
    for (const s of [1, -1]) { fan(fore, s); fan(hind, s); } const b = pos.length / 3; for (let i = 0; i <= 8; i++) for (let j = 0; j < 6; j++) { const t = i / 8, a = (j / 6) * TAU, r = 0.055 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.6); pos.push(Math.cos(a) * r, lerp(-0.46, 0.34, t), Math.sin(a) * r); uv.push(0, t); side.push(0); if (i < 8) { const k = b + i * 6 + j, n = b + i * 6 + ((j + 1) % 6); idx.push(k, n, k + 6, n, n + 6, k + 6); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(idx); this.beat = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); g.setAttribute('aBeat', this.beat);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...U }, side: THREE.DoubleSide, vertexShader: `attribute float aSide; attribute vec2 aBeat; varying vec2 vW; varying float vS; varying float vHue; varying vec3 vAt; varying vec3 vN; void main(){ vW = uv; vS = aSide; vHue = aBeat.y; vec3 transformed = position; vec3 n = vec3(0.0, 0.0, 1.0); if (aSide != 0.0) { float a = aBeat.x * aSide, bend = aBeat.x * 0.25 * abs(position.x); float c = cos(a), s = sin(a); transformed = vec3(position.x * c, position.y, position.x * s + bend * 0.4); n = vec3(-s, 0.0, c); } ${AT} vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
      fragmentShader: `${GATE} varying vec2 vW; varying float vS; varying float vHue; varying vec3 vN; void main(){ gate(false); vec3 c; if (vS == 0.0) c = mix(vec3(0.09, 0.03, 0.22), vec3(0.9, 0.55, 0.2), step(0.82, fract(vW.y * 6.0))); else { float r = length(vW), a = atan(vW.y, vW.x); bool top = a > 0.02; float len = top ? 1.10 - 0.42 * pow(abs(a - 0.72), 1.3) : 0.86 - 0.18 * abs(a + 0.72); float q = r / len, vein = smoothstep(0.10, 0.0, abs(sin(a * (top ? 11.0 : 9.0))) - 0.04 / max(r, 0.12)) ; vec3 x = vHue < 0.33 ? vec3(0.10, 0.62, 0.95) : vHue < 0.66 ? vec3(1.0, 0.34, 0.62) : vec3(0.60, 0.30, 1.0), y = vHue < 0.33 ? vec3(0.55, 0.28, 1.0) : vHue < 0.66 ? vec3(1.0, 0.70, 0.42) : vec3(1.0, 0.52, 0.80); c = mix(x, y, smoothstep(0.1, 0.95, q)) * (0.75 + 0.5 * q); c = mix(c, vec3(1.0, 0.92, 0.78), smoothstep(0.10, 0.03, abs(q - 0.74)) * step(0.5, fract(a * 4.2)) * 0.7); c = mix(c, vec3(0.07, 0.02, 0.20), max(vein * 0.8, smoothstep(0.84, 0.93, q))); float sheen = pow(abs(dot(vN, normalize(cameraPosition - vAt + vec3(-2.0, 4.0, 1.0)))), 3.0); c = c * (0.62 + 0.75 * sheen) + x * 0.18; }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
    this.mesh = new THREE.InstancedMesh(g, mat, list.length); this.mesh.frustumCulled = false; this.mesh.castShadow = false; list.forEach((o, i) => this.beat.setY(i, o.hue));
  }
  spot(o, i, t, to) { const v = o.v; return to.set(o.x + o.rx * (Math.sin(t * v + i * 2.1) * 0.7 + Math.sin(t * v * 2.17 + i) * 0.3), o.y + o.ry * (Math.sin(t * v * 1.31 + i * 1.3) * 0.65 + Math.sin(t * v * 2.9 + i * 4.0) * 0.35), o.z + 0.5 * o.rx * Math.sin(t * v * 0.83 + i * 0.7)); }
  update(t, grow, from, push, startle = 0) {
    this.list.forEach((o, i) => { const g = smooth(o.at * 0.4, o.at * 0.4 + 0.6, grow), sit = o.sit ? 1 - startle : 0; if (o.sit) { P.set(o.x, o.y, o.z); if (startle > 0.001) P.lerp(this.spot({ ...o, rx: 0.9, ry: 0.7, y: o.y + 0.7, z: o.z + 0.6, v: 0.9 }, i, t, S), startle); } else this.spot(o, i, t, P); if (g < 1) { const k = 1 - g; S.set(from.x + Math.sin(i * 1.7 + k * 5) * k * 2.4, from.y + Math.cos(i * 1.7 + k * 5) * k * 1.8, lerp(P.z, 2.6, Math.sin(k * Math.PI))); P.lerp(S, k); } push?.(P, i + 80, 1.4);
      if (sit > 0.5) Q.setFromEuler(E.set(-0.35, 0.25 + 0.1 * Math.sin(t * 0.4), o.lean || 0.3)); else { this.spot(o, i, t + 0.06, D); D.sub(this.spot(o, i, t, S)); const yaw = clamp(D.x * 26, -1, 1), up = clamp(D.y * 26, -1, 1); Q.setFromEuler(E.set(-0.75 + up * 0.5, yaw * 0.5, -yaw * 0.7)); } const flap = sit > 0.5 ? 0.55 + 0.5 * Math.sin(t * 1.6 + i) : 0.25 + 0.95 * Math.sin(t * (13 + i * 1.7) + i * 2); this.beat.setX(i, -flap); this.mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(o.r * Math.max(0.0001, Math.min(1, g * 1.5))))); });
    this.mesh.instanceMatrix.needsUpdate = true; this.beat.needsUpdate = true;
  }
}
