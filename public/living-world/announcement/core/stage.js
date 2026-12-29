// The stage: renderer, camera, lamps and the shared clock. Parts are added to it; it knows nothing about announcements.
import { THREE, clamp, lerp } from './forge.js';
import { U, grain } from './surfaces.js';
import { studio } from './studio.js';
import { Lens } from './lens.js';
import { FOV } from './layout.js';

/** high: desktop. medium: few cores. light: phones. `px` caps the number of pixels that are drawn. */
export const QUALITY = { high: { dpr: 2, px: 3.8e6, samples: 4, levels: 6, shadow: 2048 }, medium: { dpr: 1.5, px: 2.2e6, samples: 4, levels: 5, shadow: 1024 }, light: { dpr: 2, px: 1.35e6, samples: 4, levels: 5, shadow: 1024 } };

export class Stage {
  constructor(canvas, quality = 'high') {
    const q = this.q = QUALITY[quality] || QUALITY.high; const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
    r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; U.uGrain.value ||= grain(); this.scene = new THREE.Scene(); this.env = studio(r); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.62;
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120); this.lens = new Lens(r, q); this.scale = 1; this.slow = 0; this.eye = { x: 0, y: 0, tx: 0, ty: 0, zoom: 0 };
    const key = this.key = new THREE.DirectionalLight('#ffeeda', 1.55); key.position.set(-5.5, 9, 11); key.castShadow = true; key.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 40 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
    const rose = new THREE.DirectionalLight('#ff8fc8', 0.9), cyan = new THREE.DirectionalLight('#6fd6ff', 0.35); rose.position.set(9, 1, -5); cyan.position.set(-8, -5, 3); this.finger = new THREE.PointLight('#fff2dc', 0, 9, 1.5); // the pointer carries a small lamp
    this.scene.add(key, key.target, rose, cyan, this.finger);
  }
  size(w, h, l) {
    this.fresh = true;
    const r = this.renderer, want = Math.min(this.q.dpr, window.devicePixelRatio || 1), cap = Math.sqrt(this.q.px / (w * h)); this.dpr = Math.max(0.6, Math.min(want, cap) * this.scale); r.setPixelRatio(this.dpr); r.setSize(w, h, false); this.l = l; this.w = w; this.h = h;
    this.lens.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr)); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const c = this.key.shadow.camera, X = Math.min(10, w / l.u / 2 + 0.6), Y = Math.min(9.5, h / l.u / 2 + 0.6); Object.assign(c, { left: -X, right: X, top: Y, bottom: -Y }); c.updateProjectionMatrix();
  }
  /** Moves the eye: x, y from -1 to 1 lean around the artifact, zoom from 0 comes closer. */
  aim(x, y, zoom, roll = 0) { const d = this.l.dist * (1 - zoom), c = this.camera; c.position.set(Math.sin(x) * d, Math.sin(y) * d, Math.cos(x) * Math.cos(y) * d); c.lookAt(0, 0, 0); if (roll) c.rotateZ(roll); c.updateMatrixWorld(); }
  /** Readies every shader before the first visible frame, without blocking where the browser can do that. */
  async compile() { const r = this.renderer; r.setRenderTarget(this.lens.main); try { await r.compileAsync(this.scene, this.camera); } catch { r.compile(this.scene, this.camera); } r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.render(this.scene, this.camera); r.setRenderTarget(null); } // one unseen frame hands all shapes to the graphics card, so nothing hitches when it first appears
  render(still) { const m = this.renderer.shadowMap; m.autoUpdate = false; this.frame = (this.frame || 0) + 1; if (!still || this.fresh || this.frame % 2 === 0) m.needsUpdate = true; this.fresh = false; this.renderer.info.reset(); // at rest, shadows are drawn every other frame
    this.lens.render(this.scene, this.camera); }
  /** Keeps the frame rate: fewer pixels first, back up when there is room. quick: decide within a few frames, before the main act. */
  adapt(ms, quick) {
    if (ms > 160) return false; this.slow = lerp(this.slow || ms, ms, quick ? 0.2 : 0.06); this.seen = (this.seen || 0) + 1; if (this.seen < (quick ? 12 : 45)) return false;
    const next = this.slow > (quick ? 28 : 24) ? this.scale * (quick ? 0.72 : 0.82) : !quick && this.slow < 13 && this.scale < 1 ? this.scale * 1.08 : this.scale, s = clamp(next, 0.5, 1); if (Math.abs(s - this.scale) < 0.02) return false; this.seen = 0; this.scale = s; this.size(this.w, this.h, this.l); return true;
  }
  /** While closed, the big picture buffers are handed back to the rest of the page. */
  sleep() { this.lens.setSize(4, 4); this.renderer.setPixelRatio(1); this.renderer.setSize(4, 4, false); }
  dispose() { this.lens.dispose(); this.env.dispose(); this.scene.traverse((o) => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); this.renderer.dispose(); this.renderer.forceContextLoss?.(); }
}
