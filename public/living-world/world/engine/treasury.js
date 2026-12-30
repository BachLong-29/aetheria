// Treasury Isle: a building for each wallet with its coins heaped in front, and a glass jar for each budget that fills as money is spent.
import * as THREE from 'three';
import { surface, shader, halos } from './materials.js';
import { Kit, at, cyl, ball, ring, lathe, cone, slab, plate, crystal, paint, paintBy, sculpt, noise, rng, col, PORCELAIN, GOLD, GLOW } from './shapes.js';
import { CROWNS } from './flora.js';
import { clamp } from '../state/clock.js';

export const WALLETS = 5, JARS = 7;
/** Where the isle floats: outside the ring of days, so the spire stands behind it. */
export const ISLE = { a: 2.05, r: 40, y: 4 };
const COINS = 150, HEAP = 0.95, JAR_R = 0.5, JAR_H = 1.3, STEP = 0.95, C = new THREE.Color();
const tint = (hex, k, to = '#ffffff') => `#${C.set(hex).lerp(col(to), k).getHexString()}`;
const flag = (k, x, y, z, tone) => { k.gold(at(cyl(0.025, 0.02, 0.75, 8), x, y, z)); k.add(at(plate((s) => { s.moveTo(0, 0); s.lineTo(0.46, 0.13); s.lineTo(0, 0.27); }, 0.02, 0.006, 2), x + 0.02, y + 0.42, z), tone, tint(tone, 0.4)); };

const BUILD = {
  bank(k, tone) { // a small temple
    for (const [w, d, y] of [[2.5, 2.0, 0], [2.26, 1.78, 0.13], [2.04, 1.58, 0.26]]) k.porcelain(at(slab(w, 0.14, d, 0.03), 0, y, 0), '#e2d6ef', '#fffdf6');
    k.porcelain(at(slab(1.36, 1.35, 0.95, 0.04), 0, 0.4, -0.14), '#e9def2', '#fffaf4'); k.glow(at(slab(0.44, 0.86, 0.05, 0.06), 0, 0.4, 0.35), '#ffc765', '#ffe6a6');
    for (const x of [-0.8, -0.28, 0.28, 0.8]) for (const z of [0.6, -0.62]) { k.porcelain(at(lathe([[0.15, 0], [0.15, 0.08], [0.1, 0.13], [0.085, 1.18], [0.15, 1.28], [0.15, 1.36], [0.001, 1.36]], 14), x, 0.4, z), '#eadff4', '#ffffff'); k.gold(at(ring(0.105, 0.02, 18, 6), x, 1.6, z, { rx: Math.PI / 2 })); }
    k.porcelain(at(slab(2.04, 0.16, 1.58, 0.03), 0, 1.76, 0)); k.gold(at(slab(2.12, 0.06, 1.66, 0.02), 0, 1.92, 0));
    k.add(at(plate((s) => { s.moveTo(-1.12, 0); s.lineTo(0, 0.68); s.lineTo(1.12, 0); }, 1.56, 0.05, 2), 0, 1.98, 0), tone, tint(tone, 0.5), PORCELAIN);
    k.gold(at(cyl(0.17, 0.17, 0.05, 24), 0, 2.22, 0.82, { rx: Math.PI / 2 })); flag(k, 0, 2.62, 0, tone); return 3.35;
  },
  cash(k, tone) { // a chest with its lid thrown back
    k.porcelain(at(slab(2.3, 0.16, 1.7, 0.05), 0, 0, 0), '#e2d6ef', '#fffdf6'); k.add(at(slab(1.8, 0.86, 1.12, 0.06), 0, 0.16, 0), tint(tone, 0.12, '#5a3520'), tint(tone, 0.25), PORCELAIN);
    for (const x of [-0.82, 0, 0.82]) k.gold(at(slab(0.14, 0.9, 1.18, 0.02), x, 0.15, 0)); k.gold(at(slab(1.88, 0.09, 1.2, 0.02), 0, 0.96, 0));
    k.glow(at(slab(1.56, 0.05, 0.88, 0.02), 0, 1.03, 0), '#ffcf6a', '#fff0b8');
    k.place(0, 1.05, -0.56, { rx: -0.95 }, (q) => { const lid = cyl(0.56, 0.56, 1.8, 26); q.add(at(at(lid, 0, -0.9, 0), 0, 0, 0.56, { rz: Math.PI / 2, sy: 1 }), tint(tone, 0.12, '#5a3520'), tint(tone, 0.35), PORCELAIN); for (const x of [-0.82, 0, 0.82]) q.gold(at(ring(0.57, 0.035, 36, 6), x, 0, 0.56, { ry: Math.PI / 2 })); });
    k.gold(at(slab(0.32, 0.36, 0.08, 0.05), 0, 0.66, 0.6)); k.add(at(ball(0.055, 10), 0, 0.84, 0.66), '#4a3520'); return 2.45;
  },
  ewallet(k, tone) { // a tower grown from crystal
    for (const [r, y] of [[1.15, 0], [0.94, 0.13]]) k.porcelain(at(cyl(r, r, 0.14, 40), 0, y, 0), '#d8d3f2', '#fffdf6'); k.gold(at(ring(0.95, 0.03, 44), 0, 0.28, 0, { rx: Math.PI / 2 }));
    const deep = tint(tone, 0.1), pale = tint(tone, 0.72); k.add(at(crystal(0.46, 2.9, 6), 0, 0.2, 0), deep, pale, 2.35);
    for (const [t, h, d, lean] of [[0.5, 1.5, 0.52, 0.2], [1.8, 1.05, 0.58, 0.28], [3.0, 1.7, 0.5, 0.17], [4.2, 0.95, 0.6, 0.3], [5.4, 1.3, 0.54, 0.22]]) k.add(at(crystal(0.21, h, 6), Math.sin(t) * d, 0.22, Math.cos(t) * d, { rx: Math.cos(t) * lean, rz: -Math.sin(t) * lean }), deep, pale, 2.3);
    k.gold(at(ring(0.62, 0.035, 48, 8), 0, 1.75, 0, { rx: Math.PI / 2 + 0.22 })); k.gold(at(ring(0.5, 0.028, 48, 8), 0, 2.25, 0, { rx: Math.PI / 2 - 0.2 })); return 3.3;
  },
};

