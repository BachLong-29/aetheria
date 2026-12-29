// The announcement: a sealed golden reliquary that comes through a portal, opens like a locket and reads you the news.
//
//   import { createAnnouncement } from './announcement/index.js';
//   const news = createAnnouncement({ content, onAct: () => claimGift(), onRow: (row) => …, onClosed: (why) => … });
//   button.addEventListener('pointerenter', () => news.prepare());   // optional: get ready early
//   button.addEventListener('click', () => news.open());
//
// Options: content, quality ('high' | 'medium' | 'light' | 'flat', or a function), calm() for reduced motion, root,
//          onOpen(news), onAct(news), onRow(row, news), onClosed(why, news), onFrame(news, dt), mute (advance without drawing).
//
// Everything visible is driven by one object of numbers, the pose (parts/artifact.js). Timelines (motion/score.js) move
// those numbers, `advance` adds what never stops (breath, float, pointer) and hands the result to the parts.
import gsap from '../world/vendor/gsap.min.js';
import { THREE, clamp, lerp } from './core/forge.js';
import { U } from './core/surfaces.js';
import { Stage } from './core/stage.js';
import { layout, settings, isTall } from './core/layout.js';
import { pin } from './core/pin.js';
import { Artifact, REST } from './parts/artifact.js';
import { buildDialog } from './ui/dialog.js';
import * as score from './motion/score.js';

/** The stylesheet travels with the module, so a page needs no extra line. Nothing is shown before it is here; when it fails, the next call tries again. */
let sheet; const styles = () => (sheet ||= new Promise((r, no) => { const href = new URL('./announcement.css', import.meta.url).href; if ([...document.styleSheets].some((x) => x.href === href)) return r(); const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href }); l.onload = () => r(); l.onerror = () => { sheet = null; l.remove(); no(new Error('announcement.css did not load')); }; document.head.append(l); }));
const rest = (ms = 0) => new Promise((r) => (ms || !globalThis.scheduler?.yield ? setTimeout(r, ms) : scheduler.yield().then(r)));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
/** closed → preparing → entering → open → leaving → closed */
export class Announcement {
  constructor(opt = {}) {
    styles().catch(() => {}); this.opt = opt; this.state = 'closed'; this.t = 0; this.runs = new Set(); this.seen = 0; this.lean = { x: 0, y: 0, tx: 0, ty: 0 }; this.gaze = { x: 0.2, y: 0 }; this.hot = {}; this.spring = {}; this.pointer = null; this.off = new AbortController(); const on = (t, f) => addEventListener(t, f, { signal: this.off.signal });
    for (const t of ['pointerup', 'pointercancel']) on(t, () => { this.pressed = null; this.dirty = true; }); on('resize', () => this.resized());
  }
  get still() { return this.opt.calm?.() ?? matchMedia('(prefers-reduced-motion: reduce)').matches; }
  emit(name, ...a) { return this.opt[name]?.(...a); }
  go(state) { this.state = state; this.ui.dialog.dataset.state = state; }

