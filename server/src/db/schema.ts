import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// Users table - Authentication and roles
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  first_name: text('first_name'),
  last_name: text('last_name'),
  role: text('role').notNull().default('customer'), // customer, manager, super_admin
  is_locked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
  deleted_at: text('deleted_at'),
})

// Products table
export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  price: real('price').notNull(),
  category: text('category').notNull(),
  stock_quantity: integer('stock_quantity').notNull().default(0),
  images: text('images').notNull(), // JSON array of image URLs
  features: text('features').notNull(), // JSON array of features
  in_stock: integer('in_stock', { mode: 'boolean' }).notNull().default(true),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
  deleted_at: text('deleted_at'),
})

// Product Variants table - Color/Size combinations with individual stock
export const product_variants = sqliteTable('product_variants', {
  id: text('id').primaryKey(),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  color: text('color').notNull(),        // e.g., "Black", "White", "Black/Yellow"
  color_code: text('color_code'),         // Hex code for display, e.g., "#000000" or "#000000/#FFFF00"
  size: text('size').notNull(),           // e.g., "XS", "S", "M", "L", "XL", "XXL", "XXXL"
  sku: text('sku'),                       // Optional SKU for inventory
  stock_quantity: integer('stock_quantity').notNull().default(0),
  image_url: text('image_url'),           // Variant-specific product image
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

// Sessions table - Refresh tokens
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  refresh_token: text('refresh_token').notNull(),
  expires_at: text('expires_at').notNull(),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

// Cart items table
export const cart_items = sqliteTable('cart_items', {
  id: text('id').primaryKey(),
  user_id: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
  session_id: text('session_id'), // For guest carts
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  variant_id: text('variant_id').references(() => product_variants.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull().default(1),
  size: text('size'),
  color: text('color'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

// Inventory logs table
export const inventory_logs = sqliteTable('inventory_logs', {
  id: text('id').primaryKey(),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  change_amount: integer('change_amount').notNull(),
  previous_quantity: integer('previous_quantity').notNull(),
  new_quantity: integer('new_quantity').notNull(),
  reason: text('reason').notNull(),
  admin_id: text('admin_id').references(() => users.id),
  notes: text('notes'),
  timestamp: text('timestamp').notNull().default(sql`(datetime('now'))`),
})

// Orders table
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  stripe_session_id: text('stripe_session_id').unique(),
  stripe_payment_intent: text('stripe_payment_intent'),
  stripe_charge_id: text('stripe_charge_id'),
  customer_email: text('customer_email').notNull(),
  customer_name: text('customer_name'),
  shipping_address: text('shipping_address'),
  status: text('status').notNull().default('pending'),
  payment_status: text('payment_status').notNull().default('pending'),
  total_amount: integer('total_amount').notNull(),
  refunded_amount_cents: integer('refunded_amount_cents').notNull().default(0),
  currency: text('currency').notNull().default('usd'),
  items: text('items').notNull(),
  metadata: text('metadata'),
  tax_snapshot: text('tax_snapshot'),
  order_number: text('order_number').unique(),
  tracking_number: text('tracking_number'),
  tracking_carrier: text('tracking_carrier'),
  notes: text('notes'),
  paid_at: text('paid_at'),
  inventory_deducted_at: text('inventory_deducted_at'),
  reservation_expires_at: text('reservation_expires_at'),
  reservation_released_at: text('reservation_released_at'),
  discount_code: text('discount_code'),
  discount_snapshot: text('discount_snapshot'),
  selected_shipping_rate_id: text('selected_shipping_rate_id'),
  selected_shipping_rate_snapshot: text('selected_shipping_rate_snapshot'),
  fulfillment_hold_reason: text('fulfillment_hold_reason'),
  last_webhook_event_id: text('last_webhook_event_id'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
  shipped_at: text('shipped_at'),
  delivered_at: text('delivered_at'),
})

export const inventory_movements = sqliteTable('inventory_movements', {
  id: text('id').primaryKey(),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  variant_id: text('variant_id').references(() => product_variants.id, { onDelete: 'cascade' }),
  order_id: text('order_id'),
  change_amount: integer('change_amount').notNull(),
  direction: text('direction').notNull(),
  reason: text('reason').notNull(),
  actor_type: text('actor_type').notNull(),
  actor_id: text('actor_id'),
  snapshot: text('snapshot'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

export const inventory_reservations = sqliteTable('inventory_reservations', {
  id: text('id').primaryKey(),
  order_id: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  variant_id: text('variant_id').references(() => product_variants.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull(),
  status: text('status').notNull().default('active'),
  expires_at: text('expires_at').notNull(),
  released_at: text('released_at'),
  metadata: text('metadata'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

export const stripe_webhook_events = sqliteTable('stripe_webhook_events', {
  id: text('id').primaryKey(),
  event_type: text('event_type').notNull(),
  processing_status: text('processing_status').notNull().default('processing'),
  payload: text('payload'),
  received_at: text('received_at').notNull().default(sql`(datetime('now'))`),
  processed_at: text('processed_at'),
  last_error: text('last_error'),
  retry_count: integer('retry_count').notNull().default(0),
})

export const order_refunds = sqliteTable('order_refunds', {
  id: text('id').primaryKey(),
  order_id: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  stripe_refund_id: text('stripe_refund_id').unique(),
  stripe_charge_id: text('stripe_charge_id'),
  amount_cents: integer('amount_cents').notNull(),
  currency: text('currency').notNull().default('usd'),
  status: text('status').notNull().default('pending'),
  reason: text('reason'),
  initiated_by: text('initiated_by').references(() => users.id),
  metadata: text('metadata'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

export const order_disputes = sqliteTable('order_disputes', {
  id: text('id').primaryKey(),
  order_id: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  stripe_dispute_id: text('stripe_dispute_id').unique(),
  stripe_charge_id: text('stripe_charge_id'),
  amount_cents: integer('amount_cents').notNull(),
  currency: text('currency').notNull().default('usd'),
  status: text('status').notNull(),
  reason: text('reason'),
  evidence_due_by: text('evidence_due_by'),
  metadata: text('metadata'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

// Reviews table
export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  order_id: text('order_id').references(() => orders.id),
  rating: integer('rating').notNull(), // 1-5
  comment: text('comment'),
  approved: integer('approved', { mode: 'boolean' }).notNull().default(false),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

// Wishlists table
export const wishlists = sqliteTable('wishlists', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  product_id: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

// Site content table - For admin CMS
export const site_content = sqliteTable('site_content', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(), // e.g., 'hero_title', 'hero_subtitle', 'about_paragraph_1'
  value: text('value').notNull(),
  type: text('type').notNull().default('text'), // text, html, json, image
  updated_by: text('updated_by').references(() => users.id),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

export const support_chat_threads = sqliteTable('support_chat_threads', {
  id: text('id').primaryKey(),
  customer_user_id: text('customer_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  customer_email: text('customer_email').notNull(),
  customer_name: text('customer_name'),
  subject: text('subject').notNull(),
  status: text('status').notNull().default('waiting_for_staff'),
  assigned_staff_user_id: text('assigned_staff_user_id').references(() => users.id),
  assigned_staff_email: text('assigned_staff_email'),
  closed_at: text('closed_at'),
  closed_by_user_id: text('closed_by_user_id').references(() => users.id),
  transcript_sent_at: text('transcript_sent_at'),
  last_message_at: text('last_message_at').notNull().default(sql`(datetime('now'))`),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
  updated_at: text('updated_at').notNull().default(sql`(datetime('now'))`),
})

export const support_chat_messages = sqliteTable('support_chat_messages', {
  id: text('id').primaryKey(),
  thread_id: text('thread_id').notNull().references(() => support_chat_threads.id, { onDelete: 'cascade' }),
  sender_user_id: text('sender_user_id').references(() => users.id),
  sender_email: text('sender_email').notNull(),
  sender_role: text('sender_role').notNull(),
  sender_type: text('sender_type').notNull(),
  message_encrypted: text('message_encrypted').notNull(),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

export const support_chat_transcripts = sqliteTable('support_chat_transcripts', {
  id: text('id').primaryKey(),
  thread_id: text('thread_id').notNull().unique().references(() => support_chat_threads.id, { onDelete: 'cascade' }),
  transcript_encrypted: text('transcript_encrypted').notNull(),
  emailed_to: text('emailed_to'),
  emailed_at: text('emailed_at'),
  created_by_user_id: text('created_by_user_id').references(() => users.id),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

export const newsletter_campaigns = sqliteTable('newsletter_campaigns', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull(),
  payload_json: text('payload_json').notNull(),
  initiated_by: text('initiated_by').references(() => users.id),
  sent_count: integer('sent_count').notNull().default(0),
  failed_count: integer('failed_count').notNull().default(0),
  status: text('status').notNull().default('draft'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})

export const newsletter_campaign_recipients = sqliteTable('newsletter_campaign_recipients', {
  id: text('id').primaryKey(),
  campaign_id: text('campaign_id').notNull().references(() => newsletter_campaigns.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  delivery_status: text('delivery_status').notNull(),
  provider_message_id: text('provider_message_id'),
  error: text('error'),
  created_at: text('created_at').notNull().default(sql`(datetime('now'))`),
})
