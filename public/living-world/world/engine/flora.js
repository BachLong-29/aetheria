// Everything that grows. All of it instanced: hundreds of plants, a dozen draw calls.
import * as THREE from 'three';
import { angleOf } from '../state/clock.js';
import { surface } from './materials.js';
import { puff, tube, paint, merge, rng, col, at, paintBy, noise } from './shapes.js';
import { groundY, onStream, polar, R_IN, R_OUT, R_PATH } from './isle.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color();

/** Canopy shapes, shaded from violet-grey roots to sunlit crown. */
const crown = (spheres, step = 0.15, billow = 0.2) => { const g = puff(spheres, step, 0.24, 0.03, billow); return paintBy(g, (x, y, z, nx, ny, nz, o) => { const k = Math.min(1, Math.max(0, 0.5 + ny * 0.42 + y * 0.22)); o.copy(col('#b9a6cf')).lerp(col('#ffffff'), k); }); };
export const CROWNS = {
  round: () => crown([[0, 0, 0, 0.6], [0.42, -0.14, 0.12, 0.42], [-0.42, -0.1, -0.06, 0.44], [0.08, 0.4, 0.04, 0.42], [-0.16, 0.2, 0.34, 0.36], [0.16, 0.1, -0.38, 0.38]]),
  tall: () => crown([[0, -0.35, 0, 0.34], [0.03, 0.1, 0.02, 0.36], [-0.03, 0.55, 0, 0.3], [0.02, 0.95, 0, 0.21], [0, 1.25, 0, 0.12]], 0.13),
  flat: () => crown([[0, 0, 0, 0.42], [0.5, -0.05, 0.05, 0.32], [-0.5, -0.04, 0.02, 0.34], [0.08, -0.02, 0.48, 0.32], [-0.05, 0, -0.48, 0.32], [0.05, 0.2, 0, 0.3]].map(([x, y, z, r]) => [x, y * 0.7, z, r * 0.78]), 0.13),
  cloud: () => crown([[0, 0.1, 0, 0.62], [0.72, -0.05, 0.12, 0.48], [-0.7, -0.02, 0.05, 0.5], [0.28, 0.5, -0.05, 0.46], [-0.34, 0.46, 0.12, 0.44], [0.1, -0.02, 0.6, 0.46], [-0.1, 0.02, -0.6, 0.46], [1.12, -0.22, 0, 0.3], [-1.12, -0.2, 0, 0.3]], 0.17),
  bush: () => crown([[0, 0.1, 0, 0.34], [0.3, 0.02, 0.06, 0.25], [-0.28, 0.03, -0.04, 0.26], [0.02, 0.02, 0.28, 0.24]], 0.15, 0.14),
};

