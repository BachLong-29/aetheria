// Spatial panels. Each HTML panel has a real position in the world, just in front of the camera's resting place.
// When the camera leans, the panel shifts a little. When the camera leaves, the panel stays behind.
import * as THREE from 'three';
import { clamp, smooth } from '../state/clock.js';

const DEPTH = 9, M4 = () => new THREE.Matrix4(), ANCHOR = M4(), REST = M4(), BACK = M4(), LEAN = M4(), L = M4(), R = M4(), Q = new THREE.Quaternion(), I = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const REACH = 1.25; // how far a panel may drift with the pointer: about a dozen pixels, never enough to lose a button

export class Panels {
  constructor(director, layer) { this.d = director; this.layer = layer; this.map = new Map(); this.held = false; this.off = new AbortController(); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { this.held = false; }, { signal: this.off.signal }); }
  dispose() { this.off.abort(); }
  /** opt: places it belongs to, side (-1 left, 1 right), yaw in degrees */
  add(key, el, opt) {
    const o = { key, el, face: 0, faceTo: 0, swing: 0, kept: M4(), shown: null, w: el.offsetWidth, h: el.offsetHeight, ...opt }, turn = (v) => () => { o.faceTo = v; this.d.steadyTo = v; }, off = new AbortController(), on = (t, f) => el.addEventListener(t, f, { signal: off.signal });
    on('pointerenter', turn(1)); on('pointerleave', turn(0)); on('focusin', turn(1)); on('focusout', turn(0)); on('pointerdown', () => { this.held = true; }); // a pressed button must not slide away from under the pointer
    const see = new ResizeObserver(() => { o.w = el.offsetWidth; o.h = el.offsetHeight; }); see.observe(el); this.map.set(key, o); return () => { off.abort(); see.disconnect(); this.map.delete(key); this.d.steadyTo = 0; };
  }
  leave() { for (const o of this.map.values()) if (o.places.includes(this.d.place)) this.d.rest(this.d.place, o.kept); } // called just before a flight
  update(dt, camera) {
    const d = this.d, { w, h } = d.size, fov = (camera.fov * Math.PI) / 360, persp = h / 2 / Math.tan(fov); this.layer.style.perspective = `${persp}px`; if (this.held && !d.flying) return;
    d.restNow(REST); BACK.copy(REST).invert(); LEAN.copy(camera.matrixWorld).invert().multiply(REST).decompose(P, Q, S); const reach = d.calm ? 0 : Math.min(1, REACH / d.now.r); LEAN.compose(P.multiplyScalar(reach), Q.slerp(I, 1 - reach), ONE); const flying = d.flying, came = flying ? d.fromPlace : null;
    for (const o of this.map.values()) {
      const here = o.places.includes(d.place), stays = here && (!flying || o.places.includes(came)), alpha = here ? (stays ? 1 : smooth(0.58, 0.98, d.k)) : flying && o.places.includes(came) ? 1 - smooth(0.0, 0.34, d.k) : 0;
      const vis = alpha > 0.01; if (vis !== o.shown) { o.shown = vis; o.el.style.visibility = vis ? 'visible' : 'hidden'; } const live = here && alpha > 0.6; if (live !== o.live) { o.live = live; o.el.inert = !live; } o.el.style.opacity = alpha > 0.995 ? '' : alpha.toFixed(3); if (!vis) continue;
      o.face += (o.faceTo - o.face) * (1 - Math.exp(-dt * 7)); o.swing += (clamp((d.hour - d.lagHour) * 9, -7, 7) - o.swing) * (1 - Math.exp(-dt * 8));
      const rf = d.calm ? 0 : 1, restP = h / 2 / Math.tan((stays ? camera.fov : here ? d.target().fov : camera.fov) * (Math.PI / 360)), unit = DEPTH / restP, bw = o.w, bh = o.h, m = o.margin(w, h), x = o.side * (w / 2 - m.x - bw / 2), y = m.top - h / 2 + bh / 2;
      const yaw = ((-o.side * o.yaw * (1 - o.face * 0.72) + (stays ? o.swing : 0)) * rf * Math.PI) / 180; L.compose(P.set(x * unit, -y * unit, -DEPTH + o.face * 0.12 * rf), Q.setFromEuler(E.set(0.012 * rf * (1 - o.face), yaw, 0)), ONE); R.copy(LEAN); if (!stays) { if (here) d.rest(d.place, ANCHOR); else ANCHOR.copy(o.kept); R.multiply(BACK).multiply(ANCHOR); } R.multiply(L);
      const e = R.elements, k = persp / DEPTH; o.el.style.transform = `translate(-50%,-50%) matrix3d(${e[0].toFixed(5)},${(-e[1]).toFixed(5)},${e[2].toFixed(5)},0,${(-e[4]).toFixed(5)},${e[5].toFixed(5)},${(-e[6]).toFixed(5)},0,${e[8].toFixed(5)},${(-e[9]).toFixed(5)},${e[10].toFixed(5)},0,${(e[12] * k).toFixed(2)},${(-e[13] * k).toFixed(2)},${(e[14] * k + persp).toFixed(2)},1)`;
    }
    d.steady += ((d.steadyTo || 0) - d.steady) * (1 - Math.exp(-dt * 4));
  }
}
