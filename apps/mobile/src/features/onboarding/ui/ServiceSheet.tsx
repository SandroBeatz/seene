/**
 * Service sheet (design: "Новая услуга" / "Услуга"), a native form sheet over step 4:
 * name, optional description, duration (exact, approximate "от–до" or set individually;
 * presets or "Своё время" on the system wheel), price (fixed or "Бесплатно", "from", a
 * range or on request), where it shows (section → its own sheet, category → its own
 * sheet), tags, calendar colour, and the Активна / Онлайн-запись switches.
 *
 * Works on the shared editor copy; "Добавить услугу" / "Сохранить" writes it to the
 * draft (picking a section of another profession adds that profession too).
 */
import { useState } from 'react';
import {
  addTag,
  DURATION_TYPES,
  MAX_TAGS,
  PRICE_TYPES,
  tagSuggestions,
  type PriceType,
} from '@/entities/service';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';
import {
  SERVICE_COLOR_KEYS,
  SERVICE_COLORS,
  SPECIALIZATION_COLORS,
} from '@/shared/config/palettes';
import { currencySymbol } from '@/shared/lib/formats';
import { isSupportedLocale } from '@/shared/lib/i18n';
import {
  Button,
  Chip,
  DurationPicker,
  FormScreen,
  GroupedCard,
  Icon,
  Input,
  ListItem,
  InlineSelect,
  SectionLabel,
  SheetChrome,
  Switch,
  TagsField,
  Text,
} from '@/shared/ui';
import { useOnboardingDraft } from '../model/draft.store';
import { formatDurationLabel } from '../model/format';
import { useServiceEditor } from '../model/service-editor.store';
import { durationValid, hasPrice, serviceColorKey, withStoredName } from '../model/services';

/** The design's 8 presets, minutes, 4 per row. */
const PRESET_ROWS = [
  [15, 30, 45, 60],
  [90, 120, 150, 180],
] as const;
const PRESETS: readonly number[] = PRESET_ROWS.flat();
/** The 14 section colours as two rows of 7, in the profession order. */
const SWATCH_ROWS = [SERVICE_COLOR_KEYS.slice(0, 7), SERVICE_COLOR_KEYS.slice(7)];
/** Half-hour presets read as clock time in the design ("1:30", "2:30"). */
const presetLabel = (minutes: number, fallback: string) =>
  minutes % 60 === 30 && minutes > 60 ? `${Math.floor(minutes / 60)}:30` : fallback;

export interface ServiceSheetProps {
  onClose: () => void;
  onOpenSection: () => void;
  onOpenCategory: () => void;
}

