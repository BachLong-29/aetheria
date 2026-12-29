// The lens: renders in high range, lets bright things bloom, and hands the page a picture with a correct edge,
// so light can fall on the app behind without a box around it.
import { THREE, clamp, lerp } from './forge.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Keeps colours true and only rolls off the very bright (Khronos "neutral" curve), with a little more snap in the shadows. */
export const CURVE = /* glsl */`vec3 curve(vec3 c) { c = max(c, vec3(0.0)); float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)), s = 0.72; if (p > s) { float d = 1.0 - s, q = 1.0 - d * d / (p + d - s); c *= q / p; c = mix(c, vec3(q), 1.0 - 1.0 / (0.14 * (p - q) + 1.0)); } return c; }`;
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });

export class Lens {
  constructor(renderer, { samples = 4, levels = 5 } = {}) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const tri = this.tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad); this.uFlash = { value: 0 }; this.uExposure = { value: 1 };
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples }); this.mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(4, 4, o));
    // red, green, blue: light above the threshold. alpha: the artifact's own silhouette, blurred along with it.
    this.down = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
      vec4 tap(vec2 o) { vec4 c = texture2D(t, vUv + o * px); c.rgb = min(c.rgb, vec3(12.0)); if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c.rgb *= smoothstep(cut, cut * 2.2, l) * (1.0 / (1.0 + l * 0.12)); } return c; }
      void main(){ vec4 c = tap(vec2(0.0)) * 0.125; c += (tap(vec2(-2.0, -2.0)) + tap(vec2(2.0, -2.0)) + tap(vec2(-2.0, 2.0)) + tap(vec2(2.0, 2.0))) * 0.03125; c += (tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0)) + tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0))) * 0.0625; c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125; gl_FragColor = c; }`);
    this.up = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec4 c = texture2D(t, vUv) * 4.0; c += (texture2D(t, vUv + vec2(px.x, 0.0)) + texture2D(t, vUv - vec2(px.x, 0.0)) + texture2D(t, vUv + vec2(0.0, px.y)) + texture2D(t, vUv - vec2(0.0, px.y))) * 2.0; c += texture2D(t, vUv + px) + texture2D(t, vUv - px) + texture2D(t, vUv + vec2(px.x, -px.y)) + texture2D(t, vUv + vec2(-px.x, px.y)); gl_FragColor = c / 16.0 * k; }`);
    Object.assign(this.up, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = pass({ tMain: { value: null }, tGlow: { value: null }, uExposure: this.uExposure, uFlash: this.uFlash, uBloom: { value: 0.16 }, uHalo: { value: new THREE.Color('#7a4dff') }, uHaloK: { value: 0.10 }, uShade: { value: 0.34 }, uPageIn: this.uPageIn = { value: new THREE.Matrix4() }, uRays: this.uRays = { value: new THREE.Matrix4() }, uEye: this.uEye = { value: new THREE.Vector3() }, uPage: this.uPage = { value: new THREE.Vector2(0, 0) } }, `varying vec2 vUv; uniform sampler2D tMain, tGlow; uniform float uExposure, uFlash, uBloom, uHaloK, uShade; uniform vec3 uHalo, uEye; uniform mat4 uPageIn, uRays; uniform vec2 uPage; ${CURVE}
      vec3 look(vec3 c) { c = curve(c * uExposure); c = linearToOutputTexel(vec4(c, 1.0)).rgb; return mix(c, c * c * (3.0 - 2.0 * c), 0.22); }
      // is this pixel part of the page opening? There the HTML must stay clean: no halo, little bloom.
      float onPage() { if (uPage.x <= 0.0) return 0.0; vec4 f = uRays * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 a = (uPageIn * vec4(uEye, 1.0)).xyz, b = (uPageIn * vec4(f.xyz / f.w, 1.0)).xyz; if (a.z <= 0.0) return 0.0; vec2 p = abs(mix(a.xy, b.xy, a.z / (a.z - b.z))) - uPage * 0.5; return smoothstep(0.03, -0.03, max(p.x, p.y)); }
      void main(){ vec4 m = texture2D(tMain, vUv), g = texture2D(tGlow, vUv); float a = clamp(m.a, 0.0, 1.0), page = onPage(), h = clamp(g.a, 0.0, 1.0) * (1.0 - a) * (1.0 - page);
        vec3 bloom = g.rgb * uBloom * (1.0 - 0.75 * page), c = look(m.rgb + bloom); // light that has no body is added as it is ...
        if (a > 0.02) c = mix(c, look(m.rgb / a + bloom) * a + look(bloom) * (1.0 - a), smoothstep(0.02, 0.3, a) * (1.0 - page)); // ... but a soft edge keeps its own colour, so there is no bright fringe
        c += (uHalo * h * uHaloK + vec3(1.0, 0.93, 0.85) * uFlash); float alpha = clamp(a + h * uShade + uFlash * 0.6 * (1.0 - a), 0.0, 1.0);
        gl_FragColor = vec4(c, alpha); gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`);
  }
  /** The outline that glows around the silhouette: violet at rest, gold when it swells. */
  aura(k) { const u = this.final.uniforms; u.uHaloK.value = 0.05 + 0.24 * k; u.uHalo.value.setRGB(lerp(0.30, 1.0, clamp(k)), lerp(0.13, 0.60, clamp(k)), lerp(1.0, 0.30, clamp(k))); }
  setSize(w, h) { this.main.setSize(w, h); let x = w, y = h; for (const m of this.mips) { x = Math.max(2, Math.round(x / 2)); y = Math.max(2, Math.round(y / 2)); m.setSize(x, y); } }
  run(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.stage, this.cam); }
  render(scene, camera) {
    const { r, down, up, final, mips } = this; r.setRenderTarget(this.main); r.setClearColor(0, 0); r.clear(); r.render(scene, camera);
    const clear = r.autoClear; r.autoClear = false; let from = this.main;
    mips.forEach((m, i) => { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.cut.value = i ? 0 : 1.05; this.run(down, m); from = m; });
    for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); up.uniforms.k.value = 1; this.run(up, mips[i - 1]); }
    final.uniforms.tMain.value = this.main.texture; final.uniforms.tGlow.value = mips[0].texture; this.uEye.value.copy(camera.position); this.uRays.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); this.run(final, null); r.autoClear = clear;
  }
  dispose() { this.main.dispose(); this.mips.forEach((m) => m.dispose()); [this.down, this.up, this.final].forEach((m) => m.dispose()); this.tri.dispose(); }
}
