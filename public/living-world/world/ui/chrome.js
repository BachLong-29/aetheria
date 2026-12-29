// Header, place title, navigation and the dial of the day.
import { NewsButton } from './news.js';
import { html, useStore, useState, useEffect, useRef, memo, Icon, Mark, Glyph, cx, world, usePress } from './kit.js';
import { actions, get, set } from '../state/store.js';
import { greeting, LANDS, landById, landOf, fmtMins, dayKey, toHours, toHHMM, nowHours, clamp, fromKey } from '../state/clock.js';
import { nextQuest, quests, events, isOverdue, pctOf, daySummary, money, spentPct, budgetState, vaultOf } from '../state/rules.js';
import { until, dayName } from './ledger.js';
import { Detail } from './detail.js';

export { portraitSrc } from './art.js';
import { portraitSrc } from './art.js';
import { adapter } from '../data/adapter.js';
const n0 = (v) => v.toLocaleString('en-US');

export function Avatar({ onClick }) {
  const p = useStore((s) => s.profile);
  return html`<button className="avatar" data-reward="exp" style=${{ '--pct': `${(p.exp / p.expNext) * 100}%` }} aria-label=${`Level ${p.level}, ${n0(p.exp)} of ${n0(p.expNext)} EXP. Open your hero`} onClick=${onClick || (() => actions.go('hero'))}><img src=${portraitSrc(p)} alt="" /><b>${p.level}</b></button>`;
}
export const Counters = memo(() => { const p = useStore((s) => s.profile); return html`<ul className="counters" aria-label="Your resources">
  <li><${Mark} name="streak" /><b>${p.streak}</b><span>day streak</span></li><li data-reward="coins"><${Mark} name="coins" /><b>${n0(p.coins)}</b><span className="sr">coins</span></li><li><${Mark} name="gems" /><b>${p.gems}</b><span className="sr">gems</span></li><li><${Mark} name="shields" /><b>${p.shields}</b><span className="sr">shields</span></li></ul>`; });

const useNotes = () => { const items = useStore((s) => s.days[dayKey()]) || []; useStore((s) => s.minute); return events(items).filter((e) => toHours(e.time) + e.mins / 60 > nowHours()).length + quests(items).filter((q) => isOverdue(q)).length; };
export function Header({ mobile }) {
  const p = useStore((s) => s.profile), m = useStore((s) => s.market), motion = useStore((s) => s.prefs.motion), engine = useStore((s) => s.engine), notes = useNotes(); useStore((s) => s.minute);
  const date = new Date().toLocaleDateString('en-US', mobile ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'long', month: 'long', day: 'numeric' });
  return html`<header className="top">
    <${Avatar} /><div className="hello"><small>${date}</small><strong>${greeting()}${mobile ? '' : `, ${p.firstName}`}</strong></div><${Counters} />
    <div className="top-right">
      ${!mobile && m && html`<p className="market" title=${adapter.live ? undefined : 'Sample price, not live'}><span>${m.label}</span><b className="buy"><small>Buy</small>${m.buy}</b><b className="sell"><small>Sell</small>${m.sell}</b></p>`}
      <${NewsButton} mobile=${mobile} />
      <button className="pill search" onClick=${() => actions.dialog('search')} aria-label="Search and fly to anything"><${Icon} name="search" />${!mobile && html`<span>Search</span><kbd>⌘K</kbd>`}</button>
      <button className="pill round" onClick=${() => actions.dialog('events')} aria-label=${`Events and reminders, ${notes} waiting`}><${Icon} name="bell" />${notes > 0 && html`<em>${notes}</em>`}</button>
      ${!mobile && engine === 'on' && html`<button className="pill round" onClick=${() => actions.setPrefs({ motion: motion === 'calm' ? 'full' : 'calm', motionChosen: true })} aria-label=${motion === 'calm' ? 'Let the world move' : 'Hold the world still'} title=${motion === 'calm' ? 'Let the world move' : 'Hold the world still'}><${Icon} name=${motion === 'calm' ? 'play' : 'pause'} /></button>`}
      ${!mobile && html`<button className="pill round" onClick=${() => actions.dialog('more')} aria-label="More"><${Icon} name="more" /></button>`}
      ${window.parent !== window && html`<button className="pill round" onClick=${() => window.parent.postMessage({ type: 'living-world:exit' }, window.location.origin)} aria-label="Leave Living mode"><${Icon} name="close" /></button>`}
    </div></header>`;
}

