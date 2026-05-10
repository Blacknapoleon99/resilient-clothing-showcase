import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SITE_PASSWORD_GATE_ENABLED,
  buildSitePasswordGateState,
  formatSitePasswordGateValue,
  parseSitePasswordGateEnabled,
} from '../siteSettings'

describe('site password gate settings', () => {
  it('defaults to enabled when unset', () => {
    expect(parseSitePasswordGateEnabled(undefined)).toBeNull()
    expect(buildSitePasswordGateState(null).enabled).toBe(DEFAULT_SITE_PASSWORD_GATE_ENABLED)
    expect(buildSitePasswordGateState(null).source).toBe('default')
  })

  it('parses boolean-like legacy values', () => {
    expect(parseSitePasswordGateEnabled('true')).toBe(true)
    expect(parseSitePasswordGateEnabled('false')).toBe(false)
    expect(parseSitePasswordGateEnabled('1')).toBe(true)
    expect(parseSitePasswordGateEnabled('0')).toBe(false)
  })

  it('parses json state payloads', () => {
    expect(parseSitePasswordGateEnabled(JSON.stringify({ enabled: false }))).toBe(false)
    expect(parseSitePasswordGateEnabled(JSON.stringify({ value: true }))).toBe(true)
  })

  it('formats a json payload for persistence', () => {
    const parsed = JSON.parse(formatSitePasswordGateValue(true))
    expect(parsed.enabled).toBe(true)
    expect(typeof parsed.updatedAt).toBe('string')
  })

  it('reports database source when a stored row exists', () => {
    const state = buildSitePasswordGateState({
      value: JSON.stringify({ enabled: false }),
      updated_at: '2026-04-29T00:00:00.000Z',
      updated_by: 'admin_1',
    })

    expect(state.enabled).toBe(false)
    expect(state.source).toBe('database')
    expect(state.updatedAt).toBe('2026-04-29T00:00:00.000Z')
    expect(state.updatedBy).toBe('admin_1')
  })
})
