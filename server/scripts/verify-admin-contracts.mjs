#!/usr/bin/env node

const apiBase = (process.env.VERIFY_API_BASE || 'http://localhost:8787').replace(/\/+$/, '')
const managerToken = process.env.VERIFY_BEARER_TOKEN || ''
const requireAdminConsistency = process.env.VERIFY_REQUIRE_ADMIN_CONSISTENCY === '1'
const requireAuthFailureNoStore = process.env.VERIFY_REQUIRE_AUTH_FAILURE_NO_STORE === '1' || requireAdminConsistency

function expectPrivateNoStoreHeaders(path, response) {
  const cacheControl = response.headers.get('cache-control') || ''
  const pragma = response.headers.get('pragma') || ''
  const vary = response.headers.get('vary') || ''

  if (!cacheControl.includes('private') || !cacheControl.includes('no-store')) {
    throw new Error(`${path} did not return private no-store cache headers`)
  }

  if (pragma.toLowerCase() !== 'no-cache') {
    throw new Error(`${path} did not return Pragma: no-cache`)
  }

  const varyValues = vary
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)

  if (!varyValues.includes('cookie') || !varyValues.includes('authorization')) {
    throw new Error(`${path} did not vary on Cookie and Authorization`)
  }
}

function expectNoStoreHeaders(path, response) {
  const cacheControl = response.headers.get('cache-control') || ''
  const pragma = response.headers.get('pragma') || ''

  if (!cacheControl.includes('no-store')) {
    throw new Error(`${path} did not return no-store cache headers`)
  }

  if (pragma.toLowerCase() !== 'no-cache') {
    throw new Error(`${path} did not return Pragma: no-cache`)
  }
}

