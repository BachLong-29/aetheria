// What lies on the other side of the ring: the first morning of the year, painted at six real distances.
// The layers sit at different depths behind the window, so they slide against each other when you move.
import { THREE } from '../core/forge.js';
import { U, GATE } from '../core/surfaces.js';

export function beyond() {
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uDawn: { value: 1 }, uRest: { value: new THREE.Vector3(0, 0, 16) } }, vertexShader: 'varying vec3 vAt; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${GATE}
    uniform float uDawn; uniform vec3 uRest; // where the eye rests: from there every layer lines up as it was drawn
    float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 3.1) * 0.29 + n2(p * 4.3 + 7.7) * 0.16; }
    vec3 ramp(float y) { vec3 c = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.42, 0.40), smoothstep(-0.75, -0.45, y)); c = mix(c, vec3(0.80, 0.22, 0.58), smoothstep(-0.5, -0.12, y)); c = mix(c, vec3(0.28, 0.10, 0.66), smoothstep(-0.2, 0.25, y)); return mix(c, vec3(0.055, 0.022, 0.24), smoothstep(0.15, 0.95, y)); }
    // a bank of rounded clouds: signed distance to the nearest billow
    float bank(vec2 p, float seed) { float d = p.y + 0.2, x = floor(p.x); for (float k = -1.0; k < 2.0; k++) { float i = x + k, r = 0.34 + 0.34 * h1(i + seed), cx = i + 0.5 + (h1(i * 1.7 + seed) - 0.5) * 0.6; d = min(d, length(p - vec2(cx, -0.18 + 0.12 * h1(i * 3.1 + seed))) - r); d = min(d, length(p - vec2(cx + 0.45, -0.12)) - r * 0.62); } return d; }
    float isle(vec2 p) { float top = max(length(p * vec2(1.0, 3.4)) - 0.5, -p.y - 0.02); float under = max(abs(p.x) * 1.0 - 0.46 * (1.0 + p.y * 1.25) + 0.05 * sin(p.x * 31.0 + p.y * 9.0), p.y); under = max(under, -p.y - 0.78); return min(top, under); }
    float hall(vec2 p) { float d = max(abs(p.x) - 0.045, abs(p.y - 0.18) - 0.2); d = min(d, max(abs(p.x) * 1.0 + (p.y - 0.36) * 0.42 - 0.075, 0.36 - p.y)); vec2 q = p - vec2(0.13, 0.0); d = min(d, max(abs(q.x) - 0.035, abs(q.y - 0.12) - 0.13)); d = min(d, max(abs(q.x) + (q.y - 0.23) * 0.42 - 0.055, 0.23 - q.y)); return d; }
    void main() {
      gate(true); vec3 c = (uDoorIn * vec4(cameraPosition, 1.0)).xyz, p = (uDoorIn * vec4(vAt, 1.0)).xyz, d = p - c;
      #define AT(Q) ((c.xy + d.xy * ((Q) - c.z) / d.z - uRest.xy * (Q) / uRest.z) * uRest.z / (uRest.z - (Q)))
      vec2 s = AT(-16.0) / 2.0, sun = s - vec2(0.0, 0.33); float r = length(sun), a = atan(sun.y, sun.x), mist = fbm(s * 2.2 + uTime * 0.012);
      vec3 col = ramp(s.y * 1.15 - 0.28 + 0.12 * (mist - 0.5)); float veil = fbm(vec2(s.x * 1.6 + uTime * 0.02, s.y * 3.0 - uTime * 0.01)); col += vec3(0.34, 0.12, 0.80) * smoothstep(0.42, 0.9, veil) * smoothstep(-0.1, 0.6, s.y) * 0.8;
      for (float k = 0.0; k < 2.0; k++) { vec2 g = AT(-16.0 + k * 3.0) * (2.6 + k * 1.3), i = floor(g), f = fract(g) - 0.5; float h = h2(i + k * 31.0); if (h > 0.6) { vec2 o = f - (vec2(h2(i + 5.0), h2(i + 9.0)) - 0.5) * 0.6; float tw = 0.5 + 0.5 * sin(uTime * (0.8 + h * 2.0) + h * 60.0), big = step(0.9, h), b = exp(-dot(o, o) * 240.0) + 0.5 * big * (exp(-abs(o.x) * 60.0 - abs(o.y) * 9.0) + exp(-abs(o.y) * 60.0 - abs(o.x) * 9.0)); col += vec3(1.0, 0.92, 0.85) * b * (0.3 + 0.8 * tw) * smoothstep(-0.4, 0.2, s.y); } }
      float ray = pow(0.5 + 0.5 * sin(a * 12.0 + uTime * 0.09), 2.0) * (0.6 + 0.4 * sin(a * 7.0 - uTime * 0.06 + 1.3)); col += (vec3(1.0, 0.52, 0.34) * exp(-max(r - 0.6, 0.0) * 3.4) * 0.75 + vec3(1.0, 0.66, 0.46) * ray * exp(-max(r - 0.6, 0.0) * 2.2) * 0.42) * uDawn; // the sun stands behind the head like a halo
      vec3 disc = mix(vec3(1.30, 0.86, 0.50), vec3(1.10, 0.50, 0.46), smoothstep(0.35, -0.65, sun.y)) + vec3(0.5, 0.3, 0.12) * exp(-r * 3.0); disc *= 0.94 + 0.10 * fbm(sun * 6.0); col = mix(col, disc * (0.25 + 0.75 * uDawn), smoothstep(0.625, 0.61, r)); col += vec3(1.3, 0.80, 0.36) * (smoothstep(0.012, 0.0, abs(r - 0.66)) + 0.5 * smoothstep(0.006, 0.0, abs(r - 0.70))) * 0.6 * uDawn;
      vec2 q = AT(-10.5); for (float k = 0.0; k < 2.0; k++) { vec2 o = (q - (k < 0.5 ? vec2(-1.36, 0.50) : vec2(1.40, 0.26))) / (k < 0.5 ? 0.62 : 0.5); o.y -= 0.03 * sin(uTime * 0.5 + k * 2.0); float e = min(isle(o), hall(o - vec2(k < 0.5 ? -0.12 : 0.08, 0.06))), m = smoothstep(0.012, -0.012, e); vec3 stone = mix(vec3(0.24, 0.08, 0.50), vec3(0.70, 0.30, 0.70), smoothstep(-0.6, 0.35, o.y)); stone += vec3(1.0, 0.55, 0.35) * smoothstep(-0.05, 0.0, e) * smoothstep(-0.1, 0.1, o.y) * 0.8; col = mix(col, stone, m * 0.94); float fall = smoothstep(0.022, 0.0, abs(o.x - 0.24 + 0.01 * sin(o.y * 20.0 + uTime * 3.0))) * smoothstep(0.02, -0.05, o.y) * smoothstep(-1.5, -0.2, o.y); col += vec3(0.7, 0.62, 1.0) * fall * 0.35; }
      for (float k = 0.0; k < 4.0; k++) { float size = 0.92 - k * 0.1; vec2 o = (AT(-9.0 + k * 1.9) - vec2(uTime * (0.03 + k * 0.02), -0.62 - k * 0.40)) / size; float e = bank(o, k * 17.0 + 3.0), m = smoothstep(0.02, -0.02, e), sunny = smoothstep(-0.55, 0.0, e) * smoothstep(-0.6, 0.35, o.y);
        vec3 low = mix(vec3(0.88, 0.30, 0.48), vec3(0.17, 0.07, 0.52), k / 3.0), high = mix(vec3(1.30, 0.82, 0.62), vec3(0.80, 0.48, 0.96), k / 3.0); col = mix(col, mix(low, high, sunny), m * 0.97); col += vec3(1.0, 0.62, 0.42) * smoothstep(0.05, 0.0, abs(e)) * 0.16; }
      col *= 1.0 - 0.45 * smoothstep(1.25, 2.05, length(AT(0.0))); gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mat); m.position.z = -6; m.userData.dawn = mat.uniforms.uDawn; m.userData.rest = mat.uniforms.uRest; return m;
}
