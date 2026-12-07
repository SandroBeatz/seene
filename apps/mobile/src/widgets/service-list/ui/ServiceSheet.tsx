/**
 * "Новая услуга" / "Услуга" (design AppSvcNew, AppSvcEdit). "Удалить" archives the
 * service. A new category is typed right here, so the unsaved form stays on screen.
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useMasterProfileQuery, useMasterSettingsQuery, useMoneyContext } from '@/entities/master';
import {
  linkedSummary,
  linksOfService,
  linksValid,
  parseQuantity,
  sameLinks,
  useProductsQuery,
  useSetServiceProductsMutation,
} from '@/entities/product';
import {
  asDurationType,
  asPriceType,
  DURATION_TYPES,
  addTag,
  MAX_TAGS,
  PRICE_TYPES,
  tagSuggestions,
  type DurationType,
  type PriceType,
  useArchiveServiceMutation,
  useCreateServiceMutation,
  useServicesQuery,
  useUpdateServiceMutation,
  type ServiceWithCategory,
  serviceKeys,
} from '@/entities/service';
import {
  useCreateServiceCategoryMutation,
  useServiceCategoriesQuery,
} from '@/entities/service-category';
import { useUserId } from '@/entities/session';
import { errorMessageKey, normalizeError } from '@/shared/api/errors';
import { formatDurationLabel } from '@/shared/lib/i18n';
import {
  ChipRow,
  Button,
  Chip,
  DurationPicker,
  ErrorState,
  FormScreen,
  GroupedCard,
  Input,
  ListItem,
  InlineSelect,
  TagsField,
  SheetChrome,
  Skeleton,
  Switch,
  Text,
  showFailedToast,
  showToast,
  removeWithUndo,
} from '@/shared/ui';
import {
  BUFFER_OPTIONS,
  colorAfterDirectionChange,
  directionColor,
  DURATION_PRESETS,
  nextSortOrder,
  parsePrice,
} from '../lib/draft';
import { directionOrder } from '../lib/grouping';
import { useServiceProductLinks } from '../model/links.store';

const PRESETS: readonly number[] = DURATION_PRESETS;

export function ServiceSheet({ serviceId }: { serviceId?: string }) {
  const { t } = useTranslation();
  const userId = useUserId() ?? '';
  const services = useServicesQuery(userId);
  const profile = useMasterProfileQuery(userId);
  const service = services.data?.find((row) => row.id === serviceId);
  const loadError = (!services.data && services.error) || (!profile.data && profile.error);
  if (loadError) {
    return (
      <ErrorState
        message={t(errorMessageKey(normalizeError(loadError)))}
        onRetry={() => {
          void services.refetch();
          void profile.refetch();
        }}
      />
    );
  }
  if (!services.data || !profile.data || (serviceId && !service)) {
    return (
      <View style={styles.loading}>
        <Skeleton height={320} />
      </View>
    );
  }
  return (
    <ServiceForm
      service={service}
      all={services.data}
      mine={profile.data.specializations ?? []}
      userId={userId}
    />
  );
}

function ServiceForm({
  service,
  all,
  mine,
  userId,
}: {
  service?: ServiceWithCategory;
  all: ServiceWithCategory[];
  mine: string[];
  userId: string;
}) {
  const { t } = useTranslation();
  const money = useMoneyContext(userId);
  const categories = useServiceCategoriesQuery(userId);
  const create = useCreateServiceMutation(userId);
  const update = useUpdateServiceMutation(userId);
  const archive = useArchiveServiceMutation(userId);
  const createCategory = useCreateServiceCategoryMutation(userId);
  const products = useProductsQuery(userId);
  const saveLinks = useSetServiceProductsMutation(userId);
  // With online booking off for the whole page, the per-service switch means nothing.
  const settings = useMasterSettingsQuery(userId);
  const bookingOn = settings.data?.online_booking_enabled ?? true;

  const [name, setName] = useState(service?.name ?? '');
  const [specialization, setSpecialization] = useState<string | null>(
    service ? service.specialization : (mine[0] ?? null),
  );
  const [color, setColor] = useState(service?.color ?? directionColor(mine[0] ?? null));
  const [categoryId, setCategoryId] = useState<string | null>(service?.category_id ?? null);
  const [duration, setDuration] = useState(service?.duration ?? 60);
  const [durationType, setDurationType] = useState<DurationType>(
    asDurationType(service?.duration_type ?? 'exact'),
  );
  // Kept when switching away and back, so a slip of the finger loses nothing.
  const [durationMin, setDurationMin] = useState(
    service?.duration_min ?? Math.max(5, Math.floor((service?.duration ?? 60) / 2)),
  );
  // Which value the wheel edits: the held time, or the lower bound of an approximate one.
  const [picker, setPicker] = useState<'duration' | 'min' | null>(null);
  const [price, setPrice] = useState(service?.price ? String(service.price) : '');
  const [priceType, setPriceType] = useState<PriceType>(
    asPriceType(service?.price_type ?? 'fixed'),
  );
  const [priceMax, setPriceMax] = useState(service?.price_max ? String(service.price_max) : '');
  const [tags, setTags] = useState<string[]>(service?.tags ?? []);
  const [online, setOnline] = useState(service?.show_online ?? true);
  const [buffer, setBuffer] = useState(service?.buffer_after_minutes ?? 0);
  const [bufferOpen, setBufferOpen] = useState(false);
  const [description, setDescription] = useState(service?.description ?? '');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');

  const links = useServiceProductLinks((s) => s.links);
  const beginLinks = useServiceProductLinks((s) => s.begin);
  // What is saved, once known. Without it a service saves as usual and its links stay untouched:
  // a master who doesn't count materials must not depend on them loading. A product added from
  // the materials sheet can link this service, so the draft restarts when this changes.
  const savedLinks = !service
    ? {}
    : products.data
      ? linksOfService(products.data, service.id)
      : null;
  const savedKey = savedLinks && JSON.stringify(savedLinks);
  useEffect(() => {
    if (savedKey) beginLinks(JSON.parse(savedKey));
  }, [savedKey, beginLinks]);
  // A new service whose links failed to save exists already: trying again must not add another.
  const createdId = useRef<string | null>(null);

  const failed = () => showFailedToast();
  const onRequest = priceType === 'on_request';
  const parsedPrice = onRequest ? 0 : parsePrice(price);
  const parsedPriceMax = priceType === 'range' ? parsePrice(priceMax) : null;
  const rangeInvalid =
    priceType === 'range' &&
    parsedPrice !== null &&
    parsedPriceMax !== null &&
    priceMax.trim() !== '' &&
    parsedPriceMax <= parsedPrice;
  const priceValid =
    parsedPrice !== null &&
    (priceType !== 'range' || (parsedPriceMax !== null && priceMax.trim() !== '' && !rangeInvalid));
  const durationInvalid = durationType === 'approximate' && durationMin >= duration;
  const canSave =
    name.trim().length > 0 &&
    priceValid &&
    duration > 0 &&
    !durationInvalid &&
    (!savedLinks || linksValid(links));
  const saving = create.isPending || update.isPending || saveLinks.isPending;
  const custom = !PRESETS.includes(duration);

  const directions = directionOrder(mine, [{ specialization }]);
  const offered = (categories.data ?? []).filter(
    (c) => c.specialization === null || c.specialization === specialization,
  );

  const pickDirection = (next: string) => {
    if (next === specialization) return;
    setColor((current) => colorAfterDirectionChange(current, specialization, next));
    setSpecialization(next);
    const category = categories.data?.find((c) => c.id === categoryId);
    if (category?.specialization && category.specialization !== next) setCategoryId(null);
  };

  const addCategory = () => {
    const value = categoryName.trim();
    if (!value) return;
    const existing = offered.find((c) => c.name.toLowerCase() === value.toLowerCase());
    const done = (id: string) => {
      setCategoryId(id);
      setCategoryName('');
      setCategoryOpen(false);
    };
    if (existing) return done(existing.id);
    createCategory.mutate(
      {
        name: value,
        specialization,
        sort_order: nextSortOrder(categories.data ?? []),
      },
      { onSuccess: (category) => done(category.id), onError: failed },
    );
  };

  const save = async () => {
    if (!canSave) return;
    const dto = {
      name: name.trim(),
      specialization,
      category_id: categoryId,
      duration,
      duration_type: durationType,
      duration_min: durationType === 'approximate' ? durationMin : null,
      price: parsedPrice ?? 0,
      price_type: priceType,
      price_max: priceType === 'range' ? parsedPriceMax : null,
      tags,
      show_online: online,
      buffer_after_minutes: buffer,
      description: description.trim() || null,
      color,
    };
    const existingId = service?.id ?? createdId.current;
    try {
      const saved = existingId
        ? await update.mutateAsync({ id: existingId, ...dto })
        : await create.mutateAsync({ ...dto, sort_order: nextSortOrder(all) });
      createdId.current = saved.id;
      if (savedLinks && !sameLinks(savedLinks, links)) {
        await saveLinks.mutateAsync({
          serviceId: saved.id,
          links: Object.entries(links).map(([product_id, quantity]) => ({
            product_id,
            quantity: parseQuantity(quantity) ?? 1,
          })),
        });
      }
      showToast(
        existingId
          ? { title: t('toasts.serviceSaved'), summary: dto.name }
          : {
              title: t('toasts.serviceAdded'),
              summary: onRequest
                ? `${dto.name} · ${t('menuHome.servicesPage.onRequest')}`
                : `${dto.name} · ${money.money(parsedPrice ?? 0)}`,
            },
      );
      router.back();
    } catch {
      showFailedToast(() => void save());
    }
  };

  const deleteService = () => {
    if (!service) return;
    router.back();
    removeWithUndo({
      title: t('toasts.serviceDeleted'),
      summary: service.name,
      id: service.id,
      keys: [serviceKeys.all(userId)],
      commit: () => archive.mutateAsync(service.id),
    });
  };

  const linkedNames = (products.data ?? [])
    .filter((product) => links[product.id] !== undefined)
    .map((product) => product.name);

  const bufferLabel = (minutes: number) =>
    minutes ? formatDurationLabel(minutes, t) : t('menuHome.servicesPage.bufferNone');

  return (
    <>
      <FormScreen
        edges={['left', 'right', 'bottom']}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        footer={
          <Button
            label={service ? t('menuHome.servicesPage.save') : t('menuHome.servicesPage.add')}
            disabled={!canSave}
            loading={saving}
            onPress={save}
            fullWidth
          />
        }>
        <SheetChrome
          title={
            service ? t('menuHome.servicesPage.titleEdit') : t('menuHome.servicesPage.titleNew')
          }
          leadingLabel={t('common.close')}
          action={
            service
              ? {
                  key: 'delete',
                  label: t('menuHome.servicesPage.delete'),
                  sf: 'trash',
                  icon: 'trash',
                  destructive: true,
                  onPress: deleteService,
                }
              : undefined
          }
        />

        <Input
          variant="filled"
          label={t('menuHome.servicesPage.name')}
          placeholder={t('menuHome.servicesPage.namePlaceholder')}
          value={name}
          onChangeText={setName}
          autoCapitalize="sentences"
          autoFocus={!service}
        />

        <FieldLabel
          text={t('menuHome.servicesPage.duration')}
          right={
            <InlineSelect
              label={t('menuHome.servicesPage.durationTypeRow')}
              options={DURATION_TYPES.map((type) => ({
                value: type,
                label: t(`menuHome.servicesPage.durationType_${type}`),
              }))}
              value={durationType}
              onChange={setDurationType}
            />
          }
        />
        {durationType === 'approximate' ? (
          <View style={styles.after}>
            <GroupedCard variant="menu">
              <ListItem
                size="menu"
                inset={false}
                title={t('menuHome.servicesPage.durationMinTitle')}
                trailingText={formatDurationLabel(durationMin, t)}
                onPress={() => setPicker('min')}
              />
              <ListItem
                size="menu"
                inset={false}
                title={t('menuHome.servicesPage.durationMaxTitle')}
                trailingText={formatDurationLabel(duration, t)}
                onPress={() => setPicker('duration')}
              />
            </GroupedCard>
            <Hint
              text={
                durationInvalid
                  ? t('menuHome.servicesPage.durationRangeInvalid')
                  : t('menuHome.servicesPage.durationApproxHint')
              }
              error={durationInvalid}
            />
          </View>
        ) : (
          <View style={styles.after}>
            {durationType === 'individual' ? (
              <FieldLabel text={t('menuHome.servicesPage.durationHeldTitle')} tight />
            ) : null}
            <ChipRow>
              {DURATION_PRESETS.map((minutes) => (
                <Chip
                  key={minutes}
                  size="filter"
                  shape="pill"
                  label={formatDurationLabel(minutes, t)}
                  selected={duration === minutes}
                  onPress={() => setDuration(minutes)}
                />
              ))}
              <Chip
                size="filter"
                shape="pill"
                label={
                  custom
                    ? formatDurationLabel(duration, t)
                    : t('menuHome.servicesPage.durationCustom')
                }
                selected={custom}
                onPress={() => setPicker('duration')}
              />
            </ChipRow>
            {durationType === 'individual' ? (
              <Hint text={t('menuHome.servicesPage.durationIndividualHint')} />
            ) : null}
          </View>
        )}

        <FieldLabel
          text={t('menuHome.servicesPage.priceTypeTitle')}
          right={
            <InlineSelect
              label={t('menuHome.servicesPage.priceTypeRow')}
              options={PRICE_TYPES.map((type) => ({
                value: type,
                label: t(`menuHome.servicesPage.priceType_${type}`),
              }))}
              value={priceType}
              onChange={setPriceType}
            />
          }
        />
        {onRequest ? (
          <Hint text={t('menuHome.servicesPage.priceOnRequestHint')} />
        ) : (
          <View style={[styles.after, styles.priceRow]}>
            <View style={styles.priceField}>
              <Input
                variant="filled"
                label={
                  priceType === 'range'
                    ? t('menuHome.servicesPage.durationMinTitle')
                    : t('menuHome.servicesPage.price')
                }
                placeholder="0"
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                inputMode="decimal"
                prefix={
                  priceType === 'from' ? t('menuHome.servicesPage.priceFromPrefix') : undefined
                }
                suffix={money.currencyLabel}
              />
            </View>
            {priceType === 'range' ? (
              <View style={styles.priceField}>
                <Input
                  variant="filled"
                  label={t('menuHome.servicesPage.priceTo')}
                  placeholder="0"
                  value={priceMax}
                  onChangeText={setPriceMax}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  suffix={money.currencyLabel}
                />
              </View>
            ) : null}
          </View>
        )}
        {rangeInvalid ? <Hint text={t('menuHome.servicesPage.priceRangeInvalid')} error /> : null}

        <View style={styles.card}>
          <GroupedCard variant="menu">
            {bookingOn ? (
              <ListItem
                size="menu"
                inset={false}
                title={t('menuHome.servicesPage.showOnline')}
                right={
                  <Switch
                    value={online}
                    onValueChange={setOnline}
                    accessibilityLabel={t('menuHome.servicesPage.showOnline')}
                  />
                }
              />
            ) : null}
            <ListItem
              size="menu"
              inset={false}
              title={t('menuHome.servicesPage.bufferAfter')}
              trailingText={bufferLabel(buffer)}
              onPress={() => setBufferOpen(!bufferOpen)}
            />
          </GroupedCard>
        </View>
        {bufferOpen ? (
          <View style={styles.bufferRow}>
            <ChipRow>
              {BUFFER_OPTIONS.map((minutes) => (
                <Chip
                  key={minutes}
                  size="filter"
                  shape="pill"
                  label={bufferLabel(minutes)}
                  selected={buffer === minutes}
                  onPress={() => {
                    setBuffer(minutes);
                    setBufferOpen(false);
                  }}
                />
              ))}
            </ChipRow>
          </View>
        ) : null}

        <View style={styles.description}>
          <Input
            variant="filled"
            label={t('menuHome.servicesPage.description')}
            placeholder={t('menuHome.servicesPage.descriptionPlaceholder')}
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </View>

        <FieldLabel text={t('menuHome.servicesPage.tags')} />
        <TagsField
          tags={tags}
          suggestions={tagSuggestions(specialization, tags)}
          canAdd={tags.length < MAX_TAGS}
          onAdd={(tag) => setTags(addTag(tags, tag))}
          onRemove={(tag) => setTags(tags.filter((item) => item !== tag))}
        />

        <FieldLabel text={t('menuHome.servicesPage.materials')} />
        <GroupedCard variant="menu">
          <ListItem
            size="menu"
            inset={false}
            title={t('menuHome.products.useMaterials')}
            trailingText={
              savedLinks
                ? linkedSummary(linkedNames) || t('menuHome.products.useOnNone')
                : undefined
            }
            onPress={savedLinks ? () => router.push('/service/products') : undefined}
          />
        </GroupedCard>
        <FieldLabel text={t('menuHome.servicesPage.direction')} />
        <ChipRow>
          {directions.map((key) => (
            <Chip
              key={key}
              size="filter"
              shape="pill"
              label={t(`onboarding.specializations.${key}`)}
              selected={specialization === key}
              onPress={() => pickDirection(key)}
            />
          ))}
          <Chip
            size="filter"
            shape="pill"
            label={t('menuHome.servicesPage.newDirection')}
            onPress={() => router.push('/settings/specializations')}
          />
        </ChipRow>

        <FieldLabel text={t('menuHome.servicesPage.category')} />
        <ChipRow>
          {offered.map((category) => (
            <Chip
              key={category.id}
              size="filter"
              shape="pill"
              label={category.name}
              selected={categoryId === category.id}
              // A second tap takes the category off: it is optional.
              onPress={() => setCategoryId(categoryId === category.id ? null : category.id)}
            />
          ))}
          <Chip
            size="filter"
            shape="pill"
            label={t('menuHome.servicesPage.newCategory')}
            active={categoryOpen}
            onPress={() => setCategoryOpen(!categoryOpen)}
          />
        </ChipRow>
        {categoryOpen ? (
          <View style={styles.newCategory}>
            <View style={styles.newCategoryInput}>
              <Input
                variant="filled"
                accessibilityLabel={t('menuHome.servicesPage.categoryPlaceholder')}
                placeholder={t('menuHome.servicesPage.categoryPlaceholder')}
                value={categoryName}
                onChangeText={setCategoryName}
                autoCapitalize="sentences"
                autoFocus
                onSubmitEditing={addCategory}
              />
            </View>
            <Button
              label={t('menuHome.servicesPage.categoryAdd')}
              disabled={!categoryName.trim()}
              loading={createCategory.isPending}
              onPress={addCategory}
            />
          </View>
        ) : null}
      </FormScreen>

      <DurationPicker
        visible={picker !== null}
        value={picker === 'min' ? durationMin : duration}
        onCancel={() => setPicker(null)}
        onConfirm={(minutes) => {
          if (picker === 'min') setDurationMin(minutes);
          else setDuration(minutes);
          setPicker(null);
        }}
        title={t('menuHome.servicesPage.pickerTitle')}
        cancelLabel={t('menuHome.servicesPage.pickerCancel')}
        doneLabel={t('menuHome.servicesPage.pickerDone')}
        hoursUnit={t('menuHome.servicesPage.hoursUnit')}
        minutesUnit={t('menuHome.servicesPage.minutesUnit')}
      />
    </>
  );
}

function FieldLabel({
  text,
  tight = false,
  right,
}: {
  text: string;
  tight?: boolean;
  /** A compact control on the label's line (the type of price or duration). */
  right?: ReactNode;
}) {
  const label = (
    <Text
      variant="captionMedium"
      color="secondary"
      style={[styles.fieldLabel, tight && styles.fieldLabelTight, right ? styles.flat : null]}>
      {text}
    </Text>
  );
  if (!right) return label;
  return (
    <View style={styles.fieldLabelRow}>
      {label}
      {right}
    </View>
  );
}

