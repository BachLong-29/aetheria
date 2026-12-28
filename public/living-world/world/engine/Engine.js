// The 3D engine: renderer, light, loop and picking. It knows nothing about React or the store.
import * as THREE from 'three';
import gsap from 'gsap';
import { U } from './materials.js';
import { lightAt } from './palette.js';
import { makeSky } from './sky.js';
import { makeIsle } from './isle.js';
import { plantFlora } from './flora.js';
import { makeLands } from './lands.js';
import { makeSanctuary } from './sanctuary.js';
import { makeReliquary } from './reliquary.js';
import { makeShrines } from './shrines.js';
import { makeArchipelago } from './archipelago.js';
import { makeBazaar } from './bazaar.js';
import { makeTreasury, ISLE } from './treasury.js';
import { makeEffects } from './effects.js';
import { PostFX } from './postfx.js';
import { Director } from '../motion/camera.js';
import { clamp, lerp, clockHour } from '../state/clock.js';

export const TIERS = {
  high: { name: 'high', high: true, dpr: 1.75, samples: 4, post: true, shadow: 2048, density: 1, clouds: 1 },
  medium: { name: 'medium', high: false, dpr: 1.35, samples: 2, post: true, shadow: 1536, density: 0.65, clouds: 0.8 },
  light: { name: 'light', high: false, dpr: 1.5, samples: 0, post: false, shadow: 1024, density: 0.42, clouds: 0.62 },
};
const breathe = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));

