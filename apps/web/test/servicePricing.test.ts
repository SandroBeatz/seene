import { describe, it, expect } from 'vitest'
import { summarizeDuration, summarizePrice } from '../shared/utils/servicePricing'

const fixed = (price: number) => ({ price, price_type: 'fixed', price_max: null })

describe('summarizePrice', () => {
  it('adds fixed prices', () => {
    expect(summarizePrice([fixed(500), fixed(300)])).toEqual({ kind: 'fixed', min: 800 })
  })
  it('turns into a range when any service has one', () => {
    expect(
      summarizePrice([fixed(500), { price: 1000, price_type: 'range', price_max: '3000.00' }])
    ).toEqual({ kind: 'range', min: 1500, max: 3500 })
  })
  it('reads "from" when a price is open-ended or on request', () => {
    expect(
      summarizePrice([fixed(500), { price: 0, price_type: 'on_request', price_max: null }])
    ).toEqual({
      kind: 'from',
      min: 500
    })
    expect(summarizePrice([{ price: '700.00', price_type: 'from', price_max: null }])).toEqual({
      kind: 'from',
      min: 700
    })
  })
  it('is on request only when every service is', () => {
    expect(summarizePrice([{ price: 0, price_type: 'on_request', price_max: null }])).toEqual({
      kind: 'on_request'
    })
  })
})

describe('summarizeDuration', () => {
  it('adds exact durations', () => {
    expect(
      summarizeDuration([
        { duration: 60, duration_type: 'exact', duration_min: null },
        { duration: 30, duration_type: 'exact', duration_min: null }
      ])
    ).toEqual({ kind: 'exact', minutes: 90 })
  })
  it('gives a range when any is approximate', () => {
    expect(
      summarizeDuration([
        { duration: 120, duration_type: 'approximate', duration_min: 60 },
        { duration: 30, duration_type: 'exact', duration_min: null }
      ])
    ).toEqual({ kind: 'range', min: 90, max: 150 })
  })
  it('is individual when any service is', () => {
    expect(
      summarizeDuration([
        { duration: 180, duration_type: 'individual', duration_min: null },
        { duration: 30, duration_type: 'exact', duration_min: null }
      ])
    ).toEqual({ kind: 'individual' })
  })
})
