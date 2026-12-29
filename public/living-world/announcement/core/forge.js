// The goldsmith's bench. Every ornament is drawn as a surface over a (u, v) grid, so the whole artifact is
// modelled in code: nothing to download, and any part can be reshaped by changing a number.
import * as THREE from '../../world/vendor/three.module.min.js';

export { THREE };
export const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483647.5 - 1; };
export function noise(x, y = 0, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), w = f(z - zi);
  return lerp(lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}

const cache = new Map();
/** Hex to a linear-light colour. Shared, so never change what it returns. */
export const lin = (hex) => { if (!cache.has(hex)) cache.set(hex, new THREE.Color(hex)); return cache.get(hex); };
/** What a surface is made of. `lo` is the colour that gathers in the crevices. */
export const tone = (hi, lo, metal, rough, glow = 0) => ({ hi: lin(hi), lo: lin(lo), metal, rough, glow });
export const TONES = {
  gold: tone('#ffdd98', '#a85f22', 1, 0.18),
  goldSoft: tone('#ffe9bd', '#c08040', 1, 0.3),
  rose: tone('#ffc0a2', '#9d4a4c', 1, 0.24),
  dark: tone('#3a1f7c', '#120733', 0.25, 0.3),
  rosework: tone('#3a1f7c', '#120733', 0.25, 0.3, 4), // enamel cut in circles on a rose engine (its uv is the plain position)
  night: tone('#26135c', '#0d0528', 0.1, 0.42),
  violet: tone('#7b52d9', '#2c1370', 0.35, 0.22),
  ivory: tone('#fff6e6', '#d9b7c9', 0, 0.42),
  pearl: tone('#fdeef4', '#c79ad8', 0.12, 0.2),
  lamp: tone('#fff0c4', '#ffb45e', 0, 0.5, 1),
};

const Q = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), R = new THREE.Vector3(), OUT = { c: new THREE.Color(), metal: 0, rough: 0, glow: 0, ao: 1 };
const quat = new THREE.Quaternion(), eul = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
const grow = (a, n, k) => { if (a.length >= n * k) return a; const b = new a.constructor(Math.max(n * k, a.length * 2)); b.set(a); return b; };

export class Forge {
  constructor(room = 6000) {
    this.n = 0; this.m = 0; this.M = new THREE.Matrix4();
    this.P = new Float32Array(room * 3); this.N = new Float32Array(room * 3); this.C = new Float32Array(room * 3); this.S = new Float32Array(room * 4); this.T = new Float32Array(room * 2); this.I = new Uint32Array(room * 6);
  }
  room(v, i) { const n = this.n + v; this.P = grow(this.P, n, 3); this.N = grow(this.N, n, 3); this.C = grow(this.C, n, 3); this.S = grow(this.S, n, 4); this.T = grow(this.T, n, 2); this.I = grow(this.I, this.m + i, 1); }