/** Coins in the order they would fall: the heap widens and rises as more of them are shown. */
const heap = (() => {
  const r = rng(7), all = [];
  for (let y = 0; y < 14; y++) { const R = HEAP * (1 - y / 14); for (let j = 0, n = Math.max(1, Math.round(R * R * 30)); j < n; j++) { const d = Math.sqrt((j + 0.5) / n) * R, t = j * 2.4 + y; all.push({ x: Math.sin(t) * d, y: y * 0.052 + 0.02, z: Math.cos(t) * d * 0.8, tilt: r() * 0.5, spin: r() * 6.28, at: d / HEAP + y / 14 + r() * 0.06 }); } }
  return all.sort((a, b) => a.at - b.at).slice(0, COINS);
})();
const row = (n, gap) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);

const glassMat = () => shader({ transparent: true, depthWrite: false,
  vertex: `varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `varying vec3 vN, vP; void main(){ vec3 V = normalize(cameraPosition - vP), n = normalize(vN), R = reflect(-V, n); float f = pow(1.0 - max(dot(n, V), 0.0), 2.2), sp = pow(max(dot(R, uSunDir), 0.0), 60.0); vec3 c = mix(skyColor(vec3(R.x, abs(R.y), R.z)), vec3(1.0), 0.3) + uSunCol * sp; gl_FragColor = vec4(air(c, vP), clamp(0.1 + f * 0.6 + sp * 0.5, 0.0, 0.85));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });

function land() {
  const rock = sculpt((x, y, z) => { const u = x * 0.8, d = Math.hypot(u, z), t = clamp((y + 5.6) / 5.6, 0, 1), a = Math.atan2(u, z), R = 5.5 + noise(Math.sin(a) * 1.7 + 9, 1, Math.cos(a) * 1.7) * 0.45; return Math.max((d - R * Math.pow(t, 0.6) + noise(x * 0.8, y * 0.7, z * 0.8) * 0.6 + noise(x * 2.1, y * 1.9, z * 2.1) * 0.18) * 0.72, (y - 0.02 - noise(x * 0.7, 3, z * 0.7) * 0.05) * 0.9); }, [-8.2, -6.4, -6.8], [8.2, 0.7, 6.8], 0.36);
  return paintBy(rock, (x, y, z, nx, ny, nz, o) => { o.copy(col('#b3a5df')).lerp(col('#f3ebf6'), clamp((y + 4.2) / 4, 0, 1)); o.lerp(col('#fff6ea'), (Math.sin((y + noise(x, 0, z) * 0.5) * 3.8) * 0.5 + 0.5) * 0.3); if (ny > 0.35 && y > -0.7) { const path = Math.exp(-Math.pow((z - 1.35 - Math.sin(x * 0.7) * 0.18) / 0.62, 2)); o.lerp(C.copy(col('#cfe9c9')).lerp(col('#fff0c4'), 0.35 + noise(x * 0.8, 5, z * 0.8) * 0.3).lerp(col('#fff8ea'), path), clamp((ny - 0.35) * 3, 0, 1)); } });
}

/** Orange from 80%, red when it runs over: the same limits as the Finance page. */
const stateTone = (mat, v) => { mat.color.set(v > 1 ? '#e0365f' : v >= 0.8 ? '#f08a24' : '#3cc3b4'); mat.emissive.copy(mat.color).multiplyScalar(0.3); /* still readable at night */ };
let coinGeo = null;
/** A heap that shows more coins the more there is: show(0..1). */
function coinHeap(mat) {
  coinGeo ||= paint(cyl(0.15, 0.15, 0.045, 14), '#d99e1c', '#ffd668', GOLD); const coins = new THREE.InstancedMesh(coinGeo.clone(), mat, COINS), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  heap.forEach((c, j) => coins.setMatrixAt(j, M.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.tilt * 0.5, c.spin, c.tilt * 0.35)), S))); coins.castShadow = true; coins.computeBoundingSphere(); coins.show = (v) => { coins.count = Math.round(v * COINS); coins.visible = coins.count > 0; }; return coins;
}

