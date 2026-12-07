/**
 * The background a piece of UI sits on. Pages sit on `bg.canvas`; route sheets,
 * the bottom `Sheet` and other overlays sit on their own background (`bg.elevated`).
 * The screen wrappers paint it and the edge fades dissolve into it, so a fade always
 * starts from the exact color of its own container, in both themes.
 *
 * Route screens get it from their Stack: `stackScreenLayout` provides the screen's
 * `contentStyle` background (see `useSurfaceScreenOptions`). Outside any provider the
 * surface is the page canvas.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { useUnistyles } from 'react-native-unistyles';

/** A themed background role from `theme.colors.bg`. */
export type Surface = 'canvas' | 'elevated';

/** The surface's resolved color; `null` = the page canvas of the active theme. */
const SurfaceColorContext = createContext<string | null>(null);

export interface SurfaceProviderProps {
  /** Background color of the container, from a theme token. */
  color: string;
  children: ReactNode;
}

export function SurfaceProvider({ color, children }: SurfaceProviderProps) {
  return <SurfaceColorContext.Provider value={color}>{children}</SurfaceColorContext.Provider>;
}

/**
 * Background color of the surrounding container: the given surface's token, else the
 * nearest `SurfaceProvider`, else the page canvas. Subscribes to the theme so it
 * repaints on a theme change.
 */
export function useSurfaceColor(surface?: Surface): string {
  const { theme } = useUnistyles();
  const provided = useContext(SurfaceColorContext);
  if (surface) return theme.colors.bg[surface];
  return provided ?? theme.colors.bg.canvas;
}
