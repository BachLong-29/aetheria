// The light of the day. Every colour is taken from, or mixed between, the dashboard's own palette:
// lavender ground, cream surfaces, gold, violet, cyan, rose and mint.
import * as THREE from 'three';

export const INK = '#1d1a33';
export const TONES = {
  dawn: { main: '#d99e1c', soft: '#f6dc9c', pale: '#fdf1d3', deep: '#8a5708' },
  deep: { main: '#9a7cd6', soft: '#cdbcf2', pale: '#ede8f9', deep: '#5b3fa8' },
  afternoon: { main: '#31b7c7', soft: '#a5e2e6', pale: '#e2f6f5', deep: '#0f717d' },
  twilight: { main: '#dd7ea2', soft: '#f5bfd2', pale: '#f9e6ec', deep: '#a83f6c' },
  mint: { main: '#4ecd95', soft: '#b5ead0', pale: '#e4f7ee', deep: '#19805b' },
};

// t: hour, sun: [azimuth from the camera in degrees, elevation in degrees]
const KEYS = [
  { t: 0, zen: '#6f64bd', mid: '#9c88d6', hor: '#d9aee0', sun: '#cfc9ff', power: 1.9, sky: '#9c90e2', gnd: '#c3a2d6', amb: 1.75, ct: '#d6cbf2', cb: '#8a7dc8', az: 58, el: 40, stars: 1, lamp: 1, glow: 0.35, moon: 1 },
  { t: 5, zen: '#9a90dc', mid: '#d0b2e2', hor: '#f9cdcb', sun: '#ffd9c0', power: 1.5, sky: '#b4a8ec', gnd: '#e2bfd2', amb: 1.7, ct: '#f5dcea', cb: '#a997d2', az: -106, el: 9, stars: 0.5, lamp: 0.8, glow: 0.6, moon: 0 },
  { t: 7.2, zen: '#a9aaf0', mid: '#e3cdec', hor: '#ffe3b4', sun: '#ffcf86', power: 3.5, sky: '#c4befa', gnd: '#f0cfc4', amb: 1.35, ct: '#fff3df', cb: '#cdaed8', az: -84, el: 23, stars: 0, lamp: 0.25, glow: 1, moon: 0 },
  { t: 9.5, zen: '#a8aef3', mid: '#d9d4fa', hor: '#fdeedd', sun: '#ffe2ae', power: 3.45, sky: '#c6c6fc', gnd: '#efdcd2', amb: 1.28, ct: '#fffaf0', cb: '#beb0e4', az: -74, el: 36, stars: 0, lamp: 0, glow: 0.65, moon: 0 },
  { t: 11.6, zen: '#a39cf0', mid: '#cfc8fa', hor: '#f1eafe', sun: '#ffeed6', power: 3.4, sky: '#c5befd', gnd: '#e6d8ee', amb: 1.26, ct: '#ffffff', cb: '#b3a6e6', az: -46, el: 48, stars: 0, lamp: 0, glow: 0.4, moon: 0 },
  { t: 14.5, zen: '#9db6f2', mid: '#c9d8fa', hor: '#f0effc', sun: '#ffeecb', power: 3.5, sky: '#c0d4fb', gnd: '#ebe0dc', amb: 1.26, ct: '#ffffff', cb: '#abb6e8', az: 50, el: 44, stars: 0, lamp: 0, glow: 0.45, moon: 0 },
  { t: 16.6, zen: '#a5aaf0', mid: '#dccdf0', hor: '#ffe6d3', sun: '#ffdba0', power: 3.65, sky: '#c9c3fb', gnd: '#f5dccd', amb: 1.5, ct: '#fff7e8', cb: '#bba6de', az: 62, el: 30, stars: 0, lamp: 0.2, glow: 0.85, moon: 0 },
  { t: 18.2, zen: '#9385de', mid: '#e0a8d8', hor: '#ffcab2', sun: '#ffbb80', power: 3.5, sky: '#b9a5f2', gnd: '#f0bfcd', amb: 1.62, ct: '#ffe2d6', cb: '#a184d0', az: 90, el: 17, stars: 0.12, lamp: 0.8, glow: 1.15, moon: 0 },
  { t: 19.6, zen: '#7c6fca', mid: '#bd90d8', hor: '#f6abc2', sun: '#ffaa9a', power: 2.2, sky: '#a898e8', gnd: '#dcaed4', amb: 1.8, ct: '#efcde8', cb: '#8d7acb', az: 104, el: 13, stars: 0.5, lamp: 1, glow: 0.9, moon: 0 },
  { t: 21, zen: '#7064be', mid: '#a289d6', hor: '#e6aad4', sun: '#d2ccff', power: 1.95, sky: '#988ce2', gnd: '#caa2d6', amb: 1.75, ct: '#dccdf2', cb: '#887bc8', az: 54, el: 36, stars: 0.85, lamp: 1, glow: 0.4, moon: 1 },
  { t: 24, zen: '#6c61bb', mid: '#9885d4', hor: '#d8abde', sun: '#cfc9ff', power: 1.9, sky: '#9a8ee2', gnd: '#c2a0d6', amb: 1.75, ct: '#d6cbf2', cb: '#877ac6', az: 58, el: 40, stars: 1, lamp: 1, glow: 0.35, moon: 1 },
];
const COLS = ['zen', 'mid', 'hor', 'sun', 'sky', 'gnd', 'ct', 'cb'];
const NUMS = ['power', 'amb', 'az', 'el', 'stars', 'lamp', 'glow', 'moon'];
for (const k of KEYS) for (const c of COLS) k[c] = new THREE.Color(k[c]);

/** Light at an hour, written into out (no allocation while scrubbing). */
export function lightAt(hour, out = {}) {
  const t = ((hour % 24) + 24) % 24 || (hour >= 24 ? 24 : 0);
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))), e = k * k * (3 - 2 * k);
  for (const c of COLS) (out[c] || (out[c] = new THREE.Color())).copy(a[c]).lerp(b[c], e);
  // the sun hands over to the moon behind the viewer's back: fade the light out and in while it swings
  const swing = a.moon !== b.moon;
  for (const n of NUMS) out[n] = a[n] + (b[n] - a[n]) * e;
  if (swing) { const dip = Math.abs(k - 0.5) * 2; out.power *= 0.35 + 0.65 * dip; const far = k < 0.5 ? a : b; out.az = far.az; out.el = far.el; out.moon = far.moon; }
  return out;
}
