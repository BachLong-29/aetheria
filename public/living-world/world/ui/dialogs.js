// Everything that opens on top: add, search, events, settings, focus, rewards.
import { html, useStore, useState, useEffect, useRef, useMemo, Icon, Pic, PIC_IDS, PIC_NAMES, Modal, cx, world } from './kit.js';
import { actions, get, set, findQuest } from '../state/store.js';
import { adapter } from '../data/adapter.js';
import { events, quests, isOverdue, rankFor, rewardOf, byTime, pctOf } from '../state/rules.js';
import { dayKey, addDays, fromKey, landOf, toHours, nowHours, fmtMins, weekOf } from '../state/clock.js';
import { until } from './ledger.js';
import { TransactionForm } from './treasury.js';

const close = () => actions.dialog(null);

function AddForm({ time }) {
  const day = useStore((s) => s.day), start = time || (() => { const h = Math.min(23, Math.max(6, Math.ceil(nowHours()))); return `${String(h).padStart(2, '0')}:00`; })();
  const [f, setF] = useState({ title: '', time: start, mins: 60, icon: 'star', date: day < dayKey() ? dayKey() : day }), put = (p) => setF((x) => ({ ...x, ...p })), [bad, setBad] = useState(false), r = rewardOf({ rank: rankFor(f.mins) }), land = landOf(toHours(f.time || '12:00'));
  const save = (e) => { e.preventDefault(); if (!f.title.trim()) { setBad(true); e.target.querySelector('#q-title').focus(); return; } actions.addQuest(f); };
  return html`<form className="sheet-form" onSubmit=${save} noValidate>
    <header><h1>Add quest</h1><button type="button" className="round" aria-label="Close" onClick=${close}><${Icon} name="close" /></button></header>
    <label className="field"><span>What needs doing?</span><input id="q-title" data-focus maxLength="60" value=${f.title} placeholder="Clean up Notion" aria-invalid=${bad} aria-describedby=${bad ? 'q-bad' : undefined} onChange=${(e) => { setBad(false); put({ title: e.target.value }); }} />${bad && html`<em id="q-bad">Give the quest a name first.</em>`}</label>
    <div className="pair"><label className="field"><span>Day</span><input type="date" value=${f.date} min=${dayKey()} onChange=${(e) => e.target.value && put({ date: e.target.value })} /></label><label className="field"><span>Time</span><input type="time" value=${f.time} onChange=${(e) => put({ time: e.target.value })} /></label></div>
    <fieldset><legend>How long</legend><div className="choices">${[15, 30, 60, 90, 120].map((m) => html`<label key=${m} className=${f.mins === m ? 'on' : ''}><input type="radio" name="mins" checked=${f.mins === m} onChange=${() => put({ mins: m })} />${fmtMins(m)}</label>`)}</div></fieldset>
    <fieldset><legend>Emblem on the isle</legend><div className="emblems">${PIC_IDS.map((id) => html`<label key=${id} className=${f.icon === id ? 'on' : ''} title=${PIC_NAMES[id]}><input type="radio" name="icon" checked=${f.icon === id} onChange=${() => put({ icon: id })} aria-label=${PIC_NAMES[id]} /><${Pic} id=${id} /></label>`)}</div></fieldset>
    <footer><p data-land=${land.id}>Stands in <b>${land.label}</b> and earns ${r.exp} EXP and ${r.coins} coins.</p><button className="btn gold" type="submit">Add quest</button></footer>
  </form>`;
}

