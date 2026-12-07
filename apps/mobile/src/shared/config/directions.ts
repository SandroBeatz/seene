/**
 * Directions: the narrower lines of work inside each profession, offered on the profile
 * ("Тату" → Fine line, Blackwork…). Labels come from i18n (`directions.catalog.<profession>.<key>`).
 * Stored on `master_profile.directions` as "<profession>.<key>"; a direction the master
 * typed is "<profession>:<label>" (see the master_profile_directions migration).
 *
 * To extend: add a key here and its label in every locale.
 */
import type { SpecializationKey } from './specializations';

export const DIRECTION_CATALOG: Record<SpecializationKey, readonly string[]> = {
  lashes: ['classic', 'volume', 'mega_volume', 'lamination', 'wet_effect', 'colored'],
  brows: ['architecture', 'lamination', 'henna', 'tinting', 'waxing'],
  manicure: ['classic', 'hardware', 'gel_polish', 'extensions', 'nail_art', 'japanese'],
  pedicure: ['classic', 'hardware', 'medical', 'gel_polish', 'spa'],
  hair: ['womens_cuts', 'coloring', 'blonding', 'keratin', 'styling', 'extensions', 'curly'],
  barbers: ['cuts', 'fade', 'beard', 'shave', 'kids'],
  makeup: ['day', 'evening', 'bridal', 'photo', 'lessons'],
  skincare: ['cleansing', 'peels', 'massage', 'care', 'acne'],
  hair_removal: ['sugaring', 'wax', 'laser', 'electro', 'bikini'],
  massage: ['classic', 'relax', 'sports', 'lymphatic', 'anticellulite', 'face'],
  permanent_makeup: ['brows_powder', 'brows_hair', 'lips', 'eyeliner', 'removal'],
  tattoo: [
    'fine_line',
    'minimalism',
    'blackwork',
    'realism',
    'graphic',
    'traditional',
    'neo_traditional',
    'watercolor',
    'japanese',
    'ornamental',
    'lettering',
    'cover_up',
  ],
  piercing: ['ear', 'face', 'body', 'jewelry', 'kids'],
  pet_grooming: ['dogs', 'cats', 'hygienic', 'show', 'trimming'],
};

/** At most this many directions in all; the database allows 30. */
export const MAX_DIRECTIONS = 30;
/** A typed direction's label is cut to this length. */
export const MAX_DIRECTION_LENGTH = 40;
