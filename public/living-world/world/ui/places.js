// Tablets that wait at the other places: hero, projects, relics.
import { html, useStore, useState, useEffect, useRef, memo, Icon, Mark, Bar, cx, usePress, useFollow } from './kit.js';
import { actions } from '../state/store.js';
import { pctOf } from '../state/rules.js';
import { portraitSrc, artProps } from './art.js';
import { adapter } from '../data/adapter.js';

const n0 = (v) => v.toLocaleString('en-US');
const STAT = { DIS: 'var(--gold)', WIS: 'var(--violet)', END: 'var(--mint-ink)', COM: 'var(--cyan-ink)', SER: 'var(--rose)' };

export function HeroTablet() {
  const p = useStore((s) => s.profile), w = useStore((s) => s.wisdom), file = useRef(null);
  const pick = (e) => { const f = e.target.files?.[0]; if (!f) return; const im = new Image(); im.onload = () => { const s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 512, 512); actions.setPortrait(c.toDataURL('image/jpeg', 0.88)); URL.revokeObjectURL(im.src); }; im.src = URL.createObjectURL(f); e.target.value = ''; };
  return html`<header className="tablet-head"><h2>Profile</h2>${!adapter.live && html`<button className="btn small" onClick=${() => file.current.click()}><${Icon} name="camera" />Change portrait</button>`}<input ref=${file} type="file" accept="image/*" hidden onChange=${pick} /></header>
    <div className="tablet-scroll">
      <div className="who"><img src=${portraitSrc(p)} alt=${`Portrait of ${p.name}`} /><div><p className="who-name">${p.name}</p><p className="who-title">${p.title}</p></div></div>
      <dl className="trio"><div><dt>Level</dt><dd className="g">${p.level}</dd></div><div><dt>Streak</dt><dd className="r">${p.streak}</dd></div><div><dt>Shields</dt><dd className="c">${p.shields}</dd></div></dl>
      <div className="exp-line"><p><span>EXP</span><b>${n0(p.exp)} / ${n0(p.expNext)}</b></p><${Bar} pct=${p.exp / p.expNext} tone="linear-gradient(90deg,#8f78d8,#5b3fa8)" label=${`${n0(p.exp)} of ${n0(p.expNext)} EXP`} /></div>
      <ul className="stats" aria-label="Attributes">${p.stats.map((s) => html`<li key=${s.key}><span>${s.key}</span><${Bar} pct=${s.value / (p.statMax || 30)} tone=${STAT[s.key]} label=${`${s.key} ${s.value}`} /><b>${s.value}</b></li>`)}</ul>
      <ul className="purse"><li><${Mark} name="coins" /><b>${n0(p.coins)}</b><span>coins, one piece on the pile for every hundred</span></li><li><${Mark} name="gems" /><b>${p.gems}</b><span>${p.gems ? 'gems' : 'gems'}</span></li></ul>
      <blockquote><small>Daily wisdom</small><p>“${w.text}”</p><cite>${w.by}</cite></blockquote>
    </div>`;
}

const ProjectRow = memo(({ p, open }) => {
  const press = usePress(), pct = pctOf(p), full = p.total > 0 && p.done === p.total;
  return html`<li className=${cx('project', open && 'open')} data-id=${p.id} style=${{ '--tone': p.tone }}>
    <button className="project-main" aria-expanded=${open} onClick=${() => actions.openProject(open ? null : p.id)} ...${press}><span className=${cx('project-pic', p.art && 'has-art')} aria-hidden="true">${p.art ? html`<span className="art" ...${artProps(p.art)}>${p.art.src ? !p.art.mask && html`<img src=${p.art.src} alt="" />` : p.art.text}</span>` : html`<i style=${{ height: `${Math.max(pct, 6)}%` }} />`}</span><span className="project-text"><b>${p.name}</b><${Bar} pct=${pct / 100} tone="var(--tone)" label=${`${pct} percent`} /><small>${p.total ? `${p.done}/${p.total} tasks` : 'No tasks yet'}</small></span><em>${pct}%</em></button>
    ${!adapter.live && html`<div className="quest-more" inert=${!open}><div><div className="quest-tools">${!full && p.total > 0 && html`<button className="btn gold" onClick=${() => actions.projectTask(p.id, 'finish')}><${Icon} name="check" />Finish a task</button>`}<button className="btn" onClick=${() => actions.projectTask(p.id, 'add')}><${Icon} name="plus" />Add a task</button></div></div></div>`}
  </li>`;
});
export function ProjectsTablet() { const list = useStore((s) => s.projects), id = useStore((s) => s.openProject), box = useRef(null); useFollow(box, id); return html`<header className="tablet-head"><h2>Projects</h2><span className="note">${list.filter((p) => pctOf(p) === 100).length} of ${list.length} complete</span></header><div className="tablet-scroll" ref=${box}><ul className="projects">${list.map((p) => html`<${ProjectRow} key=${p.id} p=${p} open=${p.id === id} />`)}</ul></div>`; }

