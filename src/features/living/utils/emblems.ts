import { cleanIconText, resolveIconSrc } from '@/components/common/icon-registry';

/** Icons that show the same thing as an emblem modelled in the world's `engine/emblems.js`. */
const EMBLEM_ICONS = {
  scroll: ['📜'],
  bubbles: ['🫧'],
  ball: ['⚽'],
  memo: ['📝', '📋', '🗒', '📄', '📃'],
  trophy: ['🏆'],
  bell: ['🔔', 'GiRingingBell'],
  screen: ['📺'],
  book: ['📖', '📚', '📕', '📗', '📘', '📙', 'GiBookshelf', 'GiSpellBook'],
  code: ['💻'],
  music: ['🎵', '🎶'],
  dumbbell: ['🏋'],
  heart: ['❤', '🩷', '💗', '💖', '💓'],
  star: ['⭐', '🌟'],
} as const;

export type Emblem = keyof typeof EMBLEM_ICONS;

const EMBLEM_BY_ICON = new Map<string, Emblem>(
  Object.entries(EMBLEM_ICONS).flatMap(([emblem, icons]) =>
    icons.map((icon) => [icon, emblem as Emblem] as const),
  ),
);

/** Variation selectors, skin tones and the man/woman ending do not change what is shown. */
const EMOJI_VARIANTS = /[\uFE0F\u{1F3FB}-\u{1F3FF}\u2640\u2642]/gu;

/** The emblem for an icon, or `null` when the world has no model of it. */
export function toEmblem(icon: string | null | undefined): Emblem | null {
  if (!icon) return null;
  const emoji = cleanIconText(icon).replace(EMOJI_VARIANTS, '');
  const file = /^\/icons\/(\w+)\.\w+$/.exec(resolveIconSrc(icon) ?? '')?.[1];
  return EMBLEM_BY_ICON.get(emoji) ?? EMBLEM_BY_ICON.get(file ?? '') ?? null;
}
