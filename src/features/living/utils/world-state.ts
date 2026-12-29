import { profileToCharacter } from '@/features/dashboard/utils/character.utils';
import type {
  CalendarItem,
  GoalDTO,
  GoldPriceResponse,
  ProjectDTO,
  Reward,
  TaskColor,
  UserProfileData,
} from '@/types';
import { toEmblem, type Emblem } from './emblems';
import { toWorldArt, type WorldArt } from './world-art';
import { toWorldShop } from './world-shop';
import type { WorldTreasury } from './world-treasury';
import type { Announcement } from '@/types/announcement';

export { toWorldArt, type WorldArt };

export interface WorldQuest {
  id: string;
  kind: 'quest' | 'event';
  title: string;
  date: string;
  /** HH:MM */
  time: string;
  mins: number;
  done: boolean;
  /** The world's modelled emblem for this icon; without one, `art` itself is given depth. */
  icon: Emblem | null;
  art: WorldArt;
  tone: 'rose' | 'violet' | 'cyan' | 'cream';
}

const PROJECT_TONES: Record<TaskColor, string> = {
  gold: '#e0a21f',
  mint: '#4ecd95',
  violet: '#9a7cd6',
  cyan: '#31b7c7',
  rose: '#ee6f95',
  amber: '#f0a35e',
  blue: '#5f8fe0',
};

const EVENT_TONES: Record<string, WorldQuest['tone']> = {
  rose: 'rose',
  violet: 'violet',
  blue: 'violet',
  cyan: 'cyan',
  mint: 'cyan',
};

const MONUMENTS = ['orb', 'rocket', 'atom', 'castle', 'strux', 'forge', 'piano'];
const RELICS = ['master', 'love', 'update', 'vibe', 'senior', 'cooking', 'perfect'];
/** The sky holds this many project islands and relics before they crowd each other. */
const MAX_PLACES = 7;

/** Google hands out a 96px avatar by default; the size is part of its URL. */
export function largeAvatar(url: string | null | undefined): string | null {
  if (!url) return null;
  return /googleusercontent\.com/.test(url) ? url.replace(/=s\d+(-c)?$/, '=s800-c') : url;
}

/**
 * An item's id in the world. The calendar gives a habit one id per day, however many times it is on;
 * there each time needs its own place.
 */
export function worldId(item: CalendarItem): string {
  return item.sourceType === 'habit' ? `${item.id}:${item.startTime}` : item.id;
}

/** Every date in `dates` gets a list, empty when nothing is planned. Untimed items have no place. */
export function toWorldDays(
  items: readonly CalendarItem[],
  dates: readonly string[],
): Record<string, WorldQuest[]> {
  const days: Record<string, WorldQuest[]> = Object.fromEntries(dates.map((date) => [date, []]));
  for (const item of items) {
    if (!item.startTime) continue;
    days[item.date]?.push({
      id: worldId(item),
      kind: item.sourceType === 'event' ? 'event' : 'quest',
      title: item.title,
      date: item.date,
      time: item.startTime,
      mins: item.duration,
      done: item.status === 'done',
      icon: toEmblem(item.icon),
      art: toWorldArt(item.icon),
      tone: EVENT_TONES[item.color] ?? 'cream',
    });
  }
  return days;
}

/** Unfinished first, so what is being worked on is never the part that does not fit. */
export function toWorldProjects(projects: readonly ProjectDTO[]) {
  const finished = (p: ProjectDTO) =>
    p.status === 'completed' || (p.totalTasks > 0 && p.doneTasks >= p.totalTasks);
  return projects
    .filter((p) => p.status !== 'archived')
    .sort((a, b) => Number(finished(a)) - Number(finished(b)))
    .slice(0, MAX_PLACES)
    .map((p, i) => ({
      id: p.id,
      name: p.name,
      done: p.doneTasks,
      total: p.totalTasks,
      art: toWorldArt(p.icon),
      tone: PROJECT_TONES[p.color] ?? PROJECT_TONES.violet,
      shape: MONUMENTS[i % MONUMENTS.length],
    }));
}

function toWorldRelics(goals: readonly GoalDTO[]) {
  const earned = (g: GoalDTO) => g.status === 'completed';
  return goals
    .filter((g) => g.status !== 'archived')
    .sort((a, b) => Number(earned(b)) - Number(earned(a)))
    .slice(0, MAX_PLACES)
    .map((g, i) => ({
      id: g.id,
      name: g.title,
      shape: RELICS[i % RELICS.length],
      earned: earned(g),
    }));
}

function toWorldMarket(gold: GoldPriceResponse | null | undefined) {
  const sjc = gold?.prices.find((p) => p.goldType === 'sjc');
  if (!sjc) return null;
  const vnd = (value: number) => `${value.toLocaleString('vi-VN')}₫`;
  return { label: 'SJC gold', buy: vnd(sjc.buyPrice), sell: vnd(sjc.sellPrice) };
}

interface WorldSource {
  profile: UserProfileData;
  avatar: string | null | undefined;
  items: readonly CalendarItem[];
  dates: readonly string[];
  projects: readonly ProjectDTO[];
  goals: readonly GoalDTO[];
  gold: GoldPriceResponse | null | undefined;
  /** null: they could not be loaded. */
  rewards: readonly Reward[] | null;
  treasury: WorldTreasury | null;
  /** null: it could not be loaded, so there is no News button. */
  announcement: Announcement | null;
  /** The Finance pages' own switch: amounts hidden there are hidden here. */
  hideMoney: boolean;
}

/** The whole state the 3D world opens on: the shape of its `data/sample-data.js`. */
export function toWorldState(source: WorldSource) {
  const { profile } = source;
  const char = profileToCharacter(profile);
  return {
    version: 1,
    profile: {
      name: char.name,
      firstName: char.name.split(' ')[0] || char.name,
      title: char.title,
      portrait: largeAvatar(source.avatar),
      level: char.level,
      exp: char.xp,
      expNext: Math.max(char.xpNext, 1),
      streak: char.streak,
      shields: profile.streakShields ?? 0,
      coins: char.coins,
      gems: char.gems,
      stats: char.stats.map(({ key, value }) => ({ key, value })),
      /** `profileToCharacter` gives percentages. */
      statMax: 100,
    },
    days: toWorldDays(source.items, source.dates),
    projects: toWorldProjects(source.projects),
    relics: toWorldRelics(source.goals),
    market: toWorldMarket(source.gold),
    shop:
      source.rewards &&
      toWorldShop(source.rewards, {
        level: char.level,
        rank: char.rank,
        coins: char.coins,
        gems: char.gems,
      }),
    treasury: source.treasury,
    announcement: source.announcement,
    hideMoney: source.hideMoney,
    wisdom: {
      text: 'Every quest completed is a step toward the hero you’re becoming.',
      by: 'The Oracle',
    },
  };
}

export type WorldState = ReturnType<typeof toWorldState>;