function Search() {
  const s = get(), [t, setT] = useState(''), [i, setI] = useState(0), list = useRef(null);
  const all = useMemo(() => { const week = new Set([...weekOf(dayKey()), ...weekOf(s.day)]), out = [['day', 'Today', 'Turn back to now', () => { actions.go('day'); world.current?.now(); }], ['hero', 'Hero', 'The centre of the isle', () => actions.go('hero')], ['projects', 'Projects', 'All islands', () => actions.go('projects')], ['relics', 'Relics', 'The crown above the spire', () => actions.go('relics')], ['shop', 'Market', 'Rewards on the lagoon', () => actions.go('shop')], ...(s.treasury ? [['treasury', 'Treasury', 'Wallets and budgets', () => actions.go('treasury')]] : []), ...(adapter.live ? [] : [['plus', 'Add quest', 'Plan something new', () => setTimeout(() => actions.dialog('add'), 0)]])].map(([icon, name, note, run]) => ({ icon, name, note, run })); for (const k of Object.keys(s.days).sort()) if (week.has(k)) for (const q of s.days[k].slice().sort(byTime)) out.push({ pic: q.icon || 'star', art: q.art, name: q.title, note: `${k === dayKey() ? 'Today' : fromKey(k).toLocaleDateString('en-US', { weekday: 'long' })} at ${q.time}${q.done ? ', cleared' : ''}`, run: () => { if (k !== get().day) actions.selectDay(k); setTimeout(() => actions.openQuest(q.id), k !== s.day ? 2300 : 0); }, today: k === dayKey() }); for (const p of s.projects) out.push({ icon: 'projects', name: p.name, note: `Project, ${pctOf(p)}%`, run: () => actions.openProject(p.id) }); for (const r of s.shop || []) out.push({ icon: 'shop', name: r.name, note: r.lock ? 'Reward, locked' : 'Reward, ready', run: () => actions.openReward(r.id) }); for (const [kind, note, l] of [['w', 'Wallet', s.treasury?.wallets], ['b', 'Budget', s.treasury?.budgets]]) for (const x of l || []) out.push({ icon: 'treasury', name: x.name, note, run: () => actions.openVault(`${kind}:${x.id}`) }); for (const r of s.relics) out.push({ icon: r.earned ? 'relics' : 'lock', name: r.name, note: r.earned ? 'Relic, earned' : 'Relic, locked', run: () => actions.openRelic(r.id) }); return out; }, []);
  const q = t.trim().toLowerCase(), hits = (q ? all.filter((x) => x.name.toLowerCase().includes(q)) : all.filter((x) => x.today || !x.pic)).slice(0, 9), run = (x) => { close(); x?.run(); };
  useEffect(() => setI(0), [t]); useEffect(() => { list.current?.children[i]?.scrollIntoView({ block: 'nearest' }); }, [i]);
  return html`<div className="palette"><div className="palette-in"><${Icon} name="search" /><input data-focus role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant=${hits[i] ? `hit-${i}` : undefined} aria-label="Search quests, projects, relics and places" placeholder="Fly to a quest, project, relic or place" value=${t} onChange=${(e) => setT(e.target.value)} onKeyDown=${(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % Math.max(1, hits.length)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + hits.length) % Math.max(1, hits.length)); } if (e.key === 'Enter') { e.preventDefault(); run(hits[i]); } }} /><button className="round" aria-label="Close" onClick=${close}><${Icon} name="close" /></button></div>
    <ul id="hits" role="listbox" ref=${list} aria-label="Results">${hits.map((x, n) => html`<li key=${n} id=${`hit-${n}`} role="option" aria-selected=${n === i} onPointerMove=${() => n !== i && setI(n)} onClick=${() => run(x)}>${x.pic ? html`<${Pic} id=${x.pic} art=${x.art} />` : html`<span className="hit-icon"><${Icon} name=${x.icon} /></span>`}<b>${x.name}</b><small>${x.note}</small></li>`)}${!hits.length && html`<li className="none">Nothing on the isle is called “${t}”.</li>`}</ul></div>`;
}

function Events() {
  const items = useStore((s) => s.days[dayKey()]) || [], ev = events(items).sort(byTime), late = quests(items).filter((q) => isOverdue(q));
  return html`<div className="sheet-form"><header><h1>Events and reminders</h1><button className="round" data-focus aria-label="Close" onClick=${close}><${Icon} name="close" /></button></header>
    <h2>Today’s events</h2>${ev.length ? html`<ul className="lines">${ev.map((e) => { const h = toHours(e.time), end = h + e.mins / 60, now = nowHours(); return html`<li key=${e.id}><${Pic} id=${e.icon} art=${e.art} /><b>${e.title}</b><small>${e.time}, ${fmtMins(e.mins)}</small><em>${now > end ? 'Over' : now >= h ? 'On now' : until(e)}</em></li>`; })}</ul>` : html`<p className="hint">No events today. When there are some, an airship tows them across the sky.</p>`}
    <h2>Overdue</h2>${late.length ? html`<ul className="lines">${late.map((q) => html`<li key=${q.id}><${Pic} id=${q.icon} art=${q.art} /><b>${q.title}</b><small>${q.time}</small><button className="btn small" onClick=${() => { close(); const away = get().day !== dayKey(); if (away) actions.selectDay(dayKey()); setTimeout(() => actions.openQuest(q.id), away ? 2300 : 0); }}>Go there</button></li>`)}</ul>` : html`<p className="hint">Nothing is overdue.</p>`}</div>`;
}

