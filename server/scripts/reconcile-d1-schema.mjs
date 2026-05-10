#!/usr/bin/env node

import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const serverDir = resolve(__dirname, '..')
const wranglerCli = resolve(serverDir, 'node_modules', 'wrangler', 'bin', 'wrangler.js')

const environments = {
  development: {
    env: 'development',
    database: 'resilient-db-dev',
  },
  production: {
    env: 'production',
    database: 'resilient-db-prod',
  },
}

const environmentName = process.argv[2]
const verifyOnly = process.argv.includes('--verify-only')
const environment = environments[environmentName]

if (!environment) {
  console.error('Usage: node scripts/reconcile-d1-schema.mjs <development|production> [--verify-only]')
  process.exit(1)
}

function runWrangler(args) {
  const result = spawnSync(
    process.execPath,
    [
      wranglerCli,
      'd1',
      'execute',
      environment.database,
      '--env',
      environment.env,
      '--remote',
      '--json',
      ...args,
    ],
    {
      cwd: serverDir,
      encoding: 'utf8',
      env: {
        ...process.env,
        FORCE_COLOR: '0',
        NO_COLOR: '1',
      },
    },
  )

  if (result.error) {
    throw result.error
  }

  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || `Wrangler exited with status ${result.status}`).trim())
  }

  const rawOutput = `${result.stdout || ''}${result.stderr || ''}`.trim()
  const parsed = parseWranglerOutput(rawOutput)

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      throw new Error(`Unexpected Wrangler response for ${environmentName}.`)
    }
    return parsed[0]
  }

  return parsed
}

