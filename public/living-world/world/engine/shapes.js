// Geometry workshop: everything in the world is modelled in code, so there are no heavy assets to download.
import * as THREE from 'three';

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hash = (x, y, z) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483647.5 - 1;
};
export function noise(x, y = 0, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const m = (a, b, k) => a + (b - a) * k;
  return m(
    m(m(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), m(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    m(m(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), m(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
export const fbm = (x, y, z, o = 3) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += noise(x, y, z) * a; n += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s / n; };

const cache = new Map();
export const col = (hex) => { if (!cache.has(hex)) cache.set(hex, new THREE.Color(hex)); return cache.get(hex); };
const C = new THREE.Color();

// Surface kinds, stored per vertex so stone, porcelain, gold and lamp glass share one draw call.
export const MATTE = 0, PORCELAIN = 0.16, GOLD = 1, GLOW = 3;

/** Paint a geometry with a vertical gradient. kind decides how the surface answers light. */
export function paint(geo, bottom, top = bottom, kind = MATTE, range) {
  geo.computeBoundingBox();
  const p = geo.attributes.position, n = p.count, a = new Float32Array(n * 3), m = new Float32Array(n).fill(kind);
  const y0 = range ? range[0] : geo.boundingBox.min.y, y1 = range ? range[1] : geo.boundingBox.max.y, h = Math.max(1e-4, y1 - y0);
  const b = col(bottom), t = col(top);
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, Math.max(0, (p.getY(i) - y0) / h));
    C.copy(b).lerp(t, k); a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('aMat', new THREE.BufferAttribute(m, 1));
  return geo;
}
/** Paint by function: fn(x, y, z, nx, ny, nz, out) writes a colour and may return a surface kind. */
export function paintBy(geo, fn) {
  const p = geo.attributes.position, q = geo.attributes.normal, n = p.count, a = new Float32Array(n * 3), m = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    m[i] = fn(p.getX(i), p.getY(i), p.getZ(i), q.getX(i), q.getY(i), q.getZ(i), C) || 0;
    a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('aMat', new THREE.BufferAttribute(m, 1));
  return geo;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
/** Move, turn and scale a geometry in place. */
export function at(geo, x = 0, y = 0, z = 0, o = {}) {
  const s = o.s ?? 1;
  Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'YXZ'));
  geo.applyMatrix4(M.compose(P.set(x, y, z), Q, S.set(o.sx ?? s, o.sy ?? s, o.sz ?? s)));
  return geo;
}

export function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), clr = new Float32Array(nv * 3), mat = new Float32Array(nv);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const g of list) {
    const a = g.attributes, n = a.position.count;
    pos.set(a.position.array.subarray(0, n * 3), v * 3); nor.set(a.normal.array.subarray(0, n * 3), v * 3);
    if (a.color) clr.set(a.color.array.subarray(0, n * 3), v * 3); else clr.fill(1, v * 3, (v + n) * 3);
    if (a.aMat) mat.set(a.aMat.array.subarray(0, n), v);
    if (g.index) { const s = g.index.array; for (let k = 0; k < s.length; k++) idx[i++] = s[k] + v; } else for (let k = 0; k < n; k++) idx[i++] = k + v;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(clr, 3)); out.setAttribute('aMat', new THREE.BufferAttribute(mat, 1));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// ── Primitives ──────────────────────────────────────────────────────────────
export const cyl = (r0, r1, h, seg = 20, open = false) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); g.translate(0, h / 2, 0); return g; };
export const ball = (r, seg = 18) => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
export const ring = (R, r, seg = 48, tube = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, tube, seg, arc);
export const lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cone = (r, h, seg = 18) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); return g; };
/** A box with soft edges, standing on y = 0. */
export function slab(w, h, d, r = 0.06, seg = 1) {
  if (!seg) { const b = new THREE.BoxGeometry(w, h, d); b.translate(0, h / 2, 0); return b; }
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const n = seg * 2 + 1, half = 0.5 / n, g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3(), bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sx = Math.sign(x), sy = Math.sign(y), sz = Math.sign(z);
    v.set(x - sx * half, y - sy * half, z - sz * half).normalize();
    p.setXYZ(i, bx * sx + v.x * r, by * sy + v.y * r, bz * sz + v.z * r); q.setXYZ(i, v.x, v.y, v.z);
  }
  g.translate(0, h / 2, 0); return g;
}
/** A round bar between two points. */
export function rod(a, b, r = 0.04, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg); g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return g;
}
export function tube(points, r = 0.05, seg = 32, sides = 8, closed = false) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), seg, r, sides, closed);
}
/** Extruded flat shape, centred on z. draw(shape) traces the outline. */
export function plate(draw, depth = 0.1, bevel = 0.02, curve = 10) {
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('uv'); return g;
}
/** Hexagonal crystal standing on y = 0. */
export const crystal = (r, h, seg = 6) => { const g = lathe([[0.0001, 0], [r * 0.86, 0], [r, h * 0.2], [r * 0.82, h * 0.74], [0.0001, h]], seg).toNonIndexed(); g.computeVertexNormals(); return g; };

