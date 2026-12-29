// The announcement in the header: the button, the words for this moment, and what its actions do in the app.
// The announcement itself is a separate, reusable piece in ../../announcement.
import { html, memo, useStore, useEffect, cx, world } from './kit.js';
import { actions, get, set, toast } from '../state/store.js';
import { dayKey, addDays, fromKey } from '../state/clock.js';

const day = (key) => fromKey(key).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/** Turns the stored announcement into what is said today: the gift may be open, claimed or over, the relic asleep or awake. */
function words() {
  const s = get(), a = s.announcement, open = dayKey() <= a.until, relic = s.relics?.find((r) => r.id === 'perfect'), { coins, gems } = a.gift, text = { gift: a.claimed ? `Claimed on ${day(a.claimed)}.` : open ? `Yours until ${day(a.until)}.` : `It was open until ${day(a.until)}.`, relic: relic?.earned ? 'You woke it. It shines in your crown.' : 'Clear every quest in a single day to wake it.', moon: 'Set the first quest of the new day before you rest.' };
  return { id: a.id, kind: a.kind, title: a.title, text: a.text, rows: a.rows.map((r) => ({ icon: r.icon, title: r.title, text: r.text || text[r.icon] || '', action: r.open, chips: r.icon === 'gift' ? [{ kind: 'coins', text: `${coins} coins` }, { kind: 'gems', text: `${gems} gems` }] : undefined })),
    action: a.claimed || !open ? { label: 'Back to your day' } : { label: 'Claim the gift', done: 'Gift claimed', next: 'Back to your day', failed: 'That did not work. Try again', said: `Gift claimed: ${coins} coins and ${gems} gems were added.` } };
}
const quality = () => { const s = get(); return s.prefs.detail === 'flat' || s.engine === 'off' ? 'flat' : world.current?.engine.tier.name || (matchMedia('(pointer: coarse)').matches ? 'light' : 'high'); };
const GO = { relic: () => actions.openRelic('perfect'), tomorrow: () => { actions.selectDay(addDays(dayKey(), 1)); actions.dialog('add'); } };

let ready = null, flat = null, gift = null, then = null, paused = false;
/** Loads the announcement once. Turning 3D off or on in the settings makes a fresh one of the right kind. */
function load() { const f = quality() === 'flat'; if (ready && f !== flat) { ready.then((n) => n.dispose()); ready = null; } flat = f; return (ready ||= make().catch((e) => { ready = null; throw e; })); }
const make = () => import('../../announcement/index.js').then(({ createAnnouncement }) => createAnnouncement({
  quality, calm: () => get().prefs.motion === 'calm',
  onOpen() { const e = world.current?.engine; paused = e?.paused; if (e) e.paused = true; actions.seenNews(); }, // the isle holds its breath, so the whole graphics budget goes to the announcement
  async onAct(n) { const a = get().announcement; if (a.claimed || dayKey() > a.until) { n.close('done'); return false; } gift = await actions.claimGift(); if (!gift) n.close('done'); return !!gift; },
  onRow(row, n) { then = GO[row.action]; n.close('row'); },
  onClosed() { const e = world.current?.engine; if (e) e.paused = paused; set({ news: false }); if (gift) actions.landGift(gift); then?.(); gift = then = null; },
})).then((n) => { if (window.aetheria) window.aetheria.news = n; n.opt.mute = !!window.__mute; return n; });
/** Everything heavy is made ahead, as soon as someone reaches for the button. */
export const warm = () => { if (get().engine !== 'loading') load().then((n) => n.state === 'closed' && n.prepare(words())).catch(() => {}); }; // a failure is told when someone really asks
export async function openNews() { if (get().news) return; set({ news: true }); try { await (await load()).open(words()); } catch (e) { console.error(e); set({ news: false }); toast({ text: 'The news did not load. Try again in a moment' }); } }

const STAR = html`<svg className="news-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.3 8.2 8.2 2.3-8.2 2.3L12 22.5l-2.3-8.2L1.5 12l8.2-2.3z" fill="#ffe2a0" /><path d="M12 1.5l2.3 8.2L12 12zM22.5 12l-8.2 2.3L12 12zM12 22.5l-2.3-8.2L12 12zM1.5 12l8.2-2.3L12 12z" fill="#e59a2a" /></svg>`;
export const NewsButton = memo(({ mobile }) => {
  const a = useStore((s) => s.announcement), on = useStore((s) => s.engine) === 'on', busy = useStore((s) => s.news); useStore((s) => s.today); useStore((s) => s.prefs.seenNews);
  useEffect(() => { if (!on || !a) return undefined; const t = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => load().catch(() => {})), 2500); return () => clearTimeout(t); }, [on, !!a]); // only the code, not the 3D parts
  if (!a) return null; const seen = get().prefs.seenNews === a.id, waiting = !seen || (!a.claimed && dayKey() <= a.until);
  return html`<button className=${cx('news', !seen && 'is-new')} aria-haspopup="dialog" aria-busy=${busy || undefined} aria-label=${`${a.kind}: ${a.title}${seen ? '' : ', new'}`} onPointerEnter=${warm} onFocus=${warm} onPointerDown=${warm} onClick=${openNews}>${STAR}${!mobile && html`<span>News</span>`}${waiting && html`<em aria-hidden="true">1</em>`}</button>`;
});
