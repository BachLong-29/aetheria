import { readFileSync } from 'node:fs';
import { toEmblem } from './emblems';

describe('toEmblem', () => {
  it('finds the model of an emoji, whatever its variant', () => {
    expect(toEmblem('📝')).toBe('memo');
    expect(toEmblem('🏋️')).toBe('dumbbell');
    expect(toEmblem('🏋🏽‍♀️')).toBe('dumbbell');
    expect(toEmblem('❤️')).toBe('heart');
  });

  it('finds the model of bundled artwork by any of its names', () => {
    expect(toEmblem('bell')).toBe('bell');
    expect(toEmblem('GiSpellBook')).toBe('book');
  });

  it('has none for other icons, uploads and unknown names', () => {
    for (const icon of ['🧹', '👩‍💻', 'fire', 'https://x.test/icons/bell.png', 'nope', '', null]) {
      expect(toEmblem(icon)).toBeNull();
    }
  });

  it('only names emblems the world has modelled', () => {
    const world = readFileSync('public/living-world/world/engine/emblems.js', 'utf8');
    for (const icon of [
      '📜',
      '🫧',
      '⚽',
      '📝',
      '🏆',
      '🔔',
      '📺',
      '📖',
      '💻',
      '🎵',
      '🏋',
      '❤',
      '⭐',
    ]) {
      expect(world).toContain(`\n  ${toEmblem(icon)}: (k)`);
    }
  });
});
