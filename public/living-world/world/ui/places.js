// Tablets that wait at the other places: hero, projects, relics.
import { html, useStore, useRef, memo, Icon, Mark, Bar, cx, usePress, useFollow } from './kit.js';
import { actions } from '../state/store.js';
import { pctOf } from '../state/rules.js';
import { portraitSrc } from './art.js';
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
    <button className="project-main" aria-expanded=${open} onClick=${() => actions.openProject(open ? null : p.id)} ...${press}><span className="project-pic" aria-hidden="true"><i style=${{ height: `${Math.max(pct, 6)}%` }} /></span><span className="project-text"><b>${p.name}</b><${Bar} pct=${pct / 100} tone="var(--tone)" label=${`${pct} percent`} /><small>${p.total ? `${p.done}/${p.total} tasks` : 'No tasks yet'}</small></span><em>${pct}%</em></button>
    ${!adapter.live && html`<div className="quest-more" inert=${!open}><div><div className="quest-tools">${!full && p.total > 0 && html`<button className="btn gold" onClick=${() => actions.projectTask(p.id, 'finish')}><${Icon} name="check" />Finish a task</button>`}<button className="btn" onClick=${() => actions.projectTask(p.id, 'add')}><${Icon} name="plus" />Add a task</button></div></div></div>`}
  </li>`;
});
export function ProjectsTablet() { const list = useStore((s) => s.projects), id = useStore((s) => s.openProject), box = useRef(null); useFollow(box, id); return html`<header className="tablet-head"><h2>Projects</h2><span className="note">${list.filter((p) => pctOf(p) === 100).length} of ${list.length} complete</span></header><div className="tablet-scroll" ref=${box}><ul className="projects">${list.map((p) => html`<${ProjectRow} key=${p.id} p=${p} open=${p.id === id} />`)}</ul></div>`; }

export function RelicsTablet() { const list = useStore((s) => s.relics), id = useStore((s) => s.openRelic), box = useRef(null); useFollow(box, id); return html`<header className="tablet-head"><h2>Achievements</h2><span className="note">${list.filter((r) => r.earned).length} of ${list.length} earned</span></header><div className="tablet-scroll" ref=${box}><ul className="relics">${list.map((r) => html`<li key=${r.id} data-id=${r.id}><button className=${cx('relic', r.earned && 'earned', r.id === id && 'on')} title=${r.name} aria-pressed=${r.id === id} onClick=${() => actions.openRelic(r.id)}><span className="relic-pic"><${Icon} name=${r.earned ? 'relics' : 'lock'} /></span><b>${r.name}</b><small>${r.earned ? 'Earned' : 'Locked'}</small></button></li>`)}</ul>${!adapter.live && html`<p className="hint">Clear every quest in a day and a relic wakes up.</p>`}</div>`; }

/** Compact list for very wide screens, so projects stay in sight while you plan the day. */
export function Horizon() { const list = useStore((s) => s.projects); return html`<header className="tablet-head"><h2>Projects</h2><button className="btn small" onClick=${() => actions.go('projects')}>See all</button></header><ul className="horizon">${list.map((p) => { const pct = pctOf(p); return html`<li key=${p.id}><button style=${{ '--tone': p.tone }} onClick=${() => actions.openProject(p.id)}><b>${p.name}</b><em>${pct}%</em><${Bar} pct=${pct / 100} tone="var(--tone)" label=${`${pct} percent`} /></button></li>`; })}</ul>`; }
