// What light does when it lands: gold, enamel, gems, feathers' cousins. One finish is shared by nearly everything,
// so a whole ornament is a single draw call. Also here: the gate, which is why the artifact truly comes *through* the portal.
import { THREE, rng } from './forge.js';

/** Values every surface can read. The stage writes them once per frame. */
export const U = {
  uTime: { value: 0 },
  uGate: { value: new THREE.Vector4(0, 0, 0, -1) }, // the portal: centre, and how far it is open (below 0: no portal)
  uDoorIn: { value: new THREE.Matrix4() }, uDoor: { value: 2 }, // the ring's round window, seen from inside its own space
  uSweep: { value: new THREE.Vector2(-99, 0) }, // a band of light that crosses the gold: where, how strong
  uPulse: { value: 1 }, uRim: { value: new THREE.Color('#8f6bff') }, uRimPower: { value: 0.35 }, uGrain: { value: null },
};

/** Soft tileable noise: red varies the polish, green and blue tilt the surface like fine hammer marks. */
export function grain(size = 128) {
  const r = rng(11), cells = [8, 16, 32], fields = cells.map((c) => Float32Array.from({ length: c * c }, () => r() * 2 - 1)), f = (t) => t * t * (3 - 2 * t);
  const at = (x, y) => { let s = 0, a = 1; cells.forEach((c, k) => { const u = (x / size) * c, v = (y / size) * c, i = Math.floor(u), j = Math.floor(v), p = f(u - i), q = f(v - j), g = (m, n) => fields[k][((n % c + c) % c) * c + ((m % c + c) % c)]; s += a * ((g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q); a *= 0.55; }); return s; };
  const d = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (y * size + x) * 4, c = at(x, y); d[k] = 128 + c * 58; d[k + 1] = 128 + (at(x + 1, y) - at(x - 1, y)) * 150; d[k + 2] = 128 + (at(x, y + 1) - at(x, y - 1)) * 150; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Shared by every material here. gate(true) also keeps things behind the ring's window inside that window. */
export const GATE = /* glsl */`
  uniform float uTime; uniform vec4 uGate; uniform mat4 uDoorIn; uniform float uDoor; varying vec3 vAt;
  void gate(bool door) {
    vec3 d = vAt - cameraPosition;
    if (uGate.w >= 0.0 && vAt.z < uGate.z) { vec2 o = (cameraPosition + d * ((uGate.z - cameraPosition.z) / d.z)).xy - uGate.xy; float a = atan(o.y, o.x); if (length(o) > uGate.w * (1.0 + 0.012 * sin(a * 7.0 + uTime * 2.3) + 0.008 * sin(a * 17.0 - uTime * 3.7))) discard; }
    if (door) { vec3 p = (uDoorIn * vec4(vAt, 1.0)).xyz, c = (uDoorIn * vec4(cameraPosition, 1.0)).xyz; if (p.z < 0.0 && c.z > 0.0) { vec2 o = mix(c.xy, p.xy, c.z / (c.z - p.z)); if (dot(o, o) > uDoor * uDoor) discard; } }
  }`;
export const AT = /* glsl */`{ vec4 w = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  vAt = (modelMatrix * w).xyz; }`;

const FRAME = /* glsl */`mat3 frameOf(vec3 p, vec3 n, vec2 uv) { vec3 a = dFdx(p), b = dFdy(p); vec2 s = dFdx(uv), t = dFdy(uv); vec3 q = cross(b, n), r = cross(n, a), T = q * s.x + r * t.x, B = q * s.y + r * t.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return mat3(T * k, B * k, n); }`;

/**
 * Gives a standard material the shared finish. o.door: lives behind the ring's window. o.kind: 'enamel' or 'gem'.
 * o.vertex / o.color / o.normal / o.light add GLSL at the matching step, o.head adds declarations, o.uniforms adds inputs.
 */
export function finish(mat, o = {}) {
  mat.vertexColors = true; mat.customProgramCacheKey = () => `announcement:${o.kind || ''}:${o.key || ''}:${o.door ? 1 : 0}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms); mat.userData.shader = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSurf; varying vec4 vSurf; varying vec3 vAt; varying vec3 vIn; varying vec2 vGrid; uniform float uTime;\n${o.vhead || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnormal || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvSurf = aSurf; vIn = position; vGrid = uv;\n${o.vertex || ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${AT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GATE}\n${FRAME}\nvarying vec4 vSurf; varying vec3 vIn; varying vec2 vGrid; uniform sampler2D uGrain; uniform vec2 uSweep; uniform float uPulse, uRimPower; uniform vec3 uRim;\n${o.head || ''}`)
      .replace('#include <clipping_planes_fragment>', `gate(${o.door ? 'true' : 'false'});\nvec4 surf = vSurf; surf.z *= 4.0; vec4 gr = texture2D(uGrain, vIn.xy * 0.62 + vIn.z * 0.4);`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(surf.y + (gr.r - 0.5) * 0.22 * surf.x, 0.035, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = surf.x;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(gr.gb - 0.5, 0.0) * 0.16 * surf.x);\n${o.kind === 'enamel' ? ENAMEL : ''}${o.normal || ''}`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * surf.z * uPulse;\n${o.kind === 'gem' ? GEM : ''}`)
      .replace('#include <aomap_fragment>', `float ao = surf.w; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(ao, 1.0, 0.18); reflectedLight.directSpecular *= smoothstep(0.05, 0.6, ao);
        float band = exp(-pow((dot(vAt.xy, vec2(0.86, 0.5)) - uSweep.x) * 1.5, 2.0)) * uSweep.y; reflectedLight.indirectSpecular *= 1.0 + band * 2.4 * surf.x; reflectedLight.indirectSpecular += diffuseColor.rgb * band * 0.35 * surf.x;\n${o.light || ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * uRimPower * (0.35 + 0.65 * ao);\n#include <opaque_fragment>`);
  };
  return mat;
}
// Enamel over engraved metal: the waves are cut below the glass, so the pattern shifts while the surface stays smooth.
const ENAMEL = /* glsl */`{ mat3 f = frameOf(-vViewPosition, normal, vGrid);
  if (surf.z > 2.0) { surf.z = 0.0; float r = max(length(vGrid), 1e-3), a = atan(vGrid.y, vGrid.x), k = 0.05, n = 18.0, w = r * (1.0 + k * cos(a * n)) * 70.0, seen = 1.0 - smoothstep(1.0, 2.6, length(vec2(dFdx(vGrid.x), dFdy(vGrid.y))) * 70.0); vec2 o = vGrid / r, g = o * (1.0 + k * cos(a * n)) + vec2(-o.y, o.x) * (-k * n * sin(a * n)); normal = normalize(f * vec3(g * cos(w) * 0.20 * seen, 1.0)); }
  else { float a = vGrid.x * 6.28318, w = cos(a + 1.5 * sin(vGrid.y * 6.28318)), seen = 1.0 - smoothstep(0.25, 0.6, fwidth(vGrid.x)); normal = normalize(f * vec3(w * 0.42 * seen, 0.24 * cos(vGrid.y * 6.28318) * w * seen, 1.0)); } }`;
