import type { MasterPageTheme } from '../utils/masterTheme'
import type { BookingLinkState } from '../utils/bookingLink'
import type { WorkingHoursRange } from '../utils/masterPage'
import type { ServiceDurationType, ServicePriceType } from '../utils/servicePricing'

export interface MasterProfile {
  id: string
  user_id: string
  first_name: string
  last_name: string
  username: string
  specializations: string[]
  city: string | null
  address: string | null
  house_number: string | null
  zip_code: string | null
  country: string
  works_at_place: boolean
  can_travel: boolean
  avatar_url: string | null
  bio: string | null
  whatsapp: string | null
  telegram: string | null
  instagram: string | null
  tiktok: string | null
  contact_email: string | null
  /** Page poster (public URL), shown above the avatar */
  cover_url: string | null
  experience_years: number | null
  show_visits_count: boolean
  /** Link for the "Map" button */
  map_url: string | null
  /** "Verified master" badge, set by Seene */
  is_verified: boolean
}

export type MasterLanguage = 'en' | 'fr' | 'ru'
export type MasterTimeFormat = 12 | 24
export type BookingDefaultStatus = 'pending' | 'confirmed'

/**
 * Master preferences configured in the dashboard (master.seene) and consumed
 * by the public site. Sourced from the `master_settings` table, always resolved
 * to safe defaults by the API so consumers never deal with a missing row.
 */
export interface MasterSettings {
  language: MasterLanguage
  currency: string
  time_format: MasterTimeFormat
  date_format: string
  online_booking_enabled: boolean
  booking_default_status: BookingDefaultStatus
  booking_buffer_minutes: number
  booking_min_notice_minutes: number
  calendar_slot_step_minutes: number
  /** Theme of the public page */
  page_theme: MasterPageTheme
  /** Accent preset key or '#RRGGBB' (see `shared/utils/masterTheme.ts`) */
  page_accent: string
  /** How many days ahead clients can book */
  booking_horizon_days: number
  /** Up to how many hours before the visit a client can cancel by link */
  cancel_window_hours: number
  /** A client may move a booking by the personal link */
  allow_client_reschedule: boolean
  /** Prices are shown on the master page and in booking */
  booking_show_prices: boolean
  /** The booking form has a comment field */
  booking_allow_comment: boolean
  /** Vacation dates (YYYY-MM-DD), inclusive; online booking is paused */
  vacation_from: string | null
  vacation_until: string | null
}

export interface ServiceCategory {
  id: string
  name: string
  sort_order: number
}

export interface MasterService {
  id: string
  category_id: string | null
  name: string
  description: string | null
  duration: number
  price: string | number
  color: string
  sort_order: number
  photo_url: string | null
  /** fixed | from | range (price..price_max) | on_request (no amount shown) */
  price_type: ServicePriceType
  price_max: string | number | null
  /** exact | approximate (duration_min..duration) | individual; duration is the time held */
  duration_type: ServiceDurationType
  duration_min: number | null
  /** Labels shown under the service ("Fine Line") */
  tags: string[]
  /** false: listed on the page but not bookable online */
  show_online: boolean
}

/** A photo in the "Works" block, with the master's caption and service, if any. */
export interface PortfolioItem {
  id: string
  photo_url: string
  caption: string | null
  service_id: string | null
  sort_order: number
}

export type PaymentTypeKind = 'cash' | 'card' | 'transfer' | 'qr' | 'custom'

/**
 * A payment method the master accepts, configured in the dashboard
 * (`payment_type` table). System methods are labeled via i18n on
 * the client; custom methods display their own `name`.
 */
export interface MasterPaymentType {
  id: string
  kind: PaymentTypeKind
  name: string
  color: string
}

export interface MasterPageData {
  profile: MasterProfile
  settings: MasterSettings
  categories: ServiceCategory[]
  services: MasterService[]
  payment_types: MasterPaymentType[]
  portfolio: PortfolioItem[]
  /** Weekly hours, consecutive days with equal hours merged */
  working_hours: WorkingHoursRange[]
  /** IANA time zone of the master's schedule */
  timezone: string
  /** Past visits, or null when the master hides the counter */
  visits_count: number | null
}

export interface MasterServiceGroup {
  category: ServiceCategory | null
  items: MasterService[]
}

/** GET /api/master/[username]/nearest */
export interface NearestSlot {
  /** Start of the nearest free slot (ISO, UTC), or null if none within the horizon */
  start_at: string | null
  /** Master's time zone, to show the time as the master's local time */
  timezone: string
}

/** A service as the booking link shows it (it may be hidden from the page since). */
export interface BookingLinkService {
  id: string
  name: string
  duration: number
  price: string | number
  price_type: ServicePriceType
  price_max: string | number | null
  duration_type: ServiceDurationType
  duration_min: number | null
  photo_url: string | null
  color: string
}

/** GET /api/c/[token] */
export interface BookingLinkData {
  /** `moved`: the client moved this booking; `booking` is the new one */
  state: BookingLinkState | 'moved'
  /** The master's page, for "Book again" and the theme */
  username: string
  /** Absent when the visit has passed: the link no longer shows the booking */
  booking: {
    starts_at: string
    ends_at: string
    status: string
    price: number | null
    services: BookingLinkService[]
    /** Last moment to cancel or move online (ISO) */
    cancel_until: string
  } | null
}
