// Name tags that belong to things in the world. Plain DOM, moved by transform only.
// They repeat what the ledger already says, so they are hidden from assistive tech and out of the tab order.
import * as THREE from 'three';
import { clamp, smooth } from '../state/clock.js';

const V = new THREE.Vector3(), W = new THREE.Vector3();
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

export class Labels {
  constructor(layer) { this.layer = layer; this.map = new Map(); this.block = []; layer.setAttribute('aria-hidden', 'true'); }
  /** spec: kind, where(out) -> Vector3 | null, show() -> 0..1, build(node), onClick, stack, row() -> 'over' | 'under' */
  set(id, spec) { let o = this.map.get(id); if (!o) { const n = el('button', `tag tag-${spec.kind}`); n.type = 'button'; n.tabIndex = -1; this.layer.append(n); o = { n, level: 0, a: 0, w: 0, h: 0 }; this.map.set(id, o); n.addEventListener('click', (e) => { if (e.detail === 0) o.spec.onClick?.(); }); /* real presses arrive through the isle's own input, so a drag is never mistaken for a click */ n.addEventListener('pointerenter', () => o.spec.onHover?.(true)); n.addEventListener('pointerleave', () => o.spec.onHover?.(false)); } if (o.key !== spec.key) { o.key = spec.key; o.n.replaceChildren(); spec.build(o.n, el); o.w = 0; } o.spec = spec; if (spec.mod !== o.mod) { o.mod = spec.mod; o.n.dataset.mod = spec.mod || ''; } return o; }
  /** Pressed without dragging. */
  press(n) { for (const o of this.map.values()) if (o.n === n) { o.spec.onClick?.(); return; } }
  drop(id) { const o = this.map.get(id); if (o) { o.n.remove(); this.map.delete(id); } }
  keep(prefix, ids) { for (const id of [...this.map.keys()]) if (id.startsWith(prefix) && !ids.has(id)) this.drop(id); }
  update(dt, camera, size, safe, quiet = false) {
    if (size.w !== this.sw || size.h !== this.sh) { this.sw = size.w; this.sh = size.h; for (const o of this.map.values()) o.w = 0; } // the styles change with the window: measure again
    const list = [...this.map.values()], right = size.w - safe.right - (safe.right ? 44 : 8), title = safe.avoid;
    for (const o of list) { // 1. where is it on screen, and is it inside the window that panels leave free?
      const want = quiet ? 0 : o.spec.show(), p = want > 0.01 ? o.spec.where(V) : null; o.want = 0; if (!p) continue;
      W.copy(p); o.dist = W.distanceTo(camera.position); W.project(camera); o.x = (W.x * 0.5 + 0.5) * size.w; o.y = (-W.y * 0.5 + 0.5) * size.h; if (!o.w) { o.w = o.n.offsetWidth; o.h = o.n.offsetHeight; }
      const lift = o.spec.stack ? 16 : 0, s = o.spec.scale ? o.spec.scale(o.dist) : 1, half = (o.w / 2) * s, top = o.y - lift - o.h * s;
      if (W.z > 1 || o.x < safe.left - 30 || o.x > size.w - safe.right + 30 || top < safe.top - 14 || o.y > size.h - safe.bottom + (o.spec.kind === 'stat' ? 4 : 60)) continue;
      { const at = o.x, to = clamp(at, 8 + half, Math.max(8 + half, right - half)), slack = o.spec.kind === 'quest' ? Math.max(0, half - 18) : 1e4; if (Math.abs(to - at) > slack + 24) continue; o.x = at + clamp(to - at, -slack, slack); o.dx = at - o.x; } // keep the whole tag in the window, its stem on its shrine
      if (o.spec.kind === 'isle' && title && o.x - half < title.r + 16 && top < title.b && o.y > title.t) continue; o.want = want;
    }
    const row = list.filter((o) => o.want > 0 && o.spec.row?.() === 'over'), roof = Math.min(...row.map((o) => o.y)), base = roof + clamp(safe.top + 22 + 2 * Math.max(...row.map((o) => o.h)) - roof, 0, 30); for (const o of row) o.y = base; // tags of one row start level, so two lines are enough; with no room for two they sit lower, on the roofs
    const placed = [], clash = (o, b, t) => placed.find((q) => o.x - o.w / 2 < q.r + 6 && o.x + o.w / 2 > q.l - 6 && t < q.b + 5 && b > q.t - 5), put = (o, b) => placed.push({ l: o.x - o.w / 2, r: o.x + o.w / 2, b, t: b - o.h });
    const under = list.filter((o) => o.want > 0 && o.spec.row?.() === 'under').sort((m, n) => m.x - n.x), foot = Math.max(...under.map((o) => o.y)) + 6; for (const o of under) { let t = foot; for (let guard = 0; guard < 7; guard++) { const hit = clash(o, t + o.h, t); if (!hit) break; t = hit.b + 6; } if (t + o.h > size.h - safe.bottom) { o.want = 0; continue; } put(o, t + o.h); o.up = o.y - 16 - t - o.h; } // and what stands at the front is named below its foot
    list.filter((o) => o.want > 0 && o.spec.stack && !under.includes(o)).sort((m, n) => (n.spec.first ? 1 : 0) - (m.spec.first ? 1 : 0) || m.x - n.x).forEach((o) => { let up = 0; for (let guard = 0; guard < 7; guard++) { const b = o.y - 16 - up, hit = clash(o, b, b - o.h); if (!hit) break; up = o.y - 16 - hit.t + 6; } put(o, o.y - 16 - up); o.up = up; }); // 2. crowded tags climb above each other
    if (safe.keep) placed.push(safe.keep); list.filter((o) => o.want > 0 && o.spec.kind === 'isle').sort((m, n) => m.dist - n.dist).forEach((o) => { if (clash(o, o.y, o.y - o.h)) o.want = 0; else put(o, o.y); }); // 3. islands: the nearest one keeps its name
    for (const o of list) {
      const k = 1 - Math.exp(-dt * 9); o.a += (o.want - o.a) * k; o.level += ((o.up || 0) - o.level) * k; const vis = o.a > 0.02; if (vis !== o.vis) { o.vis = vis; o.n.style.visibility = vis ? 'visible' : 'hidden'; } if (!vis || o.x === undefined) continue;
      const live = o.a > 0.5; if (live !== o.live) { o.live = live; o.n.style.pointerEvents = live && o.spec.onClick ? 'auto' : 'none'; } const s = o.spec.scale ? o.spec.scale(o.dist) : 1;
      o.n.style.opacity = o.a.toFixed(3); o.n.style.transform = `translate(${o.x.toFixed(1)}px,${(o.y - (o.spec.stack ? 16 + o.level : 0)).toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(3)})`; if (o.spec.kind === 'quest') { o.n.style.setProperty('--stem', `${(14 + o.level).toFixed(1)}px`); o.n.style.setProperty('--dx', `${(o.dx || 0).toFixed(1)}px`); }
    }
  }
}
/** Fade by how much an angle on the ring faces the camera. */
export const facing = (a, camA, full = 0.85, none = 1.35) => { const d = Math.abs((((a - camA + Math.PI) % 6.2832) + 6.2832) % 6.2832 - Math.PI); return 1 - smooth(full, none, d); };
export { clamp };
