// Camera director. Knows where to stand for every place, how to travel between them,
// and adds the small parallax that makes the world feel physical.
import * as THREE from 'three';
import gsap from 'gsap';
import { angleOf, clamp, lerp, RAD_PER_HOUR } from '../state/clock.js';
import { STREAMS } from '../engine/isle.js';
import { SHOP_A, SHOP_R } from '../engine/bazaar.js';
import { ISLE } from '../engine/treasury.js';

const TAU = Math.PI * 2;
const near = (from, to) => from + ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** Over a stream nothing stands between you and the spire. */
const overStream = (a) => STREAMS.reduce((b, s) => (Math.abs(s - a) < Math.abs(b - a) ? s : b));

/** Poses are cylindrical (angle, radius, height) so the camera arcs around the isle instead of cutting through it. */
const pose = (a, r, y, ta, tr, ty, fov) => ({ a, r, y, tx: Math.sin(ta) * tr, tz: Math.cos(ta) * tr, ty, fov });

export class Director {
  constructor(camera, world) {
    this.camera = camera; this.world = world; this.place = 'day'; this.hour = 12; this.turn = 0; this.k = 1; this.from = null; this.calm = false;
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 }; this.steady = 0; this.stage = { x: 0, y: 0, tx: 0, ty: 0, h: 0, th: 0 }; this.size = { w: 1, h: 1 };
    this.fog = { near: 26, far: 70, max: 0.78 }; this.now = {}; this.lagHour = 12; this.shopA = this.lagShop = SHOP_A; this.push = { v: 0 }; this.around = this.lagAround = 0; this.drift = 0;
  }
  get portrait() { return this.size.w / this.size.h < 0.85; }

  /** In front of the Treasury, or of one thing on it. It stands off the centre, so its pose is worked out in the world. */
  vault(place, dist, high, look, fov) {
    const s = this.world.vaultSpot(place === 'vault' ? this.world.focusVault : null), it = s.item, a = ISLE.a + this.lagAround + (it ? 0.16 : 0), d = it ? it.dist * dist : dist, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d;
    return { a: Math.atan2(x, z), r: Math.hypot(x, z), y: s.y + (it ? it.dist * it.high * high : high), tx: s.x, tz: s.z, ty: s.y + (it ? it.look : look), fov };
  }
  target(place = this.place) { return this.portrait ? this.tall(place) : this.broad(place); }

  /** Phone: the sheet covers part of the screen, so each shot is framed for the window that is left. */
  tall(place) {
    const a = angleOf(this.hour), w = this.world, open = overStream(a), gap = Math.max(120, this.stage.h || this.size.h), k = this.size.w / gap, up = clamp((1.3 - k) / 0.55, 0, 1);
    const see = (v, h) => (Math.atan(Math.max(v, h / k) * (this.size.h / gap)) * 360) / Math.PI; // half extents (tangents) that must stay visible
    switch (place) {
      case 'hero': return pose(open, 14.8, 5.6, 0, 0, 4.35, see(0.33, 0.27));
      case 'projects': return pose(this.turn, 60, lerp(25, 31, up), 0, 0, -1.2, see(0.25, 0.3));
      case 'island': { const i = w.islandSpot(w.focusIsland); return pose(i.a + 0.24, i.r + 17.5, i.y + 5.2, i.a, i.r, i.y + 1.9, see(0.31, 0.28)); }
      case 'relics': return pose(this.turn, 13.2, 10.9, 0, 0, 9.75, see(0.17, 0.205));
      case 'shop': return pose(this.lagShop, 18, 13.5, this.lagShop, SHOP_R, 0.8, see(0.17, 0.15));
      case 'treasury': return this.vault(place, 24, 13, 1.2, see(0.24, 0.29));
      case 'vault': return this.vault(place, 1.2, 1.05, 1, see(0.24, 0.22));
      case 'quest': { const q = w.shrineSpot(w.focusQuest); return pose(q.a + 0.14, q.r + 9.4, 4.4, q.a, q.r - 0.4, 1.65, see(0.235, 0.24)); }
      case 'focus': { const q = w.shrineSpot(w.focusQuest); return pose(q.a - 0.12, q.r + 7.6, 2.6, q.a, q.r, 1.7, see(0.3, 0.27)); }
      case 'intro': return pose(a - 1.5, 74, 30, 0, 0, 7, 52);
      default: return pose(a, lerp(33, 37, up), lerp(12.4, 15.8, up), a, lerp(4.4, 3.8, up), lerp(3.3, 3.1, up), see(0.272, 0.305));
    }
  }
  broad(place) {
    const a = angleOf(this.hour), w = this.world, wide = clamp((this.size.w / this.size.h - 1.4) / 1.3, 0, 1);
    const open = overStream(a);
    switch (place) {
      case 'hero': return pose(open, 13.1, 5.2, 0, 0, 3.75, lerp(41, 39, wide));
      case 'projects': return pose(this.turn, lerp(64, 55, wide), lerp(30, 25, wide), 0, 0, -0.6, lerp(37, 32, wide));
      case 'island': { const i = w.islandSpot(w.focusIsland); return pose(i.a + 0.26, i.r + 15.5, i.y + 4.9, i.a, i.r, i.y + 2.1, 33); }
      case 'relics': return pose(this.turn, 11.8, 10.7, 0, 0, 9.7, 34);
      case 'shop': return pose(this.lagShop, 16, 12, this.lagShop, SHOP_R, 0.8, lerp(34, 31, wide));
      case 'treasury': return this.vault(place, 21.5, 9.8, 2.7, lerp(38, 34, wide));
      case 'vault': return this.vault(place, 1, 1, 1, 34);
      case 'quest': { const q = w.shrineSpot(w.focusQuest); return pose(q.a + 0.2, q.r + 9.6, 4.3, q.a, q.r - 0.6, 1.85, 34); }
      case 'focus': { const q = w.shrineSpot(w.focusQuest); return pose(q.a - 0.12, q.r + 6.6, 2.5, q.a, q.r, 1.45, 34); }
      case 'intro': return pose(a - 1.5, 66, 30, 0, 0, 7, 46);
      default: return pose(a, lerp(36.5, 34, wide), lerp(10.9, 9.9, wide), a, 3.0, lerp(3.35, 3.2, wide), lerp(34, 32, wide));
    }
  }
  static fogOf(place) { return place === 'intro' ? { near: 4, far: 34, max: 1 } : place === 'projects' ? { near: 60, far: 120, max: 0.6 } : place === 'island' ? { near: 30, far: 80, max: 0.7 } : place === 'relics' ? { near: 18, far: 60, max: 0.8 } : { near: 26, far: 70, max: 0.78 }; }

  /** Fly to a place. Returns a promise that settles on arrival (or when another flight takes over). */
  go(place, { duration, ease = 'power3.inOut', instant = this.calm } = {}) {
    this.tween?.kill(); this.arrive?.();
    if (place === 'projects' || place === 'relics') this.turn = near(this.now.a ?? this.dayAngle, this.turn || this.dayAngle);
    this.beforeGo?.(); this.fromPlace = this.place; this.from = { ...this.now }; this.place = place; const to = this.target(place), fog = Director.fogOf(place);
    if (instant || this.from.a === undefined) { this.k = 1; this.from = null; Object.assign(this.fog, fog); return Promise.resolve(); }
    const far = Math.hypot(this.from.r - to.r, this.from.y - to.y) + Math.abs(near(this.from.a, to.a) - this.from.a) * 9; this.k = 0;
    const d = duration ?? clamp(0.95 + far * 0.028, 1.05, 2.3);
    return new Promise((done) => { this.arrive = () => { this.arrive = null; done(); };
      this.tween = gsap.timeline({ onComplete: () => { this.from = null; this.arrive?.(); } }).to(this, { k: 1, duration: d, ease }, 0).to(this.fog, { ...fog, duration: d, ease: 'power2.inOut' }, 0).fromTo(this.push, { v: 0 }, { v: 1, duration: d * 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0); });
  }
  /** Hours that pass under a finger dragging across the full width, so the isle turns exactly with the hand. */
  get hoursAcross() { const n = this.now, d = Math.hypot((n.r || 36) - 12.9, n.y || 11), px = this.size.h / 2 / Math.tan(((n.fov || 34) * Math.PI) / 360) / d; return this.size.w / (px * 12.9 * RAD_PER_HOUR); }
  get dayAngle() { return angleOf(this.hour); }
  get flying() { return this.k < 1; }

  /** Where the camera rests in a place, before parallax. Panels hang from this. */
  rest(place, out, hour) {
    const keep = this.hour; if (hour !== undefined) this.hour = hour; const p = this.target(place); this.hour = keep;
    return place3(p, out);
  }
  /** The current pose without parallax: what a panel holds on to while you stay in a place. */
  restNow(out) { return place3(this.now, out); }
  update(dt, t) {
    const s = 1 - Math.exp(-dt * 4.2), p = this.pointer; p.x += (p.tx - p.x) * s; p.y += (p.ty - p.y) * s;
    const g = this.stage, q = 1 - Math.exp(-dt * 6); g.x += (g.tx - g.x) * q; g.y += (g.ty - g.y) * q; g.h = g.h ? g.h + (g.th - g.h) * q : g.th;
    this.lagHour += (this.hour - this.lagHour) * (1 - Math.exp(-dt * 7));
    this.lagShop += (near(this.lagShop, this.shopA) - this.lagShop) * (1 - Math.exp(-dt * 6));
    this.lagAround += (this.around - this.lagAround) * (1 - Math.exp(-dt * 6));
    const to = this.target(), n = this.now;
    if (this.from) { const f = this.from, k = this.k; n.a = lerp(f.a, near(f.a, to.a), k); for (const c of ['r', 'y', 'tx', 'ty', 'tz', 'fov']) n[c] = lerp(f[c], to[c], k); n.y += Math.sin(Math.PI * k) * Math.min(3, Math.abs(f.r - to.r) * 0.06); } else Object.assign(n, to);
    const cam = this.camera, still = this.calm ? 0 : 1, close = clamp((n.r - 6) / 22, 0.32, 1.4), amp = still * (1 - this.steady) * (this.portrait ? 0.5 : 1);
    const sway = still * 0.12 * close * (1 - this.steady), a = n.a + (p.x * 0.052 * amp * (this.place === 'projects' ? 0.7 : 1)) + Math.sin(t * 0.21) * 0.0035 * sway * 8;
    cam.position.set(Math.sin(a) * n.r, n.y - p.y * 0.95 * close * amp + Math.sin(t * 0.33) * 0.35 * sway, Math.cos(a) * n.r);
    cam.up.set(0, 1, 0); cam.lookAt(n.tx, n.ty, n.tz); cam.rotateZ(-p.x * 0.006 * amp + (this.roll || 0));
    cam.fov = n.fov + this.push.v * 3.2 * still * (this.from ? 1 : 0); cam.aspect = this.size.w / this.size.h;
    cam.setViewOffset(this.size.w, this.size.h, -g.x, -g.y, this.size.w, this.size.h); cam.updateMatrixWorld();
  }
}
const CAM = new THREE.PerspectiveCamera();
function place3(p, out) { CAM.position.set(Math.sin(p.a) * p.r, p.y, Math.cos(p.a) * p.r); CAM.up.set(0, 1, 0); CAM.lookAt(p.tx, p.ty, p.tz); CAM.updateMatrixWorld(); return out.copy(CAM.matrixWorld); }