/** Large lettering on the sky that names the place you are looking at. */
const Letters = ({ text }) => { let n = 0; return html`<span className="letters" key=${text} aria-hidden="true">${text.split(/\s+/).map((w, k) => html`<span key=${k}>${[...w].map((c) => html`<i key=${n} style=${{ '--i': n++ }}>${c}</i>`)}</span>`).flatMap((x, k) => (k ? [' ', x] : [x]))}</span>`; };
export function PlaceTitle() {
  const place = useStore((s) => s.place), land = useStore((s) => s.land), live = useStore((s) => s.live), day = useStore((s) => s.day), items0 = useStore((s) => s.days[s.day]), items = items0 || [], projects = useStore((s) => s.projects), relics = useStore((s) => s.relics), pid = useStore((s) => s.openProject), rid = useStore((s) => s.openRelic), shop = useStore((s) => s.shop), wid = useStore((s) => s.openReward), t = useStore((s) => s.treasury), vid = useStore((s) => s.openVault), hide = useStore((s) => !!s.prefs.hideMoney), p = useStore((s) => s.profile), qid = useStore((s) => s.openQuest), clock = useRef(null); useStore((s) => s.minute);
  useEffect(() => { const w = world.current; if (!w || place !== 'day') return undefined; return w.onHour((ring, c) => { if (clock.current) clock.current.textContent = toHHMM(get().live && get().day === dayKey() ? nowHours() : c); }); }, [place]);
  const next = nextQuest(items), isToday = day === dayKey(), sum = daySummary(items), open = place === 'day' && qid && items.find((x) => x.id === qid); let title, sub, extra;
  if (place === 'day' && adapter.live && !items0) { title = dayName(day); sub = html`<span>Loading this day…</span>`; }
  else if (open) { const l = landById(landOf(toHours(open.time)).id); title = open.title; sub = html`<b>${open.time}</b><span>${fmtMins(open.mins)} in ${l.label}</span>`; extra = html`<p className="next-up"><small>${open.kind === 'event' ? 'Event' : open.done ? 'Cleared' : isOverdue(open) ? 'Overdue' : isToday ? `Starts ${until(open)}` : dayName(day)}</small></p>`; }
  else if (place === 'day') { const l = landById(land); title = l.label; sub = html`<b ref=${clock}>${toHHMM(nowHours())}</b><span>${l.place}</span>`; extra = isToday ? (next ? html`<p className="next-up"><small>${until(next) === 'now' ? 'On now' : `Next ${until(next)}`}</small><button onClick=${() => actions.openQuest(next.id)}>${next.title}</button></p>` : html`<p className="next-up"><small>All clear</small><strong>${sum.total ? 'Every quest today is done' : 'Nothing planned today'}</strong></p>`) : html`<p className="next-up"><small>${fromKey(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</small><strong>${sum.total ? `${sum.done} of ${sum.total} cleared` : 'Nothing planned'}</strong></p>`; }
  else if (place === 'hero') { title = 'Hero'; sub = html`<b>Level ${p.level}</b><span>The centre of the isle</span>`; extra = html`<p className="next-up"><small>To level ${p.level + 1}</small><strong>${n0(p.expNext - p.exp)} EXP</strong></p>`; }
  else if (place === 'projects') { const d = projects.filter((x) => pctOf(x) === 100).length; title = 'Projects'; sub = html`<b>${d} of ${projects.length}</b><span>islands complete</span>`; extra = html`<p className="next-up"><small>Built part is solid</small><strong>Blueprint is what is left</strong></p>`; }
  else if (place === 'island') { const x = projects.find((y) => y.id === pid) || projects[0], left = x.total - x.done; title = x.name; sub = html`<b>${pctOf(x)}%</b><span>${x.total ? `${x.done} of ${x.total} tasks` : 'No tasks yet'}</span>`; extra = html`<p className="next-up"><small>${x.total ? (left ? 'To finish the build' : 'Complete') : 'Not started'}</small><strong>${x.total ? (left ? `${left} ${left === 1 ? 'task' : 'tasks'} to go` : 'Nothing left to build') : 'Add a task to break ground'}</strong></p>`; }
  else if (place === 'shop') { const r = shop?.find((x) => x.id === wid), can = (shop || []).filter((x) => !x.lock).length; title = 'Market'; sub = html`<b>${n0(p.coins)}</b><span>coins</span><b>${p.gems}</b><span>gems</span>`; extra = html`<p className="next-up"><small>${r ? r.name : 'Floating stalls'}</small><strong>${shop === null ? 'Could not be loaded' : r ? (r.lock ? 'Locked' : 'Ready to redeem') : `${can} within reach`}</strong></p>`; }
  else if (place === 'treasury' && t) { const x = vaultOf(t, vid), jar = vid?.[0] === 'b', out = t.budgets.filter((b) => budgetState(b) === 'over').length, near = t.budgets.filter((b) => budgetState(b) === 'near').length; title = x ? x.name : 'Treasury'; sub = !x ? html`<b>${t.wallets.length}</b><span>${t.wallets.length === 1 ? 'wallet' : 'wallets'}</span><b>${t.budgets.length}</b><span>${t.budgets.length === 1 ? 'budget' : 'budgets'}</span>` : jar ? html`<b>${spentPct(x)}%</b><span>of the budget spent</span>` : html`<b>${money(x.balance, x.currency, hide)}</b>`; extra = html`<p className="next-up"><small>${x ? (jar ? 'Budget' : 'Wallet') : 'Budgets'}</small><strong>${x ? (jar ? { fine: 'Within the limit', near: 'Close to the limit', over: 'Over the limit' }[budgetState(x)] : 'More coins, more money') : out ? `${out} over the limit` : near ? `${near} close to the limit` : t.budgets.length ? 'All within the limit' : t.missing?.includes('budgets') ? 'Could not be loaded' : 'None this month'}</strong></p>`; }
  else { const r = relics.find((x) => x.id === rid), got = relics.filter((x) => x.earned).length; title = r ? r.name : 'Relics'; sub = html`<b>${got} of ${relics.length}</b><span>relics earned</span>`; extra = r && html`<p className="next-up"><small>${r.earned ? 'Earned' : 'Asleep in glass'}</small><strong>${r.earned ? 'It is yours' : r.rule || 'Not earned yet'}</strong></p>`; }
  return html`<section className="title" data-land=${place === 'day' ? land : 'deep'} data-long=${title.length > 10 || undefined}><h1><span className="sr">${place === 'day' ? `${dayName(day)}, ${title}` : title}</span><${Letters} text=${title} /></h1><p className="title-sub">${sub}</p>${extra}${place === 'day' && !(live && isToday) && html`<button className="chip back" onClick=${() => (open ? actions.openQuest(null) : world.current?.now())}><${Icon} name=${open ? 'left' : 'sun'} />${open ? 'Step back' : 'Back to now'}</button>`}${(place === 'island') && html`<button className="chip back" onClick=${() => actions.go('projects')}><${Icon} name="left" />All islands</button>`}${open && html`<${Detail} key=${open.id} id=${open.id} />`}</section>`;
}

