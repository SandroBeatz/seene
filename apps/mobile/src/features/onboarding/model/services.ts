/**
 * Step-3 service list logic, pure. The draft holds every candidate service — the
 * starter templates of the picked professions plus the master's own — each with a
 * `selected` flag; only selected ones are written.
 */
import {
  SERVICE_TEMPLATES,
  type DurationType,
  type PriceType,
  type ServiceTemplate,
} from '@/entities/service';
import type { OnboardingServiceInput } from '@/entities/master';
import {
  SERVICE_COLORS,
  SPECIALIZATION_COLORS,
  type ServiceColorKey,
} from '@/shared/config/palettes';
import { SPECIALIZATION_KEYS, type SpecializationKey } from '@/shared/config/specializations';
import type { AppLocale } from '@/shared/lib/i18n';

export interface DraftService {
  id: string;
  /** Set for services that came from the catalog. */
  templateId?: string;
  /**
   * The master's own name. Empty for an untouched catalog service: its name then
   * comes from the catalog in the current language (see `serviceName`), so
   * switching the app language re-translates it.
   */
  name: string;
  description: string;
  /** Minutes. */
  duration: number;
  /** null = no price yet ("Добавить цену"); 0 = free. The lower amount of a range. */
  price: number | null;
  /** Missing in drafts saved before price types: fixed. */
  priceType?: PriceType;
  /** The "to" amount of a range. */
  priceMax?: number | null;
  /** Missing in older drafts: exact. `duration` is the time the calendar holds. */
  durationType?: DurationType;
  /** Lower bound of an approximate duration. */
  durationMin?: number | null;
  tags?: string[];
  /** Picked by hand; null = the section's colour (follows a section change). */
  color: ServiceColorKey | null;
  specialization: SpecializationKey;
  /** Category name, or null for "Без категории". */
  category: string | null;
  active: boolean;
  online: boolean;
  selected: boolean;
}

/** The colour the service shows and saves: its own pick, else its section's. */
export function serviceColorKey(service: Pick<DraftService, 'color' | 'specialization'>) {
  return service.color ?? SPECIALIZATION_COLORS[service.specialization];
}

const TEMPLATES_BY_ID = new Map(
  Object.values(SERVICE_TEMPLATES)
    .flat()
    .map((template) => [template.id, template]),
);

/** The catalog name of a template service in `locale`, if it is one. */
export function templateName(service: Pick<DraftService, 'templateId'>, locale: AppLocale) {
  return service.templateId ? TEMPLATES_BY_ID.get(service.templateId)?.name[locale] : undefined;
}

/** What the master sees and what gets saved: their own name, else the catalog's. */
export function serviceName(service: DraftService, locale: AppLocale): string {
  return service.name.trim() || templateName(service, locale) || '';
}

/** Keep the name translatable while it still equals the catalog's (sheet save). */
export function withStoredName(service: DraftService, locale: AppLocale): DraftService {
  return service.name.trim() === templateName(service, locale) ? { ...service, name: '' } : service;
}

/** Drafts saved before names were derived: drop names equal to a catalog name. */
export function forgetCatalogNames(services: readonly DraftService[]): DraftService[] {
  return services.map((service) => {
    const template = service.templateId ? TEMPLATES_BY_ID.get(service.templateId) : undefined;
    return template && Object.values(template.name).includes(service.name)
      ? { ...service, name: '' }
      : service;
  });
}

export function fromTemplate(
  template: ServiceTemplate,
  specialization: SpecializationKey,
): DraftService {
  return {
    id: template.id,
    templateId: template.id,
    name: '',
    description: '',
    duration: template.duration,
    price: null,
    color: null,
    specialization,
    category: null,
    active: true,
    online: true,
    selected: !!template.suggested,
  };
}

/**
 * Bring the list in line with the picked professions: add the templates of newly
 * picked ones (keeping every edit already made), drop untouched templates of
 * professions no longer picked. The master's own services always stay.
 */
export function syncWithProfessions(
  services: readonly DraftService[],
  specializations: readonly SpecializationKey[],
): DraftService[] {
  const picked = new Set(specializations);
  const kept = services.filter((s) => !s.templateId || picked.has(s.specialization));
  const known = new Set(kept.map((s) => s.templateId).filter(Boolean));
  const added = specializations.flatMap((key) =>
    SERVICE_TEMPLATES[key]
      .filter((template) => !known.has(template.id))
      .map((template) => fromTemplate(template, key)),
  );
  return [...kept, ...added];
}

export interface ServiceGroup {
  specialization: SpecializationKey;
  services: DraftService[];
}

/** Grouped by profession, in the catalog order (the step-4 sections). */
export function groupByProfession(services: readonly DraftService[]): ServiceGroup[] {
  return SPECIALIZATION_KEYS.map((key) => ({
    specialization: key,
    services: services.filter((s) => s.specialization === key),
  })).filter((group) => group.services.length > 0);
}

/** Priced enough to save: an amount, a full range, or "on request". */
export function hasPrice(service: DraftService): boolean {
  switch (service.priceType ?? 'fixed') {
    case 'on_request':
      return true;
    case 'range':
      return (
        service.price !== null &&
        service.priceMax !== null &&
        service.priceMax !== undefined &&
        service.priceMax > service.price
      );
    default:
      return service.price !== null;
  }
}

export function durationValid(service: DraftService): boolean {
  if (service.duration <= 0) return false;
  if (service.durationType !== 'approximate') return true;
  return (
    service.durationMin !== null &&
    service.durationMin !== undefined &&
    service.durationMin >= 5 &&
    service.durationMin < service.duration
  );
}

export function toServiceInput(service: DraftService, locale: AppLocale): OnboardingServiceInput {
  const priceType = service.priceType ?? 'fixed';
  const durationType = service.durationType ?? 'exact';
  return {
    name: serviceName(service, locale),
    duration: service.duration,
    duration_type: durationType,
    duration_min: durationType === 'approximate' ? (service.durationMin ?? null) : null,
    price: priceType === 'on_request' ? null : service.price,
    price_type: priceType,
    price_max: priceType === 'range' ? (service.priceMax ?? null) : null,
    tags: service.tags ?? [],
    description: service.description.trim() || null,
    color: SERVICE_COLORS[serviceColorKey(service)],
    specialization: service.specialization,
    category: service.category,
    is_active: service.active,
    show_online: service.online,
  };
}
