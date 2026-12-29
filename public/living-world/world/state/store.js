// Application state. One small observable store: UI and world both listen, neither owns the data.
import { adapter } from '../data/adapter.js';
import { dayKey, addDays, landOf, toHours, nowHours } from './clock.js';
import { rewardOf, rankFor, gain, daySummary, quests, countsFor } from './rules.js';

let state = { ready: false, place: 'day', day: dayKey(), today: dayKey(), live: true, land: landOf(Math.max(6, nowHours())).id, openQuest: null, openProject: null, openRelic: null, openReward: null, openVault: null, redeeming: null, details: {}, hoverQuest: null, dialog: null, toasts: [], focus: null, moment: null, minute: 0, sheet: 'peek', engine: 'loading', loadNote: '', loadPct: 0, prefs: { motion: 'full', detail: 'auto' } };
const subs = new Set();
export const get = () => state;
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export function set(patch) { const prev = state; state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }; for (const fn of [...subs]) fn(state, prev); }

/** One-off happenings (rewards, unlocks) that the world animates. They are not state. */
const ears = new Set();
export const onMoment = (fn) => { ears.add(fn); return () => ears.delete(fn); };
const tell = (m) => { for (const fn of ears) fn(m); };

const whole = () => { const { profile, days, projects, relics, market, shop, treasury, announcement, wisdom, sample, seededOn } = state; return { version: 1, profile, days, projects, relics, market, shop, treasury, announcement, wisdom, sample, seededOn }; };
const push = (type, payload) => adapter.push(type, payload, whole);
let tid = 0;
export const toast = (t) => { const id = ++tid; set({ toasts: [{ id, ...t }] }); /* one at a time, so there is only ever one Undo */ setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.undo ? 5600 : 3200); };

const editDay = (key, fn) => set((s) => ({ days: { ...s.days, [key]: fn(s.days[key] || []) } }));
export const findQuest = (id) => { for (const k in state.days) { const q = state.days[k].find((x) => x.id === id); if (q) return q; } return null; };
export const today = () => state.days?.[state.day] || [];

