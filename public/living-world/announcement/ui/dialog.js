// The part you can read, press and tab through: a native modal dialog. No framework needed, so any page can use it.
const el = (tag, cls, kids = [], attrs = {}) => { const n = document.createElement(tag); if (cls) n.className = cls; for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v); for (const k of [].concat(kids)) if (k !== null && k !== undefined && k !== false) n.append(k); return n; };
const svg = (path, cls) => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`; return t.content.firstChild; };
let count = 0;

/**
 * content: { kind, title, text, note?,
 *            rows: [{ icon: 'gift' | 'relic' | 'moon' | 'star', title, text, chips?: [{ kind: 'coins' | 'gems', text }], action?: any }],
 *            action: { label, done?, said?, next? } }
 * on: { act, close, row }. canvas: hand over an existing one to keep its 3D context.
 */
export function buildDialog(content, on, canvas = el('canvas', 'herald-canvas', [], { 'aria-hidden': 'true' })) {
  const id = `herald-${++count}`, words = (text, cls) => text.split(' ').flatMap((w, i) => [i ? ' ' : null, el('span', cls, [el('span', '', w)])]);
  const title = el('h2', 'herald-title', words(content.title, 'herald-word'), { id: `${id}-t`, tabindex: '-1' }); title.setAttribute('aria-label', content.title); [...title.children].forEach((c) => c.setAttribute('aria-hidden', 'true'));
  const row = (r, i) => { const inner = [el('span', 'herald-seat', [], { 'aria-hidden': 'true', 'data-icon': r.icon }), el('span', 'herald-row-text', [el('b', '', r.title), el('span', '', r.text), r.chips?.length ? el('span', 'herald-chips', r.chips.map((c) => el('span', `herald-chip is-${c.kind}`, [el('i', '', [], { 'aria-hidden': 'true' }), c.text]))) : null])];
    return el('li', `herald-row${r.chips ? ' is-gift' : ''}`, r.action ? el('button', 'herald-row-in', [...inner, svg('<path d="m9 5 7 7-7 7"/>', 'herald-arrow')], { type: 'button', 'data-row': i }) : el('div', 'herald-row-in', inner, { 'data-row': i })); };
  const rows = el('ul', 'herald-rows', (content.rows || []).map(row)), scroll = el('div', 'herald-scroll', [el('header', 'herald-head', [el('p', 'herald-sr', content.kind), title, el('span', 'herald-rule', [el('i')], { 'aria-hidden': 'true' }), el('p', 'herald-lead', content.text, { id: `${id}-d` })]), rows, content.note ? el('p', 'herald-note', content.note) : null]);
  const go = el('button', 'herald-go', [el('span', 'herald-go-in', [el('span', 'herald-go-text', content.action.label)])], { type: 'button' }), shut = el('button', 'herald-close', [svg('<path d="M6 6l12 12M18 6 6 18"/>', 'herald-x')], { type: 'button', 'aria-label': 'Close announcement' }), kind = el('p', 'herald-kind', content.kind, { 'aria-hidden': 'true' }), more = el('span', 'herald-more', [svg('<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>', '')], { 'aria-hidden': 'true' });
  const page = el('article', 'herald-page', scroll), front = el('div', 'herald-front', [kind, go, shut, more]), back = el('div', 'herald-space', page), fore = el('div', 'herald-space is-fore', front), live = el('p', 'herald-sr', [], { role: 'status' });
  const dialog = el('dialog', 'herald', [el('div', 'herald-veil'), el('div', 'herald-safe', [], { 'aria-hidden': 'true' }), el('div', 'herald-seed', [el('i'), el('i'), el('i')], { 'aria-hidden': 'true' }), back, canvas, fore, live], { 'aria-labelledby': `${id}-t`, 'aria-describedby': `${id}-d`, closedby: 'closerequest' });
  go.addEventListener('click', () => on.act()); shut.addEventListener('click', () => on.close('button')); rows.addEventListener('click', (e) => { const b = e.target.closest('button[data-row]'); if (b) on.row(+b.dataset.row); });
  return { dialog, safe: dialog.querySelector('.herald-safe'), page, front, back, fore, canvas, scroll, title, rows: [...rows.children], go, shut, kind, live, head: scroll.firstChild, note: scroll.querySelector('.herald-note') };
}
