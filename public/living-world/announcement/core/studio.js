// The light the gold sees: a small photographer's studio, turned into a reflection map once and slowly rotated.
import { THREE } from './forge.js';

export function studio(renderer) {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1), junk = [];
  const wall = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y, x = normalize(d).x; vec3 c = mix(vec3(0.10, 0.05, 0.16), vec3(0.34, 0.24, 0.52), smoothstep(-0.8, 0.2, y)); c = mix(c, vec3(0.86, 0.76, 1.02), smoothstep(0.2, 0.95, y)); c += vec3(0.85, 0.58, 0.46) * exp(-pow((y + 0.12) * 4.2, 2.0)) * (0.5 + 0.3 * x); gl_FragColor = vec4(c, 1.0); }` })); s.add(wall); junk.push(wall.geometry, wall.material);
  const lamp = (color, power, w, h, x, y, z) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false }), b = new THREE.Mesh(box, m); b.scale.set(w, h, 0.2); b.position.set(x, y, z); b.lookAt(0, 0, 0); s.add(b); junk.push(m); };
  lamp('#fff1da', 15, 9, 6, -9, 11, 11); // big warm window, upper left
  lamp('#ffe7c2', 9, 1.1, 14, -15, 1, 5); lamp('#e6dcff', 9, 1.3, 15, 14, 3, 8); lamp('#ffffff', 11, 0.8, 9, 7, 6, 14); // long strips draw the lines on the mouldings
  lamp('#ff9fc6', 7, 8, 4, 12, -3, -9); lamp('#7be4f2', 4.5, 6, 3, -11, -7, -6); lamp('#ffb98a', 5, 10, 1.4, 0, -9, 9); // rose rim, cyan lift, peach from below
  lamp('#f5edff', 5, 7, 7, 1, 15, -4);
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(s, 0.012); gen.dispose(); box.dispose(); junk.forEach((j) => j.dispose()); return rt;
}
