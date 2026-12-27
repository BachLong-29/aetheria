// The Sundial Isle: a floating ring of land around a lagoon. Every hour of the day has a place on it.
import * as THREE from 'three';
import { angleOf, clamp, smooth, DAY_START, DAY_END } from '../state/clock.js';
import { surface, shader } from './materials.js';
import { noise, fbm, col, paintBy, slab, Kit, GOLD, PORCELAIN, ring as torus, rng, at, paint, cyl, lathe } from './shapes.js';

export const R_IN = 8.3, R_OUT = 14.5, R_PATH = 12.25, R_SHRINE = 11.3, R_NUM = 13.55, WATER_Y = -0.2;
const TAU = Math.PI * 2, wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** Three streams divide the four lands, a little before each border so nothing stands in water. */
export const STREAMS = [10, 13, 17].map((h) => angleOf(h - 0.17));
export const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];

const LAND_COLORS = [ // low ground, high ground
  ['#f1daae', '#fbeed3'], ['#cdc0ee', '#e9e1fa'], ['#a5dccb', '#d9f1df'], ['#eab8d3', '#f6d9e6'], ['#b5abe4', '#d8cef4'],
];
const BORDERS = [angleOf(10), angleOf(13), angleOf(17), angleOf(DAY_END), angleOf(DAY_START) + TAU];
const landMix = (a, z) => { // which land, softened by noise at the borders
  let v = a < angleOf(DAY_START) ? a + TAU : a; v += noise(z[0] * 0.5, 0, z[1] * 0.5) * 0.07;
  const w = [0, 0, 0, 0, 0], e = 0.055;
  if (v >= BORDERS[4]) v -= TAU;
  const cut = [angleOf(DAY_START), BORDERS[0], BORDERS[1], BORDERS[2], BORDERS[3], BORDERS[4]];
  for (let i = 0; i < 5; i++) w[i] = smooth(cut[i] - e, cut[i] + e, v) * (1 - smooth(cut[i + 1] - e, cut[i + 1] + e, v));
  if (v < cut[0] + e) w[4] += 1 - smooth(cut[0] - e, cut[0] + e, v);
  if (v > cut[5] - e) w[0] += smooth(cut[5] - e, cut[5] + e, v);
  const s = w.reduce((p, c) => p + c, 0) || 1; return w.map((x) => x / s);
};

/** Height of the ground. Used by everything that stands on the isle. */
export function groundY(a, r) {
  const [x, z] = polar(a, r), bank = smooth(R_IN - 0.1, R_IN + 1.15, r), w = landMix(wrap(a), [x, z]);
  const hillIn = smooth(R_PATH - 0.9, R_PATH - 2.1, r) * bank, hillOut = smooth(R_PATH + 1.6, R_OUT - 0.3, r);
  const bump = fbm(x * 0.34, 3, z * 0.34) * 0.5 + 0.5;
  let y = -0.62 + bank * 1.0;
  y += hillIn * bump * (0.75 * w[0] + 0.5 * w[1] + 0.32 * w[2] + 0.85 * w[3] + 0.2 * w[4]) + hillOut * (bump * 0.5 + 0.04);
  y -= smooth(R_OUT - 0.42, R_OUT + 0.05, r) * 0.55;
  for (const s of STREAMS) { const d = Math.abs(wrap(a - s)) * r; if (d < 1.3) y += (-0.78 - y) * (1 - smooth(0.5, 1.15, d)); }
  return y;
}
export const onStream = (a, r, pad = 1.1) => STREAMS.some((s) => Math.abs(wrap(a - s)) * r < pad);

