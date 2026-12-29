// Page composition. Three layouts share the same parts:
//   space  - tablets float in the world (desktop, 3D on)
//   phone  - the world above, one sheet below, thumb navigation
//   flat   - no 3D: an ordinary, complete dashboard
import { adapter } from '../data/adapter.js';
import { html, useStore, useState, useEffect, useLayoutEffect, useRef, Icon, cx, world } from './kit.js';
import { actions, get, set } from '../state/store.js';
import { greeting, dayKey } from '../state/clock.js';
import { Header, PlaceTitle, Dock, Dial, Stops } from './chrome.js';
import { Ledger } from './ledger.js';
import { HeroTablet, ProjectsTablet, RelicsTablet, ShopTablet, Horizon } from './places.js';
import { TreasuryTablet } from './treasury.js';
import { Dialogs, Focus, Moment, Toasts } from './dialogs.js';

export const layoutNow = () => (innerWidth < 760 || (innerWidth < 1024 && innerHeight > innerWidth * 1.15) ? 'phone' : 'wide');
const useLayout = () => { const [l, set] = useState(layoutNow), [w, setW] = useState(() => [innerWidth, innerHeight]); useEffect(() => { const f = () => { set(layoutNow()); setW([innerWidth, innerHeight]); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return [l, w]; };
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
/** Is there room for the project list on the left without crowding the title? Measured in text units, so zoom and short windows count too. */
const isUltra = (w) => w / rem() >= 116;

/** A tablet with a real position in the world. */
function Tablet({ id, places, side = 1, yaw = 9, label, className, children }) {
  const ref = useRef(null), on = useStore((s) => s.engine) === 'on';
  useLayoutEffect(() => { const w = world.current; if (!on || !w) return undefined; return w.panels.add(id, ref.current, { places, side, yaw, margin: () => { const r = rem(); return { x: r * (side < 0 ? 2.7 : 2), top: r * (side < 0 ? 5.7 : 5) }; } }); }, [on]);
  return html`<section ref=${ref} className=${cx('tablet', `tablet-${id}`, className)} aria-label=${label}><div className="tablet-in">${children}</div></section>`;
}

/** Phone: one sheet with three heights. Lowered, the day shows only its handle (and a quest while it is open); a tap anywhere on it raises it all the way. */
const STOPS = ['peek', 'half', 'full'];
function Sheet() {
  const place = useStore((s) => s.place), on = useStore((s) => s.engine) === 'on', focus = useStore((s) => !!s.focus), stop = useStore((s) => s.sheet), open = useStore((s) => (s.days[s.day]?.some((q) => q.id === s.openQuest) ? s.openQuest : null)), ref = useRef(null), st = useRef(null), at = place === 'island' ? 'projects' : place;
  const room = (s) => { const r = rem(), H = innerHeight, n = ref.current; if (s === 'full') return H - r * 4.6; if (s === 'half') return Math.min(H * 0.64, r * 37); if (at !== 'day') return r * 18; let h = parseFloat(getComputedStyle(n).paddingBottom) + (open ? r * 0.2 : 0); for (const q of ['.grip', ...(open ? ['.tablet-head', '.peek-in'] : [])]) h += n.querySelector(q)?.offsetHeight || 0; return Math.min(h, H * 0.62); };
  const fit = (h = room(stop)) => { const n = ref.current, r = rem(), w = world.current, dial = at === 'day' && stop === 'peek' && !st.current && !get().openQuest; n.style.height = `${h}px`; document.documentElement.style.setProperty('--sheet', `${h}px`); if (!w) return; w.setInsets(focus ? { left: 0, right: 0, top: r, bottom: r * 21 } : { left: 0, right: 0, top: r * 6.2, bottom: Math.min(innerHeight * 0.68, h + (dial ? r * 2.6 : -r * 0.4)) }); w.engine.paused = stop === 'full' && !st.current && !focus; };
  const move = (to) => { if (to === stop) fit(); else { set({ sheet: to }); actions.setPrefs({ sheets: { ...get().prefs.sheets, [at]: to } }); } };
  useLayoutEffect(() => { set({ sheet: get().prefs.sheets?.[at] || 'peek' }); }, [at]);
  useLayoutEffect(() => { fit(); const f = () => fit(), o = new ResizeObserver(() => { if (!st.current) fit(); }), inner = ref.current.querySelector('.peek-in'); if (inner) o.observe(inner); addEventListener('resize', f); return () => { removeEventListener('resize', f); o.disconnect(); }; }, [stop, at, on, focus, open]);
  const down = (e) => { st.current = { y: e.clientY, h: ref.current.offsetHeight, v: 0, last: e.clientY, t: performance.now(), moved: false }; e.currentTarget.setPointerCapture(e.pointerId); ref.current.classList.add('dragging'); };
  const drag = (e) => { const s = st.current; if (!s) return; if (Math.abs(e.clientY - s.y) > 4) s.moved = true; const now = performance.now(); s.v = s.v * 0.5 + ((s.last - e.clientY) / Math.max(1, now - s.t)) * 0.5; s.last = e.clientY; s.t = now; fit(Math.min(room('full'), Math.max(rem() * 7.4, s.h - (e.clientY - s.y)))); };
  const up = () => { const s = st.current; if (!s) return; st.current = null; ref.current.classList.remove('dragging'); const h = ref.current.offsetHeight, i = STOPS.reduce((a, b, k) => (Math.abs(room(b) - h) < Math.abs(room(STOPS[a]) - h) ? k : a), 0); move(!s.moved ? (stop === 'full' ? 'peek' : 'full') : Math.abs(s.v) > 0.45 ? STOPS[Math.max(0, Math.min(2, i + (s.v > 0 ? 1 : -1)))] : STOPS[i]); };
  const Body = { day: Ledger, hero: HeroTablet, projects: ProjectsTablet, relics: RelicsTablet, shop: ShopTablet, treasury: TreasuryTablet }[at], key = (e) => { const i = STOPS.indexOf(stop); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); move(STOPS[Math.max(0, Math.min(2, i + (e.key === 'ArrowUp' ? 1 : -1)))]); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); move(stop === 'full' ? 'peek' : 'full'); } };
  return html`<section ref=${ref} className="sheet" data-stop=${stop} onClick=${(e) => { if (on && stop === 'peek' && !e.target.closest('button, a, input, select, textarea, label, .detail') && !String(getSelection())) move('full'); }} aria-label=${at === 'day' ? 'Your day' : at}><button className="grip" aria-label=${stop === 'full' ? 'Lower the list and show the isle' : 'Raise the list'} onPointerDown=${down} onPointerMove=${drag} onPointerUp=${up} onPointerCancel=${up} onKeyDown=${key}><i /></button><div className="sheet-in" key=${at} inert=${on && at === 'day' && stop === 'peek' && !open ? '' : undefined} onFocus=${(e) => { if (stop === 'peek' && e.target.matches(':focus-visible') && e.target.closest('.week, .lands, .tablet-scroll')) move('half'); }}><${Body} sheet=${true} /></div></section>`;
}
/** Phone: the dial sits on the edge of the lowered sheet, under the thumb. */
function ThumbDial() {
  const place = useStore((s) => s.place), stop = useStore((s) => s.sheet), open = useStore((s) => !!s.openQuest); if (place !== 'day' || stop !== 'peek') return null;
  if (open) return html`<div className="console thumb"><button className="chip back" onClick=${() => actions.openQuest(null)}><${Icon} name="left" />Step back</button></div>`;
  return html`<div className="console thumb"><${Dial} mobile=${true} /></div>`;
}
/** Phone: the way back to this moment, under the header's tools, clear of the isle and the dial's hints. */
function BackToNow() {
  const away = useStore((s) => s.place === 'day' && s.sheet === 'peek' && !s.openQuest && !s.focus && !s.moment && !(s.live && s.day === dayKey())), p = useStore((s) => s.profile), ref = useRef(null);
  useLayoutEffect(() => { const n = ref.current, c = document.querySelector('.counters'); if (n && c) n.classList.toggle('low', c.getBoundingClientRect().right + 6 > innerWidth - rem() - n.offsetWidth); }); // long numbers take the row: go one lower
  return away && p && html`<button ref=${ref} className="chip back sky-back" aria-label="Back to now" onClick=${() => world.current?.now()}><${Icon} name="sun" /><span><i>Back to </i>now</span></button>`;
}

