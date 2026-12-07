/**
 * How a service's price and duration read to people. `duration` is always the time the
 * calendar holds; duration_type only changes the label (see the
 * service_price_duration_tags migration).
 */
import type { TFunction } from 'i18next';
import { formatDurationLabel } from '@/shared/lib/i18n/duration';

export const PRICE_TYPES = ['fixed', 'from', 'range', 'on_request'] as const;
export type PriceType = (typeof PRICE_TYPES)[number];

export const DURATION_TYPES = ['exact', 'approximate', 'individual'] as const;
export type DurationType = (typeof DURATION_TYPES)[number];

/** At most this many tags; the database enforces it too. */
export const MAX_TAGS = 10;

export interface PricedService {
  price: number;
  price_type: string;
  price_max: number | null;
}

export interface TimedService {
  duration: number;
  duration_type: string;
  duration_min: number | null;
}

export function asPriceType(value: string): PriceType {
  return (PRICE_TYPES as readonly string[]).includes(value) ? (value as PriceType) : 'fixed';
}

export function asDurationType(value: string): DurationType {
  return (DURATION_TYPES as readonly string[]).includes(value) ? (value as DurationType) : 'exact';
}

/** "800 с", "от 800 с", "800–1 500 с", "По договорённости". */
export function servicePriceLabel(
  service: PricedService,
  money: (amount: number) => string,
  t: TFunction,
): string {
  switch (asPriceType(service.price_type)) {
    case 'on_request':
      return t('menuHome.servicesPage.onRequest');
    case 'from':
      return t('menuHome.servicesPage.priceFrom', { price: money(service.price) });
    case 'range':
      return service.price_max === null
        ? money(service.price)
        : t('menuHome.servicesPage.priceRange', {
            from: money(service.price),
            to: money(service.price_max),
          });
    default:
      return money(service.price);
  }
}

/** "1 ч", "1 ч – 2 ч", "Индивидуально". */
export function serviceDurationLabel(service: TimedService, t: TFunction): string {
  switch (asDurationType(service.duration_type)) {
    case 'individual':
      return t('menuHome.servicesPage.durationIndividualLabel');
    case 'approximate':
      return service.duration_min === null
        ? formatDurationLabel(service.duration, t)
        : t('menuHome.servicesPage.durationRange', {
            from: formatDurationLabel(service.duration_min, t),
            to: formatDurationLabel(service.duration, t),
          });
    default:
      return formatDurationLabel(service.duration, t);
  }
}

/** A tag as saved: trimmed, inner spaces collapsed, at most 40 characters. */
export function normalizeTag(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, 40);
}

/** Adds a tag unless it is empty, already there (any case) or over the limit. */
export function addTag(tags: readonly string[], text: string): string[] {
  const tag = normalizeTag(text);
  if (!tag || tags.length >= MAX_TAGS) return [...tags];
  if (tags.some((item) => item.toLowerCase() === tag.toLowerCase())) return [...tags];
  return [...tags, tag];
}
