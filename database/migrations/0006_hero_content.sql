-- Migration 0006: Hero Content Management
-- Allows admin to customize landing page hero section

CREATE TABLE IF NOT EXISTS hero_content (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL,
  cta_text TEXT DEFAULT 'EXPLORE COLLECTION',
  background_type TEXT DEFAULT 'video', -- 'video', 'image', 'slideshow'
  background_media_ids TEXT, -- JSON array of media IDs
  animation_type TEXT DEFAULT 'fadeIn', -- Animation for hero entrance
  text_animation TEXT DEFAULT 'slideUp', -- Animation for text
  is_active INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Insert default hero content
INSERT INTO hero_content (
  id, title, subtitle, description, cta_text,
  background_type, animation_type, text_animation,
  created_at, updated_at
) VALUES (
  'hero-default',
  'TRANSCEND',
  'THE ORDINARY',
  'Premium streetwear for those who dare to be different',
  'EXPLORE COLLECTION',
  'video',
  'fadeIn',
  'slideUp',
  datetime('now'),
  datetime('now')
);