  /** Work inside a moved, turned, scaled (or mirrored) space. */
  at(x, y, z, o, fn) {
    const keep = this.M, s = o.s ?? 1; quat.setFromEuler(eul.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'YXZ'));
    this.M = keep.clone().multiply(new THREE.Matrix4().compose(pos.set(x, y, z), quat, scl.set((o.sx ?? s) * (o.flip ? -1 : 1), o.sy ?? s, o.sz ?? s)));
    fn(this); this.M = keep; return this;
  }

  /**
   * A surface over a grid. fn(u, v, out) writes a point. Normals come from the shape itself.
   * o.side: 'front' faces +z (default), 'back' faces -z, 'out' faces away from the middle of each row, 'keep' trusts the drawing order.
   * o.ao: 0..1 or fn(u, v, point); o.paint(u, v, point, surface) may override anything.
   */
  grid(nu, nv, fn, t, o = {}) {
    const W = nv + 1, H = nu + 1, base = this.n; this.room(W * H, nu * nv * 6);
    const { P, N, C, S, T, I } = this, M = this.M, id = (i, j) => (base + i * W + j) * 3, out = OUT;
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const u = i / nu, v = j / nv, n = base + i * W + j; fn(u, v, Q);
      out.c.copy(t.hi); out.metal = t.metal; out.rough = t.rough; out.glow = t.glow; out.ao = o.ao === undefined ? 1 : typeof o.ao === 'function' ? clamp(o.ao(u, v, Q)) : o.ao;
      if (o.paint) o.paint(u, v, Q, out); C[n * 3] = lerp(t.lo.r, out.c.r, out.ao); C[n * 3 + 1] = lerp(t.lo.g, out.c.g, out.ao); C[n * 3 + 2] = lerp(t.lo.b, out.c.b, out.ao);
      S[n * 4] = out.metal; S[n * 4 + 1] = out.rough; S[n * 4 + 2] = out.glow; S[n * 4 + 3] = out.ao; if (o.uv) { const w = o.uv(u, v, Q); T[n * 2] = w[0]; T[n * 2 + 1] = w[1]; } else { T[n * 2] = u; T[n * 2 + 1] = v; }
      Q.applyMatrix4(M); P[n * 3] = Q.x; P[n * 3 + 1] = Q.y; P[n * 3 + 2] = Q.z;
    }
    const diff = (a, b, to) => to.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
    const du = (i, j) => diff(id(i ? i - 1 : o.loopU ? nu - 1 : 0, j), id(i < nu ? i + 1 : o.loopU ? 1 : nu, j), A), dv = (i, j) => diff(id(i, j ? j - 1 : o.loopV ? nv - 1 : 0), id(i, j < nv ? j + 1 : o.loopV ? 1 : nv), B);
    let vote = 0; const side = o.side || 'front', e = M.elements, fx = e[8], fy = e[9], fz = e[10];
    for (let i = 0; i < H; i++) {
      let cx = 0, cy = 0, cz = 0; if (side === 'out') { for (let j = 0; j < nv; j++) { const k = id(i, j); cx += P[k]; cy += P[k + 1]; cz += P[k + 2]; } cx /= nv; cy /= nv; cz /= nv; }
      for (let j = 0; j < W; j++) {
        du(i, j); if (A.lengthSq() < 1e-14) du(i, j < nv / 2 ? j + 1 : j - 1); dv(i, j); if (B.lengthSq() < 1e-14) dv(i < nu / 2 ? i + 1 : i - 1, j);
        D.crossVectors(A, B); const l = D.length() || 1, k = id(i, j); N[k] = D.x / l; N[k + 1] = D.y / l; N[k + 2] = D.z / l;
        vote += side === 'out' ? (P[k] - cx) * D.x + (P[k + 1] - cy) * D.y + (P[k + 2] - cz) * D.z : (fx * D.x + fy * D.y + fz * D.z) * (side === 'back' ? -1 : 1);
      }
    }
    if (side === 'keep') vote = M.determinant();
    const turn = vote < 0; if (turn) for (let k = id(0, 0); k < (base + W * H) * 3; k++) N[k] = -N[k];
    let m = this.m; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * W + j, b = a + W, c = b + 1, d = a + 1; if (turn) { I[m++] = a; I[m++] = c; I[m++] = b; I[m++] = a; I[m++] = d; I[m++] = c; } else { I[m++] = a; I[m++] = b; I[m++] = c; I[m++] = a; I[m++] = c; I[m++] = d; } }
    this.m = m; this.n = base + W * H; return this;
  }

  // ── Round things ──────────────────────────────────────────────────────────
  ball(x, y, z, r, t, o = {}) { const n = o.n || 12, rx = o.rx ?? r, ry = o.ry ?? r, rz = o.rz ?? r; return this.grid(Math.max(5, Math.round(n * 0.7)), n, (u, v, q) => { const a = u * Math.PI, b = v * TAU; q.set(x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry, z + Math.sin(a) * Math.sin(b) * rz); }, t, { loopV: true, side: 'out', ...o }); }
  /** Half a ball looking at you: a bead, stud or cabochon. */
  dome(x, y, z, r, h, t, o = {}) { const n = o.n || 14; return this.grid(o.rings || 5, n, (u, v, q) => { const a = u * Math.PI / 2, b = v * TAU; q.set(x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(a) * Math.sin(b) * r, z + Math.cos(a) * h); }, t, { loopV: true, ao: (u) => 1 - 0.55 * u * u * u, ...o }); }
  /** Turned shape around the y axis. Draw the profile [[radius, y], …] from the bottom, up the outside, to the top. */
  lathe(pts, t, o = {}) { const n = o.n || 28, dark = o.shade === false ? null : shade(pts.map(([r, y]) => [-y, r]).reverse()).reverse(); return this.strips(pts, (strip, from) => this.grid(strip.length - 1, n, (u, v, q) => { const s = strip[Math.round(u * (strip.length - 1))], a = v * TAU; q.set(Math.cos(a) * s[0], s[1], Math.sin(a) * s[0]); }, t, { loopV: true, side: 'keep', ao: (u) => (dark ? dark[from + Math.round(u * (strip.length - 1))] : 1), ...o })); }

  /** Splits a profile where it has a hard corner, so edges stay crisp and curves stay smooth. */
  strips(pts, fn, closed = false) {
    const cut = [0]; for (let i = 1; i < pts.length - 1; i++) { const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1], d = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1); if (d < 0.84) cut.push(i); }
    cut.push(pts.length - 1); for (let i = 0; i < cut.length - 1; i++) fn(pts.slice(cut[i], cut[i + 1] + 1), cut[i]); return this;
  }
  /**
   * Runs a moulding profile along an outline that lies in the picture plane.
   * path: [{ x, y, nx, ny, k }] counter-clockwise (n points outward, k is the mitre stretch).
   * profile: [[out, forward], …] from the outside in; with side 'keep' it may also turn back into the depth.
   */
  moulding(path, profile, t, o = {}) {
    const dark = shade(profile), L = path.length - 1;
    return this.strips(profile, (strip, from) => this.grid(L, strip.length - 1, (u, v, q) => { const p = path[Math.round(u * L)], s = strip[Math.round(v * (strip.length - 1))], k = p.k || 1; q.set(p.x + p.nx * s[0] * k, p.y + p.ny * s[0] * k, s[1] + (p.z || 0)); }, t,
      { loopU: o.loop, side: o.side, paint: o.paint, uv: o.uv, ao: (u, v) => dark[from + Math.round(v * (strip.length - 1))] * (o.ao ?? 1) }));
  }

  // ── Drawn things ──────────────────────────────────────────────────────────
  /** A bar that follows a line, thick and thin. line: [{x, y, z}], r(t): radius. */
  bar(line, r, t, o = {}) {
    const L = line.length - 1, n = o.n || 10, deep = o.deep ?? 0.9, groove = o.groove ?? 0, f = frames(line);
    return this.grid(L, n, (u, v, q) => { const i = Math.round(u * L), p = line[i], w = r(u), a = v * TAU, c = Math.cos(a), s = Math.sin(a), g = 1 - groove * Math.exp(-((s - 1) * (s - 1)) / 0.06), F = f[i];
      q.set(p.x + (F.nx * c * w) * g + F.bx * s * w * deep * g, p.y + (F.ny * c * w) * g + F.by * s * w * deep * g, (p.z || 0) + (F.nz * c * w) * g + F.bz * s * w * deep * g); }, t, { loopV: true, side: 'out', ao: o.ao || ((u, v) => 0.5 + 0.5 * smooth(-0.8, 0.5, Math.sin(v * TAU))), paint: o.paint });
  }
  /**
   * A carved leaf that grows along a line. w(t): half width; lobes scallops its edge, flute carves its veins,
   * lift raises the middle and roll curls the tip towards you.
   */
  leaf(line, w, t, o = {}) {
    const L = line.length - 1, nv = o.nv || 8, f = frames(line), lobes = o.lobes || 0, amp = o.amp ?? 0.24, lift = o.lift ?? 0.5, flute = o.flute ?? 0.1, lean = o.lean ?? 0.5;
    const pt = (u, v, q, drop) => { const x = v * 2 - 1, e = Math.abs(x), i = u * L, a = Math.floor(Math.min(L - 1, i)), k = i - a, p = line[a], n = line[Math.min(L, a + 1)], F = f[a], G = f[Math.min(L, a + 1)];
      const edge = lobes ? 1 - amp * (1 - Math.abs(Math.sin(Math.PI * (u * lobes - e * lean)))) * e * smooth(0, 0.12, u) : 1, W = w(u) * edge * x, h = w(u) * (lift * (1 - Math.pow(e, 1.7)) + flute * Math.cos(x * Math.PI * 3)) - drop;
      const nx = lerp(F.nx, G.nx, k), ny = lerp(F.ny, G.ny, k), nz = lerp(F.nz, G.nz, k), bx = lerp(F.bx, G.bx, k), by = lerp(F.by, G.by, k), bz = lerp(F.bz, G.bz, k);
      q.set(lerp(p.x, n.x, k) + nx * W + bx * h, lerp(p.y, n.y, k) + ny * W + by * h, lerp(p.z || 0, n.z || 0, k) + nz * W + bz * h); };
    const nu = o.nu || L, ao = o.ao || ((u, v) => (0.42 + 0.58 * smooth(0, 0.35, u)) * (0.72 + 0.28 * Math.cos((v * 2 - 1) * Math.PI * 3)));
    this.grid(nu, nv, (u, v, q) => pt(u, v, q, 0), t, { ao, paint: o.paint, side: o.side });
    if (o.back !== false) this.grid(nu, nv, (u, v, q) => pt(u, v, q, o.thick ?? 0.02), t, { ao: 0.3, side: o.side === 'back' ? 'front' : 'back' });
    return this;
  }
  /** A star, rosette or gem with straight facets. outline: [[x, y], …], ridge heights at the middle and the rim. */
  facet(outline, h, t, o = {}) {
    const n = outline.length, base = this.n, M = this.M; this.room(n * 3 * (o.back ? 2 : 1), n * 3 * (o.back ? 2 : 1)); const { P, N, C, S, T, I } = this;
    const put = (i, x, y, z, c, ao) => { Q.set(x, y, z).applyMatrix4(M); P[i * 3] = Q.x; P[i * 3 + 1] = Q.y; P[i * 3 + 2] = Q.z; C[i * 3] = lerp(t.lo.r, c.r, ao); C[i * 3 + 1] = lerp(t.lo.g, c.g, ao); C[i * 3 + 2] = lerp(t.lo.b, c.b, ao); S[i * 4] = t.metal; S[i * 4 + 1] = t.rough; S[i * 4 + 2] = t.glow; S[i * 4 + 3] = ao; T[i * 2] = x; T[i * 2 + 1] = y; };
    const flip = M.determinant() < 0; let i = base, m = this.m;
    for (const s of o.back ? [1, -1] : [1]) for (let k = 0; k < n; k++) {
      const a = outline[k], b = outline[(k + 1) % n]; put(i, 0, 0, h * s + (o.z || 0), t.hi, 1); put(i + 1, a[0], a[1], (o.rim || 0) * s + (o.z || 0), t.hi, o.edge ?? 0.7); put(i + 2, b[0], b[1], (o.rim || 0) * s + (o.z || 0), t.hi, o.edge ?? 0.7);
      A.set(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]); B.set(P[i * 3 + 6] - P[i * 3], P[i * 3 + 7] - P[i * 3 + 1], P[i * 3 + 8] - P[i * 3 + 2]); D.crossVectors(A, B).normalize(); const w = (s < 0) !== flip; if (w) D.negate();
      for (let j = 0; j < 3; j++) { N[(i + j) * 3] = D.x; N[(i + j) * 3 + 1] = D.y; N[(i + j) * 3 + 2] = D.z; } I[m++] = i; I[m++] = i + (w ? 2 : 1); I[m++] = i + (w ? 1 : 2); i += 3;
    }
    this.n = i; this.m = m; return this;
  }

  /** A soft body from a distance field (surface nets). paint(point, normal, surface) colours it. */
  solid(sdf, lo, hi, step, t, paint) {
    const [nx, ny, nz] = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 1), val = new Float32Array(nx * ny * nz), at = (x, y, z) => x + nx * (y + ny * z), id = new Int32Array(val.length).fill(-1), v = new Float32Array(8), pt = new THREE.Vector3(), nr = new THREE.Vector3(), out = OUT;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) val[at(x, y, z)] = sdf(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step);
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], K = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      let inside = 0; for (let c = 0; c < 8; c++) { v[c] = val[at(x + K[c][0], y + K[c][1], z + K[c][2])]; if (v[c] < 0) inside++; } if (!inside || inside === 8) continue; let a = 0, b = 0, c = 0, k = 0; for (const [i, j] of E) { if ((v[i] < 0) === (v[j] < 0)) continue; const s = v[i] / (v[i] - v[j]); a += K[i][0] + (K[j][0] - K[i][0]) * s; b += K[i][1] + (K[j][1] - K[i][1]) * s; c += K[i][2] + (K[j][2] - K[i][2]) * s; k++; }
      pt.set(lo[0] + (x + a / k) * step, lo[1] + (y + b / k) * step, lo[2] + (z + c / k) * step); const e = step * 0.7; nr.set(sdf(pt.x + e, pt.y, pt.z) - sdf(pt.x - e, pt.y, pt.z), sdf(pt.x, pt.y + e, pt.z) - sdf(pt.x, pt.y - e, pt.z), sdf(pt.x, pt.y, pt.z + e) - sdf(pt.x, pt.y, pt.z - e)).normalize(); this.room(1, 18); const n = this.n++; id[at(x, y, z)] = n;
      out.c.copy(t.hi); out.metal = t.metal; out.rough = t.rough; out.glow = t.glow; out.ao = 1; paint?.(pt, nr, out); this.P.set([pt.x, pt.y, pt.z], n * 3); this.N.set([nr.x, nr.y, nr.z], n * 3); this.C.set([lerp(t.lo.r, out.c.r, out.ao), lerp(t.lo.g, out.c.g, out.ao), lerp(t.lo.b, out.c.b, out.ao)], n * 3); this.S.set([out.metal, out.rough, out.glow, out.ao], n * 4); this.T.set([pt.x, pt.y], n * 2);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; this.room(0, 6); const q = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]; this.I.set(q, this.m); this.m += 6; };
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const s = val[at(x, y, z)] < 0; if (s !== val[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !s); if (s !== val[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !s); if (s !== val[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !s); }
    return this;
  }
  /** Flat triangles, each with its own normal. Corners counter-clockwise seen from outside. */
  flat(list, t, ao = 1) {
    const M = this.M, flip = M.determinant() < 0; this.room(list.length * 3, list.length * 3); const { P, N, C, S, T, I } = this;
    for (const tri of list) {
      const i = this.n; tri.forEach((p, j) => { Q.set(p[0], p[1], p[2]).applyMatrix4(M); P[(i + j) * 3] = Q.x; P[(i + j) * 3 + 1] = Q.y; P[(i + j) * 3 + 2] = Q.z; T[(i + j) * 2] = p[0]; T[(i + j) * 2 + 1] = p[1]; });
      A.set(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]); B.set(P[i * 3 + 6] - P[i * 3], P[i * 3 + 7] - P[i * 3 + 1], P[i * 3 + 8] - P[i * 3 + 2]); D.crossVectors(A, B).normalize(); if (flip) D.negate();
      for (let j = 0; j < 3; j++) { const n = i + j; N[n * 3] = D.x; N[n * 3 + 1] = D.y; N[n * 3 + 2] = D.z; C[n * 3] = lerp(t.lo.r, t.hi.r, ao); C[n * 3 + 1] = lerp(t.lo.g, t.hi.g, ao); C[n * 3 + 2] = lerp(t.lo.b, t.hi.b, ao); S[n * 4] = t.metal; S[n * 4 + 1] = t.rough; S[n * 4 + 2] = t.glow; S[n * 4 + 3] = ao; }
      I[this.m++] = i; I[this.m++] = i + (flip ? 2 : 1); I[this.m++] = i + (flip ? 1 : 2); this.n += 3;
    }
    return this;
  }

  /** Hands over the finished piece, packed small: 16-bit normals and colours, 8-bit surface data. */
  build() {
    const { n, m } = this, g = new THREE.BufferGeometry(), N = new Int16Array(n * 4), C = new Uint16Array(n * 4), S = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(this.N[i * 3 + k] * 32767); C[i * 4 + k] = Math.round(clamp(this.C[i * 3 + k]) * 65535); } C[i * 4 + 3] = 65535; S[i * 4] = this.S[i * 4] * 255; S[i * 4 + 1] = this.S[i * 4 + 1] * 255; S[i * 4 + 2] = clamp(this.S[i * 4 + 2] / 4) * 255; S[i * 4 + 3] = this.S[i * 4 + 3] * 255; }
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(S, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.T.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, m) : Uint16Array.from(this.I.subarray(0, m)), 1)); return g;
  }
}

