-- Migration 0004: Product Effects and Animations
-- Add text effects and scroll animations to products

ALTER TABLE products ADD COLUMN text_effect TEXT DEFAULT 'none';
ALTER TABLE products ADD COLUMN text_effect_color TEXT DEFAULT '#ffffff';
ALTER TABLE products ADD COLUMN scroll_animation TEXT DEFAULT 'fadeInUp';
ALTER TABLE products ADD COLUMN hover_animation TEXT DEFAULT 'scale';
