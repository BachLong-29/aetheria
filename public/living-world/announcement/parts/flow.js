// Things that flow: silk ribbons with a gold hem, and comets that circle the artifact. Both are recomputed from the clock
// every frame, so the motion never repeats by a visible loop and is still the same for the same moment.
import { THREE, TONES, clamp, lerp, smooth, noise } from '../core/forge.js';
import { finish, glow, U } from '../core/surfaces.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();
export class Ribbons {
  /** list: [{ points: [[x, y, z], …], width, wave, speed, tint }] */
  constructor(n = 90) {
    this.n = n; this.root = new THREE.Group(); this.items = []; this.mat = finish(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 1.1 }), { key: 'silk', head: 'uniform float uSilk;', uniforms: { uSilk: { value: 1 } },
      color: `{ float v = abs(vGrid.y * 2.0 - 1.0), u = vGrid.x; vec3 a = vSurf.x < 0.5 ? mix(vec3(0.80, 0.16, 0.46), vec3(0.24, 0.06, 0.58), smoothstep(0.1, 0.9, u)) : mix(vec3(0.20, 0.06, 0.58), vec3(0.86, 0.22, 0.44), smoothstep(0.1, 0.95, u)); a *= 0.86 + 0.14 * sin(u * 46.0 + v * 3.0); float hem = smoothstep(0.80, 0.84, v) * (1.0 - smoothstep(0.96, 1.0, v)); diffuseColor.rgb = mix(a, vec3(1.0, 0.70, 0.30), hem); surf = vec4(hem, mix(0.34, 0.22, hem), 0.0, 0.62 + 0.38 * (1.0 - v)); }`, light: 'totalEmissiveRadiance += diffuseColor.rgb * 0.10;' });
  }
  set(list) { for (const o of this.items) { this.root.remove(o.mesh); o.mesh.geometry.dispose(); } this.items = list.map((d, k) => { const n = this.n, g = new THREE.BufferGeometry(), at = (name, size, C = Float32Array, norm) => { const a = new THREE.BufferAttribute(new C((n + 1) * 5 * size), size, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }; const p = at('position', 3), q = at('normal', 3), uv = at('uv', 2), sf = at('aSurf', 4), cl = at('color', 3); cl.array.fill(1); for (let i = 0; i <= n; i++) for (let j = 0; j < 5; j++) { uv.setXY(i * 5 + j, i / n, j / 4); sf.setXYZW(i * 5 + j, d.tint || 0, 0.4, 0, 1); } const idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } g.setIndex(idx); const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; this.root.add(mesh); return { ...d, mesh, p, q, seed: k * 7.3, curve: new THREE.CatmullRomCurve3(d.points.map((v) => new THREE.Vector3(...v)), false, 'centripetal') }; }); }
  /** grow: how much of each ribbon is unrolled, 0 to 1. */
  update(t, grow) {
    this.root.visible = grow > 0.002; if (!this.root.visible) return; const n = this.n; for (const o of this.items) { const len = clamp(grow); for (let i = 0; i <= n; i++) { const u = (i / n) * len, s = u, w = t * o.speed; o.curve.getPoint(u, A); o.curve.getPoint(Math.min(1, u + 0.01), B); T.copy(B).sub(A); if (T.lengthSq() < 1e-9) { o.curve.getTangent(u, T); } T.normalize();
      const amp = o.wave * smooth(0, 0.25, u) * (0.6 + 0.4 * smooth(1, 0.7, u)); A.x += amp * 0.5 * noise(s * 2.1 - w * 0.5, o.seed, 1); A.y += amp * Math.sin(s * 11 - w * 1.6 + o.seed) * 0.5 + amp * 0.5 * noise(s * 3 - w * 0.4, o.seed, 5); A.z += amp * Math.cos(s * 9 - w * 1.3 + o.seed * 2);
      const turn = o.twist * Math.sin(s * 9.5 - w * 0.9 + o.seed) + 0.5 * o.twist * Math.sin(s * 17 - w * 0.6) + o.lean; S.set(0, 0, 1).cross(T).normalize(); N.crossVectors(T, S).normalize(); E.copy(S).multiplyScalar(Math.cos(turn)).addScaledVector(N, Math.sin(turn)); N.crossVectors(T, E).normalize(); const half = o.width * 0.5 * smooth(0, 0.04, u) * smooth(0, 0.06, len - u) * (0.86 + 0.14 * Math.sin(s * 5 + o.seed));
      for (let j = 0; j < 5; j++) { const v = j / 2 - 1, k = i * 5 + j, c = (1 - v * v) * half * 0.35; o.p.setXYZ(k, A.x + E.x * v * half + N.x * c, A.y + E.y * v * half + N.y * c, A.z + E.z * v * half + N.z * c); o.q.setXYZ(k, N.x - E.x * v * 0.5, N.y - E.y * v * 0.5, N.z - E.z * v * 0.5); } } o.p.needsUpdate = o.q.needsUpdate = true; } }
}

/** Points of light that leave a thread behind them. */
export class Comets {
  constructor(paths, n = 54) {
    this.n = n; this.paths = paths; const N1 = n + 1, g = new THREE.BufferGeometry(), c = paths.length; this.p = new THREE.BufferAttribute(new Float32Array(c * N1 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); const uv = new Float32Array(c * N1 * 2 * 3), idx = []; for (let k = 0; k < c; k++) for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { const v = (k * N1 + i) * 2 + j; uv.set([i / n, j * 2 - 1, k], v * 3); if (i < n && j === 0) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } g.setAttribute('aUv', new THREE.BufferAttribute(uv, 3)); g.setIndex(idx);
    this.u = { uShow: { value: 0 } }; this.mesh = new THREE.Mesh(g, glow(this.u, 'attribute vec3 aUv; varying vec3 vUv; varying vec3 vAt; void main(){ vUv = aUv; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', `varying vec3 vUv; uniform float uShow; void main(){ float f = pow(clamp(1.0 - vUv.x, 0.0, 1.0), 1.7), e = clamp(1.0 - abs(vUv.y), 0.0, 1.0), core = pow(e, 5.0), soft = pow(e, 1.5); vec3 c = vUv.z < 0.5 ? vec3(1.0, 0.68, 0.32) : vUv.z < 1.5 ? vec3(1.0, 0.42, 0.68) : vUv.z < 2.5 ? vec3(0.42, 0.82, 1.0) : vec3(0.72, 0.46, 1.0); float head = exp(-vUv.x * 26.0); gl_FragColor = vec4((c * soft * 0.42 + (c * 0.5 + 0.5) * core * 0.95 + vec3(1.0, 0.95, 0.88) * head * core * 2.2) * f * uShow, 0.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  update(t, show, camera) { this.u.uShow.value = show; this.mesh.visible = show > 0.004; if (!this.mesh.visible) return; const { n } = this; let v = 0; this.paths.forEach((f) => { for (let i = 0; i <= n; i++) { const s = t - (i / n) * f.tail; f.at(s, A); f.at(s - 0.012, B); T.copy(A).sub(B).normalize(); E.copy(camera.position).sub(A).normalize(); S.crossVectors(T, E).normalize(); const w = f.width * (1 - 0.75 * (i / n)) * (i === 0 ? 0.35 : 1); for (const j of [-1, 1]) this.p.setXYZ(v++, A.x + S.x * w * j, A.y + S.y * w * j, A.z + S.z * w * j); } }); this.p.needsUpdate = true; }
}