// Gems: light bends in at the front, bounces off tilted back facets and comes out coloured.
const GEM = /* glsl */`
  #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
  { vec3 v = normalize(vViewPosition), n = normalize(normal), c = floor(n * 3.1 + 0.5), r = refract(-v, n, 0.52), glint = vec3(0.0);
    for (int i = 0; i < 3; i++) { vec3 h = fract(sin(vec3(dot(c, vec3(12.9, 78.2, 37.7)), dot(c, vec3(39.3, 11.1, 83.1)), dot(c, vec3(73.1, 52.2, 9.1))) + float(i) * 2.1) * 43758.5) - 0.5; vec3 b = normalize(vec3(h.xy * 1.5, 0.9)); vec3 d = inverseTransformDirection(reflect(r, b), viewMatrix); vec3 e = textureCubeUV(envMap, envMapRotation * d, 0.12).rgb; glint[i] = dot(e, vec3(0.3, 0.5, 0.2)); } glint = mix(vec3(dot(glint, vec3(0.3333))), glint, 0.3);
    vec3 deep = diffuseColor.rgb * mix(diffuseColor.rgb, vec3(1.0), 0.35); totalEmissiveRadiance += (deep * 0.16 + deep * glint * 0.62) * uPulse; diffuseColor.rgb *= 0.25; }
  #endif`;

export const metalwork = (o) => finish(new THREE.MeshStandardMaterial({ side: THREE.FrontSide, envMapIntensity: 1.5 }), o);
export const enamel = (o) => finish(new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 }), { kind: 'enamel', ...o });
export const gem = (o) => finish(new THREE.MeshStandardMaterial({ envMapIntensity: 0.8 }), { kind: 'gem', ...o });

/** Light that adds to the page behind without covering it. */
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false };
/** A surface that is made of light. The fragment writes `vec3 light` into gl_FragColor.rgb. */
export const glow = (uniforms, vertexShader, fragment, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader, fragmentShader: `${GATE}\n${fragment}`, side: THREE.DoubleSide, ...ADD, ...o });