const PLACES = [['day', 'Day'], ['hero', 'Hero'], ['projects', 'Projects'], ['relics', 'Relics'], ['shop', 'Market'], ['treasury', 'Treasury']];
export function Dock({ mobile }) {
  const rich = useStore((s) => !!s.treasury), place = useStore((s) => s.place), at = place === 'island' ? 'projects' : place, press = usePress(), bar = useRef(null);
  useEffect(() => { if (mobile || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined; const n = bar.current, mv = (e) => { for (const b of n.querySelectorAll('button')) { const r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), k = Math.max(0, 1 - Math.hypot(dx, dy) / 90); b.style.setProperty('--mx', `${dx * k * 0.16}px`); b.style.setProperty('--my', `${dy * k * 0.16}px`); } }, off = () => n.querySelectorAll('button').forEach((b) => { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); }); n.addEventListener('pointermove', mv); n.addEventListener('pointerleave', off); return () => { n.removeEventListener('pointermove', mv); n.removeEventListener('pointerleave', off); }; }, [mobile]);
  return html`<nav className="dock" ref=${bar} aria-label="Places">${PLACES.filter(([id]) => id !== 'treasury' || rich).map(([id, label], i) => html`<button key=${id} className=${at === id ? 'on' : ''} aria-current=${at === id ? 'page' : undefined} title=${mobile ? undefined : `${label} (${i + 1})`} onClick=${() => { if (id === 'day' && place === 'day') { world.current?.now(); return; } actions.go(id); }} ...${press}><span className="tile"><${Icon} name=${id} /></span><small>${label}</small></button>`)}${mobile && html`<button onClick=${() => actions.dialog('more')} ...${press}><span className="tile"><${Icon} name="more" /></span><small>More</small></button>`}</nav>`;
}

