// Carved gold, one motif at a time: scrolls, acanthus leaves, shells, rosettes, bezels. Everything else is composed from these.
import { TONES, TAU, RAD, curl, arc, starLine, lerp } from '../core/forge.js';

const { gold, goldSoft } = TONES;

/** One smooth, ribbed blade: the stroke every leaf, shell and rosette is made of. a: where it points, k0 to k1: how it bends sideways, roll: how far its tip curls at you. */
export function blade(f, { x, y, z = 0, a, len = 0.6, w = 0.16, k0 = 0, k1 = 0, roll = 0.35, tone = gold, tilt = 0, n = 8, nv = 6, back = false, full = 0.72 }) {
  const line = curl({ x, y, z, a, len, k0, k1, pow: 1.3, n }); line.forEach((p, i) => { const t = i / n; p.z = z + roll * len * (0.62 * Math.sin(t * 2.0) - 0.42 * t * t * t); p.tilt = tilt * (1 - t * 0.5); });
  return f.leaf(line, (u) => w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * Math.pow(u, full))), 0.8), tone, { nv, lift: 0.5, flute: 0.12, back });
}
/** Acanthus: a middle blade with pairs of side blades that follow its bend, largest near the foot. */
export function acanthus(f, { x, y, z = 0, a, len = 0.6, w = 0.2, k0 = 0, k1 = 0, roll = 0.35, pairs = 2, tone = gold, tilt = 0, spread = 0.62, back = false }) {
  const path = curl({ x, y, z, a, len, k0, k1, pow: 1.3, n: 20 });
  for (let i = pairs - 1; i >= 0; i--) for (const s of [-1, 1]) { const t = 0.05 + i * (0.42 / Math.max(1, pairs)), p = path[Math.round(t * 20)], l = len * (0.66 - i * 0.13); blade(f, { x: p.x, y: p.y, z: z + 0.012 + roll * len * 0.5 * Math.sin(t * 2), a: p.a + s * (spread - i * 0.06), len: l, w: w * (0.7 - i * 0.07), k0: k0 * 0.6 - s * 0.5 / len, k1: k1 * 0.5 + s * 1.0 / len, roll: roll * 0.85, tone, tilt: tilt + s * 0.22, n: 7, nv: 4, back }); }
  return blade(f, { x, y, z: z + 0.03, a, len, w, k0, k1, roll, tone, tilt, back, n: 10 });
}
/** The classic scroll: a stem that winds into a volute while blades break from its outer edge like a crest of feathers. */
export function scroll(f, { x, y, z = 0, a, len = 1.6, k0 = 0.4, k1 = 9, pow = 3, r = 0.075, leaves = 5, size = 0.6, eye = 1.5, tone = gold, calyx = true, first = 0.03, last = 0.7, back = false }) {
  const n = Math.round(18 + len * 13), line = curl({ x, y, z, a, len, k0, k1, pow, n, wave: 0.1 }), s = Math.sign(k1) || 1, e = line[n];
  for (let i = leaves - 1; i >= 0; i--) { const t = lerp(first, last, leaves > 1 ? i / (leaves - 1) : 0.4), p = line[Math.round(t * n)], g = size * (1 - 0.55 * Math.pow(i / Math.max(1, leaves), 1.2)); blade(f, { x: p.x, y: p.y, z: p.z + r * 0.1 - i * 0.004, a: p.a - s * 0.36, len: g, w: g * 0.25, k0: s * 0.1 / g, k1: -s * 2.3 / g, roll: 0.34, tone, tilt: s * 0.3, back }); if (g > size * 0.62) blade(f, { x: p.x, y: p.y, z: p.z + r * 0.3, a: p.a - s * 0.12, len: g * 0.72, w: g * 0.17, k0: 0, k1: -s * 1.6 / g, roll: 0.42, tone, tilt: s * 0.2, back }); }
  f.bar(line, (t) => r * (0.5 + 0.8 * Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - t * 0.4)), tone, { n: 9, groove: 0.3, deep: 1.05 });
  f.ball(e.x, e.y, (e.z || 0) + r * 0.35, r * eye, tone, { n: 11 });
  if (calyx) acanthus(f, { x: line[0].x, y: line[0].y, z: line[0].z + r, a: line[0].a, len: size * 0.86, w: size * 0.2, k0: 0, k1: s * 1.2, roll: 0.3, pairs: 2, tone, back });
  return e;
}
/** A fan of petals, like a scallop shell standing up. */
export function shell(f, { x, y, z = 0, a = Math.PI / 2, r = 0.7, n = 7, open = 2.3, tone = gold, w = 0.15 }) {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) - 0.5 : 0, d = a + t * open, l = r * (1 - 0.34 * Math.abs(t) * 2); blade(f, { x: x + Math.cos(d) * 0.05 * r, y: y + Math.sin(d) * 0.05 * r, z: z + 0.06 * r * (1 - Math.abs(t) * 2), a: d, len: l, w: w * r / 0.7 * (1 - Math.abs(t) * 0.5), k0: 0, k1: t * 1.6 / r, roll: 0.36, tone, n: 9 }); }
  f.dome(x, y, z, 0.12 * (r / 0.7), 0.16 * (r / 0.7), tone);
}
/** Petals around a bead. */
export function rosette(f, { x, y, z = 0, r = 0.2, n = 6, tone = gold, heart = goldSoft }) {
  for (let i = 0; i < n; i++) blade(f, { x: x + Math.cos((i / n) * TAU) * r * 0.12, y: y + Math.sin((i / n) * TAU) * r * 0.12, z, a: (i / n) * TAU + 0.2, len: r, w: r * 0.36, roll: 0.5, tone, n: 7, nv: 6 });
  f.dome(x, y, z, r * 0.34, r * 0.4, heart);
}
/** Rim that holds a gem. The gem itself belongs to another material, so its place is returned. */
export function bezel(f, { x, y, z = 0, rx, ry = rx, tone = gold, n = 28, claws = 0 }) {
  const path = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(c / rx, s / ry) || 1; return { x: x + c * rx, y: y + s * ry, nx: c / rx / l, ny: s / ry / l, z }; }), w = Math.min(rx, ry);
  f.moulding(path, [[w * 0.42, 0], ...arc(w * 0.24, w * 0.1, w * 0.17, 0, 180, 7), [w * 0.05, w * 0.12], ...arc(w * 0.0, w * 0.16, w * 0.06, 0, 180, 4), [-w * 0.1, 0]], tone, { loop: true });
  for (let i = 0; i < claws; i++) { const a = (i + 0.5) * TAU / claws; f.ball(x + Math.cos(a) * rx * 1.02, y + Math.sin(a) * ry * 1.02, z + w * 0.26, w * 0.15, tone, { n: 8 }); }
  return { x, y, z, rx, ry };
}
/** A cut stone: table, crown and girdle, for the gem material. */
export function stone(f, { x, y, z = 0, rx, ry = rx, h = 0.6, n = 10, tone, turn = 0 }) {
  const ringAt = (k, up, off) => Array.from({ length: n }, (_, i) => { const a = turn + ((i + off) / n) * TAU; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, z + up * Math.min(rx, ry)]; });
  const A = ringAt(1, 0, 0), B = ringAt(0.82, h * 0.62, 0.5), C = ringAt(0.5, h, 0), mid = [x, y, z + h * Math.min(rx, ry)], tri = (a, b, c) => facets.push([a, b, c]), facets = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], A[j], B[i]); tri(B[i], A[j], B[j]); tri(B[i], B[j], C[j]); tri(B[i], C[j], C[i]); tri(C[i], C[j], mid); }
  return cut(f, facets, tone);
}
/** Flat triangles, each with its own normal. Points counter-clockwise seen from outside. */
export const cut = (f, list, t) => f.flat(list, t);

