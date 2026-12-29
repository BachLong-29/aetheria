// Dust, sparks and bursts. Every particle is a formula of time, so the graphics card does all the work and any moment can be replayed.
import { THREE, rng, TAU, lerp } from '../core/forge.js';
import { glow } from '../core/surfaces.js';

const SPRITE = /* glsl */`
  float sprite(vec2 p, float kind) { float r = length(p); if (kind < 0.55) return exp(-r * r * 5.5) * smoothstep(1.0, 0.7, r); if (kind < 0.93) { float s = exp(-abs(p.x) * 15.0 - abs(p.y) * 2.6) + exp(-abs(p.y) * 15.0 - abs(p.x) * 2.6); return (s + exp(-r * r * 22.0)) * smoothstep(1.0, 0.6, r); } return smoothstep(0.95, 0.82, r) * (0.16 + 0.22 * smoothstep(0.55, 0.9, r)); }
  vec3 dye(float s) { return s < 0.38 ? vec3(1.0, 0.76, 0.42) : s < 0.6 ? vec3(1.0, 0.56, 0.74) : s < 0.82 ? vec3(0.76, 0.56, 1.0) : vec3(0.52, 0.86, 1.0); }`;
const FRAG = `varying vec3 vC; varying float vK; varying float vA; ${SPRITE} void main(){ gl_FragColor = vec4(vC * sprite(gl_PointCoord * 2.0 - 1.0, vK) * vA, 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export class Motes {
  constructor(n) {
    const r = rng(77), g = new THREE.BufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a.set([r() * 2 - 1, r() * 2 - 1, r(), r()], i * 4); b.set([r(), r(), r(), r()], i * 4); } g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 4)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4));
    this.u = { uBox: { value: new THREE.Vector3(8, 5, 6) }, uHome: { value: new THREE.Vector3() }, uGather: { value: 0 }, uIdle: { value: 0 }, uDraw: { value: 0 }, uPx: { value: 1 }, uHand: { value: new THREE.Vector3(99, 99, 0) }, uPage: { value: new THREE.Vector4(99, 99, 99, 99) } };
    this.mesh = new THREE.Points(g, glow(this.u, `attribute vec4 aA; attribute vec4 aB; uniform float uTime, uGather, uIdle, uDraw, uPx; uniform vec3 uBox, uHome, uHand; uniform vec4 uPage; varying vec3 vC; varying float vK; varying float vA; varying vec3 vAt; ${SPRITE}
      void main(){ float s = aB.x, big = step(0.965, aB.y), z = big > 0.5 ? mix(3.0, 5.5, aA.z) : mix(-3.4, 3.2, aA.z); vec3 p = vec3(aA.xy * uBox.xy * 1.12, z); float v = 0.25 + 0.75 * aB.z;
        p += vec3(sin(uTime * 0.21 * v + s * 40.0) * 0.7 + sin(uTime * 0.53 * v + s * 90.0) * 0.18, mod(uTime * 0.16 * v + aB.w * uBox.y * 2.3, uBox.y * 2.3) - uBox.y * 1.15 - aA.y * uBox.y, cos(uTime * 0.27 * v + s * 70.0) * 0.5); p.y = clamp(p.y + aA.y * uBox.y * 0.0, -uBox.y * 1.2, uBox.y * 1.2);
        vec2 h = p.xy - uHand.xy; p.xy += normalize(h + 1e-4) * 0.75 * exp(-dot(h, h) * 1.4);
        float fade = 1.0; vec3 q = p; if (uGather > 0.0) { float w = clamp(uGather * 1.5 - s * 0.5, 0.0, 1.0), e = w * w * (3.0 - 2.0 * w); vec3 d = p - uHome; float a = e * (2.2 + 2.0 * aB.w), c = cos(a), n = sin(a); d.xy = mat2(c, n, -n, c) * d.xy; q = uHome + d * (1.0 - e); fade = smoothstep(1.0, 0.86, w) * (1.0 + 2.0 * e); }
        if (uDraw > 0.0) { float w = clamp(uDraw * 1.6 - s * 0.6, 0.0, 1.0), e = w * w; vec3 d = q - uHome; float a = e * 3.2, c = cos(a), n = sin(a); d.xy = mat2(c, n, -n, c) * d.xy; q = uHome + d * (1.0 - e); fade *= smoothstep(1.0, 0.8, w) * (1.0 + e); }
        vAt = q; vec4 m = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * m; float tw = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (0.7 + 2.4 * aB.z) + s * 60.0), 2.0);
        { vec2 a = smoothstep(vec2(-0.5), vec2(0.1), q.xy - uPage.xy) * smoothstep(vec2(-0.5), vec2(0.1), uPage.zw - q.xy); fade *= 1.0 - 0.96 * a.x * a.y * step(-0.2, q.z) * (1.0 - uGather); } // the words stay clear
        vK = big > 0.5 ? 0.97 : aB.z * 0.9; vC = dye(aB.w); vA = uIdle * tw * fade * (big > 0.5 ? 0.22 : 0.85); gl_PointSize = uPx * (big > 0.5 ? mix(0.35, 0.8, s) : mix(0.05, 0.19, s * s) * (vK > 0.55 ? 1.9 : 1.0)) / -m.z; }`, FRAG)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
}
/** Three independent bursts that can overlap: portal, arrival, gift. */
export class Bursts {
  constructor(n) { this.n = n; const g = new THREE.BufferGeometry(), r = rng(5), N = n * 3, a = new Float32Array(N * 4), w = new Float32Array(N); for (let i = 0; i < N; i++) { a.set([r(), r(), r(), r()], i * 4); w[i] = Math.floor(i / n); } this.from = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.go = new THREE.BufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('position', this.from); g.setAttribute('aGo', this.go); g.setAttribute('aS', new THREE.BufferAttribute(a, 4)); g.setAttribute('aW', new THREE.BufferAttribute(w, 1));
    this.u = { uShot: { value: [-1, -1, -1] }, uCount: { value: new THREE.Vector3(1, 1, 1) }, uPx: { value: 1 } }; this.mesh = new THREE.Points(g, glow(this.u, `attribute vec3 aGo; attribute vec4 aS; attribute float aW; uniform float uTime, uPx; uniform float uShot[3]; uniform vec3 uCount; varying vec3 vC; varying float vK; varying float vA; varying vec3 vAt; ${SPRITE}
      void main(){ float t = aW < 0.5 ? uShot[0] : aW < 1.5 ? uShot[1] : uShot[2], late = aS.x * 0.16, s = t - late, life = mix(0.9, 2.3, aS.y), many = aW < 0.5 ? uCount.x : aW < 1.5 ? uCount.y : uCount.z; if (fract(aS.x * 7.13 + aS.w) > many || t < 0.0 || s < 0.0 || s > life) { gl_Position = vec4(9.0, 9.0, 9.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vC = vec3(0.0); vK = 0.0; vAt = vec3(0.0); return; }
        float d = (1.0 - exp(-s * 2.6)) / 2.6; vec3 p = position + aGo * d; float a = aS.z * 6.28 + s * (1.5 + aS.w * 3.0); p += vec3(cos(a), sin(a), sin(a * 0.7)) * 0.10 * s; p.y -= 0.22 * s * s; vAt = p; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; float k = s / life; vK = aS.w * 0.92; vC = mix(vec3(1.0, 0.95, 0.84), dye(aS.z), smoothstep(0.0, 0.35, k)); vA = (1.0 - k) * (0.7 + 0.6 * sin(uTime * 14.0 + aS.x * 60.0)) * 1.5; gl_PointSize = uPx * mix(0.06, 0.24, aS.y * aS.w) * (vK > 0.55 ? 1.9 : 1.0) * (1.0 - k * 0.6) / -m.z; }`, FRAG)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; }
  /** fill(i, from, go): where spark i of burst k starts and how fast it flies. */
  aim(k, fill) { const a = new THREE.Vector3(), b = new THREE.Vector3(), r = rng(100 + k); for (let i = 0; i < this.n; i++) { fill(i / this.n, a, b, r); this.from.setXYZ(k * this.n + i, a.x, a.y, a.z); this.go.setXYZ(k * this.n + i, b.x, b.y, b.z); } this.from.needsUpdate = this.go.needsUpdate = true; }
}

/** Star-shaped glints that wake on stones and gold edges, each at its own moment, brighter near the pointer. */
export class Glints {
  constructor(n) { this.n = n; const g = new THREE.BufferGeometry(), r = rng(9), s = new Float32Array(n * 3); this.at = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) s.set([r(), 0.6 + r() * 0.8, r()], i * 3); g.setAttribute('position', this.at); g.setAttribute('aS', new THREE.BufferAttribute(s, 3)); this.u = { uPx: { value: 1 }, uShow: { value: 0 }, uFlare: { value: 0 }, uHand: { value: new THREE.Vector3(99, 99, 0) } };
    this.mesh = new THREE.Points(g, glow(this.u, `attribute vec3 aS; uniform float uTime, uPx, uShow, uFlare; uniform vec3 uHand; varying float vA; varying vec3 vC; varying vec3 vAt; varying float vR; void main(){ vAt = position; vec4 m = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; float w = 0.5 + 0.5 * sin(uTime * (0.55 + 0.5 * aS.x) + aS.z * 40.0), near = exp(-dot(position.xy - uHand.xy, position.xy - uHand.xy) * 0.9); vA = uShow * (pow(w, 22.0) + near * 0.55 + uFlare * (0.5 + 0.5 * aS.x)); vC = aS.x < 0.6 ? vec3(1.0, 0.88, 0.66) : vec3(1.0, 0.80, 0.95); vR = uTime * 0.2 + aS.z * 6.0; gl_PointSize = uPx * aS.y * (0.5 + 0.7 * min(vA, 1.4)) / -m.z; }`,
      `varying float vA; varying vec3 vC; varying float vR; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), c = cos(vR * 0.15), s = sin(vR * 0.15); vec2 q = mat2(c, s, -s, c) * p; float f = exp(-abs(q.x) * 26.0 - abs(q.y) * 3.2) + exp(-abs(q.y) * 26.0 - abs(q.x) * 3.2) + 0.7 * exp(-r * r * 60.0) + 0.10 * exp(-r * r * 6.0); gl_FragColor = vec4(vC * f * vA * smoothstep(1.0, 0.6, r) * 1.6, 0.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { depthTest: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; }
}
