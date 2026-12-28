// The tablet beside Treasury Isle: everything you own, one wallet or budget up close, and what moved last.
import { html, useStore, useState, useRef, Icon, Bar, cx, usePress } from './kit.js';
import { actions, get } from '../state/store.js';
import { money, spentPct, budgetState, vaultOf, countsFor } from '../state/rules.js';
import { fromKey, dayKey, addDays } from '../state/clock.js';
import { artProps } from './art.js';
import { adapter } from '../data/adapter.js';

const KIND = { bank: ['🏛️', 'Bank'], cash: ['💵', 'Cash'], ewallet: ['📱', 'E-wallet'] };
const LOST = 'This could not be loaded. Close Living mode and open it again.';
const TONE = { fine: '#2fa89a', near: '#e07d18', over: '#d62f58' }, SAY = { fine: '', near: 'Close to the limit', over: 'Over the limit' };
const when = (d) => (d === dayKey() ? 'Today' : d === addDays(dayKey(), -1) ? 'Yesterday' : fromKey(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
const useHide = () => useStore((s) => !!s.prefs.hideMoney);
/** Gold is priced in đồng, so it only adds up with a total in đồng. */
const goldIn = (t) => (t.currency === 'VND' ? t.gold || 0 : 0);
export const totalOf = (t) => t.wallets.filter((w) => w.currency === t.currency).reduce((n, w) => n + w.balance, goldIn(t));
const Art = ({ art, or }) => (!art ? or : art.src ? (art.mask ? html`<span className="app-icon" ...${artProps(art)} />` : html`<img src=${art.src} alt="" />`) : art.text);

function Moves({ t, list, none }) {
  const hide = useHide(); if (!list.length) return html`<p className="hint">${none}</p>`;
  return html`<ul className="moves">${list.slice(0, 8).map((x) => { const c = t.categories.find((y) => y.id === x.categoryId), w = t.wallets.find((y) => y.id === x.walletId), up = x.type === 'income'; return html`<li key=${x.id}><span className="move-pic" aria-hidden="true"><${Art} art=${c?.art} or=${up ? '💰' : '🧾'} /></span><span className="move-text"><b>${x.note || c?.name || (up ? 'Income' : 'Expense')}</b><small>${[when(x.date), w?.name].filter(Boolean).join(', ')}</small></span><em className=${up ? 'in' : 'out'}>${hide ? '' : up ? '+' : '−'}${money(x.amount, w?.currency || t.currency, hide)}</em></li>`; })}</ul>`;
}
function WalletRow({ w }) { const press = usePress(), hide = useHide(), [pic, kind] = KIND[w.type] || KIND.bank; return html`<li><button className="vault" style=${{ '--tone': w.color }} onClick=${() => actions.openVault(`w:${w.id}`)} ...${press}><span className="vault-pic" aria-hidden="true"><${Art} art=${w.art} or=${pic} /></span><span className="vault-text"><b>${w.name}</b><small>${kind}</small></span><em>${money(w.balance, w.currency, hide)}</em></button></li>`; }
function BudgetRow({ b }) { const press = usePress(), state = budgetState(b), pct = spentPct(b); return html`<li><button className=${cx('vault jar', state)} style=${{ '--tone': TONE[state] }} onClick=${() => actions.openVault(`b:${b.id}`)} ...${press}><span className="vault-text"><b>${b.name}</b><${Bar} pct=${pct / 100} tone="var(--tone)" label=${`${pct} percent spent`} />${SAY[state] && html`<small>${SAY[state]}</small>`}</span><em>${pct}%</em></button></li>`; }

/** One wallet or budget, while the camera stands in front of it. */
function Close({ t, id }) {
  const hide = useHide(), x = vaultOf(t, id), jar = id[0] === 'b', cur = x.currency || t.currency, list = t.recent.filter((m) => (jar ? countsFor(x, m) : m.walletId === x.id)), state = jar && budgetState(x), left = jar && x.limit - x.spent;
  return html`<button className="chip back" onClick=${() => actions.openVault(null)}><${Icon} name="left" />Whole isle</button>
    <div className="vault-card" style=${{ '--tone': jar ? TONE[state] : x.color }}><small>${jar ? 'Budget this month' : (KIND[x.type] || KIND.bank)[1]}</small><h3>${x.name}</h3>${jar ? html`<strong>${spentPct(x)}% spent</strong><${Bar} pct=${spentPct(x) / 100} tone="var(--tone)" label=${`${spentPct(x)} percent spent`} /><dl><div><dt>Spent</dt><dd>${money(x.spent, cur, hide)}</dd></div><div><dt>Limit</dt><dd>${money(x.limit, cur, hide)}</dd></div><div><dt>${left < 0 ? 'Over by' : 'Left'}</dt><dd>${money(Math.abs(left), cur, hide)}</dd></div></dl>` : html`<strong>${money(x.balance, cur, hide)}</strong>`}</div>
    <h3 className="vault-head">${jar ? 'Counted here' : 'Recent moves'}</h3>${jar && t.missing?.includes('categories') && html`<p className="hint">Categories could not be loaded, so this list may hold too much.</p>`}<${Moves} t=${t} list=${list} none=${t.missing?.includes('recent') ? LOST : 'Nothing recent here.'} />`;
}

export function TreasuryTablet() {
  const t = useStore((s) => s.treasury), id = useStore((s) => s.openVault), hide = useHide(); if (!t) return null; const open = vaultOf(t, id);
  return html`<header className="tablet-head"><h2>Treasury</h2><span className="head-tools"><button className="round eye" aria-label=${hide ? 'Show amounts' : 'Hide amounts'} aria-pressed=${hide} title=${hide ? 'Show amounts' : 'Hide amounts'} onClick=${() => actions.hideMoney(!hide)}><${Icon} name=${hide ? 'eyeOff' : 'eye'} /></button><button className="btn gold small add" aria-haspopup="dialog" onClick=${() => actions.dialog('transaction')}><${Icon} name="plus" />Add new</button></span></header>
    <div className="tablet-scroll" key=${open ? id : 'all'}>${open ? html`<${Close} t=${t} id=${id} />` : html`<p className="wealth"><small>Total assets</small><strong>${money(totalOf(t), t.currency, hide)}</strong>${t.gold > 0 && html`<small>${goldIn(t) ? 'Gold included' : 'Gold, not included'}: ${money(t.gold, 'VND', hide)}</small>`}${t.missing?.includes('gold') && html`<small>Your gold could not be loaded, so it is not included.</small>`}${t.wallets.some((w) => w.currency !== t.currency) && html`<small>Wallets in other currencies are not included.</small>`}</p>
      <h3 className="vault-head">Wallets</h3>${t.wallets.length ? html`<ul className="vaults">${t.wallets.map((w) => html`<${WalletRow} key=${w.id} w=${w} />`)}</ul>` : html`<p className="hint">No wallets yet.</p>`}
      <h3 className="vault-head">Budgets this month</h3>${t.budgets.length ? html`<ul className="vaults">${t.budgets.map((b) => html`<${BudgetRow} key=${b.id} b=${b} />`)}</ul>` : html`<p className="hint">${t.missing?.includes('budgets') ? LOST : 'No budgets this month.'}</p>`}
      <h3 className="vault-head">Recent transactions</h3><${Moves} t=${t} list=${t.recent} none=${t.missing?.includes('recent') ? LOST : 'No transactions yet.'} />`}</div>`;
}

/** Sample form. In the app its own form opens instead (see actions.dialog). */
export function TransactionForm({ close }) {
  const t = useStore((s) => s.treasury), key = get().openVault, near = vaultOf(t, key), box = useRef(null), of = (type) => t.categories.filter((c) => c.type === type);
  const [f, setF] = useState(() => ({ type: 'expense', amount: '', walletId: (key?.[0] === 'w' && near?.id) || t.wallets[0]?.id, categoryId: (key?.[0] === 'b' && near?.categoryId) || of('expense')[0]?.id, note: '' })), put = (p) => setF((x) => ({ ...x, ...p })), [bad, setBad] = useState(false), n = Number(f.amount);
  const save = (e) => { e.preventDefault(); if (!(n > 0)) { setBad(true); box.current.focus(); return; } actions.addTransaction({ ...f, amount: n }); };
  const choose = (name, list) => html`<div className="choices">${list.map((x) => html`<label key=${x.id} className=${f[name] === x.id ? 'on' : ''}><input type="radio" name=${name} checked=${f[name] === x.id} onChange=${() => put({ [name]: x.id, ...(name === 'type' && { categoryId: of(x.id)[0]?.id }) })} />${x.type && x.art?.text ? `${x.art.text} ` : ''}${x.name}</label>`)}</div>`;
  return html`<form className="sheet-form" onSubmit=${save} noValidate><header><h1>Add transaction</h1><button type="button" className="round" aria-label="Close" onClick=${close}><${Icon} name="close" /></button></header>
    <fieldset><legend>Type</legend>${choose('type', [{ id: 'expense', name: 'Expense' }, { id: 'income', name: 'Income' }])}</fieldset>
    <label className="field"><span>Amount</span><input ref=${box} data-focus inputMode="numeric" value=${f.amount && n.toLocaleString('vi-VN')} placeholder="50.000" aria-invalid=${bad} aria-describedby=${bad ? 't-bad' : undefined} onChange=${(e) => { setBad(false); put({ amount: e.target.value.replace(/\D/g, '').slice(0, 12) }); }} />${bad && html`<em id="t-bad">Enter an amount first.</em>`}</label>
    <fieldset><legend>Wallet</legend>${choose('walletId', t.wallets)}</fieldset><fieldset><legend>Category</legend>${choose('categoryId', of(f.type))}</fieldset>
    <label className="field"><span>Note</span><input maxLength="60" value=${f.note} placeholder="Optional" onChange=${(e) => put({ note: e.target.value })} /></label>
    <footer><p>${adapter.live ? '' : 'Sample only: kept in this browser.'}</p><button className="btn gold" type="submit">Add transaction</button></footer></form>`;
}