function More() {
  const prefs = useStore((s) => s.prefs), engine = useStore((s) => s.engine), m = useStore((s) => s.market), [sure, setSure] = useState(false);
  const pick = (key, value, label, note) => html`<label className=${prefs[key] === value ? 'on' : ''}><input type="radio" name=${key} checked=${prefs[key] === value} onChange=${() => { actions.setPrefs(key === 'motion' ? { motion: value, motionChosen: true } : { [key]: value }); if (key === 'detail') set({ engineAsk: Date.now() }); }} /><b>${label}</b><small>${note}</small></label>`;
  return html`<div className="sheet-form"><header><h1>More</h1><button className="round" data-focus aria-label="Close" onClick=${close}><${Icon} name="close" /></button></header>
    ${m && html`<p className="market in-sheet"><span>${m.label}</span><b className="buy"><small>Buy</small>${m.buy}</b><b className="sell"><small>Sell</small>${m.sell}</b></p>`}
    <fieldset className="opts"><legend>Motion</legend>${pick('motion', 'full', 'Moving', 'Flights, drifting clouds, swaying trees')}${pick('motion', 'calm', 'Still', 'The world holds its breath, places change at once')}</fieldset>
    <fieldset className="opts"><legend>World detail${engine === 'on' ? '' : ' (3D is off)'}</legend>${pick('detail', 'auto', 'Automatic', 'Chosen for this device')}${pick('detail', 'high', 'High', 'Best picture')}${pick('detail', 'light', 'Light', 'Saves battery')}${pick('detail', 'flat', 'Off', 'All your data, no 3D')}</fieldset>
    <h2 className="keys-title">Keys</h2><dl className="keys"><div><dt><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd></dt><dd>Day, Hero, Projects, Relics</dd></div><div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>Turn the place you are in</dd></div><div><dt><kbd>N</kbd></dt><dd>${adapter.live ? 'Quick create' : 'Add quest'}</dd></div><div><dt><kbd>T</kbd></dt><dd>Back to now</dd></div><div><dt><kbd>Esc</kbd></dt><dd>Step back</dd></div></dl>
    ${!adapter.live && html`<p className="sample"><b>Sample data.</b> The content is made up and changes are kept in this browser only. Prices are not live. <button className="linkish" onClick=${() => (sure ? actions.reset() : setSure(true))}>${sure ? 'Tap again to discard your changes' : 'Restore the sample'}</button></p>`}</div>`;
}

export function Dialogs() {
  const d = useStore((s) => s.dialog), type = d?.type || d;
  return html`<${Modal} open=${type === 'add'} onClose=${() => get().dialog && (get().dialog?.type || get().dialog) === 'add' && close()} label="Add quest"><${AddForm} time=${d?.time} /></${Modal}>
    <${Modal} open=${type === 'transaction'} onClose=${() => get().dialog === 'transaction' && close()} label="Add transaction"><${TransactionForm} close=${close} /></${Modal}>
    <${Modal} open=${type === 'search'} onClose=${() => get().dialog === 'search' && close()} label="Search" className="wide"><${Search} /></${Modal}>
    <${Modal} open=${type === 'events'} onClose=${() => get().dialog === 'events' && close()} label="Events and reminders"><${Events} /></${Modal}>
    <${Modal} open=${type === 'more'} onClose=${() => get().dialog === 'more' && close()} label="More"><${More} /></${Modal}>
    <${Modal} open=${type === 'create'} onClose=${() => get().dialog === 'create' && close()} label="Add new" className="create"><${Create} /></${Modal}>`;
}

