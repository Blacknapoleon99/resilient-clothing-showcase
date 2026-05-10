-- Migration: Add orders table and stock fields
-- Run with: npx wrangler d1 execute resilient-db-prod --remote --file=./migrations/0002_orders_and_stock.sql

-- Orders table for tracking purchases
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent TEXT,
  customer_email TEXT,
  customer_name TEXT,
  shipping_address TEXT,  -- JSON object or null for no shipping
  status TEXT DEFAULT 'pending',  -- pending, paid, processing, shipped, fulfilled, cancelled
  total_amount INTEGER NOT NULL,  -- in cents
  currency TEXT DEFAULT 'usd',
  items TEXT NOT NULL,  -- JSON array of cart items with quantities
  metadata TEXT,  -- Additional JSON metadata
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Add stock tracking to products (if not exists)
-- Note: SQLite doesn't support IF NOT EXISTS for columns, so we use a safe approach
-- These will error if columns already exist - that's okay, just means they're already there

-- Stock quantity (0 = out of stock, -1 = unlimited/not tracked)
-- ALTER TABLE products ADD COLUMN stock INTEGER DEFAULT -1;

-- Whether to track inventory for this product
-- ALTER TABLE products ADD COLUMN track_inventory INTEGER DEFAULT 0;

-- Stripe Price ID for this product (optional, for pre-created Stripe products)
-- ALTER TABLE products ADD COLUMN stripe_price_id TEXT;

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
