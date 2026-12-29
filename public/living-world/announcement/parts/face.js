// The page opening. It writes no colour of its own, so the HTML that lies behind the canvas shows through,
// yet it takes real shadows from the frame and wings, and real light from the star and the passing gleam.
import { THREE } from '../core/forge.js';
import { U, GATE } from '../core/surfaces.js';

export function opening() {
  const m = new THREE.ShadowMaterial({ transparent: false }); m.blending = THREE.NoBlending; m.toneMapped = false; m.lights = true; const u = { uSize: { value: new THREE.Vector2(1, 1) }, uNotch: { value: 0.44 }, uWarm: { value: 0 }, uShadow: { value: 0.36 } }; m.userData = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec2 vPage;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz; vPage = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GATE}\nvarying vec2 vPage; uniform vec2 uSize, uSweep; uniform float uNotch, uWarm, uShadow;`).replace(/gl_FragColor = vec4\([^;]*;/, `
      gate(false); vec2 h = uSize * 0.5, q = abs(vPage) - h; float edge = min(-max(q.x, q.y), length(abs(vPage) - h) - uNotch); if (edge < -0.03) discard;
      float near = exp(-max(edge, 0.0) * 5.0) * 0.55 + exp(-max(edge, 0.0) * 17.0) * 0.45, top = exp(-max(h.y - vPage.y, 0.0) * 1.9) * 0.4; float dim = clamp((1.0 - getShadowMask()) * uShadow + near * 0.34 + top * 0.18, 0.0, 0.7);
      float band = exp(-pow((dot(vAt.xy, vec2(0.86, 0.5)) - uSweep.x) * 1.1, 2.0)) * uSweep.y; vec3 light = vec3(1.0, 0.86, 0.66) * band * 0.16 + vec3(1.0, 0.72, 0.52) * uWarm * exp(-(vPage.x + h.x) * 0.9) * 0.14;
      gl_FragColor = vec4(pow(vec3(0.34, 0.16, 0.44) * dim + light, vec3(2.2)), dim); // the browser mixes in display colours, so the shade is written for that`).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '#include <colorspace_fragment>'); };
  return m;
}
