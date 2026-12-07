import { describe, expect, it, jest } from '@jest/globals';

// The master entity's api constructs the Supabase client at import — stub it.
jest.mock('@/shared/api/supabase', () => ({ supabase: {} }));

// eslint-disable-next-line import/first -- must be imported after the mock is registered
import {
  type DraftService,
  durationValid,
  forgetCatalogNames,
  hasPrice,
  groupByProfession,
  serviceColorKey,
  serviceName,
  syncWithProfessions,
  toServiceInput,
  withStoredName,
} from './services';

describe('syncWithProfessions', () => {
  it('adds the templates of picked professions, suggested ones pre-selected', () => {
    const list = syncWithProfessions([], ['pedicure']);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((s) => s.specialization === 'pedicure')).toBe(true);
    expect(list.find((s) => s.id === 'pedicure.gel')).toMatchObject({
      selected: true,
      price: null,
    });
  });

  it('keeps edits, drops templates of unpicked professions, keeps own services', () => {
    const start = syncWithProfessions([], ['manicure', 'pedicure']);
    const edited = start.map((s) => (s.id === 'manicure.gel' ? { ...s, price: 1500 } : s));
    const own: DraftService = {
      ...edited[0]!,
      id: 'own-1',
      templateId: undefined,
      specialization: 'pedicure',
    };
    const next = syncWithProfessions([...edited, own], ['manicure']);
    expect(next.find((s) => s.id === 'manicure.gel')?.price).toBe(1500);
    expect(next.some((s) => s.id === 'pedicure.gel')).toBe(false);
    expect(next.some((s) => s.id === 'own-1')).toBe(true);
  });

  it('groups by profession in catalog order', () => {
    const groups = groupByProfession(syncWithProfessions([], ['pedicure', 'lashes']));
    expect(groups.map((g) => g.specialization)).toEqual(['lashes', 'pedicure']);
  });
});

describe('serviceColorKey', () => {
  it('follows the section until a colour is picked by hand', () => {
    expect(serviceColorKey({ color: null, specialization: 'lashes' })).toBe('lavender');
    expect(serviceColorKey({ color: null, specialization: 'barbers' })).toBe('slate');
    expect(serviceColorKey({ color: 'mint', specialization: 'lashes' })).toBe('mint');
  });
});

describe('service names', () => {
  const [gel] = syncWithProfessions([], ['pedicure']).filter((s) => s.id === 'pedicure.gel');

  it('follow the app language until the master renames them', () => {
    expect(serviceName(gel!, 'ru')).toBe('Педикюр с покрытием');
    expect(serviceName(gel!, 'en')).toBe('Pedicure with gel polish');
    expect(serviceName({ ...gel!, name: 'Мой педикюр' }, 'en')).toBe('Мой педикюр');
  });

  it('stay translatable when saved unchanged, and old drafts forget catalog names', () => {
    expect(withStoredName({ ...gel!, name: 'Педикюр с покрытием' }, 'ru').name).toBe('');
    expect(withStoredName({ ...gel!, name: 'Мой педикюр' }, 'ru').name).toBe('Мой педикюр');
    expect(forgetCatalogNames([{ ...gel!, name: 'Pedicure with gel polish' }])[0]!.name).toBe('');
  });
});

describe('tattoo-style services', () => {
  const tattoo: DraftService = {
    id: 'own.1',
    name: 'Тату',
    description: '',
    duration: 120,
    durationType: 'approximate',
    durationMin: 60,
    price: 5000,
    priceType: 'range',
    priceMax: 15000,
    tags: ['Fine Line', 'Blackwork'],
    color: null,
    specialization: 'tattoo',
    category: null,
    active: true,
    online: true,
    selected: true,
  };

  it('writes the price range, the approximate time and the tags', () => {
    expect(toServiceInput(tattoo, 'ru')).toMatchObject({
      duration: 120,
      duration_type: 'approximate',
      duration_min: 60,
      price: 5000,
      price_type: 'range',
      price_max: 15000,
      tags: ['Fine Line', 'Blackwork'],
    });
  });

  it('needs a full range, but no amount on request', () => {
    expect(hasPrice(tattoo)).toBe(true);
    expect(hasPrice({ ...tattoo, priceMax: 5000 })).toBe(false);
    expect(hasPrice({ ...tattoo, priceMax: null })).toBe(false);
    expect(hasPrice({ ...tattoo, priceType: 'on_request', price: null })).toBe(true);
    expect(hasPrice({ ...tattoo, priceType: undefined, price: null })).toBe(false);
  });

  it('sends no amount on request and drops leftovers of other types', () => {
    expect(
      toServiceInput({ ...tattoo, priceType: 'on_request', durationType: 'individual' }, 'ru'),
    ).toMatchObject({ price: null, price_max: null, duration_min: null });
  });

  it('wants the approximate lower bound under the upper one', () => {
    expect(durationValid(tattoo)).toBe(true);
    expect(durationValid({ ...tattoo, durationMin: 120 })).toBe(false);
    expect(durationValid({ ...tattoo, durationType: 'exact', durationMin: 500 })).toBe(true);
  });
});