/** Four-pointed star with a ridge along every ray. */
export const star = (f, x, y, z, R, t = gold, o = {}) => f.at(x, y, z, { rz: o.turn || 0 }, () => f.facet(starLine(o.n || 4, R, R * (o.inner ?? 0.24), Math.PI / 2, o.long || 1), R * (o.h ?? 0.26), t, { back: o.back, edge: 0.75 }));
/** Crescent moon lying in the picture plane, horns up when turn is 0. */
export function crescent(f, { x, y, z = 0, R = 1, thick = 0.34, deep = 0.3, from = -200, to = 20, tone = gold, groove = 0.2, n = 56, paint }) {
  const line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = lerp(from, to, t) * RAD; return { x: x + Math.cos(a) * R, y: y + Math.sin(a) * R, z }; });
  return f.bar(line, (t) => Math.max(0.004, thick * R * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.75)), tone, { n: 18, deep: deep / thick, groove, paint });
}
/** A rope of pearls or beads along even spots. */
export const beads = (f, spots, r, t = gold, o = {}) => { for (const p of spots) f.dome(p.x + (p.nx || 0) * (o.out || 0), p.y + (p.ny || 0) * (o.out || 0), (o.z || 0), r, r * (o.h || 1), t, { n: o.n || 8, rings: 3 }); return f; };

