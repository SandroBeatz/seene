/**
 * Two menu pages over one form (design "Меню v2"):
 * - "Профиль": photo, first and last name, specialization — who the master is.
 * - "Моя страница": cover, link, bio, contacts and address — what clients see.
 * Text fields are saved by "Готово"; the rows open sheets with their own save, and
 * photos upload as soon as they are ready.
 */
import { usePreventRemove } from 'expo-router/react-navigation';
import { router, Stack, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import {
  directionLabels,
  keepDirections,
  addressLine,
  masterPageLabel,
  normalizeUsernameInput,
  useMasterProfileQuery,
  useUpdateMasterProfile,
  useUsernameStatus,
  type MasterProfile,
} from '@/entities/master';
import { useUserId } from '@/entities/session';
import { UsernameStatusLine } from '@/features/onboarding';
import { normalizeError } from '@/shared/api/errors';
import { formatPhone } from '@/shared/lib/phone';
import {
  Button,
  FormScreen,
  Input,
  MenuGroup,
  MenuRow,
  Skeleton,
  Text,
  showFailedToast,
  showErrorToast,
  showToast,
} from '@/shared/ui';
import { showAlert } from '@/shared/lib/haptics';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileCover } from './ProfileCover';

export type ProfileSection = 'profile' | 'page';

/** `master_profile_bio_length` in the database. */
const BIO_MAX_LENGTH = 600;

export function ProfileScreen({ section }: { section: ProfileSection }) {
  const userId = useUserId() ?? '';
  const profile = useMasterProfileQuery(userId);
  if (!profile.data) {
    return (
      <FormScreen edges={['left', 'right']} contentInsetAdjustmentBehavior="automatic">
        <View style={styles.photo}>
          <Skeleton width={84} height={84} radius={42} />
        </View>
        <Skeleton height={48} />
      </FormScreen>
    );
  }
  return <ProfileForm section={section} profile={profile.data} userId={userId} />;
}

