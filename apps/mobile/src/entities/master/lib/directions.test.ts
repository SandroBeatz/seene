import { describe, expect, it } from '@jest/globals';
import type { TFunction } from 'i18next';
import {
  addOwnDirection,
  directionLabel,
  directionsOf,
  keepDirections,
  parseDirection,
  toggleDirection,
} from './directions';

const LABELS: Record<string, string> = {
  'directions.catalog.tattoo.fine_line': 'Fine line',
  'directions.catalog.tattoo.blackwork': 'Blackwork',
};
const t = ((key: string) => LABELS[key] ?? key) as unknown as TFunction;

describe('parseDirection', () => {
  it('reads catalog and typed directions', () => {
    expect(parseDirection('tattoo.fine_line')).toEqual({
      specialization: 'tattoo',
      key: 'fine_line',
      text: null,
    });
    expect(parseDirection('tattoo:Dotwork. Мелкие точки')).toEqual({
      specialization: 'tattoo',
      key: null,
      text: 'Dotwork. Мелкие точки',
    });
  });

  it('drops unknown professions, unknown keys and empty labels', () => {
    expect(parseDirection('astrology.stars')).toBeNull();
    expect(parseDirection('tattoo.unknown')).toBeNull();
    expect(parseDirection('tattoo: ')).toBeNull();
    expect(parseDirection('plain')).toBeNull();
  });
});

describe('labels and grouping', () => {
  it('labels catalog entries through i18n and typed ones as typed', () => {
    expect(directionLabel('tattoo.fine_line', t)).toBe('Fine line');
    expect(directionLabel('tattoo:Dotwork', t)).toBe('Dotwork');
  });

  it('groups by profession in the saved order', () => {
    const values = ['tattoo.blackwork', 'lashes.volume', 'tattoo:Dotwork'];
    expect(directionsOf(values, 'tattoo')).toEqual(['tattoo.blackwork', 'tattoo:Dotwork']);
  });
});

describe('changes', () => {
  it('drops directions of a profession taken off', () => {
    const values = ['tattoo.blackwork', 'lashes.volume', 'tattoo:Dotwork', 'bad'];
    expect(keepDirections(values, ['lashes'])).toEqual(['lashes.volume']);
  });

  it('toggles catalog entries', () => {
    expect(toggleDirection([], 'tattoo.fine_line')).toEqual(['tattoo.fine_line']);
    expect(toggleDirection(['tattoo.fine_line'], 'tattoo.fine_line')).toEqual([]);
  });

  it('adds a typed direction once, and maps a catalog name to its entry', () => {
    const once = addOwnDirection([], 'tattoo', '  Dotwork  ', t);
    expect(once).toEqual(['tattoo:Dotwork']);
    expect(addOwnDirection(once, 'tattoo', 'dotwork', t)).toEqual(once);
    expect(addOwnDirection([], 'tattoo', 'fine LINE', t)).toEqual(['tattoo.fine_line']);
    expect(addOwnDirection(['tattoo.fine_line'], 'tattoo', 'Fine line', t)).toEqual([
      'tattoo.fine_line',
    ]);
    expect(addOwnDirection([], 'tattoo', '   ', t)).toEqual([]);
  });
});
