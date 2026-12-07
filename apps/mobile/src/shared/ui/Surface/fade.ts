/**
 * Color math for edge fades. A fade is one color going from opaque to clear: the
 * clear stop is the *same* color at alpha 0. Fading to `transparent` (black at
 * alpha 0) or to another surface's color tints the band, which shows as a darker
 * strip in the dark theme.
 */

/** `color` at `alpha` (0–1). Accepts `#rgb`, `#rrggbb`, `#rrggbbaa` and `rgb()/rgba()`. */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color.trim());
  if (hex) {
    let digits = hex[1];
    if (digits.length === 3) digits = [...digits].map((c) => c + c).join('');
    const r = parseInt(digits.slice(0, 2), 16);
    const g = parseInt(digits.slice(2, 4), 16);
    const b = parseInt(digits.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*[\d.]+\s*)?\)$/i.exec(
    color.trim(),
  );
  if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
  // Unknown format (named color, PlatformColor string): better solid than a black tint.
  return color;
}

/**
 * Stops for a fade from `color` (at `from` opacity) to the same color, clear.
 * `[from, to]`: reverse them for a band that fades in towards the edge below it.
 */
export function fadeStops(color: string, from = 1): [string, string] {
  return [withAlpha(color, from), withAlpha(color, 0)];
}