function ProfileForm({
  section,
  profile,
  userId,
}: {
  section: ProfileSection;
  profile: MasterProfile;
  userId: string;
}) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const navigation = useNavigation();
  const [firstName, setFirstName] = useState(profile.first_name);
  const [lastName, setLastName] = useState(profile.last_name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [saved, setSaved] = useState(false);

  const update = useUpdateMasterProfile(userId);
  const checked = useUsernameStatus(username);

  const linkChanged = username !== profile.username;
  const dirty =
    firstName.trim() !== profile.first_name ||
    lastName.trim() !== profile.last_name ||
    linkChanged ||
    bio.trim() !== (profile.bio ?? '');
  const canSave =
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    (!linkChanged || checked === 'free');

  // Leave only after the render that lifted the guard below.
  useEffect(() => {
    if (saved) router.back();
  }, [saved]);

  usePreventRemove(dirty && !saved, ({ data }) => {
    showAlert(t('menuHome.profile.discardTitle'), undefined, [
      { text: t('menuHome.profile.keepEditing'), style: 'cancel' },
      {
        text: t('menuHome.profile.discard'),
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  const save = () =>
    update.mutate(
      {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        username,
        bio: bio.trim() || null,
      },
      {
        onSuccess: () => {
          showToast({ title: t('toasts.profileSaved') });
          setSaved(true);
        },
        onError: (error) =>
          normalizeError(error).kind === 'username_taken'
            ? showErrorToast(t('onboarding.profile.usernameTaken'))
            : showFailedToast(save),
      },
    );

  const done = () => {
    if (!dirty) {
      router.back();
    } else if (linkChanged) {
      showAlert(
        t('menuHome.profile.linkChangeTitle'),
        t('menuHome.profile.linkChangeText', { link: masterPageLabel(profile.username) }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('menuHome.profile.linkChangeConfirm'), onPress: save },
        ],
      );
    } else {
      save();
    }
  };

  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ');
  const specializations = (profile.specializations ?? [])
    .map((key) => t(`onboarding.specializations.${key}`))
    .join(', ');
  const directions = directionLabels(
    keepDirections(profile.directions ?? [], profile.specializations ?? []),
    t,
  ).join(', ');
  const add = t('menuHome.profile.add');
  const openContact = (field: 'whatsapp' | 'instagram' | 'telegram') =>
    router.push({ pathname: '/settings/contact', params: { field } });

  return (
    <>
      {process.env.EXPO_OS === 'ios' ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            variant="prominent"
            tintColor={theme.colors.content.primary}
            disabled={!canSave || update.isPending}
            onPress={done}>
            {t('common.done')}
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      ) : (
        <Stack.Screen
          options={{
            headerRight: () => (
              <Button
                label={t('common.done')}
                size="sm"
                disabled={!canSave}
                loading={update.isPending}
                onPress={done}
              />
            ),
          }}
        />
      )}
      <FormScreen
        edges={['left', 'right', 'bottom']}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}>
        {section === 'profile' ? (
          <>
            <ProfileAvatar profile={profile} name={name} userId={userId} />
            <View style={styles.fields}>
              <Input
                variant="filled"
                label={t('onboarding.profile.firstName')}
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
              />
              <Input
                variant="filled"
                label={t('onboarding.profile.lastName')}
                value={lastName}
                onChangeText={setLastName}
                autoCapitalize="words"
                autoComplete="family-name"
                textContentType="familyName"
              />
            </View>

            <MenuGroup label={t('menuHome.profile.specialization')}>
              <MenuRow
                title={specializations}
                onPress={() => router.push('/settings/specializations')}
              />
              <MenuRow
                title={t('directions.title')}
                value={directions || t('directions.empty')}
                onPress={() => router.push('/settings/directions')}
              />
            </MenuGroup>
            <Text variant="caption" color="secondary" style={styles.hint}>
              {t('menuHome.profile.pageHint')}
            </Text>

            <MenuGroup>
              <MenuRow
                icon="home"
                title={t('menuHome.page.title')}
                onPress={() => router.push('/settings/page')}
              />
            </MenuGroup>
          </>
        ) : (
          <>
            <ProfileCover profile={profile} userId={userId} />
            <View style={styles.fields}>
              <Input
                variant="filled"
                label={t('menuHome.profile.link')}
                prefix={t('onboarding.profile.usernamePrefix')}
                value={username}
                onChangeText={(text) => setUsername(normalizeUsernameInput(text))}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                maxLength={30}
                below={linkChanged ? <UsernameStatusLine status={checked} /> : undefined}
              />
              <Input
                variant="filled"
                label={t('menuHome.profile.about')}
                value={bio}
                onChangeText={setBio}
                multiline
                maxLength={BIO_MAX_LENGTH}
              />
            </View>

            <MenuGroup label={t('menuHome.profile.contacts')}>
              <MenuRow
                icon="whatsapp"
                title="WhatsApp"
                value={profile.whatsapp ? formatPhone(profile.whatsapp) : add}
                onPress={() => openContact('whatsapp')}
              />
              <MenuRow
                icon="instagram"
                title="Instagram"
                value={profile.instagram ? `@${profile.instagram}` : add}
                onPress={() => openContact('instagram')}
              />
              <MenuRow
                icon="telegram"
                title="Telegram"
                value={profile.telegram ? `@${profile.telegram}` : add}
                onPress={() => openContact('telegram')}
              />
              <MenuRow
                icon="mapPin"
                title={t('menuHome.profile.address')}
                value={addressLine(profile) || add}
                onPress={() => router.push('/settings/address')}
              />
            </MenuGroup>
            <Text variant="caption" color="secondary" style={styles.hint}>
              {t('menuHome.page.contactsHint')}
            </Text>
          </>
        )}
      </FormScreen>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  content: { paddingTop: theme.space[2], paddingBottom: theme.space[10] },
  photo: {
    alignItems: 'center',
    paddingTop: theme.space[1.5],
    paddingBottom: theme.space[3],
  },
  fields: { gap: theme.space[3] },
  hint: { marginTop: theme.space[2], marginHorizontal: theme.space[1] },
}));
