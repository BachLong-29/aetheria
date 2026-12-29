/** The season news shown in Living mode, with what this user has done about it. */
export interface Announcement {
  id: string;
  kind: string;
  title: string;
  text: string;
  /** Last day the gift can be claimed, YYYY-MM-DD in the user's timezone. */
  until: string;
  gift: { coins: number; gems: number };
  /** `open` names somewhere in the world the row leads to. */
  rows: { icon: 'gift' | 'relic' | 'moon'; title: string; open?: 'relic' | 'tomorrow' }[];
  /** The day the gift was claimed, or null. */
  claimed: string | null;
}
