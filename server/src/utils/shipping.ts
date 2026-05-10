export function normalizeCountryCode(value: string): string {
  return value.trim().toUpperCase()
}

export function parseCountryCodes(raw: string): string[] {
  if (raw.trim() === '*') {
    return ['*']
  }

  return raw
    .split(',')
    .map((code) => normalizeCountryCode(code))
    .filter(Boolean)
}

export function isValidCountryCodes(raw: string): boolean {
  if (raw.trim() === '*') {
    return true
  }

  const parsed = parseCountryCodes(raw)
  return parsed.length > 0 && parsed.every((code) => /^[A-Z]{2}$/.test(code))
}

export function shippingRateMatchesCountry(countryCodes: string, countryCode: string): boolean {
  const normalizedCountry = normalizeCountryCode(countryCode)
  const parsed = parseCountryCodes(countryCodes)
  return parsed.includes('*') || parsed.includes(normalizedCountry)
}
