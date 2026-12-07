import type { MasterPageData } from '#shared/types/master'

/** The services picked for this booking, with their total time and price, as shown on every step. */
export function useBookingSummary(data: MaybeRefOrGetter<MasterPageData>) {
  const { $ts, getLocale } = useI18n()
  const page = computed(() => toValue(data))
  const bookingState = useBookingState(page.value.profile.username)
  const labels = useServiceLabels(() => page.value.settings)

  const services = computed(() =>
    page.value.services.filter((s) => bookingState.value.selectedServiceIds.includes(s.id))
  )
  const duration = computed(() => services.value.reduce((sum, s) => sum + s.duration, 0))

  const name = computed(() => services.value.map((s) => s.name).join(' + '))

  /** Empty when the master hides prices. */
  const priceLabel = computed(() => {
    if (!page.value.settings.booking_show_prices) return ''
    return labels.priceLabel(services.value)
  })

  /** What the client sees: "1 h – 2 h", "Individually"; `duration` is the time held. */
  const durationLabel = computed(() => labels.durationLabel(services.value))

  /** "2 h · 800 som" */
  const details = computed(() =>
    [durationLabel.value, priceLabel.value].filter(Boolean).join(' · ')
  )

  /** "1 h 30 min · 2 services" */
  const count = computed(() => {
    const n = services.value.length
    const category = new Intl.PluralRules(getLocale()).select(n)
    const key = ['one', 'few', 'many'].includes(category) ? category : 'other'
    return $ts(`booking.service.count.${key}`, { count: n })
  })
  const meta = computed(() => `${durationLabel.value} · ${count.value}`)

  return { services, duration, durationLabel, name, priceLabel, details, meta }
}
