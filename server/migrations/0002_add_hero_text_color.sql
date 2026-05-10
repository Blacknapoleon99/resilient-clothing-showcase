-- Migration: Add text_color to hero_content
ALTER TABLE hero_content ADD COLUMN text_color TEXT DEFAULT '#FFFFFF';