/** How much sky each point of a moulding profile sees: the shadow that sits in its grooves. */
export function shade(p) {
  return p.map(([x, y], i) => {
    let open = 0; const rays = 18; for (let r = 0; r < rays; r++) {
      const a = Math.PI * ((r + 0.5) / rays), dx = Math.cos(a), dy = Math.sin(a), ox = x + dx * 0.004, oy = y + dy * 0.004; let hit = 0;
      for (let k = 0; k < p.length - 1 && !hit; k++) { if (k === i || k === i - 1) continue; const [ax, ay] = p[k], ex = p[k + 1][0] - ax, ey = p[k + 1][1] - ay, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const s = ((ax - ox) * ey - (ay - oy) * ex) / d, t = ((ax - ox) * dy - (ay - oy) * dx) / d; if (s > 0 && s < 0.9 && t >= 0 && t <= 1) hit = 1 - s / 0.9; }
      open += 1 - hit; }
    return clamp(0.12 + 0.95 * Math.pow(open / rays, 1.5));
  });
}
/** A steady frame for every point of a line: n across it (in the picture plane), b towards the viewer. */
export function frames(line) {
  return line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; D.set(b.x - a.x, b.y - a.y, (b.z || 0) - (a.z || 0)).normalize(); R.set(0, 0, 1); if (p.up) R.copy(p.up); A.crossVectors(R, D); if (A.lengthSq() < 1e-6) A.set(1, 0, 0); A.normalize(); if (p.tilt) A.applyAxisAngle(D, p.tilt); B.crossVectors(D, A).normalize(); return { nx: A.x, ny: A.y, nz: A.z, bx: B.x, by: B.y, bz: B.z }; });
}