// What the app can create, in the same order as its own ＋ menu. Each opens the app's dialog over the world.
const CREATE = [['assistant', '✨', 'Assistant', '#8d6ad8'], ['note', '✏️', 'Quick note', '#e0a21f'], ['task', '📋', 'Task', '#31a9b8', 'Q'], ['quest', '⭐', 'Quest', '#d9952a'], ['habit', '⚡', 'Routine', '#e0708f'], ['transaction', '💰', 'Transaction', '#3fae7c', 'E']];
/** A slab standing in the middle of the view: it leans towards the pointer, and its icons float above their keys. */
function Create() {
  const slab = useRef(null), lean = (e) => { if (e.pointerType === 'touch' || get().prefs.motion === 'calm') return; const n = slab.current, r = n.parentElement.getBoundingClientRect(); n.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`); n.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 14 + 5}deg`); };
  const rest = () => { slab.current.style.removeProperty('--rx'); slab.current.style.removeProperty('--ry'); };
  return html`<div className="create-stage" onPointerMove=${lean} onPointerLeave=${rest}><div className="create-slab" ref=${slab}>
    <header><h1>Add new</h1><button className="round" aria-label="Close" onClick=${close}><${Icon} name="close" /></button></header>
    <ul>${CREATE.map(([what, icon, name, tone, key], i) => html`<li key=${what} style=${{ '--tone': tone, '--i': i }}><button data-focus=${i ? undefined : ''} onClick=${() => { close(); adapter.create(what); }}><span className="create-icon" aria-hidden="true">${icon}</span><b>${name}</b>${key && html`<kbd>${/Mac/.test(navigator.platform) ? '⌘⇧' : 'Ctrl ⇧ '}${key}</kbd>`}</button></li>`)}</ul>
  </div></div>`;
}

/** Focus: the world goes quiet around one quest. */
export function Focus() {
  const f = useStore((s) => s.focus), [, beat] = useState(0); useEffect(() => { if (!f?.running) return undefined; const t = setInterval(() => { beat((n) => n + 1); if (actions.focusLeft() <= 0) { actions.toggleFocus(); } }, 250); return () => clearInterval(t); }, [f?.running]);
  if (!f) return null; const q = findQuest(f.id), left = actions.focusLeft(), m = Math.floor(left / 60), s = Math.floor(left % 60), over = left <= 0.5, C = 2 * Math.PI * 92;
  return html`<section className="focus" aria-label="Focus session"><div className="focus-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" /><circle cx="100" cy="100" r="92" className="on" style=${{ strokeDasharray: C, strokeDashoffset: C * (left / f.total) }} /></svg><div><small>${over ? 'Time is up' : f.running ? 'Focusing' : 'Paused'}</small><strong role="timer">${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}</strong><b>${q?.title}</b></div></div>
    <div className="focus-tools">${!over && html`<button className="btn" onClick=${actions.toggleFocus}><${Icon} name=${f.running ? 'pause' : 'play'} />${f.running ? 'Pause' : 'Resume'}</button>`}<button className="btn gold" onClick=${() => actions.endFocus(true)}><${Icon} name="check" />Clear quest</button><button className="btn" onClick=${() => actions.endFocus(false)}>Leave focus</button></div></section>`;
}

export function Moment() { // a relic wakes up
  const m = useStore((s) => s.moment), r = useStore((s) => s.relics.find((x) => x.id === s.moment?.id)); if (!m || !r) return null; const done = () => { set({ moment: null }); actions.go('day', { openQuest: null }); world.current?.now(); };
  return html`<section className="moment" role="status"><small>Relic unlocked</small><h2>${r.name}</h2><p>${r.id === 'perfect' ? 'Every quest today is cleared.' : 'It joins your crown.'}</p><button className="btn gold" autoFocus onClick=${done}>Back to your day</button></section>`;
}
export function Toasts() { const list = useStore((s) => s.toasts); return html`<div className="toasts" role="status" aria-live="polite">${list.map((t) => html`<div key=${t.id} className="toast"><span>${t.text}</span>${t.exp && html`<b className="exp">+${t.exp} EXP</b>`}${t.coins && html`<b className="coin">+${t.coins} coins</b>`}${t.undo && html`<button onClick=${() => { set((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })); t.undo(); }}>Undo</button>`}</div>`)}</div>`; }
export { cx };
