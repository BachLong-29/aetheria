// Puts the pieces together and holds the pose: one plain object of numbers that the timelines animate.
import { THREE, clamp, lerp, smooth } from '../core/forge.js';
import { U, metalwork, enamel, gem } from '../core/surfaces.js';
import { buildRing, WINDOW } from './frame.js';
import { buildTablet, buildButton, buildMedal, buildCross, SIZE } from './tablet.js';
import { opening } from './face.js';
import { Hero } from './hero.js';
import { Dawnstar } from './dawnstar.js';
import { beyond } from './beyond.js';
import { Portal } from './portal.js';
import { Setting } from './setting.js';
import { token } from './tokens.js';

const SPOT = new THREE.Vector3();
/** Everything that can move, at rest. */
export const REST = () => ({
  body: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, cover: 0, apart: 0,
  hero: { in: 0, s: 1, open: 1, lift: 0, shut: 0, smile: 0.12, tail: 1 }, star: 1, button: 1, medal: 1, tokens: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 }, gate: 0, float: 1, zoom: 0, roll: 0, dawn: 1, sweep: -14, gleam: 0, flash: 0, glow: 1, aura: 0.25, burst0: -1, burst1: -1, burst2: -1,
  portal: { open: 1, fill: 0, power: 0, halo: 1, draw: 1, wave: 0, rings: 1, spin: 0 },
  trim: { bloom: 1, ice: 1, stars: 1, flies: 1, silk: 1, comets: 1, cloud: 1, dust: 1, gather: 0, inward: 0, flare: 0 },
});

/** Eyelids: a blink every few seconds, now and then two in a row. */
const blinkAt = (t) => { const c = 4.3, n = Math.floor(t / c), p = t - n * c, lid = (x) => Math.max(0, 1 - Math.abs(x) / 0.11); return Math.min(1, 1.25 * (lid(p - 2.1) + (n % 3 === 1 ? lid(p - 2.42) : 0))); };

