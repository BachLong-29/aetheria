// ─────────────────────────────────────────────────────────────────────────────
// Where the data comes from. The rest of the world only talks to this file.
//
// Inside the app (in its frame) the app sends the person's own data, already in the shape of
// sampleState(), over postMessage:
//   world → app   living-world:hello          the world is ready to receive
//   world → app   living-world:day  { day }   another day is being looked at, load the weeks around it
//   world → app   living-world:open { id }    an item was opened (null: closed), send what is known of it
//   world → app   living-world:tick { id, done }  an item was ticked or reopened, save it
//   world → app   living-world:create { what }  open the app's dialog for: assistant, note, task, quest, habit, transaction
//   world → app   living-world:shortcut { key }  Ctrl/⌘ + Shift + key, which the app listens for
//   world → app   living-world:redeem { id }   spend coins/gems on a reward
//   world → app   living-world:claim-gift      take the announcement's gift
//   app → world   living-world:gift-claimed { ok, retry }  how that went
//   world → app   living-world:hide-money { hidden }  amounts hidden or shown, on the Finance pages too
//   app → world   living-world:redeemed { id, ok, reason }  how that went; the new balance comes with the data
//   app → world   living-world:ticked { id, done, ok, reward, reason }  how that went. The tick itself shows
//                                             through living-world:data, at once and before it is saved
//   app → world   living-world:details { id, details }  its rows, note, sessions and photos; null when they
//                                             could not be loaded (see features/living/utils/item-details.ts)
//   app → world   living-world:data { data }  the whole state, sent again whenever something changes
// Nothing else can be changed there (see state/store.js).
//
// Opened on its own it keeps the sample data in this browser.
// ─────────────────────────────────────────────────────────────────────────────
import { sampleState } from './sample-data.js';
import { dayKey } from '../state/clock.js';

const KEY = 'aetheria.living-world.v1', PREFS = 'aetheria.living-world.prefs';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep going in memory */ } };
const framed = window.parent !== window;
const tellApp = (msg) => window.parent.postMessage(msg, window.location.origin);

export const adapter = {
  live: framed,

  async load() {
    if (framed) return new Promise((resolve) => {
      let first = true;
      addEventListener('message', (e) => { if (e.source !== window.parent || e.origin !== window.location.origin) return; if (e.data?.type === 'living-world:details') this.onDetails?.(e.data.id, e.data.details); if (e.data?.type === 'living-world:ticked') this.onTicked?.(e.data); if (e.data?.type === 'living-world:redeemed') this.onRedeemed?.(e.data); if (e.data?.type === 'living-world:gift-claimed') this.onGiftClaimed?.(e.data); if (e.data?.type !== 'living-world:data') return; if (first) { first = false; resolve(e.data.data); } else this.onData?.(e.data.data); });
      tellApp({ type: 'living-world:hello' });
    });
    const today = dayKey(), saved = read(KEY);
    if (saved?.version === 1 && saved.days) { // an old visit: keep everything and open a fresh sample day if today is empty
      if (!saved.days[today] && saved.sample) { const next = sampleState(today); saved.days[today] = next.days[today].map((q) => ({ ...q, id: `${today}-${q.id}` })); }
      if (!saved.shop) saved.shop = sampleState(today).shop; // saved before the Market existed
      if (!saved.treasury) saved.treasury = sampleState(today).treasury; // … or the Treasury
      if (!saved.announcement) saved.announcement = sampleState(today).announcement; // … or the News
      return saved;
    }
    return sampleState(today);
  },

  /** Set by main.js: takes every later version of the data. */
  onData: null,
  /** Set by main.js: takes the details of an item. */
  onDetails: null,
  /** Set by main.js: takes how saving a tick went. */
  onTicked: null,
  /** Set by main.js: takes how redeeming a reward went. */
  onRedeemed: null,
  /** Set while a claim is being saved: takes how it went. */
  onGiftClaimed: null,
  claimGift() { return new Promise((resolve) => { this.onGiftClaimed = (answer) => { this.onGiftClaimed = null; resolve(answer); }; tellApp({ type: 'living-world:claim-gift' }); }); },
  hideMoney(hidden) { tellApp({ type: 'living-world:hide-money', hidden }); },
  redeem(id) { tellApp({ type: 'living-world:redeem', id }); },
  tick(id, done) { tellApp({ type: 'living-world:tick', id, done }); },
  create(what) { tellApp({ type: 'living-world:create', what }); },
  shortcut(key) { tellApp({ type: 'living-world:shortcut', key }); },
  opened(id) { if (framed) tellApp({ type: 'living-world:open', id }); },
  lookingAt(day) { if (framed) tellApp({ type: 'living-world:day', day }); },

  async push(type, payload, whole) { if (framed) return; clearTimeout(this.t); this.t = setTimeout(() => write(KEY, whole()), 250); },

  reset() { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } return sampleState(dayKey()); },
  prefs: { load: () => read(PREFS) || {}, save: (p) => write(PREFS, p) },
};