export function makeIsle(tier) {
  const group = new THREE.Group(), rand = rng(21);

  // ── Land ────────────────────────────────────────────────────────────────
  const A = tier.high ? 460 : 300, R = tier.high ? 26 : 18, pos = [], idx = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = (i / A) * TAU - Math.PI, r = R_IN - 0.7 + (j / R) * (R_OUT - R_IN + 0.75), [x, z] = polar(a, r); pos.push(x, groundY(a, r), z); }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i; idx.push(p, p + A + 1, p + 1, p + 1, p + A + 1, p + A + 2); }
  const land = new THREE.BufferGeometry(); land.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); land.setIndex(idx); land.computeVertexNormals();
  const T = new THREE.Color();
  paintBy(land, (x, y, z, nx, ny, nz, o) => {
    const r = Math.hypot(x, z), a = Math.atan2(x, z), w = landMix(a, [x, z]), hi = clamp((y - 0.25) / 0.7, 0, 1) * 0.75 + (fbm(x * 0.8, 9, z * 0.8) * 0.5 + 0.5) * 0.35;
    o.setRGB(0, 0, 0); for (let i = 0; i < 5; i++) if (w[i] > 0.001) { T.copy(col(LAND_COLORS[i][0])).lerp(col(LAND_COLORS[i][1]), clamp(hi, 0, 1)); o.r += T.r * w[i]; o.g += T.g * w[i]; o.b += T.b * w[i]; }
    o.lerp(col('#fdf3dd'), smooth(0.2, -0.25, y) * 0.85 + smooth(0.9, 0.25, Math.abs(r - R_PATH)) * 0.4); // sand by the water, trodden ground by the path
    o.multiplyScalar(0.88 + 0.12 * ny);
  });
  const ground = new THREE.Mesh(land, surface({ leaf: 0.07, wrap: 0.1 })); ground.receiveShadow = true; group.add(ground);

  // ── Rock underneath ─────────────────────────────────────────────────────
  const B = tier.high ? 220 : 140, V = tier.high ? 34 : 22, up = [], ui = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= B; i++) {
    const v = j / V, a = (i / B) * TAU - Math.PI, rib = Math.pow(Math.abs(noise(Math.sin(a) * 3.4, 2, Math.cos(a) * 3.4)), 0.7), depth = 8.2 + rib * 4.5;
    const k = Math.pow(1 - v, 0.62) * (0.985 - 0.2 * smooth(0, 0.16, v)) + 0.02 * (1 - v), y = -0.22 - v * depth;
    const [sx, sz] = polar(a, 1); const rough = (fbm(sx * 5 + 1, y * 0.42, sz * 5, 4) * 1.75 + noise(sx * 13, y * 1.6, sz * 13) * 0.35) * smooth(0, 0.12, v) * (1 - v * 0.6);
    const stream = STREAMS.some((s) => Math.abs(wrap(a - s)) * R_OUT < 0.9) ? -0.35 * (1 - v) : 0; const r = Math.max(0.02, k * R_OUT * 1.012 + rough + stream);
    up.push(sx * r, y, sz * r);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < B; i++) { const p = j * (B + 1) + i; ui.push(p, p + B + 1, p + 1, p + 1, p + B + 1, p + B + 2); }
  const under = new THREE.BufferGeometry(); under.setAttribute('position', new THREE.Float32BufferAttribute(up, 3)); under.setIndex(ui); under.computeVertexNormals();
  paintBy(under, (x, y, z, nx, ny, nz, o) => {
    const s = y + fbm(x * 0.4, 0, z * 0.4) * 0.8, band = Math.sin(s * 3.1) * 0.5 + 0.5;
    o.copy(col('#efe4dc')).lerp(col('#cdbfe2'), clamp(-y / 5, 0, 1)).lerp(col('#fbf3e6'), band * 0.35).lerp(col('#a596d0'), smooth(-3, -10, y) * 0.6);
    o.multiplyScalar(0.8 + 0.2 * clamp(ny * 0.5 + 0.7, 0, 1)); if (Math.abs(s + 1.35) < 0.07) { o.copy(col('#e8b53d')); return GOLD * 0.99; }
  });
  const rock = new THREE.Mesh(under, surface({ wrap: 0.2 })); group.add(rock);

  // ── Lagoon ──────────────────────────────────────────────────────────────
  const water = new THREE.Mesh(new THREE.CircleGeometry(R_OUT - 0.25, 96), shader({
    uniforms: { uHand: { value: 0 } },
    vertex: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec3 vP; uniform float uTime, uHand;
      void main(){ vec2 p = vP.xz; float r = length(p); float t = uTime;
        float a = n31(vec3(p * 1.15 + vec2(t * 0.16, 0.0), t * 0.12)), b = n31(vec3(p * 2.6 - vec2(0.0, t * 0.2), t * 0.17 + 5.0));
        float e = 0.09; float ax = n31(vec3((p + vec2(e, 0.0)) * 1.15 + vec2(t * 0.16, 0.0), t * 0.12)), az = n31(vec3((p + vec2(0.0, e)) * 1.15 + vec2(t * 0.16, 0.0), t * 0.12));
        vec3 n = normalize(vec3((a - ax) * 1.1 + (b - 0.5) * 0.05, 1.0, (a - az) * 1.1 + (b - 0.5) * 0.05));
        vec3 V = normalize(cameraPosition - vP); vec3 R = reflect(-V, n); R.y = abs(R.y); float f = 0.08 + 0.62 * pow(1.0 - max(dot(V, n), 0.0), 3.4);
        float shore = min(abs(r - 3.55), abs(8.55 - r)); if (r > 8.55) shore = 0.4;
        vec3 deep = mix(vec3(0.16, 0.58, 0.66), vec3(0.47, 0.42, 0.78), smoothstep(0.35, 0.0, dot(uHorizon, vec3(0.333)) - 0.55)); vec3 shallow = vec3(0.50, 0.87, 0.82);
        vec3 c = mix(shallow, deep, smoothstep(0.05, 2.1, shore + (b - 0.5) * 0.4)) * (0.32 + 0.72 * uMid);
        c = mix(c, skyColor(R), f); // the lagoon carries the colour of the hour
        float foam = smoothstep(0.24, 0.02, abs(shore - 0.17 - 0.09 * sin(t * 0.8 + a * 9.0)) ) * smoothstep(0.35, 0.7, b); c = mix(c, vec3(1.0), foam * 0.6);
        float sp = pow(max(dot(R, uSunDir), 0.0), 220.0); c += uSunCol * sp * 1.6; float gl = smoothstep(0.86, 0.95, n31(vec3(p * 7.0, t * 0.7))) * pow(max(dot(normalize(vec3(R.x, R.y * 0.5, R.z)), uSunDir), 0.0), 3.0); c += uSunCol * gl * 0.7;
        gl_FragColor = vec4(air(c, vP), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; group.add(water);

  // ── Waterfalls where the streams leave the isle ─────────────────────────
  const fp = [], fu = [], fi = [];
  STREAMS.forEach((s, k) => { const n = 16, base = fp.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { const v = j / n, u = i / 4, fall = Math.max(0, v - 0.12), r = 13.9 + Math.min(1, v * 6) * 0.75 + Math.sqrt(fall) * 0.95, y = WATER_Y + 0.02 - 11 * fall * fall - 1.1 * fall, half = 0.52 + v * 0.35, da = ((u - 0.5) * 2 * half) / 14.4, [x, z] = polar(s + da, r); fp.push(x, y, z); fu.push(u, v); }
    for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const p = base + j * 5 + i; fi.push(p, p + 5, p + 1, p + 1, p + 5, p + 6); } });
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi);
  const falls = new THREE.Mesh(fg, shader({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertex: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec2 vUv; varying vec3 vP; uniform float uTime; uniform vec3 uCloudTop; void main(){ float t = uTime * 1.5; float a = n31(vec3(vUv.x * 9.0, vUv.y * 7.0 - t, 1.0)), b = n31(vec3(vUv.x * 21.0, vUv.y * 11.0 - t * 1.4, 4.0));
      float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x); float al = edge * (0.55 + 0.45 * a) * smoothstep(1.0, 0.45, vUv.y); vec3 c = mix(vec3(0.6, 0.86, 0.9) * (0.4 + 0.6 * uMid), uCloudTop * 1.04, smoothstep(0.35, 0.75, a * 0.6 + b * 0.5));
      gl_FragColor = vec4(c, al * 0.92);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); falls.renderOrder = 2; group.add(falls);

  // ── The path of the day: one stone every six minutes. Stones you have lived turn gold. ──
  const per = 10, first = DAY_START, count = (DAY_END - DAY_START) * per + 1, stone = paint(slab(0.42, 0.12, 0.78, 0.05), '#e9dfe6', '#fffaf0', PORCELAIN);
  const path = new THREE.InstancedMesh(stone, surface(), count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), yAx = new THREE.Vector3(0, 1, 0), hours = [];
  for (let i = 0; i < count; i++) {
    const h = first + i / per, a = angleOf(h), [x, z] = polar(a, R_PATH), whole = i % per === 0, bridge = STREAMS.some((s) => Math.abs(wrap(a - s)) * R_PATH < 1.35), lift = bridge ? 0.18 + 0.34 * Math.cos(Math.min(1, Math.min(...STREAMS.map((s) => Math.abs(wrap(a - s)) * R_PATH)) / 1.35) * 1.5) : 0;
    path.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.33 + lift, z), q.setFromAxisAngle(yAx, a), new THREE.Vector3(whole ? 0.62 : 0.8, 1, whole ? 1.5 : 1))); hours.push(h);
  }
  path.castShadow = path.receiveShadow = true; path.frustumCulled = false; group.add(path);
  const lived = new THREE.Color('#ffbe45').multiplyScalar(1.16), ahead = new THREE.Color(1, 1, 1), tmp = new THREE.Color(); let lit = -1, lamp = 0, shown = -1;
  const setLived = (hour) => { const n = clamp(Math.floor((hour - first) * per) + 1, 0, count); if (n === lit && Math.abs(lamp - shown) < 0.05) return; lit = n; shown = lamp; tmp.copy(lived).multiplyScalar(1 + lamp * 0.62); for (let i = 0; i < count; i++) path.setColorAt(i, i < n ? tmp : ahead); path.instanceColor.needsUpdate = true; };
  const setGlow = (v) => { lamp = v; if (lit >= 0 && Math.abs(lamp - shown) >= 0.05) setLived(first + (lit - 1) / per + 0.001); }; // the gold keeps shining after sunset
  setLived(0);

  // ── Small bridges, kerbs and gold inlay ─────────────────────────────────
  const kit = new Kit();
  for (const s of STREAMS) kit.place(...(([x, z]) => [x, 0, z])(polar(s, R_PATH)), { ry: s }, (k) => {
    for (const side of [-0.52, 0.52]) { k.porcelain(at(torus(1.28, 0.1, 20, 8, Math.PI), 0, -0.55, side)); for (const x of [-1.32, 1.32]) { k.porcelain(at(slab(0.24, 0.92, 0.24, 0.05), x, 0, side)); k.glow(at(lathe([[0.001, 0], [0.11, 0.05], [0.13, 0.14], [0.001, 0.28]], 10), x, 0.92, side)); k.gold(at(cyl(0.15, 0.15, 0.04, 10), x, 0.9, side)); } }
  });
  // hour ticks on the outer rim, longer on the whole hour
  for (let i = 0; i <= (DAY_END - DAY_START) * 4; i++) { const a = angleOf(DAY_START + i / 4), whole = i % 4 === 0, r = 14.02, [x, z] = polar(a, r); if (onStream(a, r, 0.95)) continue; kit.gold(at(slab(whole ? 0.075 : 0.04, 0.05, whole ? 0.42 : 0.2, 0.015), x, groundY(a, r) + 0.0, z, { ry: a })); }
  const trim = new THREE.Mesh(kit.build(), surface()); trim.castShadow = trim.receiveShadow = true; group.add(trim);

  // ── Hour numerals set into the shore, facing whoever stands outside ─────
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = () => { g.clearRect(0, 0, 1024, 512); g.fillStyle = '#8a5708'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 104px Cinzel, serif'; for (let h = 6; h <= 24; h++) { const i = h - 6; g.fillText(String(h), (i % 7) * 146 + 73, Math.floor(i / 7) * 170 + 90); } tex.needsUpdate = true; };
  draw(); document.fonts?.load('700 104px Cinzel').then(draw, () => {});
  const np = [], nu = [], ni = []; for (let h = 6; h <= 24; h++) { const i = h - 6, a = angleOf(h) + (h === 24 ? -0.02 : 0), W = 0.62, H = 0.62, y = groundY(a, R_NUM) + 0.07, b = np.length / 3; const u0 = ((i % 7) * 146) / 1024, u1 = ((i % 7) * 146 + 146) / 1024, v1 = 1 - (Math.floor(i / 7) * 170 + 15) / 512, v0 = 1 - (Math.floor(i / 7) * 170 + 161) / 512;
    [[-W, H, u0, v0], [W, H, u1, v0], [W, -H, u1, v1], [-W, -H, u0, v1]].forEach(([lx, lz, u, v]) => { const c = Math.cos(a), s = Math.sin(a), [ox, oz] = polar(a, R_NUM); np.push(ox + lx * c + lz * s, y + (lz > 0 ? -0.05 : 0.12), oz - lx * s + lz * c); nu.push(u, v); }); ni.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2)); ng.setIndex(ni);
  const nums = new THREE.Mesh(ng, shader({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uMap: { value: tex } },
    vertex: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: `varying vec2 vUv; varying vec3 vP; uniform sampler2D uMap; void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < 0.02) discard; gl_FragColor = vec4(air(t.rgb * (0.45 + 0.6 * uMid), vP), t.a * 0.92);
      #include <colorspace_fragment>
    }` })); nums.renderOrder = 1; group.add(nums);

  return { group, setLived, setGlow, water, path, hourOfInstance: (i) => hours[i] };
}
