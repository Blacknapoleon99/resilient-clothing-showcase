-- Migration: Back-in-Stock Notifications
-- Date: 2026-01-19

-- Create stock_notifications table
CREATE TABLE IF NOT EXISTS stock_notifications (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
    notified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Indices for efficient lookups
CREATE INDEX IF NOT EXISTS idx_stock_notif_variant ON stock_notifications(variant_id);
CREATE INDEX IF NOT EXISTS idx_stock_notif_email ON stock_notifications(email);
CREATE INDEX IF NOT EXISTS idx_stock_notif_pending ON stock_notifications(variant_id, notified) WHERE notified = 0;
