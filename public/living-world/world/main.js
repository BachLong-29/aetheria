// Boot order: data, then the page, then the world. The page never waits for 3D to become usable.
import { html, world } from './ui/kit.js';
import { createRoot } from 'react-dom/client';
import { App, Space, layoutNow } from './ui/app.js';
import { actions, get, set, subscribe } from './state/store.js';
import { adapter } from './data/adapter.js';

const $ = (id) => document.getElementById(id), reduce = matchMedia('(prefers-reduced-motion: reduce)');

/** Which world this device should get. */
function chooseTier(pref) {
  if (pref === 'flat') return null; const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false }); if (!probe) return null;
  const info = probe.getExtension('WEBGL_debug_renderer_info'), gpu = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''; probe.getExtension('WEBGL_lose_context')?.loseContext();
  if (pref === 'high' || pref === 'light') return pref; if (window.__tier) return window.__tier; if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return null; // no graphics hardware: the flat view is the better product
  if (layoutNow() === 'phone' || matchMedia('(pointer: coarse)').matches) return 'light'; const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8; return cores <= 4 || mem <= 4 ? 'medium' : 'high';
}

let opening = null;
async function openWorld() {
  const tier = chooseTier(get().prefs.detail); world.current?.dispose(); world.current = null; const old = $('world'), canvas = old.cloneNode(false); old.replaceWith(canvas); // a fresh canvas gets a fresh context
  if (!tier) { document.body.dataset.world = 'off'; set({ engine: 'off' }); return; }
  set({ engine: 'loading', loadPct: 0, loadNote: 'Waking the isle' }); document.body.dataset.world = 'loading';
  try {
    const { openWorld: open } = await import('./bridge.js'); // the 3D code is only fetched when it will be used
    const calm = get().prefs.motion === 'calm'; const w = await open({ canvas, labelLayer: $('labels'), panelLayer: $('space'), fxLayer: $('fx'), tier, calm, progress: (loadPct, loadNote) => set({ loadPct, loadNote }) });
    if (get().prefs.detail === 'flat') { w.dispose(); document.body.dataset.world = 'off'; set({ engine: 'off' }); return; }
    world.current = w; w.engine.mute = !!window.__mute; w.engine.onStruggle = () => { if (get().prefs.detail === 'auto' && w.engine.tier.name !== 'light') { actions.setPrefs({ detail: 'light' }); set({ engineAsk: Date.now() }); } };
    w.engine.onLight = (l) => { const s = document.documentElement.style; s.setProperty('--sun', `#${l.sun.getHexString()}`); s.setProperty('--sky', `#${l.mid.getHexString()}`); s.setProperty('--sky-low', `#${l.hor.getHexString()}`); s.setProperty('--from', `${(l.az > 0 ? 1 : -1) * Math.min(1, Math.abs(l.az) / 90)}`); s.setProperty('--lamp', l.lamp.toFixed(2)); };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (world.current !== w) return; document.body.dataset.world = 'off'; set({ engine: 'off' }); });
    let been = false; try { been = !!sessionStorage.getItem('aetheria.arrived'); sessionStorage.setItem('aetheria.arrived', '1'); } catch { /* storage blocked: play the long arrival */ }
    set({ engine: 'on' }); document.body.dataset.world = 'arriving'; await w.arrive(been); document.body.dataset.world = 'on';
  } catch (err) { console.error('The world could not open, showing the flat view instead.', err); document.body.dataset.world = 'off'; set({ engine: 'off' }); }
}

// Inside the app's frame: say when the top bar, which holds the exit button, can be used. The app shows its own until then.
if (window.parent !== window) new MutationObserver((_, seen) => { if (!['on', 'off'].includes(document.body.dataset.world)) return; seen.disconnect(); window.parent.postMessage({ type: 'living-world:ready' }, window.location.origin); }).observe(document.body, { attributes: true, attributeFilter: ['data-world'] });

await actions.boot();
// Later versions of the data: only what really changed is touched, so an unchanged isle stays still.
adapter.onData = (data) => { const s = get(), differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b), patch = {}; for (const k of ['profile', 'projects', 'relics', 'market', 'shop', 'treasury', 'announcement']) if (differs(data[k], s[k])) patch[k] = data[k]; const days = Object.entries(data.days).filter(([k, v]) => differs(v, s.days[k])); if (days.length) patch.days = { ...s.days, ...Object.fromEntries(days) }; const gone = (list, id) => id && list && !list.some((x) => x.id === id); if (gone(patch.projects, s.openProject)) { patch.openProject = null; if (s.place === 'island') patch.place = 'projects'; } if (gone(patch.relics, s.openRelic)) patch.openRelic = null; if (gone(patch.shop, s.openReward)) patch.openReward = null; if (patch.treasury !== undefined && s.openVault) { const [kind, id] = [s.openVault[0], s.openVault.slice(2)]; if (gone(kind === 'w' ? patch.treasury?.wallets || [] : patch.treasury?.budgets || [], id)) patch.openVault = null; } if ((data.hideMoney ?? false) !== !!s.prefs.hideMoney) patch.prefs = { ...s.prefs, hideMoney: data.hideMoney }; if (patch.treasury === null && s.place === 'treasury') patch.place = 'day'; if (Object.keys(patch).length) set(patch); };
subscribe((s, p) => { if (s.day !== p.day) adapter.lookingAt(s.day); if (s.openQuest !== p.openQuest) adapter.opened(s.openQuest); });
adapter.onTicked = actions.ticked;
adapter.onRedeemed = actions.redeemed;
adapter.onDetails = (id, details) => set((s) => ({ details: { ...s.details, [id]: details } }));
if (reduce.matches && !get().prefs.motionChosen) set((s) => ({ prefs: { ...s.prefs, motion: 'calm' } })); // the system setting wins until the person picks one here
reduce.addEventListener('change', () => set((s) => ({ prefs: { ...s.prefs, motion: reduce.matches ? 'calm' : 'full' } })));
createRoot($('app')).render(html`<${App} />`); createRoot($('space')).render(html`<${Space} />`);
const ask = () => { opening = (opening || Promise.resolve()).then(openWorld); }; requestAnimationFrame(() => setTimeout(ask, 0));
subscribe((s, p) => { if (s.engineAsk !== p.engineAsk) ask(); }); setInterval(actions.tick, 15000); addEventListener('resize', () => world.current?.size());
window.aetheria = { store: { get, set, actions }, world };
