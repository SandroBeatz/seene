/**
 * Ready-made tags offered in the service sheet, by direction. They are styles and
 * techniques with names masters use as they are, so they are not translated.
 */
import type { SpecializationKey } from '@/shared/config/specializations';

export const TAG_SUGGESTIONS: Partial<Record<SpecializationKey, readonly string[]>> = {
  tattoo: [
    'Fine Line',
    'Minimalism',
    'Blackwork',
    'Realism',
    'Old School',
    'Neo Traditional',
    'Dotwork',
    'Graphic',
    'Lettering',
    'Watercolor',
    'Japanese',
    'Ornamental',
  ],
  piercing: ['Titanium', 'Gold', 'Helix', 'Septum', 'Lobe'],
  permanent_makeup: ['Powder Brows', 'Hair Strokes', 'Lip Blush', 'Lash Line'],
  lashes: ['Classic', '2D', '3D', 'Volume', 'Wet Look', 'Lash Lift'],
  manicure: ['French', 'Ombre', 'Nail Art', 'Gel', 'Extensions'],
  hair: ['Airtouch', 'Balayage', 'Shatush', 'Keratin'],
  barbers: ['Fade', 'Crop', 'Beard'],
};

export function tagSuggestions(
  specialization: string | null,
  taken: readonly string[],
): readonly string[] {
  const list = TAG_SUGGESTIONS[specialization as SpecializationKey] ?? [];
  const lower = new Set(taken.map((tag) => tag.toLowerCase()));
  return list.filter((tag) => !lower.has(tag.toLowerCase()));
}
