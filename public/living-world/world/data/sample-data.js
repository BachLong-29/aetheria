// ─────────────────────────────────────────────────────────────────────────────
// SAMPLE DATA, all made up. Shown when the page is opened on its own; in the app the person's own data
// takes its place (see adapter.js). The shapes below are the contract. This file is public: keep it fictional.
// ─────────────────────────────────────────────────────────────────────────────
import { addDays, dayKey } from '../state/clock.js';

/** Always opens as "today". */
const DAY = [
  { title: 'Team breakfast', time: '09:30', mins: 60, icon: 'bell', kind: 'event', tone: 'rose' },
  { title: 'Science fair', time: '13:00', mins: 540, icon: 'trophy', kind: 'event', tone: 'cream' },
  { title: 'Water the plants', time: '17:30', mins: 60, icon: 'bubbles', rank: 'C', done: true },
  { title: 'Sort the bookshelf', time: '21:00', mins: 60, icon: 'scroll', rank: 'B' },
  { title: 'Write a letter', time: '21:00', mins: 30, icon: 'scroll', rank: 'A' },
  { title: 'Football', time: '21:00', mins: 30, icon: 'ball', rank: 'D', done: true },
  { title: 'Movie night', time: '22:30', mins: 30, icon: 'screen', kind: 'event', tone: 'violet' },
  { title: 'Plan the trip', time: '23:30', mins: 60, icon: 'memo', rank: 'A' },
];
const pick = (i, time, done = true) => ({ ...DAY[i], time: time || DAY[i].time, done });
/** Neighbouring days, matching the dots of the week strip: 4, 4+1, 4+3, 4, 4+1. */
const NEIGHBOURS = {
  '-6': [pick(2, '08:00'), pick(3, '14:00'), pick(5)],
  '-5': [pick(2, '08:30'), pick(3, '10:30'), pick(4, '15:00'), pick(5)],
  '-4': [pick(2, '07:30'), pick(3, '11:00'), pick(4, '14:30'), pick(5), pick(7, '22:30')],
  '-3': [pick(2, '08:00'), pick(3, '10:15'), pick(7, '11:15'), pick(4, '14:00'), pick(4, '16:00'), pick(5, '20:00'), pick(7, '22:00')],
  '-2': [pick(2), pick(3), pick(4, '15:30'), pick(5)],
  '-1': [pick(2, '09:00'), pick(3, '11:00'), pick(4, '14:00'), pick(5), pick(7, '23:00', false)],
  1: [pick(2, '09:00', false), pick(3, '10:30', false), pick(4, '15:00', false), pick(5, '20:30', false)],
  2: [pick(2, '08:00', false), pick(7, '11:00', false), pick(4, '14:30', false)],
};
let n = 0;
const stamp = (list, date) => list.map((q) => ({ id: `s${++n}`, kind: 'quest', done: false, ...q, date }));