export function RelicsTablet() { const list = useStore((s) => s.relics), id = useStore((s) => s.openRelic), box = useRef(null); useFollow(box, id); return html`<header className="tablet-head"><h2>Achievements</h2><span className="note">${list.filter((r) => r.earned).length} of ${list.length} earned</span></header><div className="tablet-scroll" ref=${box}><ul className="relics">${list.map((r) => html`<li key=${r.id} data-id=${r.id}><button className=${cx('relic', r.earned && 'earned', r.id === id && 'on')} title=${r.name} aria-pressed=${r.id === id} onClick=${() => actions.openRelic(r.id)}><span className="relic-pic"><${Icon} name=${r.earned ? 'relics' : 'lock'} /></span><b>${r.name}</b><small>${r.earned ? 'Earned' : 'Locked'}</small></button></li>`)}</ul>${!adapter.live && html`<p className="hint">Clear every quest in a day and a relic wakes up.</p>`}</div>`; }

const LOCK = {
  soldOut: () => 'Sold out', unpriced: () => 'No price yet', level: (r) => `Reach level ${r.minLevel}`, rank: (r) => `Reach rank ${r.minRank}`, funds: () => 'Not enough coins or gems',
};
const price = (r) => html`<span className="price">${r.coins > 0 && html`<span><${Mark} name="coins" />${n0(r.coins)}</span>`}${r.gems > 0 && html`<span><${Mark} name="gems" />${r.gems}</span>`}</span>`;
function RewardRow({ r, open, busy }) {
  const press = usePress(), [sure, setSure] = useState(false);
  useEffect(() => { if (!open || r.lock) setSure(false); }, [open, r.lock]);
  useEffect(() => { if (!busy) setSure(false); }, [busy]); // answered: ask again next time
  return html`<li className=${cx('reward', open && 'open', r.lock && 'locked', r.rarity)} data-id=${r.id}>
    <button className="reward-main" aria-expanded=${open} onClick=${() => actions.openReward(open ? null : r.id)} ...${press}><span className="reward-pic" aria-hidden="true">${r.art.text ? r.art.text : r.art.mask ? html`<span className="app-icon" ...${artProps(r.art)} />` : html`<img src=${r.art.src} alt="" />`}</span><span className="reward-text"><b>${r.name}</b><small>${r.rarity}${r.stock === null ? '' : `, ${r.stock} left`}</small></span>${price(r)}</button>
    ${open && html`<div className="reward-more">${r.desc && html`<p>${r.desc}</p>`}${r.lock ? html`<p className="reward-lock"><${Icon} name="lock" />${LOCK[r.lock](r)}</p>` : html`<div className="quest-tools">${sure ? html`<button className="btn gold" disabled=${busy} onClick=${() => { actions.redeem(r.id); if (!adapter.live) setSure(false); /* sample data answers at once */ }}><${Icon} name="check" />${busy ? 'Redeeming…' : 'Confirm'}</button><button className="btn" disabled=${busy} onClick=${() => setSure(false)}>Cancel</button>` : html`<button className="btn gold" disabled=${busy} onClick=${() => setSure(true)}>Redeem</button>`}</div>`}</div>`}
  </li>`;
}
export function ShopTablet() {
  const list = useStore((s) => s.shop), id = useStore((s) => s.openReward), busy = useStore((s) => !!s.redeeming), p = useStore((s) => s.profile), box = useRef(null); useFollow(box, id);
  return html`<header className="tablet-head"><h2>Market</h2><span className="note">${n0(p.coins)} coins, ${p.gems} gems</span></header><div className="tablet-scroll" ref=${box}>${list?.length ? html`<ul className="shop">${list.map((r) => html`<${RewardRow} key=${r.id} r=${r} open=${r.id === id} busy=${busy} />`)}</ul>` : html`<p className="hint">${list ? 'No rewards yet. Create them in Manage Rewards, then redeem them here.' : 'Your rewards could not be loaded. Close Living mode and open it again.'}</p>`}</div>`;
}

/** Compact list for very wide screens, so projects stay in sight while you plan the day. */
export function Horizon() { const list = useStore((s) => s.projects); return html`<header className="tablet-head"><h2>Projects</h2><button className="btn small" onClick=${() => actions.go('projects')}>See all</button></header><ul className="horizon">${list.map((p) => { const pct = pctOf(p); return html`<li key=${p.id}><button style=${{ '--tone': p.tone }} onClick=${() => actions.openProject(p.id)}><b>${p.name}</b><em>${pct}%</em><${Bar} pct=${pct / 100} tone="var(--tone)" label=${`${pct} percent`} /></button></li>`; })}</ul>`; }
