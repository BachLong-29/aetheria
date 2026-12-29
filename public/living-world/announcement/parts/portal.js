// The portal: a tear in the air held open by golden rings. After the arrival its light stays behind the artifact as a halo.
import { THREE, Forge, TONES, TAU, RAD, arc, circle, clamp, lerp } from '../core/forge.js';
import { U, GATE, metalwork } from '../core/surfaces.js';
import { star } from './ornament.js';

const NOISE = /* glsl */`float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 3.1) * 0.29 + n2(p * 4.3 + 7.7) * 0.16; }`;
export class Portal {
  constructor() {
    this.root = new THREE.Group(); this.u = { uOpen: { value: 0 }, uFill: { value: 0 }, uPower: { value: 0 }, uHalo: { value: 0 }, uDraw: { value: 1 }, uWave: { value: 0 }, uHeart: { value: new THREE.Vector2() } };
    // drawn first and without depth: whatever is still on the other side appears inside the opening
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, transparent: false, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uTime, uOpen, uFill, uPower, uHalo, uDraw, uWave; uniform vec2 uHeart; ${NOISE}
      vec3 hue(float x) { vec3 a = mix(vec3(1.0, 0.66, 0.26), vec3(1.0, 0.36, 0.58), smoothstep(0.0, 0.34, x)); a = mix(a, vec3(0.52, 0.22, 1.0), smoothstep(0.34, 0.67, x)); return mix(a, vec3(0.26, 0.72, 0.95), smoothstep(0.67, 0.92, x)); }
      void main() {
        float d = length(vP), R = max(uOpen, 0.001), r = d / R, a = atan(vP.y, vP.x), turn = fract(a / 6.28318 + 0.25), drawn = smoothstep(uDraw + 0.02, uDraw - 0.02, turn) * mix(smoothstep(0.0, 0.05, turn), 1.0, smoothstep(0.9, 1.02, uDraw)), calm = clamp(R * 0.32, 0.02, 1.0); vec3 c = vec3(0.0); float al = 0.0;
        if (uPower > 0.001) {
          float w = d - R, tint = 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.6), n = fbm(vec2(a * 3.0 + uTime * 0.25, d * 1.4 - uTime * 1.1)), m = fbm(vec2(a * 6.0 - uTime * 0.4, d * 2.2 + uTime * 0.7));
          float rim = smoothstep(0.05, 0.0, abs(w + 0.02 * calm * sin(a * 9.0 + uTime * 3.0))) * 1.7 + 0.9 * smoothstep(0.022, 0.0, abs(w + 0.13 * calm)); for (float k = 0.0; k < 3.0; k++) { float s = w - calm * ((0.16 + 0.05 * k) * sin(a * (3.0 + k * 2.0) + uTime * (1.3 - k * 0.7) + k * 2.0) + 0.05); rim += smoothstep(0.045, 0.0, abs(s)) * (0.55 - k * 0.1); }
          float corona = exp(-max(w, 0.0) * mix(4.0, 2.0, calm)) * step(0.0, w) * (0.35 + 1.1 * n * n) + exp(min(w, 0.0) * 2.6) * step(w, 0.0) * (0.5 + 0.9 * m); c += (hue(tint) * corona * 0.85 + mix(vec3(1.0, 0.80, 0.46), hue(tint), 0.35) * rim) * uPower * drawn;
          if (r < 1.0) { float tw = a + 2.6 * log(r + 0.08) - uTime * 0.55, cloud = fbm(vec2(cos(tw), sin(tw)) * (1.2 + r * 2.4) + uTime * 0.08), arm = 0.5 + 0.5 * sin(tw * 3.0 + cloud * 5.0); vec3 deep = mix(vec3(0.030, 0.010, 0.13), vec3(0.23, 0.07, 0.56), cloud * (0.4 + 0.8 * r)); deep += hue(fract(cloud * 0.9 + r * 0.25)) * pow(arm, 3.0) * (0.10 + 0.55 * r * r); vec2 g = vP * 5.0 + vec2(uTime * 0.2, 0.0), i = floor(g), f = fract(g) - 0.5; float h = h2(i); deep += vec3(1.0, 0.94, 0.86) * step(0.86, h) * exp(-dot(f, f) * 90.0) * (0.6 + 0.4 * sin(uTime * 3.0 + h * 50.0)); deep += vec3(1.0, 0.82, 0.62) * exp(-r * r * 9.0) * 0.8; c += deep * uFill; al = uFill * smoothstep(1.0, 0.985, r); }
        }
        if (uWave > 0.0 && uWave < 1.0) { float w = d - R - uWave * 4.5; c += mix(vec3(1.0, 0.82, 0.52), vec3(0.72, 0.42, 1.0), uWave) * exp(-abs(w) * mix(14.0, 5.0, uWave)) * (1.0 - uWave) * (1.0 - uWave) * 1.5; }
        if (uHalo > 0.001) { vec2 p = vP - uHeart; float q = length(p), b = atan(p.y, p.x), ray = pow(0.5 + 0.5 * sin(b * 9.0 + uTime * 0.11 + sin(b * 4.0 - uTime * 0.07)), 3.0) * (0.55 + 0.45 * sin(b * 23.0 - uTime * 0.16)); c += (mix(vec3(1.0, 0.62, 0.40), vec3(0.62, 0.32, 1.0), smoothstep(1.5, 6.5, q)) * (exp(-q * 0.42) * 0.34 + ray * exp(-q * 0.30) * 0.30)) * uHalo * smoothstep(9.0, 5.0, q);
          float soft = d - R; c += mix(vec3(1.0, 0.72, 0.42), vec3(0.66, 0.40, 1.0), 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.2)) * (exp(-abs(soft) * 7.0) * 0.16 + smoothstep(0.02, 0.0, abs(soft)) * 0.35) * uHalo; }
        gl_FragColor = vec4(c, al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), m); this.sheet.renderOrder = -50; this.root.add(this.sheet); const gold = metalwork({ key: 'orbit' }); this.gold = gold; gold.transparent = false;
    // three instruments: hours, a slender ring with stars, and a broken arc
    this.rings = [this.dial(1.0, 0.05, 72), this.stars(1.1, 9), this.arcs(0.9)].map((f) => { const o = new THREE.Mesh(f.build(), gold); o.frustumCulled = false; this.root.add(o); return o; });
  }
  hoop(f, R, w, a0 = 0, a1 = TAU) { const p = circle(R, Math.max(24, Math.round(120 * (a1 - a0) / TAU)), a0, a1), loop = a1 - a0 > TAU - 0.01; f.moulding(p, [[w, -w * 0.5], [w, 0], ...arc(0, 0, w * 0.8, 0, 180, 6), [-w, 0], [-w, -w * 0.5]], TONES.gold, { loop }); }
  dial(R, w, n) { const f = new Forge(9000); this.hoop(f, R, 0.007); this.hoop(f, R - w, 0.004); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, big = i % 6 === 0; f.at(Math.cos(a) * (R - w * 0.5), Math.sin(a) * (R - w * 0.5), 0, { rz: a }, () => f.flat([[[-w * (big ? 0.5 : 0.28), -0.002, 0], [w * (big ? 0.5 : 0.28), -0.002, 0], [w * (big ? 0.5 : 0.28), 0.002, 0]], [[-w * (big ? 0.5 : 0.28), -0.002, 0], [w * (big ? 0.5 : 0.28), 0.002, 0], [-w * (big ? 0.5 : 0.28), 0.002, 0]]], TONES.goldSoft)); } return f; }
  stars(R, n) { const f = new Forge(4000); this.hoop(f, R, 0.004); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2; star(f, Math.cos(a) * R, Math.sin(a) * R, 0, i % 3 ? 0.026 : 0.045, TONES.goldSoft, { turn: a, back: true }); } return f; }
  arcs(R) { const f = new Forge(4000); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; this.hoop(f, R, 0.006, a, a + 1.5); f.ball(Math.cos(a) * R, Math.sin(a) * R, 0, 0.018, TONES.pearl, { n: 8 }); f.ball(Math.cos(a + 1.5) * R, Math.sin(a + 1.5) * R, 0, 0.012, TONES.gold, { n: 8 }); } return f; }
  /** p: { open, fill, power, halo, draw, wave, rings, spin } */
  update(t, p, l, gate) {
    const u = this.u; this.root.position.set(l.portal.x, l.portal.y, l.portal.z); const R = p.open * l.portal.r; u.uOpen.value = R; u.uFill.value = p.fill; u.uPower.value = p.power; u.uHalo.value = p.halo; u.uDraw.value = p.draw; u.uWave.value = p.wave; u.uHeart.value.set(l.ring.x - l.portal.x, l.ring.y - l.portal.y);
    const s = Math.max(0.0001, R * p.rings); this.rings.forEach((o, i) => { o.visible = p.rings > 0.01; o.scale.set(s, s, s * 2); }); const [a, b, c] = this.rings; a.rotation.set(0.05 * Math.sin(t * 0.3), 0.06 * Math.cos(t * 0.27), t * 0.05 + p.spin); b.rotation.set(0.20 + 0.10 * Math.sin(t * 0.21), -0.22 + 0.08 * Math.cos(t * 0.19), -t * 0.08 - p.spin * 1.7); c.rotation.set(-0.12, 0.16 + 0.05 * Math.sin(t * 0.25), t * 0.11 + p.spin * 2.4);
    U.uGate.value.set(l.portal.x, l.portal.y, l.portal.z, gate ? R : -1);
  }
}
