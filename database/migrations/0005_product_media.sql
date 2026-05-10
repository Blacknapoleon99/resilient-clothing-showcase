-- Migration 0005: Product Media IDs
-- Add media library references to products

ALTER TABLE products ADD COLUMN front_image_id TEXT;
ALTER TABLE products ADD COLUMN hover_video_id TEXT;
ALTER TABLE products ADD COLUMN back_image_id TEXT;
ALTER TABLE products ADD COLUMN video_audio_enabled INTEGER DEFAULT 0;
