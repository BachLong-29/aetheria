// One lighting language for the whole world.
// Soft wrapped daylight, lavender shade, porcelain glaze, gold that mirrors the current sky, and air that thickens with distance.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) }, uSunCol: { value: new THREE.Color('#fff0cf') },
  uZenith: { value: new THREE.Color('#b9cdf5') }, uMid: { value: new THREE.Color('#dcedf9') }, uHorizon: { value: new THREE.Color('#fbf8ec') }, uGround: { value: new THREE.Color('#d9cde8') },
  uCloudTop: { value: new THREE.Color('#fff') }, uCloudLow: { value: new THREE.Color('#c6d3f0') },
  uGlow: { value: 0.5 }, uLamp: { value: 0 }, uStars: { value: 0 }, uMoon: { value: 0 },
  uFogNear: { value: 26 }, uFogFar: { value: 70 }, uFogMax: { value: 0.78 }, uHush: { value: 0 }, uFocus: { value: new THREE.Vector3() },
  uExposure: { value: 1 },
};

export const SKY = /* glsl */ `
uniform vec3 uZenith, uMid, uHorizon, uGround, uSunCol, uSunDir, uCloudLow; uniform float uGlow, uFogNear, uFogFar, uFogMax, uHush; uniform vec3 uFocus;
vec3 skyColor(vec3 d) {
  float h = clamp(d.y, -0.2, 1.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(-0.06, 0.13, h));
  c = mix(c, uZenith, smoothstep(0.08, 0.6, h));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uSunCol * (pow(s, 5.0) * 0.12 + pow(s, 40.0) * 0.22) * uGlow;
}
vec3 air(vec3 c, vec3 p) {
  vec3 d = p - cameraPosition; float L = length(d); d /= L;
  float f = (1.0 - exp(-pow(max(L - uFogNear, 0.0) / uFogFar, 1.35))) * uFogMax;
  f = max(f, smoothstep(-2.5, -11.5, p.y) * 0.92);
  vec3 haze = mix(skyColor(normalize(vec3(d.x, max(d.y, 0.0) * 0.7 + 0.015, d.z))), uCloudLow, smoothstep(-1.0, -9.0, p.y) * 0.35);
  c = mix(c, haze, clamp(f, 0.0, 1.0));
  // focus mode: the rest of the world goes quiet
  float q = uHush * smoothstep(1.1, 5.4, distance(p, uFocus));
  return mix(c, mix(haze, uMid, 0.4), q * 0.9);
}`;

const WRAP = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Lambert(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  float dotNL = saturate((dot(geometryNormal, directLight.direction) + WRAP) / (1.0 + WRAP));
  reflectedLight.directDiffuse += dotNL * directLight.color * BRDF_Lambert(material.diffuseColor);
}
void RE_IndirectDiffuse_Lambert(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`;

const HASH = /* glsl */ `
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n31(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export const NOISE = HASH;

/**
 * The world's surface. opt:
 *  wind   sway strength (foliage, grass)
 *  leaf   dappled, velvety shading
 *  wrap   how far light bleeds round the form
 *  build  0..1 construction reveal: solid below the line, blueprint above (project monuments)
 */
export function surface(opt = {}) {
  const { wind = 0, leaf = 0, wrap = 0.12, build = null, upright = false, ...rest } = opt;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); if (build) Object.assign(s.uniforms, build);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aMat; varying float vMat; varying vec3 vP; varying float vLocalY; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat = aMat; vLocalY = position.y;
        ${wind ? `{ vec4 wp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          #endif
          float hgt = max(position.y, 0.0); float ph = wp.x * 0.42 + wp.z * 0.36;
          transformed.x += (sin(uTime * 1.25 + ph) + 0.45 * sin(uTime * 2.7 + ph * 2.3)) * hgt * ${wind.toFixed(3)};
          transformed.z += cos(uTime * 1.05 + ph * 1.2) * hgt * ${(wind * 0.7).toFixed(3)}; }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 aw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        aw = instanceMatrix * aw;
        #endif
        vP = (modelMatrix * aw).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n#define WRAP ${wrap.toFixed(2)}\nvarying float vMat; varying vec3 vP; varying float vLocalY; uniform float uTime, uLamp; ${SKY}\n${HASH}
        ${build ? 'uniform float uBuild, uTop, uSpark; uniform vec3 uTint;' : ''}`)
      .replace('#include <lights_lambert_pars_fragment>', WRAP)
      .replace('#include <normal_fragment_begin>', upright ? 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;' : '#include <normal_fragment_begin>')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${leaf ? `{ float d = n31(vP * 5.5) * 0.6 + n31(vP * 13.0) * 0.4; diffuseColor.rgb *= mix(${(1 - leaf).toFixed(2)}, ${(1 + leaf * 0.75).toFixed(2)}, smoothstep(0.25, 0.75, d)); }` : ''}
        ${build ? `float edge = uTop * uBuild; if (vLocalY > edge + 0.001) discard;` : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        vec3 V = normalize(cameraPosition - vP); float ndv = saturate(dot(wn, V));
        vec3 R = reflect(-V, wn);
        if (vMat > 2.0) {                                   // lamp glass
          outgoingLight = outgoingLight * 0.55 + vColor * (mix(0.52, 0.28, uLamp) + uLamp * (vMat - 2.0) * 1.15);
        } else if (vMat > 0.5) {                            // gold mirrors the sky it stands under
          vec3 env = R.y > 0.0 ? skyColor(R) : mix(uHorizon, uGround, min(-R.y * 1.6, 1.0));
          env *= mix(0.6, 1.2, smoothstep(-0.25, 0.4, R.y)); env = mix(env, vec3(dot(env, vec3(0.333))), 0.35);
          float sp = pow(max(dot(R, uSunDir), 0.0), 48.0);
          outgoingLight = mix(outgoingLight * 0.6, vColor * env * 1.62, 0.8) + uSunCol * sp * 0.75 + vColor * pow(1.0 - ndv, 3.0) * 0.35;
        } else if (vMat > 0.01) {                           // porcelain glaze
          float fr = 0.05 + 0.5 * pow(1.0 - ndv, 4.0);
          outgoingLight = mix(outgoingLight, skyColor(vec3(R.x, abs(R.y), R.z)) * 0.98, fr * vMat * 4.0) + uSunCol * pow(max(dot(R, uSunDir), 0.0), 90.0) * vMat * 1.6;
        } else {
          outgoingLight += uMid * vColor * pow(1.0 - ndv, 3.0) * ${leaf ? '0.42' : '0.16'};
        }
        ${build ? `float hot = smoothstep(0.22, 0.0, edge - vLocalY) * step(uBuild, 0.999); outgoingLight = mix(outgoingLight, vec3(1.0, 0.72, 0.22) * 1.5, hot * 0.85) + uTint * uSpark * 0.5;` : ''}
        outgoingLight = air(outgoingLight, vP);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `surface:${wind}:${leaf}:${wrap}:${!!build}:${upright}`;
  return mat;
}

/** Shader material that shares the world's uniforms. */
export function shader({ vertex, fragment, uniforms = {}, ...rest }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms }, vertexShader: vertex,
    fragmentShader: `${SKY}\n${HASH}\n${fragment}`, ...rest,
  });
}

