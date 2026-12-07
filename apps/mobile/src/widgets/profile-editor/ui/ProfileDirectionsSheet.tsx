/**
 * "Направление": the narrower lines of work inside each of the master's professions,
 * several per profession. Catalog chips keep their place and toggle; a typed
 * direction sits after them and is removed with a tap. The list of each profession
 * comes from `DIRECTION_CATALOG`.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  addOwnDirection,
  catalogDirection,
  directionLabel,
  directionsOf,
  keepDirections,
  parseDirection,
  toggleDirection,
  useMasterProfileQuery,
  useUpdateMasterProfile,
} from '@/entities/master';
import { useUserId } from '@/entities/session';
import {
  DIRECTION_CATALOG,
  MAX_DIRECTION_LENGTH,
  MAX_DIRECTIONS,
} from '@/shared/config/directions';
import { isSpecializationKey, type SpecializationKey } from '@/shared/config/specializations';
import {
  Button,
  Chip,
  ChipRow,
  FormScreen,
  Input,
  SectionLabel,
  SheetChrome,
  Text,
  showFailedToast,
  showToast,
} from '@/shared/ui';

export function ProfileDirectionsSheet() {
  const userId = useUserId() ?? '';
  const profile = useMasterProfileQuery(userId);
  if (!profile.data) return null;
  const professions = (profile.data.specializations ?? []).filter(isSpecializationKey);
  return (
    <DirectionsForm
      professions={professions}
      // A profile cached by an older app version has no such field until it refetches.
      initial={keepDirections(profile.data.directions ?? [], professions)}
      userId={userId}
    />
  );
}

function DirectionsForm({
  professions,
  initial,
  userId,
}: {
  professions: SpecializationKey[];
  initial: string[];
  userId: string;
}) {
  const { t } = useTranslation();
  const update = useUpdateMasterProfile(userId);
  const [values, setValues] = useState(initial);
  const full = values.length >= MAX_DIRECTIONS;

  const save = () =>
    update.mutate(
      { directions: values },
      {
        onSuccess: () => {
          showToast({ title: t('toasts.profileSaved') });
          router.back();
        },
        onError: () => showFailedToast(),
      },
    );

  return (
    <FormScreen
      edges={['left', 'right', 'bottom']}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      footerDivider
      footer={
        <Button label={t('common.save')} loading={update.isPending} onPress={save} fullWidth />
      }>
      <SheetChrome title={t('directions.title')} leadingLabel={t('common.close')} />
      <Text variant="footnote" color="secondary" style={styles.hint}>
        {full ? t('directions.limit') : t('directions.hint')}
      </Text>
      {professions.map((profession) => (
        <ProfessionDirections
          key={profession}
          profession={profession}
          values={values}
          full={full}
          onChange={setValues}
        />
      ))}
    </FormScreen>
  );
}

function ProfessionDirections({
  profession,
  values,
  full,
  onChange,
}: {
  profession: SpecializationKey;
  values: string[];
  full: boolean;
  onChange: (values: string[]) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const own = directionsOf(values, profession).filter(
    (value) => parseDirection(value)?.key === null,
  );

  const commit = () => {
    onChange(addOwnDirection(values, profession, text, t));
    setText('');
    setOpen(false);
  };

  return (
    <View style={styles.group}>
      <SectionLabel label={t(`onboarding.specializations.${profession}`)} />
      <ChipRow>
        {DIRECTION_CATALOG[profession].map((key) => {
          const value = catalogDirection(profession, key);
          const on = values.includes(value);
          return (
            <Chip
              key={value}
              size="filter"
              shape="pill"
              label={t(`directions.catalog.${profession}.${key}`)}
              selected={on}
              onPress={() => onChange(toggleDirection(values, value))}
            />
          );
        })}
        {own.map((value) => {
          const label = directionLabel(value, t) ?? '';
          return (
            <Chip
              key={value}
              size="filter"
              shape="pill"
              label={label}
              icon="close"
              selected
              accessibilityLabel={t('tagsField.removeA11y', { tag: label })}
              onPress={() => onChange(values.filter((item) => item !== value))}
            />
          );
        })}
        {full ? null : (
          <Chip
            size="filter"
            shape="pill"
            label={t('directions.add')}
            active={open}
            onPress={() => setOpen(!open)}
          />
        )}
      </ChipRow>
      {open && !full ? (
        <View style={styles.add}>
          <View style={styles.input}>
            <Input
              variant="filled"
              accessibilityLabel={t('directions.add')}
              placeholder={t('directions.placeholder')}
              value={text}
              onChangeText={setText}
              autoFocus
              autoCapitalize="sentences"
              maxLength={MAX_DIRECTION_LENGTH}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={commit}
            />
          </View>
          <Button label={t('tagsField.confirm')} disabled={!text.trim()} onPress={commit} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  content: { paddingTop: theme.space[2], paddingBottom: theme.space[6] },
  hint: { marginHorizontal: theme.space[1] },
  group: { marginTop: theme.space[5], gap: theme.space[2] },
  add: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  input: { flex: 1, minWidth: 0 },
}));