export class Engine {
  constructor({ canvas, tier = 'high', calm = false }) {
    this.canvas = canvas; this.tier = TIERS[tier]; this.calm = calm; this.time = 8; this.scale = 1; this.updaters = []; this.light = {}; this.hour = this.want = 15; this.dayMix = 1; this.spin = 0; this.spinWant = 0; this.shadowFor = 0; this.lastLight = -99; this.lastAz = -99; this.idle = 0; this.after = [];
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.tier.post, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = this.tier.post ? THREE.NoToneMapping : THREE.CustomToneMapping; r.info.autoReset = false;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 900); this.director = new Director(this.camera, this); this.director.calm = calm;
    if (this.tier.post) this.post = new PostFX(r, this.tier.samples);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.tier.shadow); const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 90; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5;
    this.uniforms = U; this.hemi = new THREE.HemisphereLight('#fff', '#ddd', 2); this.scene.add(sun, sun.target, this.hemi);
  }

  /** Builds the world in slices, handing the main thread back between them so the page stays responsive. */
  async build({ relics, projects, shop, treasury }, progress = () => {}) {
    const s = this.scene, up = (f) => this.updaters.push(f), steps = [
      ['Raising the sky', () => { this.sky = makeSky(this.tier); s.add(this.sky.group); }],
      ['Shaping the isle', () => { this.isle = makeIsle(this.tier); s.add(this.isle.group); }],
      ['Planting the four lands', () => { this.flora = plantFlora(this.tier); s.add(this.flora.group); }],
      ['Lighting the landmarks', () => { this.lands = makeLands(this.tier); s.add(this.lands.group); up(this.lands.update); }],
      ['Waking the sanctuary', () => { this.hero = makeSanctuary(); s.add(this.hero.group); up((dt, t) => this.hero.update(dt, t, this.director.now.a || 0)); }],
      ['Hanging the relics', () => { this.crown = makeReliquary(relics); s.add(this.crown.group); up((dt, t) => { this.spin += (this.spinWant - this.spin) * (1 - Math.exp(-dt * 5)); this.crown.update(dt, t, this.spin); }); }],
      ['Placing your quests', () => { this.shrines = makeShrines({ onArt: () => this.touchShadows(0.4) }); this.shrines.setCalm(this.calm); s.add(this.shrines.group); up((dt, t) => this.shrines.update(dt, t)); }],
      ['Raising your projects', () => { this.isles = makeArchipelago(projects); s.add(this.isles.group); up((dt, t) => this.isles.update(dt, t, this.camera.position, this.dayMix, this.director.portrait ? 0.78 : 0.84)); }],
      ['Opening the market', () => { this.bazaar = makeBazaar(shop, { onArt: () => this.touchShadows(0.4) }); s.add(this.bazaar.group); up((dt, t) => this.bazaar.update(dt, t)); }],
      ['Filling the treasury', () => { this.vault = makeTreasury(treasury); s.add(this.vault.group); up((dt, t) => { const at = this.director.place === 'treasury' || this.director.place === 'vault'; this.vault.show(at, this.calm); this.vault.update(dt, t); }); }],
      ['Letting the lanterns fly', () => { this.fx = makeEffects(this.tier); s.add(this.fx.group); up((dt, t) => this.fx.update(dt, t, this.director.now.a || 0, this.dayMix, this.camera.position)); }],
      ['Setting the signposts', () => { // things you can walk up to
        const sign = (type, geo, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.position.set(x, y, z); m.visible = false; m.userData = { type }; s.add(m); return m; }, g = this.lands.gate.position;
        this.signs = [sign('hero', new THREE.CylinderGeometry(1.7, 1.2, 8.4, 10), 0, 4.2, 0), sign('crown', new THREE.CylinderGeometry(3.6, 3.6, 2.6, 16), 0, 9.75, 0), sign('gate', new THREE.CylinderGeometry(1.9, 1.9, 4.6, 10), g.x, g.y + 2.3, g.z)]; for (const m of this.signs) m.updateMatrixWorld(); }],
      ['Opening your eyes', async () => { this.advance(0); if (this.renderer.compileAsync) await this.renderer.compileAsync(s, this.camera); }],
    ];
    for (let i = 0; i < steps.length; i++) { progress(i / steps.length, steps[i][0]); await breathe(); await steps[i][1](); }
    progress(1, 'Ready');
  }
  pickables() { const p = this.director.place; return p === 'projects' || p === 'island' ? this.isles.pick : p === 'relics' ? this.crown.items.map((x) => x.proxy) : p === 'shop' ? this.bazaar.pick : p === 'treasury' || p === 'vault' ? this.vault.pick : [...this.shrines.pick, ...this.bazaar.pick, ...this.fx.pick, ...this.signs, ...this.isles.pick]; }
  /** The list itself changed (not only its progress): build the new one and let the old one go. */
  swap(old, next) { this.scene.remove(old); old.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.scene.add(next); }
  rebuildIsles(projects) { const old = this.isles.group; this.isles = makeArchipelago(projects); this.isles.set(projects, false); this.swap(old, this.isles.group); }
  rebuildCrown(relics) { const old = this.crown.group; this.crown = makeReliquary(relics); this.swap(old, this.crown.group); }
  rebuildBazaar(shop) { const old = this.bazaar.group; this.bazaar = makeBazaar(shop, { onArt: () => this.touchShadows(0.4) }); this.swap(old, this.bazaar.group); }
  rebuildTreasury(treasury) { const old = this.vault.group; this.vault = makeTreasury(treasury); this.swap(old, this.vault.group); }
  vaultSpot(id) { return this.vault.spot(id); }
  islandSpot(id) { return this.isles.spot(id); }
  shrineSpot(id) { return this.shrines.spot(id); }
  touchShadows(sec) { this.shadowFor = Math.max(this.shadowFor, sec); }

  relight(clock, az) {
    const l = lightAt(clock, this.light), a = az + (l.az * Math.PI) / 180, e = (l.el * Math.PI) / 180, d = U.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    U.uSunCol.value.copy(l.sun); U.uZenith.value.copy(l.zen); U.uMid.value.copy(l.mid); U.uHorizon.value.copy(l.hor); U.uGround.value.copy(l.gnd).multiplyScalar(0.8); U.uCloudTop.value.copy(l.ct); U.uCloudLow.value.copy(l.cb);
    U.uGlow.value = l.glow; U.uLamp.value = l.lamp; U.uStars.value = l.stars; U.uMoon.value = l.moon;
    this.sun.color.copy(l.sun); this.sun.intensity = l.power; this.sun.position.copy(d).multiplyScalar(45).add(this.sun.target.position); this.hemi.color.copy(l.sky); this.hemi.groundColor.copy(l.gnd); this.hemi.intensity = l.amb; this.renderer.shadowMap.needsUpdate = true; this.isle?.setGlow(l.lamp); this.onLight?.(l);
  }
  setSize(w, h, dpr = Math.min(devicePixelRatio || 1, this.tier.dpr)) { this.w = w; this.h = h; this.dpr = dpr; const s = dpr * this.scale; this.renderer.setPixelRatio(s); this.renderer.setSize(w, h, false); this.post?.setSize(Math.max(4, Math.round(w * s)), Math.max(4, Math.round(h * s))); this.director.size = { w, h }; }

  advance(dt) {
    this.time += dt; if (!this.calm) U.uTime.value = this.time; const d = this.director, t = U.uTime.value;
    this.hour += (this.want - this.hour) * (this.calm ? 1 : 1 - Math.exp(-dt * 5.5)); d.hour = this.hour; const far = d.place === 'projects' || d.place === 'island'; this.dayMix = this.calm ? (far ? 0 : 1) : this.dayMix + ((far ? 0 : 1) - this.dayMix) * (1 - Math.exp(-dt * 3));
    d.update(dt, t); const f = d.fog, away = d.place === 'treasury' || d.place === 'vault' ? d.k > 0.55 : d.k < 0.45 && (d.fromPlace === 'treasury' || d.fromPlace === 'vault'); if (away !== !!this.away) { this.away = away; this.sun.target.position.set(away ? Math.sin(ISLE.a) * ISLE.r : 0, 0, away ? Math.cos(ISLE.a) * ISLE.r : 0); this.lastLight = -99; } // one shadow map: it follows you to the Treasury
    U.uFogNear.value = f.near; U.uFogFar.value = f.far; U.uFogMax.value = f.max;
    const clock = clockHour(this.lightHour ?? this.hour), az = d.now.a || 0; const step = this.tier.name === 'light' ? 3 : 1; /* small screens redraw shadows less often */ if (Math.abs(clock - this.lastLight) > 0.004 * step || Math.abs(az - this.lastAz) > 0.003 * step) { this.lastLight = clock; this.lastAz = az; this.relight(clock, az); }
    if (this.shadowFor > 0) { this.shadowFor -= dt; this.renderer.shadowMap.needsUpdate = true; }
    for (const u of this.updaters) u(dt, t); if (this.post) { const u = this.post.final.uniforms, close = d.place === 'quest' || d.place === 'focus' || d.place === 'vault'; u.uTilt.value = lerp(u.uTilt.value, close ? 1 : d.place === 'projects' ? 0.35 : 0.7, 1 - Math.exp(-dt * 3)); } for (const a of this.after) a(dt, t);
  }
  render() { this.renderer.info.reset(); if (this.post) this.post.render(this.scene, this.camera); else { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); } }

  /** Resolution follows the frame rate, so slower machines lose sharpness before they lose smoothness. */
  adapt(ms) {
    if (ms > 250) return; this.acc = (this.acc || 0) + ms; this.n = (this.n || 0) + 1; if (this.n < 48) return; const avg = this.acc / this.n, top = this.top ?? 1; this.acc = this.n = 0; let s = this.scale;
    if (avg > 23 && s > 0.6) { if (this.raised) this.top = s * 0.93; s = Math.max(0.6, s * 0.86); this.good = 0; this.raised = false; } // too slow: soften, and remember a step up that failed
    else if (avg < 18.2 && s < top) { this.good = (this.good || 0) + 1; if (this.good > 4) { s = Math.min(top, s * 1.08); this.good = 0; this.raised = true; } }
    else if (avg > 44 && s <= 0.6) this.onStruggle?.(avg);
    if (s !== this.scale) { this.scale = s; this.setSize(this.w, this.h, this.dpr); }
  }
  start() {
    if (this.loop) return; let skip = 0; this.loop = (t, ms) => { if (this.paused || document.hidden) return; this.idle += ms; const rest = !this.director.flying && this.idle > (this.tier.post ? 25000 : 5000); if (rest && (skip = !skip)) { this.owed = (this.owed || 0) + ms; return; } const step = ms + (this.owed || 0); this.owed = 0; this.advance(Math.min(step, 66) / 1000); if (this.mute) { this.scene.updateMatrixWorld(); return; } this.render(); if (!rest) this.adapt(ms); }; // mute: simulate without drawing (automated tests)
    gsap.ticker.add(this.loop);
  }
  stop() { if (this.loop) gsap.ticker.remove(this.loop); this.loop = null; }
  dispose() { this.stop(); this.post?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss?.(); }
  static clamp = clamp;
}
