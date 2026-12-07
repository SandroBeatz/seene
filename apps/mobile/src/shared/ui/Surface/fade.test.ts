import { describe, expect, it } from '@jest/globals';
import { darkTheme, lightTheme } from '@/shared/theme/themes';
import { fadeStops, withAlpha } from './fade';

describe('withAlpha', () => {
  it('keeps the hue of a hex color', () => {
    expect(withAlpha('#161618', 0)).toBe('rgba(22, 22, 24, 0)');
    expect(withAlpha('#fff', 0.5)).toBe('rgba(255, 255, 255, 0.5)');
    expect(withAlpha('#0B0B0C80', 1)).toBe('rgba(11, 11, 12, 1)');
  });
  it('replaces the alpha of an rgb()/rgba() color', () => {
    expect(withAlpha('rgba(22, 22, 24, 0.92)', 0)).toBe('rgba(22, 22, 24, 0)');
    expect(withAlpha('rgb(1,2,3)', 0.3)).toBe('rgba(1, 2, 3, 0.3)');
  });
  it('leaves unknown formats solid', () => {
    expect(withAlpha('white', 0)).toBe('white');
  });
});

describe('fadeStops', () => {
  it('fades every background surface into itself, never into black', () => {
    for (const theme of [lightTheme, darkTheme]) {
      for (const color of Object.values(theme.colors.bg)) {
        const [solid, clear] = fadeStops(color);
        const rgb = withAlpha(color, 1).replace(/, 1\)$/, '');
        expect(solid).toBe(`${rgb}, 1)`);
        expect(clear).toBe(`${rgb}, 0)`);
      }
    }
  });
});
