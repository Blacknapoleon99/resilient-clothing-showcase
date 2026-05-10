#!/usr/bin/env node

const apiBase = (process.env.VERIFY_API_BASE || 'http://localhost:8787').replace(/\/+$/, '')
const tokenA = process.env.VERIFY_BEARER_TOKEN_A || ''
const tokenB = process.env.VERIFY_BEARER_TOKEN_B || ''

const endpoints = [
  '/analytics/admin-consistency',
  '/analytics/overview',
  '/orders/admin/all?status=all',
]

function sourceFrom(path, body) {
  if (path === '/analytics/admin-consistency') return body?.data?.orderSource
  return body?.meta?.orderSource
}

async function fetchJson(path, token) {
  const response = await fetch(`${apiBase}${path}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })
  const body = await response.json().catch(() => null)

  if (!response.ok || body?.success !== true) {
    throw new Error(`${path} returned ${response.status}: ${JSON.stringify(body).slice(0, 300)}`)
  }

  const cacheControl = response.headers.get('cache-control') || ''
  if (!cacheControl.includes('private') || !cacheControl.includes('no-store')) {
    throw new Error(`${path} did not return private no-store cache headers`)
  }

  return body
}

function assertSame(label, a, b) {
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    throw new Error(`${label} mismatch: ${JSON.stringify({ adminA: a, adminB: b })}`)
  }
}

async function snapshot(token) {
  const result = {}

  for (const path of endpoints) {
    const body = await fetchJson(path, token)
    const source = sourceFrom(path, body)

    if (!source?.dataFingerprint) {
      throw new Error(`${path} did not include a data fingerprint`)
    }

    result[path] = {
      fingerprint: source.dataFingerprint,
      totalOrders: source.totalOrders,
      revenueEligibleOrders: source.revenueEligibleOrders,
      netRevenueCents: source.netRevenueCents,
      latestOrder: source.latestOrder,
    }
  }

  const fingerprints = new Set(Object.values(result).map((entry) => entry.fingerprint))
  if (fingerprints.size !== 1) {
    throw new Error(`Endpoints for one admin returned different fingerprints: ${JSON.stringify(result)}`)
  }

  return result
}

try {
  if (!tokenA || !tokenB) {
    throw new Error('VERIFY_BEARER_TOKEN_A and VERIFY_BEARER_TOKEN_B are required')
  }

  const [adminA, adminB] = await Promise.all([snapshot(tokenA), snapshot(tokenB)])

  for (const path of endpoints) {
    assertSame(`${path} source`, adminA[path], adminB[path])
  }

  console.log('[verify-admin-consistency] Both admin tokens returned the same source fingerprints and order totals')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
