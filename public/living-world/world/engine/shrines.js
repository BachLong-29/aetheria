// Quests on the path. Each one stands at its own hour.
// Waiting: the emblem floats inside a gold ring. Next: the ground pulses. Done: a tree grows there and a lantern joins the sky.
import * as THREE from 'three';
import gsap from 'gsap';
import { angleOf, landOf, toHours, clamp } from '../state/clock.js';
import { surface, shader, halos } from './materials.js';
import { emblem, EMBLEMS } from './emblems.js';
import { setArt, clearArt } from './art.js';
import { Kit, at, cyl, ball, ring, lathe, tube, plate, paint, merge, GOLD, PORCELAIN, col } from './shapes.js';
import { CROWNS } from './flora.js';
import { groundY, polar, R_SHRINE, STREAMS } from './isle.js';
import { TONES } from './palette.js';

const GAP = 0.37; // hours between neighbours, so shrines never touch
/** Spread quests along the path near their real hour. */
export function layout(items) {
  const list = items.map((q) => ({ id: q.id, want: toHours(q.time) < 5 ? 23.9 : toHours(q.time) })).sort((a, b) => a.want - b.want).map((q) => ({ ...q, h: q.want }));
  const keep = (q) => { q.h = clamp(q.h, 6.55, 23.7); for (const s of [10, 13, 17]) if (Math.abs(q.h - (s - 0.17)) < 0.33) q.h = q.want >= s - 0.17 ? s + 0.18 : s - 0.52; };
  list.forEach(keep);
  for (let it = 0; it < 40; it++) { for (let i = 1; i < list.length; i++) { const d = GAP - (list[i].h - list[i - 1].h); if (d > 0.002) { list[i].h += d / 2; list[i - 1].h -= d / 2; } } if (it % 4 === 3 || it > 34) list.forEach((q) => { q.h = clamp(q.h, 6.55, 23.7); }); }
  return new Map(list.map((q) => [q.id, q.h]));
}

