// A quest's own icon on the isle: a small porcelain medallion with the icon painted on it.
// art is { text } for an emoji, or { src, mask, color } for artwork (mask: paint it in one colour).
import * as THREE from 'three';
import { shader } from './materials.js';

const SIZE = 256, geo = new THREE.CircleGeometry(0.42, 56), made = new Map();

function plate(ctx) {
  const c = SIZE / 2; ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.beginPath(); ctx.arc(c, c, c - 8, 0, 7); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#e0a83a'; ctx.stroke();
}
function symbol(ctx, text) { ctx.font = `${SIZE * 0.52}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#6d4fc2'; ctx.fillText(text, SIZE / 2, SIZE / 2 + SIZE * 0.03); }
function picture(ctx, im, art) {
  const box = SIZE * 0.58, w = im.naturalWidth || box, h = im.naturalHeight || box, k = box / Math.max(w, h), layer = document.createElement('canvas'); layer.width = layer.height = SIZE;
  const l = layer.getContext('2d'); l.drawImage(im, (SIZE - w * k) / 2, (SIZE - h * k) / 2, w * k, h * k);
  if (art.mask) { l.globalCompositeOperation = 'source-in'; l.fillStyle = art.color; l.fillRect(0, 0, SIZE, SIZE); } ctx.drawImage(layer, 0, 0);
}

function material(art) {
  const key = JSON.stringify(art); if (made.has(key)) return made.get(key);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE; const ctx = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  plate(ctx);
  if (art.src) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { picture(ctx, im, art); map.needsUpdate = true; }; im.onerror = () => { symbol(ctx, '◆'); map.needsUpdate = true; }; im.src = art.src; } else symbol(ctx, art.text);
  const m = shader({ side: THREE.DoubleSide, uniforms: { uArt: { value: map } }, vertex: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragment: 'varying vec2 vUv; varying vec3 vP; uniform sampler2D uArt; void main(){ vec4 c = texture2D(uArt, gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y)); if (c.a < 0.5) discard; gl_FragColor = vec4(air(c.rgb, vP), 1.0);\n#include <colorspace_fragment>\n}' });
  made.set(key, m); return m;
}
export const artMesh = (art) => new THREE.Mesh(geo, material(art));
export const setArt = (mesh, art) => { mesh.material = material(art); };
