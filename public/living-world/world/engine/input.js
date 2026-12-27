// One gesture everywhere: turn. Drag, swipe, wheel and arrow keys all turn the place you are in.
// A tap or click approaches whatever is under it.
import * as THREE from 'three';

export function bindInput(engine, on) {
  const c = engine.canvas, ray = new THREE.Raycaster(), v = new THREE.Vector2(), pts = new Map(); const off = new AbortController(), signal = off.signal; let down = null, vel = 0, hover = null, moveAt = 0;
  const hit = (e) => { const r = c.getBoundingClientRect(); v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v, engine.camera); const h = ray.intersectObjects(engine.pickables(), false).find((x) => x.object.parent.visible !== false); return h ? h.object.userData : null; };
  const lean = (e) => { const p = engine.director.pointer; p.tx = (e.clientX / innerWidth) * 2 - 1; p.ty = (e.clientY / innerHeight) * 2 - 1; };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') lean(e); }, { passive: true, signal });
  const start = (e, tag) => { if (e.button) return; pts.set(e.pointerId, e.clientX); on.touch?.(); if (pts.size > 1) { down = null; return; } down = { x: e.clientX, y: e.clientY, last: e.clientX, t: performance.now(), moved: false, tag }; vel = 0; try { c.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } };
  c.addEventListener('pointerdown', (e) => start(e)); on.layer.addEventListener('pointerdown', (e) => { const tag = e.target.closest('.tag'); if (tag) start(e, tag); }, { signal }); // name tags are part of the isle: a drag that begins on one still turns it
  c.addEventListener('pointermove', (e) => {
    if (down) { const dx = e.clientX - down.last; if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { down.moved = true; c.classList.add('turning'); } if (down.moved) { const k = -dx / engine.w; vel = vel * 0.6 + k * 0.4; down.still = performance.now(); on.turn(k, 'drag'); } down.last = e.clientX; return; }
    if (e.pointerType === 'touch' || performance.now() - moveAt < 45) return; moveAt = performance.now(); const h = hit(e), key = h && `${h.type}:${h.id ?? ''}`; if (key !== hover) { hover = key; c.style.cursor = h ? 'pointer' : ''; on.hover(h); }
  });
  const up = (e) => { pts.delete(e.pointerId); if (!down) return; const d = down; down = null; c.classList.remove('turning'); if (d.moved) { on.fling(performance.now() - (d.still || 0) > 90 ? 0 : vel); return; } if (e.type === 'pointerup' && performance.now() - d.t < 600) { if (d.tag) on.press(d.tag); else on.pick(hit(e)); } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (hover) { hover = null; c.style.cursor = ''; on.hover(null); } });
  const wheel = (e) => { e.preventDefault(); on.touch?.(); if (e.ctrlKey) return; const px = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1, d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * px; on.turn(Math.max(-160, Math.min(160, d)) / 1500, 'wheel'); }; for (const n of [c, on.layer]) n.addEventListener('wheel', wheel, { passive: false, signal });
  return () => off.abort();
}
