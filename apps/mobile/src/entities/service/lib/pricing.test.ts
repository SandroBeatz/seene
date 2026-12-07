import { describe, expect, it } from '@jest/globals';
import type { TFunction } from 'i18next';
import { addTag, serviceDurationLabel, servicePriceLabel } from './pricing';

// Echoes the key and its values, so the test reads which template was chosen.
const t = ((key: string, values?: Record<string, unknown>) => {
  if (key === 'duration.hours') return `${values?.count} h`;
  if (key === 'duration.minutes') return `${values?.count} min`;
  return values
    ? `${key.split('.').pop()}(${Object.values(values).join(',')})`
    : key.split('.').pop();
}) as unknown as TFunction;
const money = (amount: number) => `$${amount}`;

describe('servicePriceLabel', () => {
  const base = { price: 800, price_max: null };
  it('reads each price type', () => {
    expect(servicePriceLabel({ ...base, price_type: 'fixed' }, money, t)).toBe('$800');
    expect(servicePriceLabel({ ...base, price_type: 'from' }, money, t)).toBe('priceFrom($800)');
    expect(servicePriceLabel({ price: 800, price_max: 1500, price_type: 'range' }, money, t)).toBe(
      'priceRange($800,$1500)',
    );
    expect(
      servicePriceLabel({ price: 0, price_max: null, price_type: 'on_request' }, money, t),
    ).toBe('onRequest');
  });
  it('treats an unknown type as fixed', () => {
    expect(servicePriceLabel({ ...base, price_type: 'other' }, money, t)).toBe('$800');
  });
});

describe('serviceDurationLabel', () => {
  it('reads each duration type', () => {
    expect(
      serviceDurationLabel({ duration: 90, duration_type: 'exact', duration_min: null }, t),
    ).toBe('1 h 30 min');
    expect(
      serviceDurationLabel({ duration: 120, duration_type: 'approximate', duration_min: 60 }, t),
    ).toBe('durationRange(1 h,2 h)');
    expect(
      serviceDurationLabel({ duration: 180, duration_type: 'individual', duration_min: null }, t),
    ).toBe('durationIndividualLabel');
  });
});

describe('addTag', () => {
  it('trims, skips duplicates in any case and empty text', () => {
    expect(addTag(['Fine Line'], '  fine   line ')).toEqual(['Fine Line']);
    expect(addTag(['Fine Line'], '   ')).toEqual(['Fine Line']);
    expect(addTag(['Fine Line'], ' Blackwork ')).toEqual(['Fine Line', 'Blackwork']);
  });
  it('stops at ten tags', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `tag${i}`);
    expect(addTag(ten, 'more')).toEqual(ten);
  });
});
