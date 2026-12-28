import {
  cleanIconText,
  isNameLike,
  isUploadedIcon,
  resolveIconColor,
  resolveIconSrc,
} from '@/components/common/icon-registry';

/** The icon as the 3D world draws it: an emoji, or artwork that may be painted in one colour. */
export type WorldArt = { text: string } | { src: string; mask: boolean; color: string };

const UNKNOWN_GLYPH = '◆';
const INK = '#6d4fc2';

/** The registry's colours are app tokens; the world has a light theme and draws on a canvas. */
const TOKEN_COLORS: Record<string, string> = {
  'var(--gold)': '#b9820f',
  'var(--violet)': '#6d4fc2',
  'var(--cyan)': '#0f8a93',
  'var(--rose)': '#c94f82',
  'var(--warning)': '#d9731a',
};

/** Same rules as `<Icon>`: known artwork, then an uploaded image, then the emoji itself. */
export function toWorldArt(icon: string | null | undefined): WorldArt {
  const src = resolveIconSrc(icon);
  if (src) {
    const mask = !isUploadedIcon(icon) && !src.toLowerCase().endsWith('.png');
    return { src, mask, color: TOKEN_COLORS[resolveIconColor(icon) ?? ''] ?? INK };
  }
  const text = icon ? cleanIconText(icon) : '';
  return { text: !text || isNameLike(text) ? UNKNOWN_GLYPH : (icon as string).trim() };
}
