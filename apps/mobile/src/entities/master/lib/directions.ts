/**
 * A master's directions (`master_profile.directions`): catalog entries
 * "<profession>.<key>" and typed ones "<profession>:<label>". Pure helpers; labels
 * through the caller's `t`.
 */
import type { TFunction } from 'i18next';
import {
  DIRECTION_CATALOG,
  MAX_DIRECTION_LENGTH,
  MAX_DIRECTIONS,
} from '@/shared/config/directions';
import { isSpecializationKey, type SpecializationKey } from '@/shared/config/specializations';

export interface ParsedDirection {
  specialization: SpecializationKey;
  /** The catalog key, or null for a typed direction. */
  key: string | null;
  /** The typed label (typed directions only). */
  text: string | null;
}

export const catalogDirection = (specialization: SpecializationKey, key: string) =>
  `${specialization}.${key}`;

export const ownDirection = (specialization: SpecializationKey, label: string) =>
  `${specialization}:${label}`;

/** Null for a value of a profession that no longer exists or an unknown catalog key. */
export function parseDirection(value: string): ParsedDirection | null {
  const own = value.indexOf(':');
  const dot = value.indexOf('.');
  if (own > 0 && (dot < 0 || own < dot)) {
    const specialization = value.slice(0, own);
    const text = value.slice(own + 1).trim();
    if (!isSpecializationKey(specialization) || !text) return null;
    return { specialization, key: null, text };
  }
  if (dot > 0) {
    const specialization = value.slice(0, dot);
    const key = value.slice(dot + 1);
    if (!isSpecializationKey(specialization)) return null;
    if (!DIRECTION_CATALOG[specialization].includes(key)) return null;
    return { specialization, key, text: null };
  }
  return null;
}

export function directionLabel(value: string, t: TFunction): string | null {
  const parsed = parseDirection(value);
  if (!parsed) return null;
  return parsed.key ? t(`directions.catalog.${parsed.specialization}.${parsed.key}`) : parsed.text;
}

/** The directions of one profession, in the saved order. */
export function directionsOf(
  values: readonly string[],
  specialization: SpecializationKey,
): string[] {
  return values.filter((value) => parseDirection(value)?.specialization === specialization);
}

/**
 * What stays when the professions change: directions of professions that were taken
 * off, and values that no longer parse, go.
 */
export function keepDirections(
  values: readonly string[],
  specializations: readonly string[],
): string[] {
  return values.filter((value) => {
    const parsed = parseDirection(value);
    return parsed !== null && specializations.includes(parsed.specialization);
  });
}

/** Adds or removes a catalog direction. */
export function toggleDirection(values: readonly string[], value: string): string[] {
  if (values.includes(value)) return values.filter((item) => item !== value);
  if (values.length >= MAX_DIRECTIONS) return [...values];
  return [...values, value];
}

/**
 * Adds a typed direction to a profession. A label that names a catalog entry of the same
 * profession (any case) picks that entry instead; a repeat or an empty label adds nothing.
 */
export function addOwnDirection(
  values: readonly string[],
  specialization: SpecializationKey,
  label: string,
  t: TFunction,
): string[] {
  const text = label.trim().replace(/\s+/g, ' ').slice(0, MAX_DIRECTION_LENGTH);
  if (!text || values.length >= MAX_DIRECTIONS) return [...values];
  const lower = text.toLowerCase();
  const catalogKey = DIRECTION_CATALOG[specialization].find(
    (key) => t(`directions.catalog.${specialization}.${key}`).toLowerCase() === lower,
  );
  const value = catalogKey
    ? catalogDirection(specialization, catalogKey)
    : ownDirection(specialization, text);
  const taken = directionsOf(values, specialization).some(
    (item) => item === value || directionLabel(item, t)?.toLowerCase() === lower,
  );
  return taken ? [...values] : [...values, value];
}

/** The labels, in order; values that no longer parse are skipped. */
export function directionLabels(values: readonly string[], t: TFunction): string[] {
  return values
    .map((value) => directionLabel(value, t))
    .filter((label): label is string => !!label);
}
