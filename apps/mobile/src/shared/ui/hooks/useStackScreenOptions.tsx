/**
 * Screen options every native Stack in the app shares: a transparent iOS header
 * over the tokened gradient, the minimal back button, the theme's tint, status bar
 * and canvas. One place, so the tab stacks and the app stack can't drift apart.
 *
 * A screen's surface (page canvas, or a sheet's elevated background) is set in one
 * place too: `useSurfaceScreenOptions` gives the screen's `contentStyle` and the
 * header fade the same token, and `stackScreenLayout` hands that background to the
 * screen's content (wrappers, `ScrollFade`). Pass `screenLayout={stackScreenLayout}`
 * to every Stack whose screens can sit on a non-canvas surface.
 */
import type { NativeStackNavigationOptions } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { NavigationHeaderBackground } from '../NavigationHeaderBackground';
import { type Surface, SurfaceProvider } from '../Surface';

/** `contentStyle` + header fade for a screen on `surface`. Spread into sheet options. */
export function useSurfaceScreenOptions(
  surface: Surface,
): Pick<NativeStackNavigationOptions, 'contentStyle' | 'headerBackground'> {
  const { theme } = useUnistyles();
  return {
    contentStyle: { backgroundColor: theme.colors.bg[surface] },
    headerBackground: () => <NavigationHeaderBackground surface={surface} />,
  };
}

export function useStackScreenOptions(surface: Surface = 'canvas'): NativeStackNavigationOptions {
  const { theme } = useUnistyles();
  const surfaceOptions = useSurfaceScreenOptions(surface);
  return {
    headerBackButtonDisplayMode: 'minimal',
    headerTransparent: process.env.EXPO_OS === 'ios',
    headerShadowVisible: false,
    headerTintColor: theme.colors.content.primary,
    headerLargeTitleStyle: { color: theme.colors.content.primary },
    statusBarStyle: theme.name === 'dark' ? 'light' : 'dark',
    ...surfaceOptions,
  };
}

/**
 * Stack `screenLayout`: the screen's `contentStyle` background becomes the surface
 * its content paints and fades into. Screens without one inherit the parent's (a
 * nested Stack inside a sheet) or the page canvas.
 */
export function stackScreenLayout({
  children,
  options,
}: {
  children: ReactNode;
  options: NativeStackNavigationOptions;
}): ReactElement {
  const background = StyleSheet.flatten(options.contentStyle)?.backgroundColor;
  if (typeof background === 'string') {
    return <SurfaceProvider color={background}>{children}</SurfaceProvider>;
  }
  return <>{children}</>;
}