export function sampleState(today = dayKey()) {
  n = 0;
  const days = { [today]: stamp(DAY, today) };
  for (const k in NEIGHBOURS) days[addDays(today, +k)] = stamp(NEIGHBOURS[k], addDays(today, +k));
  return {
    version: 1,
    sample: true,
    seededOn: today,
    profile: {
      name: 'Alex Rivers', firstName: 'Alex', title: 'The Wanderer', portrait: null,
      level: 4, exp: 640, expNext: 1200, streak: 3, shields: 1, coins: 1250, gems: 5,
      stats: [{ key: 'DIS', value: 6 }, { key: 'WIS', value: 6 }, { key: 'END', value: 5 }, { key: 'COM', value: 7 }, { key: 'SER', value: 6 }],
    },
    days,
    projects: [
      { id: 'piano', name: 'Piano', done: 0, total: 0, tone: '#31b7c7', shape: 'piano' },
      { id: 'tree', name: 'Tree house', done: 2, total: 2, tone: '#ee6f95', shape: 'strux' },
      { id: 'stars', name: 'Star chart', done: 0, total: 0, tone: '#f0a35e', shape: 'atom' },
      { id: 'game', name: 'Board game', done: 0, total: 0, tone: '#5cc78f', shape: 'castle' },
      { id: 'skills', name: 'Workshop', done: 0, total: 0, tone: '#9a7cd6', shape: 'forge' },
      { id: 'rocket', name: 'Paper rocket', done: 5, total: 8, tone: '#e0a21f', shape: 'rocket' },
      { id: 'globe', name: 'Snow globe', done: 6, total: 6, tone: '#4ecd95', shape: 'orb' },
    ],
    relics: [
      { id: 'master', name: 'Master', shape: 'master', earned: true },
      { id: 'love', name: 'Kindness', shape: 'love', earned: false },
      { id: 'update', name: 'Fresh start', shape: 'update', earned: false },
      { id: 'vibe', name: 'Good mood', shape: 'vibe', earned: false },
      { id: 'senior', name: 'Mentor', shape: 'senior', earned: false },
      { id: 'cooking', name: 'First feast', shape: 'cooking', earned: false },
      { id: 'perfect', name: 'Perfect Day', shape: 'perfect', earned: false, rule: 'Clear every quest in one day' },
    ],
    shop: [
      { id: 'coffee', name: 'Good coffee', desc: 'The one from the corner.', rarity: 'common', coins: 80, gems: 0, stock: null, minLevel: null, minRank: null, lock: null, icon: null, art: { text: '☕' } },
      { id: 'game', name: 'An evening of games', desc: '', rarity: 'rare', coins: 250, gems: 0, stock: 3, minLevel: null, minRank: null, lock: null, icon: null, art: { text: '🎮' } },
      { id: 'book', name: 'A new book', desc: '', rarity: 'epic', coins: 400, gems: 2, stock: null, minLevel: null, minRank: null, lock: null, icon: 'book', art: { text: '📖' } },
      { id: 'trip', name: 'Weekend away', desc: '', rarity: 'legendary', coins: 5000, gems: 20, stock: 1, minLevel: 40, minRank: null, lock: 'level', icon: null, art: { text: '🏕' } },
    ],
    // Money in the wallet's own currency. `recent` is newest first. The app's own version is made in features/living/utils/world-treasury.ts.
    treasury: {
      currency: 'VND',
      wallets: [
        { id: 'bank', name: 'River Bank', type: 'bank', color: '#4f8fe0', currency: 'VND', balance: 18500000 },
        { id: 'purse', name: 'Pocket cash', type: 'cash', color: '#c98a4a', currency: 'VND', balance: 1350000 },
        { id: 'pay', name: 'Moon Pay', type: 'ewallet', color: '#c05fd0', currency: 'VND', balance: 4200000 },
      ],
      budgets: [
        { id: 'food', categoryId: 'food', name: 'Food', limit: 4000000, spent: 2350000 },
        { id: 'ride', categoryId: 'ride', name: 'Transport', limit: 1000000, spent: 260000 },
        { id: 'home', categoryId: 'home', name: 'Home', limit: 3000000, spent: 2620000 },
        { id: 'fun', categoryId: 'fun', name: 'Fun', limit: 1200000, spent: 1480000 },
        { id: 'learn', categoryId: 'learn', name: 'Learning', limit: 1500000, spent: 600000 },
      ],
      categories: [
        { id: 'food', name: 'Food', type: 'expense', art: { text: '🍜' } }, { id: 'ride', name: 'Transport', type: 'expense', art: { text: '🛵' } }, { id: 'home', name: 'Home', type: 'expense', art: { text: '🏠' } }, { id: 'fun', name: 'Fun', type: 'expense', art: { text: '🎬' } }, { id: 'learn', name: 'Learning', type: 'expense', art: { text: '📚' } },
        { id: 'pay', name: 'Salary', type: 'income', art: { text: '💼' } }, { id: 'gift', name: 'Gift', type: 'income', art: { text: '🎁' } },
      ],
      recent: [
        { id: 't1', type: 'expense', amount: 65000, walletId: 'purse', categoryId: 'food', note: 'Noodles', date: today },
        { id: 't2', type: 'expense', amount: 320000, walletId: 'pay', categoryId: 'fun', note: 'Cinema', date: addDays(today, -1) },
        { id: 't3', type: 'expense', amount: 48000, walletId: 'pay', categoryId: 'ride', note: '', date: addDays(today, -1) },
        { id: 't4', type: 'income', amount: 12000000, walletId: 'bank', categoryId: 'pay', note: 'This month', date: addDays(today, -3) },
        { id: 't5', type: 'expense', amount: 1850000, walletId: 'bank', categoryId: 'home', note: 'Rent share', date: addDays(today, -4) },
        { id: 't6', type: 'expense', amount: 240000, walletId: 'purse', categoryId: 'food', note: 'Groceries', date: addDays(today, -5) },
        { id: 't7', type: 'income', amount: 500000, walletId: 'purse', categoryId: 'gift', note: '', date: addDays(today, -6) },
        { id: 't8', type: 'expense', amount: 350000, walletId: 'bank', categoryId: 'learn', note: 'Drawing class', date: addDays(today, -7) },
      ],
    },
    market: { label: 'SJC gold', buy: '1.000.000₫', sell: '1.100.000₫' },
    announcement: {
      id: 'first-light-2027', kind: 'Season news', title: 'The Year of First Light', until: '2027-01-07', gift: { coins: 500, gems: 5 }, claimed: null,
      text: '2027 is at the gate. Your streak, your coins and your relics come along, and the dawn has sent a small gift ahead.',
      rows: [{ icon: 'gift', title: 'New Year gift' }, { icon: 'relic', title: 'The Perfect Day relic', open: 'relic' }, { icon: 'moon', title: 'Plan tomorrow tonight', open: 'tomorrow' }],
    },
    wisdom: { text: 'Every quest completed is a step toward the hero you’re becoming.', by: 'The Oracle' },
  };
}