  // ── Getting ready ─────────────────────────────────────────────────────────
  /** Builds the HTML at once. New content gets new HTML around the same canvas. */
  mount(content) {
    const key = JSON.stringify(content); if (this.ui && this.key === key) { this.content = content; return; } const old = this.ui; this.key = key; this.content = content; this.fitted = null;
    const ui = this.ui = buildDialog(content, { act: () => this.act(), close: () => this.close('button'), row: (i) => this.emit('onRow', this.content.rows[i], this) }, old?.canvas); old?.dialog.remove(); if (this.flat) ui.dialog.classList.add('is-flat'); (this.opt.root || document.body).append(ui.dialog); this.listen(ui); this.art?.dress(content.rows.map((r) => r.icon));
  }
  /** Makes the 3D parts in small steps, so nothing on the page stutters. Safe to call early, for example when the button is hovered. */
  prepare(content = this.opt.content) {
    this.mount(content); if (this.ready) return this.ready; const ui = this.ui, q = typeof this.opt.quality === 'function' ? this.opt.quality() : this.opt.quality || 'high'; return (this.ready = (async () => {
      try { await styles(); } catch (e) { this.ready = null; throw e; } if (q === 'flat') return this.flatten(); try { this.stage = new Stage(ui.canvas, q); } catch { return this.flatten(); }
      ui.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.stage) this.flatten(); }); // not when dispose() lets go of it on purpose
      this.art = new Artifact(this.stage, { few: innerWidth < 760 || q === 'light', icons: content.rows.map((r) => r.icon) }); for (const _ of this.art.build()) await rest(); await document.fonts.ready; await rest(); this.measure(); await rest(); this.art.update(0.5); await this.stage.compile(); })());
  }
  /** No 3D here (or no longer): the same words in a painted frame. */
  flatten() { this.flat = true; this.ui.dialog.classList.add('is-flat'); if (this.state !== 'closed' && this.state !== 'preparing' && this.state !== 'leaving') { this.runs.clear(); gsap.set(this.ui.dialog, { '--veil': 1, '--seed': 0, '--show': 1 }); score.bare(this.ui); this.go('open'); } }
  /** Dresses the page in one setting after the other and keeps the first whose words fit. If none does, the text scrolls, at a size that is easy to read. */
  fit(lay) {
    const s = this.ui.scroll, all = settings(innerWidth, innerHeight), need = () => { s.style.inset = '0 0 auto'; const v = Math.ceil(s.scrollHeight / this.ss) + 2; s.style.inset = ''; return v; };
    for (const o of all) { const { room } = lay(o), want = need(); if (want <= room) return lay({ ...o, want }); } const o = all[Math.max(0, all.length - 2)]; lay(o); return lay({ ...o, want: need() });
  }
  measure() {
    if (this.flat) return this.paint(); const { ui } = this, d = ui.dialog, w = innerWidth, h = innerHeight; if (!d.open) d.dataset.measuring = ''; d.classList.toggle('is-tall', isTall(w, h)); const pad = getComputedStyle(ui.safe), text = clamp(parseFloat(pad.fontSize) / 16 || 1, 0.75, 2), safe = { top: parseFloat(pad.paddingTop) || 0, bottom: parseFloat(pad.paddingBottom) || 0 }, // text: the reader's own text size, whatever the page does with rem
      ss = this.ss = devicePixelRatio >= 2.5 ? 1 : devicePixelRatio >= 1.5 ? 1.5 : 2, px = (v) => `${Math.round(v * ss)}px`, set = (k, v) => d.style.setProperty(k, v); // the words are laid out larger and shown smaller (ss), which keeps them crisp on a tilted page
    const l = this.fit((o) => {
      const l = layout(w, h, { text, safe, ...o }), f = l.u * l.q; l.button = { w: Math.min(l.page.w - 1.4 * f, (l.tall ? 252 : 318) * l.k), h: Math.max(44, (l.tall ? 50 : l.short ? 55 : 60) * l.k) }; l.plate = { w: (l.tall ? 170 : 236) * l.k, h: (l.tall ? 30 : l.short ? 38 : 42) * l.k }; l.medal = Math.max(l.tall ? 46 : 44, (l.short ? 52 : 58) * l.k); l.corner = l.tall ? { x: l.medal * 0.36, y: 0 } : { x: 2, y: 2 };
      set('--k', l.k * ss); set('--ss', ss); set('--sx', `${l.portal.x * l.u}px`); set('--sy', `${-l.portal.y * l.u}px`); set('--pw', px(l.page.w)); set('--ph', px(l.page.h)); set('--go-w', px(l.button.w)); set('--go-h', px(l.button.h)); set('--go-y', 0.27 * f * ss); set('--plate-y', 0.27 * f * ss); set('--plate-w', px(l.plate.w)); set('--medal', px(l.medal)); set('--mx', px(l.corner.x)); set('--my', px(l.corner.y)); d.classList.toggle('is-short', !!l.short); return l;
    }), f = l.u * l.q; ui.back.style.perspective = ui.fore.style.perspective = `${l.persp}px`;
    l.seats = ui.rows.map((r) => { const s = r.querySelector('.herald-seat'); let x = s.offsetWidth / 2, y = s.offsetHeight / 2; for (let n = s; n && n !== ui.page; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x: x / ss, y: y / ss, r: s.offsetWidth / 2 / ss }; }); l.foot = l.button.h / 2 + 0.1 * f; this.more(); delete d.dataset.measuring;
    this.l = l; if (this.art) { this.stage.size(w, h, l); this.art.fit(l); this.stage.lens.uPage.value.set(this.art.size.w, this.art.size.h); } this.fitted = `${w}x${h}`; return l;
  }
  /** Without 3D: the same composition from two painted pictures, sized from the same text. */
  paint() {
    const { ui } = this, d = ui.dialog, w = innerWidth, h = innerHeight, tall = isTall(w, h), set = (n, v) => d.style.setProperty(n, typeof v === 'number' ? `${Math.round(v)}px` : v); this.ss = 1; d.classList.toggle('is-tall', tall); set('--ss', '1');
    this.fit(({ k = clamp(w / 390, 0.92, 1.25), short = false, want = 1e9 }) => {
      const rim = tall ? clamp(w * 0.05, 16, 40) : (short ? 56 : 66) * k, pw = tall ? Math.min(w - rim * 2 - 6, 560) : Math.min(590 * k, w * 0.5), hero = tall ? Math.min(w * 1.08, h * 0.5) : Math.min((w - pw - rim * 2) * 1.12, h * 0.86), goH = Math.max(44, (tall ? 50 : short ? 55 : 60) * k), top = tall ? hero * 0.66 : 0, room = tall ? h - top - rim - goH * 0.7 - 16 : h - rim * 2 - 28 * k, ph = Math.min(want, room); d.classList.toggle('is-short', short);
      set('--k', `${k}`); set('--pw', pw); set('--rim', rim); set('--ph', ph); set('--hw', hero); set('--cx', tall ? w / 2 : (w + hero * 0.8) / 2 + rim * 0.2); set('--cy', tall ? top + rim + ph / 2 : h / 2); set('--hx', tall ? w / 2 : (w - pw) / 2 - rim * 0.9); set('--hy', tall ? hero * 0.52 : h / 2); set('--go-w', Math.min(pw - rim, (tall ? 252 : 318) * k)); set('--go-h', goH); set('--go-y', `${rim * 0.22}`); set('--plate-y', `${rim * 0.22}`); set('--plate-w', (tall ? 170 : 236) * k); set('--medal', Math.max(44, 52 * k)); set('--mx', tall ? 14 : 2); set('--my', 2); return { room };
    }); this.more(); this.fitted = `${w}x${h}`; return null;
  }
  /** Tells the page whether there is more to read, and lets the small objects follow the text. */
  more() { const s = this.ui.scroll, over = s.scrollHeight - s.clientHeight; if (this.art) this.art.scrolled = s.scrollTop / (this.ss || 1); this.ui.dialog.dataset.more = s.dataset.more = `${over - s.scrollTop > 6 ? 'down' : ''} ${s.scrollTop > 6 ? 'up' : ''}`; if (over > 6) { s.tabIndex = 0; s.setAttribute('role', 'region'); s.setAttribute('aria-label', 'Announcement text'); } else { s.removeAttribute('tabindex'); s.removeAttribute('role'); s.removeAttribute('aria-label'); } this.dirty = true; }

  // ── Opening and closing ───────────────────────────────────────────────────
  async open(content = this.opt.content) {
    if (this.state !== 'closed') return; this.mount(content); const { ui } = this, d = ui.dialog; this.go('preparing'); try { await styles(); } catch (e) { if (this.state === 'preparing') this.go('closed'); throw e; } if (this.off.signal.aborted) throw new Error('The announcement was taken away while it loaded'); if (this.state !== 'preparing') return; this.reset(); this.done = this.next = false; this.emit('onOpen', this); d.showModal(); ui.scroll.scrollTop = 0; ui.title.focus({ preventScroll: true }); const calm = this.still;
    gsap.killTweensOf(d); gsap.set(d, { '--veil': 0, '--seed': 0, '--show': calm ? 0 : 1 }); this.dimmed = gsap.to(d, { '--veil': calm ? 1 : 0.55, '--seed': calm ? 0 : 1, duration: 0.5, ease: 'power1.out' }); // the answer to the click never waits for the 3D
    try { await this.prepare(content); } catch (e) { console.error(e); this.flat = true; d.classList.add('is-flat'); } if (this.state !== 'preparing') return;
    if (this.fitted !== `${innerWidth}x${innerHeight}` || this.flat) this.measure(); this.dimmed.kill(); this.runs.clear(); this.hot = {}; if (this.art) this.art.pose = Object.assign(this.art.pose, REST());
    if (calm || this.flat) { score.bare(ui); gsap.to(d, { '--veil': 1, '--seed': 0, '--show': 1, duration: 0.3 }); this.go('open'); this.dirty = true; this.loop(true); return; }
    const veil = +getComputedStyle(d).getPropertyValue('--veil'), tl = this.score = score.enter(this.art.pose, ui, this.l); if (veil > 0.05) tl.getChildren().slice(0, 1).forEach((c) => { c.vars.startAt && (c.vars.startAt['--veil'] = veil); }); this.rush = this.seen++ ? 1.35 : 1; this.go('entering'); this.play(tl, null); this.loop(true);
  }
  close(why = 'code') {
    if (this.state === 'closed' || this.state === 'leaving') return; const { ui } = this, d = ui.dialog, was = this.state; this.go('leaving'); this.why = why; this.dimmed?.kill();
    if (was === 'preparing' || this.still || this.flat) { gsap.to(d, { '--veil': 0, '--seed': 0, '--show': 0, duration: 0.24, onComplete: () => this.end() }); return; }
    this.runs.clear(); this.score?.kill(); this.rush = 1; this.play(score.leave(this.art.pose, ui, this.l), () => this.end());
  }
  end() { if (this.state === 'closed') return; this.loop(false); this.runs.clear(); this.go('closed'); if (this.ui.dialog.open) this.ui.dialog.close(); this.stage?.sleep(); this.fitted = null; this.emit('onClosed', this.why, this); }
  /** The main button. The host answers with a promise or a value; `false` means nothing happened, an error offers another try. Afterwards the same button leads out. */
  async act() {
    if (this.next) return this.close('done'); if (this.done || this.asking || this.state !== 'open') return; let ok, failed = false; this.asking = true; this.ui.go.setAttribute('aria-busy', 'true'); // one question at a time: a double click never asks twice
    try { ok = await this.emit('onAct', this); } catch (e) { console.error(e); failed = true; } this.asking = false; if (!this.ui) return; const { ui } = this, a = this.content.action, b = ui.go, text = b.querySelector('.herald-go-text'); b.removeAttribute('aria-busy'); this.dirty = true; if (ok === false || !['entering', 'open'].includes(this.state)) return;
    if (failed) { text.textContent = ui.live.textContent = a.failed || 'It did not work. Try again'; return; }
    this.done = true; b.setAttribute('aria-disabled', 'true'); text.textContent = a.done || a.label; ui.live.textContent = a.said || a.done || ''; ui.dialog.classList.add('is-done'); if (this.art && !this.still && !this.flat) this.play(score.celebrate(this.art.pose));
    if (a.next) setTimeout(() => { if (this.state !== 'open' || !this.done) return; this.next = true; gsap.to(text, { opacity: 0, duration: 0.18, onComplete: () => { text.textContent = a.next; b.removeAttribute('aria-disabled'); gsap.to(text, { opacity: 1, duration: 0.25 }); } }); }, 2100);
  }
  reset() { const b = this.ui.go; b.removeAttribute('aria-disabled'); if (this.asking) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); const t = b.querySelector('.herald-go-text'); t.textContent = this.content.action.label; t.style.opacity = ''; this.ui.dialog.classList.remove('is-done'); this.ui.live.textContent = ''; }

  // ── Clock ─────────────────────────────────────────────────────────────────
  play(tl, done) { this.runs.add({ tl, done }); }
  loop(on) { if (on === !!this.ticking) return; this.ticking = on; if (on) { this.last = 0; gsap.ticker.add(this.tick); } else gsap.ticker.remove(this.tick); }
  tick = (time, ms) => { if (document.hidden || this.flat || this.opt.manual) return; const first = !this.last; this.last = time; this.advance(first ? 0.001 : Math.min(ms, 90) / 1000); if (this.opt.mute || (this.still && !this.dirty && !this.moving)) return; this.dirty = false; this.render(); if (this.state !== 'leaving' && this.stage.adapt(ms, this.state === 'entering')) this.dirty = true; };
  render() { this.stage.render(this.state === 'open'); }
  /** Moves the whole announcement forward by dt seconds. Everything that is drawn depends only on this. */
  advance(dt) {
    const { art, stage, l, ui, lean, opt } = this, p = art.pose, calm = this.still, step = dt * (this.state === 'entering' || this.state === 'leaving' ? this.rush : 1); for (const r of [...this.runs]) { const end = r.tl.duration(), at = Math.min(end, r.tl.time() + step); r.tl.time(at); if (r.tl === this.score && this.state === 'entering' && at >= r.tl.labels.ready) { this.rush = 1; this.go('open'); } if (at >= end) { this.runs.delete(r); r.done?.(); if (this.state === 'closed') return; } }
    if (!calm) this.t += dt; const t = calm ? 1.2 : this.t, f = calm ? 0 : p.float, hand = this.pointer; U.uTime.value = t;
    // springs behind every hover: things rise quickly, sink slowly and overshoot a little
    let busy = false; const to = (k, target, stiff = 210, damp = 17) => { const s = this.spring[k] ||= { x: 0, v: 0 }; if (calm) { s.x = target; s.v = 0; return s.x; } s.v += ((target - s.x) * stiff - s.v * damp) * Math.min(dt, 0.03); s.x += s.v * Math.min(dt, 0.03); if (Math.abs(s.v) > 0.002 || Math.abs(target - s.x) > 0.002) busy = true; return s.x; };
    const h = art.hover; h.button = to('button', this.hot.go ? 1 : 0); h.press = to('press', this.pressed === 'go' ? 1 : 0, 520, 30); h.medal = to('medal', this.hot.shut ? 1 : 0); h.turns ||= []; for (let i = 0; i < ui.rows.length; i++) { h.rows[i] = to(`row${i}`, this.hot[`row${i}`] ? 1 : 0); h.turns[i] = to(`turn${i}`, (this.turns?.[i] || 0) * Math.PI * 2, 60, 11); } this.moving = busy;
    // the frame stops drifting while the pointer or the focus is on a control, so nothing slips away as you aim; light, wings and sparks go on
    const aimed = Object.keys(this.hot).some((n) => this.hot[n]), sway = f * (art.drift = calm ? 1 : lerp(art.drift, aimed ? 0 : 1, ease(dt, 4)));
    // the eye leans with the pointer, a little further when something is worth a look; it holds still while a button is down
    if (!this.pressed) { const idle = !hand || hand.type !== 'mouse'; lean.tx = calm ? 0 : idle ? 0.032 * Math.sin(t * 0.43) * sway : hand.nx * 0.078 + (this.hot.go ? -0.012 : 0); lean.ty = calm ? 0 : idle ? 0.018 * Math.sin(t * 0.31 + 1) * sway : hand.ny * 0.052 + (this.hot.go ? -0.012 : this.hot.shut ? 0.012 : 0); const k = ease(dt, 3.4); lean.x += (lean.tx - lean.x) * k; lean.y += (lean.ty - lean.y) * k; this.near = lerp(this.near || 0, aimed ? 0.014 : 0, ease(dt, 3)); }
    stage.aim(lean.x * Math.max(f, 0.35), lean.y * Math.max(f, 0.35), p.zoom + (this.near || 0) + 0.007 * sway * Math.sin(t * 0.36), p.roll); stage.scene.environmentRotation.set(-lean.y * 2.2, lean.x * 3.2 + (calm ? 0 : 0.28 * Math.sin(t * 0.13)), 0);
    // light: a slow pulse, a gleam now and then, and a small lamp in the hand (turned down over the button, so its words stay readable)
    const beat = calm ? 9 : t % 9.6; art.wink = !calm && f > 0.98 && beat > 2 && beat < 4.7 ? beat - 2 : -1; // after each gleam the star throws a few sparks
    U.uPulse.value = p.glow * (1 + f * (0.13 * Math.sin(t * 1.1) + 0.05 * Math.sin(t * 2.7))); U.uSweep.value.set(p.gleam > 0.01 ? p.sweep : lerp(-11, 12, beat / 2.1), p.gleam > 0.01 ? p.gleam : beat < 2.1 ? 0.6 * f : 0); stage.lens.uFlash.value = p.flash; stage.lens.aura(p.aura * (1 + 0.35 * f * Math.sin(t * 0.9))); stage.key.intensity = 1.55 * (1 + 0.07 * f * Math.sin(t * 0.52)); stage.finger.intensity = lerp(stage.finger.intensity, hand && hand.type === 'mouse' && f > 0.2 && !calm ? (this.hot.go ? 1.6 : 6) : 0, ease(dt, 5)); if (hand) { stage.finger.position.set(hand.nx * l.w / 2 / l.u, hand.ny * l.h / 2 / l.u, 3.2); art.setting.hand.set(stage.finger.position.x, stage.finger.position.y, 0); } art.setting.touch = hand && hand.type === 'mouse' && !calm ? 1 : 0; const fly = art.setting.flies?.list[0]; art.setting.startle = lerp(art.setting.startle || 0, fly && hand && Math.hypot(hand.nx * l.w / 2 / l.u - fly.x, hand.ny * l.h / 2 / l.u - fly.y) < 0.9 && !calm ? 1 : 0, ease(dt, 1.6));
    // where the hero looks: at your pointer, or around by itself
    const awake = hand && hand.type === 'mouse' && t - hand.t < 5, n = Math.floor(t / 2.7), wander = [[0, 0.05], [0.85, 0.0], [0, 0], [0.3, -0.7], [0.9, 0.3], [-0.5, 0.2]][(n * 7 + 2) % 6], gx = awake ? clamp((hand.nx * l.w / 2 / l.u - l.ring.x) / 3.4, -1, 1) : wander[0], gy = awake ? clamp((hand.ny * l.h / 2 / l.u - l.ring.y - 0.7) / 2.8, -1, 1) : wander[1], g = ease(dt, 6.5); if (!calm) { this.gaze.x += (gx - this.gaze.x) * g; this.gaze.y += (gy - this.gaze.y) * g; } art.gaze = this.gaze;
    art.update(t, dt); stage.lens.uPageIn.value.copy(art.page.matrixWorld).invert(); const unit = l.u * l.q * this.ss; pin(ui.page, art.page, stage.camera, l.persp, l.dist, unit); pin(ui.front, art.page, stage.camera, l.persp, l.dist, unit, 0.2); opt.onFrame?.(this, dt);
  }

  // ── Listening ─────────────────────────────────────────────────────────────
  listen(ui) {
    const d = ui.dialog, on = (el, type, fn, o) => el.addEventListener(type, fn, o), hot = (el, key) => { on(el, 'pointerenter', (e) => { if (e.pointerType === 'mouse') this.touch(key, true); }); on(el, 'pointerleave', () => this.touch(key, false)); on(el, 'focus', () => { if (el.matches(':focus-visible')) this.touch(key, true); }); on(el, 'blur', () => this.touch(key, false)); };
    on(d, 'cancel', (e) => { e.preventDefault(); this.close('escape'); }); on(d, 'close', () => this.end()); // Esc plays the exit; if the browser insists on closing at once, everything is still put away
    hot(ui.go, 'go'); hot(ui.shut, 'shut'); ui.rows.forEach((r, i) => hot(r.firstChild, `row${i}`)); on(ui.scroll, 'scroll', () => this.more(), { passive: true });
    on(d, 'pointermove', (e) => { this.pointer = { nx: (e.clientX / innerWidth) * 2 - 1, ny: 1 - (e.clientY / innerHeight) * 2, type: e.pointerType, t: this.t }; }, { passive: true }); on(d, 'pointerdown', (e) => { this.pressed = e.target.closest('.herald-go') ? 'go' : 'page'; this.dirty = true; });
    on(d, 'keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (this.state === 'entering' && !['Tab', 'Shift', 'Escape'].includes(e.key)) this.hurry(); }); // the app's own shortcuts sleep while this is open
    on(d, 'click', (e) => { if (e.target.closest('button, a')) return; if (this.state === 'entering') return this.hurry(); if (this.state !== 'open' || ui.page.contains(e.target)) return; const where = this.hit(e.clientX, e.clientY); if (where === 'hero') this.pet(); else if (!where) this.close('outside'); });
  }
  resized() { if (this.state === 'closed') { this.fitted = null; return; } clearTimeout(this.wait); this.wait = setTimeout(() => { if (this.state === 'closed' || (!this.l && !this.flat)) return; if (this.state === 'entering') { this.hurry(40); return this.resized(); } this.measure(); this.dirty = true; }, 120); } // sizes are taken once the words stand still
  touch(key, on) { if (this.hot[key] === on) return; this.hot[key] = on; const i = key.startsWith('row') ? +key.slice(3) : -1; if (on && i >= 0) { this.turns ||= []; this.turns[i] = (this.turns[i] || 0) + 1; } this.dirty = true; }
  /** Skips ahead: the entrance is a pleasure, never a toll. */
  hurry(k = 6) { this.rush = Math.max(this.rush || 1, k); }
  pet() { if (this.art && !this.still && this.runs.size < 2) this.play(score.boop(this.art.pose)); }
  hit(x, y) { const l = this.l; if (!l || this.flat) return null; const X = (x - l.w / 2) / l.u, Y = (l.h / 2 - y) / l.u, a = this.art, dx = X - l.ring.x, dy = Y - l.ring.y; if (Math.abs(X - l.tablet.x) < a.half + 0.2 && Math.abs(Y - l.tablet.y) < a.high + 0.4) return 'frame'; if (dx * dx + dy * dy < 2.2 * 2.2) return 'hero'; return dx * dx + dy * dy < 3.9 * 3.9 ? 'frame' : null; }
  dispose() { this.off.abort(); this.loop(false); const { stage } = this; this.stage = null; stage?.dispose(); this.ui?.dialog.remove(); this.art = this.ui = this.ready = null; this.state = 'closed'; }
}
export const createAnnouncement = (options) => new Announcement(options);