// ── Soft sculpted forms ─────────────────────────────────────────────────────
// Naive surface nets over a signed distance field: smooth, cushion-like shapes for trees, clouds and rock.
export function sculpt(sdf, min, max, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), at3 = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) val[at3(x, y, z)] = sdf(min[0] + x * step, min[1] + y * step, min[2] + z * step);
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], quads = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[at3(x + corner[c][0], y + corner[c][1], z + corner[c][2])]; if (v[c] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]), A = corner[a], B = corner[b];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; k++;
    }
    id[at3(x, y, z)] = pos.length / 3;
    pos.push(min[0] + (x + sx / k) * step, min[1] + (y + sy / k) * step, min[2] + (z + sz / k) * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) quads.push(a, c, b, a, d, c); else quads.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = val[at3(x, y, z)] < 0;
    if (s !== val[at3(x + 1, y, z)] < 0) quad(id[at3(x, y - 1, z - 1)], id[at3(x, y, z - 1)], id[at3(x, y, z)], id[at3(x, y - 1, z)], !s);
    if (s !== val[at3(x, y + 1, z)] < 0) quad(id[at3(x - 1, y, z - 1)], id[at3(x - 1, y, z)], id[at3(x, y, z)], id[at3(x, y, z - 1)], !s);
    if (s !== val[at3(x, y, z + 1)] < 0) quad(id[at3(x - 1, y - 1, z)], id[at3(x, y - 1, z)], id[at3(x, y, z)], id[at3(x - 1, y, z)], !s);
  }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length), e = step * 0.6;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    let a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l;
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(quads);
  return g;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Melted-together spheres: [x, y, z, r][] */
export function puff(spheres, step = 0.14, k = 0.35, rough = 0, billow = 0, floor = -1e9) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const [x, y, z, r] of spheres) [x, y, z].forEach((c, i) => { lo[i] = Math.min(lo[i], c - r - step * 2.5); hi[i] = Math.max(hi[i], c + r + step * 2.5); });
  return sculpt((x, y, z) => {
    let d = 1e9; for (const s of spheres) d = smin(d, Math.hypot(x - s[0], y - s[1], z - s[2]) - s[3], k);
    if (rough) d += noise(x * 3.1, y * 3.1, z * 3.1) * rough;
    if (billow) d += (Math.abs(noise(x * 1.9 + 3, y * 1.9, z * 1.9)) + Math.abs(noise(x * 4.1, y * 4.1 + 7, z * 4.1)) * 0.5 - 0.34) * billow;
    return y < floor + 0.4 ? Math.max(d, (floor - y) * 0.8) : d;
  }, lo, hi, step);
}

/** Collects parts and hands back one merged geometry. */
export class Kit {
  constructor() { this.parts = []; }
  add(geo, bottom, top, kind, range) { this.parts.push(bottom === undefined ? geo : paint(geo, bottom, top, kind, range)); return this; }
  gold(geo) { return this.add(geo, '#dfa232', '#ffcf63', GOLD); }
  porcelain(geo, bottom = '#e6dcea', top = '#fffaf0', range) { return this.add(geo, bottom, top, PORCELAIN, range); }
  glow(geo, a = '#ffd98a', b = a) { return this.add(geo, a, b, GLOW); }
  /** Place everything added inside fn at a spot. */
  place(x, y, z, o, fn) { const k = new Kit(); fn(k); for (const g of k.parts) this.parts.push(at(g, x, y, z, o)); return this; }
  build() { return merge(this.parts); }
}
