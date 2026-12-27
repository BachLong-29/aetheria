// The clock that everything shares.
// Pure functions only: hours <-> places on the isle. No rendering, no DOM.

export const DAY_START = 6;
export const DAY_END = 24;
const DEG = Math.PI / 180;
export const RAD_PER_HOUR = 17 * DEG; // 18 waking hours cover 306°, the last 54° are the Midnight Gate

/** The four parts of the day, exactly as the existing schedule groups them. */
export const LANDS = [
  { id: 'dawn', label: 'Dawn', range: '06–10', from: 6, to: 10, place: 'Meadow of first light' },
  { id: 'deep', label: 'Deep Work', range: '10–13', from: 10, to: 13, place: 'Crystal library' },
  { id: 'afternoon', label: 'Afternoon', range: '13–17', from: 13, to: 17, place: 'Sunlit lagoon' },
  { id: 'twilight', label: 'Twilight', range: '17–22', from: 17, to: 24, place: 'Lantern garden' },
];

/** Midnight to 06:00 is squeezed into the gate, so the ring closes. Ring hours run 6 → 24 → 27.18 (= 6 again). */
export const NIGHT = 360 / 17 - 18;
export const TURN = 18 + NIGHT;
export const ringHour = (clock) => (clock < DAY_START ? DAY_END + (clock / DAY_START) * NIGHT : clock);
export const clockHour = (ring) => { const r = ((((ring - DAY_START) % TURN) + TURN) % TURN) + DAY_START; return r <= DAY_END ? r : ((r - DAY_END) / NIGHT) * DAY_START; };

/** Angle on the ring for an hour. 15:00 sits at the front of the isle (0 rad), time runs left to right. */
export const angleOf = (hour) => (hour - 15) * RAD_PER_HOUR;
export const hourAt = (angle) => angle / RAD_PER_HOUR + 15;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const toHours = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h + (m || 0) / 60; };
export const toHHMM = (hours) => {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60) % 24, m = ((total % 60) + 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
export const landOf = (hour) => LANDS.find((l) => hour < l.to) || LANDS[3];
export const landById = (id) => LANDS.find((l) => l.id === id);

export const fmtMins = (mins) => {
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
};

/** Local calendar keys. Never toISOString(): that would shift the day outside UTC. */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (key, n) => { const d = fromKey(key); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
export const weekOf = (key) => { // Monday first, like the existing week strip
  const d = fromKey(key); const back = (d.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(key, i - back));
};
export const nowHours = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
export const greeting = (h = nowHours()) => (h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
