import { type NativeStackNavigationOptions, Stack } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { stackScreenLayout, useStackScreenOptions } from '@/shared/ui';

export const unstable_settings = { initialRouteName: 'index' };

/**
 * "Личное время": one sheet with its own Stack — when → what. On iOS each step has the
 * native bar (title, Back, close); "Своё время" and the month calendar are native
 * sheets over the step. Android sheets have no header, so the steps draw the same
 * chrome in content.
 */
export default function PersonalTimeLayout() {
  const { theme } = useUnistyles();
  // The steps sit inside a sheet: its background under the content and the bar's fade.
  const stackOptions = useStackScreenOptions('elevated');
  const isIOS = process.env.EXPO_OS === 'ios';

  const sheet: NativeStackNavigationOptions = {
    presentation: 'formSheet',
    headerShown: isIOS,
    sheetCornerRadius: theme.radius.showcase,
    sheetGrabberVisible: isIOS,
    contentStyle: stackOptions.contentStyle,
    headerBackground: stackOptions.headerBackground,
  };

  return (
    <Stack
      screenLayout={stackScreenLayout}
      screenOptions={{
        ...stackOptions,
        headerShown: isIOS,
        // Typing the name changes the draft: the grid of the step below sits it out.
        freezeOnBlur: true,
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="what" />
      <Stack.Screen name="custom-time" options={{ ...sheet, sheetAllowedDetents: [0.62] }} />
      <Stack.Screen name="month" options={{ ...sheet, sheetAllowedDetents: [0.85] }} />
    </Stack>
  );
}
