/**
 * Theme-aware visual background for native Stack headers: the screen's own surface,
 * nearly opaque under the bar, fading to the same color, clear. The header renders
 * outside the screen's tree, so the surface is passed in (`useSurfaceScreenOptions`
 * keeps it in step with the screen's `contentStyle`).
 */
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { fadeStops, type Surface, useSurfaceColor } from '../Surface';

/** Under the bar the content still shows through a little, like the system's material. */
const HEADER_OPACITY = 0.94;

export interface NavigationHeaderBackgroundProps {
  /** Background of the screen under the header. @default 'canvas' */
  surface?: Surface;
}

export function NavigationHeaderBackground({
  surface = 'canvas',
}: NavigationHeaderBackgroundProps) {
  const color = useSurfaceColor(surface);

  return (
    <LinearGradient
      colors={fadeStops(color, HEADER_OPACITY)}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}