export function plantFlora(tier) {
  const group = new THREE.Group(), rand = rng(99), leaf = surface({ wind: 0.028, leaf: 0.12, wrap: 0.45 }), wood = surface(), D = tier.density;
  const lists = { round: [], tall: [], flat: [], cloud: [], bush: [] }, trunks = [];
  const plant = (kind, a, r, s, tone, lift = 1) => { const [x, z] = polar(a, r), y = groundY(a, r); const th = kind === 'bush' ? 0 : (kind === 'tall' ? 0.42 : kind === 'flat' ? 1.25 : 0.72) * s * lift; lists[kind].push([x, y + th + (kind === 'bush' ? 0.02 : 0.28 * s), z, s, rand() * 6.28, tone]); if (th) trunks.push([x, y - 0.06, z, s, th + 0.34 * s, rand() * 6.28]); };
  const pick = (a) => a[Math.floor(rand() * a.length)];
  /** Scatter between two hours, keeping the path, the shrines and the landmarks clear. */
  const scatter = (n, h0, h1, r0, r1, fn, clear = []) => { let tries = 0; for (let i = 0; i < n && tries < n * 14; tries++) { const h = h0 + rand() * (h1 - h0), a = angleOf(h), r = r0 + rand() * (r1 - r0); if (onStream(a, r, 1.35) || clear.some(([ch, cr, d]) => { const [x, z] = polar(a, r), [u, v] = polar(angleOf(ch), cr); return Math.hypot(x - u, z - v) < d; })) continue; fn(a, r); i++; } };
  const tones = { dawn: ['#ffd98a', '#ffe7ab', '#f9c97e', '#fff0c4'], deep: ['#c9b6f5', '#ddd0fb', '#b7a2ee', '#eadffc'], noon: ['#8fdcc4', '#b6ead2', '#7fd2c6', '#d2f2d8'], dusk: ['#ffb8d0', '#ffcfe0', '#f79fc2', '#ffe1ea'], night: ['#b8a7ee', '#cbbdf5', '#a898e2'] };

  scatter(Math.round(15 * D), 6.3, 9.8, R_IN + 0.95, 10.55, (a, r) => plant('round', a, r, 0.62 + rand() * 0.5, pick(tones.dawn)), [[7.7, 9.6, 1.7], [6.35, 11, 2], [9.1, 9.7, 1.4]]);
  scatter(Math.round(17 * D), 10.15, 12.75, R_IN + 0.95, 10.5, (a, r) => plant('tall', a, r, 0.72 + rand() * 0.6, pick(tones.deep)), [[11.5, 9.65, 2.0], [10.75, 9.9, 1.0], [12.3, 9.9, 1.0]]);
  scatter(Math.round(12 * D), 13.2, 16.7, R_IN + 0.95, 10.4, (a, r) => plant('flat', a, r, 0.75 + rand() * 0.5, pick(tones.noon)), [[14.1, 9.3, 1.6], [16.1, 9.6, 1.5], [15, 9, 1.5]]);
  scatter(Math.round(11 * D), 17.3, 22, R_IN + 0.95, 10.4, (a, r) => plant('cloud', a, r, 0.62 + rand() * 0.42, pick(tones.dusk)), [[18.45, 9.6, 2.6], [20.3, 9.6, 2.1], [22.4, 9.6, 1.6]]);
  scatter(Math.round(8 * D), 22.1, 24, R_IN + 0.95, 10.4, (a, r) => plant('round', a, r, 0.6 + rand() * 0.4, pick(tones.night)), [[22.4, 9.6, 1.6]]);
  { // the great blossom tree: separate clouds of blossom on spreading branches
    const a = angleOf(18.45), [tx, tz] = polar(a, 9.6), ty = groundY(a, 9.6), c = Math.cos(a), s = Math.sin(a), limbs = [];
    for (const [x, y, z, k, tone] of [[0, 3.05, 0, 1.0, '#ffc2d8'], [1.15, 2.55, 0.25, 0.86, '#ffaecb'], [-1.2, 2.5, 0.1, 0.9, '#ffb9d3'], [0.45, 2.35, 0.95, 0.74, '#ffd3e3'], [-0.5, 2.2, 0.98, 0.7, '#f9a3c4'], [0.3, 2.4, -1.0, 0.8, '#ffb3ce'], [-0.7, 2.75, -0.8, 0.72, '#ffd9e6'], [1.85, 2.0, 0.55, 0.56, '#ffc7db'], [-1.95, 1.95, 0.35, 0.56, '#ffa9c9'], [0.62, 3.5, -0.1, 0.62, '#ffe1ea']]) {
      lists.cloud.push([tx + x * c + z * s, ty + y, tz - x * s + z * c, k * 0.86, rand() * 6.28, tone]); if (k > 0.55) limbs.push([x * 0.92, y - 0.2, z * 0.92]); }
    const parts = [tube([[0.05, -0.1, 0], [-0.06, 0.5, 0.04], [0.05, 1.05, 0], [0, 1.6, 0]], 0.2, 14, 9)]; for (const [x, y, z] of limbs) parts.push(tube([[0, 1.0, 0], [x * 0.35, 1.0 + (y - 1) * 0.62, z * 0.35], [x, y, z]], 0.075, 10, 6));
    const bark = new THREE.Mesh(paint(merge(parts), '#7f6794', '#b890a8'), wood); bark.position.set(tx, ty, tz); bark.rotation.y = a; bark.castShadow = true; group.add(bark); }
  [[6.1, 9.9, 'dawn'], [10.1, 12.9, 'deep'], [13.1, 16.9, 'noon'], [17.2, 21.8, 'dusk'], [22, 24, 'night']].forEach(([h0, h1, t]) => { for (let h = Math.ceil(h0) + 0.5; h < h1; h++) for (let i = 0; i < Math.round(3 * D + 0.4); i++) { const a = angleOf(h + (rand() - 0.5) * 0.36), r = R_OUT - 0.42 - rand() * 0.5; if (!onStream(a, r, 1.2)) plant('bush', a, r, 0.34 + rand() * 0.34, pick(tones[t])); } scatter(Math.round((h1 - h0) * 4.2 * D), h0, h1, R_IN + 0.75, 10.5, (a, r) => plant('bush', a, r, 0.45 + rand() * 0.5, pick(tones[t]))); });

  for (const kind in lists) { const list = lists[kind]; if (!list.length) continue; const mesh = new THREE.InstancedMesh(CROWNS[kind](), leaf, list.length); list.forEach(([x, y, z, s, r, tone], i) => { mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), S.setScalar(s))); mesh.setColorAt(i, K.set(tone)); }); mesh.castShadow = true; mesh.frustumCulled = false; group.add(mesh); }
  const trunk = paint(tube([[0, 0, 0], [0.03, 0.35, 0.02], [-0.02, 0.7, 0.01], [0, 1, 0]], 0.075, 8, 7), '#8f7aa6', '#c9b3c4'); const tm = new THREE.InstancedMesh(trunk, wood, trunks.length);
  trunks.forEach(([x, y, z, s, h, r], i) => tm.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), S.set(s, h, s)))); tm.castShadow = true; tm.frustumCulled = false; group.add(tm);

  // ── Grass and flowers ───────────────────────────────────────────────────
  const blade = (rx, rz, h, lean) => { const g = new THREE.BufferGeometry(), w = 0.034; g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.8 + lean * 0.3, h * 0.5, 0, w * 0.8 + lean * 0.3, h * 0.5, 0, lean, h, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); const o = at(g, rx * 0.06, 0, rz * 0.06, { ry: rx * 4 + rz }), n = o.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return o; };
  const tuft = paint(merge([blade(0, 0, 0.2, 0.05), blade(1, 0.4, 0.15, -0.07), blade(-1, -0.6, 0.17, 0.08), blade(0.3, 1, 0.13, 0.05)]), '#e6dce6', '#ffffff');
  const N = Math.round(2600 * D), grass = new THREE.InstancedMesh(tuft, surface({ wind: 0.16, wrap: 0.5, side: THREE.DoubleSide, upright: true }), N); let gi = 0;
  const gt = { dawn: ['#f2dca4', '#fdecc4', '#f8e4b2'], deep: ['#d0c3f2', '#e3d9fb'], noon: ['#a6e0c6', '#bfead0', '#d3f3da'], dusk: ['#f2b9d3', '#fbd2e2', '#eeb2d0'], night: ['#b6aae6', '#cabff0'] };
  while (gi < N) { const h = 5 + rand() * 20.2, a = angleOf(h), outer = rand() < 0.42, r = outer ? R_PATH + 0.62 + rand() * 1.55 : R_IN + 0.6 + rand() * (R_PATH - R_IN - 1.25); if (onStream(a, r, 1.2) || noise(Math.sin(a) * r * 0.9, 5, Math.cos(a) * r * 0.9) < -0.12 || (r > 12.95 && r < 14.1 && Math.abs(h - Math.round(h)) < 0.17)) continue; const [x, z] = polar(a, r), t = h < 6 ? 'night' : h < 10 ? 'dawn' : h < 13 ? 'deep' : h < 17 ? 'noon' : h < 22 ? 'dusk' : 'night', s = 0.6 + rand() * 0.75; grass.setMatrixAt(gi, M.compose(P.set(x, groundY(a, r) - 0.02, z), Q.setFromEuler(E.set(0, rand() * 6.28, 0)), S.set(s, s * (t === 'dawn' ? 1.35 : 1), s))); grass.setColorAt(gi++, K.set(pick(gt[t]))); }
  grass.receiveShadow = true; grass.frustumCulled = false; group.add(grass);

  const petals = []; for (let i = 0; i < 5; i++) { const p = new THREE.CircleGeometry(0.036, 5); petals.push(at(p, Math.cos(i * 1.2566) * 0.042, 0, Math.sin(i * 1.2566) * 0.042, { rx: -1.2, ry: -i * 1.2566 + 1.57 })); } const heart = new THREE.SphereGeometry(0.022, 5, 4);
  const flower = merge([paint(merge(petals), '#ffffff', '#ffffff'), paint(at(heart, 0, 0.012, 0), '#f2b93c', '#ffd668')]), F = Math.round(620 * D), blooms = new THREE.InstancedMesh(flower, surface({ side: THREE.DoubleSide, wrap: 0.5, upright: true }), F); let fi = 0;
  const ft = { dawn: ['#ffffff', '#fff3cf', '#ffd27a'], deep: ['#efe8ff', '#ffffff'], noon: ['#ffffff', '#ffe9a8', '#ffd0e0'], dusk: ['#ffd7e6', '#ffffff', '#ff9fc4'], night: ['#e2d8ff', '#fff4c9'] };
  while (fi < F) { const h = 5.2 + rand() * 20, a = angleOf(h), r = rand() < 0.5 ? R_PATH + 0.65 + rand() * 1.3 : R_IN + 0.9 + rand() * 2.6; if (onStream(a, r, 1.2) || noise(Math.sin(a) * r * 0.7, 11, Math.cos(a) * r * 0.7) < 0.02 || (r > 12.95 && r < 14.1 && Math.abs(h - Math.round(h)) < 0.17)) continue; const [x, z] = polar(a, r), t = h < 6 ? 'night' : h < 10 ? 'dawn' : h < 13 ? 'deep' : h < 17 ? 'noon' : h < 22 ? 'dusk' : 'night', s = 0.9 + rand() * 0.9; blooms.setMatrixAt(fi, M.compose(P.set(x, groundY(a, r) + 0.09 + rand() * 0.09, z), Q.setFromEuler(E.set(rand() * 0.5 - 0.25, rand() * 6, rand() * 0.5 - 0.25)), S.setScalar(s))); blooms.setColorAt(fi++, K.set(pick(ft[t]))); }
  blooms.frustumCulled = false; group.add(blooms);
  return { group };
}
