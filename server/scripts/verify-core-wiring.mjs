#!/usr/bin/env node

const apiBase = (process.env.VERIFY_API_BASE || 'http://localhost:8787').replace(/\/+$/, '')

async function expectJson(path, expectedStatus, validate) {
  const response = await fetch(`${apiBase}${path}`, {
    headers: {
      Accept: 'application/json',
    },
  })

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

  if (response.status !== expectedStatus) {
    throw new Error(`${path} returned ${response.status}, expected ${expectedStatus}. Body: ${bodyText.slice(0, 200)}`)
  }

  validate(body)
  console.log(`[verify] ${path} -> ${response.status}`)
}

try {
  // Public storefront/admin-support paths
  await expectJson('/products', 200, (body) => {
    if (body?.success !== true || !Array.isArray(body?.data)) {
      throw new Error('/products did not return the expected success payload')
    }
  })

  await expectJson('/content', 200, (body) => {
    if (body?.success !== true || typeof body?.data !== 'object' || body?.data === null) {
      throw new Error('/content did not return the expected content payload')
    }
  })

  await expectJson('/shipping/rates', 200, (body) => {
    if (body?.success !== true || !Array.isArray(body?.data)) {
      throw new Error('/shipping/rates did not return the expected success payload')
    }
  })

  await expectJson('/newsletter/count', 200, (body) => {
    if (body?.success !== true || typeof body?.data?.count !== 'number') {
      throw new Error('/newsletter/count did not return a numeric count')
    }
  })

  // Admin surface unauthenticated contract checks (all should be protected and JSON)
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

  for (const path of protectedRoutes) {
    await expectJson(path, 401, (body) => {
      if (body?.success !== false) {
        throw new Error(`${path} did not return a protected-route error payload`)
      }
    })
  }

  // Public tracking route contract
  await expectJson('/orders/track/INVALID-WIRING-CHECK?email=smoke%40example.com', 404, (body) => {
    if (body?.success !== false || body?.error !== 'Order not found') {
      throw new Error('/orders/track/:lookup returned an unexpected 404 payload')
    }
  })

  console.log('[verify] Core API wiring checks passed')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
