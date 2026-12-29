// Where everything stands, for any window. Wide windows get the open book: ring left, page right.
// Tall ones are composed again from scratch: hero on top, page below, reaching over the ring.
import { clamp } from './forge.js';

export const FOV = 34, FRAME = 1.04; // border of the page frame, in frame units
/** Upright windows get the tall composition. A phone lying on its side does not. */
export const isTall = (w, h) => w < h * 0.98 || (w < 760 && w < h * 1.25);
/** Settings to try, the most generous first: the first one whose words fit is used. Low windows set the text tighter (`short`) before the letters get any smaller. */
export const settings = (w, h) => { if (isTall(w, h)) return [{}]; const k = clamp(Math.min(w / 1440, h / 900), 1, 1.22), tight = [1, 0.94, 0.88].map((k) => ({ k, short: true })); return k > 1 ? [{ k }, { k: 1 }, ...tight] : [{ k }, ...tight]; };
/** w, h: window in CSS px. text: how much larger or smaller than 16px the reader has set their text. k: size of the letters, where the window leaves a choice. */
export function layout(w, h, { text = 1, safe = { top: 0, bottom: 0 }, want = 1e9, k = 1, short = false } = {}) {
  return isTall(w, h) ? stacked(w, h, text, safe, want) : { ...book(w, h, text, want, k), short };
}
const finish = (o, w, h) => { o.dist = h / 2 / o.u / Math.tan((FOV * Math.PI) / 360); o.persp = h / 2 / Math.tan((FOV * Math.PI) / 360); o.w = w; o.h = h; return o; };

/** want: the height the text would like to have, once it has been measured. room: the height it can have. */
function book(w, h, text, want, k) {
  const side = clamp(w * 0.018, 10, 44), roof = clamp(h * 0.012, 4, 14), spare = w - side * 2 - ((h - roof * 2) / 9.1) * 10, t = k * Math.sqrt(text), pw = Math.round(Math.min(clamp(spare, 590 * t, 700 * t), w * 0.5)); // where the window is wide for its height, the lines grow longer
  const u = clamp(Math.min((w - side * 2 - pw) / 10.0, (h - roof * 2) / 9.1), 34, 124), room = Math.min(h - 2 * roof - 2 * 1.62 * u, 700 * k * Math.max(1, text)), ph = Math.round(Math.max(Math.min(room, want), Math.min(4.1 * u, h * 0.5)));
  const total = (4.4 + 5.6) * u + pw, left = (w - total) / 2, ringX = (left + 4.4 * u - w / 2) / u, pageX = ringX + 3.82 + pw / u / 2, y = 0.02;
  return finish({ tall: false, u, k: k * text, q: 1, room, page: { w: pw, h: ph }, ring: { x: ringX, y: y - 0.12, z: 0, s: 1, yaw: 0.11 }, tablet: { x: pageX, y, z: 0.02, yaw: -0.085 }, hero: { y: -0.32, z: 0.78, s: 1.0, narrow: 0 }, portal: { x: (ringX + 0.4 + pageX) / 2, y: 0.05, z: -2.4, r: Math.min(5.6, w / u / 2 * 0.86) }, few: false }, w, h);
}
function stacked(w, h, text, safe, want) {
  const top = safe.top + 4, u = clamp(Math.min(w / 7.0, (h * 0.37 - safe.top) / 5.7), 30, 92), edge = clamp(w * 0.05, 15, 40), q = edge / (FRAME * u), f = q * u, over = 1.35, k = clamp(w / 390, 0.92, 1.25) * text, z = 0.7;
  const dist = h / 2 / u / Math.tan((FOV * Math.PI) / 360), near = dist / (dist - z - 0.15); // the page stands closer to the eye, so it looks this much larger: everything below is measured as seen
  const ringY = (h / 2 - top) / u - 4.05, pageTop = h / 2 - ringY * u + over * u + edge, foot = (0.41 * f + Math.max(44, 50 * k) / 2) * near + 12 + safe.bottom, pw = Math.round(Math.min(w - edge * 2 - 14, 560) / near), room = (h - pageTop - foot) / near, ph = Math.round(Math.min(room, want)), cy = (h / 2 - pageTop - (ph * near) / 2) / u / near;
  return finish({ tall: true, u, k, q, room, page: { w: pw, h: ph }, ring: { x: 0, y: ringY, z: -0.5, s: 1, yaw: 0 }, tablet: { x: 0, y: cy, z, yaw: 0 }, hero: { y: 0.24, z: 0.6, s: 0.94, narrow: 0.75 }, portal: { x: 0, y: ringY * 0.42, z: -2.6, r: Math.max(4.6, h / u / 2 * 0.66) }, few: true }, w, h);
}
