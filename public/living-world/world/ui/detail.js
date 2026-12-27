// Everything known about the open quest or event. The app sends it (data/adapter.js); the sample world has none.
import { html, useStore, Icon } from './kit.js';
import { fmtMins } from '../state/clock.js';
import { adapter } from '../data/adapter.js';

const STATUS = { done: 'Done', missed: 'Missed', planned: 'Planned' };

export function Detail({ id }) {
  const d = useStore((s) => s.details[id]);
  if (!adapter.live) return null;
  if (!d) return html`<div className="detail" role="status"><p className="detail-wait">${d === null ? 'The details could not be loaded.' : 'Loading details…'}</p></div>`;
  return html`<div className="detail" tabIndex="0" role="region" aria-label="Details">
    ${d.note && html`<p className="detail-note">${d.note}</p>`}
    <dl>${d.rows.map((r) => html`<div key=${r.label} className=${r.value.length > 24 ? 'wide' : undefined}><dt>${r.label}</dt><dd>${r.value}</dd></div>`)}</dl>
    ${d.progress !== null && html`<div className="detail-part"><h3>Progress <span>${d.progress}%</span></h3><i className="detail-bar" role="progressbar" aria-label="Progress" aria-valuenow=${d.progress} aria-valuemin="0" aria-valuemax="100"><i style=${{ width: `${d.progress}%` }} /></i></div>`}
    ${d.sessions.length > 0 && html`<div className="detail-part"><h3>Sessions <span>${d.sessions.length}</span></h3><ul>${d.sessions.map((s) => html`<li key=${s.id} data-status=${s.status}><span>${s.when}</span><small>${fmtMins(s.mins)}</small><em>${s.status === 'done' && html`<${Icon} name="check" />`}${STATUS[s.status]}</em></li>`)}</ul></div>`}
    ${d.photos.length > 0 && html`<div className="detail-part"><h3>Photos <span>${d.photos.length}</span></h3><div className="detail-photos">${d.photos.map((url, i) => html`<a key=${url} href=${url} target="_blank" rel="noreferrer" aria-label=${`Open photo ${i + 1}`}><img src=${url} alt="" /></a>`)}</div></div>`}
  </div>`;
}
