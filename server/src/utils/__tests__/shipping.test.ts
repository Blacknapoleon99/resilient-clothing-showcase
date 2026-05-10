import { describe, expect, it } from 'vitest'
import {
  isValidCountryCodes,
  normalizeCountryCode,
  parseCountryCodes,
  shippingRateMatchesCountry,
} from '../shipping'

describe('shipping utils', () => {
  it('normalizes and parses country codes', () => {
    expect(normalizeCountryCode(' us ')).toBe('US')
    expect(parseCountryCodes('us, ca, gb')).toEqual(['US', 'CA', 'GB'])
    expect(parseCountryCodes('*')).toEqual(['*'])
  })

  it('validates supported country code lists', () => {
    expect(isValidCountryCodes('US,CA')).toBe(true)
    expect(isValidCountryCodes('*')).toBe(true)
    expect(isValidCountryCodes('USA')).toBe(false)
    expect(isValidCountryCodes('')).toBe(false)
  })

  it('matches shipping rates against destinations', () => {
    expect(shippingRateMatchesCountry('US,CA', 'us')).toBe(true)
    expect(shippingRateMatchesCountry('*', 'SE')).toBe(true)
    expect(shippingRateMatchesCountry('GB,FR', 'DE')).toBe(false)
  })
})
