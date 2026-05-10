export const SITE_PASSWORD_GATE_KEY = 'site_password_gate'
export const DEFAULT_SITE_PASSWORD_GATE_ENABLED = true

type SiteContentRow = {
  value?: string | null
  updated_at?: string | null
  updated_by?: string | null
}

export type SitePasswordGateState = {
  enabled: boolean
  source: 'default' | 'database'
  updatedAt: string | null
  updatedBy: string | null
}

export function parseSitePasswordGateEnabled(value: string | null | undefined) {
  if (value == null) {
    return null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const normalized = trimmed.toLowerCase()
  if (['true', '1', 'enabled', 'on', 'yes'].includes(normalized)) {
    return true
  }
  if (['false', '0', 'disabled', 'off', 'no'].includes(normalized)) {
    return false
  }

  try {
    const parsed = JSON.parse(trimmed) as { enabled?: unknown; value?: unknown }
    if (typeof parsed.enabled === 'boolean') {
      return parsed.enabled
    }
    if (typeof parsed.value === 'boolean') {
      return parsed.value
    }
  } catch {
    // Ignore malformed JSON and fall back to the default.
  }

  return null
}

export function formatSitePasswordGateValue(enabled: boolean) {
  return JSON.stringify({
    enabled,
    updatedAt: new Date().toISOString(),
  })
}

export function buildSitePasswordGateState(row?: SiteContentRow | null): SitePasswordGateState {
  const parsed = parseSitePasswordGateEnabled(row?.value)
  const enabled = parsed ?? DEFAULT_SITE_PASSWORD_GATE_ENABLED

  return {
    enabled,
    source: parsed == null ? 'default' : 'database',
    updatedAt: row?.updated_at || null,
    updatedBy: row?.updated_by || null,
  }
}

export async function loadSitePasswordGateState(db: D1Database): Promise<SitePasswordGateState> {
  const row = await db.prepare(
    'SELECT value, updated_at, updated_by FROM site_content WHERE key = ?'
  ).bind(SITE_PASSWORD_GATE_KEY).first() as SiteContentRow | null

  return buildSitePasswordGateState(row)
}

export async function saveSitePasswordGateState(
  db: D1Database,
  enabled: boolean,
  updatedBy: string | null,
) {
  const now = new Date().toISOString()
  const value = JSON.stringify({
    enabled,
    updatedAt: now,
    updatedBy,
  })

  const existing = await db.prepare(
    'SELECT id FROM site_content WHERE key = ?'
  ).bind(SITE_PASSWORD_GATE_KEY).first() as { id?: string } | null

  if (existing?.id) {
    await db.prepare(
      'UPDATE site_content SET value = ?, type = ?, updated_by = ?, updated_at = ? WHERE key = ?'
    ).bind(value, 'json', updatedBy, now, SITE_PASSWORD_GATE_KEY).run()
  } else {
    await db.prepare(
      'INSERT INTO site_content (id, key, value, type, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), SITE_PASSWORD_GATE_KEY, value, 'json', updatedBy, now).run()
  }

  return {
    enabled,
    source: 'database' as const,
    updatedAt: now,
    updatedBy,
  }
}