/** The unbuilt part of a project: a pale blueprint standing where the finished thing will be. */
export function blueprint(build) {
  return shader({
    uniforms: build, transparent: true, depthWrite: false, side: THREE.FrontSide,
    vertex: `varying vec3 vN, vP, vO, vM; void main(){ vN = normalize(mat3(modelMatrix) * normal); vM = normal; vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec3 vN, vP, vO, vM; uniform float uBuild, uTop, uTime; uniform vec3 uTint;
      float rule(float v){ float w = fwidth(v); return (1.0 - smoothstep(0.0, max(0.05, w * 1.25), abs(fract(v) - 0.5))) * (1.0 - smoothstep(0.18, 0.5, w)); }
      void main(){ if (vO.y < uTop * uBuild) discard; vec3 m = abs(normalize(vM)), V = normalize(cameraPosition - vP); float f = pow(1.0 - abs(dot(normalize(vN), V)), 1.7);
        float lines = max(rule(vO.y * 2.6) * (1.0 - m.y), max(rule(vO.x * 2.6) * (1.0 - m.x), rule(vO.z * 2.6) * (1.0 - m.z)) * 0.7); // graph paper wrapped round the plan
        float scan = smoothstep(0.1, 0.0, abs(fract(vO.y * 0.22 - uTime * 0.05) - 0.5)) * 0.3, k = clamp(f * 0.9 + lines * 0.75, 0.0, 1.0); vec3 c = mix(mix(uTint, vec3(1.0), 0.58), uTint * 0.7, k);
        gl_FragColor = vec4(air(c, vP), clamp(0.24 + f * 0.6 + lines * 0.42 + scan, 0.0, 0.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Soft round light, always facing the viewer. Used instead of real point lights. */
export function haloMaterial(additive = true) {
  return shader({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertex: `attribute vec4 aHalo; attribute vec3 aTint; varying vec2 vUv; varying vec3 vC; varying float vA; varying vec3 vP; uniform float uTime, uLamp;
      void main(){ vUv = position.xy; vC = aTint; vec4 c = modelMatrix * vec4(aHalo.xyz, 1.0); vP = c.xyz; vec4 mv = viewMatrix * c; float s = abs(aHalo.w);
        vA = (aHalo.w < 0.0 ? 1.0 : uLamp) * (0.9 + 0.1 * sin(uTime * 2.1 + aHalo.x * 7.0)); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragment: `varying vec2 vUv; varying vec3 vC, vP; varying float vA; void main(){ float d = length(vUv); float a = pow(max(1.0 - d, 0.0), 2.4) * vA; if (a < 0.004) discard;
        gl_FragColor = vec4(vC * a, a);
        #include <colorspace_fragment>
      }`,
  });
}
/** list: [x, y, z, size (negative = always on), colour] */
export function halos(list, additive = true) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(list.length * 4), c = new Float32Array(list.length * 3), k = new THREE.Color();
  list.forEach((h, i) => { a.set(h.slice(0, 4), i * 4); k.set(h[4] || '#ffcf7a'); c.set([k.r, k.g, k.b], i * 3); });
  g.setAttribute('aHalo', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, haloMaterial(additive)); m.frustumCulled = false; m.renderOrder = 5; return m;
}

// Highlights roll off gently instead of clipping, so pastel stays pastel in full sun.
export const CURVE = /* glsl */ `vec3 curve(vec3 c){ c = max(c, 0.0); const float s = 0.76; vec3 o = s + (1.0 - s) * (1.0 - exp(-(c - s) / (1.0 - s))); return mix(c, o, step(vec3(s), c)); }`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }', `${CURVE}\nvec3 CustomToneMapping( vec3 color ) { return curve(color * toneMappingExposure); }`);
