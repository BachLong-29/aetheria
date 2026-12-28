// The ledger: the whole day, readable at a glance. The isle shows the same quests, so either one can be used.
import { adapter } from '../data/adapter.js';
import { Detail } from './detail.js';
import { html, useStore, useState, useEffect, useLayoutEffect, useRef, useMemo, memo, Icon, Pic, Glyph, Bar, cx, world, usePress, useFollow } from './kit.js';
import { actions } from '../state/store.js';
import { daySummary, groupByLand, isOverdue, nextQuest, rewardOf, quests } from '../state/rules.js';
import { dayKey, fromKey, weekOf, fmtMins, addDays, toHours, nowHours, daysBetween } from '../state/clock.js';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const short = (k) => fromKey(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const dayName = (k) => { const n = daysBetween(dayKey(), k); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : fromKey(k).toLocaleDateString('en-US', { weekday: 'long' }); };
export const until = (q) => { const m = Math.round((toHours(q.time) - nowHours()) * 60); return m <= 0 ? 'now' : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

const WeekStrip = memo(() => {
  const day = useStore((s) => s.day), days = useStore((s) => s.days), week = useMemo(() => weekOf(day), [day]), today = dayKey(), swipe = useRef(null);
  return html`<div className="week">
    <div className="week-head">
      <button className="round" aria-label="Previous week" onClick=${() => actions.stepDay(-7)}><${Icon} name="left" /></button>
      <span className="week-range">${short(week[0])} – ${short(week[6])}, ${fromKey(week[6]).getFullYear()}</span>
      ${day !== today && html`<button className="chip" onClick=${() => actions.selectDay(today)}>Today</button>`}
      <button className="round" aria-label="Next week" onClick=${() => actions.stepDay(7)}><${Icon} name="right" /></button>
    </div>
    <div className="week-days" role="group" aria-label="Days of the week" onPointerDown=${(e) => { swipe.current = { x: e.clientX, used: false }; }} onPointerUp=${(e) => { const s = swipe.current; if (s && Math.abs(e.clientX - s.x) > 48) { s.used = true; actions.stepDay(e.clientX < s.x ? 7 : -7); } }}>${week.map((k) => { const q = quests(days[k]), done = q.filter((x) => x.done).length, show = q.slice(0, 4).map((_, i) => i < Math.min(done, 4)); return html`
      <button key=${k} className=${cx('wd', k === day && 'on', k === today && 'today')} aria-pressed=${k === day} aria-label=${`${fromKey(k).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, ${q.length ? `${done} of ${q.length} quests cleared` : 'no quests'}`} onClick=${() => { if (swipe.current?.used) { swipe.current = null; return; } actions.selectDay(k); }}>
        <span>${WD[fromKey(k).getDay()]}</span><b>${fromKey(k).getDate()}</b>
        <i className="dots">${show.map((d, i) => html`<u key=${i} className=${d ? 'done' : ''} />`)}${q.length > 4 && html`<small>+${q.length - 4}</small>`}</i>
      </button>`; })}</div>
  </div>`;
});

const Row = memo(({ q, next, open }) => {
  const press = usePress(), hover = useStore((s) => s.hoverQuest === q.id), over = isOverdue(q), event = q.kind === 'event', r = rewardOf(q), [bump, setBump] = useState(0);
  const toggle = (e) => { e.stopPropagation(); if (!q.done) setBump((n) => n + 1); actions.toggleQuest(q.id); };
  return html`<li className=${cx('quest', event && `event ${q.tone}`, q.done && 'done', open && 'open', next && 'next', hover && 'lit')} data-hour=${toHours(q.time)} data-id=${q.id} onPointerEnter=${() => actions.hoverQuest(q.id)} onPointerLeave=${() => actions.hoverQuest(null)}>
    <button className="quest-main" aria-expanded=${open} onClick=${() => actions.openQuest(open ? null : q.id)} ...${press}>
      <${Pic} id=${q.icon} art=${q.art} />
      <span className="quest-text"><small>${q.time} · ${fmtMins(q.mins)}${next && html`<em>${until(q)}</em>`}</small><b>${q.title}</b></span>
      ${over && html`<span className="late" title="This quest is overdue">Overdue</span>`}${event && html`<span className="sr">Event</span>`}
    </button>
    ${!event && html`<button className="tick" aria-pressed=${!!q.done} aria-label=${q.done ? `Reopen ${q.title}` : `Clear ${q.title}`} onClick=${toggle}><span key=${bump}><${Icon} name="check" /></span></button>`}
    <div className="quest-more" inert=${!open}><div>${open && html`<${Detail} id=${q.id} />`}
      ${event ? html`<p className="quest-note">An event on your calendar. It has no reward and nothing to clear.</p>` : html`
        ${adapter.live ? html`<p className="quest-note">${q.done ? 'Cleared.' : 'To move or delete it, use the dashboard.'}</p>` : html`<p className="quest-note">${q.done ? 'Cleared.' : 'Clearing it earns'} <b className="exp">+${r.exp} EXP</b> <b className="coin">+${r.coins} coins</b></p>`}
        <div className="quest-tools">
          ${!q.done && html`<button className="btn violet" onClick=${() => actions.startFocus(q.id)}><${Icon} name="focus" />Start focus</button>`}
          ${!adapter.live && html`<label className="field-inline"><span>Time</span><input type="time" value=${q.time} onChange=${(e) => e.target.value && actions.moveQuest(q.id, { time: e.target.value })} /></label>
          ${!q.done && html`<button className="btn" onClick=${() => actions.moveQuest(q.id, { date: addDays(dayKey(), 1) })}><${Icon} name="tomorrow" />Tomorrow</button>`}
          <button className="btn icon" aria-label=${`Delete ${q.title}`} onClick=${() => actions.deleteQuest(q.id)}><${Icon} name="trash" /></button>`}
        </div>`}
    </div></div>
  </li>`;
});

/** Phone, sheet lowered: the one quest that matters now, within reach of the thumb. */
function UpNext({ items, next, openId, show, day }) {
  const q = items.find((x) => x.id === openId) || next, all = quests(items);
  return html`<div className="peek" inert=${!show}><div className="peek-clip"><div className="peek-in">${q ? html`<ul><${Row} key=${q.id} q=${q} next=${q === next && day === dayKey()} open=${openId === q.id} /></ul>` : html`<p className="all-clear"><${Icon} name=${all.length ? 'check' : 'sun'} />${all.length ? 'Every quest is cleared' : 'Nothing planned here'}</p>`}</div></div></div>`;
}

export function Ledger({ sheet }) {
  const day = useStore((s) => s.day), loaded = useStore((s) => s.days[s.day]), items = loaded || [], openId = useStore((s) => s.openQuest), stop = useStore((s) => (sheet ? s.sheet : '')); useStore((s) => s.minute);
  const sum = daySummary(items), lands = groupByLand(items), next = nextQuest(items), box = useRef(null), byHand = useRef(0), isFuture = day >= dayKey();
  // scrolling the list turns the isle, as if the page and the world were on the same axle
  useEffect(() => { const n = box.current; if (!n) return undefined; const hand = () => { byHand.current = performance.now(); }, roll = () => { if (performance.now() - byHand.current > 900 || n.scrollHeight - n.clientHeight < 24) return; const w = world.current; if (!w || w.engine.director.place !== 'day') return; const line = n.getBoundingClientRect().top + n.clientHeight * (0.12 + 0.72 * (n.scrollTop / (n.scrollHeight - n.clientHeight))); let best = null, bd = 1e9; for (const el of n.querySelectorAll('[data-hour]')) { const r = el.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - line); if (d < bd) { bd = d; best = el; } } if (best) w.lookAt(+best.dataset.hour, { keep: true }); }; ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach((t) => n.addEventListener(t, hand, { passive: true })); n.addEventListener('scroll', roll, { passive: true }); return () => { n.removeEventListener('scroll', roll); ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach((t) => n.removeEventListener(t, hand)); }; }, []);
  useFollow(box, openId, stop);
  useLayoutEffect(() => { const n = box.current, el = next && !openId && n?.querySelector(`[data-id="${next.id}"]`); if (!n) return; n.scrollTop = 0; if (!el) return; const r = el.getBoundingClientRect(), b = n.getBoundingClientRect(); if (r.bottom > b.bottom - 8) n.scrollTop = r.top - b.top - (sheet ? 46 : Math.max(48, Math.min(b.height * 0.3, 90))); }, [day, stop]); // open each day at the quest that comes next
  const week = html`<${WeekStrip} key="week" />`, total = html`<div className="sum" key="sum"><p><b>${sum.done}</b> of ${sum.total} cleared</p><p>Work left <strong>${fmtMins(sum.minsLeft)} / ${fmtMins(sum.minsTotal)}</strong></p>
      <${Bar} pct=${sum.pct} label=${`${Math.round(sum.pct * 100)} percent of quests cleared`} /><${Bar} pct=${sum.minsTotal ? sum.minsLeft / sum.minsTotal : 0} tone="var(--mint-ink)" label=${`${fmtMins(sum.minsLeft)} of work left`} /></div>`;
  return html`
    <header className="tablet-head"><h2>${day === dayKey() ? 'Today’s schedule' : `${dayName(day)}’s schedule`}</h2><button className="btn gold small add" aria-haspopup="dialog" onClick=${() => actions.dialog('add')}><${Icon} name="plus" />${adapter.live ? 'Add new' : 'Add quest'}</button></header>
    ${sheet && html`<${UpNext} items=${items} next=${next} openId=${openId} show=${stop === 'peek'} day=${day} />`}
    ${sheet ? [total, week] : [week, total]}
    <div className="lands" ref=${box} tabIndex="0" role="region" aria-label="Quests by time of day">
      ${lands.map((l) => html`<section key=${l.id} className="slot" data-land=${l.id}>
        <h3><button onClick=${() => { byHand.current = 0; if (openId) actions.openQuest(null); world.current?.lookAt((l.from + Math.min(l.to, 22)) / 2); }} title=${`Turn the isle to ${l.label}`}><${Glyph} land=${l.id} /><span>${l.label}</span><small>${l.range}</small></button><i className="count">${l.items.length}</i></h3>
        ${l.items.length ? html`<ul>${l.items.map((q) => html`<${Row} key=${q.id} q=${q} next=${isFuture && next?.id === q.id && day === dayKey()} open=${openId === q.id} />`)}</ul>` : html`<button className="open-slot" disabled=${adapter.live} data-hour=${(l.from + l.to) / 2} onClick=${() => actions.dialog({ type: 'add', time: `${String(l.from + (l.id === 'dawn' ? 2 : 1)).padStart(2, '0')}:00` })}>${!adapter.live && html`<${Icon} name="plus" />`}${adapter.live && !loaded ? 'Loading…' : 'Nothing planned here'}</button>`}
      </section>`)}
      ${!items.length && (loaded || !adapter.live) && html`<p className="empty">No quests on this day yet.</p>`}
    </div>`;
}
