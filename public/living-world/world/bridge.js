// The bridge between the app and the world. The store says what is true; this file makes the isle agree with it,
// and turns touches on the isle into store actions.
import { adapter } from './data/adapter.js';
import { artNode, portraitSrc } from './ui/art.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { Engine } from './engine/Engine.js';
import { Labels, facing } from './engine/labels.js';
import { RARITY_TONE } from './engine/bazaar.js';
import { bindInput } from './engine/input.js';
import { Panels } from './motion/panels.js';
import { intro, travel, levelUp, rewardOrbs } from './motion/sequences.js';
import { TONES } from './engine/palette.js';
import { angleOf, hourAt, clamp, clockHour, ringHour, nowHours, toHHMM, toHours, landOf, dayKey, weekOf, NIGHT, addDays } from './state/clock.js';
import { nextQuest, isOverdue, events, quests, pctOf, byTime } from './state/rules.js';
import { get, subscribe, onMoment, actions, clearedThisWeek, set } from './state/store.js';

export async function openWorld({ canvas, labelLayer, panelLayer, fxLayer, tier, calm, progress }) {
  const engine = new Engine({ canvas, tier, calm }), d = engine.director, labels = new Labels(labelLayer), panels = new Panels(d, panelLayer), V = new THREE.Vector3();
  let insets = { left: 0, right: 0, top: 0, bottom: 0 }, busy = false, over = 0, overAt = 0, quiet = 0, hovering = null, hourEars = new Set(), gateEars = new Set(), islandStep = 0, ending = false, wheelAt = 0, wheelFree = false;
  d.beforeGo = () => panels.leave();
  const size = () => { const r = canvas.parentElement.getBoundingClientRect(); engine.setSize(Math.max(2, Math.round(r.width)), Math.max(2, Math.round(r.height))); }; size();
  await engine.build({ relics: get().relics, projects: get().projects, shop: get().shop }, progress);

  // ── State → world ───────────────────────────────────────────────────────
  const list = () => (get().days[get().day] || []).slice().sort(byTime);
  const marks = () => { const s = get(), items = list(), n = nextQuest(items), isToday = s.day === dayKey(); engine.shrines.mark({ next: isToday || s.day > dayKey() ? n?.id : null, over: items.filter((q) => isOverdue(q)).map((q) => q.id) }); };
  const tagQuests = () => { const s = get(), items = list(), ids = new Set(), next = nextQuest(items); for (const q of items) { const id = `q:${q.id}`; ids.add(id); const land = landOf(toHours(q.time)).id, state = q.kind === 'event' ? 'event' : q.done ? 'done' : isOverdue(q) ? 'over' : q.id === next?.id && s.day >= dayKey() ? 'next' : ''; labels.set(id, { kind: 'quest', mod: `${land} ${state}`, key: `${q.time}|${q.title}|${state}|${JSON.stringify(q.art)}`, stack: true, first: q.id === next?.id, build: (n, el) => { n.append(q.art ? artNode(q.art) : el('i'), el('b', '', q.time), el('span', '', q.title)); }, where: (out) => engine.shrines.top(q.id, out), show: () => { if (d.place === 'quest') return q.id === engine.focusQuest ? 0 : 0; if (d.place !== 'day' || busy) return 0; const spot = engine.shrines.live.get(q.id); return spot ? (d.portrait ? facing(spot.a, d.now.a, 0.4, 0.58) : facing(spot.a, d.now.a, 0.72, 1.12)) * clamp(spot.born.v, 0, 1) : 0; }, onClick: () => actions.openQuest(q.id), onHover: (on) => actions.hoverQuest(on ? q.id : null) }); } labels.keep('q:', ids); };
  const tagIsles = () => { for (const p of get().projects) { const it = engine.isles.byId(p.id), pct = pctOf(p); labels.set(`p:${p.id}`, { kind: 'isle', key: `${p.name}|${p.done}|${p.total}`, build: (n, el) => { n.style.setProperty('--tone', p.tone); const bar = el('u'); bar.style.setProperty('--pct', `${pct}%`); n.append(el('span', '', p.name), el('b', '', p.total ? `${pct}%` : 'Not started'), bar); }, where: (out) => engine.isles.label(it, out), show: () => (d.place === 'projects' ? 1 : d.place === 'day' && !d.portrait && !busy ? (1 - it.sink) * 0.92 * (it.sink < 0.3 ? 1 : 0) : 0), scale: () => (d.place === 'projects' ? 1 : 0.86), onClick: () => actions.openProject(p.id) }); } labels.keep('p:', new Set(get().projects.map((p) => `p:${p.id}`))); };
  const tagShop = () => { const list = get().shop || [], ids = new Set(); for (const it of engine.bazaar.items) { const r = list.find((x) => x.id === it.id); if (!r) continue; const id = `r:${r.id}`, price = [r.coins && `${r.coins.toLocaleString('en-US')} coins`, r.gems && `${r.gems} gems`].filter(Boolean).join(' + ') || 'No price'; ids.add(id); labels.set(id, { kind: 'you', stack: true, key: `${r.name}|${price}|${r.lock}`, build: (n, el) => { n.append(el('span', '', r.name), el('b', '', r.lock === 'soldOut' ? 'Sold out' : price)); }, where: (out) => engine.bazaar.top(it, out), show: () => (d.place === 'shop' && !d.flying ? facing(it.a, d.now.a, 0.55, 0.9) : 0), onClick: () => actions.openReward(r.id) }); } labels.keep('r:', ids); };
  const tagHero = () => { const p = get().profile, s = engine.hero.spots, turned = (v) => (out) => out.copy(v).applyAxisAngle(THREE.Object3D.DEFAULT_UP, engine.hero.facing()), close = () => (d.place === 'hero' && !d.flying ? 1 : 0);
    labels.set('h:name', { kind: 'you', key: `${p.name}|${p.level}`, build: (n, el) => n.append(el('span', '', p.name), el('b', '', `Level ${p.level}`)), where: (out) => out.set(0, 8.2, 0), show: () => (d.place === 'day' && !busy && hovering?.type === 'hero' ? 1 : 0), onClick: () => actions.go('hero') });
    labels.set('h:relics', { kind: 'you', mod: 'quiet', key: `${get().relics.filter((r) => r.earned).length}`, build: (n, el) => n.append(el('span', '', 'Relics'), el('b', '', `${get().relics.filter((r) => r.earned).length} of ${get().relics.length}`)), where: (out) => out.set(0, 11.2, 0), show: () => (d.place === 'day' && !busy && hovering?.type === 'crown' ? 1 : 0), onClick: () => actions.go('relics') });
    for (const st of p.stats) labels.set(`h:${st.key}`, { kind: 'stat', stack: true, key: `${st.key}${st.value}`, build: (n, el) => n.append(el('span', '', st.key), el('b', '', String(st.value))), where: turned(s.stats[st.key]), show: close });
    for (const [k, v, t] of [['coins', p.coins.toLocaleString('en-US'), 'coins'], ['gems', String(p.gems), 'gems'], ['streak', String(p.streak), 'day streak'], ['shields', String(p.shields), 'shields']]) labels.set(`h:${k}`, { kind: 'stat', stack: true, mod: k, key: v, build: (n, el) => n.append(el('b', '', v), el('span', '', t)), where: turned(s[k]), show: close }); };
  labels.set('w:now', { kind: 'now', key: 'now', build: (n, el) => n.append(el('b', '', toHHMM(nowHours())), el('span', '', 'Now')), where: (out) => { const a = angleOf(ringHour(nowHours())); return out.set(Math.sin(a) * 12.9, 0.62, Math.cos(a) * 12.9); }, show: () => (d.place === 'day' && !busy && get().day === dayKey() && !(d.portrait && d.stage.h < 190) ? facing(angleOf(ringHour(nowHours())), d.now.a, 0.75, 1.05) : 0), onClick: () => api.now() });
  labels.set('w:gate', { kind: 'gate', key: 'gate', build: (n, el) => n.append(el('span', '', 'Midnight Gate'), el('b', '', 'Tomorrow')), where: (out) => out.copy(engine.lands.gate.position).setY(engine.lands.gate.position.y + 5.2), show: () => (d.place === 'day' && !busy ? facing(engine.lands.gateAngle, d.now.a, 0.85, 1.15) : 0), onClick: () => actions.stepDay(1) });
  const hero = (animate) => { const p = get().profile, h = engine.hero; if (!animate) h.setLevel(p.level); h.setExp(p.exp / p.expNext, animate); h.setStats(p.stats, p.statMax); h.setCoins(p.coins, animate); h.setGems(p.gems); h.setStreak(p.streak, p.shields); tagHero(); };
  const portrait = () => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => engine.hero.setPortrait(im); im.src = portraitSrc(get().profile); };
  const lanterns = (from) => { const s = get(); engine.fx.setLanterns(clearedThisWeek(s.days, weekOf(dayKey())), from); };
  const clockwork = () => { const h = nowHours(), isToday = get().day === dayKey(); engine.hero.setNow(ringHour(h)); if (!engine.skipIntro) engine.isle.setLived(isToday ? Math.max(6, h) : get().day < dayKey() ? 24.1 : 5.9); const now = labels.map.get('w:now'); if (now) now.n.querySelector('b').textContent = toHHMM(h); if (get().live && !busy && !engine.skipIntro && isToday) engine.want = ringHour(h); marks(); tagQuests(); };
  const syncDay = (o) => { engine.shrines.sync(list(), o); engine.fx.setEvents(events(list())); marks(); tagQuests(); engine.touchShadows(1.6); };
  hero(false); portrait(); engine.crown.set(get().relics); engine.isles.set(get().projects, false); tagIsles(); tagShop(); engine.shrines.setCalm(true); syncDay(); engine.shrines.setCalm(calm); lanterns(); clockwork();

  // ── Where to stand ──────────────────────────────────────────────────────
  const landingHour = (day) => { if (day === dayKey()) return ringHour(nowHours()); const n = nextQuest(get().days[day] || []); return n ? clamp(toHours(n.time), 6.6, 23.6) : 9; };
  const stand = () => { const s = get(); if (s.focus) return 'focus'; if (s.place === 'day') return s.openQuest && engine.shrines.live.has(s.openQuest) ? 'quest' : 'day'; return s.place; };
  const relicSpin = (id) => { if (!engine.crown.items.length) return; const i = Math.max(0, engine.crown.items.findIndex((x) => x.id === id)), want = d.turn - engine.crown.angle(i); engine.spinWant = engine.spin + ((((want - engine.spin + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI; engine.crown.pick(i); };
  const move = () => { const s = get(), to = stand(); engine.shrines.select(s.openQuest); if (to === 'quest' || to === 'focus') { engine.focusQuest = s.focus?.id || s.openQuest; const spot = engine.shrines.live.get(engine.focusQuest); if (spot) { engine.want = spot.h; actions.setLive(false); } } if (to === 'island') engine.focusIsland = s.openProject; if (to === 'shop' && d.place !== 'shop') aim(s.openReward); const same = to === d.place && to !== 'quest' && to !== 'island'; const key = `${to}:${to === 'quest' ? s.openQuest : to === 'island' ? s.openProject : ''}`; if (same || key === move.key) { move.key = key; return; } move.key = key; d.go(to).then(() => engine.touchShadows(0.2)); if (to === 'relics') relicSpin(s.openRelic || s.relics.find((r) => r.earned)?.id); };
  const aim = (id) => { d.shopA = engine.bazaar.angle(id); engine.bazaar.select(id); };
  const goods = (a, b) => { const what = (l) => (l || []).map((x) => `${x.id}:${x.rarity}:${x.icon}:${JSON.stringify(x.art)}:${Boolean(x.lock)}`).join(); return what(a) !== what(b); };
  const hush = (v) => gsap.to(engine.scene.userData, { hush: v, duration: calm ? 0 : 1.6, ease: 'sine.inOut' });
  engine.scene.userData.hush = 0;
  const differ = (a, b) => { const what = (l) => l.map((x) => `${x.id}:${x.shape}:${x.tone}`).join(); return what(a) !== what(b); }; // other things, not just their progress
  const off = subscribe((s, p) => {
    if (s.day !== p.day) { const dir = s.day > p.day ? 1 : -1, land = over ? (dir > 0 ? 7.1 : 22.6) : landingHour(s.day); over = 0; gateEars.forEach((f) => f(0, 0)); actions.setLive(s.day === dayKey() && !quiet.gate); if (engine.calm) { engine.hour = engine.want = land; syncDay({ travel: true }); clockwork(); } else { busy = true; engine.shrines.sync([], { travel: true }); travel(engine, dir, land, () => { syncDay({ travel: true }); clockwork(); }).then(() => { busy = false; tagQuests(); }); } }
    else if (s.days !== p.days) { syncDay(); if (get().openQuest && move.key?.startsWith('quest')) { const q = engine.shrines.live.get(get().openQuest); if (q) setTimeout(() => { engine.want = q.h; }, 60); } }
    if (s.projects !== p.projects) { if (differ(s.projects, p.projects)) engine.rebuildIsles(s.projects); engine.isles.set(s.projects, !engine.calm); tagIsles(); engine.touchShadows(1.8); }
    if (s.relics !== p.relics && !ending) { if (differ(s.relics, p.relics)) { engine.rebuildCrown(s.relics); if (s.place === 'relics') relicSpin(s.openRelic); } else if (adapter.live || !s.relics.some((r, i) => r.earned && !p.relics[i]?.earned)) engine.crown.set(s.relics); tagHero(); }
    if (s.shop !== p.shop) { if (goods(s.shop?.slice(0, 7), p.shop?.slice(0, 7))) { engine.rebuildBazaar(s.shop); engine.bazaar.select(s.openReward); engine.touchShadows(1.4); } tagShop(); }
    if (s.openReward !== p.openReward) aim(s.openReward);
    if (s.profile !== p.profile) { hero(!engine.calm); if (s.profile.portrait !== p.profile.portrait) portrait(); if (s.profile.level < p.profile.level) engine.hero.setLevel(s.profile.level); }
    if (s.place !== p.place || s.openQuest !== p.openQuest || s.openProject !== p.openProject || s.focus !== p.focus) { if (!s.focus !== !p.focus) { hush(s.focus ? 1 : 0); engine.shrines.only(s.focus?.id || null); engine.touchShadows(1.4); } move(); }
    if (s.openRelic !== p.openRelic && s.place === 'relics' && s.openRelic) relicSpin(s.openRelic);
    if (s.hoverQuest !== p.hoverQuest) engine.shrines.hover(s.hoverQuest);
    if (s.prefs.motion !== p.prefs.motion) setCalm(s.prefs.motion === 'calm');
    if (s.minute !== p.minute) clockwork();
  });
  const setCalm = (v) => { engine.calm = d.calm = v; engine.shrines.setCalm(v); };
  const offMoment = onMoment((m) => {
    if (m.type === 'clear') { const at = engine.shrines.heart(m.id, new THREE.Vector3()), land = engine.shrines.live.get(m.id)?.land || 'twilight'; if (!at) { lanterns(); return; } if (!engine.calm) { engine.fx.burst(at, [TONES[land].main, TONES[land].soft, '#ffe08a', '#ffffff']); const p = at.clone().project(engine.camera), r = canvas.getBoundingClientRect(); if (m.reward) rewardOrbs(fxLayer, { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (-p.y * 0.5 + 0.5) * r.height }, { exp: document.querySelector('[data-reward=exp]'), coins: document.querySelector('[data-reward=coins]') }, engine.calm); } lanterns(at.setY(at.y + 0.8)); engine.touchShadows(2.6); }
    if (m.type === 'reopen') lanterns();
    if (m.type === 'redeem') { const at = engine.bazaar.heart(m.id, new THREE.Vector3()); if (at && !engine.calm) { engine.fx.burst(at, [RARITY_TONE[m.rarity] || '#f2b93c', '#ffe08a', '#ffffff'], 1.4); engine.touchShadows(1); } }
    if (m.type === 'level') levelUp(engine, m.level);
    if (m.type === 'project' && m.built && !engine.calm) { const it = engine.isles.byId(m.id); setTimeout(() => { engine.isles.label(it, V); engine.fx.burst(V, [get().projects.find((p) => p.id === m.id).tone, '#ffe08a', '#ffffff'], 2); }, 1500); }
    if (m.type === 'relic') reveal(m.id);
  });
  const reveal = async (id) => { const r = get().relics.find((x) => x.id === id); if (engine.calm) { engine.crown.set(get().relics); set({ moment: { type: 'relic', id } }); return; } ending = true; await new Promise((f) => setTimeout(f, 2100)); actions.openRelic(id); await new Promise((f) => setTimeout(f, 2300)); await engine.crown.unlock(id, (p) => { engine.fx.burst(p, ['#ffe08a', '#ffffff', '#f2b93c', '#ffd0e0'], 0.9); set({ moment: { type: 'relic', id } }); }); ending = false; engine.crown.set(get().relics); return r; };

  // ── Touch → world ───────────────────────────────────────────────────────
  const touched = () => { quiet = 0; engine.idle = 0; engine.skipIntro?.(); };
  const GATE = 1.6; // hours you keep turning past midnight before the gate takes you
  const learned = () => { if (!get().prefs.turned) actions.setPrefs({ turned: true }); }; // the hint has done its job
  const turnDay = (dh, how) => { actions.setLive(false); learned(); if (get().openQuest) actions.openQuest(null); const w = engine.want + dh, lo = 6, hi = 24;
    if (engine.want > hi + 0.4 && over === 0 && dh < 0) { engine.want = Math.min(hi, w); return; } // stepping back from the gate at night
    if ((w > hi && dh > 0) || (w < lo && dh < 0)) { if (how === 'wheel' && !wheelFree) { engine.want = clamp(w, lo, hi); return; } over += dh; overAt = performance.now(); const k = clamp(Math.abs(over) / GATE, 0, 1); engine.want = over > 0 ? hi + 1.15 * (1 - Math.exp(-over / 0.8)) : lo - 1.15 * (1 - Math.exp(over / 0.8)); engine.lands.veil.material.uniforms.uCharge.value = k; gateEars.forEach((f) => f(k, Math.sign(over))); if (k >= 1 && !busy) actions.stepDay(Math.sign(over)); return; }
    over = 0; engine.want = clamp(w, lo, hi); };
  const turn = (k, how) => { touched(); if (busy) return; if (how === 'wheel') { const t = performance.now(); if (t - wheelAt > 240) wheelFree = engine.want > 23.9 || engine.want < 6.1; wheelAt = t; } // a long scroll stops at midnight; only a new one opens the gate
    if (d.place === 'day' || d.place === 'quest') turnDay(k * (how === 'wheel' ? 8 : d.hoursAcross), how); else if (d.place === 'projects') d.turn += k * 1.9; else if (d.place === 'relics') engine.spinWant -= k * 3.2; else if (d.place === 'shop') slide(k * 1.4); else if (d.place === 'island') { islandStep += k; if (Math.abs(islandStep) > 0.13) { api.step(Math.sign(islandStep)); islandStep = 0; } } if (how === 'wheel' && d.place === 'relics') { clearTimeout(turn.t); turn.t = setTimeout(settleRelic, 180); } };
  const settleRelic = () => { const n = engine.crown.items.length; if (!n) return; const i = ((Math.round((d.turn - engine.spinWant) / (6.2832 / n)) % n) + n) % n; actions.openRelic(engine.crown.items[i].id); relicSpin(engine.crown.items[i].id); };
  const slide = (by) => { const [lo, hi] = engine.bazaar.ends(); d.shopA = clamp(d.shopA + by, lo, hi); };
  const fling = (v) => { islandStep = 0; if (d.place === 'day' && !over) { let h = clamp(engine.want + v * d.hoursAcross * 9, 6, 24); const near = list().map((q) => engine.shrines.live.get(q.id)?.h).filter((x) => x && Math.abs(x - h) < 0.34).sort((a, b) => Math.abs(a - h) - Math.abs(b - h))[0]; if (near) h = near; engine.want = h; } else if (d.place === 'projects') gsap.to(d, { turn: d.turn + v * 11, duration: 0.9, ease: 'power3.out' }); else if (d.place === 'relics') { engine.spinWant -= v * 9; settleRelic(); } else if (d.place === 'shop') slide(v * 4); };
  const unbind = bindInput(engine, { turn, fling, touch: touched, layer: labelLayer, press: (n) => labels.press(n),
    pick: (h) => { if (busy) return; if (!h) { if (get().openQuest) actions.openQuest(null); else if (d.place === 'island') actions.openProject(null); return; } ({ quest: () => actions.openQuest(h.id === get().openQuest ? null : h.id), project: () => actions.openProject(h.id), relic: () => actions.openRelic(h.id), airship: () => actions.dialog('events'), reward: () => actions.openReward(h.id), hero: () => actions.go('hero'), crown: () => actions.go('relics'), gate: () => actions.stepDay(1) })[h.type]?.(); },
    hover: (h) => { hovering = h; actions.hoverQuest(h?.type === 'quest' ? h.id : null); } });

  // ── Every frame ─────────────────────────────────────────────────────────
  let lastRing = -1; const live = engine.after;
  live.push((dt) => {
    const place = d.place; d.stage.tx = (insets.left - insets.right) / 2; d.stage.ty = (insets.top - insets.bottom) / 2; d.stage.th = engine.h - insets.top - insets.bottom; panels.update(dt, engine.camera); if (engine.time - (api.seen || 0) > 0.4) { api.seen = engine.time; const r = document.querySelector('.title')?.getBoundingClientRect(); insets.avoid = r && r.width ? { l: r.left, r: Math.min(r.right, r.left + [...document.querySelectorAll('.title > *')].reduce((m, n) => Math.max(m, n.getBoundingClientRect().right - r.left), 0)), t: r.top, b: r.bottom } : null; } if (place === 'day') { V.set(0, 6.9, 0).project(engine.camera); const x = (V.x * 0.5 + 0.5) * engine.w, y = (-V.y * 0.5 + 0.5) * engine.h, r = engine.h * 0.075; insets.keep = { l: x - r, r: x + r, t: y - r, b: y + r }; } else insets.keep = null; labels.update(dt, engine.camera, d.size, insets, !!engine.skipIntro && d.k < 0.9);
    const u = engine.hushU || (engine.hushU = engine.uniforms); u.uHush.value = engine.scene.userData.hush; if (engine.focusQuest && engine.shrines.live.has(engine.focusQuest)) u.uFocus.value.copy(engine.shrines.live.get(engine.focusQuest).g.position);
    if (over && !busy && performance.now() - overAt > 520) { over *= Math.exp(-dt * 6); if (Math.abs(over) < 0.05) { over = 0; engine.want = engine.want > 20 ? 24 : 6; } else engine.want = over > 0 ? 24 + 1.15 * (1 - Math.exp(-over / 0.8)) : 6 - 1.15 * (1 - Math.exp(over / 0.8)); const k = clamp(Math.abs(over) / GATE, 0, 1); engine.lands.veil.material.uniforms.uCharge.value = k; gateEars.forEach((f) => f(k, Math.sign(over))); }
    if (Math.abs(engine.hour - lastRing) > 0.002) { lastRing = engine.hour; const c = clockHour(engine.hour); hourEars.forEach((f) => f(engine.hour, c)); if (get().place === 'day' && !engine.skipIntro) actions.setLand(landOf(c < 6 ? 23.9 : c).id); }
    quiet += dt; if (quiet > 90 && !get().live && get().place === 'day' && !get().openQuest && !get().dialog && !get().focus && get().day === dayKey()) api.now(); // left alone, the isle drifts back to now
  });

  const api = {
    engine, panels, size,
    setInsets: (i) => { insets = { ...insets, ...i }; },
    onHour: (f) => { hourEars.add(f); f(engine.hour, clockHour(engine.hour)); return () => hourEars.delete(f); },
    onGate: (f) => { gateEars.add(f); return () => gateEars.delete(f); },
    lookAt: (clock, o = {}) => { touched(); if (busy) return; learned(); if (!o.keep && get().openQuest) actions.openQuest(null); actions.setLive(false); engine.want = clamp(clock, 6, 24); },
    now: () => { quiet = 0; if (get().day !== dayKey()) { actions.selectDay(dayKey()); return; } if (get().openQuest) actions.openQuest(null); actions.setLive(true); engine.want = ringHour(nowHours()); },
    nudge: (n) => { touched(); if (d.place === 'day' || d.place === 'quest') turnDay(n * 0.5); else api.step(n); },
    step: (n) => { const s = get(); if (s.place === 'shop') { const list = s.shop || [], m = list.length; if (!m) return; const i = list.findIndex((x) => x.id === s.openReward); actions.openReward(list[(Math.max(i, i < 0 && n < 0 ? 0 : i) + n + m) % m].id); return; } if (!(s.place === 'relics' ? s.relics : s.projects).length) return; if (s.place === 'relics') { const i = engine.crown.items.findIndex((x) => x.id === (s.openRelic || s.relics[0].id)), m = engine.crown.items.length; actions.openRelic(engine.crown.items[(i + n + m) % m].id); } else if (s.place === 'island' || s.place === 'projects') { const i = s.projects.findIndex((p) => p.id === s.openProject), m = s.projects.length; actions.openProject(s.projects[(Math.max(i, i < 0 && n < 0 ? 0 : i) + n + m) % m].id); } },
    async arrive(short) { if (engine.calm) { engine.hour = engine.want = ringHour(nowHours()); await d.go('day', { instant: true }); clockwork(); engine.start(); return; } const now = ringHour(nowHours()), lived = (h) => { engine.isle.setLived(Math.max(6, Math.min(h, now))); engine.hero.setNow(Math.max(6, h)); }; engine.start(); await intro(engine, now, { short, onHour: lived }); move.key = 'day:'; clockwork(); move(); },
    dispose: () => { off(); offMoment(); unbind(); panels.dispose(); engine.dispose(); labelLayer.replaceChildren(); },
  };
  return api;
}
export { NIGHT, hourAt, quests, addDays };
