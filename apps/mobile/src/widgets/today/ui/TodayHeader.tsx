/**
 * "Сегодня" header (design "Таб · Сегодня"): the master's avatar (→ Меню) and the
 * greeting with their name on the left of the native header, analytics and
 * notifications on its right — native bar items side by side, so iOS 26 draws them as one
 * Liquid Glass capsule. The bell carries how many notifications are new. The header
 * is transparent over the hero sheet (`TodayHero`), its text in the sheet's colours.
 */
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useUnreadNotificationsCount } from '@/entities/notification';
import { useUserId } from '@/entities/session';
import { Avatar, Text } from '@/shared/ui';
import type { GreetingPeriod } from '../model/first-steps';

export interface TodayHeaderProps {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  greeting: GreetingPeriod;
}

export function TodayHeader({ firstName, lastName, avatarUrl, greeting }: TodayHeaderProps) {
  const { t } = useTranslation();
  // Colours come from the render, not the StyleSheet: this view lives in a native header
  // subview that React re-attaches when the header re-renders on a theme switch, and
  // Unistyles 3.3's shadow-tree update doesn't survive that (it came back in the
  // previous theme until a restart). React-owned colours switch with the hero sheet.
  const { theme } = useUnistyles();
  const fg = { color: theme.colors.hero.fg };
  const muted = { color: theme.colors.hero.muted };
  const unread = useUnreadNotificationsCount(useUserId() ?? '');
  return (
    <>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.View hidesSharedBackground>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('today.openMenu')}
            onPress={() => router.navigate('/settings')}
            style={styles.row}>
            <Avatar name={`${firstName} ${lastName}`} imageUrl={avatarUrl} size="md" tone="brand" />
            <View style={styles.names}>
              <Text variant="footnote" numberOfLines={1} style={muted}>
                {t(`today.greeting.${greeting}`)}
              </Text>
              <Text variant="calloutStrong" numberOfLines={1} style={fg}>
                {firstName}
              </Text>
            </View>
          </Pressable>
        </Stack.Toolbar.View>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="chart.xyaxis.line"
          accessibilityLabel={t('tabs.analytics')}
          onPress={() => router.push('/analytics')}
        />
        <Stack.Toolbar.Button
          accessibilityLabel={t('today.notifications')}
          onPress={() => router.push('/notifications')}>
          <Stack.Toolbar.Icon sf="bell" />
          {unread ? <Stack.Toolbar.Badge>{String(unread)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[3] },
  names: { maxWidth: 200, gap: 1 },
}));
