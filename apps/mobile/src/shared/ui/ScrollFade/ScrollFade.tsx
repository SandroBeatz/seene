/**
 * Edge-fade scrim: the "content dissolves at the top and bottom" effect the layout
 * wrappers put over their scroll area (reference IMG_1014). It paints two gradient
 * bands — content fades into its container's surface at each edge — whose strength is
 * driven by a `useScrollFade` result so the top band is absent when unscrolled and
 * the bottom band disappears at the end of the list.
 *
 * Render it as a sibling *after* the scroll view inside a relative parent; it never
 * intercepts touches. Omit the fade shared values to get static, always-on bands.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { fadeStops, useSurfaceColor } from '../Surface';

export interface ScrollFadeProps {
  /** Top-edge fade strength from `useScrollFade`. Static (always on) when omitted. */
  topFade?: SharedValue<number>;
  /** Bottom-edge fade strength from `useScrollFade`. Static (always on) when omitted. */
  bottomFade?: SharedValue<number>;
  /**
   * Color the content dissolves into. Leave it out: the fade then takes its container's
   * surface (the page canvas, or the sheet's background inside a sheet).
   */
  color?: string;
  /** Height of each fade band. @default theme.space[10] (40) */
  height?: number;
  /** Overrides `height` for the top band only. */
  topHeight?: number;
  /** Overrides `height` for the bottom band only. */
  bottomHeight?: number;
  /** Which edges to render. @default 'both' */
  edges?: 'top' | 'bottom' | 'both';
}

export function ScrollFade({
  topFade,
  bottomFade,
  color,
  height,
  topHeight,
  bottomHeight,
  edges = 'both',
}: ScrollFadeProps) {
  const { theme } = useUnistyles();
  const surfaceColor = useSurfaceColor();
  const [solid, clear] = fadeStops(color ?? surfaceColor);
  const bandHeight = height ?? theme.space[10];
  const resolvedTopHeight = topHeight ?? bandHeight;
  const resolvedBottomHeight = bottomHeight ?? bandHeight;

  const topStyle = useAnimatedStyle(() => ({ opacity: topFade ? topFade.value : 1 }));
  const bottomStyle = useAnimatedStyle(() => ({ opacity: bottomFade ? bottomFade.value : 1 }));

  const showTop = edges !== 'bottom';
  const showBottom = edges !== 'top';

  return (
    <View style={styles.overlay}>
      {showTop ? (
        <Animated.View style={[styles.band, styles.top, { height: resolvedTopHeight }, topStyle]}>
          <LinearGradient
            colors={[solid, clear]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.gradient}
          />
        </Animated.View>
      ) : null}
      {showBottom ? (
        <Animated.View
          style={[styles.band, styles.bottom, { height: resolvedBottomHeight }, bottomStyle]}>
          <LinearGradient
            colors={[clear, solid]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.gradient}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  // Fills the scroll area; never eats touches so the list underneath stays interactive.
  overlay: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' },
  band: { position: 'absolute', left: 0, right: 0, pointerEvents: 'none' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  gradient: { flex: 1 },
}));
