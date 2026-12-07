/**
 * How a service's price and duration read to clients, alone and summed over a visit.
 * `duration` is always the time the calendar holds; duration_type only changes the
 * label (see the service_price_duration_tags migration).
 */

export type ServicePriceType = 'fixed' | 'from' | 'range' | 'on_request'
export type ServiceDurationType = 'exact' | 'approximate' | 'individual'

export interface PricedServiceLike {
  price: number | string
  price_type: string
  price_max: number | string | null
}

export interface TimedServiceLike {
  duration: number
  duration_type: string
  duration_min: number | null
}

/** What to show: one amount, "from", a range, or no amount at all. */
export type PriceSummary =
  | { kind: 'on_request' }
  | { kind: 'fixed' | 'from'; min: number }
  | { kind: 'range'; min: number; max: number }

export type DurationSummary =
  | { kind: 'individual' }
  | { kind: 'exact'; minutes: number }
  | { kind: 'range'; min: number; max: number }

function amount(value: number | string | null): number {
  if (value === null) return 0
  if (typeof value === 'number') return value
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Prices of a visit, added up. Only on-request services → on request. Any "from" or
 * on-request service → "from" the sum of what is known. Any range → a range.
 */
export function summarizePrice(services: readonly PricedServiceLike[]): PriceSummary {
  if (services.length && services.every((s) => s.price_type === 'on_request')) {
    return { kind: 'on_request' }
  }
  const known = services.filter((s) => s.price_type !== 'on_request')
  const min = known.reduce((sum, s) => sum + amount(s.price), 0)
  if (services.some((s) => s.price_type === 'from' || s.price_type === 'on_request')) {
    return { kind: 'from', min }
  }
  const max = known.reduce(
    (sum, s) =>
      sum +
      (s.price_type === 'range' && s.price_max !== null ? amount(s.price_max) : amount(s.price)),
    0
  )
  return max > min ? { kind: 'range', min, max } : { kind: 'fixed', min }
}

/** Durations of a visit, added up. Any individual service → individual. */
export function summarizeDuration(services: readonly TimedServiceLike[]): DurationSummary {
  if (services.some((s) => s.duration_type === 'individual')) return { kind: 'individual' }
  const max = services.reduce((sum, s) => sum + s.duration, 0)
  const min = services.reduce(
    (sum, s) =>
      sum +
      (s.duration_type === 'approximate' && s.duration_min !== null ? s.duration_min : s.duration),
    0
  )
  return min < max ? { kind: 'range', min, max } : { kind: 'exact', minutes: max }
}

const PRICE_TYPES: readonly string[] = ['fixed', 'from', 'range', 'on_request']
const DURATION_TYPES: readonly string[] = ['exact', 'approximate', 'individual']

/** A row's types narrowed for the API: the database CHECK allows only these. */
export function withServiceTypes<T extends { price_type: string; duration_type: string }>(
  row: T
): Omit<T, 'price_type' | 'duration_type'> & {
  price_type: ServicePriceType
  duration_type: ServiceDurationType
} {
  return {
    ...row,
    price_type: (PRICE_TYPES.includes(row.price_type)
      ? row.price_type
      : 'fixed') as ServicePriceType,
    duration_type: (DURATION_TYPES.includes(row.duration_type)
      ? row.duration_type
      : 'exact') as ServiceDurationType
  }
}
