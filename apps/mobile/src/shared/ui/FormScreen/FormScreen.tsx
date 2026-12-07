/**
 * Keyboard-aware form canvas: optional fixed header, scrollable body, and an action
 * footer that rides on top of the keyboard. Header, presentation, gestures and
 * navigation prevention remain explicit route responsibilities.
 *
 * Keyboard handling is `KeyboardForm` (react-native-keyboard-controller underneath), so
 * iOS and Android (edge-to-edge) behave the same, on a full screen and in a form sheet
 * the system lifts with the keyboard: the footer CTA sits right on top of the keyboard
 * and the focused field is scrolled above it.
 *
 * Insets: include 'top' in `edges` for header-less screens (the content then starts
 * `layout.topGap` below the safe area); 'bottom' keeps the footer clear of the home
 * indicator / gesture bar.
 */
import type { ReactNode } from 'react';
import { View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useSurfaceColor } from '../Surface';
import { KeyboardFormFooter, KeyboardFormRoot, KeyboardFormScroll } from '../KeyboardForm';

export interface FormScreenProps extends Omit<
  ScrollViewProps,
  'children' | 'contentContainerStyle' | 'onScroll'
> {
  children: ReactNode;
  /** Fixed block above the scroll area (wizard step header). */
  header?: ReactNode;
  footer?: ReactNode;
  /** 1pt line above the footer — for screens whose body scrolls under it. */
  footerDivider?: boolean;
  padded?: boolean;
  edges?: readonly Edge[];
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
}

export function FormScreen({
  children,
  header,
  footer,
  footerDivider = false,
  padded = true,
  edges = ['right', 'bottom', 'left'],
  style,
  contentContainerStyle,
  contentInsetAdjustmentBehavior = 'automatic',
  keyboardShouldPersistTaps = 'handled',
  showsVerticalScrollIndicator = false,
  ...rest
}: FormScreenProps) {
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  // Canvas on pages, the sheet's own background inside a sheet.
  const background = useSurfaceColor();

  const topPad = edges.includes('top') ? insets.top + theme.layout.topGap : 0;
  const bottomPad = edges.includes('bottom')
    ? Math.max(insets.bottom, theme.layout.minBottomGap)
    : theme.layout.minBottomGap;
  // While the keyboard is up the home-indicator gap is not needed under the CTA.
  const keyboardGap = theme.space[3];

  return (
    <KeyboardFormRoot style={[styles.root, { paddingTop: topPad, backgroundColor: background }]}>
      {/* In a form sheet, react-native-screens follows the first child at each level and
          stretches a ScrollView it finds that way over the whole sheet, leaving the end of
          the content under the footer. So the ScrollView is never first. */}
      {header ? (
        <View style={padded && styles.gutter}>{header}</View>
      ) : (
        <View collapsable={false} />
      )}
      <KeyboardFormScroll
        style={[styles.scroll, style]}
        contentContainerStyle={[
          styles.content,
          padded && styles.gutter,
          { paddingBottom: footer ? theme.space[4] : bottomPad },
          contentContainerStyle,
        ]}
        contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        {...rest}>
        {children}
      </KeyboardFormScroll>

      {footer ? (
        <KeyboardFormFooter
          slack={bottomPad - keyboardGap}
          style={[
            styles.footer,
            footerDivider && styles.footerDivider,
            { paddingBottom: bottomPad, backgroundColor: background },
          ]}>
          {footer}
        </KeyboardFormFooter>
      ) : null}
    </KeyboardFormRoot>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1 },
  gutter: { paddingHorizontal: theme.layout.gutter },
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  footer: {
    gap: theme.space[2.5],
    paddingHorizontal: theme.layout.gutter,
    paddingTop: theme.space[3],
  },
  footerDivider: { borderTopWidth: 1, borderTopColor: theme.colors.border.default },
}));
