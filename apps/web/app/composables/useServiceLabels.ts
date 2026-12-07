import type { MaybeRefOrGetter } from 'vue'
import type { MasterSettings } from '#shared/types/master'
import {
  summarizeDuration,
  summarizePrice,
  type PricedServiceLike,
  type TimedServiceLike
} from '#shared/utils/servicePricing'

/** "800 som", "from 800 som", "800–1,500 som", "Price on request"; "1 h", "1 h – 2 h". */
export function useServiceLabels(
  settings: MaybeRefOrGetter<
    Partial<Pick<MasterSettings, 'currency' | 'time_format' | 'date_format'>> | undefined
  >
) {
  const { $ts } = useI18n()
  const { formatPrice } = useMasterFormat(settings)
  const { formatDuration } = useMasterPageFormat(() => {
    const value = toValue(settings)
    return value?.time_format ? { time_format: value.time_format } : undefined
  })

  /** One service or the whole visit. */
  function priceLabel(services: PricedServiceLike | readonly PricedServiceLike[]): string {
    const summary = summarizePrice(Array.isArray(services) ? services : [services])
    switch (summary.kind) {
      case 'on_request':
        return $ts('master.services.onRequest')
      case 'from':
        return $ts('master.services.priceFrom', { price: formatPrice(summary.min) })
      case 'range':
        return $ts('master.services.priceRange', {
          from: formatPrice(summary.min),
          to: formatPrice(summary.max)
        })
      default:
        return formatPrice(summary.min)
    }
  }

  function durationLabel(services: TimedServiceLike | readonly TimedServiceLike[]): string {
    const summary = summarizeDuration(Array.isArray(services) ? services : [services])
    switch (summary.kind) {
      case 'individual':
        return $ts('master.duration.individual')
      case 'range':
        return $ts('master.duration.range', {
          from: formatDuration(summary.min),
          to: formatDuration(summary.max)
        })
      default:
        return formatDuration(summary.minutes)
    }
  }

  return { priceLabel, durationLabel }
}