function Hint({ text, error = false }: { text: string; error?: boolean }) {
  return (
    <Text variant="footnote" color={error ? 'danger' : 'tertiary'} style={styles.hint}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create((theme) => ({
  loading: { padding: theme.layout.gutter },
  content: { paddingTop: theme.space[2], paddingBottom: theme.space[6] },
  fieldLabel: {
    marginTop: theme.space[4.5],
    marginBottom: theme.space[2],
    marginHorizontal: theme.space[1],
  },
  newCategory: {
    marginTop: theme.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  newCategoryInput: { flex: 1, minWidth: 0 },
  fieldLabelTight: { marginTop: 0 },
  fieldLabelRow: {
    marginTop: theme.space[4.5],
    marginBottom: theme.space[2],
    marginHorizontal: theme.space[1],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space[2],
  },
  flat: { marginTop: 0, marginBottom: 0, marginHorizontal: 0 },
  after: { marginTop: theme.space[2] },
  hint: { marginTop: theme.space[2], marginHorizontal: theme.space[1] },
  priceRow: { flexDirection: 'row', gap: theme.space[2] },
  priceField: { flex: 1, minWidth: 0 },
  card: { marginTop: theme.space[3.5] },
  bufferRow: { marginTop: theme.space[2] },
  description: { marginTop: theme.space[3.5] },
}));
