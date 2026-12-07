import type {
  MasterPageData,
  MasterPaymentType,
  MasterSettings,
  PaymentTypeKind
} from '#shared/types/master'
import { getProfileSchedule, utcMsToLocalDate } from '../../utils/slots'

const PAYMENT_KINDS = new Set<PaymentTypeKind>(['cash', 'card', 'transfer', 'qr', 'custom'])

const DEFAULT_SETTINGS: MasterSettings = {
  language: 'en',
  currency: 'USD',
  time_format: 24,
  date_format: 'DD.MM.YYYY',
  online_booking_enabled: false,
  booking_default_status: 'pending',
  booking_buffer_minutes: 0,
  booking_min_notice_minutes: 0,
  calendar_slot_step_minutes: 15,
  page_theme: DEFAULT_PAGE_THEME,
  page_accent: DEFAULT_PAGE_ACCENT,
  booking_horizon_days: 14,
  cancel_window_hours: 12,
  allow_client_reschedule: true,
  booking_show_prices: true,
  booking_allow_comment: true,
  vacation_from: null,
  vacation_until: null
}

const LANGUAGES = new Set<MasterSettings['language']>(['en', 'fr', 'ru'])

type MasterSettingsRow = {
  language: string | null
  currency: string | null
  time_format: number | null
  date_format: string | null
  online_booking_enabled: boolean | null
  booking_default_status: string | null
  booking_buffer_minutes: number | null
  booking_min_notice_minutes: number | null
  calendar_slot_step_minutes: number | null
  page_theme: string | null
  page_accent: string | null
  booking_horizon_days: number | null
  cancel_window_hours: number | null
  allow_client_reschedule: boolean | null
  booking_show_prices: boolean | null
  booking_allow_comment: boolean | null
  show_portfolio: boolean | null
}

/**
 * Resolve a (possibly missing) master_settings row into a fully-defaulted
 * MasterSettings object. The row is lazy — a master who never opened the
 * dashboard Settings has no row at all — so consumers must never see a hole.
 */
function resolveSettings(row: MasterSettingsRow | null): MasterSettings {
  if (!row) return { ...DEFAULT_SETTINGS }

  const language = row.language as MasterSettings['language']

  return {
    language: LANGUAGES.has(language) ? language : DEFAULT_SETTINGS.language,
    currency: row.currency ?? DEFAULT_SETTINGS.currency,
    time_format: row.time_format === 12 ? 12 : 24,
    date_format: row.date_format ?? DEFAULT_SETTINGS.date_format,
    online_booking_enabled: row.online_booking_enabled ?? DEFAULT_SETTINGS.online_booking_enabled,
    booking_default_status: row.booking_default_status === 'confirmed' ? 'confirmed' : 'pending',
    booking_buffer_minutes: row.booking_buffer_minutes ?? DEFAULT_SETTINGS.booking_buffer_minutes,
    booking_min_notice_minutes:
      row.booking_min_notice_minutes ?? DEFAULT_SETTINGS.booking_min_notice_minutes,
    calendar_slot_step_minutes:
      row.calendar_slot_step_minutes ?? DEFAULT_SETTINGS.calendar_slot_step_minutes,
    page_theme: resolvePageTheme(row.page_theme),
    page_accent: row.page_accent ?? DEFAULT_SETTINGS.page_accent,
    booking_horizon_days: row.booking_horizon_days ?? DEFAULT_SETTINGS.booking_horizon_days,
    cancel_window_hours: row.cancel_window_hours ?? DEFAULT_SETTINGS.cancel_window_hours,
    allow_client_reschedule:
      row.allow_client_reschedule ?? DEFAULT_SETTINGS.allow_client_reschedule,
    booking_show_prices: row.booking_show_prices ?? DEFAULT_SETTINGS.booking_show_prices,
    booking_allow_comment: row.booking_allow_comment ?? DEFAULT_SETTINGS.booking_allow_comment,
    vacation_from: null,
    vacation_until: null
  }
}

/** A vacation block as its first and last days in the master's zone; its end is exclusive. */
function vacationDays(block: { start_at: string; end_at: string } | null, timezone: string) {
  if (!block) return {}
  return {
    vacation_from: utcMsToLocalDate(new Date(block.start_at).getTime(), timezone),
    vacation_until: utcMsToLocalDate(new Date(block.end_at).getTime() - 1, timezone)
  }
}