async function expectJson(path, expectedStatuses, validate, token = '', options = {}) {
  const statuses = Array.isArray(expectedStatuses) ? expectedStatuses : [expectedStatuses]
  const headers = { Accept: 'application/json' }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${apiBase}${path}`, { headers })
  const contentType = response.headers.get('content-type') || ''
  const bodyText = await response.text()

  if (!contentType.includes('application/json')) {
    throw new Error(`${path} returned non-JSON content-type: ${contentType || 'unknown'}`)
  }

  let body
  try {
    body = JSON.parse(bodyText)
  } catch {
    throw new Error(`${path} returned invalid JSON: ${bodyText.slice(0, 200)}`)
  }

  if (!statuses.includes(response.status)) {
    throw new Error(`${path} returned ${response.status}, expected ${statuses.join('/')} . Body: ${bodyText.slice(0, 200)}`)
  }

  if (options.expectPrivateNoStore) {
    expectPrivateNoStoreHeaders(path, response)
  }

  if (options.expectNoStore) {
    expectNoStoreHeaders(path, response)
  }

  validate(body, response.status)
  console.log(`[verify-admin] ${path} -> ${response.status}`)
  return { body, response }
}

async function verifyPublicRoutes() {
  await expectJson('/products', 200, (body) => {
    if (body?.success !== true || !Array.isArray(body?.data)) {
      throw new Error('/products did not return expected payload')
    }
  })

  await expectJson('/content', 200, (body) => {
    if (body?.success !== true || typeof body?.data !== 'object' || body?.data === null) {
      throw new Error('/content did not return expected payload')
    }
  })

  await expectJson('/shipping/rates', 200, (body) => {
    if (body?.success !== true || !Array.isArray(body?.data)) {
      throw new Error('/shipping/rates did not return expected payload')
    }
  })

  await expectJson('/newsletter/count', 200, (body) => {
    if (body?.success !== true || typeof body?.data?.count !== 'number') {
      throw new Error('/newsletter/count did not return expected payload')
    }
  })

  await expectJson('/site-settings/password-gate', 200, (body) => {
    if (body?.success !== true || typeof body?.data?.enabled !== 'boolean') {
      throw new Error('/site-settings/password-gate did not return expected payload')
    }
  }, '', { expectNoStore: true })

  await expectJson('/password-reset/verify/INVALID-WIRING-CHECK', 400, (body) => {
    if (body?.success !== false) {
      throw new Error('/password-reset/verify/:token did not return the expected invalid-token payload')
    }
  }, '', { expectPrivateNoStore: true })

  const forgotResponse = await fetch(`${apiBase}/password-reset/forgot`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ email: 'invalid-wiring-check@example.com' }),
  })

  const forgotBody = await forgotResponse.json().catch(() => null)
  if (forgotResponse.status !== 200 || forgotBody?.success !== true) {
    throw new Error(`/password-reset/forgot did not return the expected success payload: ${JSON.stringify(forgotBody).slice(0, 200)}`)
  }

  expectPrivateNoStoreHeaders('/password-reset/forgot', forgotResponse)

  await expectJson('/orders/track/INVALID-WIRING-CHECK?email=smoke%40example.com', 404, (body) => {
    if (body?.success !== false) {
      throw new Error('/orders/track/:lookup did not return expected 404 payload')
    }
  })
}

async function verifyAdminRoutesUnauthenticated() {
  const protectedRoutes = [
    '/analytics/overview',
    '/orders/admin/all?status=all',
    '/service-requests/admin',
    '/returns/admin?status=all',
    '/shipping/rates/admin',
    '/discounts/admin',
    '/reviews/admin/pending',
    '/upload/media',
    '/newsletter/campaigns',
    '/waitlist/admin',
    '/auth/2fa/status',
    '/access-codes/admin',
  ]
  if (requireAdminConsistency) {
    protectedRoutes.unshift('/analytics/admin-consistency')
  }

  for (const path of protectedRoutes) {
    await expectJson(path, [401, 403], (body) => {
      if (body?.success !== false) {
        throw new Error(`${path} did not return expected unauthorized payload`)
      }
    }, '', { expectPrivateNoStore: requireAuthFailureNoStore })
  }
}

async function verifyAdminRoutesAsManager() {
  const managerRoutes = [
    '/analytics/overview',
    '/orders/admin/all?status=all',
    '/service-requests/admin',
    '/returns/admin?status=all',
    '/shipping/rates/admin',
    '/discounts/admin',
    '/reviews/admin/pending',
    '/upload/media',
    '/newsletter/campaigns',
    '/waitlist/admin',
    '/auth/2fa/status',
    '/access-codes/admin',
  ]
  if (requireAdminConsistency) {
    managerRoutes.unshift('/analytics/admin-consistency')
  }

  for (const path of managerRoutes) {
    await expectJson(path, 200, (body) => {
      if (body?.success !== true) {
        throw new Error(`${path} did not return expected manager payload`)
      }
    }, managerToken, { expectPrivateNoStore: true })
  }

  await expectJson('/orders/admin/VERIFY-ORDER-DETAIL', 404, (body) => {
    if (body?.success !== false || body?.error !== 'Order not found') {
      throw new Error('/orders/admin/:id did not return the expected not-found payload for a missing order')
    }
  }, managerToken, { expectPrivateNoStore: true })

  if (!requireAdminConsistency) {
    return
  }

  const consistency = await expectJson('/analytics/admin-consistency', 200, (body) => {
    const source = body?.data?.orderSource
    if (!source?.dataFingerprint || typeof source.totalOrders !== 'number' || typeof source.netRevenueCents !== 'number') {
      throw new Error('/analytics/admin-consistency did not include order source metadata')
    }
  }, managerToken, { expectPrivateNoStore: true })

  const overview = await expectJson('/analytics/overview', 200, (body) => {
    const source = body?.meta?.orderSource
    if (!source?.dataFingerprint || typeof body?.data?.allTime?.orders !== 'number') {
      throw new Error('/analytics/overview did not include order source metadata')
    }
  }, managerToken, { expectPrivateNoStore: true })

  const orders = await expectJson('/orders/admin/all?status=all', 200, (body) => {
    const source = body?.meta?.orderSource
    if (!source?.dataFingerprint || typeof body?.counts?.total !== 'number') {
      throw new Error('/orders/admin/all did not include order source metadata')
    }
  }, managerToken, { expectPrivateNoStore: true })

  const consistencySource = consistency.body.data.orderSource
  const overviewSource = overview.body.meta.orderSource
  const ordersSource = orders.body.meta.orderSource

  if (consistencySource.dataFingerprint !== overviewSource.dataFingerprint || consistencySource.dataFingerprint !== ordersSource.dataFingerprint) {
    throw new Error('Admin source data fingerprints do not match across consistency, overview, and orders endpoints')
  }

  if (overview.body.data.allTime.orders !== consistencySource.revenueEligibleOrders) {
    throw new Error('/analytics/overview all-time order count does not match revenue-eligible source count')
  }

  if (orders.body.counts.total !== consistencySource.totalOrders) {
    throw new Error('/orders/admin/all total count does not match source total order count')
  }
}

try {
  await verifyPublicRoutes()
  await verifyAdminRoutesUnauthenticated()

  if (managerToken) {
    await verifyAdminRoutesAsManager()
  } else {
    console.log('[verify-admin] VERIFY_BEARER_TOKEN not provided; skipping authenticated manager checks')
  }

  console.log('[verify-admin] Admin contract checks passed')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
