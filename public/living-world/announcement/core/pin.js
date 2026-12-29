// Lays an HTML element onto a surface in the 3D scene: same place, same tilt, same perspective, every frame.
import { THREE } from './forge.js';

const M = new THREE.Matrix4(), n5 = (v) => (Math.abs(v) < 1e-6 ? 0 : +v.toFixed(5));
/** el is centred in a parent whose CSS perspective is `persp`. object: what it lies on. unit: CSS px per scene unit on that object. lift: distance above it, in scene units. */
export function pin(el, object, camera, persp, dist, unit, lift = 0) {
  M.copy(camera.matrixWorldInverse).multiply(object.matrixWorld); const e = M.elements, c = persp / dist, s = c / unit, x = e[12] + e[8] * lift, y = e[13] + e[9] * lift, z = e[14] + e[10] * lift;
  el.style.transform = `translate(-50%,-50%) matrix3d(${n5(e[0] * s)},${n5(-e[1] * s)},${n5(e[2] * s)},0,${n5(-e[4] * s)},${n5(e[5] * s)},${n5(-e[6] * s)},0,${n5(e[8] * s)},${n5(-e[9] * s)},${n5(e[10] * s)},0,${(x * c).toFixed(2)},${(-y * c).toFixed(2)},${(z * c + persp).toFixed(2)},1)`;
}
/** True while the front of the object faces the camera. */
const N = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Vector3();
export const facing = (object, camera) => { N.setFromMatrixColumn(object.matrixWorld, 2); P.setFromMatrixPosition(object.matrixWorld); C.setFromMatrixPosition(camera.matrixWorld).sub(P); return N.dot(C) > 0.02 * N.length() * C.length(); };
