// Feathers. One quill is modelled, every other one is a copy with its own size, bend, colour and moment in time.
import { THREE, Forge, tone, lerp, smooth, rng } from '../core/forge.js';
import { finish, U } from '../core/surfaces.js';

/** Colour from root to tip, one row per kind of feather. */
const RAMPS = {
  primary: ['#150a45', '#2c1488', '#5a2cc4', '#a04fdc', '#ee7fbe', '#ffc79c'],
  secondary: ['#1c0d56', '#3a1d9c', '#6f3ed2', '#ad6ae6', '#f79ccb', '#ffd9c0'],
  covert: ['#2c1680', '#5030b4', '#8260dc', '#b893f2', '#ecc3ee', '#ffe9dc'],
  soft: ['#4a2ca6', '#7857cc', '#a88bec', '#cfb7fb', '#f1d6f2', '#fff0e2'],
  chest: ['#a07fc8', '#c8a6dc', '#e8c9e4', '#f8e2e2', '#ffefdf', '#fff6e8'],
  head: ['#2f1884', '#4f31b0', '#7a59d2', '#a688ee', '#cdb2fb', '#efdcfb'],
  crest: ['#180a52', '#43209e', '#8344d6', '#dc6fcb', '#ff9f8c', '#ffd98a'],
  dawn: ['#17145e', '#2c37a8', '#4a72dc', '#62c2e6', '#aeeaf0', '#fff0d2'],
  tail: ['#150945', '#2f148c', '#5526b8', '#8e3cc8', '#d95ab4', '#ffa878'],
  rim: ['#1c0c58', '#2c1478', '#43249c', '#6a42c4', '#c08a5c', '#ffcf78'],
};
export const KIND = Object.fromEntries(Object.keys(RAMPS).map((k, i) => [k, i]));
const ROWS = Object.keys(RAMPS).length;
function ramps() { const w = 64, d = new Uint8Array(w * ROWS * 4), c = new THREE.Color(); Object.values(RAMPS).forEach((stops, y) => { const cs = stops.map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace)); for (let x = 0; x < w; x++) { const t = (x / (w - 1)) * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(t)); c.copy(cs[i]).lerp(cs[i + 1], t - i); d.set([c.r * 255, c.g * 255, c.b * 255, 255], (y * w + x) * 4); } }); const t = new THREE.DataTexture(d, w, ROWS); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/** A quill that grows along +y from the origin: one unit long, one unit wide, slightly cupped. */
export function quill(nu = 14, nv = 6) {
  const f = new Forge((nu + 1) * (nv + 1)); f.grid(nu, nv, (u, v, q) => { const x = v * 2 - 1, w = 0.5 * (0.14 + 0.86 * smooth(0.0, 0.34, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.62) / 0.38), 2.4))); q.set(x * w, u, 0.07 * w * (1 - Math.abs(x) ** 1.5) * 2 - 0.02 * Math.abs(x)); }, tone('#ffffff', '#ffffff', 0, 0.42), { ao: (u) => 0.45 + 0.55 * smooth(0.0, 0.4, u) }); return f.build();
}
const HEAD = /* glsl */`uniform sampler2D uRamp; uniform float uShine; varying vec4 vKind; float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
const COLOR = /* glsl */`
  float along = vGrid.x, across = vGrid.y * 2.0 - 1.0, side = abs(across), len = vKind.w;
  float flow = 0.035 * sin(uTime * 0.7 + vKind.z * 6.28 + along * 3.0);
  vec3 plume = texture2D(uRamp, vec2(clamp(along * (0.86 + 0.14 * vKind.y) + flow + (0.5 - side) * 0.05, 0.01, 0.99), (vKind.x + 0.5) / ${ROWS}.0)).rgb;
  float barbs = sin((along * len * 30.0 - side * 7.0) * 6.2831), fine = 1.0 - smoothstep(0.35, 0.95, fwidth(along * len * 30.0 - side * 7.0));
  plume *= 1.0 + barbs * 0.10 * fine; plume = mix(plume, plume * 1.25 + 0.05, smoothstep(0.72, 1.0, side) * 0.7);
  float shaft = 1.0 - smoothstep(0.035, 0.085, side * (0.55 + along * 0.9)); shaft *= smoothstep(1.0, 0.9, along);
  diffuseColor.rgb = mix(plume, vec3(1.0, 0.70, 0.30), shaft * uShaft); surf.x = shaft * uShaft; surf.y = mix(0.46 - barbs * 0.06 * fine, 0.24, shaft);
  vec2 g = vec2(along * len * 7.0, (vGrid.y + vKind.z) * 5.0), i = floor(g), o = fract(g) - 0.5; float h = cell(i + vKind.z * 91.0), speck = step(0.82, h) * smoothstep(0.17, 0.05, length(o + (h - 0.9) * 1.5)) * smoothstep(0.35, 0.7, along) * (1.0 - smoothstep(0.7, 0.95, side));
  float lit = speck * uSpeck * (0.55 + 0.45 * sin(uTime * (1.5 + h * 2.0) + h * 40.0));`;
const LIGHT = /* glsl */`
  { float f = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0); totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * lit * 1.6; totalEmissiveRadiance += diffuseColor.rgb * (0.05 + 0.5 * uShine * smoothstep(0.55, 1.0, along)) * (0.5 + 0.5 * ao); totalEmissiveRadiance += mix(vec3(0.30, 0.55, 0.95), vec3(0.95, 0.35, 0.75), 0.5 + 0.5 * sin(along * 5.0 + vKind.z * 6.0)) * f * 0.16 * ao; }`;
let shared;
/** opt.shaft: how golden the quill's rib is; opt.speck: stars in the vane. */
export function plumage({ shaft = 1, speck = 1, door = true } = {}) {
  shared ||= { uRamp: { value: ramps() }, uShine: { value: 0.35 } };
  return finish(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.85 }), { key: `plume${shaft}${speck}`, door, uniforms: shared, vhead: 'attribute vec4 aKind; attribute vec3 aBend; varying vec4 vKind;', vertex: 'vKind = aKind; { float s = uv.x; transformed.x += aBend.x * s * s; transformed.z += aBend.y * s * s; float c = uv.y * 2.0 - 1.0; transformed.z += aBend.z * c * s * 0.22; }', head: HEAD.replace('uShine;', `uShine; const float uShaft = float(${shaft}); const float uSpeck = float(${speck});`), color: COLOR, light: LIGHT });
}
export const shine = (v) => { if (shared) shared.uShine.value = v; };

/** A long tail plume, straight in its own space. The vertex shader lays it along a curve that never quite stops moving. */
export function streamer(nu = 52, nv = 6) {
  const f = new Forge((nu + 1) * (nv + 1)), wide = (u) => { const d = (u - 0.83) / (u < 0.83 ? 0.19 : 0.17); return 0.5 * (0.5 * smooth(0, 0.05, u) * (1 - 0.45 * u) * smooth(1, 0.8, u) + 0.74 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(d), u < 0.83 ? 2 : 1.7)), u < 0.83 ? 1.4 : 0.8)); };
  f.grid(nu, nv, (i, v, q) => { const u = 1 - Math.pow(1 - i, 1.5), x = v * 2 - 1, w = Math.max(0.002, wide(u)); q.set(x * w, u, 0.1 * w * (1 - Math.abs(x) ** 1.5)); }, tone('#ffffff', '#ffffff', 0, 0.42), { ao: (u) => 0.5 + 0.5 * smooth(0, 0.3, u), uv: (i, v) => [1 - Math.pow(1 - i, 1.5), v] }); return f.build();
}
const SWAY = /* glsl */`float head(float t) { return aPath.x * t + aPath.y * t * t * t + aPath.z * sin(t * 5.5 - uTime * 1.05 + aKind.z * 6.28) * t; }`;
const LAY = /* glsl */`vKind = aKind; { float s = uv.x, ds = s / 14.0; vec2 p = vec2(0.0); for (int i = 0; i < 14; i++) { float h = head((float(i) + 0.5) * ds); p += vec2(sin(h), cos(h)) * ds; } float h = head(s); vec2 e = vec2(cos(h), -sin(h)); transformed = vec3(p + e * transformed.x * aBend.x, transformed.z * aBend.x + aPath.w * s * s + aBend.y * s + 0.035 * sin(s * 7.0 - uTime * 1.4 + aKind.z * 9.0) * s); }`;
const EYE = /* glsl */`{ vec2 e = vec2((along - 0.835) * 8.6, across * 0.86); if (along < 0.72 && side > 0.42 && fract(along * len * 11.0 - side * 1.6) > 0.70) discard;
  float r = length(e * vec2(0.82, 1.0)), spot = smoothstep(0.50, 0.46, r); vec3 c = mix(vec3(1.0, 0.66, 0.26), mix(vec3(0.10, 0.03, 0.46), vec3(0.40, 0.14, 0.86), smoothstep(0.4, -0.4, e.x)), smoothstep(0.42, 0.38, r)); c = mix(c, vec3(0.95, 0.45, 0.78), smoothstep(0.30, 0.0, length(e + vec2(0.16, 0.0))) * 0.7);
  diffuseColor.rgb = mix(diffuseColor.rgb, c, spot); surf.x = mix(surf.x, smoothstep(0.38, 0.42, r), spot); surf.y = mix(surf.y, 0.12, spot); float star = exp(-abs(e.x) * 26.0 - abs(e.y) * 6.5) + exp(-abs(e.y) * 26.0 - abs(e.x) * 6.5); lit = max(lit, star * (0.75 + 0.35 * sin(uTime * 1.7 + vKind.z * 20.0)) * uGrow); }`;
export function tailfeather(grow) {
  shared ||= { uRamp: { value: ramps() }, uShine: { value: 0.35 } };
  return finish(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.85 }), { key: 'tail', door: true, uniforms: { ...shared, uGrow: grow }, vhead: `attribute vec4 aKind; attribute vec3 aBend; attribute vec4 aPath; varying vec4 vKind; ${SWAY}`, vnormal: '{ float h = head(uv.x); objectNormal = vec3(vec2(cos(h), -sin(h)) * objectNormal.x + vec2(sin(h), cos(h)) * objectNormal.y, objectNormal.z); }', vertex: LAY, head: `${HEAD.replace('uShine;', 'uShine; const float uShaft = 1.0; const float uSpeck = 0.8;')} uniform float uGrow;`, color: `${COLOR}\n${EYE}`, light: LIGHT });
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4();
/** A set of feathers drawn in one go. */
export class Plumage extends THREE.InstancedMesh {
  constructor(geo, mat, count, paths = false) { const g = geo.clone(); super(g, mat, count); if (paths) { this.path = new Float32Array(count * 4); g.setAttribute('aPath', new THREE.InstancedBufferAttribute(this.path, 4)); } this.kind = new Float32Array(count * 4); this.bend = new Float32Array(count * 3); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(this.kind, 4)); g.setAttribute('aBend', new THREE.InstancedBufferAttribute(this.bend, 3)); this.used = 0; this.frustumCulled = false; this.castShadow = this.receiveShadow = true; }
  /** kind: colour row, tip: how far into the colours it reaches, bend: sideways and forward, twist: opposite edges up and down. */
  dress(i, kind, tip, phase, len, bend = [0, 0, 0]) { this.kind.set([kind, tip, phase, len], i * 4); this.bend.set(bend, i * 3); }
  /** Place feather i: root p, pointing along y, face towards z. */
  place(i, px, py, pz, y, z, len, w) { Y.copy(y).normalize(); X.crossVectors(Y, z).normalize(); Z.crossVectors(X, Y); M.makeBasis(X.multiplyScalar(w), Y.multiplyScalar(len), Z.multiplyScalar(w)); M.setPosition(px, py, pz); this.setMatrixAt(i, M); }
}
export { lerp, rng, P };
