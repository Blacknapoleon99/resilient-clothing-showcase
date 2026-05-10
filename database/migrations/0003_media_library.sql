-- Migration 0003: Media Library for R2 Uploads
-- Store uploaded images and videos

CREATE TABLE IF NOT EXISTS media_library (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  type TEXT NOT NULL,              -- 'image' or 'video'
  mime_type TEXT NOT NULL,         -- 'image/jpeg', 'video/mp4', etc.
  size INTEGER NOT NULL,           -- File size in bytes
  url TEXT NOT NULL,               -- R2 URL
  thumbnail_url TEXT,              -- Thumbnail for videos
  width INTEGER,                   -- Image/video width
  height INTEGER,                  -- Image/video height
  duration INTEGER,                -- Video duration in seconds
  uploaded_by TEXT,                -- User ID who uploaded
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Product media table for multiple images/videos per product
CREATE TABLE IF NOT EXISTS product_media (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,     -- Display order
  is_primary INTEGER DEFAULT 0,            -- Front/main image
  is_hover INTEGER DEFAULT 0,              -- Hover video/back image
  is_back INTEGER DEFAULT 0,               -- Back image (after hover)
  audio_enabled INTEGER DEFAULT 0,         -- For videos
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (media_id) REFERENCES media_library(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_media_library_type ON media_library(type);
CREATE INDEX IF NOT EXISTS idx_media_library_uploaded_by ON media_library(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_product_media_product_id ON product_media(product_id);
CREATE INDEX IF NOT EXISTS idx_product_media_media_id ON product_media(media_id);