export function ServiceSheet({ onClose, onOpenSection, onOpenCategory }: ServiceSheetProps) {
  const { t, i18n } = useTranslation();
  const locale = isSupportedLocale(i18n.language) ? i18n.language : 'en';
  const { service, isNew, focus, patch, clear } = useServiceEditor();
  const currency = useOnboardingDraft((state) => state.currency);
  // With online booking off, the per-service switch means nothing.
  const onlineBooking = useOnboardingDraft((state) => state.onlineBooking);
  const specializations = useOnboardingDraft((state) => state.specializations);
  const saveService = useOnboardingDraft((state) => state.saveService);
  const toggleSpecialization = useOnboardingDraft((state) => state.toggleSpecialization);
  // Which value the wheel edits: the held time, or the lower bound of an approximate one.
  const [picker, setPicker] = useState<'duration' | 'min' | null>(null);
  const [priceText, setPriceText] = useState(service?.price ? String(service.price) : '');
  const [priceMaxText, setPriceMaxText] = useState(
    service?.priceMax ? String(service.priceMax) : '',
  );

  if (!service) return null;

  const priceType = service.priceType ?? 'fixed';
  const tags = service.tags ?? [];
  const durationType = service.durationType ?? 'exact';
  const durationMin = service.durationMin ?? Math.max(5, Math.floor(service.duration / 2));
  const free = priceType === 'fixed' && service.price === 0;
  const custom = !PRESETS.includes(service.duration);
  const timeOk = durationValid({ ...service, durationMin });
  const canSave = service.name.trim().length > 0 && hasPrice(service) && timeOk;
  const durationLabel = formatDurationLabel(service.duration, t);
  const rangeInvalid =
    priceType === 'range' &&
    service.price !== null &&
    service.priceMax !== null &&
    service.priceMax !== undefined &&
    service.priceMax <= service.price;
  const currencyLabel = currencySymbol(currency, i18n.language);
  const sectionColor = SPECIALIZATION_COLORS[service.specialization];
  const colorKey = serviceColorKey(service);

  function close() {
    clear();
    onClose();
  }

  function save() {
    if (!service || !canSave) return;
    if (!specializations.includes(service.specialization)) {
      toggleSpecialization(service.specialization);
    }
    saveService(withStoredName({ ...service, selected: true }, locale));
    close();
  }

  function onPriceChange(text: string) {
    const digits = text.replace(/\D/g, '');
    setPriceText(digits);
    patch({ price: digits ? Number(digits) : null });
  }

  function onPriceMaxChange(text: string) {
    const digits = text.replace(/\D/g, '');
    setPriceMaxText(digits);
    patch({ priceMax: digits ? Number(digits) : null });
  }

  function pickPriceType(next: PriceType) {
    // "Бесплатно" is a fixed price of 0: another type starts from the typed amount.
    patch(
      free && next !== 'fixed'
        ? { priceType: next, price: priceText ? Number(priceText) : null }
        : { priceType: next },
    );
  }

  function toggleFree() {
    if (free) {
      patch({ price: priceText ? Number(priceText) : null });
    } else {
      patch({ price: 0 });
    }
  }

  return (
    <>
      <FormScreen
        edges={['bottom']}
        padded={false}
        contentContainerStyle={styles.body}
        header={
          <SheetChrome
            title={
              isNew ? t('onboarding.serviceSheet.titleNew') : t('onboarding.serviceSheet.titleEdit')
            }
            leadingLabel={t('common.close')}
            onLeadingPress={close}
          />
        }
        footerDivider
        footer={
          <Button
            label={isNew ? t('onboarding.serviceSheet.add') : t('onboarding.serviceSheet.save')}
            disabled={!canSave}
            onPress={save}
          />
        }>
        <View style={styles.field}>
          <SectionLabel label={t('onboarding.serviceSheet.name')} />
          <Input
            accessibilityLabel={t('onboarding.serviceSheet.name')}
            value={service.name}
            onChangeText={(name) => patch({ name })}
            placeholder={t('onboarding.serviceSheet.namePlaceholder')}
            autoFocus={isNew}
            autoCapitalize="sentences"
            returnKeyType="next"
          />
        </View>

        <View style={styles.field}>
          <SectionLabel
            label={t('onboarding.serviceSheet.description')}
            trailing={t('onboarding.serviceSheet.optional')}
          />
          <Input
            accessibilityLabel={t('onboarding.serviceSheet.description')}
            value={service.description}
            onChangeText={(description) => patch({ description })}
            placeholder={t('onboarding.serviceSheet.descriptionPlaceholder')}
            multiline
            numberOfLines={2}
          />
        </View>

        <View style={styles.field}>
          <SectionLabel
            label={t('onboarding.serviceSheet.duration')}
            right={
              <InlineSelect
                label={t('menuHome.servicesPage.durationTypeRow')}
                options={DURATION_TYPES.map((type) => ({
                  value: type,
                  label: t(`menuHome.servicesPage.durationType_${type}`),
                }))}
                value={durationType}
                onChange={(type) =>
                  patch(
                    type === 'approximate' && service.durationMin == null
                      ? { durationType: type, durationMin }
                      : { durationType: type },
                  )
                }
              />
            }
          />
          {durationType === 'approximate' ? (
            <>
              <GroupedCard variant="outlined">
                <ListItem
                  title={t('menuHome.servicesPage.durationMinTitle')}
                  trailingText={formatDurationLabel(durationMin, t)}
                  size="sm"
                  inset={false}
                  onPress={() => setPicker('min')}
                />
                <ListItem
                  title={t('menuHome.servicesPage.durationMaxTitle')}
                  trailingText={durationLabel}
                  size="sm"
                  inset={false}
                  onPress={() => setPicker('duration')}
                />
              </GroupedCard>
              <Text variant="caption" color={timeOk ? 'secondary' : 'danger'}>
                {timeOk
                  ? t('menuHome.servicesPage.durationApproxHint')
                  : t('menuHome.servicesPage.durationRangeInvalid')}
              </Text>
            </>
          ) : (
            <>
              {PRESET_ROWS.map((row) => (
                <View key={row.join()} style={styles.presetRow}>
                  {row.map((minutes) => (
                    <View key={minutes} style={styles.preset}>
                      <Chip
                        label={presetLabel(minutes, formatDurationLabel(minutes, t))}
                        selected={service.duration === minutes}
                        onPress={() => patch({ duration: minutes })}
                      />
                    </View>
                  ))}
                </View>
              ))}
              <Chip
                label={
                  custom
                    ? t('onboarding.serviceSheet.customDurationValue', { value: durationLabel })
                    : t('onboarding.serviceSheet.customDuration')
                }
                icon="clock"
                dashed={!custom}
                selected={custom}
                onPress={() => setPicker('duration')}
              />
              <Text variant="caption" color="secondary">
                {durationType === 'individual'
                  ? t('menuHome.servicesPage.durationIndividualHint')
                  : t('onboarding.serviceSheet.durationHint')}
              </Text>
            </>
          )}
        </View>

        <View style={styles.field}>
          <SectionLabel
            label={t('onboarding.serviceSheet.price')}
            right={
              <InlineSelect
                label={t('menuHome.servicesPage.priceTypeRow')}
                options={PRICE_TYPES.map((type) => ({
                  value: type,
                  label: t(`menuHome.servicesPage.priceType_${type}`),
                }))}
                value={priceType}
                onChange={pickPriceType}
              />
            }
          />
          {priceType === 'on_request' ? (
            <Text variant="caption" color="secondary">
              {t('menuHome.servicesPage.priceOnRequestHint')}
            </Text>
          ) : (
            <View style={styles.priceRow}>
              <View style={styles.priceInput}>
                <Input
                  accessibilityLabel={
                    priceType === 'range'
                      ? t('menuHome.servicesPage.durationMinTitle')
                      : t('onboarding.serviceSheet.price')
                  }
                  label={
                    priceType === 'range' ? t('menuHome.servicesPage.durationMinTitle') : undefined
                  }
                  size="lg"
                  strong
                  value={free ? '0' : priceText}
                  onChangeText={onPriceChange}
                  placeholder="0"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  prefix={
                    priceType === 'from' ? t('menuHome.servicesPage.priceFromPrefix') : undefined
                  }
                  suffix={currencyLabel}
                  inactive={free}
                  focusRing={focus === 'price' && !free}
                  autoFocus={focus === 'price' && !free}
                />
              </View>
              {priceType === 'range' ? (
                <View style={styles.priceInput}>
                  <Input
                    accessibilityLabel={t('menuHome.servicesPage.priceTo')}
                    label={t('menuHome.servicesPage.priceTo')}
                    size="lg"
                    strong
                    value={priceMaxText}
                    onChangeText={onPriceMaxChange}
                    placeholder="0"
                    keyboardType="number-pad"
                    inputMode="numeric"
                    suffix={currencyLabel}
                  />
                </View>
              ) : null}
              {priceType === 'fixed' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: free }}
                  onPress={toggleFree}
                  style={({ pressed }) => [
                    styles.free,
                    free && styles.freeOn,
                    pressed && styles.pressed,
                  ]}>
                  <Text variant="subheadStrong" color={free ? 'onAccent' : 'primary'}>
                    {t('onboarding.serviceSheet.free')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
          {rangeInvalid ? (
            <Text variant="caption" color="danger">
              {t('menuHome.servicesPage.priceRangeInvalid')}
            </Text>
          ) : focus === 'price' && priceType !== 'on_request' ? (
            <Text variant="caption" color="secondary">
              {t('onboarding.serviceSheet.priceHint')}
            </Text>
          ) : null}
        </View>

        <View style={styles.field}>
          <SectionLabel
            label={t('menuHome.servicesPage.tags')}
            trailing={t('onboarding.serviceSheet.optional')}
          />
          <TagsField
            tags={tags}
            suggestions={tagSuggestions(service.specialization, tags)}
            canAdd={tags.length < MAX_TAGS}
            onAdd={(tag) => patch({ tags: addTag(tags, tag) })}
            onRemove={(tag) => patch({ tags: tags.filter((item) => item !== tag) })}
          />
        </View>

        <View style={styles.field}>
          <SectionLabel label={t('onboarding.serviceSheet.where')} />
          <GroupedCard variant="outlined">
            <ListItem
              title={t('onboarding.serviceSheet.section')}
              trailingText={t(`onboarding.specializations.${service.specialization}`)}
              size="sm"
              inset={false}
              onPress={onOpenSection}
            />
            <ListItem
              title={t('onboarding.serviceSheet.category')}
              titleNote={t('onboarding.serviceSheet.optional')}
              trailingText={service.category ?? t('onboarding.serviceSheet.noCategory')}
              size="sm"
              inset={false}
              onPress={onOpenCategory}
            />
          </GroupedCard>
        </View>

        <View style={styles.colorField}>
          <View style={styles.colorHead}>
            <SectionLabel label={t('onboarding.serviceSheet.color')} />
            <Text variant="caption" color="secondary">
              {t('onboarding.serviceSheet.colorHint')}
            </Text>
          </View>
          <View style={styles.swatches} accessibilityRole="radiogroup">
            {SWATCH_ROWS.map((row, index) => (
              <View key={index} style={styles.swatchRow}>
                {row.map((key) => {
                  const on = colorKey === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t(`onboarding.serviceSheet.colors.${key}`)}
                      // The section's own colour is stored as "follow the section".
                      onPress={() => patch({ color: key === sectionColor ? null : key })}
                      style={[
                        styles.swatch,
                        { backgroundColor: SERVICE_COLORS[key] },
                        on && styles.swatchOn,
                      ]}>
                      {on ? (
                        <Icon name="check" size={14} weight="black" color="constant.ink" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        <GroupedCard variant="outlined">
          <SwitchRow
            title={t('onboarding.serviceSheet.active')}
            hint={t('onboarding.serviceSheet.activeHint')}
            value={service.active}
            onChange={(active) => patch({ active })}
          />
          {onlineBooking ? (
            <SwitchRow
              title={t('onboarding.serviceSheet.online')}
              hint={t('onboarding.serviceSheet.onlineHint')}
              value={service.online}
              onChange={(online) => patch({ online })}
            />
          ) : null}
        </GroupedCard>
      </FormScreen>

      <DurationPicker
        visible={picker !== null}
        value={picker === 'min' ? durationMin : service.duration}
        onCancel={() => setPicker(null)}
        onConfirm={(minutes) => {
          patch(picker === 'min' ? { durationMin: minutes } : { duration: minutes });
          setPicker(null);
        }}
        title={t('onboarding.serviceSheet.pickerTitle')}
        cancelLabel={t('onboarding.serviceSheet.pickerCancel')}
        doneLabel={t('onboarding.serviceSheet.pickerDone')}
        hoursUnit={t('onboarding.serviceSheet.hoursUnit')}
        minutesUnit={t('onboarding.serviceSheet.minutesUnit')}
      />
    </>
  );
}

function SwitchRow({
  title,
  hint,
  value,
  onChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="secondary">
          {hint}
        </Text>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  body: {
    paddingHorizontal: theme.layout.gutter,
    paddingTop: theme.space[3.5],
    paddingBottom: theme.space[5],
    gap: theme.space[5],
  },
  field: { gap: theme.space[2] },
  colorField: { gap: theme.space[2.5] },
  presetRow: { flexDirection: 'row', gap: theme.space[2] },
  preset: { flex: 1 },
  priceRow: { flexDirection: 'row', gap: theme.space[2], alignItems: 'center' },
  priceInput: { flex: 1, minWidth: 0 },
  free: {
    height: theme.sizing.control.xl,
    paddingHorizontal: theme.space[4],
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border.default,
    backgroundColor: theme.colors.bg.canvas,
    justifyContent: 'center',
  },
  freeOn: {
    backgroundColor: theme.colors.accent.default,
    borderColor: theme.colors.accent.default,
  },
  colorHead: { gap: theme.space[1] },
  swatches: { gap: theme.space[3] },
  swatchRow: { flexDirection: 'row', justifyContent: 'space-between' },
  swatch: {
    width: theme.sizing.swatch,
    height: theme.sizing.swatch,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOn: {
    boxShadow: `0 0 0 2px ${theme.colors.bg.canvas}, 0 0 0 4px ${theme.colors.accent.default}`,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingVertical: theme.space[3],
  },
  switchText: { flex: 1, minWidth: 0, gap: theme.space[0.5] },
  pressed: { opacity: 0.7 },
}));
