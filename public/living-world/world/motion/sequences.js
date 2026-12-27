// Choreography: the few moments that deserve a scene of their own.
import gsap from 'gsap';
import { TURN, lerp } from '../state/clock.js';

/** Arrival. The camera falls out of the clouds while the day runs from first light to now. */
export function intro(engine, now, { short, onHour }) {
  const d = engine.director; engine.lightHour = undefined; const start = short ? Math.max(6, now - 1.6) : 6.2, o = { h: start };
  engine.hour = engine.want = d.hour = d.lagHour = short ? now : start; d.place = 'intro'; d.now = {}; d.k = 1; d.from = null; Object.assign(d.fog, { near: 4, far: 34, max: 1 }); engine.advance(0.001);
  const shrines = [...engine.shrines.live.values()]; for (const s of shrines) { gsap.killTweensOf(s.born); s.born.v = 0; s.waiting = true; }
  const length = short ? 2.0 : 5.2; engine.touchShadows(length + 1.2);
  return new Promise((done) => {
    const sweep = () => { if (!short) { engine.hour = engine.want = o.h; } onHour(o.h); for (const s of shrines) if (s.waiting && (o.h >= Math.min(s.h, now) - 0.05 || tl.progress() > 0.62)) { s.waiting = false; gsap.to(s.born, { v: 1, duration: 0.95, ease: 'back.out(1.7)', delay: Math.max(0, s.h - now) * 0.06 }); } };
    const tl = gsap.timeline({ onUpdate: sweep, onComplete: () => { o.h = now; sweep(); engine.hour = engine.want = now; done(); } });
    tl.to(o, { h: now, duration: length * 0.86, ease: 'power2.inOut' }, 0); d.go('day', { duration: length, ease: short ? 'power3.out' : 'power2.inOut', instant: false });
    const flight = d.tween; engine.skipIntro = () => { engine.skipIntro = null; flight.progress(1); tl.progress(1); }; tl.eventCallback('onComplete', () => { engine.skipIntro = null; o.h = now; sweep(); engine.hour = engine.want = now; done(); });
  });
}

/** One full turn of the isle, through the Midnight Gate, into another day. swap() runs while the gate passes. */
export function travel(engine, dir, target, swap) {
  const d = engine.director, from = engine.hour, to = target + dir * TURN, o = { h: from, c: 0 }; let swapped = false; engine.touchShadows(3); const veil = engine.lands.veil.material.uniforms.uCharge;
  return new Promise((done) => { gsap.timeline({ onUpdate: () => { engine.hour = engine.want = o.h; if (!swapped && (dir > 0 ? o.h > 24.9 : o.h < 5.1)) { swapped = true; swap(); } }, onComplete: () => { if (!swapped) swap(); engine.hour = engine.want = target; d.lagHour = target; d.hour = target; veil.value = 0; done(); } })
    .to(o, { h: to, duration: 1.35 + Math.min(1.15, Math.abs(to - from) * 0.05), ease: 'power2.inOut' }, 0).to(veil, { value: 1, duration: 0.7, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.2).to(d.push, { v: 1, duration: 0.8, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0); });
}

/** A new gold band slides up the spire. */
export function levelUp(engine, level) { const h = engine.hero; engine.fx.burst(h.group.position.clone().setY(5.2), ['#f2b93c', '#ffe9a8', '#b79bff', '#ffffff'], 1.7); gsap.delayedCall(0.35, () => h.setLevel(level)); engine.touchShadows(1.5); }

/** Reward orbs leave the shrine and land where they are counted. Pure DOM, so they can reach the header. */
export function rewardOrbs(layer, from, targets, calm) {
  if (calm) return; const make = (cls, to, n, delay) => { if (!to) return; const b = to.getBoundingClientRect(), tx = b.left + b.width / 2, ty = b.top + b.height / 2; for (let i = 0; i < n; i++) { const e = document.createElement('i'); e.className = `orb ${cls}`; layer.append(e); const o = { t: 0 }, sx = from.x + (Math.random() - 0.5) * 26, sy = from.y + (Math.random() - 0.5) * 20, mx = lerp(sx, tx, 0.35) + (Math.random() - 0.5) * 190, my = Math.min(sy, ty) - 60 - Math.random() * 90; gsap.to(o, { t: 1, duration: 0.95 + Math.random() * 0.25, delay: delay + i * 0.055, ease: 'power2.in', onUpdate: () => { const t = o.t, u = 1 - t; e.style.transform = `translate(${u * u * sx + 2 * u * t * mx + t * t * tx}px,${u * u * sy + 2 * u * t * my + t * t * ty}px) scale(${1.1 - t * 0.55})`; e.style.opacity = t < 0.06 ? t / 0.06 : 1; }, onComplete: () => { e.remove(); if (i === n - 1) { to.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' }); } } }); } };
  make('orb-exp', targets.exp, 7, 0.32); make('orb-coin', targets.coins, 5, 0.42);
}