function parseWranglerOutput(output) {
  const ansiEscapePattern = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')
  const normalizedOutput = output.replace(ansiEscapePattern, '').trim()
  const candidateStarts = [...normalizedOutput.matchAll(/[[{]/g)].map((match) => match.index ?? -1).filter((index) => index >= 0)

  for (const start of candidateStarts) {
    const candidate = normalizedOutput.slice(start).trim()
    try {
      return JSON.parse(candidate)
    } catch {
      continue
    }
  }

  throw new Error(`Unexpected Wrangler response for ${environmentName}: ${normalizedOutput || '(empty output)'}`)
}

function query(sql) {
  const result = runWrangler(['--command', sql])
  if (!result.success) {
    throw new Error(`Schema query failed: ${sql}`)
  }
  return result.results || []
}

function executeFile(filePath) {
  const result = runWrangler(['--file', filePath])
  if (!result.success) {
    throw new Error(`Migration failed: ${result.error?.text || filePath}`)
  }
  return result
}

function executeCommand(sql, errorPrefix = 'SQL execution failed') {
  const result = runWrangler(['--command', sql])
  if (!result.success) {
    throw new Error(`${errorPrefix}: ${result.error?.text || sql}`)
  }
  return result
}

function tableExists(name) {
  const rows = query(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = '${name}';`)
  return rows.length > 0
}

function indexExists(name) {
  const rows = query(`SELECT name FROM sqlite_master WHERE type = 'index' AND name = '${name}';`)
  return rows.length > 0
}

function getColumns(tableName) {
  return query(`PRAGMA table_info(${tableName});`).map((row) => row.name)
}

function getTableSql(tableName) {
  const rows = query(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = '${tableName}';`)
  return rows[0]?.sql || null
}

const serviceRequestTables = ['service_requests', 'service_request_uploads']
const serviceRequestIndexes = [
  'idx_service_requests_created_at',
  'idx_service_requests_status',
  'idx_service_requests_session_id',
  'idx_service_requests_email',
  'idx_service_request_uploads_draft_id',
  'idx_service_request_uploads_request_id',
  'idx_service_request_uploads_created_at',
]

const required0016Tables = [
  'inventory_movements',
  'newsletter_campaigns',
  'newsletter_campaign_recipients',
]

const required0018Tables = [
  'stripe_webhook_events',
  'inventory_reservations',
  'order_refunds',
  'order_disputes',
]

const orderEmailAttemptIndexes = [
  'idx_order_email_attempts_order',
  'idx_order_email_attempts_recipient',
  'idx_order_email_attempts_status',
]

const requiredAnalyticsTables = [
  'analytics_events',
  'analytics_daily',
  'visitors',
  'search_queries',
  'product_views',
  'wishlists',
  'abandoned_carts',
]

const discountCodeColumns = [
  'id',
  'code',
  'type',
  'amount',
  'min_order_amount',
  'max_uses',
  'used_count',
  'expires_at',
  'active',
  'rule_config',
  'created_at',
  'updated_at',
]

const discountCodeTableStatement = `CREATE TABLE IF NOT EXISTS discount_codes (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('percentage', 'fixed', 'free_shipping', 'buy_x_get_y')),
  amount INTEGER NOT NULL,
  min_order_amount INTEGER DEFAULT 0,
  max_uses INTEGER,
  used_count INTEGER DEFAULT 0,
  expires_at TEXT,
  active INTEGER DEFAULT 1,
  rule_config TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);`

const required0016OrderColumns = [
  'notes',
  'shipped_at',
  'delivered_at',
  'paid_at',
  'inventory_deducted_at',
  'discount_code',
  'discount_snapshot',
  'selected_shipping_rate_id',
  'selected_shipping_rate_snapshot',
  'fulfillment_hold_reason',
]

const required0018OrderColumns = [
  'stripe_charge_id',
  'payment_status',
  'refunded_amount_cents',
  'tax_snapshot',
  'reservation_expires_at',
  'reservation_released_at',
  'last_webhook_event_id',
]

const checkoutHardeningColumnDefinitions = {
  stripe_charge_id: 'TEXT',
  payment_status: "TEXT NOT NULL DEFAULT 'pending'",
  refunded_amount_cents: 'INTEGER NOT NULL DEFAULT 0',
  tax_snapshot: 'TEXT',
  reservation_expires_at: 'TEXT',
  reservation_released_at: 'TEXT',
  last_webhook_event_id: 'TEXT',
}

const checkoutHardeningTableStatements = {
  stripe_webhook_events: `CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'processing',
  payload TEXT,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TEXT,
  last_error TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0
);`,
  inventory_reservations: `CREATE TABLE IF NOT EXISTS inventory_reservations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  variant_id TEXT,
  quantity INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  expires_at TEXT NOT NULL,
  released_at TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
);`,
  order_refunds: `CREATE TABLE IF NOT EXISTS order_refunds (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  stripe_refund_id TEXT UNIQUE,
  stripe_charge_id TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  initiated_by TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (initiated_by) REFERENCES users(id)
);`,
  order_disputes: `CREATE TABLE IF NOT EXISTS order_disputes (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  stripe_dispute_id TEXT UNIQUE,
  stripe_charge_id TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL,
  reason TEXT,
  evidence_due_by TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);`,
}

const checkoutHardeningIndexStatements = [
  "CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);",
  "CREATE INDEX IF NOT EXISTS idx_orders_reservation_expires_at ON orders(reservation_expires_at);",
  "CREATE INDEX IF NOT EXISTS idx_orders_stripe_charge_id ON orders(stripe_charge_id);",
  "CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_status ON stripe_webhook_events(processing_status, received_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_processed_at ON stripe_webhook_events(processed_at);",
  "CREATE INDEX IF NOT EXISTS idx_inventory_reservations_order ON inventory_reservations(order_id, status);",
  "CREATE INDEX IF NOT EXISTS idx_inventory_reservations_expiry ON inventory_reservations(status, expires_at);",
  "CREATE INDEX IF NOT EXISTS idx_order_refunds_order ON order_refunds(order_id, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_order_refunds_stripe_charge ON order_refunds(stripe_charge_id);",
  "CREATE INDEX IF NOT EXISTS idx_order_disputes_order ON order_disputes(order_id, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_order_disputes_charge ON order_disputes(stripe_charge_id);",
]

const orderEmailAttemptsTableStatement = `CREATE TABLE IF NOT EXISTS order_email_attempts (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  email_type TEXT NOT NULL,
  recipient TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('sent', 'failed')),
  resend_message_id TEXT,
  error_message TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`

const orderEmailAttemptIndexStatements = [
  "CREATE INDEX IF NOT EXISTS idx_order_email_attempts_order ON order_email_attempts(order_id, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_order_email_attempts_recipient ON order_email_attempts(recipient, created_at DESC);",
  "CREATE INDEX IF NOT EXISTS idx_order_email_attempts_status ON order_email_attempts(status, created_at DESC);",
]

function ensureServiceRequestsSchema() {
  let missingTables = serviceRequestTables.filter((table) => !tableExists(table))
  let missingIndexes = serviceRequestIndexes.filter((index) => !indexExists(index))

  if (missingTables.length > 0 || missingIndexes.length > 0) {
    if (verifyOnly) {
      const missingParts = [
        ...(missingTables.length > 0 ? [`tables: ${missingTables.join(', ')}`] : []),
        ...(missingIndexes.length > 0 ? [`indexes: ${missingIndexes.join(', ')}`] : []),
      ]
      throw new Error(`Missing service request schema in ${environmentName}: ${missingParts.join(' | ')}`)
    }

    console.log(`[${environmentName}] Applying 0015_service_requests.sql`)
    executeFile(resolve(serverDir, 'migrations', '0015_service_requests.sql'))
    missingTables = serviceRequestTables.filter((table) => !tableExists(table))
    missingIndexes = serviceRequestIndexes.filter((index) => !indexExists(index))
  } else {
    console.log(`[${environmentName}] Service request tables already present`)
  }

  if (missingTables.length > 0) {
    throw new Error(`Missing service request tables in ${environmentName}: ${missingTables.join(', ')}`)
  }

  if (missingIndexes.length > 0) {
    throw new Error(`Missing service request indexes in ${environmentName}: ${missingIndexes.join(', ')}`)
  }
}

function verify0016Schema() {
  if (!tableExists('orders')) {
    if (environmentName === 'production') {
      throw new Error('orders table is missing in production.')
    }

    console.warn(`[${environmentName}] Skipping 0016 verification because the base commerce schema is not initialized in this environment.`)
    return
  }

  const orderColumns = getColumns('orders')
  const missingColumns = required0016OrderColumns.filter((column) => !orderColumns.includes(column))
  if (missingColumns.length > 0) {
    throw new Error(`Missing 0016 order columns in ${environmentName}: ${missingColumns.join(', ')}`)
  }

  const missingTables = required0016Tables.filter((table) => !tableExists(table))
  if (missingTables.length > 0) {
    throw new Error(`Missing 0016 tables in ${environmentName}: ${missingTables.join(', ')}`)
  }
}

function ensure0018Schema() {
  if (!tableExists('orders')) {
    if (environmentName === 'production') {
      throw new Error('orders table is missing in production.')
    }

    console.warn(`[${environmentName}] Skipping 0018 verification because the base commerce schema is not initialized in this environment.`)
    return
  }

  const orderColumns = getColumns('orders')
  let missingColumns = required0018OrderColumns.filter((column) => !orderColumns.includes(column))
  let missingTables = required0018Tables.filter((table) => !tableExists(table))

  if (missingColumns.length === 0 && missingTables.length === 0) {
    console.log(`[${environmentName}] Checkout hardening schema already present`)
    return
  }

  if (verifyOnly) {
    const missingParts = [
      ...(missingColumns.length > 0 ? [`columns: ${missingColumns.join(', ')}`] : []),
      ...(missingTables.length > 0 ? [`tables: ${missingTables.join(', ')}`] : []),
    ]
    throw new Error(`Missing 0018 checkout schema in ${environmentName}: ${missingParts.join(' | ')}`)
  }

  console.log(`[${environmentName}] Applying checkout hardening schema`)

  for (const column of missingColumns) {
    const definition = checkoutHardeningColumnDefinitions[column]
    if (!definition) {
      throw new Error(`Missing column definition for 0018 column ${column}`)
    }
    executeCommand(`ALTER TABLE orders ADD COLUMN ${column} ${definition};`, `Failed adding 0018 column ${column}`)
  }

  for (const table of missingTables) {
    const statement = checkoutHardeningTableStatements[table]
    if (!statement) {
      throw new Error(`Missing table statement for 0018 table ${table}`)
    }
    executeCommand(statement, `Failed creating 0018 table ${table}`)
  }

  for (const statement of checkoutHardeningIndexStatements) {
    executeCommand(statement, 'Failed ensuring 0018 index')
  }

  missingColumns = required0018OrderColumns.filter((column) => !getColumns('orders').includes(column))
  missingTables = required0018Tables.filter((table) => !tableExists(table))

  if (missingColumns.length > 0) {
    throw new Error(`Missing 0018 order columns in ${environmentName}: ${missingColumns.join(', ')}`)
  }

  if (missingTables.length > 0) {
    throw new Error(`Missing 0018 tables in ${environmentName}: ${missingTables.join(', ')}`)
  }
}

function verifyAnalyticsSchema() {
  if (!tableExists('orders')) {
    if (environmentName === 'production') {
      throw new Error('orders table is missing in production.')
    }

    console.warn(`[${environmentName}] Skipping analytics schema verification because the base commerce schema is not initialized in this environment.`)
    return
  }

  const missingTables = requiredAnalyticsTables.filter((table) => !tableExists(table))
  if (missingTables.length > 0) {
    throw new Error(`Missing analytics tables in ${environmentName}: ${missingTables.join(', ')}`)
  }
}

function ensureDiscountCodeSchema() {
  if (!tableExists('discount_codes')) {
    if (verifyOnly) {
      throw new Error(`Missing discount_codes table in ${environmentName}.`)
    }

    console.log(`[${environmentName}] Creating discount_codes table`)
    executeCommand(discountCodeTableStatement, 'Failed creating discount_codes table')
  }

  const currentColumns = getColumns('discount_codes')
  const currentSql = `${getTableSql('discount_codes') || ''}`.toLowerCase()
  const missingColumns = discountCodeColumns.filter((column) => !currentColumns.includes(column))
  if (missingColumns.length === 0 && currentSql.includes("'buy_x_get_y'")) {
    console.log(`[${environmentName}] Discount code schema already supports buy/get promos`)
    return
  }

  if (verifyOnly) {
    const missingParts = [
      ...(missingColumns.length > 0 ? [`columns: ${missingColumns.join(', ')}`] : []),
      ...(currentSql.includes("'buy_x_get_y'") ? [] : ['type constraint: buy_x_get_y']),
    ]
    throw new Error(`discount_codes schema in ${environmentName} does not support buy/get promos: ${missingParts.join(' | ')}`)
  }

  console.log(`[${environmentName}] Updating discount_codes schema for buy/get promo support`)
  executeFile(resolve(serverDir, 'migrations', '0022_discount_buy_x_get_y.sql'))

  const refreshedSql = `${getTableSql('discount_codes') || ''}`.toLowerCase()
  const refreshedColumns = getColumns('discount_codes')
  const refreshedMissingColumns = discountCodeColumns.filter((column) => !refreshedColumns.includes(column))
  if (!refreshedSql.includes("'buy_x_get_y'") || refreshedMissingColumns.length > 0) {
    throw new Error(`Failed to update discount_codes schema in ${environmentName}.`)
  }
}

function ensureOrderEmailAttemptSchema() {
  const missingTable = !tableExists('order_email_attempts')
  const missingIndexes = orderEmailAttemptIndexes.filter((index) => !indexExists(index))
  if (!missingTable && missingIndexes.length === 0) {
    console.log(`[${environmentName}] Order email attempt schema already present`)
    return
  }

  if (verifyOnly) {
    const missingParts = [
      ...(missingTable ? ['table: order_email_attempts'] : []),
      ...(missingIndexes.length > 0 ? [`indexes: ${missingIndexes.join(', ')}`] : []),
    ]
    throw new Error(`Missing order email attempt schema in ${environmentName}: ${missingParts.join(' | ')}`)
  }

  if (missingTable) {
    console.log(`[${environmentName}] Creating order_email_attempts table`)
    executeCommand(orderEmailAttemptsTableStatement, 'Failed creating order_email_attempts table')
  }

  for (const statement of orderEmailAttemptIndexStatements) {
    executeCommand(statement, 'Failed ensuring order_email_attempts index')
  }
}

try {
  ensureServiceRequestsSchema()
  verify0016Schema()
  ensure0018Schema()
  verifyAnalyticsSchema()
  ensureDiscountCodeSchema()
  ensureOrderEmailAttemptSchema()
  console.log(`[${environmentName}] D1 schema verification passed`)
} catch (error) {
  console.error(`[${environmentName}] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
