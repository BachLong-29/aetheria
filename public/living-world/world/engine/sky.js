// Background layer: sky dome, sun and moon, stars, the cloud sea and far-off isles.
import * as THREE from 'three';
import { shader, surface, NOISE } from './materials.js';
import { rng, puff, sculpt, noise, paintBy, col, lathe, paint, at, merge, cone, PORCELAIN } from './shapes.js';

export function makeSky(tier) {
  const group = new THREE.Group(), rand = rng(7);

  // ── Dome ────────────────────────────────────────────────────────────────
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), shader({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertex: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragment: `varying vec3 vD; uniform float uTime, uStars, uMoon; uniform vec3 uCloudTop;
      void main(){ vec3 d = normalize(vD); vec3 c = skyColor(d); float up = max(d.y, 0.0);
        // high, slow silk clouds
        vec2 q = d.xz / (up + 0.22); float w = n31(vec3(q.x * 1.1 + uTime * 0.006, q.y * 3.2, 1.7)) * 0.62 + n31(vec3(q.x * 2.7 - uTime * 0.009, q.y * 7.0, 4.1)) * 0.38;
        float silk = smoothstep(0.5, 0.92, w) * smoothstep(0.02, 0.2, d.y) * smoothstep(0.95, 0.4, d.y); c = mix(c, uCloudTop, silk * 0.42);
        // the light itself
        float s = dot(d, uSunDir);
        float sun = smoothstep(0.99905, 0.99945, s); float ringed = smoothstep(0.9964, 0.9995, s) * 0.35;
        vec3 sunC = mix(uSunCol * 1.25 + 0.12, vec3(0.99, 0.97, 1.0), uMoon);
        if (uMoon > 0.5) { vec3 side = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))); float bite = dot(d, normalize(uSunDir + side * 0.026 + vec3(0.0, 0.011, 0.0))); sun *= 1.0 - smoothstep(0.99905, 0.99945, bite) * 0.86; }
        c = mix(c, sunC, clamp(sun + ringed * (1.0 - uMoon * 0.5), 0.0, 1.0));
        // stars wake up after sunset
        if (uStars > 0.01) { vec3 g = d * 84.0; vec3 id = floor(g); vec3 f = fract(g) - 0.5; float r = h31(id); vec3 o = (vec3(h31(id + 3.1), h31(id + 5.7), h31(id + 9.2)) - 0.5) * 0.5;
          float m = smoothstep(0.17, 0.0, length(f - o)) * step(0.955, r); float tw = 0.62 + 0.38 * sin(uTime * (0.6 + r * 1.6) + r * 90.0);
          c += vec3(1.0, 0.96, 0.88) * m * tw * uStars * smoothstep(0.05, 0.4, d.y) * 0.85; }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);

  // ── Cloud sea far below ─────────────────────────────────────────────────
  const sea = new THREE.Mesh(new THREE.CircleGeometry(330, 64), shader({
    vertex: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec3 vP; uniform float uTime; uniform vec3 uCloudTop;
      void main(){ vec2 p = vP.xz * 0.045; float t = uTime * 0.01;
        float a = n31(vec3(p + t, 0.0)) * 0.55 + n31(vec3(p * 2.3 - t * 1.6, 3.0)) * 0.3 + n31(vec3(p * 5.1 + t, 7.0)) * 0.15;
        float b = n31(vec3((p + uSunDir.xz * 0.16) + t, 0.0)) * 0.55 + n31(vec3((p + uSunDir.xz * 0.16) * 2.3 - t * 1.6, 3.0)) * 0.3 + 0.075;
        float lit = clamp(0.5 + (a - b) * 2.6, 0.0, 1.0); vec3 c = mix(uCloudLow, uCloudTop, lit * 0.55 + smoothstep(0.35, 0.75, a) * 0.45);
        vec3 d = vP - cameraPosition; float L = length(d); d /= L;
        c = mix(c, skyColor(d), smoothstep(40.0, 200.0, L));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -13; group.add(sea);

  // ── Cushion clouds: a handful of sculpted shapes, instanced ─────────────
  const shapes = [
    [[0, 0.1, 0, 0.95], [0.95, 0, 0.15, 0.74], [-0.95, -0.02, -0.1, 0.72], [0.42, 0.72, -0.1, 0.6], [-0.42, 0.62, 0.15, 0.56], [1.7, -0.16, 0, 0.5], [-1.66, -0.2, 0.1, 0.46], [2.2, -0.28, 0.1, 0.3], [-2.1, -0.3, 0, 0.28], [0.1, 0.1, 0.75, 0.55], [0.2, 0.05, -0.75, 0.55]],
    [[0, 0.05, 0, 0.76], [0.8, 0.2, 0.15, 0.7], [-0.72, 0, 0.1, 0.6], [1.55, 0, -0.1, 0.55], [-1.4, -0.12, 0, 0.44], [0.4, 0.72, 0, 0.46], [1.08, 0.72, 0.05, 0.4], [2.15, -0.18, 0, 0.34], [-1.95, -0.24, 0, 0.26], [0.5, 0.02, 0.62, 0.45]],
    [[0, 0.05, 0, 0.72], [0.72, -0.02, 0.05, 0.54], [-0.66, 0, 0.1, 0.52], [0.12, 0.52, 0, 0.42], [1.2, -0.16, 0, 0.32], [-1.14, -0.18, 0, 0.3]],
  ].map((s) => puff(s, 0.17, 0.42, 0.02, 0.2, -0.5));
  const cloudMat = shader({
    vertex: `attribute vec4 aSpin; varying vec3 vN, vP; varying float vY; uniform float uTime;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); float a = uTime * aSpin.x; float c = cos(a), s = sin(a); mat2 r = mat2(c, s, -s, c);
        w.xz = r * w.xz; w.y += sin(uTime * 0.16 + aSpin.y) * aSpin.z; vN = mat3(instanceMatrix) * normal; vN.xz = r * vN.xz; vN = normalize(vN); w = modelMatrix * w; vP = w.xyz; vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec3 vN, vP; varying float vY; uniform vec3 uCloudTop; uniform float uTime;
      void main(){ vec3 n = normalize(vN + (vec3(n31(vP * 1.6), n31(vP * 1.6 + 4.0), n31(vP * 1.6 + 9.0)) - 0.5) * 0.2); vec3 d = vP - cameraPosition; float L = length(d); d /= L;
        float w = clamp(dot(n, uSunDir) * 0.55 + 0.5, 0.0, 1.0); float up = clamp(n.y * 0.5 + 0.55, 0.0, 1.0);
        vec3 c = mix(uCloudLow, uCloudTop, smoothstep(0.12, 0.92, w * 0.62 + up * 0.46)); float f = pow(1.0 - max(dot(n, -d), 0.0), 2.0);
        float back = pow(max(dot(d, uSunDir), 0.0), 4.0); c += uSunCol * f * back * 0.5;
        vec3 sky = skyColor(d); if (d.y < -0.03) sky = mix(sky, mix(uCloudLow, uCloudTop, 0.5), 0.5);
        c = mix(c, sky, clamp(f * 0.5 + smoothstep(34.0, 190.0, L) * 0.78, 0.0, 0.96)); c = mix(c, sky, uHush * 0.5);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const spots = []; const N = Math.round(58 * tier.clouds);
  for (let i = 0; i < N; i++) { // a broken ring of cloud around and under the isle
    const near = i < N * 0.42, a = rand() * 6.283, r = near ? 17 + rand() * 16 : 38 + rand() * 88;
    spots.push([Math.sin(a) * r, near ? -9.5 + rand() * 3.2 : -10 + rand() * (r > 60 ? 13 : 5), Math.cos(a) * r, near ? 1.9 + rand() * 1.8 : 4 + rand() * 6.5, near ? 0.006 : 0.0025]);
  }
  shapes.forEach((geo, k) => {
    const mine = spots.filter((_, i) => i % 3 === k), mesh = new THREE.InstancedMesh(geo, cloudMat, mine.length), spin = new Float32Array(mine.length * 4);
    mine.forEach(([x, y, z, s, v], i) => { mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, rand() * 6.28, 0)), S.set(s, s * 0.72, s * 0.92))); spin.set([v * (0.6 + rand() * 0.8) * (rand() > 0.5 ? 1 : -1), rand() * 6, 0.12 + rand() * 0.2, 0], i * 4); });
    geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(spin, 4)); mesh.frustumCulled = false; group.add(mesh);
  });

  // ── Far isles: scale for the eye, no interaction ────────────────────────
  const rock = sculpt((x, y, z) => { const r = Math.hypot(x, z), taper = 2.6 * Math.pow(Math.max(0, (y + 5.2) / 5.2), 0.62); return Math.max((r - taper + noise(x * 0.9, y * 0.7, z * 0.9) * 0.55) * 0.75, y - 0.1 - noise(x * 0.8, 0, z * 0.8) * 0.25); }, [-3.6, -5.6, -3.6], [3.6, 0.8, 3.6], 0.36);
  paintBy(rock, (x, y, z, nx, ny, nz, o) => { o.copy(col('#a99bd6')).lerp(col('#e9dff2'), Math.min(1, Math.max(0, (y + 4) / 4.4))); if (ny > 0.6) o.lerp(col('#cfe6dc'), 0.7); });
  const spire = merge([paint(lathe([[0.5, 0], [0.34, 1.4], [0.3, 2.6], [0.46, 2.75], [0.02, 4.4]], 10), '#cdbfe6', '#fff6ea', PORCELAIN), at(paint(lathe([[0.32, 0], [0.2, 0.9], [0.3, 1], [0.02, 2]], 8), '#cdbfe6', '#fff6ea', PORCELAIN), 1.1, 0, 0.5), at(paint(lathe([[0.24, 0], [0.15, 0.6], [0.22, 0.7], [0.02, 1.4]], 8), '#cdbfe6', '#fff6ea', PORCELAIN), -0.9, 0, -0.6)]);
  const far = merge([rock, spire]), farMesh = new THREE.InstancedMesh(far, surface(), 9);
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + rand() * 0.4, r = 84 + rand() * 46, s = 2.1 + rand() * 2.2; farMesh.setMatrixAt(i, M.compose(P.set(Math.sin(a) * r, 2 + rand() * 13, Math.cos(a) * r), Q.setFromEuler(E.set(0, rand() * 6, 0)), S.set(s, s, s))); }
  farMesh.frustumCulled = false; group.add(farMesh);

  return { group };
}