/** A terrace of buildings, and jars that fill. */
function isle({ group, wallets, budgets, solid, both, proxy, items, glow }) {
  const gapW = wallets.length > 4 ? 2.2 : 2.85, small = wallets.length > 4 ? 0.8 : 1;
  if (wallets.length) { const wide = ((wallets.length - 1) / 2) * gapW + 2.1, k = new Kit(); for (const [grow, h, y] of [[0.42, 0.34, 0], [0.2, 0.34, 0.3], [0, STEP - 0.62, 0.62]]) { k.porcelain(at(cyl(1, 1, h, 72), 0, y, 0, { sx: wide + grow, sz: 2.35 + grow }), '#ddd0ee', '#fffaf2'); k.gold(at(ring(1, 0.012, 72, 6), 0, y + h, 0, { rx: Math.PI / 2, order: 'YXZ', sx: wide + grow, sy: 2.35 + grow })); } const steps = new THREE.Mesh(k.build(), solid); steps.position.set(0, 0, -1.65); steps.castShadow = steps.receiveShadow = true; group.add(steps); } // the wallets stand on a terrace, so the jars never hide their coins
  row(wallets.length, gapW).forEach((x, i) => {
    const w = wallets[i], g = new THREE.Group(), k = new Kit(), z = -2.25 + x * x * 0.01; g.position.set(x, STEP, z); g.rotation.y = -x * 0.045; g.scale.setScalar(small);
    const top = (BUILD[w.type] || BUILD.bank)(k, w.color), house = new THREE.Mesh(k.build(), both); house.castShadow = house.receiveShadow = true; g.add(house);
    const coins = coinHeap(solid); coins.position.set(0, 0.02, 1.8); g.add(coins);
    proxy('w', w.id, 1.2, top, g); group.add(g); glow.push([x, STEP + 1, z + 0.9, 1.5, tint(w.color, 0.4)]);
    items.push({ id: `w:${w.id}`, kind: 'wallet', g, y: STEP, top, dist: 8.6, high: 0.56, look: 1.25, apply: coins.show });
  });

  // One glass and one stand, shared by every jar.
  const stand = new Kit(); stand.porcelain(lathe([[0.001, 0], [0.62, 0], [0.66, 0.06], [0.62, 0.16], [0.001, 0.18]], 30), '#d9cdee', '#fffaf0'); stand.gold(at(ring(0.63, 0.02, 40), 0, 0.12, 0, { rx: Math.PI / 2 })); stand.gold(at(ring(JAR_R * 0.84, 0.045, 40), 0, 0.2 + JAR_H + 0.2, 0, { rx: Math.PI / 2 }));
  const standGeo = stand.build(), glass = glassMat(), glassGeo = lathe([[0.001, 0], [JAR_R * 0.92, 0], [JAR_R, 0.08], [JAR_R, JAR_H], [JAR_R * 0.84, JAR_H + 0.14], [JAR_R * 0.84, JAR_H + 0.2]], 34), bodyGeo = paint(cyl(JAR_R * 0.9, JAR_R * 0.9, 1, 30), '#cfcfd8', '#ffffff', PORCELAIN), spillKit = new Kit();
  for (let i = 0; i < 6; i++) { const t = i * 1.05 + 0.3, h = 0.45 + (i % 3) * 0.32; spillKit.add(at(ball(0.09, 10), Math.sin(t) * JAR_R, 0.2 + JAR_H + 0.16 - h / 2, Math.cos(t) * JAR_R, { sy: h / 0.18, sx: 0.6, sz: 0.6 }), '#ffffff', '#ffffff', PORCELAIN); } spillKit.add(at(ball(JAR_R * 0.86, 22), 0, 0.2 + JAR_H + 0.18, 0, { sy: 0.36 }), '#ffffff', '#ffffff', PORCELAIN); spillKit.add(at(ball(0.95, 24), 0, 0.03, 0.12, { sy: 0.05 }), '#ffffff', '#ffffff', PORCELAIN); const spillGeo = spillKit.build();
  row(budgets.length, budgets.length > 5 ? 1.55 : 1.75).forEach((x, i) => {
    const b = budgets[i], g = new THREE.Group(), z = 2.95 - x * x * 0.03; g.position.set(x, 0.02, z); g.rotation.y = x * 0.04;
    const base = new THREE.Mesh(standGeo, solid), body = new THREE.Mesh(bodyGeo, surface()), spill = new THREE.Mesh(spillGeo, body.material), shell = new THREE.Mesh(glassGeo, glass); base.castShadow = base.receiveShadow = body.castShadow = true; body.position.y = 0.21; shell.position.y = 0.2; shell.renderOrder = 4; g.add(base, body, spill, shell);
    proxy('b', b.id, 0.72, JAR_H + 0.6, g); group.add(g);
    items.push({ id: `b:${b.id}`, kind: 'budget', g, y: 0.02, top: JAR_H + 0.55, dist: 6.4, high: 0.42, look: 0.9, apply(v) { const fill = clamp(v, 0, 1); body.visible = fill > 0.004; body.scale.y = Math.max(0.001, fill * JAR_H); spill.visible = v > 1; stateTone(body.material, v); } });
  });
}