// ── Lines ───────────────────────────────────────────────────────────────────
/** A line whose bend changes steadily: k0 to k1 turns per unit, the curve behind every good scroll. */
export function curl({ x = 0, y = 0, z = 0, a = 0, len = 1, k0 = 0, k1 = 6, pow = 2, n = 36, rise = 0, wave = 0 }) {
  const out = []; let h = a, px = x, py = y; const d = len / n;
  for (let i = 0; i <= n; i++) { const t = i / n; out.push({ x: px, y: py, z: z + rise * Math.sin(t * Math.PI * 0.5) + wave * Math.sin(t * Math.PI), a: h, t }); const k = k0 + (k1 - k0) * Math.pow(t, pow); h += k * d * 0.5; px += Math.cos(h) * d; py += Math.sin(h) * d; h += k * d * 0.5; }
  return out;
}
export const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * RAD; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
export const circle = (r, n = 128, a0 = 0, a1 = TAU, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n), c = Math.cos(a), s = Math.sin(a); return { x: cx + c * r, y: cy + s * r, nx: c, ny: s, a }; });
/** A plaque with scooped corners, as separate runs that meet in clean mitres. */
export function plaque(w, h, c, n = 12) {
  const X = w / 2, Y = h / 2, runs = [], q = Math.SQRT1_2, m = Math.SQRT2;
  const line = (x0, y0, x1, y1, nx, ny, e0, e1, cuts = 1) => { const r = []; for (let i = 0; i <= cuts; i++) { const t = i / cuts, end = i === 0 ? e0 : i === cuts ? e1 : null; r.push({ x: lerp(x0, x1, t), y: lerp(y0, y1, t), nx: end ? end[0] * q : nx, ny: end ? end[1] * q : ny, k: end ? m : 1 }); } runs.push(r); };
  const scoop = (cx, cy, a0, a1, e0, e1) => { const r = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * RAD, end = i === 0 ? e0 : i === n ? e1 : null; r.push({ x: cx + Math.cos(a) * c, y: cy + Math.sin(a) * c, nx: end ? end[0] * q : -Math.cos(a), ny: end ? end[1] * q : -Math.sin(a), k: end ? m : 1 }); } runs.push(r); };
  line(X - c, Y, -X + c, Y, 0, 1, [1, 1], [-1, 1], 6); scoop(-X, Y, 0, -90, [-1, 1], [-1, 1]);
  line(-X, Y - c, -X, -Y + c, -1, 0, [-1, 1], [-1, -1], 6); scoop(-X, -Y, 90, 0, [-1, -1], [-1, -1]);
  line(-X + c, -Y, X - c, -Y, 0, -1, [-1, -1], [1, -1], 6); scoop(X, -Y, 180, 90, [1, -1], [1, -1]);
  line(X, -Y + c, X, Y - c, 1, 0, [1, -1], [1, 1], 6); scoop(X, Y, 270, 180, [1, 1], [1, 1]); return runs;
}
/** Even spots along runs of points, for beads and studs. */
export function along(runs, gap, from = 0) { const out = []; for (const r of runs) { let d = from; for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y); while (d <= l) { const t = l ? d / l : 0; out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t) }); d += gap; } d -= l; } } return out; }
/** Outline of a star: n points, outer and inner radius. */
export const starLine = (n, R, r, turn = Math.PI / 2, long = 1) => Array.from({ length: n * 2 }, (_, i) => { const a = turn + (i / (n * 2)) * TAU, q = i % 2 ? r : R * (i % 4 === 0 ? long : 1); return [Math.cos(a) * q, Math.sin(a) * q]; });
