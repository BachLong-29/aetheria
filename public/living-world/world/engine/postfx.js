// Lens: soft bloom, a gentle tilt-shift that keeps the diorama feeling, and the final colour curve.
import * as THREE from 'three';
import { CURVE, U } from './materials.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

export class PostFX {
  constructor(renderer, samples) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad);
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples });
    this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    this.c = new THREE.WebGLRenderTarget(4, 4, o); this.d = new THREE.WebGLRenderTarget(4, 4, o);
    this.soft = new THREE.WebGLRenderTarget(4, 4, o);
    this.down = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
      void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++){ vec2 o = vec2(float(i % 2) * 2.0 - 1.0, float(i / 2) * 2.0 - 1.0) * px; c += min(texture2D(t, vUv + o).rgb, vec3(4.0)); } c *= 0.25;
        if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut + 0.5, l); } gl_FragColor = vec4(c, 1.0); }`);
    this.blur = pass({ t: { value: null }, dir: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
    this.final = pass({ tMain: { value: null }, tA: { value: null }, tB: { value: null }, tSoft: { value: null }, uMid: U.uMid, uTime: U.uTime, uExposure: U.uExposure, uBloom: { value: 0.85 }, uTilt: { value: 0.75 }, uFocusY: { value: 0.42 }, uAspect: { value: 1.6 }, uFlash: { value: 0 } },
      `varying vec2 vUv; uniform sampler2D tMain, tA, tB, tSoft; uniform vec3 uMid; uniform float uTime, uExposure, uBloom, uTilt, uFocusY, uAspect, uFlash; ${CURVE}
      void main(){ vec3 c = texture2D(tMain, vUv).rgb; float y = vUv.y - uFocusY; float t = smoothstep(0.16, 0.56, abs(y)) * uTilt; c = mix(c, texture2D(tSoft, vUv).rgb, t);
        c += (texture2D(tA, vUv).rgb * 0.55 + texture2D(tB, vUv).rgb * 0.75) * uBloom;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, c * vec3(0.985, 0.965, 1.05), (1.0 - smoothstep(0.0, 0.6, l)) * 0.7);
        vec2 q = (vUv - 0.5) * vec2(min(uAspect, 2.0) / 1.7, 1.0); float v = smoothstep(0.46, 0.92, length(q)); c = mix(c, uMid * 1.02, v * 0.26);
        c = mix(c, vec3(1.0, 0.98, 0.94), uFlash); c = curve(c * uExposure);
        gl_FragColor = linearToOutputTexel(vec4(c, 1.0)); gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`);
  }
  setSize(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h); const q = Math.max(1, Math.round(w / 4)), s = Math.max(1, Math.round(h / 4));
    this.a.setSize(q, s); this.b.setSize(q, s); this.soft.setSize(q, s); this.c.setSize(q >> 1 || 1, s >> 1 || 1); this.d.setSize(q >> 1 || 1, s >> 1 || 1); this.final.uniforms.uAspect.value = w / h;
  }
  run(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.stage, this.cam); }
  twice(a, b, k) { const { blur } = this, u = blur.uniforms; u.t.value = a.texture; u.dir.value.set(k / a.width, 0); this.run(blur, b); u.t.value = b.texture; u.dir.value.set(0, k / a.height); this.run(blur, a); }
  render(scene, camera) {
    const { r, down, final } = this; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    const auto = r.autoClear; r.autoClear = false; const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (final.uniforms.uTilt.value > 0.01) { down.uniforms.t.value = this.main.texture; down.uniforms.px.value.set(1 / this.w, 1 / this.h); down.uniforms.cut.value = 0; this.run(down, this.soft); this.twice(this.soft, this.b, 1); }
    down.uniforms.t.value = this.main.texture; down.uniforms.px.value.set(1 / this.w, 1 / this.h); down.uniforms.cut.value = 0.98; this.run(down, this.a); this.twice(this.a, this.b, 1.2);
    down.uniforms.t.value = this.a.texture; down.uniforms.px.value.set(1 / this.a.width, 1 / this.a.height); down.uniforms.cut.value = 0; this.run(down, this.c); this.twice(this.c, this.d, 1.3); this.twice(this.c, this.d, 2.2);
    const u = final.uniforms; u.tMain.value = this.main.texture; u.tA.value = this.a.texture; u.tB.value = this.c.texture; u.tSoft.value = this.soft.texture; this.run(final, null);
    r.autoClear = auto; r.shadowMap.autoUpdate = sm;
  }
  dispose() { [this.main, this.a, this.b, this.c, this.d, this.soft].forEach((t) => t.dispose()); [this.down, this.blur, this.final].forEach((m) => m.dispose()); }
}