export function makeShrines({ onArt } = {}) {
  const group = new THREE.Group(), pick = [], live = new Map(), mat = surface(), two = surface({ side: THREE.DoubleSide }), leaf = surface({ wind: 0.02, leaf: 0.12, wrap: 0.45 });
  const base = (() => { const k = new Kit(); for (const [r, y] of [[0.56, 0], [0.46, 0.1], [0.36, 0.2]]) k.porcelain(at(lathe([[0.001, 0], [r - 0.02, 0], [r, 0.025], [r, 0.085], [r - 0.03, 0.11], [0.001, 0.11]], 34), 0, y, 0), '#dccfe6', '#fffaf0'); k.gold(at(ring(0.47, 0.016, 40), 0, 0.105, 0, { rx: Math.PI / 2 })); k.gold(at(ring(0.27, 0.016, 34), 0, 0.312, 0, { rx: Math.PI / 2 })); return k.build(); })();
  const haloGeo = (() => { const k = new Kit(); k.gold(ring(0.56, 0.026, 56, 8)); for (let i = 0; i < 4; i++) { const t = i * 1.5708; k.gold(at(ball(0.05, 10), Math.sin(t) * 0.56, Math.cos(t) * 0.56, 0)); } return k.build(); })();
  const treeGeo = {}; const tree = (land) => treeGeo[land] || (treeGeo[land] = (() => { const t = { dawn: ['#e9a93a', '#fff0bf'], deep: ['#8e74d8', '#efe6ff'], afternoon: ['#4dbf9c', '#d9f8e3'], twilight: ['#ea7fae', '#ffe3ee'] }[land]; const c = CROWNS.round(); const n = c.attributes.normal, p = c.attributes.position, a = col(t[0]), b = col(t[1]), o = new THREE.Color(), q = c.attributes.color; for (let i = 0; i < p.count; i++) { o.copy(a).lerp(b, clamp(0.5 + n.getY(i) * 0.45 + p.getY(i) * 0.25, 0, 1)); q.setXYZ(i, o.r, o.g, o.b); } at(c, 0, 1.12, 0, { s: 0.92 }); const parts = [c, paint(tube([[0, 0.28, 0], [0.05, 0.55, 0], [-0.03, 0.85, 0], [0, 1.1, 0]], 0.065, 10, 7), '#8f7aa6', '#cbb3c0')]; for (const [x, y, z] of [[0.46, 1.1, 0.36], [-0.36, 1.16, 0.42], [0.06, 1.04, 0.52], [0.52, 1.36, 0.1], [-0.2, 1.52, 0.4], [0.26, 1.5, 0.38]]) parts.push(paint(at(ball(0.062, 10), x, y, z), '#d99e1c', '#ffe08a', GOLD)); return merge(parts); })());
  const flagTone = { rose: ['#f3a6c0', '#ffe3ec'], cream: ['#ecd29a', '#fff5de'], violet: ['#b9a4ee', '#efe8ff'], cyan: ['#8bd8de', '#e6fbfa'] };
  const poleGeo = (() => { const k = new Kit(); k.porcelain(lathe([[0.3, 0], [0.3, 0.07], [0.12, 0.13], [0.001, 0.13]], 22)); k.gold(at(cyl(0.028, 0.022, 2.0, 10), 0, 0.1, 0)); k.gold(at(ball(0.055, 12), 0, 2.12, 0)); return k.build(); })();
  const cloth = (tone) => { const g = new THREE.PlaneGeometry(0.92, 0.6, 14, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.46, y = p.getY(i); p.setXY(i, x, y * (1 - Math.max(0, x - 0.72) * (Math.abs(y) < 0.05 ? 1.6 : 0))); } g.computeVertexNormals(); return paint(g, ...flagTone[tone] || flagTone.cream); };
  const clothMat = (() => { const m = surface({ side: THREE.DoubleSide, wrap: 0.4 }); const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed.z += sin(uTime * 2.4 - position.x * 5.0) * 0.09 * position.x; transformed.y += sin(uTime * 1.7 - position.x * 3.0) * 0.03 * position.x;\n#include <project_vertex>'); }; m.customProgramCacheKey = () => 'cloth'; return m; })();
  const proxyGeo = new THREE.CylinderGeometry(0.72, 0.72, 2.3, 8), proxyMat = new THREE.MeshBasicMaterial();
  const pulse = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), shader({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, uniforms: { uTone: { value: new THREE.Color('#f2b93c') } }, vertex: 'varying vec2 vUv; void main(){ vUv = position.xy / 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragment: 'varying vec2 vUv; uniform float uTime; uniform vec3 uTone; void main(){ float r = length(vUv), t = fract(uTime * 0.36); float a = smoothstep(0.07, 0.0, abs(r - (0.36 + t * 0.62))) * (1.0 - t) * 0.9 + smoothstep(0.62, 0.2, r) * 0.32; gl_FragColor = vec4(uTone * 1.1, a);\n#include <colorspace_fragment>\n}' })); pulse.rotation.x = -Math.PI / 2; pulse.visible = false; pulse.renderOrder = 2; group.add(pulse);
  let calm = false, hovered = null, selected = null, solo = null;

  /** A modelled emblem when there is one for the icon, the icon itself otherwise. */
  const dress = (mesh, q, plain) => { if (q.art && !EMBLEMS[q.icon]) setArt(mesh, q.art, onArt); else { clearArt(mesh); mesh.geometry = emblem(q.icon); mesh.material = plain; } return mesh; };
  const make = (q, h) => {
    const g = new THREE.Group(), land = landOf(h).id, s = { id: q.id, g, h, land, event: q.kind === 'event', done: false, grow: { v: 0 }, born: { v: 0 } }; place(s, h);
    const proxy = new THREE.Mesh(proxyGeo, proxyMat); proxy.position.y = 1.1; proxy.visible = false; proxy.userData = { type: 'quest', id: q.id }; g.add(proxy); pick.push(proxy); s.proxy = proxy;
    if (s.event) { const pole = new THREE.Mesh(poleGeo, mat); pole.castShadow = true; const flag = new THREE.Mesh(cloth(q.tone), clothMat); flag.position.set(0.02, 1.72, 0); flag.castShadow = true; const badge = dress(new THREE.Mesh(), q, mat); badge.scale.setScalar(0.62); badge.position.set(0.44, 1.74, 0.12); s.badge = badge; g.add(pole, flag, badge); }
    else { const b = new THREE.Mesh(base, mat); b.castShadow = b.receiveShadow = true; const e = dress(new THREE.Mesh(), q, two); e.castShadow = true; const r = new THREE.Mesh(haloGeo, mat); r.castShadow = true; const t = new THREE.Mesh(tree(land), leaf); t.castShadow = true; t.scale.setScalar(0.0001); t.visible = false; s.emblem = e; s.ring = r; s.tree = t; g.add(b, e, r, t); }
    group.add(g); live.set(q.id, s); return s;
  };
  const place = (s, h) => { s.h = h; s.a = angleOf(h); const [x, z] = polar(s.a, R_SHRINE); s.y = groundY(s.a, R_SHRINE) - 0.02; s.g.position.set(x, s.y, z); s.g.rotation.y = s.a; };
  const drop = (s) => { group.remove(s.g); pick.splice(pick.indexOf(s.proxy), 1); live.delete(s.id); };

  return {
    group, pick, live,
    setCalm: (v) => { calm = v; },
    /** Match the world to the schedule. travel: the whole day is being swapped. */
    sync(items, { travel = false } = {}) {
      const hours = layout(items), seen = new Set(); let i = 0;
      for (const q of items) { seen.add(q.id); const h = hours.get(q.id); let s = live.get(q.id); const fresh = !s; if (!s) { s = make(q, h); if (!calm) gsap.fromTo(s.born, { v: 0 }, { v: 1, duration: 0.9, delay: (travel ? 0.25 : 0) + i++ * 0.07, ease: 'back.out(1.7)' }); else s.born.v = 1; }
        if (s.event) dress(s.badge, q, mat); else dress(s.emblem, q, two);
        if (Math.abs(s.h - h) > 0.001) { if (calm || travel) place(s, h); else { const o = { h: s.h }; gsap.to(o, { h, duration: 0.8, ease: 'power2.inOut', onUpdate: () => place(s, o.h) }); } const land = landOf(h).id; if (!s.event && land !== s.land) { s.land = land; s.tree.geometry = tree(land); } }
        if (!s.event && s.done !== !!q.done) { s.done = !!q.done; const to = s.done ? 1 : 0; gsap.killTweensOf(s.grow); if (fresh || calm) s.grow.v = to; else gsap.to(s.grow, { v: to, duration: s.done ? 1.5 : 0.7, delay: s.done ? 0.35 : 0, ease: s.done ? 'elastic.out(1, 0.62)' : 'power2.in' }); }
      }
      for (const s of [...live.values()]) if (!seen.has(s.id)) { if (calm) drop(s); else { live.delete(s.id); pick.splice(pick.indexOf(s.proxy), 1); gsap.to(s.born, { v: 0, duration: 0.45, ease: 'back.in(1.6)', onUpdate: () => { s.g.scale.setScalar(Math.max(0.0001, s.born.v)); }, onComplete: () => group.remove(s.g) }); } }
    },
    mark({ next, over = [] }) { this.nextId = next; this.overdue = new Set(over); const s = next && live.get(next); pulse.visible = !!s; if (s) { pulse.position.set(s.g.position.x, s.y + 0.06, s.g.position.z); pulse.material.uniforms.uTone.value.copy(col(TONES[s.land].main)).lerp(col('#ffffff'), 0.15); } },
    hover: (id) => { hovered = id; }, select: (id) => { selected = id; }, only: (id) => { solo = id; },
    spot(id) { const s = live.get(id); return s ? { a: s.a, r: R_SHRINE, y: s.y } : { a: 0, r: R_SHRINE, y: 0.4 }; },
    top(id, out) { const s = live.get(id); if (!s) return null; const e = s.event ? 2.55 : 2.35 - s.grow.v * 0.05; return out.copy(s.g.position).setY(s.y + e * s.born.v); },
    heart(id, out) { const s = live.get(id); return s ? out.copy(s.g.position).setY(s.y + 1.25) : null; },
    update(dt, t) {
      for (const s of live.values()) { s.k = (s.k ?? 1) + ((solo && s.id !== solo ? 0 : 1) - (s.k ?? 1)) * (calm ? 1 : 1 - Math.exp(-dt * 4)); s.g.scale.setScalar(Math.max(0.0001, s.born.v * s.k)); const lift = s.id === hovered || s.id === selected ? 1 : 0; s.l = (s.l || 0) + (lift - (s.l || 0)) * (1 - Math.exp(-dt * 9));
        if (s.event) { s.badge.rotation.y = Math.sin(t * 0.8 + s.h) * 0.25; s.badge.scale.setScalar(0.62 + s.l * 0.1); continue; }
        const g = clamp(s.grow.v, 0, 1), w = 1 - g, over = this.overdue?.has(s.id); s.emblem.visible = s.ring.visible = w > 0.02; s.tree.visible = s.grow.v > 0.02;
        s.emblem.scale.setScalar(Math.max(0.001, w * (0.98 + s.l * 0.14))); s.emblem.position.y = 1.28 + Math.sin(t * 1.15 + s.h * 2) * 0.05 + s.l * 0.08 + g * 0.8; s.emblem.rotation.y = Math.sin(t * 0.6 + s.h) * 0.32 + g * 7;
        s.ring.scale.setScalar(Math.max(0.001, w)); s.ring.position.y = 1.28; s.ring.rotation.set(0, Math.sin(t * 0.35 + s.h) * 0.16, over ? Math.sin(t * 2.2) * 0.12 : t * 0.12);
        s.tree.scale.setScalar(Math.max(0.0001, s.grow.v * (1 + s.l * 0.05))); }
    },
  };
}