export function makeTreasury(data) {
  const group = new THREE.Group(), pick = [], items = [], solid = surface(), both = surface({ side: THREE.DoubleSide }), hidden = new THREE.MeshBasicMaterial(), glow = [];
  group.position.set(Math.sin(ISLE.a) * ISLE.r, ISLE.y, Math.cos(ISLE.a) * ISLE.r); group.rotation.y = ISLE.a; group.visible = false;
  const none = { group, pick, items, byId: () => undefined, spot: () => ({ x: group.position.x, y: ISLE.y, z: group.position.z }), top: (it, out) => out.copy(group.position), foot: (it, out) => out.copy(group.position), select() {}, set() {}, show() {}, update() {} };
  if (!data) return none;

  const ground = new THREE.Mesh(land(), surface({ leaf: 0.05 })); ground.receiveShadow = true; group.add(ground);
  const wallets = data.wallets.slice(0, WALLETS), jars = data.budgets.slice(0, JARS), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  const proxy = (type, id, r, h, g) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), hidden); m.position.y = h / 2; m.visible = false; m.userData = { type: 'vault', id: `${type}:${id}` }; g.add(m); pick.push(m); };

  isle({ group, wallets, budgets: jars, solid, both, proxy, items, glow });

  const leaves = surface({ wind: 0.02, leaf: 0.12, wrap: 0.45 }), r = rng(21), trees = Array.from({ length: 16 }, (_, i) => { const t = 1.75 + (i / 15) * 2.8, d = 4.4 + r() * 0.55; return [Math.sin(t) * d * 1.22, Math.cos(t) * d, 0.6 + r() * 0.5]; }), crowns = new THREE.InstancedMesh(CROWNS.round(), leaves, trees.length), trunks = new THREE.InstancedMesh(paint(cyl(0.07, 0.045, 1, 7), '#8f7aa6', '#cbb3c0'), solid, trees.length);
  trees.forEach(([x, z, s], i) => { crowns.setMatrixAt(i, M.compose(P.set(x, s * 1.15, z), Q.setFromEuler(E.set(0, i, 0)), S.setScalar(s))); crowns.setColorAt(i, C.set(['#ffd98a', '#b6ead2', '#ffe7ab', '#c9b6f5'][i % 4])); trunks.setMatrixAt(i, M.compose(P.set(x, -0.04, z), Q.identity(), S.set(s, s * 1.1, s))); }); S.setScalar(1); crowns.castShadow = true; crowns.computeBoundingSphere(); trunks.computeBoundingSphere(); group.add(crowns, trunks);
  const lamps = new Kit(); for (const [x, z] of [[-5.9, 1.5], [5.9, 1.5], [-3.9, 3.9], [3.9, 3.9]]) { lamps.porcelain(at(lathe([[0.12, 0], [0.12, 0.06], [0.05, 0.12], [0.045, 1.0], [0.1, 1.08]], 12), x, 0, z)); lamps.glow(at(ball(0.13, 14), x, 1.2, z), '#ffd98a', '#fff6d8'); lamps.gold(at(cone(0.15, 0.13, 12), x, 1.3, z)); glow.push([x, 1.2, z, 1.5, '#ffcf7a']); } const lampMesh = new THREE.Mesh(lamps.build(), solid); lampMesh.castShadow = true; group.add(lampMesh, halos(glow));

  let picked = null, up = 0, want = 0; const byId = (id) => items.find((x) => x.id === id), V = new THREE.Vector3(), still = () => { group.position.y = ISLE.y; group.updateMatrixWorld(); };
  const it = {
    group, pick, items, byId,
    select: (id) => { picked = id; },
    /** Resting place of an item in the world (the middle of the isle without one), whatever the isle is doing now. */
    spot(id) { const x = byId(id), y = group.position.y; still(); x ? V.set(0, 0, 0).applyMatrix4(x.g.matrixWorld) : V.set(0, 0, 0.8).applyMatrix4(group.matrixWorld); group.position.y = y; return { x: V.x, y: V.y, z: V.z, item: x }; },
    top: (x, out) => out.set(0, x.top + 0.1, 0).applyMatrix4(x.g.matrixWorld),
    foot: (x, out) => out.set(0, 0, 0.8).applyMatrix4(x.g.matrixWorld),
    /** Wallets are measured against the fullest wallet; the root keeps small ones visible. */
    set(next, move) { const most = Math.max(1, ...next.wallets.map((w) => w.balance)); for (const x of items) { const id = x.id.slice(2), w = x.kind === 'wallet' ? next.wallets.find((q) => q.id === id) : next.budgets.find((q) => q.id === id); if (!w) continue; x.goal = x.kind === 'wallet' ? Math.sqrt(Math.max(0, w.balance) / most) : w.limit > 0 ? w.spent / w.limit : w.spent > 0 ? 1.01 : 0; if (!move) { x.v = x.goal; x.apply(x.v); } } },
    show(on, now) { want = on ? 1 : 0; if (now) up = want; },
    update(dt, t) {
      up += (want - up) * (1 - Math.exp(-dt * (want ? 2.6 : 4))); group.visible = up > 0.02; if (!group.visible) return; group.position.y = ISLE.y - (1 - up) * 20 + Math.sin(t * 0.32) * 0.08 * up;
      const k = 1 - Math.exp(-dt * 3); for (const x of items) { if (Math.abs(x.goal - x.v) > 0.001) { x.v += (x.goal - x.v) * k; x.apply(x.v); } else if (x.v !== x.goal) { x.v = x.goal; x.apply(x.v); } x.lift += ((x.id === picked ? 1 : 0) - x.lift) * (1 - Math.exp(-dt * 8)); x.g.position.y = x.y + x.lift * 0.1; if (x.kind === 'budget') { x.away += ((picked?.[0] === 'w' ? 1 : 0) - x.away) * k; x.g.scale.setScalar(x.size * Math.max(0.001, 1 - x.away)); x.g.visible = x.away < 0.98; } /* the front row steps aside for a wallet */ }
    },
  };
  for (const x of items) Object.assign(x, { lift: 0, v: 0, goal: 0, size: x.g.scale.x, away: 0 }); it.set(data); return it;
}
/** Different things, not only different amounts: the isle has to be built again. */
export const treasuryKey = (t) => t && JSON.stringify([t.wallets.slice(0, WALLETS).map((w) => [w.id, w.type, w.color]), t.budgets.slice(0, JARS).map((b) => b.id)]);
