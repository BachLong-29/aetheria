// The floating market: a stall on the lagoon for each reward, its own icon turning above the counter.
import * as THREE from 'three';
import { setArt } from './art.js';
import { emblem, EMBLEMS } from './emblems.js';
import { surface, halos } from './materials.js';
import { Kit, at, cyl, ball, ring, lathe, cone, PORCELAIN } from './shapes.js';
import { STREAMS, WATER_Y, polar } from './isle.js';

export const STALLS = 7, SHOP_R = 6.1, SHOP_A = STREAMS[1];
const GAP = 0.27;
export const RARITY_TONE = { common: '#8f9bb3', uncommon: '#3fae7a', rare: '#3f86d6', epic: '#9a5fd0', legendary: '#e09a1f' };
const PALE = { common: '#e6e9f2', uncommon: '#d6f4e4', rare: '#d9ebff', epic: '#efe1ff', legendary: '#ffeec2' };

export function makeBazaar(list, { onArt } = {}) {
  const group = new THREE.Group(), mat = surface(), two = surface({ side: THREE.DoubleSide }), pick = [], glowAt = [];
  const shown = (list || []).slice(0, STALLS), proxyGeo = new THREE.CylinderGeometry(0.7, 0.7, 2.6, 8), proxyMat = new THREE.MeshBasicMaterial();
  const items = shown.map((r, i) => {
    const a = SHOP_A + (i - (shown.length - 1) / 2) * GAP, [x, z] = polar(a, SHOP_R), g = new THREE.Group(); g.position.set(x, WATER_Y, z); g.rotation.y = a;
    const tone = RARITY_TONE[r.rarity] || RARITY_TONE.common, pale = PALE[r.rarity] || PALE.common, k = new Kit();
    k.porcelain(lathe([[0.001, 0], [0.66, 0], [0.72, 0.08], [0.68, 0.18], [0.001, 0.2]], 30), '#d9cdee', '#fffaf0'); k.gold(at(ring(0.69, 0.022, 44), 0, 0.14, 0, { rx: Math.PI / 2 }));
    k.porcelain(at(cyl(0.3, 0.36, 0.42, 20), 0, 0.18, 0)); k.gold(at(ring(0.34, 0.018, 30), 0, 0.6, 0, { rx: Math.PI / 2 }));
    k.gold(at(cyl(0.026, 0.026, 1.75, 8), 0, 0.18, -0.46)); // the parasol stands behind the counter, so the icon is never under it
    k.add(at(cone(0.74, 0.34, 10), 0, 1.86, -0.46), tone, pale, PORCELAIN); k.gold(at(ball(0.06, 10), 0, 2.22, -0.46));
    const stall = new THREE.Mesh(k.build(), mat); stall.castShadow = stall.receiveShadow = true; g.add(stall);
    const goods = new THREE.Mesh(); if (r.art && !EMBLEMS[r.icon]) setArt(goods, r.art, onArt); else { goods.geometry = emblem(r.icon); goods.material = two; } goods.castShadow = true; goods.position.y = 1.16; g.add(goods);
    const proxy = new THREE.Mesh(proxyGeo, proxyMat); proxy.position.y = 1.2; proxy.visible = false; proxy.userData = { type: 'reward', id: r.id }; g.add(proxy); pick.push(proxy);
    group.add(g); glowAt.push([x, WATER_Y + 1.16, z, r.lock ? 0.5 : 1.35, tone]);
    return { id: r.id, a, g, goods, lift: 0 };
  });
  if (glowAt.length) group.add(halos(glowAt));
  let picked = null;
  const byId = (id) => items.find((x) => x.id === id);
  return {
    group, pick, items, byId,
    select: (id) => { picked = id; },
    /** Where the camera looks for a reward; the middle of the row for one without a stall. */
    angle: (id) => byId(id)?.a ?? SHOP_A,
    ends: () => (items.length ? [items[0].a, items[items.length - 1].a] : [SHOP_A, SHOP_A]),
    heart: (id, out) => { const it = byId(id); return it ? out.copy(it.g.position).setY(WATER_Y + 1.2) : null; },
    top: (it, out) => out.copy(it.g.position).setY(WATER_Y + 2.5),
    update(dt, t) {
      items.forEach((it, i) => { const on = it.id === picked; it.lift += ((on ? 1 : 0) - it.lift) * (1 - Math.exp(-dt * 8)); it.g.position.y = WATER_Y + Math.sin(t * 0.8 + i * 1.7) * 0.03; it.goods.rotation.y = Math.sin(t * 0.6 + i) * 0.4; it.goods.position.y = 1.16 + Math.sin(t * 1.15 + i * 2) * 0.05 + it.lift * 0.16; it.goods.scale.setScalar(1 + it.lift * 0.22); });
    },
  };
}