function Loader() {
  const engine = useStore((s) => s.engine), pct = useStore((s) => s.loadPct), note = useStore((s) => s.loadNote), p = useStore((s) => s.profile), w = useStore((s) => s.wisdom), [slow, setSlow] = useState(false); useEffect(() => { const t = setTimeout(() => setSlow(true), 7000); return () => clearTimeout(t); }, []);
  return html`<div className=${cx('loader', engine !== 'loading' && 'gone')} role="status" aria-hidden=${engine !== 'loading'}><div><p className="loader-hi">${greeting()}, ${p?.firstName}</p><p className="loader-w">${w?.text}</p><span className="loader-bar"><i style=${{ transform: `scaleX(${Math.max(0.03, pct)})` }} /></span><small>${note}</small>${slow && engine === 'loading' && html`<button className="btn" onClick=${() => actions.setPrefs({ detail: 'flat' })}>Open without 3D</button>`}</div></div>`;
}

export function App() {
  const ready = useStore((s) => s.ready), engine = useStore((s) => s.engine), place = useStore((s) => s.place), focus = useStore((s) => !!s.focus), moment = useStore((s) => !!s.moment), calm = useStore((s) => s.prefs.motion === 'calm'), [layout, [w, h]] = useLayout(), on = engine === 'on', space = on && layout === 'wide', ultra = space && isUltra(w);
  useEffect(() => { document.documentElement.dataset.motion = calm ? 'calm' : 'full'; }, [calm]);
  useEffect(() => { if (!space) return; const r = rem(), side = focus ? 0 : r * 29; world.current?.setInsets({ left: focus ? 0 : place === 'day' ? r * (ultra ? 12 : 7) : place === 'projects' ? r * 3 : 0, right: side, top: r * (focus ? 0 : place === 'hero' ? 4 : 3), bottom: r * (focus ? 17 : 5.4) }); }, [space, ultra, focus, place, w, h]);
  useEffect(() => { // keys: the same turn / approach / step back as the pointer
    const key = (e) => { const t = e.target, typing = t.closest?.('input,textarea,select,[contenteditable],dialog'); if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); actions.dialog(get().dialog === 'search' ? null : 'search'); return; } if (adapter.live && !t.closest?.('input,textarea') && (e.metaKey || e.ctrlKey) && e.shiftKey && ['q', 'e'].includes(e.key.toLowerCase())) { e.preventDefault(); actions.dialog(null); adapter.shortcut(e.key.toLowerCase()); return; } if (typing || e.metaKey || e.ctrlKey || e.altKey || get().dialog) return; const k = e.key.toLowerCase(), go = { 1: 'day', 2: 'hero', 3: 'projects', 4: 'relics', 5: 'shop', ...(get().treasury && { 6: 'treasury' }) }[k];
      if (go) actions.go(go); else if (k === 'n') { e.preventDefault(); actions.dialog('add'); } else if (k === '/') { e.preventDefault(); actions.dialog('search'); } else if (k === 't') { actions.go('day', { openQuest: null }); world.current?.now(); } else if (k === 'escape') { const s = get(); if (s.moment) return; if (s.focus) actions.endFocus(false); else if (s.openQuest) actions.openQuest(null); else if (s.place === 'island') actions.openProject(null); else if (s.place === 'treasury' && s.openVault) actions.openVault(null); else if (s.place !== 'day') actions.go('day'); } else if ((k === 'arrowleft' || k === 'arrowright') && !t.closest?.('[role=region],.lands')) { e.preventDefault(); world.current?.nudge(k === 'arrowright' ? 1 : -1); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  const rich = useStore((s) => !!s.treasury); if (!ready) return null; const mode = layout === 'phone' ? 'phone' : on ? 'space' : 'flat', is = (...p) => p.includes(place);
  return html`<div className=${cx('app', `app-${mode}`, engine === 'loading' && 'booting', focus && 'focusing', ultra && 'has-horizon', moment && 'in-moment', rich && 'has-treasury')} data-place=${place}>
    <${Header} mobile=${layout === 'phone'} />
    <main>
      ${mode === 'space' && html`<${PlaceTitle} /><div className="console">${is('day') ? html`<${Dial} />` : html`<${Stops} />`}</div>`}
      ${mode === 'flat' && engine !== 'loading' && html`<div className="flat"><${Tablet} id="hero" places=${[]} label="Profile"><${HeroTablet} /></${Tablet}><${Tablet} id="day" places=${[]} label="Schedule"><${Ledger} /></${Tablet}><div className="flat-side"><${Tablet} id="projects" places=${[]} label="Projects"><${ProjectsTablet} /></${Tablet}><${Tablet} id="relics" places=${[]} label="Achievements"><${RelicsTablet} /></${Tablet}><${Tablet} id="shop" places=${[]} label="Market"><${ShopTablet} /></${Tablet}>${rich && html`<${Tablet} id="treasury" places=${[]} label="Treasury"><${TreasuryTablet} /></${Tablet}>`}</div></div>`}
      ${mode === 'phone' && engine !== 'loading' && html`<${Sheet} />${on && html`<${ThumbDial} /><${BackToNow} />`}`}
    </main>
    ${mode !== 'flat' && html`<${Dock} mobile=${layout === 'phone'} />`}
    <${Focus} /><${Moment} /><${Toasts} /><${Dialogs} /><${Loader} />
  </div>`;
}
/** Tablets render into their own layer so the 3D perspective applies to them and nothing else. */
export function Space() {
  const ready = useStore((s) => s.ready), on = useStore((s) => s.engine) === 'on', [layout, [w]] = useLayout(); if (!ready || !on || layout !== 'wide') return null;
  return html`<${Tablet} id="day" places=${['day', 'quest', 'intro']} label="Schedule"><${Ledger} /></${Tablet}><${Tablet} id="hero" places=${['hero']} label="Profile"><${HeroTablet} /></${Tablet}><${Tablet} id="projects" places=${['projects', 'island']} label="Projects"><${ProjectsTablet} /></${Tablet}><${Tablet} id="relics" places=${['relics']} label="Achievements"><${RelicsTablet} /></${Tablet}><${Tablet} id="shop" places=${['shop']} label="Market"><${ShopTablet} /></${Tablet}><${Tablet} id="treasury" places=${['treasury', 'vault']} label="Treasury"><${TreasuryTablet} /></${Tablet}>${isUltra(w) && html`<${Tablet} id="horizon" side=${-1} yaw=${11} places=${['day', 'quest', 'intro']} label="Projects at a glance"><${Horizon} /></${Tablet}>`}`;
}
