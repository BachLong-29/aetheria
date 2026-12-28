import { artProps } from './art.js';
import React from 'react';
import htm from 'htm';
import { get, subscribe } from '../state/store.js';

export const html = htm.bind(React.createElement);
export const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, memo } = React;

/** Read a slice of the store. Re-renders only when that slice changes. */
export const useStore = (pick) => React.useSyncExternalStore(subscribe, () => pick(get()));

/** The world, once it is open. Null in the flat view. */
export const world = { current: null };
export const cx = (...a) => a.filter(Boolean).join(' ');

const stroke = (d, extra) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">${d.map((p, i) => html`<path key=${i} d=${p} />`)}${extra}</svg>`;
const LINES = {
  day: ['M12 3l1.7 4.6L18.3 9.3 13.7 11 12 15.6 10.3 11 5.7 9.3l4.6-1.7z', 'M18.5 14.5l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z', 'M5.5 15.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z'],
  hero: ['M12 12.2a4.4 4.4 0 1 0 0-8.8 4.4 4.4 0 0 0 0 8.8z', 'M4.2 20.6c.7-3.9 3.8-6 7.8-6s7.1 2.1 7.8 6'],
  projects: ['M3 11.5c2.4-1.3 5.6-2 9-2s6.6.7 9 2', 'M3 11.5c.8 4.6 4.3 8.6 9 9 4.7-.4 8.2-4.4 9-9', 'M12 9.5V3.6l4 1.6-4 1.6'],
  shop: ['M5 8h14l-1 12.5H6z', 'M9 8V6.5a3 3 0 0 1 6 0V8'],
  treasury: ['M3 9.5L12 4l9 5.5z', 'M5.5 10v7.5', 'M10 10v7.5', 'M14 10v7.5', 'M18.5 10v7.5', 'M3.5 20h17'],
  eye: ['M2.5 12c2.2-4.2 5.4-6.3 9.5-6.3s7.3 2.1 9.5 6.3c-2.2 4.2-5.4 6.3-9.5 6.3S4.7 16.2 2.5 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'], eyeOff: ['M4 4l16 16', 'M9.5 6c.8-.2 1.6-.3 2.5-.3 4.1 0 7.3 2.1 9.5 6.3-.8 1.5-1.7 2.7-2.8 3.7', 'M6.3 7.7C4.8 8.7 3.5 10.1 2.5 12c2.2 4.2 5.4 6.3 9.5 6.3 1.5 0 2.9-.3 4.2-.9'],
  relics: ['M4 17.5L3 7.5l5 3.8L12 4.5l4 6.8 5-3.8-1 10z', 'M4.5 20.5h15'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20.5 20.5L16 16'], more: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  plus: ['M12 5v14', 'M5 12h14'], check: ['M5 12.5l4.6 4.5L19 7.5'], up: ['M5.5 14.5L12 8l6.5 6.5'], down: ['M5.5 9.5L12 16l6.5-6.5'],
  focus: ['M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 8v4.2l2.8 1.8'], trash: ['M5 7h14', 'M9.5 7V4.5h5V7', 'M7 7l.8 12.5h8.4L17 7'], tomorrow: ['M4 12h14', 'M13 6.5L18.5 12 13 17.5'], undo: ['M8 6L4 10l4 4', 'M4 10h10a5.5 5.5 0 0 1 0 11h-3'], camera: ['M4 8h3.5L9 5.5h6L16.5 8H20v11H4z', 'M12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z'], sun: ['M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z', 'M12 2.5v2', 'M12 19.5v2', 'M2.5 12h2', 'M19.5 12h2', 'M5.3 5.3l1.4 1.4', 'M17.3 17.3l1.4 1.4', 'M5.3 18.7l1.4-1.4', 'M17.3 6.7l1.4-1.4'], lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'], link: ['M14 5h5v5', 'M19 5l-8 8', 'M17 14v5H5V7h5'], reset: ['M4.5 12a7.5 7.5 0 1 0 2.4-5.5', 'M4 4.5v4h4'],
};
// The app's own artwork (public/icons, same names as its icon registry), painted in the text colour or the one given.
const APP_ICONS = { close: 'GiZeusSword', left: 'ArrowLeft', right: 'ArrowRight', streak: 'GiSmallFire', coins: 'GiTwoCoins', gems: 'GiCutDiamond' };
const appIcon = (name, color = 'currentColor') => html`<span className="app-icon" aria-hidden="true" ...${artProps({ src: `/icons/${APP_ICONS[name]}.svg`, mask: true, color })} />`;
// Not in the registry: solid shapes, to sit beside the artwork above.
const SOLID = { pause: 'M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z', play: 'M7 4l13 8-13 8z' };
export const Icon = memo(({ name }) => (name === 'bell' ? html`<span className="art bell" aria-hidden="true">🔔</span>` : APP_ICONS[name] ? appIcon(name) : SOLID[name] ? html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d=${SOLID[name]} /></svg>` : stroke(LINES[name] || LINES.day)));

// Filled marks for the header counters.
export const Mark = ({ name }) => ({
  streak: appIcon('streak', '#d9731a'),
  coins: appIcon('coins', '#b9820f'),
  gems: appIcon('gems', '#0f8a93'),
  shields: html`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#0f8a93" d="M12 2.8l7.5 2.7c.4 7-1.9 12.4-7.5 15.7C6.4 17.9 4.1 12.5 4.5 5.5z" /><path fill="#8fe0df" d="M12 5.4l5 1.8c.2 4.8-1.4 8.5-5 11z" /></svg>`,
}[name]);

// Quest pictures. Same ids as the 3D emblems in engine/emblems.js.
const PICS = {
  scroll: ['#fdf3d6', html`<path d="M7 7h13v14H7z" fill="#fff8e6" stroke="#b98a2e" strokeWidth="1.4" /><rect x="4.5" y="5" width="18" height="3.6" rx="1.8" fill="#e8c56a" stroke="#9a6d14" /><rect x="4.5" y="19.4" width="18" height="3.6" rx="1.8" fill="#e8c56a" stroke="#9a6d14" /><path d="M10 12h8M10 15h6" stroke="#b98a2e" strokeWidth="1.5" strokeLinecap="round" />`],
  bubbles: ['#fde7f0', html`<circle cx="12.5" cy="15" r="7" fill="#f3a6c8" /><circle cx="20" cy="9.5" r="4" fill="#cdbcf2" /><circle cx="20.5" cy="19.5" r="2.8" fill="#ffd0e0" /><path d="M8.6 12.7a4.6 4.6 0 0 1 2.9-2.3" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" fill="none" />`],
  ball: ['#c9f5dc', html`<circle cx="14" cy="14" r="9.2" fill="#fff" stroke="#2b2748" strokeWidth="1.3" /><path d="M14 9.6l4.2 3-1.6 5h-5.2l-1.6-5z" fill="#2b2748" /><path d="M14 9.6V5M18.2 12.6l4.4-1.3M16.6 17.6l2.6 3.9M11.4 17.6l-2.6 3.9M9.8 12.6l-4.4-1.3" stroke="#2b2748" strokeWidth="1.3" />`],
  memo: ['#ece6fb', html`<path d="M6 4.5h12.5L22 8v15.5H6z" fill="#fff" stroke="#8a78c8" strokeWidth="1.3" /><path d="M9.5 11h8M9.5 14.5h6M9.5 18h4" stroke="#b9a4ee" strokeWidth="1.5" strokeLinecap="round" /><path d="M23.5 12.5l-7.7 7.7-.9 3.2 3.2-.9 7.7-7.7z" fill="#f2b04a" stroke="#a8641c" strokeWidth="1" />`],
  trophy: ['#fdf0cf', html`<path d="M9 5h10v6.5a5 5 0 0 1-10 0z" fill="#f0b93a" stroke="#9a6d14" strokeWidth="1.2" /><path d="M9 7H5.5c0 3.6 1.3 5.2 4 5.5M19 7h3.5c0 3.6-1.3 5.2-4 5.5" fill="none" stroke="#9a6d14" strokeWidth="1.4" /><path d="M14 16.5v3M10 22.5h8l-1-3h-6z" fill="#d99e1c" stroke="#9a6d14" strokeWidth="1.2" />`],
  bell: ['#f7dbe5', html`<path d="M14 5c-4.3 0-6 3.3-6 7 0 4-1.5 5.5-2.5 7h17c-1-1.5-2.5-3-2.5-7 0-3.7-1.7-7-6-7z" fill="#f0b93a" stroke="#9a6d14" strokeWidth="1.2" /><circle cx="14" cy="21.5" r="2" fill="#c98f16" /><path d="M8.2 15.5h11.6" stroke="#c94f82" strokeWidth="1.8" />`],
  screen: ['#e4dbfa', html`<rect x="4" y="6" width="20" height="14" rx="2.6" fill="#7f66c4" /><rect x="6" y="8" width="16" height="10" rx="1.4" fill="#efe8ff" /><path d="M12.2 10.3v5.4l4.8-2.7z" fill="#c94f82" /><path d="M10 23h8" stroke="#7f66c4" strokeWidth="1.8" strokeLinecap="round" />`],
  book: ['#ece6fb', html`<path d="M14 8c-2-1.7-5-2.2-9-2v14.5c4-.2 7 .3 9 2z" fill="#fff" stroke="#6d4fc2" strokeWidth="1.3" /><path d="M14 8c2-1.7 5-2.2 9-2v14.5c-4-.2-7 .3-9 2z" fill="#d8c6ff" stroke="#6d4fc2" strokeWidth="1.3" />`],
  code: ['#e6e2f8', html`<rect x="4" y="5.5" width="20" height="17" rx="2.6" fill="#3a3462" /><path d="M11 11l-3 3 3 3M17 11l3 3-3 3" fill="none" stroke="#8fe0df" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />`],
  music: ['#d7f1f2', html`<path d="M11 19.5V8l10-2v11.5" fill="none" stroke="#0f717d" strokeWidth="1.8" /><circle cx="8.7" cy="19.7" r="2.9" fill="#31b7c7" /><circle cx="18.7" cy="17.7" r="2.9" fill="#31b7c7" />`],
  dumbbell: ['#dcf4e7', html`<path d="M10 14h8" stroke="#19805b" strokeWidth="2.4" /><rect x="6.5" y="8.5" width="3.6" height="11" rx="1.5" fill="#4ecd95" /><rect x="17.9" y="8.5" width="3.6" height="11" rx="1.5" fill="#4ecd95" /><rect x="3.9" y="11" width="2.4" height="6" rx="1.1" fill="#19805b" /><rect x="21.7" y="11" width="2.4" height="6" rx="1.1" fill="#19805b" />`],
  heart: ['#fbdfe9', html`<path d="M14 22.5C8 18 5 15 5 11.2A4.8 4.8 0 0 1 14 9a4.8 4.8 0 0 1 9 2.2C23 15 20 18 14 22.5z" fill="#dd6f99" />`],
  star: ['#fdf0cf', html`<path d="M14 4.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L4.5 11.4l6.6-.9z" fill="#f0b93a" stroke="#9a6d14" strokeWidth="1.1" strokeLinejoin="round" />`],
};
export const PIC_IDS = ['star', 'scroll', 'memo', 'book', 'code', 'dumbbell', 'music', 'heart', 'bubbles', 'ball', 'screen', 'trophy'];
export const PIC_NAMES = { star: 'Star', scroll: 'Scroll', memo: 'Memo', book: 'Book', code: 'Code', dumbbell: 'Training', music: 'Music', heart: 'Heart', bubbles: 'Cleaning', ball: 'Football', screen: 'Watch', trophy: 'Trophy', bell: 'Bell' };
export const Pic = memo(({ id, art: own }) => { if (own) return html`<span className="pic" style=${{ background: '#fffaf0' }} aria-hidden="true"><span className="art" ...${artProps(own)}>${own.src ? !own.mask && html`<img src=${own.src} alt="" />` : own.text}</span></span>`; const [bg, art] = PICS[id] || PICS.star; return html`<span className="pic" style=${{ background: bg }} aria-hidden="true"><svg viewBox="0 0 28 28">${art}</svg></span>`; });

export const Glyph = ({ land }) => ({
  dawn: html`<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10 3.5a6.5 6.5 0 0 0 0 13z" fill="currentColor" /></svg>`,
  deep: html`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l3 3-3 3-3-3zM10 11.5l3 3-3 3-3-3zM2.5 10l3-3 3 3-3 3zM11.5 10l3-3 3 3-3 3z" fill="currentColor" /></svg>`,
  afternoon: html`<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="10" cy="10" r="1.9" fill="currentColor" /></svg>`,
  twilight: html`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.5 3.2A7 7 0 1 0 16.8 13 6 6 0 0 1 13.5 3.2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>`,
}[land]);

/** Native modal dialog with light dismiss, including browsers without closedby. */
export function Modal({ open, onClose, label, className, children }) {
  const ref = useRef(null);
  useEffect(() => { const n = ref.current; if (open && !n.open) { n.showModal(); n.querySelector('[data-focus]')?.focus(); } if (!open && n.open) n.close(); }, [open]);
  useEffect(() => { const n = ref.current; if ('closedBy' in HTMLDialogElement.prototype) return undefined; const click = (e) => { if (e.target !== n) return; const r = n.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) n.close(); }; n.addEventListener('click', click); return () => n.removeEventListener('click', click); }, []);
  return html`<dialog ref=${ref} className=${cx('modal', className)} aria-label=${label} closedby="any" onClose=${onClose}>${open ? children : null}</dialog>`;
}
/** Keeps the row with data-id=id inside its scroll box. Used by every list that has something selected. */
export function useFollow(box, id, extra) {
  useEffect(() => { if (!id) return undefined; const t = setTimeout(() => { const n = box.current, el = n?.querySelector(`[data-id="${id}"]`); if (!el || n.scrollHeight <= n.clientHeight + 4) return; const r = el.getBoundingClientRect(), b = n.getBoundingClientRect(), how = document.documentElement.dataset.motion === 'calm' ? 'auto' : 'smooth', top = 40; if (r.top < b.top + top || r.height > b.height - top - 12) n.scrollBy({ top: r.top - b.top - top - 4, behavior: how }); else if (r.bottom > b.bottom - 12) n.scrollBy({ top: r.bottom - b.bottom + 16, behavior: how }); }, 440); return () => clearTimeout(t); }, [id, extra]);
}
export const Bar = ({ pct, tone, label }) => html`<span className="bar" role="img" aria-label=${label}><i style=${{ width: `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%`, background: tone }} /></span>`;
export function usePress() { // a little physical weight under the finger
  return { onPointerDown: (e) => e.currentTarget.classList.add('pressed'), onPointerUp: (e) => e.currentTarget.classList.remove('pressed'), onPointerLeave: (e) => e.currentTarget.classList.remove('pressed'), onPointerCancel: (e) => e.currentTarget.classList.remove('pressed') };
}
