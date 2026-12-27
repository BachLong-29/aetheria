// A quest's own icon on the isle, cut out along its outline and given thickness, like a glazed charm.
// art is { text } for an emoji, or { src, mask, color } for artwork (mask: paint it in one colour).
import * as THREE from 'three';
import { surface } from './materials.js';
import { PORCELAIN } from './shapes.js';

const SIZE = 256, BOX = SIZE * 0.84, N = 80; // picture, the part of it the icon fills, cells across the outline
const WIDE = 0.86, THICK = 0.045, PUFF = 0.05, SOFT = 5; // world size, half the wall, rise of the face, cells it takes to rise
const made = new Map();

const sheet = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
function symbol(ctx, text) { ctx.font = `${SIZE * 0.64}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#6d4fc2'; const m = ctx.measureText(text), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(BOX / (w || BOX), BOX / (h || BOX), 1.3); ctx.save(); ctx.translate(SIZE / 2, SIZE / 2); ctx.scale(k, k); ctx.fillText(text, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); ctx.restore(); }
function picture(ctx, im, art) {
  const iw = im.naturalWidth || BOX, ih = im.naturalHeight || BOX, k = BOX / Math.max(iw, ih), w = iw * k, h = ih * k, x = (SIZE - w) / 2, y = (SIZE - h) / 2;
  ctx.save(); if (!art.mask) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.16); ctx.clip(); } ctx.drawImage(im, x, y, w, h); ctx.restore(); // a photo gets soft corners
  if (art.mask) { ctx.save(); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = art.color; ctx.fillRect(0, 0, SIZE, SIZE); ctx.restore(); }
}
/** Carry the colours past the outline, so the walls take the colour of the edge. */
function bleed(canvas) { const ctx = canvas.getContext('2d'); ctx.globalCompositeOperation = 'destination-over'; for (const r of [2, 4, 7]) { const from = sheet(SIZE); from.getContext('2d').drawImage(canvas, 0, 0); for (let i = 0; i < 8; i++) ctx.drawImage(from, Math.cos(i * 0.7854) * r, Math.sin(i * 0.7854) * r); } ctx.globalCompositeOperation = 'source-over'; }

/** Marching squares over the picture's alpha: front, back and the wall between share the outline, so edges shade round. */
function relief(canvas) {
  const M = N + 1, small = sheet(M), ctx = small.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(canvas, 0, 0, M, M);
  const px = ctx.getImageData(0, 0, M, M).data, a = new Float32Array(M * M); for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) a[y * M + x] = px[(y * M + x) * 4 + 3] / 255; // the rim stays empty: every outline closes
  const inside = (x, y) => x >= 0 && y >= 0 && x < M && y < M && a[y * M + x] > 0.5;
  let up = new Float32Array(M * M); // how far each point of the face stands out, from its distance to the outline
  for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) { if (!inside(x, y)) continue; let d = SOFT; for (let j = -SOFT; j <= SOFT; j++) for (let i = -SOFT; i <= SOFT; i++) if (!inside(x + i, y + j)) d = Math.min(d, Math.hypot(i, j) - 0.5 + (a[(y + j) * M + x + i] || 0)); up[y * M + x] = PUFF * Math.sqrt(1 - (1 - Math.max(0, d) / SOFT) ** 2); }
  const blur = (f, times, only) => { for (; times > 0; times--) { const to = new Float32Array(M * M); for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) { if (only && !inside(x, y)) continue; let sum = 0, n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (2 - Math.abs(i)) * (2 - Math.abs(j)); if (!only || inside(x + i, y + j)) { sum += f[(y + j) * M + x + i] * k; n += k; } } to[y * M + x] = sum / n; } f = to; } return f; };
  up = blur(up, 3, true); const slope = blur(up, 2), edge = blur(a, 3); // light follows these smooth fields, not the cut triangles, so slanted edges show no steps
  const read = (f, x, y) => { const i = Math.min(N - 1, Math.floor(x)), j = Math.min(N - 1, Math.floor(y)), u = x - i, v = y - j, k = j * M + i; return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + M] * (1 - u) + f[k + M + 1] * u) * v; };
  const fall = (f, x, y) => { const l = Math.max(0, x - 1), h = Math.min(N, x + 1), t = Math.max(0, y - 1), b = Math.min(N, y + 1); return [read(f, l, y) - read(f, h, y), read(f, x, b) - read(f, x, t)]; };
  const facing = (x, y, rim) => { let [i, j] = fall(rim ? edge : slope, x, y), k; if (rim) { const l = Math.hypot(i, j) || 1; i /= l; j /= l; k = 0.55; } else k = 2 * WIDE / M; const l = Math.hypot(i, j, k); return [i / l, j / l, k / l]; };
  const pos = [], nor = [], uv = [], idx = [], ids = new Map();
  const vertex = (key, x, y, z, rim) => { if (!ids.has(key)) { ids.set(key, pos.length / 3); const [i, j, k] = facing(x, y, rim); for (const s of [1, -1]) { pos.push(((x + 0.5) / M - 0.5) * WIDE, (0.5 - (y + 0.5) / M) * WIDE, s * z); nor.push(i, j, s * k); uv.push((x + 0.5) / M, 1 - (y + 0.5) / M); } } return ids.get(key); }; // back = front + 1
  const node = (x, y) => vertex(`${x},${y}`, x, y, THICK + up[y * M + x]);
  const cross = (x0, y0, x1, y1) => { if (x1 < x0 || y1 < y0) [x0, y0, x1, y1] = [x1, y1, x0, y0]; const p = a[y0 * M + x0], q = a[y1 * M + x1], t = Math.min(0.95, Math.max(0.05, (0.5 - p) / (q - p))); return vertex(`${x0},${y0}${x1 > x0 ? 'h' : 'v'}`, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, THICK, true); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = [[x, y], [x, y + 1], [x + 1, y + 1], [x + 1, y]], loop = [], out = []; // anticlockwise seen from the front
    c.forEach((p, i) => { const q = c[(i + 1) % 4], here = inside(...p); if (here) loop.push(node(...p)); if (here !== inside(...q)) { const e = cross(...p, ...q); loop.push(e); out.push([e, here]); } });
    for (let i = 2; i < loop.length; i++) idx.push(loop[0], loop[i - 1], loop[i], loop[0] + 1, loop[i] + 1, loop[i - 1] + 1);
    out.forEach(([e, leaves], i) => { if (!leaves) return; const f = out[(i + 1) % out.length][0]; idx.push(e, e + 1, f + 1, e, f + 1, f); });
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n).fill(PORCELAIN), 1)); g.setIndex(idx); return g;
}

const nothing = (() => { const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aMat', 1], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * s), s)); return g; })();
function charm(art) {
  const key = JSON.stringify(art); if (made.has(key)) return made.get(key);
  const canvas = sheet(SIZE), ctx = canvas.getContext('2d'), one = { geometry: nothing, material: null, waiting: new Set() };
  const finish = () => { one.geometry = relief(canvas); if (!one.geometry) { ctx.clearRect(0, 0, SIZE, SIZE); symbol(ctx, '◆'); one.geometry = relief(canvas) || nothing; } bleed(canvas); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; one.material = surface({ map, wrap: 0.4 }); for (const [mesh, done] of one.waiting) if (mesh.userData.charm === one) { mesh.geometry = one.geometry; mesh.material = one.material; done?.(); } one.waiting.clear(); };
  made.set(key, one);
  if (art.src) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { picture(ctx, im, art); finish(); }; im.onerror = () => { symbol(ctx, '◆'); finish(); }; im.src = art.src; } else { symbol(ctx, art.text); finish(); }
  return one;
}
/** Dress a mesh as an icon. A picture still loading shows nothing until it is there, then calls done. */
export function setArt(mesh, art, done) { const one = charm(art); if (mesh.userData.charm === one) return; mesh.userData.charm = one; mesh.geometry = one.geometry; if (one.material) mesh.material = one.material; else one.waiting.add([mesh, done]); }
export const clearArt = (mesh) => { mesh.userData.charm = null; };