export default defineEventHandler(async (event) => {
  const username = getRouterParam(event, 'username')
  // Service role: this route selects only the columns the public page shows.
  const supabase = useServiceSupabase()

  if (!username) {
    throw createError({ statusCode: 400, message: 'Username is required' })
  }

  const { data: profile, error: profileError } = await supabase
    .from('master_profile')
    .select(
      'id, user_id, first_name, last_name, username, specializations, city, address, house_number, zip_code, country, works_at_place, can_travel, avatar_url, bio, whatsapp, telegram, instagram, tiktok, contact_email, cover_url, experience_years, show_visits_count, map_url, is_verified, schedule'
    )
    .eq('username', username)
    .is('deactivated_at', null)
    .single()

  if (profileError || !profile) {
    throw createError({ statusCode: 404, message: 'Master not found' })
  }

  const { schedule, ...publicProfile } = profile
  const parsedSchedule = getProfileSchedule(schedule)

  const [
    { data: categories },
    { data: services },
    { data: settingsRow },
    { data: paymentRows },
    { data: portfolio },
    { count: visitsCount },
    { data: vacationBlock }
  ] = await Promise.all([
    supabase
      .from('service_category')
      .select('id, name, sort_order')
      .eq('user_id', profile.user_id)
      .order('sort_order'),
    supabase
      .from('service')
      .select(
        'id, category_id, name, description, duration, duration_type, duration_min, price, price_type, price_max, tags, color, sort_order, photo_url, show_online'
      )
      .eq('user_id', profile.user_id)
      .eq('is_active', true)
      // A price-less service saved at onboarding (price 0, not bookable online) is a
      // draft: hidden from the public page until the master sets a price. "On request"
      // has no amount on purpose.
      .or('price.gt.0,show_online.eq.true,price_type.eq.on_request')
      .order('sort_order'),
    supabase
      .from('master_settings')
      .select(
        'language, currency, time_format, date_format, online_booking_enabled, booking_default_status, booking_buffer_minutes, booking_min_notice_minutes, calendar_slot_step_minutes, page_theme, page_accent, booking_horizon_days, cancel_window_hours, allow_client_reschedule, booking_show_prices, booking_allow_comment, show_portfolio'
      )
      .eq('user_id', profile.user_id)
      .maybeSingle(),
    supabase
      .from('payment_type')
      .select('id, kind, name, color, is_active, sort_order')
      .eq('user_id', profile.user_id)
      .eq('is_active', true)
      .order('sort_order'),
    supabase
      .from('portfolio_item')
      .select('id, photo_url, caption, service_id, sort_order')
      .eq('user_id', profile.user_id)
      .order('sort_order'),
    // Past visits that happened: shown only when the master turned the counter on.
    profile.show_visits_count
      ? supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', profile.user_id)
          .in('status', ['confirmed', 'completed'])
          .lt('start_at', new Date().toISOString())
      : Promise.resolve({ count: null }),
    // The vacation that closes booking now or next.
    supabase
      .from('time_block')
      .select('start_at, end_at')
      .eq('user_id', profile.user_id)
      .eq('kind', 'vacation')
      .eq('close_online', true)
      .gt('end_at', new Date().toISOString())
      .order('start_at')
      .limit(1)
      .maybeSingle()
  ])

  // Public data, so the CDN answers most visits without a trip to the database. A
  // change on the page shows within 30 s; a page nobody opened refreshes on the
  // visit after next. Booking re-checks everything on the server.
  setResponseHeader(
    event,
    'Cache-Control',
    'public, max-age=0, s-maxage=30, stale-while-revalidate=300'
  )

  const paymentTypes: MasterPaymentType[] = (paymentRows ?? []).map((row) => ({
    id: row.id,
    kind: PAYMENT_KINDS.has(row.kind as PaymentTypeKind) ? (row.kind as PaymentTypeKind) : 'custom',
    name: row.name,
    color: row.color
  }))

  return {
    profile: publicProfile,
    settings: {
      ...resolveSettings(settingsRow),
      ...vacationDays(vacationBlock, parsedSchedule?.timezone ?? 'UTC')
    },
    categories: categories ?? [],
    services: (services ?? []).map(withServiceTypes),
    payment_types: paymentTypes,
    // Hidden means not sent at all, so the cover can't fall back to a hidden photo either.
    portfolio: settingsRow?.show_portfolio === false ? [] : (portfolio ?? []),
    working_hours: summarizeWorkingHours(parsedSchedule?.days),
    timezone: parsedSchedule?.timezone ?? 'UTC',
    visits_count: profile.show_visits_count ? (visitsCount ?? 0) : null
  } satisfies MasterPageData
})