// ── The dial: one arc for the whole day, over a native range input ──────────
const X = (h) => ((h - 6) / 18) * 1000, Y = (h) => { const u = (h - 15) / 9; return 34 + u * u * 20; };
const arc = (a, b, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const h = a + ((b - a) * i) / n; return `${i ? 'L' : 'M'}${X(h).toFixed(1)} ${Y(h).toFixed(1)}`; }).join('');
/** Heights go through --s (how flat the arc is) and --gap (label to arc), so the phone can have a smaller one. */
const down = (y) => `calc(${(y / 16).toFixed(3)}rem * var(--s, 1))`;
export function Dial({ mobile }) {
  const fresh = useStore((s) => !s.prefs.turned), items = useStore((s) => s.days[s.day]) || [], day = useStore((s) => s.day), land = useStore((s) => s.land), hover = useStore((s) => s.hoverQuest), input = useRef(null), bead = useRef(null), text = useRef(null), hint = useRef(null); useStore((s) => s.minute);
  const now = nowHours(), isToday = day === dayKey(), lived = isToday ? Math.max(6, now) : day < dayKey() ? 24 : 6;
  useEffect(() => { const w = world.current; if (!w) return undefined; const off = w.onHour((ring, clock) => { const h = clamp(ring, 6, 24); if (bead.current) { bead.current.style.transform = `translate(${X(h) / 10}cqw, ${down(Y(h))})`; bead.current.style.setProperty('--at', `${X(h) / 10}cqw`); } if (text.current) text.current.textContent = toHHMM(clock); if (input.current && document.activeElement !== input.current) { input.current.value = h; const say = toHHMM(clock); if (input.current.getAttribute('aria-valuetext') !== say) input.current.setAttribute('aria-valuetext', say); } }); const off2 = w.onGate((k, dir) => { const n = hint.current; if (!n) return; n.style.opacity = k > 0.03 ? 1 : 0; n.style.setProperty('--k', k); n.dataset.side = dir > 0 ? 'r' : 'l'; n.firstChild.textContent = dir > 0 ? 'Keep turning for tomorrow' : 'Keep turning for yesterday'; }); return () => { off(); off2(); }; }, []);
  return html`<div className="dial" data-land=${land}>
    <svg viewBox="0 0 1000 78" preserveAspectRatio="none" aria-hidden="true">${LANDS.map((l) => html`<path key=${l.id} d=${arc(l.from + 0.06, l.to - 0.06)} className=${`seg ${l.id}`} vectorEffect="non-scaling-stroke" />`)}<path d=${arc(6, Math.max(6.01, lived))} className="lived" vectorEffect="non-scaling-stroke" /></svg>
    ${LANDS.map((l) => html`<span key=${l.id} className=${cx('dial-land', land === l.id && 'on')} data-land=${l.id} style=${{ left: `${(X(l.from) + X(l.to)) / 20}cqw`, top: `calc(${down(Y((l.from + l.to) / 2))} - var(--gap, 1.5625rem))` }}>${l.label}</span>`)}
    ${items.map((q) => { const h = clamp(toHours(q.time), 6.1, 23.9); return html`<i key=${q.id} className=${cx('pip', q.kind === 'event' && 'event', q.done && 'done', hover === q.id && 'lit')} style=${{ left: `${X(h) / 10}cqw`, top: down(Y(h)) }} />`; })}
    ${isToday && now >= 6 && html`<span className="sunmark" style=${{ left: `${X(now) / 10}cqw`, top: down(Y(now)) }}><${Icon} name="sun" /></span>`}
    <span className="bead" ref=${bead}><b ref=${text}>15:00</b></span>
    ${fresh && html`<p className="turn-hint">${mobile ? 'Swipe the isle to turn the day' : 'Drag the isle or scroll to turn the day'}</p>`}
    <span className="gate-hint" ref=${hint}><span>Keep turning for tomorrow</span></span>
    <input ref=${input} type="range" min="6" max="24" step="0.25" defaultValue=${clamp(now, 6, 24)} aria-label="Turn the day" aria-valuetext=${toHHMM(now)} onInput=${(e) => { const v = +e.target.value; e.target.setAttribute('aria-valuetext', toHHMM(v)); world.current?.lookAt(v); }} />
  </div>`;
}
/** The same place in the console, for places that have stops instead of hours. */
export function Stops() {
  const place = useStore((s) => s.place), projects = useStore((s) => s.projects), relics = useStore((s) => s.relics), pid = useStore((s) => s.openProject), rid = useStore((s) => s.openRelic), shop = useStore((s) => s.shop), wid = useStore((s) => s.openReward), t = useStore((s) => s.treasury), vid = useStore((s) => s.openVault);
  if (place === 'hero') return null;
  const list = place === 'treasury' ? [...(t?.wallets || []).slice(0, 5).map((w) => ({ id: `w:${w.id}`, name: w.name, full: true })), ...(t?.budgets || []).slice(0, 7).map((b) => ({ id: `b:${b.id}`, name: b.name, full: false }))].map((x) => ({ ...x, on: x.id === vid })) : place === 'shop' ? (shop || []).slice(0, 7).map((r) => ({ id: r.id, name: r.name, on: r.id === wid, full: !r.lock })) : place === 'relics' ? relics.map((r) => ({ id: r.id, name: r.name, on: r.id === rid, full: r.earned })) : projects.map((p) => ({ id: p.id, name: p.name, on: p.id === pid, full: pctOf(p) === 100 }));
  if (!list.length) return null;
  return html`<div className="stops"><button className="round" aria-label="Previous" onClick=${() => world.current?.step(-1)}><${Icon} name="left" /></button><ol>${list.map((x) => html`<li key=${x.id}><button className=${cx(x.on && 'on', x.full && 'full')} aria-label=${x.name} aria-current=${x.on || undefined} title=${x.name} onClick=${() => (place === 'treasury' ? actions.openVault(x.id) : place === 'shop' ? actions.openReward(x.id) : place === 'relics' ? actions.openRelic(x.id) : actions.openProject(x.id))} /></li>`)}</ol><button className="round" aria-label="Next" onClick=${() => world.current?.step(1)}><${Icon} name="right" /></button></div>`;
}
export { set };
