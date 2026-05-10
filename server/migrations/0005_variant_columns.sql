-- Migration: Add variant columns to cart_items and order_items
-- Date: 2026-01-15

-- Add variant_id to cart_items
ALTER TABLE cart_items ADD COLUMN variant_id TEXT;

-- Add color to cart_items (size already exists)
ALTER TABLE cart_items ADD COLUMN color TEXT;

-- Add variant_id to order_items
ALTER TABLE order_items ADD COLUMN variant_id TEXT;

-- Add color to order_items (size already exists)
ALTER TABLE order_items ADD COLUMN color TEXT;