export const actions = {
  async boot() { const data = await adapter.load(), prefs = { ...state.prefs, ...adapter.prefs.load() }; if (adapter.live) prefs.hideMoney = !!data.hideMoney; set({ ...data, prefs, ready: true }); },
  /** Runs all the time the page is open. Carries you over midnight if you were looking at today. */
  tick() { const t = dayKey(), was = state.today; if (t !== was) { set({ today: t }); if (state.day === was) actions.selectDay(t); } const minute = Math.floor(Date.now() / 6e4); if (minute !== state.minute) set({ minute }); },

  // ── Moving around ─────────────────────────────────────────────────────────
  go(place, extra = {}) { set({ place, openQuest: place === 'day' ? state.openQuest : null, openProject: null, openVault: null, ...extra }); },
  setLand: (land) => { if (land !== state.land) set({ land }); },
  setLive: (live) => { if (live !== state.live) set({ live }); },
  selectDay(day) { if (day !== state.day) set({ day, openQuest: null, openVault: null, place: 'day' }); },
  stepDay: (n) => actions.selectDay(addDays(state.day, n)),
  openQuest(id) { set({ openQuest: id, openVault: null, place: 'day' }); },
  openProject(id) { set({ place: id ? 'island' : 'projects', openProject: id, openVault: null }); },
  seenNews() { const a = state.announcement; if (a && state.prefs.seenNews !== a.id) actions.setPrefs({ seenNews: a.id }); },
  /** Sample data: adds the gift once. Resolves to what was added, or null when there is nothing to claim. */
  async claimGift() {
    const a = state.announcement; if (!a || a.claimed || dayKey() > a.until) return null;
    const profile = { ...state.profile, coins: state.profile.coins + a.gift.coins, gems: state.profile.gems + a.gift.gems };
    set({ profile, announcement: { ...a, claimed: dayKey() } }); push('announcement.claim', { id: a.id }); return a.gift;
  },
  landGift(gift) { tell({ type: 'gift', ...gift }); toast({ text: `New Year gift: ${gift.gems} gems and`, coins: gift.coins }); },
  openRelic(id) { set({ place: 'relics', openRelic: id, openVault: null }); },
  openReward(id) { set({ place: 'shop', openReward: id, openVault: null }); },
  /** `w:id` for a wallet, `b:id` for a budget, null to step back. */
  openVault(id) { if (state.treasury) set({ place: 'treasury', openVault: id }); },
  hideMoney(hideMoney) { actions.setPrefs({ hideMoney }); if (adapter.live) adapter.hideMoney(hideMoney); },
  /** Sample data only; the app has its own form. */
  addTransaction({ type, amount, walletId, categoryId, note }) {
    const t = state.treasury, sum = type === 'income' ? amount : -amount, x = { id: `t${Date.now().toString(36)}`, type, amount, walletId, categoryId, note: note.trim(), date: dayKey() };
    set({ treasury: { ...t, wallets: t.wallets.map((w) => (w.id === walletId ? { ...w, balance: w.balance + sum } : w)), budgets: t.budgets.map((b) => (countsFor(b, x) ? { ...b, spent: b.spent + amount } : b)), recent: [x, ...t.recent] }, dialog: null, place: 'treasury', openVault: null });
    push('transaction.create', x); toast({ text: 'Transaction added', undo: () => { set({ treasury: { ...state.treasury, wallets: state.treasury.wallets.map((w) => (w.id === walletId ? { ...w, balance: w.balance - sum } : w)), budgets: state.treasury.budgets.map((b) => (countsFor(b, x) ? { ...b, spent: b.spent - amount } : b)), recent: state.treasury.recent.filter((y) => y.id !== x.id) } }); push('transaction.delete', { id: x.id }); } });
  },
  /** Opened on its own, the sample coins are spent here; in the app see below. */
  redeem(id) {
    const r = state.shop?.find((x) => x.id === id), p = state.profile; if (!r || r.lock || p.coins < r.coins || p.gems < r.gems) return;
    const profile = { ...p, coins: p.coins - r.coins, gems: p.gems - r.gems }, stock = r.stock === null ? null : r.stock - 1;
    const shop = state.shop.map((x) => { const next = x.id === id ? { ...x, stock } : x; return { ...next, lock: next.stock === 0 ? 'soldOut' : next.lock === 'level' || next.lock === 'rank' ? next.lock : profile.coins < next.coins || profile.gems < next.gems ? 'funds' : null }; });
    set({ profile, shop }); push('reward.redeem', { id }); toast({ text: `${r.name} acquired` }); tell({ type: 'redeem', id, rarity: r.rarity });
  },
  hoverQuest: (id) => { if (id !== state.hoverQuest) set({ hoverQuest: id }); },
  dialog: (dialog) => set({ dialog }),

  // ── Quests ────────────────────────────────────────────────────────────────
  toggleQuest(id) {
    const q = findQuest(id); if (!q || q.kind === 'event') return; const r = rewardOf(q), done = !q.done; const before = daySummary(state.days[q.date]);
    editDay(q.date, (d) => d.map((x) => (x.id === id ? { ...x, done } : x))); const { profile, levelled } = gain(state.profile, r, done ? 1 : -1); set({ profile });
    push('quest.update', { id, done }); push('profile.update', profile);
    if (!done) { toast({ text: 'Quest reopened' }); tell({ type: 'reopen', id }); return; }
    tell({ type: 'clear', id, reward: r, levelled }); toast({ text: 'Quest cleared', exp: r.exp, coins: r.coins, undo: () => actions.toggleQuest(id) });
    if (levelled) tell({ type: 'level', level: profile.level });
    if (!before.perfect && daySummary(state.days[q.date]).perfect && q.date === dayKey()) actions.unlockRelic('perfect');
  },
  addQuest({ title, time, mins, icon, date }) {
    const q = { id: `q${Date.now().toString(36)}`, kind: 'quest', title: title.trim(), time, mins, icon, rank: rankFor(mins), done: false, date };
    if (date !== state.day) set({ day: date }); editDay(date, (d) => [...d, q]); push('quest.create', q); toast({ text: 'Quest added' }); set({ place: 'day', openQuest: q.id, dialog: null }); return q;
  },
  moveQuest(id, patch) { // new time or another day
    const q = findQuest(id); if (!q) return; const next = { ...q, ...patch }, back = { time: q.time, date: q.date };
    if (next.date !== q.date) { editDay(q.date, (d) => d.filter((x) => x.id !== id)); editDay(next.date, (d) => [...d, next]); set({ openQuest: null }); toast({ text: `Moved to ${next.date === addDays(dayKey(), 1) ? 'tomorrow' : 'another day'}`, undo: () => actions.moveQuest(id, back) }); } else { editDay(q.date, (d) => d.map((x) => (x.id === id ? next : x))); toast({ text: `Moved to ${next.time}`, undo: () => actions.moveQuest(id, back) }); }
    push('quest.update', { id, ...patch });
  },
  deleteQuest(id) { const q = findQuest(id); if (!q) return; editDay(q.date, (d) => d.filter((x) => x.id !== id)); set({ openQuest: null }); push('quest.delete', { id }); toast({ text: 'Quest deleted', undo: () => { editDay(q.date, (d) => [...d, q]); push('quest.create', q); } }); },

  // ── Projects and relics ───────────────────────────────────────────────────
  projectTask(id, kind) {
    const p = state.projects.find((x) => x.id === id); if (!p || (kind === 'finish' && p.done >= p.total)) return; const next = kind === 'finish' ? { ...p, done: p.done + 1 } : { ...p, total: p.total + 1 }, undo = p;
    set((s) => ({ projects: s.projects.map((x) => (x.id === id ? next : x)) })); push('project.update', { id, done: next.done, total: next.total }); const built = next.total > 0 && next.done === next.total && kind === 'finish';
    tell({ type: 'project', id, built, kind }); toast({ text: built ? `${p.name} is complete` : kind === 'finish' ? 'Task finished' : 'Task added', undo: () => { set((s) => ({ projects: s.projects.map((x) => (x.id === id ? undo : x)) })); push('project.update', undo); } });
  },
  unlockRelic(id) { const r = state.relics.find((x) => x.id === id); if (!r || r.earned) return; set((s) => ({ relics: s.relics.map((x) => (x.id === id ? { ...x, earned: true } : x)) })); push('relic.unlock', { id }); tell({ type: 'relic', id }); if (state.engine !== 'on') toast({ text: `Relic unlocked: ${r.name}` }); },

  // ── Focus ─────────────────────────────────────────────────────────────────
  startFocus(id) { const q = findQuest(id); if (!q) return; const total = Math.min(q.mins || 25, 90) * 60; set({ focus: { id, total, left: total, running: true, since: Date.now() }, dialog: null }); },
  toggleFocus: () => set((s) => (s.focus ? { focus: s.focus.running ? { ...s.focus, left: actions.focusLeft(), running: false } : { ...s.focus, running: true, since: Date.now(), total: s.focus.total } } : {})),
  focusLeft: () => { const f = state.focus; if (!f) return 0; return Math.max(0, f.running ? f.left - (Date.now() - f.since) / 1000 : f.left); },
  endFocus(cleared) { const f = state.focus; set({ focus: null }); if (cleared && f && !findQuest(f.id)?.done) actions.toggleQuest(f.id); },

  // ── Profile and settings ──────────────────────────────────────────────────
  setPortrait(url) { set((s) => ({ profile: { ...s.profile, portrait: url } })); push('profile.update', { portrait: url }); },
  setPrefs(patch) { set((s) => ({ prefs: { ...s.prefs, ...patch } })); adapter.prefs.save(state.prefs); },
  reset() { set({ ...adapter.reset(), day: dayKey(), openQuest: null, openVault: null, dialog: null }); toast({ text: 'Sample data restored' }); },
};
// The person's real data: ticking is saved by the app, anything else that would change it is done on the dashboard.
if (adapter.live) {
  actions.toggleQuest = (id) => { const q = findQuest(id); if (q && q.kind !== 'event') adapter.tick(id, !q.done); };
  /** The app's answer. Only what was really paid is shown: a second tick on the same day pays nothing. */
  actions.ticked = ({ id, done, ok, reward, reason }) => {
    if (!ok) { toast({ text: reason === 'finished' ? 'The whole task is finished. Reopen it on the dashboard.' : 'That was not saved. Check your connection and try again.' }); return; }
    if (!done) { toast({ text: 'Quest reopened' }); tell({ type: 'reopen', id }); return; }
    const paid = reward && (reward.xp > 0 || reward.coins > 0) ? { exp: reward.xp, coins: reward.coins } : null;
    tell({ type: 'clear', id, reward: paid }); toast({ text: 'Quest cleared', exp: paid?.exp || null, coins: paid?.coins || null, undo: () => { if (findQuest(id)?.done) actions.toggleQuest(id); } });
    if (reward?.leveledUp) tell({ type: 'level', level: reward.level });
  };
  for (const k of ['addQuest', 'moveQuest', 'deleteQuest', 'projectTask', 'setPortrait', 'addTransaction']) actions[k] = () => toast({ text: 'View only here. Change it on the dashboard.' });
  actions.unlockRelic = () => {};
  /** The app pays; the new balance arrives with the data. Throws to offer another try. */
  actions.claimGift = async () => {
    const a = state.announcement, { ok, retry } = await adapter.claimGift();
    if (ok) return a.gift; if (retry) throw new Error('The gift was not claimed'); return null;
  };
  actions.redeem = (id) => { if (state.redeeming) return; set({ redeeming: id }); adapter.redeem(id); };
  /** The app's answer. The new balance and stock arrive with the data. */
  actions.redeemed = ({ id, ok, reason }) => {
    set({ redeeming: null }); const r = state.shop?.find((x) => x.id === id);
    if (!ok) { toast({ text: reason || 'That was not redeemed. Check your connection and try again.' }); return; }
    toast({ text: r ? `${r.name} acquired` : 'Reward acquired' }); tell({ type: 'redeem', id, rarity: r?.rarity });
  };
  const { dialog } = actions; actions.dialog = (d) => (d === 'add' || d?.type === 'add' ? dialog('create') : d === 'transaction' ? adapter.create('transaction') : dialog(d));
}
export const clearedThisWeek = (days, keys) => keys.reduce((n, k) => n + quests(days[k]).filter((q) => q.done).length, 0);
export { toHours };