export class Artifact {
  constructor(stage, { few = false, icons = [] } = {}) { this.stage = stage; this.few = few; this.icons = icons; this.pose = REST(); this.root = new THREE.Group(); stage.scene.add(this.root); this.hover = { button: 0, medal: 0, press: 0, rows: [] }; this.drift = 1; this.mats = { gold: metalwork(), enamel: enamel(), gems: gem() }; }
  mesh(g, to, mat, name) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = name || ''; to.add(m); return m; }
  set(parts, to, name) { for (const k of ['gold', 'enamel', 'gems']) if (parts[k]?.index?.count) this.mesh(parts[k], to, this.mats[k], `${name}-${k}`); }
  /** Built in short steps, so the page keeps answering while the workshop is busy. */
  *build() {
    this.left = new THREE.Group(); this.hinge = new THREE.Group(); this.page = new THREE.Group(); this.hinge.add(this.page); this.root.add(this.left, this.hinge);
    this.set(buildRing(), this.left, 'ring'); this.left.children.forEach((m) => { m.castShadow = false; }); yield; this.sky = beyond(); this.left.add(this.sky); yield; this.hero = new Hero(); this.left.add(this.hero.root); yield; this.star = new Dawnstar(); this.hero.root.add(this.star.root); this.star.root.position.set(0, -0.92, 1.3); this.star.root.scale.setScalar(0.86); const lamp = this.lamp = new THREE.PointLight('#fff0e2', 16, 9, 1.4); lamp.position.set(1.4, 1.7, 4.8); this.left.add(lamp); yield;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), opening()); this.face.receiveShadow = true; this.page.add(this.face); this.button = new THREE.Group(); this.medal = new THREE.Group(); this.cross = new THREE.Group(); this.medal.add(this.cross); this.page.add(this.button, this.medal); this.tokens = []; this.dress(this.icons); yield;
    this.portal = new Portal(); this.stage.scene.add(this.portal.root); this.setting = new Setting(this.few); this.root.add(this.setting.root); yield* this.setting.build(); this.stage.scene.add(this.setting.glints.mesh);
  }
  /** Puts a small object beside every message row. */
  dress(icons) { this.icons = icons; if (!this.tokens) return; const now = this.tokens.map((k) => k.userData.icon).join(); if (now === icons.join()) return; for (const k of this.tokens) { this.page.remove(k); k.traverse((m) => m.geometry?.dispose()); } this.tokens = icons.map((n) => { const o = token(n, this.mats); o.userData.icon = n; this.page.add(o); return o; }); }
  /** Rebuilds the page frame around the measured HTML and puts both halves in place. */
  fit(l) {
    this.l = l; const w = l.page.w / l.u / l.q, h = l.page.h / l.u / l.q, bw = Math.min(w - 1.3, l.button.w / l.u / l.q), bh = l.button.h / l.u / l.q, plate = l.plate.w / l.u / l.q, ph = l.plate.h / l.u / l.q, key = [w, h, bw, bh, plate, +l.tall].map((v) => v.toFixed(2)).join();
    if (key !== this.key) { this.key = key; for (const g of [this.page, this.button, this.medal, this.cross]) for (const m of [...g.children]) if (m.isMesh && m !== this.face) { m.geometry.dispose(); g.remove(m); }
      const T = buildTablet(w, h, { plate, plateH: ph, button: { w: bw, h: bh }, tall: l.tall }); this.set(T, this.page, 'page'); this.front = this.page.children.find((m) => m.name === 'page-gold'); this.back = this.mesh(T.cover, this.page, this.mats.gold, 'page-cover'); this.back.castShadow = false; this.set(buildButton(bw, bh), this.button, 'button'); this.r = l.medal / 2 / l.u / l.q; this.set(buildMedal(this.r), this.medal, 'medal'); this.mesh(buildCross(this.r), this.cross, this.mats.gold, 'cross'); this.face.geometry.dispose(); this.face.geometry = new THREE.PlaneGeometry(w + 0.04, h + 0.04); this.face.material.userData.uSize.value.set(w, h); this.face.material.userData.uShadow.value = l.tall ? 0.24 : 0.34; }
    this.size = { w, h, bw, bh }; this.left.position.set(l.ring.x, l.ring.y, l.ring.z); this.left.scale.setScalar(l.ring.s); this.half = (w / 2 + SIZE.frame + SIZE.board) * l.q; this.high = (h / 2 + SIZE.frame + SIZE.board) * l.q;
    const eye = new THREE.Vector3(-l.ring.x, -l.ring.y, l.dist - l.ring.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -l.ring.yaw).divideScalar(l.ring.s); this.sky.userData.rest.value.copy(eye);
    l.home = l.tall ? { x: 0, y: -(l.tablet.y + this.high * 2) } : { x: -(l.tablet.x - this.half * 2), y: -l.tablet.y }; // where the closed locket has to be to stand in the middle
    const c = Math.cos(l.tablet.yaw), sn = Math.sin(l.tablet.yaw), L = l.tablet.x - this.half, wide = this.half * 2; this.setting.fit(l, l.tall ? { L, R: l.tablet.x + this.half, T: l.tablet.y + this.high, B: l.tablet.y - this.high, z: () => l.tablet.z } : { L, R: L + wide * c, T: l.tablet.y + this.high, B: l.tablet.y - this.high, z: (x) => l.tablet.z - (x - L) * sn });
  }
  /** Glints sit on real spots: stones, the crown star, the horns of the moon, the corners of the page. */
  shine(p) { const g = this.setting.glints, { w, h } = this.size, on = (1 - p.cover) * p.float; g.u.uShow.value = on; g.mesh.visible = on > 0.01 || p.trim.flare > 0.01; if (!g.mesh.visible) return; const L = this.left, P = this.page, K = this.hero.root, H = this.hero.head, s = [[L, 0, 2.86, 0.4], [K, 0, -0.95, 1.7], [P, w / 2, -h / 2, 0.3], [P, -w / 2, h / 2, 0.3], [H, 0, 0.78, 0.9], [L, 0, 4.4, 0.3], [P, w * 0.32, h / 2 + 0.3, 0.3], [P, -w / 2, -h / 2, 0.3], [L, -2.8, -1.5, 0.4], [L, -2.3, 1.7, 0.3], [K, -1.7, -1.2, 0.3], [P, 0, h / 2 + 0.62, 0.3], [P, w / 2 + 0.3, h * 0.1, 0.2]]; for (let i = 0; i < g.n; i++) { const [o, x, y, z] = s[i]; SPOT.set(x, y, z).applyMatrix4(o.matrixWorld); g.at.setXYZ(i, SPOT.x, SPOT.y, SPOT.z); } g.at.needsUpdate = true; }
  update(t, dt = 0.016) {
    const p = this.pose, l = this.l, b = p.body, h = this.hover; if (!l) return; const f = p.float * this.drift; // at rest it hangs in the air: slow, heavy, never quite still, except under your hand
    this.root.rotation.set(b.rx + f * 0.009 * Math.sin(t * 0.61), b.ry + f * 0.013 * Math.sin(t * 0.47 + 1), b.rz + f * 0.004 * Math.sin(t * 0.53 + 4)); this.root.scale.setScalar(b.s); this.root.position.set(b.x, b.y, 0).multiplyScalar(b.s).applyEuler(this.root.rotation); // closed, it turns around the middle of the locket
    this.root.position.x += f * 0.025 * Math.sin(t * 0.37 + 2); this.root.position.y += f * (0.05 * Math.sin(t * 0.83) + 0.018 * Math.sin(t * 1.71 + 1)); this.root.position.z += b.z + f * 0.07 * Math.sin(t * 0.39);
    // two halves of a locket: closed, the page lies over the ring with its cover outside
    const shut = p.cover * Math.PI, gap = 0.62; if (l.tall) { const y = l.tablet.y + this.high; this.hinge.position.set(l.tablet.x, y, l.tablet.z + gap * 0.5 + p.apart * 0.9); this.hinge.rotation.set(-shut * 0.985, 0, 0); this.page.position.set(0, -this.high, -gap * 0.5); }
    else { const x = l.tablet.x - this.half; this.hinge.position.set(x + p.apart * 0.12, l.tablet.y, l.tablet.z + gap * 0.5 + p.apart * 0.9); this.hinge.rotation.set(0, lerp(l.tablet.yaw, 0, p.cover) - shut * 0.99, 0); this.page.position.set(this.half, 0, -gap * 0.5); }
    this.back.visible = p.cover > 0.35; this.page.scale.setScalar(l.q); this.left.rotation.y = lerp(l.ring.yaw, 0, p.cover); this.left.position.z = l.ring.z - p.apart * 0.9;
    const z = 0.16; this.button.position.set(0, -this.size.h / 2 - 0.27, z + h.button * 0.12 - h.press * 0.13 + (p.button - 1) * 0.6); this.button.scale.setScalar(Math.max(0.001, p.button) * (1 + h.button * 0.018)); this.medal.position.set(this.size.w / 2 - l.corner.x / l.u / l.q, this.size.h / 2 - l.corner.y / l.u / l.q, 0.2 + h.medal * 0.14); this.medal.scale.setScalar(Math.max(0.001, p.medal) * (1 + h.medal * 0.07)); this.medal.rotation.z = (p.medal - 1) * 4; this.cross.rotation.z = h.medal * Math.PI / 2;
    const o = p.hero, H = l.hero; this.hero.root.position.set(0, H.y - o.in * 0.5, H.z - o.in * 5 + p.apart * 1.3); this.hero.root.scale.setScalar(H.s * o.s); this.hero.pose(t, { open: o.open, lift: o.lift, narrow: H.narrow }); this.hero.stream(o.tail, l.tall ? 0 : 1); const blink = blinkAt(t); this.hero.look(this.gaze?.x ?? 0.2, this.gaze?.y ?? 0, Math.max(o.shut, blink * p.float), o.smile); this.sky.userData.dawn.value = p.dawn * (1 + 0.06 * p.float * Math.sin(t * 0.9)); const breath = Math.sin(t * 1.3); this.hero.body.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.014); this.hero.head.rotation.set((this.gaze?.y ?? 0) * -0.14 + breath * 0.01, (this.gaze?.x ?? 0.2) * 0.3, Math.sin(t * 0.53) * 0.035 - (this.gaze?.x ?? 0) * 0.05); this.star.update(t, p.star + (this.wink >= 0 ? 0.6 * Math.exp(-this.wink * 2.2) : 0));
    // the small objects ride on the text: they follow it when it scrolls and tuck away at the edge
    this.tokens.forEach((k, i) => { const s = l.seats?.[i], g = p.tokens['abcdef'[i]] ?? 1, w = h.rows[i] || 0; if (!s) { k.visible = false; return; } const y = s.y - (this.scrolled || 0), f = l.u * l.q, room = Math.min(smooth(-6, s.r * 0.9, y - s.r * 0.6), smooth(-6, s.r * 0.9, l.page.h - (l.foot || 0) - y - s.r * 0.6)), size = g * room * (1 + w * 0.16) * (s.r / f) * 1.02; k.visible = size > 0.002; k.position.set((s.x - l.page.w / 2) / f, (l.page.h / 2 - y) / f, 0.16 + (0.10 + w * 0.42 + 0.03 * Math.sin(t * 1.4 + i * 2)) * (s.r / f) * 1.6 + (1 - g) * 1.4); k.scale.setScalar(Math.max(0.0001, size)); k.rotation.set(0.10 * Math.sin(t * 0.8 + i * 1.7) - w * 0.12, 0.34 * Math.sin(t * 0.62 + i * 2.2) + (1 - g) * 5 + (h.turns?.[i] || 0), 0.05 * Math.sin(t * 0.9 + i)); if (k.userData.lid) { k.userData.lid.position.y = 0.1 + w * 0.26; k.userData.lid.rotation.x = -w * 0.35; } });
    const shot = this.setting.bursts.u.uShot.value; shot[0] = p.burst0; shot[1] = p.burst1; shot[2] = p.burst2 >= 0 ? p.burst2 : this.wink ?? -1; this.setting.bursts.u.uCount.value.z = p.burst2 >= 0 ? 1 : 0.17; this.portal.update(t, p.portal, l, p.gate > 0.5); this.setting.update(t, dt, p.trim, this.stage);
    this.root.updateMatrixWorld(true); this.shine(p); U.uDoorIn.value.copy(this.left.matrixWorld).invert(); U.uDoor.value = WINDOW;
  }
}
